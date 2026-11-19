import type {
  AccentTheme,
  AppState,
  CatCoat,
  CatStage,
  CompanionCat,
  DashboardWidgetConfig,
  GoalHorizon,
  LifeDimension,
} from '../types/journal';

export interface DimensionMeta {
  id: LifeDimension;
  labelTh: string;
  shortTh: string;
  descriptionTh: string;
  defaultCatCoat: CatCoat;
  accentHex: string;
  softBgClass: string;
  textClass: string;
}

export const DIMENSIONS: DimensionMeta[] = [
  {
    id: 'work',
    labelTh: 'งาน',
    shortTh: 'งาน',
    descriptionTh: 'โปรเจกต์ โฟกัส อาชีพ และความก้าวหน้า',
    defaultCatCoat: 'tuxedo',
    accentHex: '#C26D27',
    softBgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
  },
  {
    id: 'finance',
    labelTh: 'การเงิน',
    shortTh: 'การเงิน',
    descriptionTh: 'เงินออม งบประมาณ รายรับ-รายจ่าย และความมั่นคง',
    defaultCatCoat: 'calico',
    accentHex: '#7B4FA3',
    softBgClass: 'bg-purple-500/10',
    textClass: 'text-purple-700 dark:text-purple-300',
  },
  {
    id: 'relationships',
    labelTh: 'ความสัมพันธ์',
    shortTh: 'ความสัมพันธ์',
    descriptionTh: 'ครอบครัว คนรัก เพื่อน และเวลาที่มีคุณภาพ',
    defaultCatCoat: 'siamese',
    accentHex: '#C44D6D',
    softBgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
  },
  {
    id: 'growth',
    labelTh: 'การพัฒนาตัวเอง',
    shortTh: 'พัฒนาตัวเอง',
    descriptionTh: 'ทักษะใหม่ การอ่านหนังสือ ภาษา และความรู้',
    defaultCatCoat: 'grey_blue',
    accentHex: '#35699E',
    softBgClass: 'bg-sky-500/10',
    textClass: 'text-sky-700 dark:text-sky-300',
  },
  {
    id: 'physical',
    labelTh: 'สุขภาพกาย',
    shortTh: 'สุขภาพกาย',
    descriptionTh: 'การเดิน ออกกำลังกาย การนอน และโภชนาการ',
    defaultCatCoat: 'ginger',
    accentHex: '#D19A15',
    softBgClass: 'bg-yellow-500/12',
    textClass: 'text-yellow-700 dark:text-yellow-300',
  },
  {
    id: 'mental',
    labelTh: 'สุขภาพใจ',
    shortTh: 'สุขภาพใจ',
    descriptionTh: 'สติ ความสงบ อารมณ์ และการดูแลใจตัวเอง',
    defaultCatCoat: 'white_cream',
    accentHex: '#2F6B4F',
    softBgClass: 'bg-emerald-600/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
  },
];

export const DIMENSION_MAP: Record<LifeDimension, DimensionMeta> = DIMENSIONS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<LifeDimension, DimensionMeta>
);

export const HORIZON_META: Record<GoalHorizon, { labelTh: string; shortTh: string }> = {
  life: { labelTh: 'เป้าหมายชีวิต (Life / Long-term)', shortTh: 'ระยะยาว' },
  year: { labelTh: 'รายปี (Year)', shortTh: 'รายปี' },
  month: { labelTh: 'รายเดือน (Month)', shortTh: 'รายเดือน' },
  week: { labelTh: 'รายสัปดาห์ (Week)', shortTh: 'รายสัปดาห์' },
  day: { labelTh: 'รายวัน (Day)', shortTh: 'รายวัน' },
};

export interface MoodMeta {
  score: 1 | 2 | 3 | 4 | 5;
  labelTh: string;
  shortTh: string;
  colorHex: string;
}

export const MOOD_META: Record<1 | 2 | 3 | 4 | 5, MoodMeta> = {
  5: { score: 5, labelTh: 'เบิกบาน อิ่มใจ', shortTh: 'เบิกบาน', colorHex: '#2F6B4F' },
  4: { score: 4, labelTh: 'สบายใจ ราบรื่น', shortTh: 'สบายใจ', colorHex: '#5FA380' },
  3: { score: 3, labelTh: 'เฉยๆ เรียบง่าย', shortTh: 'เฉยๆ', colorHex: '#DFB44E' },
  2: { score: 2, labelTh: 'เหนื่อยล้า นิดหน่อย', shortTh: 'เหนื่อยล้า', colorHex: '#DF8447' },
  1: { score: 1, labelTh: 'เครียด ต้องการพัก', shortTh: 'เครียด', colorHex: '#C95867' },
};

