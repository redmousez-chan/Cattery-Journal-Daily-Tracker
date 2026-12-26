import { DIMENSIONS, formatLocalDateKey } from '../data/dimensions';
import { getLogicalTodayKey } from './logicalDate';
import type {
  AppLanguage,
  AppState,
  BuJoEntry,
  CustomDayStartSettings,
  DailyTrackerLog,
  FinanceTransaction,
} from '../types/journal';

export type MilestoneCategory = 'streak' | 'cats' | 'goals' | 'journal';

export interface MilestoneItem {
  id: string;
  category: MilestoneCategory;
  iconKey:
    | 'spark'
    | 'flame'
    | 'century'
    | 'cat_first'
    | 'cat_ten'
    | 'cat_champ'
    | 'cat_chef'
    | 'goal_done'
    | 'hof_star'
    | 'six_dims'
    | 'journal_15'
    | 'mood_7';
  accentHex: string;
  titleTh: string;
  titleEn: string;
  descTh: string;
  descEn: string;
  current: number;
  target: number;
  unitTh: string;
  unitEn: string;
  coinReward: number;
  earned: boolean;
  pct: number;
}

export interface MilestoneSummary {
  items: MilestoneItem[];
  earnedCount: number;
  lockedCount: number;
  currentStreak: number;
  bestStreak: number;
  totalCoinsEarned: number;
}

function parseDateMs(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

function addDays(dateKey: string, delta: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + delta);
  return formatLocalDateKey(dt);
}

