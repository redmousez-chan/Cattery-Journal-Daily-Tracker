import {
  CAT_COATS,
  CAT_ROOM_SHOP_ITEMS,
  SECRET_CATS,
  formatLocalDateKey,
} from './dimensions';
import { getLogicalTodayDate } from '../utils/logicalDate';
import type {
  AppLanguage,
  AppState,
  BuJoEntry,
  CatCoat,
  CatSanctuaryScene,
  CompanionCat,
  DailyTrackerLog,
  FinanceTransaction,
  Goal,
  HealthDailyRecord,
  LifeDimension,
  ShoppingItem,
  TodoItem,
} from '../types/journal';

export const DEMO_MODE_ACTIVE_KEY = 'cattery_demo_mode_active_v1';
export const DEMO_BACKUP_STATE_KEY = 'cattery_demo_real_backup_v1';

export function isDemoModeStored(): boolean {
  try {
    return localStorage.getItem(DEMO_MODE_ACTIVE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setDemoModeStored(active: boolean): void {
  try {
    if (active) {
      localStorage.setItem(DEMO_MODE_ACTIVE_KEY, 'true');
    } else {
      localStorage.removeItem(DEMO_MODE_ACTIVE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function saveRealBackupSnapshot(state: AppState): void {
  try {
    // Only write real backup if none exists yet so toggling language inside Demo Mode never overwrites real data
    if (!localStorage.getItem(DEMO_BACKUP_STATE_KEY)) {
      localStorage.setItem(DEMO_BACKUP_STATE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function readRealBackupSnapshot(): AppState | null {
  try {
    const raw = localStorage.getItem(DEMO_BACKUP_STATE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AppState;
  } catch {
    return null;
  }
}

export function clearDemoModeBackup(): void {
  try {
    localStorage.removeItem(DEMO_BACKUP_STATE_KEY);
    localStorage.removeItem(DEMO_MODE_ACTIVE_KEY);
  } catch {
    // ignore storage errors
  }
}

function dateOffsetKey(baseDate: Date, deltaDays: number): string {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + deltaDays);
  return formatLocalDateKey(d);
}

const BP_READINGS: Array<{ sys: number; dia: number; pulse: number }> = [
  { sys: 118, dia: 78, pulse: 68 },
  { sys: 122, dia: 80, pulse: 72 },
  { sys: 115, dia: 75, pulse: 66 },
  { sys: 120, dia: 79, pulse: 70 },
  { sys: 116, dia: 76, pulse: 67 },
  { sys: 124, dia: 81, pulse: 74 },
  { sys: 117, dia: 77, pulse: 69 },
  { sys: 119, dia: 78, pulse: 71 },
  { sys: 114, dia: 74, pulse: 65 },
  { sys: 121, dia: 80, pulse: 73 },
];

const DEMO_SCENES: CatSanctuaryScene[] = ['room', 'bedroom', 'garden', 'study'];

const DEMO_MOOD_SCORES: Array<3 | 4 | 5> = [5, 4, 5, 4, 3, 5, 4, 5, 4, 5];

const DEMO_SUB_EMOTIONS: Record<3 | 4 | 5, string[][]> = {
  5: [
    ['grateful', 'energized'],
    ['proud', 'joyful'],
    ['peaceful', 'motivated'],
  ],
  4: [
    ['calm', 'content'],
    ['focused', 'hopeful'],
    ['relaxed', 'grateful'],
  ],
  3: [
    ['tired', 'calm'],
    ['neutral', 'reflective'],
  ],
};

const DEMO_ACTIVITIES: string[][] = [
  ['act-exercise', 'act-cat', 'act-coffee'],
  ['act-work', 'act-family', 'act-cat'],
  ['act-relax', 'act-cat', 'act-exercise'],
  ['act-work', 'act-coffee', 'act-relax'],
  ['act-family', 'act-exercise', 'act-cat'],
];

const ROOM_PLACED_DECOR_IDS = [
  'ceramic_bowl',
  'cardboard_fort',
  'catnip_pot',
  'soft_rug',
  'sunbeam_window_hammock',
  'plush_donut_bed',
  'luxury_cat_tree',
  'cozy_floor_lamp',
  'ceramic_water_fountain',
  'hanging_leaf_macrame',
];

const PARK_PLACED_DECOR_IDS = [
  'catnip_pot',
  'cardboard_scratcher',
  'soft_rug',
  'plush_donut_bed',
  'luxury_cat_tree',
  'ceramic_bowl',
];

export function buildDemoAppState(baseState: AppState, language: AppLanguage): AppState {
  const isEn = language === 'en';
  const todayDate = getLogicalTodayDate(baseState.customDayStart);
  const todayKey = formatLocalDateKey(todayDate);
  const created30Key = dateOffsetKey(todayDate, -30);
  const targetFutureKey = dateOffsetKey(todayDate, 60);
  const nowIso = new Date().toISOString();

  // 1. Core Demo Goals (mix of in-progress & 100% completed across all 6 life dimensions)
  const coreGoals: Goal[] = [
    {
      id: 'demo-goal-water',
      title: isEn ? 'Drink 8 glasses of water' : 'ดื่มน้ำสะอาดวันละ 8 แก้ว',
      vision: isEn ? 'Stay hydrated and energized every day' : 'เติมความสดชื่นให้ร่างกายทุกวัน',
      dimension: 'physical',
      horizon: 'day',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Drink 1 glass of clean water' : 'ดื่มน้ำสะอาด 1 แก้ว',
      unit: isEn ? 'glasses' : 'แก้ว',
      totalTarget: 240,
      currentProgress: 214,
      trackingMode: 'periodic',
      periodTarget: 8,
      frequency: 'daily',
      dailyTarget: 8,
      catCoat: 'cow_cat',
      rewardUnitLabel: isEn ? 'Drink 8 glasses/day for 100 cat food' : 'ดื่มครบ 8 แก้ว/วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '10:00',
      reminderPeriods: ['morning', 'midday', 'evening'],
      miniHabitLabel: isEn ? 'Drink 1 glass of clean water' : 'ดื่มน้ำสะอาด 1 แก้ว',
      miniHabitTarget: 1,
      createdAt: created30Key,
    },
    {
      id: 'demo-goal-steps',
      title: isEn ? 'Walk 8,000 steps daily' : 'เดินวันละ 8,000 ก้าว',
      vision: isEn ? 'Keep heart & joints strong every day' : 'หัวใจแข็งแรงและขยับร่างกายสม่ำเสมอ',
      dimension: 'physical',
      horizon: 'day',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Take a brisk 15-min walk' : 'เดินเร็ว 15 นาทีรอบบ้านหรือสวน',
      unit: isEn ? 'steps' : 'ก้าว',
      totalTarget: 240000,
      currentProgress: 256400,
      trackingMode: 'periodic',
      periodTarget: 8000,
      frequency: 'daily',
      dailyTarget: 8000,
      catCoat: 'abyssinian',
      rewardUnitLabel: isEn ? 'Walk 8,000 steps/day for 100 cat food' : 'เดินครบ 8,000 ก้าว/วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '17:30',
      reminderPeriods: ['evening'],
      miniHabitLabel: isEn ? 'Walk 1,000 light steps' : 'เดินเบาๆ 1,000 ก้าว',
      miniHabitTarget: 1000,
      healthConnectAutoSync: true,
      healthConnectMetric: 'steps',
      createdAt: created30Key,
    },
    {
      id: 'demo-goal-sugarfree',
      title: isEn ? 'No sugary snacks' : 'งดของหวานและชานม',
      vision: isEn ? 'Stable energy and balanced blood sugar' : 'ลดน้ำตาลเพื่อสุขภาพระยะยาวและหุ่นสดใส',
      dimension: 'physical',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Choose unsweetened tea or fruit instead' : 'เลือกดื่มน้ำเปล่าหรือชาไม่หวานแทนขนม',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 26,
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'turkish_angora',
      rewardUnitLabel: isEn ? '1 sugar-free day for 100 cat food' : 'งดของหวานครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '14:00',
      reminderPeriods: ['midday'],
      isNegativeHabit: true,
      habitTrigger: isEn ? 'Afternoon energy dip' : 'ง่วงช่วงบ่ายหลังอาหารเที่ยง',
      habitReplacement: isEn ? 'Sparkling water or unsweetened green tea' : 'น้ำเย็นหรือชาเขียวไม่หวาน',
      createdAt: created30Key,
    },
    {
      id: 'demo-goal-read',
      title: isEn ? 'Read 15 mins' : 'อ่านหนังสือวันละ 15 นาที',
      vision: isEn ? 'Learn something inspiring every evening' : 'เติมความรู้และพักสายตาจากหน้าจอก่อนนอน',
      dimension: 'growth',
      horizon: 'day',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Read 15 mins before bed' : 'อ่านหนังสือ 15 นาทีก่อนเข้านอน',
      unit: isEn ? 'mins' : 'นาที',
      totalTarget: 450,
      currentProgress: 385,
      trackingMode: 'periodic',
      periodTarget: 15,
      frequency: 'daily',
      dailyTarget: 15,
      catCoat: 'bombay',
      rewardUnitLabel: isEn ? 'Read 15 mins/day for 100 cat food' : 'อ่านครบ 15 นาที/วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '21:00',
      reminderPeriods: ['night'],
      miniHabitLabel: isEn ? 'Read 5 mins' : 'อ่านหนังสือ 5 นาที',
      miniHabitTarget: 5,
      createdAt: created30Key,
    },
    {
      id: 'demo-goal-savings',
      title: isEn ? 'Monthly emergency savings' : 'ออมเงินสำรองรายเดือน',
      vision: isEn ? 'Build peace of mind with steady savings' : 'สร้างเกราะป้องกันทางการเงินอย่างอุ่นใจ',
      dimension: 'finance',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Set aside daily savings' : 'แบ่งเก็บออมเงินทุกสัปดาห์',
      unit: isEn ? 'USD' : 'บาท',
      totalTarget: isEn ? 1500 : 15000,
      currentProgress: isEn ? 1250 : 12500,
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: isEn ? 50 : 500,
      catCoat: 'siamese',
      rewardUnitLabel: isEn ? 'Save steadily to feed your Siamese cat' : 'ออมเงินสม่ำเสมอเพื่อเลี้ยงน้องวิเชียรมาศ',
      reminderTime: '20:00',
      reminderPeriods: ['evening'],
      createdAt: created30Key,
    },
    {
      id: 'demo-goal-work',
      title: isEn ? 'Morning deep work focus' : 'โฟกัสงานสำคัญช่วงเช้า',
      vision: isEn ? 'Finish top priorities before noon' : 'เคลียร์งานสำคัญให้จบไวไม่ค้างคา',
      dimension: 'work',
      horizon: 'day',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Complete 60 mins distraction-free work' : 'โฟกัสงานหลักแบบไม่จับมือถือ 60 นาที',
      unit: isEn ? 'mins' : 'นาที',
      totalTarget: 1800,
      currentProgress: 1800,
      trackingMode: 'periodic',
      periodTarget: 60,
      frequency: 'daily',
      dailyTarget: 60,
      catCoat: 'tuxedo',
      rewardUnitLabel: isEn ? '60 mins focus for 100 cat food' : 'โฟกัสครบ 60 นาที รับอาหารแมว 100 หน่วย',
      reminderTime: '09:00',
      reminderPeriods: ['morning'],
      createdAt: created30Key,
    },
    {
      id: 'demo-goal-meditate',
      title: isEn ? 'Evening mindful meditation' : 'นั่งสมาธิผ่อนคลายก่อนนอน',
      vision: isEn ? 'Calm mind and restorative deep sleep' : 'ใจสงบ ผ่อนคลายความเครียด และหลับสบาย',
      dimension: 'mental',
      horizon: 'day',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? '10 mins gentle breathing meditation' : 'ฝึกหายใจผ่อนคลาย 10 นาทีก่อนนอน',
      unit: isEn ? 'mins' : 'นาที',
      totalTarget: 300,
      currentProgress: 300,
      trackingMode: 'periodic',
      periodTarget: 10,
      frequency: 'daily',
      dailyTarget: 10,
      catCoat: 'grey_blue',
      rewardUnitLabel: isEn ? '10 mins meditation for 100 cat food' : 'ทำสมาธิครบ 10 นาที รับอาหารแมว 100 หน่วย',
      reminderTime: '21:30',
      reminderPeriods: ['night'],
      createdAt: created30Key,
    },
    {
      id: 'demo-goal-family',
      title: isEn ? 'Quality family & friends check-in' : 'โทรคุยหรือทานข้าวกับครอบครัว',
      vision: isEn ? 'Nurture warm bonds with loved ones' : 'รักษาสายใยอบอุ่นกับคนที่เรารักเสมอ',
      dimension: 'relationships',
      horizon: 'week',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Call or share a cozy meal together' : 'ทักทายหรือใช้เวลาร่วมกันอย่างตั้งใจ',
      unit: isEn ? 'times' : 'ครั้ง',
      totalTarget: 12,
      currentProgress: 10,
      trackingMode: 'periodic',
      periodTarget: 3,
      frequency: 'custom_weekly',
      daysPerWeek: 3,
      dailyTarget: 1,
      catCoat: 'calico',
      rewardUnitLabel: isEn ? '3 check-ins/week for 100 cat food' : 'ครบ 3 ครั้ง/สัปดาห์ รับอาหารแมว 100 หน่วย',
      reminderTime: '19:00',
      reminderPeriods: ['evening', 'weekend'],
      createdAt: created30Key,
    },
    // 4 Completed 100% Hall-of-Fame Goals (unlocks goal-complete-3 & hof-3 milestones!)
    {
      id: 'demo-goal-hof-work',
      title: isEn ? 'Q1 Project Launch Sprint' : 'ปิดโปรเจกต์สำคัญไตรมาสแรกสำเร็จ',
      dimension: 'work',
      horizon: 'month',
      targetDate: dateOffsetKey(todayDate, -5),
      actionPlanTitle: isEn ? 'Deliver milestone tasks' : 'ส่งมอบงานตามแผน',
      unit: isEn ? 'tasks' : 'งาน',
      totalTarget: 20,
      currentProgress: 20,
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'brown_tabby',
      rewardUnitLabel: isEn ? 'Completed 100%!' : 'ทำสำเร็จครบ 100%!',
      trackingEnded: true,
      completedAt: dateOffsetKey(todayDate, -5),
      completionOutcome: 'hall_of_fame',
      createdAt: dateOffsetKey(todayDate, -40),
    },
    {
      id: 'demo-goal-hof-finance',
      title: isEn ? '30-Day Expense Tracking Challenge' : 'จดรายรับ-รายจ่ายครบ 30 วัน',
      dimension: 'finance',
      horizon: 'month',
      targetDate: dateOffsetKey(todayDate, -3),
      actionPlanTitle: isEn ? 'Log daily expenses cleanly' : 'บันทึกรายจ่ายทุกวัน',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 30,
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'ginger',
      rewardUnitLabel: isEn ? 'Completed 100%!' : 'ทำสำเร็จครบ 100%!',
      trackingEnded: true,
      completedAt: dateOffsetKey(todayDate, -3),
      completionOutcome: 'hall_of_fame',
      createdAt: dateOffsetKey(todayDate, -35),
    },
    {
      id: 'demo-goal-hof-growth',
      title: isEn ? 'Finish 2 Inspiring Books' : 'อ่านหนังสือพัฒนาตัวเองจบ 2 เล่ม',
      dimension: 'growth',
      horizon: 'month',
      targetDate: dateOffsetKey(todayDate, -7),
      actionPlanTitle: isEn ? 'Read daily chapters' : 'อ่านวันละ 1 บท',
      unit: isEn ? 'chapters' : 'บท',
      totalTarget: 24,
      currentProgress: 24,
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'russian_blue',
      rewardUnitLabel: isEn ? 'Completed 100%!' : 'ทำสำเร็จครบ 100%!',
      trackingEnded: true,
      completedAt: dateOffsetKey(todayDate, -7),
      completionOutcome: 'hall_of_fame',
      createdAt: dateOffsetKey(todayDate, -38),
    },
    {
      id: 'demo-goal-hof-mental',
      title: isEn ? '21-Day Gratitude Journal' : 'เขียนเรื่องขอบคุณตัวเองครบ 21 วัน',
      dimension: 'mental',
      horizon: 'month',
      targetDate: dateOffsetKey(todayDate, -4),
      actionPlanTitle: isEn ? 'Write 3 gratitude lines' : 'เขียน 3 สิ่งที่ขอบคุณก่อนนอน',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 21,
      currentProgress: 21,
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'havana_brown',
      rewardUnitLabel: isEn ? 'Completed 100%!' : 'ทำสำเร็จครบ 100%!',
      trackingEnded: true,
      completedAt: dateOffsetKey(todayDate, -4),
      completionOutcome: 'hall_of_fame',
      createdAt: dateOffsetKey(todayDate, -32),
    },
  ];

  // 2. Unlock ALL 18 regular cat breeds + ALL 8 secret cats (high level, 100% fullness & happiness!)
  const coatGoalMap = new Map<CatCoat, Goal>();
  for (const g of coreGoals) {
    coatGoalMap.set(g.catCoat, g);
  }

  const allCoatKeys = Object.keys(CAT_COATS) as CatCoat[];
  const regularCats: CompanionCat[] = allCoatKeys.map((coatKey, idx) => {
    const meta = CAT_COATS[coatKey];
    const linkedGoal = coatGoalMap.get(coatKey);
    const isHof = Boolean(linkedGoal?.completionOutcome === 'hall_of_fame');
    const scene = DEMO_SCENES[idx % DEMO_SCENES.length];
    const defaultGoalTitle = isEn
      ? `${meta.nameEn}'s Mastery Goal`
      : `เป้าหมายประจำตัวของ${meta.defaultNameTh}`;

    return {
      id: `demo-cat-${coatKey}`,
      name: isEn ? meta.defaultNameEn : meta.defaultNameTh,
      coat: coatKey,
      dimension: meta.dimension,
      goalId: linkedGoal?.id || `demo-mastery-${coatKey}`,
      goalTitle: linkedGoal?.title || defaultGoalTitle,
      unlocked: true,
      unlockedAt: dateOffsetKey(todayDate, -Math.max(5, 30 - idx)),
      xp: 560 + (idx % 5) * 85, // Stage 4 Champion
      fullness: 100,
      happiness: 100,
      mealsEaten: 18 + (idx % 12),
      foodUnits: 140,
      lastFedAt: todayKey,
      lastProgressAt: todayKey,
      lastFullnessDecayDate: todayKey,
      inHallOfFame: isHof,
      hallOfFameAt: isHof ? linkedGoal?.completedAt || dateOffsetKey(todayDate, -3) : undefined,
      hallOfFameGoalTitle: isHof ? linkedGoal?.title : undefined,
      hallOfFameFinalPct: isHof ? 100 : undefined,
      preferredScene: scene,
      createdAt: created30Key,
    };
  });

  const secretCats: CompanionCat[] = SECRET_CATS.map((sc, idx) => ({
    id: `demo-${sc.id}`,
    name: isEn ? sc.nameEn : sc.nameTh,
    coat: sc.baseCoat,
    dimension: sc.dimension,
    goalId: `demo-secret-goal-${sc.id}`,
    goalTitle: isEn ? sc.titleEn : sc.titleTh,
    unlocked: true,
    unlockedAt: dateOffsetKey(todayDate, -10 - idx),
    xp: 720 + idx * 35,
    fullness: 100,
    happiness: 100,
    mealsEaten: 24 + idx * 3,
    foodUnits: 180,
    lastFedAt: todayKey,
    lastProgressAt: todayKey,
    lastFullnessDecayDate: todayKey,
    isSecret: true,
    secretId: sc.id,
    bondingXp: 480 + idx * 40,
    bondingLevel: 8 + (idx % 3),
    preferredScene: DEMO_SCENES[(idx + 1) % DEMO_SCENES.length],
    createdAt: created30Key,
  }));

  const allDemoCats: CompanionCat[] = [...regularCats, ...secretCats];

  // 3. Unlock ALL Room & Park Decorations
  const allShopIds = CAT_ROOM_SHOP_ITEMS.map((item) => item.id);
  const validRoomPlaced = ROOM_PLACED_DECOR_IDS.filter((id) => allShopIds.includes(id));
  const validParkPlaced = PARK_PLACED_DECOR_IDS.filter((id) => allShopIds.includes(id));

  // 4. Full 30-Day Journal Entries, Daily Logs, Health Connect Records & Finance Transactions
  const tagHealth = isEn ? 'Health' : 'สุขภาพ';
  const tagFinance = isEn ? 'Finance' : 'การเงิน';
  const tagWork = isEn ? 'Work' : 'งานและโปรเจกต์';
  const tagDiet = isEn ? 'Diet' : 'อาหาร';
  const tagSugarFree = isEn ? 'SugarFree' : 'งดของหวาน';

  const demoCustomTags = isEn
    ? ['Health', 'Finance', 'Work', 'Diet', 'SugarFree', 'Reading', 'Family', 'Gratitude']
    : ['สุขภาพ', 'การเงิน', 'งานและโปรเจกต์', 'อาหาร', 'งดของหวาน', 'อ่านหนังสือ', 'ครอบครัว', 'ขอบคุณตัวเอง'];

  const bujoEntries: BuJoEntry[] = [];
  const transactions: FinanceTransaction[] = [];
  const dailyLogs: Record<string, DailyTrackerLog> = {};
  const healthRecordsByDate: Record<string, HealthDailyRecord> = {};

  const thMeals = [
    { text: 'สลัดอกไก่ย่าง + กาแฟดำไม่หวาน', amount: 115, cat: 'อาหารและเครื่องดื่ม' },
    { text: 'ข้าวกล้องปลาแซลมอนย่างซีอิ๊ว + น้ำเปล่า', amount: 145, cat: 'อาหารและเครื่องดื่ม' },
    { text: 'ก๋วยเตี๋ยวน้ำใสไม่ใส่กระเทียมเจียว + ชาเขียวไม่หวาน', amount: 85, cat: 'อาหารและเครื่องดื่ม' },
    { text: 'ต้มจืดเต้าหู้หมูสับ + ผลไม้สดตามฤดูกาล', amount: 95, cat: 'อาหารและเครื่องดื่ม' },
    { text: 'โยเกิร์ตธรรมชาติ + กราโนล่า + อเมริกาโน่เย็นไม่หวาน', amount: 105, cat: 'คาเฟ่และเครื่องดื่ม' },
  ];

  const enMeals = [
    { text: 'Lunch salad & unsweetened iced coffee', amount: 11, cat: 'Food & Drinks' },
    { text: 'Grilled salmon bowl with brown rice & green tea', amount: 15, cat: 'Food & Drinks' },
    { text: 'Chicken soup with steamed veggies & sparkling water', amount: 10, cat: 'Food & Drinks' },
    { text: 'Greek yogurt with berries & black coffee', amount: 8, cat: 'Coffee & Snacks' },
    { text: 'Avocado toast with poached eggs & herbal tea', amount: 12, cat: 'Food & Drinks' },
  ];

  const thWorkNotes = [
    'สรุปความคืบหน้าโปรเจกต์ประจำวันและส่งอัปเดตให้ทีมเรียบร้อย',
    'จัดลำดับความสำคัญงานสัปดาห์นี้ โฟกัสงานหลักได้ต่อเนื่อง 60 นาที',
    'ประชุมวางแผนงานรอบใหม่และจดรายการสิ่งที่ต้องติดตามครบถ้วน',
    'เคลียร์เอกสารและตอบอีเมลสำคัญครบก่อนเที่ยง รู้สึกเบาใจขึ้นเยอะ',
    'ทบทวนแผนงานรายเดือนพร้อมปรับตารางให้สมดุลกับการพักผ่อน',
  ];

  const enWorkNotes = [
    'Completed daily project milestone review and shared summary with the team',
    'Protected a 60-minute deep work block in the morning and cleared key priorities',
    'Prepared sprint roadmap notes and organized upcoming deadlines cleanly',
    'Cleared inbox and wrapped up priority documents before lunch',
    'Reviewed monthly work goals and balanced deep focus with short stretch breaks',
  ];

  const thExtraExpenses = [
    { note: 'ค่าเดินทาง BTS / รถไฟฟ้า', amount: 68, cat: 'เดินทาง' },
    { note: 'ซื้อผักสดและผลไม้เข้าบ้าน', amount: 240, cat: 'ของใช้ในบ้าน' },
    { note: 'ซื้อวิตามินและของใช้ดูแลสุขภาพ', amount: 320, cat: 'สุขภาพ' },
    { note: 'ซื้อหนังสือพัฒนาตัวเองเล่มใหม่', amount: 295, cat: 'พัฒนาตัวเอง' },
    { note: 'เติมขนมและทรายแมวที่บ้าน', amount: 260, cat: 'สัตว์เลี้ยงและครอบครัว' },
  ];

  const enExtraExpenses = [
    { note: 'Transit pass & commute fare', amount: 6, cat: 'Transport' },
    { note: 'Fresh groceries and seasonal fruits', amount: 28, cat: 'Home & Groceries' },
    { note: 'Daily vitamins & pharmacy essentials', amount: 22, cat: 'Health' },
    { note: 'New paperback book for evening reading', amount: 16, cat: 'Personal Growth' },
    { note: 'Cat treats and cozy home supplies', amount: 19, cat: 'Home & Pets' },
  ];

  const sleepQualities: Array<'ดีมาก' | 'ดี' | 'ปานกลาง'> = ['ดีมาก', 'ดี', 'ดีมาก', 'ดี', 'ปานกลาง'];

  // Historical streak days (-100..-30) so 100-day streak milestone is also unlocked!
  for (let daysAgo = 100; daysAgo >= 30; daysAgo -= 1) {
    const dk = dateOffsetKey(todayDate, -daysAgo);
    dailyLogs[dk] = {
      date: dk,
      goalProgress: {
        'demo-goal-water': 8,
        'demo-goal-steps': 8200,
      },
      moodScore: DEMO_MOOD_SCORES[daysAgo % DEMO_MOOD_SCORES.length],
      moodTags: [],
      focusDimensions: ['physical'],
      sleepHours: 7.4,
      waterGlasses: 8,
    };
  }

  // Full rich 30-day dataset (daysAgo = 29 down to 0 = today)
  for (let daysAgo = 29; daysAgo >= 0; daysAgo -= 1) {
    const dk = dateOffsetKey(todayDate, -daysAgo);
    const bp = BP_READINGS[daysAgo % BP_READINGS.length];
    const bpText = `${bp.sys}/${bp.dia}`;
    const steps = daysAgo === 0 ? 8650 : 6900 + ((daysAgo * 430) % 4500);
    const sleepHours = Number((6.6 + ((daysAgo * 3) % 17) * 0.1).toFixed(1));
    const sleepQuality = sleepQualities[daysAgo % sleepQualities.length];
    const workoutMins = 20 + ((daysAgo * 7) % 30);
    const waterGlasses = daysAgo === 0 ? 6 : 6 + (daysAgo % 4); // today 6/8 so user can test +1 button!
    const sugarFreeDone = daysAgo % 7 !== 4 ? 1 : 0;
    const readMins = daysAgo === 0 ? 10 : 15;
    const moodScore = DEMO_MOOD_SCORES[daysAgo % DEMO_MOOD_SCORES.length];
    const subPool = DEMO_SUB_EMOTIONS[moodScore];
    const subEmotions = subPool[daysAgo % subPool.length];
    const activities = DEMO_ACTIVITIES[daysAgo % DEMO_ACTIVITIES.length];
    const isNoSpend = daysAgo > 0 && daysAgo % 3 === 1;

    // Daily Tracker Log
    dailyLogs[dk] = {
      date: dk,
      goalProgress: {
        'demo-goal-water': waterGlasses,
        'demo-goal-steps': steps,
        'demo-goal-sugarfree': sugarFreeDone,
        'demo-goal-read': readMins,
        'demo-goal-work': 60,
        'demo-goal-meditate': 10,
        ...(daysAgo % 2 === 0 ? { 'demo-goal-family': 1 } : {}),
        ...(daysAgo % 5 === 0 ? { 'demo-goal-savings': isEn ? 200 : 2000 } : {}),
      },
      moodScore,
      moodTags: [tagHealth],
      subEmotions,
      activities,
      moodReason: isEn
        ? moodScore === 5
          ? 'Slept well, walked outdoors, and felt grateful today'
          : 'Steady productive rhythm and cozy evening with the cats'
        : moodScore === 5
        ? 'นอนเต็มอิ่ม ได้เดินออกกำลัง และรู้สึกภูมิใจกับตัวเองวันนี้'
        : 'วันสบายๆ จัดการงานได้ตามแผนและพักผ่อนกับน้องแมว',
      focusDimensions: ['physical', 'growth', 'finance'],
      sleepHours,
      sleepQuality,
      sleepSource: 'Health Connect',
      wakeFeeling: sleepHours >= 7.2 ? 'refreshed' : 'neutral',
      waterGlasses,
      noSpendingDay: isNoSpend,
      googleFitSteps: steps,
      googleFitCalories: 1820 + (daysAgo % 6) * 65,
      googleFitHeartRateBpm: bp.pulse,
      googleFitBloodPressure: bpText,
      workoutMinutes: workoutMins,
      workoutSessions: 1,
      workoutTypes: [isEn ? 'Brisk Walking' : 'เดินเร็ว'],
      healthConnectSource: 'Health Connect',
      healthConnectUpdatedAt: nowIso,
    };

    // Health Connect daily record
    healthRecordsByDate[dk] = {
      date: dk,
      steps,
      sleepHours,
      sleepQuality,
      workoutMinutes: workoutMins,
      workoutSessions: 1,
      workoutTypes: [isEn ? 'Brisk Walking' : 'เดินเร็ว'],
      calories: 1820 + (daysAgo % 6) * 65,
      heartRateBpm: bp.pulse,
      bloodPressure: bpText,
      source: 'Health Connect',
      updatedAt: nowIso,
    };

    // Entry 1: Morning Blood Pressure & Health log (every day for crisp 30-day BP & Health charts!)
    bujoEntries.push({
      id: `demo-note-bp-${dk}`,
      date: dk,
      type: 'note',
      status: 'done',
      content: isEn
        ? `Blood pressure ${bpText} mmHg, pulse ${bp.pulse} bpm · Slept ${sleepHours}h and walked ${steps.toLocaleString('en-US')} steps`
        : `วัดความดันโลหิตเช้านี้ ${bpText} mmHg ชีพจร ${bp.pulse} bpm · นอน ${sleepHours} ชม. เดินได้ ${steps.toLocaleString('th-TH')} ก้าว`,
      topic: tagHealth,
      tags: [tagHealth],
      dimension: 'physical',
      time: '07:45',
      folder: isEn ? 'Health & Wellness' : 'สุขภาพและการดูแลตัวเอง',
      createdAt: `${dk}T07:45:00.000Z`,
    });

    // Entry 2: Diet / Meal + Sugar-free journal note
    const meal = isEn ? enMeals[daysAgo % enMeals.length] : thMeals[daysAgo % thMeals.length];
    bujoEntries.push({
      id: `demo-note-meal-${dk}`,
      date: dk,
      type: 'meal',
      status: 'done',
      mealPeriod: 'lunch',
      content: isEn
        ? `${meal.text} ($${meal.amount})${sugarFreeDone ? ' · Kept sugar-free streak strong!' : ' · Treated myself to a small fruit tart'}`
        : `มื้อเที่ยง${meal.text} ${meal.amount} บาท${sugarFreeDone ? ' · งดของหวานได้สำเร็จทั้งวัน' : ' · แบ่งทานขนมคำเล็กๆ พอหายอยาก'}`,
      topic: tagDiet,
      tags: sugarFreeDone ? [tagDiet, tagSugarFree, tagFinance] : [tagDiet, tagFinance],
      dimension: 'physical',
      time: '12:30',
      expenseAmount: meal.amount,
      expenseCategory: meal.cat,
      folder: isEn ? 'Daily Journal' : 'บันทึกประจำวัน',
      createdAt: `${dk}T12:30:00.000Z`,
    });

    // Entry 3: Work & Project task/note (every day)
    const workText = isEn
      ? enWorkNotes[daysAgo % enWorkNotes.length]
      : thWorkNotes[daysAgo % thWorkNotes.length];
    bujoEntries.push({
      id: `demo-note-work-${dk}`,
      date: dk,
      type: 'task',
      status: daysAgo === 0 ? 'open' : 'done',
      content: workText,
      topic: tagWork,
      tags: [tagWork],
      dimension: 'work',
      time: '10:30',
      folder: isEn ? 'Work & Projects' : 'งานและโปรเจกต์',
      createdAt: `${dk}T10:30:00.000Z`,
    });

    // Daily Finance Transactions (unless marked No-Spending Day, still log meal/saving selectively)
    if (!isNoSpend) {
      transactions.push({
        id: `demo-tx-meal-${dk}`,
        date: dk,
        type: 'expense',
        amount: meal.amount,
        category: meal.cat,
        note: meal.text,
      });

      if (daysAgo % 2 === 0) {
        const extra = isEn
          ? enExtraExpenses[(daysAgo / 2) % enExtraExpenses.length]
          : thExtraExpenses[(daysAgo / 2) % thExtraExpenses.length];
        transactions.push({
          id: `demo-tx-extra-${dk}`,
          date: dk,
          type: 'expense',
          amount: extra.amount,
          category: extra.cat,
          note: extra.note,
        });
      }
    }

    // Periodic Savings & Income transactions
    if (daysAgo % 5 === 0) {
      transactions.push({
        id: `demo-tx-save-${dk}`,
        date: dk,
        type: 'saving',
        amount: isEn ? 200 : 2000,
        category: isEn ? 'Savings' : 'ออมเงิน',
        note: isEn ? 'Emergency fund deposit' : 'โอนเข้าบัญชีเงินออมสำรอง',
        linkedGoalId: 'demo-goal-savings',
      });
    }

    if (daysAgo === 25 || daysAgo === 10) {
      transactions.push({
        id: `demo-tx-income-${dk}`,
        date: dk,
        type: 'income',
        amount: isEn ? 2400 : 28500,
        category: isEn ? 'Salary & Freelance' : 'เงินเดือนและรายได้เสริม',
        note: isEn ? 'Bi-weekly income deposit' : 'รายรับประจำรอบเดือน',
      });
    }
  }

  // Sample Todos & Shopping items
  const todoList: TodoItem[] = [
    {
      id: 'demo-todo-1',
      title: isEn ? 'Review monthly blood pressure trend in Insights' : 'เปิดดูกราฟความดันย้อนหลัง 30 วันในหน้าสถิติ',
      done: false,
      priority: 'high',
      dueDate: todayKey,
      createdAt: todayKey,
    },
    {
      id: 'demo-todo-2',
      title: isEn ? 'Pet and feed cats in the Cat Living Room' : 'แวะลูบหัวและป้อนขนมน้องแมวในบ้านแมว',
      done: true,
      priority: 'medium',
      dueDate: todayKey,
      createdAt: todayKey,
    },
    {
      id: 'demo-todo-3',
      title: isEn ? 'Prepare healthy snacks for tomorrow' : 'เตรียมผลไม้สดและน้ำดื่มสำหรับพรุ่งนี้',
      done: false,
      priority: 'low',
      dueDate: dateOffsetKey(todayDate, 1),
      createdAt: todayKey,
    },
  ];

  const shoppingList: ShoppingItem[] = [
    {
      id: 'demo-shop-1',
      name: isEn ? 'Fresh salad greens & avocado' : 'ผักสลัดสดและอะโวคาโด',
      quantity: '2',
      category: 'food',
      checked: false,
      createdAt: todayKey,
    },
    {
      id: 'demo-shop-2',
      name: isEn ? 'Unsweetened green tea bottles' : 'ชาเขียวไม่หวาน',
      quantity: '4',
      category: 'food',
      checked: true,
      createdAt: todayKey,
    },
  ];

  return {
    ...baseState,
    language,
    hasCompletedFirstGoal: true,
    hasSeenTutorial: true,
    hasCompletedWelcomeOnboarding: true,
    userName: baseState.userName || (isEn ? 'Demo User' : 'ผู้ทดลองใช้งาน'),
    goals: coreGoals,
    cats: allDemoCats,
    foodUnits: 680,
    sharedTreats: 320,
    totalCatPets: 135,
    points: 2450,
    bujoEntries,
    todoList,
    shoppingList,
    customTags: demoCustomTags,
    ownedCatRoomItems: allShopIds,
    placedCatRoomItems: validRoomPlaced,
    placedParkItems: validParkPlaced,
    dailyLogs,
    transactions,
    healthData: {
      enabled: true,
      autoSyncGoals: true,
      primarySource: 'Health Connect',
      lastSyncedAt: nowIso,
      lastSyncMode: 'file_import',
      recordsByDate: healthRecordsByDate,
    },
    trackSleepEnabled: true,
    trackStepsEnabled: true,
  };
}