export const DEFAULT_NOTION_FOLDERS = [
  'หน้าหลัก',
  'งานและโปรเจกต์',
  'สุขภาพและความดัน',
  'การเงิน',
  'บ้านและกิจวัตร',
  'คลังไอเดีย',
];

export interface AccentThemeMeta {
  id: AccentTheme;
  labelTh: string;
  labelEn: string;
  hex: string;
  hoverHex: string;
  darkTextHex: string;
}

export const ACCENT_THEMES: AccentThemeMeta[] = [
  {
    id: 'forest',
    labelTh: 'เขียวพฤกษา (เริ่มต้น)',
    labelEn: 'Sage Forest',
    hex: '#2F6B4F',
    hoverHex: '#25573F',
    darkTextHex: '#7AC49D',
  },
  {
    id: 'ocean',
    labelTh: 'น้ำเงินทะเล',
    labelEn: 'Ocean Blue',
    hex: '#25638B',
    hoverHex: '#1D4E6E',
    darkTextHex: '#72B9E6',
  },
  {
    id: 'plum',
    labelTh: 'ม่วงลาเวนเดอร์',
    labelEn: 'Plum Lavender',
    hex: '#6D4C96',
    hoverHex: '#573B7B',
    darkTextHex: '#B695DE',
  },
  {
    id: 'terracotta',
    labelTh: 'ส้มอิฐอบอุ่น',
    labelEn: 'Warm Amber',
    hex: '#B85D2B',
    hoverHex: '#964920',
    darkTextHex: '#EC9D72',
  },
  {
    id: 'rose',
    labelTh: 'ชมพูกุหลาบ',
    labelEn: 'Rose Berry',
    hex: '#A84664',
    hoverHex: '#88354F',
    darkTextHex: '#E68BA6',
  },
];

export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetConfig[] = [
  { id: 'dimensions', visible: true },
  { id: 'mood', visible: true },
  { id: 'dailyTrackers', visible: true },
  { id: 'cats', visible: true },
  { id: 'finance', visible: true },
  { id: 'reminders', visible: true },
  { id: 'calendarEmail', visible: true },
  { id: 'tarot', visible: true },
  { id: 'milestones', visible: true },
  { id: 'weeklyInsights', visible: true },
];

export interface CatCoatMeta {
  id: CatCoat;
  nameTh: string;
  breedTh: string;
  defaultNameTh: string;
  taglineTh: string;
  baseHex: string;
  patchHex: string;
  patch2Hex: string;
  collarHex: string;
}

export const CAT_COATS: Record<CatCoat, CatCoatMeta> = {
  calico: {
    id: 'calico',
    nameTh: 'แมวสามสี',
    breedTh: 'สามสีนำโชค (Calico)',
    defaultNameTh: 'น้องสามสี',
    taglineTh: 'แมวสามสีเรียกทรัพย์ ประจำเป้าหมายการเงิน',
    baseHex: '#FFFDF8',
    patchHex: '#EC8F47',
    patch2Hex: '#373230',
    collarHex: '#7B4FA3',
  },
  ginger: {
    id: 'ginger',
    nameTh: 'แมวส้มลายเสือ',
    breedTh: 'ส้มแท็บบี้ (Ginger Tabby)',
    defaultNameTh: 'น้องส้มจี๊ด',
    taglineTh: 'จอมพลังร่าเริง ประจำเป้าหมายสุขภาพกาย',
    baseHex: '#F4A656',
    patchHex: '#CF732A',
    patch2Hex: '#FFF6E8',
    collarHex: '#2F6B4F',
  },
  tuxedo: {
    id: 'tuxedo',
    nameTh: 'แมวทักซิโด้',
    breedTh: 'ดำ-ขาวสุขุม (Tuxedo)',
    defaultNameTh: 'คุณทักซิโด้',
    taglineTh: 'มาดเนี้ยบตั้งใจทำงาน ประจำเป้าหมายการงาน',
    baseHex: '#2F3338',
    patchHex: '#FFFFFF',
    patch2Hex: '#1C1F23',
    collarHex: '#C26D27',
  },
  siamese: {
    id: 'siamese',
    nameTh: 'แมววิเชียรมาศ',
    breedTh: 'วิเชียรมาศไทย (Siamese)',
    defaultNameTh: 'น้องมาศ',
    taglineTh: 'ขี้อ้อนตาสีฟ้า ประจำเป้าหมายความสัมพันธ์',
    baseHex: '#F3E7D3',
    patchHex: '#5C4638',
    patch2Hex: '#75AEE3',
    collarHex: '#C44D6D',
  },
  grey_blue: {
    id: 'grey_blue',
    nameTh: 'แมวเทาฟ้า',
    breedTh: 'บริติชเทาฟ้า (Blue Shorthair)',
    defaultNameTh: 'น้องหมอก',
    taglineTh: 'ช่างสังเกตและใฝ่รู้ ประจำการพัฒนาตัวเอง',
    baseHex: '#8E9EAD',
    patchHex: '#6F7F8E',
    patch2Hex: '#DCE3EA',
    collarHex: '#35699E',
  },
  white_cream: {
    id: 'white_cream',
    nameTh: 'แมวขาวมณี',
    breedTh: 'ขาวมณีนุ่มฟู (Khao Manee)',
    defaultNameTh: 'น้องปุย',
    taglineTh: 'อ่อนโยนสงบใจ ประจำเป้าหมายสุขภาพใจ',
    baseHex: '#FAF7F0',
    patchHex: '#F3DFC8',
    patch2Hex: '#F2A3B2',
    collarHex: '#2F6B4F',
  },
};

