import { DIMENSIONS, formatLocalDateKey } from '../data/dimensions';
import type { AppLanguage, AppState } from '../types/journal';

export type MilestoneCategory = 'streak' | 'cats' | 'goals' | 'journal';

export interface MilestoneItem {
  id: string;
  category: MilestoneCategory;
  iconKey:
    | 'spark'
    | 'flame'
    | 'cat_first'
    | 'cat_ten'
    | 'cat_champ'
    | 'cat_chef'
    | 'goal_done'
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

export function computeStreakStats(state: AppState): {
  currentStreak: number;
  bestStreak: number;
  activeDateSet: Set<string>;
} {
  const activeDateSet = new Set<string>();

  for (const [dateKey, log] of Object.entries(state.dailyLogs)) {
    const hasGoal = Object.values(log.goalProgress || {}).some((v) => v > 0);
    if (hasGoal || Boolean(log.moodScore) || Boolean(log.tarotDraw)) {
      activeDateSet.add(dateKey);
    }
  }

  for (const entry of state.bujoEntries) {
    if (entry.status === 'done' || entry.content.trim().length > 0) {
      activeDateSet.add(entry.date);
    }
  }

  for (const tx of state.transactions) {
    activeDateSet.add(tx.date);
  }

  const todayKey = formatLocalDateKey();
  const yesterdayKey = addDays(todayKey, -1);

  // Current streak: starts from today if active today, otherwise yesterday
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

export function computeMilestones(state: AppState): MilestoneSummary {
  const { currentStreak, bestStreak } = computeStreakStats(state);

  const unlockedCatsCount = state.cats.filter((c) => c.unlocked).length;
  const championCatsCount = state.cats.filter((c) => c.unlocked && c.xp >= 500).length;
  const totalMealsEaten = state.cats.reduce((sum, c) => sum + (c.mealsEaten || 0), 0);
  const completedGoalsCount = state.goals.filter(
    (g) => g.totalTarget > 0 && g.currentProgress >= g.totalTarget
  ).length;
  const activeDimsCount = DIMENSIONS.filter((d) =>
    state.goals.some((g) => g.dimension === d.id)
  ).length;
  const journalCount = state.bujoEntries.length;
  const moodDaysCount = Object.values(state.dailyLogs).filter((l) => Boolean(l.moodScore)).length;

  const rawDefs: Omit<MilestoneItem, 'earned' | 'pct'>[] = [
    {
      id: 'streak-3',
      category: 'streak',
      iconKey: 'spark',
      accentHex: '#D9822B',
      titleTh: 'จุดประกาย 3 วันติด',
      titleEn: '3-Day Spark Streak',
      descTh: 'บันทึกความคืบหน้า อารมณ์ หรือทำภารกิจต่อเนื่อง 3 วัน',
      descEn: 'Stay active with logs, goals, or mood for 3 consecutive days',
      current: bestStreak,
      target: 3,
      unitTh: 'วัน',
      unitEn: 'days',
      coinReward: 50,
    },
    {
      id: 'streak-10',
      category: 'streak',
      iconKey: 'flame',
      accentHex: '#C25927',
      titleTh: 'วินัยแกร่ง 10 วันติด',
      titleEn: '10-Day Streak',
      descTh: 'ดูแลตัวเองและลงมือทำอย่างต่อเนื่องครบ 10 วันรวด',
      descEn: 'Keep an unbroken 10-day streak of journaling or goal progress',
      current: bestStreak,
      target: 10,
      unitTh: 'วัน',
      unitEn: 'days',
      coinReward: 120,
    },
    {
      id: 'cat-1',
      category: 'cats',
      iconKey: 'cat_first',
      accentHex: '#2F6B4F',
      titleTh: 'เหมียวคู่ใจตัวแรก',
      titleEn: 'First Cat Unlocked',
      descTh: 'เริ่มลงมือทำเป้าหมายแรกจนปลดล็อคน้องแมวตัวแรก',
      descEn: 'Log first progress on a goal to reveal your first companion cat',
      current: unlockedCatsCount,
      target: 1,
      unitTh: 'ตัว',
      unitEn: 'cat',
      coinReward: 60,
    },
    {
      id: 'cat-10',
      category: 'cats',
      iconKey: 'cat_ten',
      accentHex: '#7B4FA3',
      titleTh: 'บ้านแมว 10 ตัว (10th Cat)',
      titleEn: '10th Cat Unlocked',
      descTh: 'ปลดล็อคน้องแมวคู่ใจจากเป้าหมายต่างๆ ครบ 10 ตัว',
      descEn: 'Unlock 10 companion cats across your life goals',
      current: unlockedCatsCount,
      target: 10,
      unitTh: 'ตัว',
      unitEn: 'cats',
      coinReward: 200,
    },
    {
      id: 'cat-champ',
      category: 'cats',
      iconKey: 'cat_champ',
      accentHex: '#C44D6D',
      titleTh: 'เจ้าเหมียวแชมป์เต็มวัย',
      titleEn: 'Champion Cat Raised',
      descTh: 'ให้อาหารและดูแลน้องแมวจนเติบโตถึงระยะ 4 (500 XP)',
      descEn: 'Raise any companion cat to Stage 4 Champion (500 XP)',
      current: championCatsCount,
      target: 1,
      unitTh: 'ตัว',
      unitEn: 'cat',
      coinReward: 120,
    },
    {
      id: 'cat-meals-20',
      category: 'cats',
      iconKey: 'cat_chef',
      accentHex: '#C26D27',
      titleTh: 'เชฟเหมียว 20 มื้ออร่อย',
      titleEn: '20 Cat Meals Served',
      descTh: 'ป้อนอาหารหรือขนมให้น้องแมวในบ้านครบ 20 มื้อ',
      descEn: 'Feed your companion cats 20 meals or treats in total',
      current: totalMealsEaten,
      target: 20,
      unitTh: 'มื้อ',
      unitEn: 'meals',
      coinReward: 80,
    },
    {
      id: 'goal-complete-1',
      category: 'goals',
      iconKey: 'goal_done',
      accentHex: '#2F6B4F',
      titleTh: 'ผู้พิชิตเป้าหมายสำเร็จ',
      titleEn: 'Goal Finisher',
      descTh: 'ทำเป้าหมายหลักสำเร็จครบ 100% อย่างน้อย 1 เป้าหมาย',
      descEn: 'Reach 100% progress on at least 1 major goal',
      current: completedGoalsCount,
      target: 1,
      unitTh: 'เป้า',
      unitEn: 'goal',
      coinReward: 150,
    },
    {
      id: 'six-dimensions',
      category: 'goals',
      iconKey: 'six_dims',
      accentHex: '#35699E',
      titleTh: 'สมดุลครบ 6 มิติชีวิต',
      titleEn: 'All 6 Life Dimensions',
      descTh: 'มีเป้าหมายดูแลครบทั้ง งาน เงิน ความสัมพันธ์ พัฒนา กาย และใจ',
      descEn: 'Have active goals across all 6 core life dimensions',
      current: activeDimsCount,
      target: 6,
      unitTh: 'มิติ',
      unitEn: 'dims',
      coinReward: 100,
    },
    {
      id: 'journal-15',
      category: 'journal',
      iconKey: 'journal_15',
      accentHex: '#5FA380',
      titleTh: 'นักบันทึกตัวจริง 15 โน้ต',
      titleEn: '15 Bullet Journal Notes',
      descTh: 'จดบันทึก งาน ไอเดีย หรือความฝันสะสมครบ 15 รายการ',
      descEn: 'Capture 15 tasks, notes, ideas, or memories in your journal',
      current: journalCount,
      target: 15,
      unitTh: 'รายการ',
      unitEn: 'notes',
      coinReward: 70,
    },
    {
      id: 'mood-7',
      category: 'journal',
      iconKey: 'mood_7',
      accentHex: '#A84664',
      titleTh: 'สำรวจใจครบ 7 วัน',
      titleEn: '7-Day Mood Tracker',
      descTh: 'บันทึกสีอารมณ์ประจำวันครบ 7 วันเพื่อเข้าใจจังหวะใจตัวเอง',
      descEn: 'Log your daily mood color for 7 days',
      current: moodDaysCount,
      target: 7,
      unitTh: 'วัน',
      unitEn: 'days',
      coinReward: 70,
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
