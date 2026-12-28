import {
  CAT_COATS,
  CAT_ROOM_SHOP_ITEMS,
  SECRET_CATS,
  formatLocalDateKey,
} from './dimensions';
import { getLogicalTodayDate } from '../utils/logicalDate';
import { formatSleepDuration } from '../services/weatherAndHealth';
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
  ShoppingItem,
  TodoItem,
} from '../types/journal';

export const DEMO_MODE_ACTIVE_KEY = 'cattery_demo_mode_active_v1';
export const DEMO_BACKUP_STATE_KEY = 'cattery_demo_real_backup_v1';
export const DEMO_STATE_STORAGE_KEY = 'demo_app_state_v1';
export const DEMO_SEED_VERSION_KEY = 'demo_seed_version_v1';
export const DEMO_SEED_VERSION = '2026-12-28-v5';
const REAL_USER_STORAGE_KEY = 'bloomnote_journal_state_v1';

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

export function isDemoStateSnapshot(state: Partial<AppState> | null | undefined): boolean {
  if (!state || typeof state !== 'object') return false;
  const hasDemoCat =
    Array.isArray(state.cats) &&
    state.cats.some((c) => typeof c?.id === 'string' && c.id.startsWith('demo-cat-'));
  const hasDemoGoal =
    Array.isArray(state.goals) &&
    state.goals.some((g) => typeof g?.id === 'string' && g.id.startsWith('demo-goal-'));
  return hasDemoCat || hasDemoGoal;
}

/**
 * Clears ONLY isolated demo_* cache keys in localStorage.
 * NEVER touches real user storage (bloomnote_journal_state_v1) or cloud sync data.
 */
export function clearDemoStorageCache(): void {
  try {
    localStorage.removeItem(DEMO_STATE_STORAGE_KEY);
    localStorage.removeItem(DEMO_SEED_VERSION_KEY);
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith('demo_')) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => {
      try {
        localStorage.removeItem(k);
      } catch {
        // ignore individual removal errors
      }
    });
  } catch {
    // ignore storage errors
  }
}

export function saveDemoStateToStorage(state: AppState): void {
  try {
    localStorage.setItem(DEMO_STATE_STORAGE_KEY, JSON.stringify(state));
    localStorage.setItem(DEMO_SEED_VERSION_KEY, DEMO_SEED_VERSION);
  } catch {
    // ignore storage quota errors
  }
}

