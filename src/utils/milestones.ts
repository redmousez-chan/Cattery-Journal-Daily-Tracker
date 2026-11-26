import { DIMENSIONS, formatLocalDateKey } from '../data/dimensions';
import { getLogicalTodayKey } from './logicalDate';
import type { AppLanguage, AppState } from '../types/journal';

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

export function computeStreakStats(state: AppState): {
  currentStreak: number;
  bestStreak: number;
  activeDateSet: Set<string>;
} {
  const activeDateSet = new Set<string>();

  for (const [dateKey, log] of Object.entries(state.dailyLogs)) {
    const hasGoal = Object.values(log.goalProgress || {}).some((v) => v > 0);
    if (hasGoal || Boolean(log.moodScore) || Boolean(log.tarotDraw) || Boolean(log.restDay)) {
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

  const todayKey = getLogicalTodayKey(state.customDayStart);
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
  const hallOfFameCatsCount = state.cats.filter((c) => c.inHallOfFame).length;
  const totalMealsEaten = state.cats.reduce((sum, c) => sum + (c.mealsEaten || 0), 0);
  const completedGoalsCount = state.goals.filter(
    (g) =>
      (g.totalTarget > 0 && g.currentProgress >= g.totalTarget) ||
      g.completionOutcome === 'hall_of_fame'
  ).length;
  // Requires actual logged progress > 0 in all 6 dimensions, not just creating empty goals
  const activeDimsWithProgressCount = DIMENSIONS.filter((d) =>
    state.goals.some((g) => g.dimension === d.id && g.currentProgress > 0)
  ).length;
  const journalCount = state.bujoEntries.length;
  const moodDaysCount = Object.values(state.dailyLogs).filter((l) => Boolean(l.moodScore)).length;

  const rawDefs: Omit<MilestoneItem, 'earned' | 'pct'>[] = [
    {
      id: 'streak-14',
      category: 'streak',
      iconKey: 'spark',
      accentHex: '#D9822B',
      titleTh: 'วินัยต่อเนื่อง 14 วันติด',
      titleEn: '14-Day Steady Streak',
      descTh: 'บันทึกความคืบหน้า อารมณ์ หรือทำภารกิจต่อเนื่องครบ 2 สัปดาห์เต็ม',
      descEn: 'Stay consistently active with logs, goals, or mood for 14 consecutive days',
      current: bestStreak,
      target: 14,
      unitTh: 'วัน',
      unitEn: 'days',
      coinReward: 60,
    },
    {
      id: 'streak-30',
      category: 'streak',
      iconKey: 'flame',
      accentHex: '#C25927',
      titleTh: 'นักสร้างนิสัย 30 วันติด',
      titleEn: '30-Day Habit Builder',
      descTh: 'ดูแลตัวเองและลงมือทำอย่างต่อเนื่องครบ 1 เดือนเต็มโดยไม่ขาดสาย',
      descEn: 'Maintain an unbroken 30-day streak of journaling or goal progress',
      current: bestStreak,
      target: 30,
      unitTh: 'วัน',
      unitEn: 'days',
      coinReward: 120,
    },
    {
      id: 'streak-100',
      category: 'streak',
      iconKey: 'century',
      accentHex: '#9A3412',
      titleTh: 'ตำนานความสม่ำเสมอ 100 วันติด',
      titleEn: '100-Day Century Legend',
      descTh: 'สร้างวินัยระยะยาวต่อเนื่อง 100 วันติด ระดับมาสเตอร์ตัวจริง',
      descEn: 'Achieve an extraordinary 100 consecutive days of daily tracking',
      current: bestStreak,
      target: 100,
      unitTh: 'วัน',
      unitEn: 'days',
      coinReward: 250,
    },
    {
      id: 'cat-3',
      category: 'cats',
      iconKey: 'cat_first',
      accentHex: '#2F6B4F',
      titleTh: 'ครอบครัวเหมียว 3 ตัว',
      titleEn: '3 Companion Cats Unlocked',
      descTh: 'เริ่มลงมือทำและปลดล็อคน้องแมวคู่ใจจากเป้าหมายต่างๆ ครบ 3 ตัว',
      descEn: 'Log progress across 3 different goals to welcome 3 companion cats',
      current: unlockedCatsCount,
      target: 3,
      unitTh: 'ตัว',
      unitEn: 'cats',
      coinReward: 60,
    },
    {
      id: 'cat-11',
      category: 'cats',
      iconKey: 'cat_ten',
      accentHex: '#7B4FA3',
      titleTh: 'ปลดล็อคสวนแมว (11 ตัว)',
      titleEn: 'Cat Garden Unlocked (11 Cats)',
      descTh: 'ดูแลและปลดล็อคน้องแมวคู่ใจสะสมครบ 11 ตัวเพื่อเปิดฉากสวนแมว',
      descEn: 'Unlock 11 companion cats across your goals to open the Cat Garden',
      current: unlockedCatsCount,
      target: 11,
      unitTh: 'ตัว',
      unitEn: 'cats',
      coinReward: 180,
    },
    {
      id: 'cat-champ-3',
      category: 'cats',
      iconKey: 'cat_champ',
      accentHex: '#C44D6D',
      titleTh: 'ผู้ปั้นเจ้าเหมียวแชมป์ 3 ตัว',
      titleEn: '3 Champion Cats Raised',
      descTh: 'ดูแลและให้อาหารน้องแมวจนเติบโตถึงระยะ 4 (500 XP) ครบ 3 ตัว',
      descEn: 'Raise 3 companion cats all the way to Stage 4 Champion (500 XP each)',
      current: championCatsCount,
      target: 3,
      unitTh: 'ตัว',
      unitEn: 'cats',
      coinReward: 150,
    },
    {
      id: 'cat-meals-100',
      category: 'cats',
      iconKey: 'cat_chef',
      accentHex: '#C26D27',
      titleTh: 'เชฟเหมียวมือทอง 100 มื้อ',
      titleEn: '100 Cat Meals Served',
      descTh: 'ทำเป้าหมายเก็บอาหารและป้อนให้น้องแมวในบ้านสะสมครบ 100 มื้อ',
      descEn: 'Earn food from goals and serve 100 meals or treats to your cats',
      current: totalMealsEaten,
      target: 100,
      unitTh: 'มื้อ',
      unitEn: 'meals',
      coinReward: 100,
    },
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
    {
      id: 'journal-60',
      category: 'journal',
      iconKey: 'journal_15',
      accentHex: '#5FA380',
      titleTh: 'นักบันทึกตัวยง 60 รายการ',
      titleEn: '60 Bullet Journal Entries',
      descTh: 'จดบันทึก งาน มื้ออาหาร ไอเดีย หรือความฝันสะสมครบ 60 รายการ',
      descEn: 'Capture 60 tasks, meals, ideas, or reflections in your journal',
      current: journalCount,
      target: 60,
      unitTh: 'รายการ',
      unitEn: 'notes',
      coinReward: 90,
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