export interface CatStageInfo {
  stage: CatStage;
  labelTh: string;
  minXp: number;
  nextXp: number | null;
  descriptionTh: string;
}

export const CAT_STAGES: CatStageInfo[] = [
  {
    stage: 1,
    labelTh: 'ลูกแมวตัวจิ๋ว',
    minXp: 0,
    nextXp: 100,
    descriptionTh: 'เพิ่งรับมาดูแล ต้องการอาหารและความสม่ำเสมอทุกวัน',
  },
  {
    stage: 2,
    labelTh: 'แมววัยซน',
    minXp: 100,
    nextXp: 250,
    descriptionTh: 'เริ่มโตและขี้เล่น แข็งแรงขึ้นจากการทำเป้าหมายทุกวัน',
  },
  {
    stage: 3,
    labelTh: 'แมวโตแข็งแรง',
    minXp: 250,
    nextXp: 500,
    descriptionTh: 'ขนเงางาม ใส่ปลอกคอกระดิ่ง พร้อมลุยทุกเป้าหมาย',
  },
  {
    stage: 4,
    labelTh: 'เจ้าเหมียวแชมป์',
    minXp: 500,
    nextXp: null,
    descriptionTh: 'เติบโตเต็มที่ สุขภาพแข็งแรงและอารมณ์ดีสุดๆ',
  },
];

export function getCatStageFromXp(xp: number): CatStage {
  if (xp >= 500) return 4;
  if (xp >= 250) return 3;
  if (xp >= 100) return 2;
  return 1;
}

export function getCatStageInfo(xp: number): CatStageInfo {
  const stage = getCatStageFromXp(xp);
  return CAT_STAGES[stage - 1];
}

export function isCatChubby(cat: CompanionCat): boolean {
  if (!cat.unlocked) return false;
  return (
    (cat.overfedScore ?? 0) >= 1 ||
    (cat.foodUnits ?? 0) >= 220 ||
    (cat.fullness >= 98 && cat.mealsEaten >= 4)
  );
}

export interface AuspiciousDayColors {
  dayNameTh: string;
  luckyWork: { name: string; hex: string }[];
  luckyWealth: { name: string; hex: string }[];
  luckyLove: { name: string; hex: string }[];
  avoid: { name: string; hex: string };
}