export function readDemoStateFromStorage(): {
  state: Partial<AppState>;
  version: string | null;
} | null {
  try {
    const raw = localStorage.getItem(DEMO_STATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const version = localStorage.getItem(DEMO_SEED_VERSION_KEY);
    return { state: parsed, version };
  } catch {
    return null;
  }
}

export function readUntouchedRealStorageState(): AppState | null {
  try {
    const raw = localStorage.getItem(REAL_USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppState;
    if (isDemoStateSnapshot(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveRealBackupSnapshot(state: AppState): void {
  try {
    if (isDemoStateSnapshot(state)) return;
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
    const parsed = JSON.parse(raw) as AppState;
    if (isDemoStateSnapshot(parsed)) return null;
    return parsed;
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

  // 1. Complete Demo Goals (1 Goal = 1 Cat Breed across all 18 breeds: 14 Active + 4 Hall-of-Fame)
  //    Active Regular (14) + Secret (9) = 23 Active Cats ("น้องแมวของฉัน (23)")
  //    - Cats 1–4  (โอเลี้ยง, โมจิ, ถุงทอง, กะทิ):     Kitten Lv.1 · 20% (6/30 วัน)  · fullness 55% · bodyScore 50
  //    - Cats 5–8  (ขนมผิง, ปุยฝ้าย, นมสด, เฉาก๊วย):  Junior Lv.2-3 · 60% (18/30 วัน) · fullness 65% · bodyScore 55
  //    - Cats 9–11 (ปังปิ้ง, บัวลอย, ทับทิม):          Hungry/Slim Lv.2 · 43-45% (13/30 วัน) · fullness 20% · bodyScore 20 -> หิว (3)
  //    - Cats 12–14 (เต้าหู้, หมอก, น้ำตาล):           Adult/Chubby Lv.4 · 93-95% (28/30 วัน) · fullness 100% · bodyScore 90 -> อ้วน (3)
  const coreGoals: Goal[] = [
    // === GROUP 1: Cats 1–4 (Kitten Lv.1 · 20% · 6/30 วัน · Fullness 55% · BodyScore 50) ===
    {
      id: 'demo-goal-work',
      title: isEn ? 'Morning deep work focus (30 days)' : 'โฟกัสงานสำคัญช่วงเช้า 30 วัน',
      vision: isEn ? 'Finish top priorities before noon' : 'เคลียร์งานสำคัญให้จบไวไม่ค้างคา',
      dimension: 'work',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Complete 1 deep work session daily' : 'โฟกัสงานหลักแบบไม่จับมือถือวันละ 1 รอบ',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 6, // 20% -> Kitten Lv.1 (โอเลี้ยง)
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'tuxedo',
      rewardUnitLabel: isEn ? '1 focus day for 100 cat food' : 'โฟกัสครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '09:00',
      reminderPeriods: ['morning'],
      createdAt: dateOffsetKey(todayDate, -7),
    },
    {
      id: 'demo-goal-ai-course',
      title: isEn ? 'Practice new work skills (30 days)' : 'อัปสกิลงาน & เครื่องมือใหม่ 30 วัน',
      vision: isEn ? 'Stay sharp and confident at work' : 'เรียนรู้เครื่องมือใหม่ให้ทำงานไวและสนุกขึ้น',
      dimension: 'work',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Watch 1 short lesson & take notes' : 'ดูบทเรียนสั้นๆ 1 บทและสรุปโน้ต',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 6, // 20% -> Kitten Lv.1 (โมจิ)
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'scottish_fold',
      rewardUnitLabel: isEn ? '1 lesson/day for 100 cat food' : 'เรียนครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '18:30',
      reminderPeriods: ['evening'],
      createdAt: dateOffsetKey(todayDate, -7),
    },
    {
      id: 'demo-goal-savings',
      title: isEn ? 'Daily emergency savings (30 days)' : 'ออมเงินสำรองทุกวัน 30 วัน',
      vision: isEn ? 'Build peace of mind with steady savings' : 'สร้างเกราะป้องกันทางการเงินอย่างอุ่นใจ',
      dimension: 'finance',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Set aside daily savings' : 'แบ่งเก็บออมเงินทุกวันอย่างสม่ำเสมอ',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 6, // 20% -> Kitten Lv.1 (ถุงทอง)
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'siamese',
      rewardUnitLabel: isEn ? 'Save daily to feed your Siamese kitten' : 'ออมสม่ำเสมอเพื่อเลี้ยงลูกแมววิเชียรมาศ',
      reminderTime: '20:00',
      reminderPeriods: ['evening'],
      createdAt: dateOffsetKey(todayDate, -7),
    },
    {
      id: 'demo-goal-travel-fund',
      title: isEn ? 'Save for Japan cozy trip (30 days)' : 'หยอดกระปุกทริปเที่ยวญี่ปุ่น 30 วัน',
      vision: isEn ? 'Reward yourself with a dream getaway' : 'สะสมเงินทริปในฝันทีละนิดอย่างมีความสุข',
      dimension: 'finance',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Drop spare change into travel jar' : 'หยอดกระปุกทริปท่องเที่ยววันละ 1 ครั้ง',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 6, // 20% -> Kitten Lv.1 (กะทิ)
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'white_cream',
      rewardUnitLabel: isEn ? 'Each day feeds Khao Manee kitten' : 'ออมแต่ละวันเพื่อเลี้ยงน้องกะทิ',
      reminderTime: '20:30',
      reminderPeriods: ['evening'],
      createdAt: dateOffsetKey(todayDate, -7),
    },

    // === GROUP 2: Cats 5–8 (Junior Lv.2–3 · 60% · 18/30 วัน · Fullness 65% · BodyScore 55) ===
    {
      id: 'demo-goal-family',
      title: isEn ? 'Quality family & friends check-in (30 days)' : 'โทรคุยหรือทานข้าวกับครอบครัว 30 วัน',
      vision: isEn ? 'Nurture warm bonds with loved ones' : 'รักษาสายใยอบอุ่นกับคนที่เรารักเสมอ',
      dimension: 'relationships',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Call or share a cozy meal together' : 'ทักทายหรือใช้เวลาร่วมกันอย่างตั้งใจ',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 18, // 60% -> Junior Lv.2 (ขนมผิง)
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'calico',
      rewardUnitLabel: isEn ? '1 check-in/day for 100 cat food' : 'ทักทายครอบครัว 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '19:00',
      reminderPeriods: ['evening', 'weekend'],
      createdAt: dateOffsetKey(todayDate, -20),
    },
    {
      id: 'demo-goal-friend-walk',
      title: isEn ? 'Share warm moments with friends (30 days)' : 'แบ่งปันเรื่องดีๆ กับเพื่อนสนิท 30 วัน',
      vision: isEn ? 'Keep joyful friendships alive' : 'เติมพลังบวกจากการได้พูดคุยกับเพื่อนดีๆ',
      dimension: 'relationships',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Chat or walk with a friend' : 'คุยเล่นหรือนัดเจอกันอย่างอบอุ่น',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 18, // 60% -> Junior Lv.2 (ปุยฝ้าย)
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'ragdoll',
      rewardUnitLabel: isEn ? 'Each check-in feeds fluffy Ragdoll' : 'เติมความสุขให้ทั้งเราและน้องปุยฝ้าย',
      reminderTime: '18:00',
      reminderPeriods: ['evening'],
      createdAt: dateOffsetKey(todayDate, -20),
    },
    {
      id: 'demo-goal-kind-note',
      title: isEn ? 'Send a kind message daily (30 days)' : 'ส่งข้อความให้กำลังใจคนใกล้ตัว 30 วัน',
      vision: isEn ? 'Spread small daily kindness' : 'ส่งต่อคำพูดดีๆ ให้คนรอบข้างอุ่นใจ',
      dimension: 'relationships',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Text someone you appreciate' : 'ทักแชทส่งคำขอบคุณหรือกำลังใจสั้นๆ',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 18, // 60% -> Junior Lv.3 (นมสด)
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'birman',
      rewardUnitLabel: isEn ? '1 warm message for 100 cat food' : 'ส่งกำลังใจ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '12:30',
      reminderPeriods: ['midday'],
      createdAt: dateOffsetKey(todayDate, -20),
    },
    {
      id: 'demo-goal-read',
      title: isEn ? 'Read 15 mins daily (30 days)' : 'อ่านหนังสือวันละ 15 นาที (30 วัน)',
      vision: isEn ? 'Learn something inspiring every evening' : 'เติมความรู้และพักสายตาจากหน้าจอก่อนนอน',
      dimension: 'growth',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Read 15 mins before bed' : 'อ่านหนังสือ 15 นาทีก่อนเข้านอน',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 18, // 60% -> Junior Lv.3 (เฉาก๊วย)
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'bombay',
      rewardUnitLabel: isEn ? 'Read 15 mins/day for 100 cat food' : 'อ่านครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '21:00',
      reminderPeriods: ['night'],
      miniHabitLabel: isEn ? 'Read 5 mins' : 'อ่านหนังสือ 5 นาที',
      miniHabitTarget: 1,
      createdAt: dateOffsetKey(todayDate, -20),
    },

    // === GROUP 3: Cats 9–11 (Hungry / Slim Lv.2 · ~45% · 13/30 วัน · Fullness 20% · BodyScore 20) ===
    {
      id: 'demo-goal-english',
      title: isEn ? 'Practice English 15 mins (30 days)' : 'ฝึกภาษาอังกฤษวันละ 15 นาที (30 วัน)',
      vision: isEn ? 'Communicate naturally and confidently' : 'ฟังพูดภาษาอังกฤษได้คล่องขึ้นทีละนิด',
      dimension: 'growth',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Listen to 1 podcast or practice 5 phrases' : 'ฟังพอดแคสต์สั้นๆ หรือฝึกพูด 5 ประโยค',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 13, // 43% (~45% · 13/30 วัน) -> Lv.2 Slim (ปังปิ้ง)
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'bengal',
      rewardUnitLabel: isEn ? '15 mins practice for 100 cat food' : 'ฝึกครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '19:30',
      reminderPeriods: ['evening'],
      createdAt: dateOffsetKey(todayDate, -18),
    },
    {
      id: 'demo-goal-water',
      title: isEn ? 'Drink 8 glasses of water (30 days)' : 'ดื่มน้ำสะอาดวันละ 8 แก้ว (30 วัน)',
      vision: isEn ? 'Stay hydrated and energized every day' : 'เติมความสดชื่นให้ร่างกายทุกวัน',
      dimension: 'physical',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Reach 8 glasses of clean water today' : 'ดื่มน้ำสะอาดครบ 8 แก้ววันนี้',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 13, // 43% (~45% · 13/30 วัน) -> Lv.2 Slim (บัวลอย)
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'cow_cat',
      rewardUnitLabel: isEn ? 'Drink 8 glasses/day for 100 cat food' : 'ดื่มครบ 8 แก้ว/วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '10:00',
      reminderPeriods: ['morning', 'midday', 'evening'],
      miniHabitLabel: isEn ? 'Drink 1 glass of clean water' : 'ดื่มน้ำสะอาด 1 แก้ว',
      miniHabitTarget: 1,
      createdAt: dateOffsetKey(todayDate, -18),
    },
    {
      id: 'demo-goal-steps',
      title: isEn ? 'Walk 8,000 steps daily (30 days)' : 'เดินวันละ 8,000 ก้าว (30 วัน)',
      vision: isEn ? 'Keep heart & joints strong every day' : 'หัวใจแข็งแรงและขยับร่างกายสม่ำเสมอ',
      dimension: 'physical',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Hit 8,000 brisk steps today' : 'เดินครบ 8,000 ก้าววันนี้',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 13, // 43% (~45% · 13/30 วัน) -> Lv.2 Slim (ทับทิม)
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'abyssinian',
      rewardUnitLabel: isEn ? 'Walk 8,000 steps/day for 100 cat food' : 'เดินครบ 8,000 ก้าว/วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '17:30',
      reminderPeriods: ['evening'],
      miniHabitLabel: isEn ? 'Walk 1,000 light steps' : 'เดินเบาๆ 1,000 ก้าว',
      miniHabitTarget: 1,
      healthConnectAutoSync: false,
      createdAt: dateOffsetKey(todayDate, -18),
    },

    // === GROUP 4: Cats 12–14 (Adult / Chubby Lv.4 · ~95% · 28/30 วัน · Fullness 100% · BodyScore 90) ===
    {
      id: 'demo-goal-sugarfree',
      title: isEn ? 'No sugary snacks (30 days)' : 'งดของหวานและชานม 30 วัน',
      vision: isEn ? 'Stable energy and balanced blood sugar' : 'ลดน้ำตาลเพื่อสุขภาพระยะยาวและหุ่นสดใส',
      dimension: 'physical',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Choose unsweetened tea or fruit instead' : 'เลือกดื่มน้ำเปล่าหรือชาไม่หวานแทนขนม',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 28, // 93% (~95% · 28/30 วัน) -> Adult Lv.4 Chubby (เต้าหู้)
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
      id: 'demo-goal-meditate',
      title: isEn ? 'Evening mindful meditation (30 days)' : 'นั่งสมาธิผ่อนคลายก่อนนอน 30 วัน',
      vision: isEn ? 'Calm mind and restorative deep sleep' : 'ใจสงบ ผ่อนคลายความเครียด และหลับสบาย',
      dimension: 'mental',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? '10 mins gentle breathing meditation' : 'ฝึกหายใจผ่อนคลาย 10 นาทีก่อนนอน',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 28, // 93% (~95% · 28/30 วัน) -> Adult Lv.4 Chubby (หมอก)
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'grey_blue',
      rewardUnitLabel: isEn ? '10 mins meditation for 100 cat food' : 'ทำสมาธิครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '21:30',
      reminderPeriods: ['night'],
      createdAt: created30Key,
    },
    {
      id: 'demo-goal-mood-journal',
      title: isEn ? '5-min bedtime feeling journal (30 days)' : 'จดความรู้สึกก่อนนอน 5 นาที (30 วัน)',
      vision: isEn ? 'Release stress before sleep' : 'วางเรื่องหนักใจลงในสมุดก่อนหลับสบาย',
      dimension: 'mental',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Write 3 short reflection lines' : 'เขียนบันทึกใจสั้นๆ 3 บรรทัด',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 28, // 93% (~95% · 28/30 วัน) -> Adult Lv.4 Chubby (น้ำตาล)
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'tortoiseshell',
      rewardUnitLabel: isEn ? '1 evening reflection for 100 cat food' : 'จดบันทึกใจ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '22:00',
      reminderPeriods: ['night'],
      createdAt: created30Key,
    },

    // === 4 Completed 100% Hall-of-Fame Goals (unlocks goal-complete-3 & hof-3 milestones; leaves 14 active regular + 9 secret = 23!) ===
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

  // 2. Per-breed Demo Cat Profiles (100% synced with coreGoals!)
  //    Active Regular (14) + Secret (9) = 23 Active Cats ("น้องแมวของฉัน (23)")
  //    - Cats 1–4  (โอเลี้ยง, โมจิ, ถุงทอง, กะทิ):     Lv.1 (xp 45)  · 6/30 (20%)  · fullness 55%  · bodyScore 50 (Healthy Kitten)
  //    - Cats 5–8  (ขนมผิง, ปุยฝ้าย, นมสด, เฉาก๊วย):  Lv.2-3        · 18/30 (60%) · fullness 65%  · bodyScore 55 (Healthy Junior)
  //    - Cats 9–11 (ปังปิ้ง, บัวลอย, ทับทิม):          Lv.2 (xp 145) · 13/30 (43%) · fullness 20%  · bodyScore 20 (Slim -> หิว (3))
  //    - Cats 12–14 (เต้าหู้, หมอก, น้ำตาล):           Lv.4 (xp 560) · 28/30 (93%) · fullness 100% · bodyScore 90 (Chubby -> อ้วน (3))
  interface DemoCatProfile {
    xp: number;
    bodyScore: number;
    fullness: number;
    happiness: number;
    overfedScore: number;
    mealsEaten: number;
    foodUnits: number;
    daysSinceFed: number;
    scene: CatSanctuaryScene;
    roomPos?: { xPercent: number; bottomPx: number; bottomPercent: number };
  }

  const DEMO_CAT_PROFILES: Record<CatCoat, DemoCatProfile> = {
    // --- Group 1: Cats 1–4 (Kitten Lv.1 · 6/30 วัน = 20% · fullness 55% · bodyScore 50) ---
    tuxedo: {
      // 1. โอเลี้ยง — Kitten Lv.1 · 20% · Healthy (Living Room showcase)
      xp: 45,
      bodyScore: 50,
      fullness: 55,
      happiness: 84,
      overfedScore: 0,
      mealsEaten: 3,
      foodUnits: 75,
      daysSinceFed: 0,
      scene: 'room',
      roomPos: { xPercent: 15, bottomPx: 18, bottomPercent: 6 },
    },
    scottish_fold: {
      // 2. โมจิ — Kitten Lv.1 · 20% · Healthy (Living Room showcase)
      xp: 45,
      bodyScore: 50,
      fullness: 55,
      happiness: 86,
      overfedScore: 0,
      mealsEaten: 3,
      foodUnits: 75,
      daysSinceFed: 0,
      scene: 'room',
      roomPos: { xPercent: 30, bottomPx: 39, bottomPercent: 13 },
    },
    siamese: {
      // 3. ถุงทอง — Kitten Lv.1 · 20% · Healthy
      xp: 45,
      bodyScore: 50,
      fullness: 55,
      happiness: 85,
      overfedScore: 0,
      mealsEaten: 3,
      foodUnits: 75,
      daysSinceFed: 0,
      scene: 'bedroom',
    },
    white_cream: {
      // 4. กะทิ — Kitten Lv.1 · 20% · Healthy
      xp: 45,
      bodyScore: 50,
      fullness: 55,
      happiness: 85,
      overfedScore: 0,
      mealsEaten: 3,
      foodUnits: 75,
      daysSinceFed: 0,
      scene: 'bedroom',
    },

    // --- Group 2: Cats 5–8 (Junior Lv.2–3 · 18/30 วัน = 60% · fullness 65% · bodyScore 55) ---
    calico: {
      // 5. ขนมผิง — Junior Lv.2 · 60% · Healthy (Living Room showcase)
      xp: 180,
      bodyScore: 55,
      fullness: 65,
      happiness: 88,
      overfedScore: 0,
      mealsEaten: 10,
      foodUnits: 110,
      daysSinceFed: 0,
      scene: 'room',
      roomPos: { xPercent: 45, bottomPx: 15, bottomPercent: 5 },
    },
    ragdoll: {
      // 6. ปุยฝ้าย — Junior Lv.2 · 60% · Healthy
      xp: 210,
      bodyScore: 55,
      fullness: 65,
      happiness: 89,
      overfedScore: 0,
      mealsEaten: 11,
      foodUnits: 110,
      daysSinceFed: 0,
      scene: 'bedroom',
    },
    birman: {
      // 7. นมสด — Junior Lv.3 · 60% · Healthy
      xp: 310,
      bodyScore: 55,
      fullness: 65,
      happiness: 90,
      overfedScore: 0,
      mealsEaten: 13,
      foodUnits: 115,
      daysSinceFed: 0,
      scene: 'garden',
    },
    bombay: {
      // 8. เฉาก๊วย — Junior Lv.3 · 60% · Healthy (Living Room showcase)
      xp: 360,
      bodyScore: 55,
      fullness: 65,
      happiness: 90,
      overfedScore: 0,
      mealsEaten: 14,
      foodUnits: 115,
      daysSinceFed: 0,
      scene: 'room',
      roomPos: { xPercent: 60, bottomPx: 36, bottomPercent: 12 },
    },

    // --- Group 3: Cats 9–11 (Hungry / Slim Lv.2 · 13/30 วัน ~45% · fullness 20% · bodyScore 20 -> หิว (3)) ---
    bengal: {
      // 9. ปังปิ้ง — Slim Lv.2 · 13/30 · Hungry (Living Room showcase)
      xp: 145,
      bodyScore: 20,
      fullness: 20,
      happiness: 64,
      overfedScore: 0,
      mealsEaten: 7,
      foodUnits: 120,
      daysSinceFed: 2,
      scene: 'room',
      roomPos: { xPercent: 74, bottomPx: 18, bottomPercent: 6 },
    },
    cow_cat: {
      // 10. บัวลอย — Slim Lv.2 · 13/30 · Hungry
      xp: 145,
      bodyScore: 20,
      fullness: 20,
      happiness: 64,
      overfedScore: 0,
      mealsEaten: 7,
      foodUnits: 120,
      daysSinceFed: 2,
      scene: 'garden',
    },
    abyssinian: {
      // 11. ทับทิม — Slim Lv.2 · 13/30 · Hungry
      xp: 145,
      bodyScore: 20,
      fullness: 20,
      happiness: 64,
      overfedScore: 0,
      mealsEaten: 7,
      foodUnits: 120,
      daysSinceFed: 2,
      scene: 'study',
    },

    // --- Group 4: Cats 12–14 (Adult / Chubby Lv.4 · 28/30 วัน ~95% · fullness 100% · bodyScore 90 -> อ้วน (3)) ---
    turkish_angora: {
      // 12. เต้าหู้ — Adult Lv.4 · 28/30 · Chubby (Living Room showcase)
      xp: 560,
      bodyScore: 90,
      fullness: 100,
      happiness: 98,
      overfedScore: 2.2,
      mealsEaten: 26,
      foodUnits: 165,
      daysSinceFed: 0,
      scene: 'room',
      roomPos: { xPercent: 87, bottomPx: 36, bottomPercent: 12 },
    },
    grey_blue: {
      // 13. หมอก — Adult Lv.4 · 28/30 · Chubby
      xp: 560,
      bodyScore: 90,
      fullness: 100,
      happiness: 98,
      overfedScore: 2.2,
      mealsEaten: 26,
      foodUnits: 165,
      daysSinceFed: 0,
      scene: 'garden',
    },
    tortoiseshell: {
      // 14. น้ำตาล — Adult Lv.4 · 28/30 · Chubby
      xp: 560,
      bodyScore: 90,
      fullness: 100,
      happiness: 98,
      overfedScore: 2.2,
      mealsEaten: 26,
      foodUnits: 165,
      daysSinceFed: 0,
      scene: 'study',
    },

    // --- 4 Hall-of-Fame Graduated Adult Cats (100% Completed) ---
    brown_tabby: {
      xp: 620,
      bodyScore: 55,
      fullness: 75,
      happiness: 96,
      overfedScore: 0,
      mealsEaten: 25,
      foodUnits: 120,
      daysSinceFed: 0,
      scene: 'study',
    },
    ginger: {
      xp: 610,
      bodyScore: 55,
      fullness: 75,
      happiness: 96,
      overfedScore: 0,
      mealsEaten: 24,
      foodUnits: 120,
      daysSinceFed: 0,
      scene: 'garden',
    },
    russian_blue: {
      xp: 600,
      bodyScore: 52,
      fullness: 72,
      happiness: 95,
      overfedScore: 0,
      mealsEaten: 23,
      foodUnits: 115,
      daysSinceFed: 0,
      scene: 'study',
    },
    havana_brown: {
      xp: 590,
      bodyScore: 54,
      fullness: 70,
      happiness: 95,
      overfedScore: 0,
      mealsEaten: 22,
      foodUnits: 110,
      daysSinceFed: 0,
      scene: 'bedroom',
    },
  };

  const coatGoalMap = new Map<CatCoat, Goal>();
  for (const g of coreGoals) {
    coatGoalMap.set(g.catCoat, g);
  }

  const allCoatKeys = Object.keys(CAT_COATS) as CatCoat[];
  const regularCats: CompanionCat[] = allCoatKeys.map((coatKey, idx) => {
    const meta = CAT_COATS[coatKey];
    const linkedGoal = coatGoalMap.get(coatKey)!;
    const profile = DEMO_CAT_PROFILES[coatKey];
    const isHof = Boolean(linkedGoal?.completionOutcome === 'hall_of_fame');
    const fedDateKey =
      profile.daysSinceFed > 0 ? dateOffsetKey(todayDate, -profile.daysSinceFed) : todayKey;

    return {
      id: `demo-cat-${coatKey}`,
      name: isEn ? meta.defaultNameEn : meta.defaultNameTh,
      coat: coatKey,
      dimension: meta.dimension,
      goalId: linkedGoal.id,
      goalTitle: linkedGoal.title,
      unlocked: true,
      unlockedAt: dateOffsetKey(todayDate, -Math.max(4, 30 - idx)),
      xp: profile.xp,
      fullness: profile.fullness,
      happiness: profile.happiness,
      bodyScore: profile.bodyScore,
      overfedScore: profile.overfedScore,
      mealsEaten: profile.mealsEaten,
      foodUnits: profile.foodUnits,
      lastFedAt: fedDateKey,
      lastProgressAt: fedDateKey,
      lastFullnessDecayDate: todayKey,
      inHallOfFame: isHof,
      hallOfFameAt: isHof ? linkedGoal.completedAt || dateOffsetKey(todayDate, -3) : undefined,
      hallOfFameGoalTitle: isHof ? linkedGoal.title : undefined,
      hallOfFameFinalPct: isHof ? 100 : undefined,
      preferredScene: profile.scene,
      roomPos: profile.roomPos,
      createdAt: linkedGoal.createdAt || created30Key,
    };
  });

  // Secret cats live in Bedroom, Garden & Study so Living Room stays cleanly focused on the 6 showcase cats!
  const secretRoomCycle: CatSanctuaryScene[] = ['bedroom', 'garden', 'study'];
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
    bodyScore: 50,
    mealsEaten: 24 + idx * 3,
    foodUnits: 180,
    lastFedAt: todayKey,
    lastProgressAt: todayKey,
    lastFullnessDecayDate: todayKey,
    isSecret: true,
    secretId: sc.id,
    bondingXp: 480 + idx * 40,
    bondingLevel: 8 + (idx % 3),
    preferredScene: secretRoomCycle[idx % secretRoomCycle.length],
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
  const demoSourceLabel = isEn ? 'Demo Data' : 'ข้อมูลจำลอง';

  // Realistic varied 30-day step & sleep patterns (index = daysAgo 0..29, no duplicate adjacent days)
  const DEMO_DAILY_STEPS = [
    8650, 7420, 9180, 6240, 10340, 7890, 5680, 8910, 11260, 6750,
    8320, 9540, 7110, 6480, 10820, 7960, 5940, 8470, 9730, 6890,
    11450, 7280, 8150, 6120, 9410, 10180, 7640, 6530, 8820, 9290,
  ];
  const DEMO_DAILY_SLEEP_MINS = [
    471, 428, 452, 388, 486, 415, 498, 434, 461, 392,
    445, 476, 408, 438, 492, 421, 378, 456, 468, 404,
    483, 429, 441, 385, 464, 495, 418, 449, 432, 474,
  ];
  const DEMO_DAILY_WORKOUT_MINS = [
    32, 24, 40, 18, 45, 28, 20, 35, 50, 22,
    30, 42, 25, 15, 48, 34, 20, 38, 44, 26,
    52, 29, 36, 18, 41, 46, 27, 23, 33, 39,
  ];

  // Historical streak days (-100..-30) so 100-day streak milestone is also unlocked!
  for (let daysAgo = 100; daysAgo >= 30; daysAgo -= 1) {
    const dk = dateOffsetKey(todayDate, -daysAgo);
    const histSleepMins = DEMO_DAILY_SLEEP_MINS[daysAgo % DEMO_DAILY_SLEEP_MINS.length];
    dailyLogs[dk] = {
      date: dk,
      goalProgress: {
        'demo-goal-water': 1,
        'demo-goal-steps': 1,
      },
      moodScore: DEMO_MOOD_SCORES[daysAgo % DEMO_MOOD_SCORES.length],
      moodTags: [],
      focusDimensions: ['physical'],
      sleepMinutes: histSleepMins,
      sleepHours: histSleepMins / 60,
      sleepSource: demoSourceLabel,
      healthDataSource: 'demo',
      sleepDataSource: 'demo',
      waterGlasses: 7 + (daysAgo % 3),
    };
  }

  // Full rich 30-day dataset (daysAgo = 29 down to 0 = today)
  for (let daysAgo = 29; daysAgo >= 0; daysAgo -= 1) {
    const dk = dateOffsetKey(todayDate, -daysAgo);
    const bp = BP_READINGS[daysAgo % BP_READINGS.length];
    const bpText = `${bp.sys}/${bp.dia}`;
    const steps = DEMO_DAILY_STEPS[daysAgo % DEMO_DAILY_STEPS.length];
    const sleepMinutes = DEMO_DAILY_SLEEP_MINS[daysAgo % DEMO_DAILY_SLEEP_MINS.length];
    const sleepHours = sleepMinutes / 60;
    const sleepQuality =
      sleepMinutes >= 450 ? 'ดีมาก' : sleepMinutes >= 410 ? 'ดี' : sleepQualities[daysAgo % sleepQualities.length];
    const workoutMins = DEMO_DAILY_WORKOUT_MINS[daysAgo % DEMO_DAILY_WORKOUT_MINS.length];
    const waterGlasses = daysAgo === 0 ? 6 : 6 + (daysAgo % 4); // today 6/8 so user can test +1 button!
    const sugarFreeDone = daysAgo >= 2 && daysAgo % 2 === 0 ? 1 : 0;
    const moodScore = DEMO_MOOD_SCORES[daysAgo % DEMO_MOOD_SCORES.length];
    const subPool = DEMO_SUB_EMOTIONS[moodScore];
    const subEmotions = subPool[daysAgo % subPool.length];
    const activities = DEMO_ACTIVITIES[daysAgo % DEMO_ACTIVITIES.length];
    const isNoSpend = daysAgo > 0 && daysAgo % 3 === 1;

    // Daily Tracker Log (values match unit: 'วัน' / dailyTarget: 1; hungry cats 9–11 have 0 on daysAgo < 2)
    dailyLogs[dk] = {
      date: dk,
      goalProgress: {
        'demo-goal-water': 1,
        'demo-goal-steps': 1,
        'demo-goal-read': 1,
        'demo-goal-work': 1,
        'demo-goal-savings': 1,
        ...(daysAgo < 6 ? { 'demo-goal-stretch': 1, 'demo-goal-sleep': 1, 'demo-goal-journal': 1, 'demo-goal-vocab': 1 } : {}),
        ...(daysAgo < 18 ? { 'demo-goal-clean': 1, 'demo-goal-budget': 1, 'demo-goal-vitamins': 1 } : {}),
        ...(daysAgo >= 2 && sugarFreeDone ? { 'demo-goal-sugarfree': 1 } : {}),
        ...(daysAgo >= 2 && daysAgo % 2 === 0 ? { 'demo-goal-meditate': 1 } : {}),
        ...(daysAgo >= 2 && daysAgo % 2 === 0 ? { 'demo-goal-family': 1 } : {}),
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
      sleepMinutes,
      sleepHours,
      sleepQuality,
      sleepSource: demoSourceLabel,
      healthDataSource: 'demo',
      sleepDataSource: 'demo',
      stepsDataSource: 'demo',
      workoutDataSource: 'demo',
      wakeFeeling: sleepMinutes >= 432 ? 'refreshed' : 'neutral',
      waterGlasses,
      noSpendingDay: isNoSpend,
      googleFitSteps: steps,
      googleFitCalories: 1820 + (daysAgo % 6) * 65,
      googleFitHeartRateBpm: bp.pulse,
      googleFitBloodPressure: bpText,
      workoutMinutes: workoutMins,
      workoutSessions: 1,
      workoutTypes: [isEn ? 'Brisk Walking' : 'เดินเร็ว'],
    };

    // Simulated Demo daily health record (explicitly marked 'demo', never Health Connect)
    healthRecordsByDate[dk] = {
      date: dk,
      steps,
      sleepMinutes,
      sleepHours,
      sleepQuality,
      workoutMinutes: workoutMins,
      workoutSessions: 1,
      workoutTypes: [isEn ? 'Brisk Walking' : 'เดินเร็ว'],
      calories: 1820 + (daysAgo % 6) * 65,
      heartRateBpm: bp.pulse,
      bloodPressure: bpText,
      source: demoSourceLabel,
      sourceOrigin: 'demo',
      sleepSourceOrigin: 'demo',
      stepsSourceOrigin: 'demo',
      workoutSourceOrigin: 'demo',
      updatedAt: nowIso,
    };

    // Entry 1: Morning Blood Pressure & Health log (every day for crisp 30-day BP & Health charts!)
    const sleepDurationText = formatSleepDuration(sleepMinutes, isEn);
    bujoEntries.push({
      id: `demo-note-bp-${dk}`,
      date: dk,
      type: 'note',
      status: 'done',
      content: isEn
        ? `Blood pressure ${bpText} mmHg, pulse ${bp.pulse} bpm · Slept ${sleepDurationText} and walked ${steps.toLocaleString('en-US')} steps`
        : `วัดความดันโลหิตเช้านี้ ${bpText} mmHg ชีพจร ${bp.pulse} bpm · นอน ${sleepDurationText} เดินได้ ${steps.toLocaleString('th-TH')} ก้าว`,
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
    foodUnits: allDemoCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0),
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
      autoSyncGoals: false,
      primarySource: demoSourceLabel,
      lastSyncedAt: nowIso,
      recordsByDate: healthRecordsByDate,
    },
    trackSleepEnabled: true,
    trackStepsEnabled: true,
  };
}