export function computeUnifiedStreakStats(params: {
  dailyLogs?: Record<string, DailyTrackerLog>;
  bujoEntries?: BuJoEntry[];
  transactions?: FinanceTransaction[];
  todayKey?: string;
  customDayStart?: CustomDayStartSettings;
  minDateKey?: string;
}): {
  currentStreak: number;
  bestStreak: number;
  activeDateSet: Set<string>;
} {
  const activeDateSet = new Set<string>();
  const todayKey = params.todayKey || getLogicalTodayKey(params.customDayStart);
  const minDateKey = params.minDateKey;
  const isAllowedDate = (dk: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(dk) &&
    dk <= todayKey &&
    (!minDateKey || dk >= minDateKey);

  for (const [dateKey, log] of Object.entries(params.dailyLogs || {})) {
    if (!isAllowedDate(dateKey)) continue;
    const hasGoal = Object.values(log.goalProgress || {}).some((v) => v > 0);
    if (hasGoal || Boolean(log.moodScore) || Boolean(log.tarotDraw) || Boolean(log.restDay)) {
      activeDateSet.add(dateKey);
    }
  }

  for (const entry of params.bujoEntries || []) {
    if (!isAllowedDate(entry.date)) continue;
    if (entry.status === 'done' || entry.content.trim().length > 0) {
      activeDateSet.add(entry.date);
    }
  }

  for (const tx of params.transactions || []) {
    if (!isAllowedDate(tx.date)) continue;
    activeDateSet.add(tx.date);
  }

  const yesterdayKey = addDays(todayKey, -1);

  // Current streak: starts from today if active today, otherwise yesterday (never counts passive app opens)
  let currentStreak = 0;
  let cursor = activeDateSet.has(todayKey)
    ? todayKey
    : activeDateSet.has(yesterdayKey)
    ? yesterdayKey
    : null;

  while (cursor && activeDateSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  // Best consecutive streak across all recorded dates
  const sortedDates = Array.from(activeDateSet).sort();
  let bestStreak = 0;
  let run = 0;
  let prevMs: number | null = null;
  for (const dateStr of sortedDates) {
    const ms = parseDateMs(dateStr);
    if (prevMs !== null && Math.round((ms - prevMs) / 86400000) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > bestStreak) bestStreak = run;
    prevMs = ms;
  }

  return {
    currentStreak,
    bestStreak: Math.max(bestStreak, currentStreak),
    activeDateSet,
  };
}

export function computeStreakStats(state: AppState): {
  currentStreak: number;
  bestStreak: number;
  activeDateSet: Set<string>;
} {
  return computeUnifiedStreakStats({
    dailyLogs: state.dailyLogs,
    bujoEntries: state.bujoEntries,
    transactions: state.transactions,
    customDayStart: state.customDayStart,
  });
}

export function computeMilestones(state: AppState): MilestoneSummary {
  const { currentStreak, bestStreak } = computeStreakStats(state);

  const unlockedCatsCount = state.cats.filter((c) => c.unlocked).length;
  const unlockedSecretCatsCount = state.cats.filter((c) => c.unlocked && c.isSecret).length;
  const championCatsCount = state.cats.filter((c) => c.unlocked && c.xp >= 500).length;
  const hallOfFameCatsCount = state.cats.filter((c) => c.inHallOfFame).length;
  const totalMealsEaten = state.cats.reduce((sum, c) => sum + (c.mealsEaten || 0), 0);
  const totalCatCareCount = totalMealsEaten + (state.totalCatPets || 0);
  const completedGoalsCount = state.goals.filter(
    (g) =>
      (g.totalTarget > 0 && g.currentProgress >= g.totalTarget) ||
      g.completionOutcome === 'hall_of_fame'
  ).length;
  // Requires actual logged progress > 0 in all 6 dimensions, not just creating empty goals
  const activeDimsWithProgressCount = DIMENSIONS.filter((d) =>
    state.goals.some((g) => g.dimension === d.id && g.currentProgress > 0)
  ).length;
  const moodDaysCount = Object.values(state.dailyLogs).filter((l) => Boolean(l.moodScore)).length;
  const totalJournalLogsCount =
    state.bujoEntries.length + state.transactions.length + moodDaysCount;

  const rawDefs: Omit<MilestoneItem, 'earned' | 'pct'>[] = [
    // === STREAK MILESTONES ===
    {
      id: 'streak-3',
      category: 'streak',
      iconKey: 'spark',
      accentHex: '#E09F3E',
      titleTh: 'วันดูแลตัวเองต่อเนื่อง 3 วัน',
      titleEn: '3 Self-Care Days',
      descTh: 'กลับมาดูแลตัวเองและบันทึกประจำวันต่อเนื่องครบ 3 วัน',
      descEn: 'Show up for yourself with logs, goals, or mood check-ins for 3 consecutive days',
      current: bestStreak,
      target: 3,
      unitTh: 'วัน',
      unitEn: 'days',
      coinReward: 30,
    },
    {
      id: 'streak-7',
      category: 'streak',
      iconKey: 'spark',
      accentHex: '#DC8B2E',
      titleTh: 'วันดูแลตัวเองต่อเนื่อง 7 วัน',
      titleEn: '7 Self-Care Days',
      descTh: 'ดูแลตัวเองและบันทึกประจำวันต่อเนื่องครบ 1 สัปดาห์เต็ม',
      descEn: 'Keep your Self-Care Days going gently for a full 7-day week',
      current: bestStreak,
      target: 7,
      unitTh: 'วัน',
      unitEn: 'days',
      coinReward: 50,
    },
    {
      id: 'streak-14',
      category: 'streak',
      iconKey: 'flame',
      accentHex: '#D9822B',
      titleTh: 'วันดูแลตัวเองต่อเนื่อง 14 วัน',
      titleEn: '14 Self-Care Days',
      descTh: 'ดูแลใจและบันทึกความคืบหน้าต่อเนื่องครบ 2 สัปดาห์เต็ม',
      descEn: 'Stay gently active with logs, goals, or mood for 14 consecutive days',
      current: bestStreak,
      target: 14,
      unitTh: 'วัน',
      unitEn: 'days',
      coinReward: 80,
    },
    {
      id: 'streak-30',
      category: 'streak',
      iconKey: 'flame',
      accentHex: '#C25927',
      titleTh: 'วันดูแลตัวเองต่อเนื่อง 30 วัน',
      titleEn: '30 Self-Care Days',
      descTh: 'ดูแลตัวเองและค่อยๆ ก้าวไปข้างหน้าอย่างต่อเนื่องครบ 1 เดือนเต็ม',
      descEn: 'Build 30 consecutive Self-Care Days of journaling or goal progress',
      current: bestStreak,
      target: 30,
      unitTh: 'วัน',
      unitEn: 'days',
      coinReward: 150,
    },
    {
      id: 'streak-100',
      category: 'streak',
      iconKey: 'century',
      accentHex: '#9A3412',
      titleTh: 'วันดูแลตัวเองต่อเนื่อง 100 วัน',
      titleEn: '100 Self-Care Days',
      descTh: 'ดูแลตัวเองอย่างอ่อนโยนและสม่ำเสมอครบ 100 วัน เก่งมากๆ เลย',
      descEn: 'Achieve an extraordinary 100 consecutive Self-Care Days',
      current: bestStreak,
      target: 100,
      unitTh: 'วัน',
      unitEn: 'days',
      coinReward: 250,
    },

    // === CAT COLLECTOR & GOLDEN SECRET CAT MILESTONES ===
    {
      id: 'cat-5',
      category: 'cats',
      iconKey: 'cat_first',
      accentHex: '#2F6B4F',
      titleTh: 'บ้านเหมียวแสนอบอุ่น 5 ตัว',
      titleEn: '5 Companion Cats Collected',
      descTh: 'ปลดล็อกน้องแมวคู่ใจสะสมครบ 5 ตัว',
      descEn: 'Collect and unlock 5 companion cats across your goals',
      current: unlockedCatsCount,
      target: 5,
      unitTh: 'ตัว',
      unitEn: 'cats',
      coinReward: 40,
    },
    {
      id: 'cat-10',
      category: 'cats',
      iconKey: 'cat_ten',
      accentHex: '#4E8E68',
      titleTh: 'ปลดล็อกสวนแมว (10 ตัว)',
      titleEn: '10 Companion Cats Collected',
      descTh: 'สะสมน้องแมวคู่ใจครบ 10 ตัวเพื่อเปิดฉากสวนแมวส่วนตัว',
      descEn: 'Unlock 10 companion cats to open your Private Cat Garden',
      current: unlockedCatsCount,
      target: 10,
      unitTh: 'ตัว',
      unitEn: 'cats',
      coinReward: 70,
    },
    {
      id: 'cat-15',
      category: 'cats',
      iconKey: 'cat_ten',
      accentHex: '#7B4FA3',
      titleTh: 'คนรักแมวตัวจริง 15 ตัว',
      titleEn: '15 Companion Cats Collected',
      descTh: 'ดูแลและปลดล็อกน้องแมวคู่ใจในบ้านสะสมครบ 15 ตัว',
      descEn: 'Build a thriving cattery with 15 unlocked companion cats',
      current: unlockedCatsCount,
      target: 15,
      unitTh: 'ตัว',
      unitEn: 'cats',
      coinReward: 100,
    },
    {
      id: 'cat-20',
      category: 'cats',
      iconKey: 'cat_champ',
      accentHex: '#9B4D8A',
      titleTh: 'อาณาจักรเหมียว 20 ตัว',
      titleEn: '20 Companion Cats Collected',
      descTh: 'สะสมน้องแมวคู่ใจครบ 20 ตัว ใกล้ครบทุกสายพันธุ์แล้ว!',
      descEn: 'Collect 20 companion cats in your Cattery Journal sanctuary',
      current: unlockedCatsCount,
      target: 20,
      unitTh: 'ตัว',
      unitEn: 'cats',
      coinReward: 150,
    },
    {
      id: 'cat-secret-1',
      category: 'cats',
      iconKey: 'hof_star',
      accentHex: '#D4942A',
      titleTh: 'แมวซีเคร็ตสีทองตัวแรก',
      titleEn: 'First Golden Secret Cat',
      descTh: 'ปลดล็อกน้องแมวซีเคร็ตสุดหายากตัวแรกสำเร็จ',
      descEn: 'Unlock your very first rare Golden Secret Cat',
      current: unlockedSecretCatsCount,
      target: 1,
      unitTh: 'ตัว',
      unitEn: 'cat',
      coinReward: 60,
    },
    {
      id: 'cat-champ-3',
      category: 'cats',
      iconKey: 'cat_champ',
      accentHex: '#C44D6D',
      titleTh: 'ผู้ปั้นเจ้าเหมียวแชมป์ 3 ตัว',
      titleEn: '3 Champion Cats Raised',
      descTh: 'ดูแลและให้อาหารน้องแมวจนเติบโตถึงระยะ 4 (500 แต้มความผูกพัน) ครบ 3 ตัว',
      descEn: 'Raise 3 companion cats all the way to Stage 4 Champion (500 Bond Points each)',
      current: championCatsCount,
      target: 3,
      unitTh: 'ตัว',
      unitEn: 'cats',
      coinReward: 150,
    },

    // === CAT CARE (FEED + PET COMBINED) MILESTONES ===
    {
      id: 'cat-care-20',
      category: 'cats',
      iconKey: 'cat_chef',
      accentHex: '#D6893B',
      titleTh: 'ทาสแมวมือใหม่ 20 ครั้ง',
      titleEn: '20 Cat Care Moments',
      descTh: 'ป้อนอาหารหรือลูบหัวน้องแมวในบ้านสะสมครบ 20 ครั้ง',
      descEn: 'Feed or pet your companion cats 20 times in total',
      current: totalCatCareCount,
      target: 20,
      unitTh: 'ครั้ง',
      unitEn: 'times',
      coinReward: 30,
    },
    {
      id: 'cat-care-50',
      category: 'cats',
      iconKey: 'cat_chef',
      accentHex: '#C26D27',
      titleTh: 'คนดูแลแมวแสนอบอุ่น 50 ครั้ง',
      titleEn: '50 Cat Care Moments',
      descTh: 'ป้อนอาหารหรือลูบหัวน้องแมวสะสมครบ 50 ครั้ง',
      descEn: 'Feed or pet your companion cats 50 times in total',
      current: totalCatCareCount,
      target: 50,
      unitTh: 'ครั้ง',
      unitEn: 'times',
      coinReward: 60,
    },
    {
      id: 'cat-care-100',
      category: 'cats',
      iconKey: 'cat_chef',
      accentHex: '#A6541B',
      titleTh: 'ทาสแมวดีเด่น 100 ครั้ง',
      titleEn: '100 Cat Care Moments',
      descTh: 'ป้อนอาหารหรือลูบหัวน้องแมวสะสมครบ 100 ครั้ง',
      descEn: 'Feed or pet your companion cats 100 times in total',
      current: totalCatCareCount,
      target: 100,
      unitTh: 'ครั้ง',
      unitEn: 'times',
      coinReward: 100,
    },

    // === GOALS MILESTONES ===
    {
      id: 'goal-complete-3',
      category: 'goals',
      iconKey: 'goal_done',
      accentHex: '#2F6B4F',
      titleTh: 'ผู้พิชิต 3 เป้าหมายสำเร็จ',
      titleEn: '3 Major Goals Completed',
      descTh: 'ทำเป้าหมายหลักสำเร็จครบ 100% หรือจบเข้าคลังเกียรติยศครบ 3 เป้าหมาย',
      descEn: 'Reach 100% completion on 3 major life goals',
      current: completedGoalsCount,
      target: 3,
      unitTh: 'เป้า',
      unitEn: 'goals',
      coinReward: 160,
    },
    {
      id: 'hof-3',
      category: 'goals',
      iconKey: 'hof_star',
      accentHex: '#B5721A',
      titleTh: 'หอเกียรติยศ 3 ดาว (Hall of Fame)',
      titleEn: '3 Hall of Fame Graduates',
      descTh: 'ส่งน้องแมวที่อิ่มและบรรลุเป้า ≥70% เข้าคลัง Hall of Fame ครบ 3 ตัว',
      descEn: 'Graduate 3 well-fed companion cats into your Hall of Fame',
      current: hallOfFameCatsCount,
      target: 3,
      unitTh: 'ตัว',
      unitEn: 'cats',
      coinReward: 180,
    },
    {
      id: 'six-dimensions',
      category: 'goals',
      iconKey: 'six_dims',
      accentHex: '#35699E',
      titleTh: 'ลงมือจริงครบ 6 มิติชีวิต',
      titleEn: 'Active Across All 6 Dimensions',
      descTh: 'มีเป้าหมายและบันทึกความคืบหน้าจริงครบทั้ง งาน เงิน ความสัมพันธ์ พัฒนา กาย และใจ',
      descEn: 'Log real progress in goals across all 6 core life dimensions',
      current: activeDimsWithProgressCount,
      target: 6,
      unitTh: 'มิติ',
      unitEn: 'dims',
      coinReward: 120,
    },

    // === JOURNAL LOGGER (NOTES + TRANSACTIONS + MOOD DAYS) MILESTONES ===
    {
      id: 'journal-log-10',
      category: 'journal',
      iconKey: 'journal_15',
      accentHex: '#63AD86',
      titleTh: 'นักจดบันทึกเริ่มต้น 10 รายการ',
      titleEn: '10 Journal & Mood Logs',
      descTh: 'จดบันทึกประจำวัน การเงิน หรือสีอารมณ์สะสมรวมครบ 10 รายการ',
      descEn: 'Record 10 combined journal notes, transactions, or daily mood logs',
      current: totalJournalLogsCount,
      target: 10,
      unitTh: 'รายการ',
      unitEn: 'logs',
      coinReward: 30,
    },
    {
      id: 'journal-log-30',
      category: 'journal',
      iconKey: 'journal_15',
      accentHex: '#468C69',
      titleTh: 'นักบันทึกสม่ำเสมอ 30 รายการ',
      titleEn: '30 Journal & Mood Logs',
      descTh: 'จดบันทึกประจำวัน การเงิน หรือสีอารมณ์สะสมรวมครบ 30 รายการ',
      descEn: 'Record 30 combined journal notes, transactions, or daily mood logs',
      current: totalJournalLogsCount,
      target: 30,
      unitTh: 'รายการ',
      unitEn: 'logs',
      coinReward: 60,
    },
    {
      id: 'journal-log-50',
      category: 'journal',
      iconKey: 'journal_15',
      accentHex: '#2F6B4F',
      titleTh: 'นักบันทึกตัวยง 50 รายการ',
      titleEn: '50 Journal & Mood Logs',
      descTh: 'จดบันทึกประจำวัน การเงิน หรือสีอารมณ์สะสมรวมครบ 50 รายการ',
      descEn: 'Record 50 combined journal notes, transactions, or daily mood logs',
      current: totalJournalLogsCount,
      target: 50,
      unitTh: 'รายการ',
      unitEn: 'logs',
      coinReward: 100,
    },
    {
      id: 'mood-30',
      category: 'journal',
      iconKey: 'mood_7',
      accentHex: '#A84664',
      titleTh: 'สำรวจใจครบ 30 วัน',
      titleEn: '30-Day Mood Tracker',
      descTh: 'บันทึกสีอารมณ์ประจำวันสะสมครบ 30 วันเพื่อเข้าใจจังหวะใจระยะยาว',
      descEn: 'Log your daily mood color across 30 days to map your emotional rhythm',
      current: moodDaysCount,
      target: 30,
      unitTh: 'วัน',
      unitEn: 'days',
      coinReward: 100,
    },
  ];

  const items: MilestoneItem[] = rawDefs.map((def) => {
    const capped = Math.min(def.current, def.target);
    const pct = Math.min(100, Math.round((capped / Math.max(1, def.target)) * 100));
    return {
      ...def,
      earned: def.current >= def.target,
      pct,
    };
  });

  const earnedCount = items.filter((i) => i.earned).length;
  const totalCoinsEarned = items.reduce((sum, i) => (i.earned ? sum + i.coinReward : sum), 0);

  return {
    items,
    earnedCount,
    lockedCount: items.length - earnedCount,
    currentStreak,
    bestStreak,
    totalCoinsEarned,
  };
}

export function formatMilestoneProgress(item: MilestoneItem, lang: AppLanguage): string {
  const unit = lang === 'en' ? item.unitEn : item.unitTh;
  const shown = Math.min(item.current, item.target);
  return `${shown.toLocaleString(lang === 'en' ? 'en-US' : 'th-TH')} / ${item.target.toLocaleString(
    lang === 'en' ? 'en-US' : 'th-TH'
  )} ${unit}`;
}