// Traditional Thai Auspicious Colors by Day of Week (0 = Sunday ... 6 = Saturday)
export const AUSPICIOUS_COLORS_BY_DAY: Record<number, AuspiciousDayColors> = {
  0: {
    dayNameTh: 'วันอาทิตย์',
    luckyWork: [{ name: 'ชมพู', hex: '#E07A9B' }, { name: 'แดงอ่อน', hex: '#D95B5B' }],
    luckyWealth: [{ name: 'เขียวเหนี่ยวทรัพย์', hex: '#3B7A57' }],
    luckyLove: [{ name: 'เทาเงิน', hex: '#8A939E' }, { name: 'ดำสุขุม', hex: '#2B3036' }],
    avoid: { name: 'ฟ้า / น้ำเงิน', hex: '#4B83BA' },
  },
  1: {
    dayNameTh: 'วันจันทร์',
    luckyWork: [{ name: 'เขียวใบไม้', hex: '#4A8C64' }],
    luckyWealth: [{ name: 'ส้ม', hex: '#DF7F3E' }, { name: 'เหลืองทอง', hex: '#E6B73D' }],
    luckyLove: [{ name: 'ฟ้า', hex: '#5D9BD1' }, { name: 'ม่วงอ่อน', hex: '#9D79C9' }],
    avoid: { name: 'แดงสด', hex: '#C94242' },
  },
  2: {
    dayNameTh: 'วันอังคาร',
    luckyWork: [{ name: 'ม่วงเข้ม', hex: '#774C9E' }, { name: 'เทา', hex: '#7A828C' }],
    luckyWealth: [{ name: 'ส้มอิฐ', hex: '#D4723B' }, { name: 'ทอง', hex: '#D8A62E' }],
    luckyLove: [{ name: 'แดงทับทิม', hex: '#BA4250' }],
    avoid: { name: 'ขาว / เหลืองนวล', hex: '#EAE4D3' },
  },
  3: {
    dayNameTh: 'วันพุธ',
    luckyWork: [{ name: 'ส้ม', hex: '#DB7B39' }, { name: 'น้ำตาลอบอุ่น', hex: '#8D6346' }],
    luckyWealth: [{ name: 'ฟ้า', hex: '#5796CD' }, { name: 'น้ำเงิน', hex: '#376194' }],
    luckyLove: [{ name: 'ขาวครีม', hex: '#EDE7D9' }, { name: 'เหลือง', hex: '#EAC045' }],
    avoid: { name: 'ชมพู', hex: '#E07A9B' },
  },
  4: {
    dayNameTh: 'วันพฤหัสบดี',
    luckyWork: [{ name: 'ฟ้า', hex: '#5C98CE' }, { name: 'น้ำเงิน', hex: '#355D8E' }],
    luckyWealth: [{ name: 'แดง', hex: '#C94A4A' }, { name: 'ขาวนวล', hex: '#ECE7DC' }],
    luckyLove: [{ name: 'เขียวเซจ', hex: '#568D6F' }],
    avoid: { name: 'ม่วง', hex: '#7D54A3' },
  },
  5: {
    dayNameTh: 'วันศุกร์',
    luckyWork: [{ name: 'ขาว', hex: '#EFECE4' }, { name: 'เหลืองนวล', hex: '#EAD07A' }],
    luckyWealth: [{ name: 'ชมพู', hex: '#DF7C9A' }, { name: 'เขียว', hex: '#498863' }],
    luckyLove: [{ name: 'ส้มพีช', hex: '#E49065' }],
    avoid: { name: 'เทาเข้ม / ดำ', hex: '#373C42' },
  },
  6: {
    dayNameTh: 'วันเสาร์',
    luckyWork: [{ name: 'เทา', hex: '#777F88' }, { name: 'เงิน', hex: '#B4BCC4' }],
    luckyWealth: [{ name: 'ฟ้า', hex: '#5995CA' }, { name: 'น้ำเงิน', hex: '#355C8C' }],
    luckyLove: [{ name: 'ชมพู', hex: '#DD7B98' }],
    avoid: { name: 'เขียวสด', hex: '#3F865B' },
  },
};

export function formatLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getIsoWeekKey(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00`);
  const day = date.getDay() || 7;
  date.setDate(date.getDate() + 4 - day);
  const yearStart = new Date(date.getFullYear(), 0, 1);
  const weekNo = Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${date.getFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getThaiFullDate(date: Date = new Date()): string {
  const days = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  const months = [
    'มกราคม',
    'กุมภาพันธ์',
    'มีนาคม',
    'เมษายน',
    'พฤษภาคม',
    'มิถุนายน',
    'กรกฎาคม',
    'สิงหาคม',
    'กันยายน',
    'ตุลาคม',
    'พฤศจิกายน',
    'ธันวาคม',
  ];
  const dayName = days[date.getDay()];
  const dayNum = date.getDate();
  const monthName = months[date.getMonth()];
  const yearBE = date.getFullYear() + 543;
  return `วัน${dayName}ที่ ${dayNum} ${monthName} ${yearBE}`;
}

export function createInitialAppState(): AppState {
  const todayDate = new Date();
  const today = formatLocalDateKey(todayDate);
  const yearEnd = `${todayDate.getFullYear()}-12-31`;
  const monthEndDate = new Date(todayDate.getFullYear(), todayDate.getMonth() + 1, 0);
  const monthEnd = formatLocalDateKey(monthEndDate);

  const dayOffset = (daysAgo: number) => {
    const d = new Date(todayDate);
    d.setDate(d.getDate() - daysAgo);
    return formatLocalDateKey(d);
  };

  const yesterdayKey = dayOffset(1);
  const twoDaysAgoKey = dayOffset(2);
  const threeDaysAgoKey = dayOffset(3);
  const fourDaysAgoKey = dayOffset(4);
  const fiveDaysAgoKey = dayOffset(5);

  return {
    hasCompletedFirstGoal: false,
    userName: 'คุณ',
    goals: [
      {
        id: 'goal-steps-100k',
        title: 'สุขภาพแข็งแรง เดินครบ 100,000 ก้าวต่อเดือน',
        vision: 'มีร่างกายแข็งแรง สดชื่น และไม่เหนื่อยง่าย',
        dimension: 'physical',
        horizon: 'month',
        targetDate: monthEnd,
        actionPlanTitle: 'เดินสะสมให้ครบเป้ารายวัน',
        unit: 'ก้าว',
        totalTarget: 100000,
        currentProgress: 28500,
        monthlyTarget: 100000,
        weeklyTarget: 25000,
        dailyTarget: 3334,
        catCoat: 'ginger',
        rewardUnitLabel: 'เดินครบวันละ 3,334 ก้าว รับอาหารบำรุงน้องส้มจี๊ด',
        createdAt: fiveDaysAgoKey,
      },
      {
        id: 'goal-emergency-200k',
        title: 'เก็บเงินสำรองฉุกเฉิน 200,000 บาท ในปีนี้',
        vision: 'มีความมั่นคงทางการเงินและอุ่นใจในทุกสถานการณ์',
        dimension: 'finance',
        horizon: 'year',
        targetDate: yearEnd,
        actionPlanTitle: 'ออมเงินเข้าบัญชีสำรองอย่างสม่ำเสมอ',
        unit: 'บาท',
        totalTarget: 200000,
        currentProgress: 52000,
        yearlyTarget: 200000,
        monthlyTarget: 16667,
        weeklyTarget: 3850,
        dailyTarget: 550,
        catCoat: 'calico',
        rewardUnitLabel: 'ออมครบตามเป้า รับอาหารให้น้องแมวสามสีเติบโต',
        createdAt: fiveDaysAgoKey,
      },
      {
        id: 'goal-reading-growth',
        title: 'อ่านหนังสือพัฒนาตัวเอง เดือนละ 300 หน้า',
        vision: 'ขยายมุมมองและต่อยอดไอเดียใหม่ๆ ทุกสัปดาห์',
        dimension: 'growth',
        horizon: 'month',
        targetDate: monthEnd,
        actionPlanTitle: 'อ่านหนังสือก่อนนอนวันละ 10 หน้า',
        unit: 'หน้า',
        totalTarget: 300,
        currentProgress: 0,
        monthlyTarget: 300,
        weeklyTarget: 70,
        dailyTarget: 10,
        catCoat: 'grey_blue',
        rewardUnitLabel: 'เริ่มบันทึกครั้งแรกเพื่อปลดล็อคน้องแมวคู่ใจตัวใหม่',
        createdAt: today,
      },
    ],
    cats: [
      {
        id: 'cat-physical-ginger',
        name: 'น้องส้มจี๊ด',
        coat: 'ginger',
        dimension: 'physical',
        goalId: 'goal-steps-100k',
        goalTitle: 'สุขภาพแข็งแรง เดินครบ 100,000 ก้าวต่อเดือน',
        unlocked: true,
        unlockedAt: fiveDaysAgoKey,
        xp: 115,
        fullness: 68,
        happiness: 80,
        mealsEaten: 3,
        foodUnits: 45,
        overfedScore: 0,
        lastFedAt: yesterdayKey,
        createdAt: fiveDaysAgoKey,
      },
      {
        id: 'cat-finance-calico',
        name: 'น้องสามสี',
        coat: 'calico',
        dimension: 'finance',
        goalId: 'goal-emergency-200k',
        goalTitle: 'เก็บเงินสำรองฉุกเฉิน 200,000 บาท ในปีนี้',
        unlocked: true,
        unlockedAt: fiveDaysAgoKey,
        xp: 65,
        fullness: 48,
        happiness: 75,
        mealsEaten: 2,
        foodUnits: 30,
        overfedScore: 0,
        lastFedAt: yesterdayKey,
        createdAt: fiveDaysAgoKey,
      },
      {
        id: 'cat-growth-mystery',
        name: 'น้องแมวปริศนา',
        coat: 'grey_blue',
        dimension: 'growth',
        goalId: 'goal-reading-growth',
        goalTitle: 'อ่านหนังสือพัฒนาตัวเอง เดือนละ 300 หน้า',
        unlocked: false,
        xp: 0,
        fullness: 50,
        happiness: 60,
        mealsEaten: 0,
        foodUnits: 0,
        overfedScore: 0,
        createdAt: today,
      },
    ],
    foodUnits: 75,
    weeklyBonusKeys: [],
    bujoEntries: [
      {
        id: 'bujo-1',
        date: today,
        type: 'priority',
        status: 'open',
        content: 'สรุปแผนงานโปรเจกต์ประจำสัปดาห์และจัดลำดับความสำคัญ',
        topic: 'งาน',
        folder: 'งานและโปรเจกต์',
        pinned: true,
        reminderEnabled: true,
        reminderDate: today,
        reminderTime: '09:30',
        dimension: 'work',
        time: '09:30',
        createdAt: today,
      },
      {
        id: 'bujo-2',
        date: today,
        type: 'task',
        status: 'open',
        content: 'เดินตอนเย็นในสวนหรือบนลู่วิ่งให้ถึง 3,500 ก้าว',
        topic: 'สุขภาพ',
        folder: 'สุขภาพและความดัน',
        reminderEnabled: true,
        reminderDate: today,
        reminderTime: '17:30',
        dimension: 'physical',
        time: '17:30',
        createdAt: today,
      },
      {
        id: 'bujo-3',
        date: today,
        type: 'note',
        status: 'open',
        content: 'ความดันเช้านี้ 118/76 mmHg ปกติดี ดื่มน้ำตามแล้ว',
        topic: 'สุขภาพ',
        folder: 'สุขภาพและความดัน',
        reminderEnabled: false,
        dimension: 'physical',
        createdAt: today,
      },
      {
        id: 'bujo-prev-1',
        date: yesterdayKey,
        type: 'task',
        status: 'done',
        content: 'โทรคุยอัปเดตชีวิตกับครอบครัวตอนเย็น',
        topic: 'ความสัมพันธ์',
        folder: 'หน้าหลัก',
        dimension: 'relationships',
        createdAt: yesterdayKey,
      },
      {
        id: 'bujo-prev-2',
        date: twoDaysAgoKey,
        type: 'priority',
        status: 'done',
        content: 'จัดโต๊ะทำงานและวางสโคปงานประจำสัปดาห์',
        topic: 'งาน',
        folder: 'งานและโปรเจกต์',
        dimension: 'work',
        createdAt: twoDaysAgoKey,
      },
      {
        id: 'bujo-prev-3',
        date: threeDaysAgoKey,
        type: 'task',
        status: 'done',
        content: 'ฝึกหายใจ 10 นาทีก่อนนอนเพื่อลดความเครียด',
        topic: 'สุขภาพใจ',
        folder: 'สุขภาพและความดัน',
        dimension: 'mental',
        createdAt: threeDaysAgoKey,
      },
      {
        id: 'bujo-prev-4',
        date: fourDaysAgoKey,
        type: 'task',
        status: 'done',
        content: 'สรุปรายรับ-รายจ่ายประจำสัปดาห์',
        topic: 'การเงิน',
        folder: 'การเงิน',
        dimension: 'finance',
        createdAt: fourDaysAgoKey,
      },
    ],
    customTopics: ['ทั่วไป', 'งาน', 'การเงิน', 'สุขภาพ', 'ความฝัน', 'มื้ออาหาร', 'ไอเดีย'],
    customFolders: DEFAULT_NOTION_FOLDERS,
    routineReminders: ['วัดความดันตอนเช้า แล้วมาบันทึกในโน๊ต'],
    dailyLogs: {
      [fiveDaysAgoKey]: {
        date: fiveDaysAgoKey,
        goalProgress: { 'goal-steps-100k': 2400, 'goal-emergency-200k': 550 },
        goalFoodAwarded: { 'goal-steps-100k': 72, 'goal-emergency-200k': 125 },
        moodScore: 4,
        moodTags: ['กระตือรือร้น'],
        focusDimensions: ['physical', 'finance'],
        sleepHours: 7.0,
        sleepQuality: 'ดี',
      },
      [fourDaysAgoKey]: {
        date: fourDaysAgoKey,
        goalProgress: { 'goal-steps-100k': 3400, 'goal-emergency-200k': 300 },
        goalFoodAwarded: { 'goal-steps-100k': 125, 'goal-emergency-200k': 55 },
        moodScore: 4,
        moodTags: ['สงบ'],
        focusDimensions: ['physical', 'work'],
        sleepHours: 7.4,
        sleepQuality: 'ดี',
      },
      [threeDaysAgoKey]: {
        date: threeDaysAgoKey,
        goalProgress: { 'goal-steps-100k': 1800, 'goal-emergency-200k': 0 },
        goalFoodAwarded: { 'goal-steps-100k': 54, 'goal-emergency-200k': 0 },
        moodScore: 3,
        moodTags: ['เหนื่อยล้า'],
        focusDimensions: ['mental', 'work'],
        sleepHours: 6.3,
        sleepQuality: 'ปานกลาง',
      },
      [twoDaysAgoKey]: {
        date: twoDaysAgoKey,
        goalProgress: { 'goal-steps-100k': 3600, 'goal-emergency-200k': 550 },
        goalFoodAwarded: { 'goal-steps-100k': 125, 'goal-emergency-200k': 125 },
        moodScore: 5,
        moodTags: ['ภูมิใจ', 'เบิกบาน'],
        focusDimensions: ['work', 'physical', 'finance'],
        sleepHours: 7.8,
        sleepQuality: 'ดีมาก',
      },
      [yesterdayKey]: {
        date: yesterdayKey,
        goalProgress: { 'goal-steps-100k': 3100, 'goal-emergency-200k': 600 },
        goalFoodAwarded: { 'goal-steps-100k': 93, 'goal-emergency-200k': 125 },
        moodScore: 4,
        moodTags: ['ขอบคุณ'],
        focusDimensions: ['relationships', 'finance'],
        sleepHours: 7.5,
        sleepQuality: 'ดี',
      },
      [today]: {
        date: today,
        goalProgress: {
          'goal-steps-100k': 1850,
          'goal-emergency-200k': 0,
          'goal-reading-growth': 0,
        },
        goalFoodAwarded: {
          'goal-steps-100k': 55,
          'goal-emergency-200k': 0,
          'goal-reading-growth': 0,
        },
        moodScore: 4,
        moodTags: [],
        focusDimensions: ['physical', 'finance'],
        sleepHours: 7.2,
        sleepQuality: 'ดี',
        sleepSource: 'ข้อมูลสุขภาพที่ซิงค์ล่าสุด',
        waterGlasses: 4,
      },
    },
    transactions: [
      {
        id: 'tx-1',
        date: today,
        type: 'expense',
        amount: 85,
        category: 'อาหารและเครื่องดื่ม',
        note: 'กาแฟและอาหารเช้า',
      },
      {
        id: 'tx-2',
        date: yesterdayKey,
        type: 'saving',
        amount: 600,
        category: 'เงินออมสำรอง',
        note: 'ออมเงินรายวัน',
        linkedGoalId: 'goal-emergency-200k',
      },
    ],
    points: 120,
    emailAccounts: [],
    calendarEvents: [
      {
        id: 'cal-local-1',
        title: 'ทบทวนเป้าหมายประจำสัปดาห์กับ BloomNote',
        date: today,
        startTime: '19:00',
        endTime: '19:30',
        source: 'local',
        description: 'เช็กความคืบหน้าและเตรียมแผนวันพรุ่งนี้',
      },
    ],
    privacy: {
      pinEnabled: false,
      biometricEnabled: false,
      hideFinancialAmounts: false,
      localOnlyMode: true,
    },
    theme: 'light',
    accentTheme: 'forest',
    language: 'th',
    dashboardConfig: DEFAULT_DASHBOARD_WIDGETS,
  };
}
