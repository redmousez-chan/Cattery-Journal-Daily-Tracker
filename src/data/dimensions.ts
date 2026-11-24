import saturdaySisterAvatar from '../assets/images/saturday_sister_avatar.jpg';
import type {
  AccentTheme,
  ActivityCategory,
  AppLanguage,
  AppState,
  CatCoat,
  CatStage,
  CatterySectionConfig,
  CatterySectionId,
  CompanionCat,
  CustomActivityItem,
  DailyTrackerLog,
  DashboardWidgetConfig,
  Goal,
  GoalFrequency,
  GoalHorizon,
  GoalsSectionConfig,
  GoalsSectionId,
  LifeDimension,
  PlannerSectionConfig,
  PlannerSectionId,
  SecretCatId,
  ShoppingCategory,
} from '../types/journal';

export const APP_VERSION = '2.2.0';

export interface DimensionMeta {
  id: LifeDimension;
  labelTh: string;
  labelEn: string;
  shortTh: string;
  shortEn: string;
  descriptionTh: string;
  descriptionEn: string;
  defaultCatCoat: CatCoat;
  accentHex: string;
  softBgClass: string;
  textClass: string;
}

export const DIMENSIONS: DimensionMeta[] = [
  {
    id: 'work',
    labelTh: 'งาน',
    labelEn: 'Work',
    shortTh: 'งาน',
    shortEn: 'Work',
    descriptionTh: 'โปรเจกต์ โฟกัส อาชีพ และความก้าวหน้า',
    descriptionEn: 'Projects, deep focus, career, and steady progress',
    defaultCatCoat: 'tuxedo',
    accentHex: '#C26D27',
    softBgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
  },
  {
    id: 'finance',
    labelTh: 'การเงิน',
    labelEn: 'Finance',
    shortTh: 'การเงิน',
    shortEn: 'Finance',
    descriptionTh: 'เงินออม งบประมาณ รายรับ-รายจ่าย และความมั่นคง',
    descriptionEn: 'Savings, budget, income/expenses, and peace of mind',
    defaultCatCoat: 'calico',
    accentHex: '#7B4FA3',
    softBgClass: 'bg-purple-500/10',
    textClass: 'text-purple-700 dark:text-purple-300',
  },
  {
    id: 'relationships',
    labelTh: 'ความสัมพันธ์',
    labelEn: 'Relationships',
    shortTh: 'ความสัมพันธ์',
    shortEn: 'Social',
    descriptionTh: 'ครอบครัว คนรัก เพื่อน และเวลาที่มีคุณภาพ',
    descriptionEn: 'Family, loved ones, friends, and quality moments',
    defaultCatCoat: 'siamese',
    accentHex: '#C44D6D',
    softBgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
  },
  {
    id: 'growth',
    labelTh: 'การพัฒนาตัวเอง',
    labelEn: 'Self-Growth',
    shortTh: 'พัฒนาตัวเอง',
    shortEn: 'Growth',
    descriptionTh: 'ทักษะใหม่ การอ่านหนังสือ ภาษา และความรู้',
    descriptionEn: 'Reading, new skills, languages, and curiosity',
    defaultCatCoat: 'grey_blue',
    accentHex: '#35699E',
    softBgClass: 'bg-sky-500/10',
    textClass: 'text-sky-700 dark:text-sky-300',
  },
  {
    id: 'physical',
    labelTh: 'สุขภาพกาย',
    labelEn: 'Physical Health',
    shortTh: 'สุขภาพกาย',
    shortEn: 'Health',
    descriptionTh: 'การเดิน ออกกำลังกาย การนอน และโภชนาการ',
    descriptionEn: 'Walking, workouts, restful sleep, and nutrition',
    defaultCatCoat: 'ginger',
    accentHex: '#D19A15',
    softBgClass: 'bg-yellow-500/12',
    textClass: 'text-yellow-700 dark:text-yellow-300',
  },
  {
    id: 'mental',
    labelTh: 'สุขภาพใจ',
    labelEn: 'Mental Wellness',
    shortTh: 'สุขภาพใจ',
    shortEn: 'Mind',
    descriptionTh: 'สติ ความสงบ อารมณ์ และการดูแลใจตัวเอง',
    descriptionEn: 'Mindfulness, calm, emotions, and gentle self-care',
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

export const HORIZON_META: Record<
  GoalHorizon,
  { labelTh: string; labelEn: string; shortTh: string; shortEn: string }
> = {
  life: { labelTh: 'เป้าหมายชีวิต (Life / Long-term)', labelEn: 'Life / Long-term', shortTh: 'ระยะยาว', shortEn: 'Long-term' },
  year: { labelTh: 'รายปี (Year)', labelEn: 'Yearly', shortTh: 'รายปี', shortEn: 'Yearly' },
  month: { labelTh: 'รายเดือน (Month)', labelEn: 'Monthly', shortTh: 'รายเดือน', shortEn: 'Monthly' },
  week: { labelTh: 'รายสัปดาห์ (Week)', labelEn: 'Weekly', shortTh: 'รายสัปดาห์', shortEn: 'Weekly' },
  day: { labelTh: 'รายวัน (Day)', labelEn: 'Daily', shortTh: 'รายวัน', shortEn: 'Daily' },
};

export interface MoodMeta {
  score: 1 | 2 | 3 | 4 | 5;
  emoji: string;
  labelTh: string;
  labelEn: string;
  shortTh: string;
  shortEn: string;
  colorHex: string;
}

export const MOOD_META: Record<1 | 2 | 3 | 4 | 5, MoodMeta> = {
  5: { score: 5, emoji: '😄', labelTh: 'เบิกบาน อิ่มใจ', labelEn: 'Joyful & Fulfilled', shortTh: 'เบิกบาน', shortEn: 'Joyful', colorHex: '#2F6B4F' },
  4: { score: 4, emoji: '😊', labelTh: 'สบายใจ ราบรื่น', labelEn: 'Calm & Good', shortTh: 'สบายใจ', shortEn: 'Good', colorHex: '#5FA380' },
  3: { score: 3, emoji: '😌', labelTh: 'เฉยๆ เรียบง่าย', labelEn: 'Okay & Steady', shortTh: 'เฉยๆ', shortEn: 'Okay', colorHex: '#DFB44E' },
  2: { score: 2, emoji: '😔', labelTh: 'เหนื่อยล้า นิดหน่อย', labelEn: 'A Bit Tired', shortTh: 'เหนื่อยล้า', shortEn: 'Tired', colorHex: '#DF8447' },
  1: { score: 1, emoji: '😣', labelTh: 'เครียด ต้องการพัก', labelEn: 'Stressed / Need Rest', shortTh: 'เครียด', shortEn: 'Stressed', colorHex: '#C95867' },
};

export interface ActivityCategoryMeta {
  id: ActivityCategory;
  labelTh: string;
  labelEn: string;
  colorHex: string;
}

export const ACTIVITY_CATEGORY_META: Record<ActivityCategory, ActivityCategoryMeta> = {
  work: { id: 'work', labelTh: 'งาน', labelEn: 'Work', colorHex: '#C26D27' },
  finance: { id: 'finance', labelTh: 'การเงิน', labelEn: 'Finance', colorHex: '#7B4FA3' },
  relationships: { id: 'relationships', labelTh: 'ความสัมพันธ์', labelEn: 'Relationships', colorHex: '#C44D6D' },
  growth: { id: 'growth', labelTh: 'พัฒนาตัวเอง', labelEn: 'Growth', colorHex: '#35699E' },
  physical: { id: 'physical', labelTh: 'สุขภาพกาย', labelEn: 'Health', colorHex: '#D19A15' },
  mental: { id: 'mental', labelTh: 'สุขภาพใจ', labelEn: 'Mind', colorHex: '#2F6B4F' },
  routine: { id: 'routine', labelTh: 'กิจวัตร/บ้าน', labelEn: 'Home & Routine', colorHex: '#B57B4C' },
  leisure: { id: 'leisure', labelTh: 'พักผ่อน/งานอดิเรก', labelEn: 'Leisure & Hobbies', colorHex: '#3C8E8A' },
};

export const ACTIVITY_CATEGORY_LIST: ActivityCategoryMeta[] = Object.values(ACTIVITY_CATEGORY_META);

export interface DailyActivityPreset {
  id: string;
  emoji: string;
  labelTh: string;
  labelEn?: string;
  category: ActivityCategory;
}

export const DAILY_ACTIVITY_PRESETS: DailyActivityPreset[] = [
  { id: 'work', emoji: '💼', labelTh: 'ทำงาน', labelEn: 'Work', category: 'work' },
  { id: 'exercise', emoji: '🏃', labelTh: 'ออกกำลังกาย', labelEn: 'Exercise', category: 'physical' },
  { id: 'reading', emoji: '📚', labelTh: 'อ่านหนังสือ', labelEn: 'Reading', category: 'growth' },
  { id: 'saving', emoji: '💰', labelTh: 'ออมเงิน', labelEn: 'Saving', category: 'finance' },
  { id: 'blood_pressure', emoji: '🩺', labelTh: 'วัดความดัน', labelEn: 'Blood Pressure', category: 'physical' },
  { id: 'cooking', emoji: '🍲', labelTh: 'ทำอาหาร', labelEn: 'Cooking', category: 'routine' },
  { id: 'coffee', emoji: '☕', labelTh: 'จิบกาแฟ', labelEn: 'Coffee', category: 'leisure' },
  { id: 'meditation', emoji: '🧘', labelTh: 'ทำสมาธิ', labelEn: 'Meditation', category: 'mental' },
  { id: 'chores', emoji: '🧹', labelTh: 'งานบ้าน/ซักผ้า', labelEn: 'Chores / Laundry', category: 'routine' },
  { id: 'family', emoji: '👨‍👩‍👧', labelTh: 'ครอบครัว', labelEn: 'Family', category: 'relationships' },
  { id: 'cats', emoji: '🐈', labelTh: 'เล่นกับแมว', labelEn: 'Play with Cats', category: 'leisure' },
  { id: 'walk', emoji: '🌿', labelTh: 'เดินเล่น', labelEn: 'Walk', category: 'physical' },
  { id: 'music', emoji: '🎵', labelTh: 'ฟังเพลง', labelEn: 'Music', category: 'mental' },
  { id: 'rest', emoji: '😴', labelTh: 'พักผ่อนเต็มอิ่ม', labelEn: 'Good Rest', category: 'mental' },
];

export const DAILY_ACTIVITY_MAP: Record<string, DailyActivityPreset> =
  DAILY_ACTIVITY_PRESETS.reduce((acc, item) => {
    acc[item.id] = item;
    return acc;
  }, {} as Record<string, DailyActivityPreset>);

export const ACTIVITY_EMOJI_CHOICES: string[] = [
  '✨', '🧘', '🏃', '🚶', '💧', '🥗', '☕', '🫖',
  '📚', '✍️', '💻', '🎨', '🎵', '🌱', '🧺', '🧹',
  '💰', '🧾', '🛍️', '👨‍👩‍👧', '💬', '❤️', '🐈', '🐶',
  '😴', '🛁', '🩺', '🚴', '🎬', '🎮', '🙏', '☀️',
];

export function getAllActivityItems(
  customActivities: CustomActivityItem[] = []
): DailyActivityPreset[] {
  return [...DAILY_ACTIVITY_PRESETS, ...customActivities];
}

export function getActivityById(
  id: string,
  customActivities: CustomActivityItem[] = []
): DailyActivityPreset | undefined {
  return DAILY_ACTIVITY_MAP[id] || customActivities.find((c) => c.id === id);
}

export interface SampleGoalTemplate {
  id: string;
  dimension: LifeDimension;
  title: string;
  vision: string;
  actionPlanTitle: string;
  miniHabitLabel: string;
  miniHabitTarget: number;
  dailyTarget: number;
  totalTarget: number;
  unit: string;
  horizon: GoalHorizon;
  frequency: GoalFrequency;
  daysPerWeek: number;
  suggestedReminderTime: string;
}

export const SAMPLE_GOALS_BY_DIMENSION: Record<LifeDimension, SampleGoalTemplate[]> = {
  work: [
    {
      id: 'sample-work-focus',
      dimension: 'work',
      title: 'จัดระเบียบงานสำคัญและโฟกัสแบบไม่วอกแวก',
      vision: 'ทำงานเสร็จตามเวลา มีเวลาพักผ่อนช่วงเย็นแบบสบายใจ',
      actionPlanTitle: 'เขียน 3 งานสำคัญตอนเช้าและทำทีละอย่าง',
      miniHabitLabel: 'จดงานสำคัญที่สุด 1 อย่างของวันนี้ (2 นาที)',
      miniHabitTarget: 1,
      dailyTarget: 3,
      totalTarget: 60,
      unit: 'งาน',
      horizon: 'month',
      frequency: 'custom_weekly',
      daysPerWeek: 5,
      suggestedReminderTime: '09:00',
    },
    {
      id: 'sample-work-deep',
      dimension: 'work',
      title: 'ฝึกโฟกัสงานลึกวันละ 30 นาที',
      vision: 'งานใหญ่เดินหน้าทุกวันโดยไม่รู้สึกเร่งรีบ',
      actionPlanTitle: 'ปิดแจ้งเตือนแล้วลุยงานหลักต่อเนื่อง',
      miniHabitLabel: 'เปิดไฟล์งานและทำแค่ 5 นาทีแรก',
      miniHabitTarget: 5,
      dailyTarget: 30,
      totalTarget: 600,
      unit: 'นาที',
      horizon: 'month',
      frequency: 'custom_weekly',
      daysPerWeek: 5,
      suggestedReminderTime: '10:00',
    },
  ],
  finance: [
    {
      id: 'sample-finance-save',
      dimension: 'finance',
      title: 'ค่อยๆ เก็บเงินออมสบายใจ เดือนละ 3,000 บาท',
      vision: 'มีเงินสำรองอุ่นใจโดยไม่ต้องอดจนอึดอัด',
      actionPlanTitle: 'หยอดกระปุกหรือโอนเงินออมทุกวันละนิด',
      miniHabitLabel: 'หยอดเงินออมเบาๆ แค่ 20 บาท',
      miniHabitTarget: 20,
      dailyTarget: 100,
      totalTarget: 3000,
      unit: 'บาท',
      horizon: 'month',
      frequency: 'daily',
      daysPerWeek: 7,
      suggestedReminderTime: '20:00',
    },
    {
      id: 'sample-finance-log',
      dimension: 'finance',
      title: 'จดรายรับ-รายจ่ายให้ครบ 30 วัน',
      vision: 'เห็นภาพการใช้เงินชัดเจนและจัดการงบได้ง่ายขึ้น',
      actionPlanTitle: 'จดสรุปค่าใช้จ่ายก่อนนอนวันละ 2 นาที',
      miniHabitLabel: 'จดค่าใช้จ่ายมื้อหลักแค่ 1 รายการ',
      miniHabitTarget: 1,
      dailyTarget: 1,
      totalTarget: 30,
      unit: 'วัน',
      horizon: 'month',
      frequency: 'daily',
      daysPerWeek: 7,
      suggestedReminderTime: '21:00',
    },
    {
      id: 'sample-finance-budget',
      dimension: 'finance',
      title: 'คุมงบประมาณค่าใช้จ่ายไม่เกินเป้า (Budgeting)',
      vision: 'ใช้จ่ายอย่างมีสติ เหลือเงินเก็บตามแผนทุกเดือนโดยไม่เครียด',
      actionPlanTitle: 'คุมงบรายวัน/รายสัปดาห์/รายเดือนในหน้าบัญชีรับจ่ายให้ผ่านเกณฑ์',
      miniHabitLabel: 'เช็กยอดใช้จ่ายวันนี้เทียบกับงบที่ตั้งไว้',
      miniHabitTarget: 1,
      dailyTarget: 1,
      totalTarget: 30,
      unit: 'วันคุมงบอยู่',
      horizon: 'month',
      frequency: 'daily',
      daysPerWeek: 7,
      suggestedReminderTime: '20:30',
    },
  ],
  relationships: [
    {
      id: 'sample-rel-family',
      dimension: 'relationships',
      title: 'ส่งความห่วงใยให้คนสำคัญสม่ำเสมอ',
      vision: 'รักษาความอบอุ่นกับครอบครัวและเพื่อนสนิทแม้ในวันที่ยุ่ง',
      actionPlanTitle: 'ทักแชทหรือโทรคุยถามสารทุกข์สุกดิบ',
      miniHabitLabel: 'ส่งข้อความสั้นๆ ถามไถ่ 1 คน (2 นาที)',
      miniHabitTarget: 1,
      dailyTarget: 1,
      totalTarget: 12,
      unit: 'ครั้ง',
      horizon: 'month',
      frequency: 'custom_weekly',
      daysPerWeek: 3,
      suggestedReminderTime: '19:30',
    },
    {
      id: 'sample-rel-quality',
      dimension: 'relationships',
      title: 'กินข้าวหรือใช้เวลาคุณภาพร่วมกันสัปดาห์ละครั้ง',
      vision: 'มีช่วงเวลาดีๆ ที่วางมือถือแล้วคุยกันเต็มที่',
      actionPlanTitle: 'นัดเจอกินข้าวหรือเดินเล่นด้วยกัน',
      miniHabitLabel: 'นั่งคุยแลกเปลี่ยนเรื่องวันนี้สัก 5 นาที',
      miniHabitTarget: 1,
      dailyTarget: 1,
      totalTarget: 4,
      unit: 'ครั้ง',
      horizon: 'month',
      frequency: 'weekly_once',
      daysPerWeek: 1,
      suggestedReminderTime: '18:00',
    },
  ],
  growth: [
    {
      id: 'sample-growth-read',
      dimension: 'growth',
      title: 'อ่านหนังสือเติมความรู้ เดือนละ 150 หน้า',
      vision: 'ได้มุมมองใหม่ๆ ทุกวันแบบไม่กดดันตัวเอง',
      actionPlanTitle: 'อ่านหนังสือสบายๆ ก่อนนอนวันละ 5 หน้า',
      miniHabitLabel: 'เปิดหนังสืออ่านแค่ 1 หน้า (2 นาที)',
      miniHabitTarget: 1,
      dailyTarget: 5,
      totalTarget: 150,
      unit: 'หน้า',
      horizon: 'month',
      frequency: 'daily',
      daysPerWeek: 7,
      suggestedReminderTime: '21:30',
    },
    {
      id: 'sample-growth-lang',
      dimension: 'growth',
      title: 'ฝึกภาษาหรือทักษะใหม่วันละ 10 นาที',
      vision: 'เก่งขึ้นทีละนิดอย่างเป็นธรรมชาติในทุกๆ เดือน',
      actionPlanTitle: 'ทบทวนคำศัพท์หรือดูคลิปความรู้สั้นๆ',
      miniHabitLabel: 'ท่องศัพท์หรือฟังคลิปสั้นๆ แค่ 3 นาที',
      miniHabitTarget: 3,
      dailyTarget: 10,
      totalTarget: 300,
      unit: 'นาที',
      horizon: 'month',
      frequency: 'daily',
      daysPerWeek: 7,
      suggestedReminderTime: '08:30',
    },
  ],
  physical: [
    {
      id: 'sample-physical-water',
      dimension: 'physical',
      title: 'ดื่มน้ำให้สดชื่นครบวันละ 6 แก้ว',
      vision: 'ร่างกายสดชื่น ผิวดี ไม่ปวดหัวง่ายระหว่างวัน',
      actionPlanTitle: 'จิบน้ำสะอาดหลังตื่นนอนและระหว่างทำงาน',
      miniHabitLabel: 'ดื่มน้ำเปล่าทันทีหลังตื่นนอน 1 แก้ว',
      miniHabitTarget: 1,
      dailyTarget: 6,
      totalTarget: 180,
      unit: 'แก้ว',
      horizon: 'month',
      frequency: 'daily',
      daysPerWeek: 7,
      suggestedReminderTime: '08:00',
    },
    {
      id: 'sample-physical-stretch',
      dimension: 'physical',
      title: 'ยืดเส้นยืดสายหรือเดินเบาๆ วันละ 15 นาที',
      vision: 'คลายเมื่อยบ่าไหล่และหลับสบายขึ้นทุกคืน',
      actionPlanTitle: 'ยืดเหยียดร่างกายหรือเดินเล่นช่วงเย็น',
      miniHabitLabel: 'ยืดเหยียดคอบ่าไหล่เบาๆ แค่ 3 นาที',
      miniHabitTarget: 3,
      dailyTarget: 15,
      totalTarget: 450,
      unit: 'นาที',
      horizon: 'month',
      frequency: 'daily',
      daysPerWeek: 7,
      suggestedReminderTime: '18:00',
    },
  ],
  mental: [
    {
      id: 'sample-mental-breathe',
      dimension: 'mental',
      title: 'พักใจหายใจลึกๆ วันละ 5 นาที',
      vision: 'วางความกังวลลงได้ไวขึ้นและใจเบาขึ้นในทุกวัน',
      actionPlanTitle: 'นั่งพักหลับตาหายใจเข้า-ออกช้าๆ ก่อนนอน',
      miniHabitLabel: 'หายใจเข้า-ออกลึกๆ ช้าๆ 2 นาที',
      miniHabitTarget: 2,
      dailyTarget: 5,
      totalTarget: 150,
      unit: 'นาที',
      horizon: 'month',
      frequency: 'daily',
      daysPerWeek: 7,
      suggestedReminderTime: '22:00',
    },
    {
      id: 'sample-mental-gratitude',
      dimension: 'mental',
      title: 'จดเรื่องดีๆ ที่ขอบคุณวันนี้ 30 วัน',
      vision: 'มองเห็นเรื่องน่ารักเล็กๆ รอบตัวและใจดีกับตัวเองมากขึ้น',
      actionPlanTitle: 'จดสิ่งเล็กๆ ที่ทำให้ยิ้มได้วันละ 1 ข้อ',
      miniHabitLabel: 'นึกถึงเรื่องดีๆ 1 อย่างก่อนหลับตา',
      miniHabitTarget: 1,
      dailyTarget: 1,
      totalTarget: 30,
      unit: 'เรื่อง',
      horizon: 'month',
      frequency: 'daily',
      daysPerWeek: 7,
      suggestedReminderTime: '21:45',
    },
  ],
};

export interface CatRoomShopItem {
  id: string;
  nameTh: string;
  nameEn: string;
  descTh: string;
  descEn: string;
  priceCoins: number;
  emoji: string;
  category: 'furniture' | 'toy' | 'cozy';
}

export const CAT_ROOM_SHOP_ITEMS: CatRoomShopItem[] = [
  {
    id: 'catnip_pot',
    nameTh: 'กระถางต้นแคทนิปหอมๆ',
    nameEn: 'Catnip Planter',
    descTh: 'วางริมหน้าต่างให้น้องแมวดมฟินอารมณ์ดี',
    descEn: 'Sunny window catnip pot for happy purrs',
    priceCoins: 40,
    emoji: '🪴',
    category: 'cozy',
  },
  {
    id: 'cardboard_fort',
    nameTh: 'บ้านกล่องกระดาษสุดโปรด',
    nameEn: 'Cozy Cardboard Box',
    descTh: 'ของโปรดอันดับ 1 ของแมวทุกสายพันธุ์ ชอบมุดเข้าไปนอน',
    descEn: 'Classic cat-favorite cardboard hideout',
    priceCoins: 45,
    emoji: '📦',
    category: 'cozy',
  },
  {
    id: 'plush_bed',
    nameTh: 'เบาะนอนขนฟูสีครีม',
    nameEn: 'Fluffy Cloud Cushion',
    descTh: 'เบาะนุ่มนิ่มกลางห้องนั่งเล่นสำหรับวันขี้เกียจ',
    descEn: 'Ultra-soft donut cushion for cozy naps',
    priceCoins: 50,
    emoji: '🛏️',
    category: 'cozy',
  },
  {
    id: 'ball_track',
    nameTh: 'รางบอลกลิ้ง 3 ชั้น',
    nameEn: '3-Tier Ball Track',
    descTh: 'ของเล่นเขี่ยลูกบอลเพลินๆ ไม่เบื่อทั้งวัน',
    descEn: 'Spinning three-level ball tower toy',
    priceCoins: 55,
    emoji: '🧶',
    category: 'toy',
  },
  {
    id: 'water_fountain',
    nameTh: 'น้ำพุแมวอัตโนมัติ',
    nameEn: 'Cat Water Fountain',
    descTh: 'น้ำไหลเย็นสดชื่น ชวนน้องแมวดื่มน้ำมากขึ้น',
    descEn: 'Fresh bubbling water fountain for healthy hydration',
    priceCoins: 60,
    emoji: '⛲',
    category: 'furniture',
  },
  {
    id: 'cat_tunnel',
    nameTh: 'อุโมงค์แมวสีพาสเทล',
    nameEn: 'Pastel Play Tunnel',
    descTh: 'อุโมงค์ซ่อนแอบวิ่งทะลุไปมาสนุกสุดๆ',
    descEn: 'Crinkly pastel tunnel for playful zoomies',
    priceCoins: 70,
    emoji: '🎪',
    category: 'toy',
  },
  {
    id: 'warm_lamp',
    nameTh: 'โคมไฟตั้งพื้นแสงอุ่น',
    nameEn: 'Warm Reading Lamp',
    descTh: 'เติมแสงนวลอบอุ่นให้มุมอ่านหนังสือและแก๊งเหมียว',
    descEn: 'Soft golden floor lamp for cozy evenings',
    priceCoins: 80,
    emoji: '🛋️',
    category: 'furniture',
  },
  {
    id: 'cat_tree',
    nameTh: 'คอนโดแมว 3 ชั้นหรูหรา',
    nameEn: '3-Tier Cat Condo',
    descTh: 'หอคอยชมวิวพร้อมเปลนอนสุดโปรดของเจ้านาย',
    descEn: 'Tall multi-level lookout tower with hammock',
    priceCoins: 100,
    emoji: '🏰',
    category: 'furniture',
  },
];

export const CAT_ROOM_SHOP_MAP: Record<string, CatRoomShopItem> = CAT_ROOM_SHOP_ITEMS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, CatRoomShopItem>
);

export type GoalCoachPromptKind = 'recovery' | 'scale_7d' | 'smart_21d';

export interface GoalCoachPrompt {
  kind: GoalCoachPromptKind;
  goal: Goal;
  titleTh: string;
  messageTh: string;
  primaryLabelTh: string;
  secondaryLabelTh: string;
  miniAmount: number;
}

export function getGoalMiniAmount(goal: Goal): number {
  if (goal.miniHabitTarget && goal.miniHabitTarget > 0) return goal.miniHabitTarget;
  return Math.max(1, Math.round(goal.dailyTarget * 0.25));
}

export function getGoalCoachPrompt(
  goals: Goal[],
  dailyLogs: Record<string, DailyTrackerLog>,
  todayKey: string
): GoalCoachPrompt | null {
  const parseMs = (d: string) => {
    const [y, m, day] = d.split('-').map(Number);
    return Date.UTC(y, (m || 1) - 1, day || 1);
  };
  const todayMs = parseMs(todayKey);

  // Collect per-goal active days & last logged date
  const stats = goals.map((goal) => {
    const loggedDates: string[] = [];
    for (const [dKey, log] of Object.entries(dailyLogs)) {
      if ((log.goalProgress?.[goal.id] || 0) > 0) {
        loggedDates.push(dKey);
      }
    }
    loggedDates.sort();
    const lastLoggedDate = loggedDates[loggedDates.length - 1];
    const todayVal = dailyLogs[todayKey]?.goalProgress?.[goal.id] || 0;
    const referenceDate = lastLoggedDate || goal.createdAt || todayKey;
    const daysSinceLast = Math.max(0, Math.round((todayMs - parseMs(referenceDate)) / 86400000));
    return {
      goal,
      activeDays: loggedDates.length,
      daysSinceLast,
      todayVal,
    };
  });

  // 1) 2-3 Day Gap Recovery (Gentle Mini-Habit)
  for (const s of stats) {
    if (
      s.goal.coachDismissedDate !== todayKey &&
      s.goal.miniHabitModeDate !== todayKey &&
      s.todayVal === 0 &&
      s.daysSinceLast >= 2
    ) {
      const miniAmount = getGoalMiniAmount(s.goal);
      const miniText =
        s.goal.miniHabitLabel || `${miniAmount.toLocaleString('th-TH')} ${s.goal.unit}`;
      return {
        kind: 'recovery',
        goal: s.goal,
        titleTh: 'พี่สาวแวะมาถามไถ่เบาๆ',
        messageTh: `ช่วงนี้ยุ่งหรือเหนื่อยอยู่หรือเปล่า? ไม่เป็นไรเลยนะ ถ้า "${s.goal.actionPlanTitle || s.goal.title}" มันหนักไป วันนี้ลดเหลือแค่ ${miniText} หรือจะพักก่อนก็ได้ พรุ่งนี้ค่อยมาเริ่มกันใหม่นะ`,
        primaryLabelTh: `โอเค เอาแค่ ${miniAmount.toLocaleString('th-TH')} ${s.goal.unit} พอ`,
        secondaryLabelTh: 'วันนี้ขอพักก่อนนะ',
        miniAmount,
      };
    }
  }

  // 2) 21-30 Day SMART Long-term Goal Prompt
  for (const s of stats) {
    if (
      s.goal.coachDismissedDate !== todayKey &&
      s.activeDays >= 21 &&
      s.goal.horizon !== 'year' &&
      s.goal.horizon !== 'life'
    ) {
      return {
        kind: 'smart_21d',
        goal: s.goal,
        titleTh: 'นิสัยนี้เริ่มอยู่ตัวแล้วนะ',
        messageTh: `นิสัย "${s.goal.title}" เริ่มอยู่ตัวแล้วเนอะ (${s.activeDays} วันแล้ว) ตอนนี้อยากลองปักหมุดเป้าหมายใหญ่ขึ้นอีกนิดไหม? จะได้เห็นชัดขึ้นว่าเรากำลังเดินไปทางไหนกัน`,
        primaryLabelTh: 'ลองตั้งเป้าหมายดู',
        secondaryLabelTh: 'ไว้ก่อนนะ ยังไม่รีบ',
        miniAmount: getGoalMiniAmount(s.goal),
      };
    }
  }

  // 3) 7-Day Progressive Scaling Prompt
  for (const s of stats) {
    if (
      s.goal.coachDismissedDate !== todayKey &&
      s.goal.lastScaledAt !== todayKey &&
      s.activeDays >= 7
    ) {
      return {
        kind: 'scale_7d',
        goal: s.goal,
        titleTh: 'ครบสัปดาห์แล้ว เก่งมากเลย',
        messageTh: `ทำ "${s.goal.actionPlanTitle || s.goal.title}" มาครบสัปดาห์แล้วนะ เริ่มชินมือหรือยัง? ถ้าไหว ลองขยับเพิ่มขึ้นอีกนิดไหม หรือจะเอาเท่านี้ก่อนก็ได้นะ เอาที่สบายใจเลย`,
        primaryLabelTh: 'ลองขยับเพิ่มอีกนิด',
        secondaryLabelTh: 'เอาเท่านี้ก่อน กำลังสบาย',
        miniAmount: getGoalMiniAmount(s.goal),
      };
    }
  }

  return null;
}

export function getGentleSisterCheckinFeedback(isMiniHabit: boolean): string {
  if (isMiniHabit) {
    return 'ถึงวันนี้จะเหนื่อย แต่ก็ยังแวะมาทำจนได้ ขอบคุณที่ใจดีกับตัวเองนะ';
  }
  const phrases = [
    'เก่งมากเลย วันนี้ทำสำเร็จไปอีกหนึ่งอย่างแล้วนะ',
    'ค่อยๆ สะสมไปวันละนิดแบบนี้แหละ ดีมากเลย',
  ];
  return phrases[Math.floor(Date.now() / 1000) % phrases.length];
}

/**
 * Formats a descriptive action label for Sister reminders and guidance chips.
 * Prevents bare quantity-only miniHabitLabels (e.g. "1 ครั้ง") from dropping the action plan title
 * such as English plans like "no spending Day".
 */
export function formatGoalActionLabel(
  goal: Pick<Goal, 'title' | 'actionPlanTitle' | 'miniHabitLabel' | 'dailyTarget' | 'miniHabitTarget' | 'unit'>,
  language: AppLanguage = 'th'
): string {
  const numLocale = language === 'en' ? 'en-US' : 'th-TH';
  const baseAction = (goal.actionPlanTitle || goal.title || '').trim();
  const rawMini = (goal.miniHabitLabel || '').trim();
  const cleanUnit = (goal.unit || '').trim();

  const isBareQuantity = (text: string): boolean => {
    if (!text) return true;
    // Strip digits, punctuation, spaces, and the goal's unit to see if any descriptive words remain
    let stripped = text;
    if (cleanUnit) {
      const escapedUnit = cleanUnit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      stripped = stripped.replace(new RegExp(escapedUnit, 'gi'), '');
    }
    stripped = stripped.replace(/[\d.,/\-\s()฿%]+/g, '').trim();
    return stripped.length === 0;
  };

  if (rawMini && !isBareQuantity(rawMini)) {
    return rawMini;
  }

  const qtyText =
    rawMini ||
    `${getGoalMiniAmount(goal as Goal).toLocaleString(numLocale)}${cleanUnit ? ` ${cleanUnit}` : ''}`.trim();

  if (!baseAction) return qtyText;
  if (!qtyText) return baseAction;
  if (baseAction.toLowerCase().includes(qtyText.toLowerCase())) {
    return baseAction;
  }
  return `${baseAction} ${qtyText}`;
}

export function getGentleReminderMessage(actionLabel: string, hour: number): string {
  if (hour >= 18 || hour < 5) {
    return `วันนี้เหนื่อยไหม? ถ้าพอมีเวลาสัก 5 นาที ลองแวะทำ "${actionLabel}" ก่อนนอนสักหน่อยนะ จะได้หลับสบายขึ้น`;
  }
  return `แวะมาสะกิดเบาๆ ถึงเวลา "${actionLabel}" แล้วนะ ทำแค่นิดเดียวก็พอแล้ว`;
}

/**
 * Default goal ordering:
 * 1) Earliest created goal comes first (first-set goal has highest priority).
 * 2) Goals in the same life dimension are grouped consecutively right after the first goal of that dimension.
 */
export function sortGoalsByPriorityAndDimension(goals: Goal[]): Goal[] {
  const indexed = goals.map((goal, index) => ({ goal, index }));
  indexed.sort((a, b) => {
    const dateDiff = (a.goal.createdAt || '').localeCompare(b.goal.createdAt || '');
    if (dateDiff !== 0) return dateDiff;
    return a.index - b.index;
  });

  const dimensionOrder: LifeDimension[] = [];
  const grouped = new Map<LifeDimension, Goal[]>();

  for (const { goal } of indexed) {
    if (!grouped.has(goal.dimension)) {
      dimensionOrder.push(goal.dimension);
      grouped.set(goal.dimension, []);
    }
    grouped.get(goal.dimension)!.push(goal);
  }

  const result: Goal[] = [];
  for (const dim of dimensionOrder) {
    result.push(...(grouped.get(dim) || []));
  }
  return result;
}

export const DEFAULT_NOTION_FOLDERS = [
  'หน้าหลัก',
  'งานและโปรเจกต์',
  'สุขภาพ',
  'การเงิน',
  'บ้านและกิจวัตร',
  'คลังไอเดีย',
];

export const FOLDER_EN_LABELS: Record<string, string> = {
  'หน้าหลัก': 'General',
  'งานและโปรเจกต์': 'Work & Projects',
  'สุขภาพ': 'Health',
  'สุขภาพและความดัน': 'Health',
  'การเงิน': 'Finance',
  'บ้านและกิจวัตร': 'Home & Routine',
  'คลังไอเดีย': 'Ideas & Learning',
};

export function getFolderLabel(folder: string, lang: AppLanguage): string {
  const normalized = folder === 'สุขภาพและความดัน' ? 'สุขภาพ' : folder;
  if (lang === 'en') {
    return FOLDER_EN_LABELS[normalized] || normalized;
  }
  return normalized;
}

export function inferDimensionFromFolder(folder?: string): LifeDimension {
  const f = (folder || '').toLowerCase();
  if (f.includes('งาน') || f.includes('โปรเจกต์') || f.includes('work')) return 'work';
  if (f.includes('เงิน') || f.includes('finance') || f.includes('ออม')) return 'finance';
  if (f.includes('สุขภาพ') || f.includes('ความดัน') || f.includes('health')) return 'physical';
  if (f.includes('ไอเดีย') || f.includes('เรียน') || f.includes('idea') || f.includes('book')) return 'growth';
  if (f.includes('บ้าน') || f.includes('ครอบครัว') || f.includes('สัมพันธ์') || f.includes('home')) return 'relationships';
  return 'mental';
}

export const SISTER_AVATAR_URL = saturdaySisterAvatar;

export const DEFAULT_JOURNAL_TAGS = [
  'สำคัญ',
  'งาน',
  'สุขภาพ',
  'การเงิน',
  'มื้ออาหาร',
  'ไอเดีย',
  'ความฝัน',
  'นัดหมาย',
  'บ้าน',
  'ครอบครัว',
  'แมว',
  'ช้อปปิ้ง',
  'ต้องทำ',
];

export const TAG_EN_LABELS: Record<string, string> = {
  'สำคัญ': 'Important',
  'งาน': 'Work',
  'สุขภาพ': 'Health',
  'การเงิน': 'Finance',
  'มื้ออาหาร': 'Meal',
  'ไอเดีย': 'Idea',
  'ความฝัน': 'Dream',
  'นัดหมาย': 'Event',
  'บ้าน': 'Home',
  'ครอบครัว': 'Family',
  'แมว': 'Cats',
  'ช้อปปิ้ง': 'Shopping',
  'ต้องทำ': 'Action',
  'มื้อเช้า': 'Breakfast',
  'มื้อกลางวัน': 'Lunch',
  'มื้อเย็น': 'Dinner',
  'ของว่าง': 'Snack',
  'บันทึกประจำวัน': 'Daily',
  'ติดตามต่อ': 'Follow-up',
};

export function getTagLabel(tag: string, lang: AppLanguage): string {
  if (lang === 'en') {
    return TAG_EN_LABELS[tag] || tag;
  }
  return tag;
}

export type MealPeriodId = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export const MEAL_PERIOD_OPTIONS: {
  id: MealPeriodId;
  emoji: string;
  labelTh: string;
  labelEn: string;
  prefixTh: string;
  prefixEn: string;
}[] = [
  { id: 'breakfast', emoji: '🌅', labelTh: 'มื้อเช้า', labelEn: 'Breakfast', prefixTh: 'มื้อเช้า: ', prefixEn: 'Breakfast: ' },
  { id: 'lunch', emoji: '☀️', labelTh: 'มื้อกลางวัน', labelEn: 'Lunch', prefixTh: 'มื้อกลางวัน: ', prefixEn: 'Lunch: ' },
  { id: 'dinner', emoji: '🌙', labelTh: 'มื้อเย็น', labelEn: 'Dinner', prefixTh: 'มื้อเย็น: ', prefixEn: 'Dinner: ' },
  { id: 'snack', emoji: '🍵', labelTh: 'ของว่าง', labelEn: 'Snack', prefixTh: 'ของว่าง: ', prefixEn: 'Snack: ' },
];

export function detectMealPeriod(
  content: string,
  explicit?: MealPeriodId
): MealPeriodId | undefined {
  if (explicit) return explicit;
  const lower = content.toLowerCase();
  if (/มื้อเช้า|อาหารเช้า|ตอนเช้า|breakfast/.test(lower)) return 'breakfast';
  if (/มื้อกลางวัน|มื้อเที่ยง|อาหารเที่ยง|lunch/.test(lower)) return 'lunch';
  if (/มื้อเย็น|อาหารเย็น|มื้อค่ำ|dinner/.test(lower)) return 'dinner';
  if (/ของว่าง|ขนม|กาแฟ|ชานม|บ่าย|snack/.test(lower)) return 'snack';
  return undefined;
}

export interface ExpenseCategoryOption {
  id: string;
  labelTh: string;
  labelEn: string;
  emoji: string;
}

export const EXPENSE_CATEGORIES: ExpenseCategoryOption[] = [
  { id: 'อาหารและเครื่องดื่ม', labelTh: 'อาหารและเครื่องดื่ม', labelEn: 'Food & Drinks', emoji: '🍲' },
  { id: 'ของใช้ในบ้าน', labelTh: 'ของใช้ในบ้าน', labelEn: 'Household', emoji: '🏠' },
  { id: 'ของน้องแมว', labelTh: 'ของน้องแมว', labelEn: 'Cat Supplies', emoji: '🐱' },
  { id: 'เดินทาง', labelTh: 'เดินทาง', labelEn: 'Transport', emoji: '🚆' },
  { id: 'สุขภาพ', labelTh: 'สุขภาพ', labelEn: 'Health', emoji: '🩺' },
  { id: 'ช้อปปิ้ง', labelTh: 'ช้อปปิ้ง', labelEn: 'Shopping', emoji: '🛍️' },
  { id: 'บิลและค่าสาธารณูปโภค', labelTh: 'บิล / ค่าน้ำไฟ', labelEn: 'Bills & Utilities', emoji: '🧾' },
  { id: 'ความบันเทิง', labelTh: 'พักผ่อน / ความบันเทิง', labelEn: 'Leisure', emoji: '🌿' },
  { id: 'ค่าใช้จ่ายทั่วไป', labelTh: 'ค่าใช้จ่ายทั่วไป', labelEn: 'General', emoji: '💳' },
];

export function inferDefaultExpenseCategory(params: {
  type?: string;
  folder?: string;
  topic?: string;
  shoppingCategory?: ShoppingCategory;
  content?: string;
}): string {
  if (params.shoppingCategory === 'food') return 'อาหารและเครื่องดื่ม';
  if (params.shoppingCategory === 'home') return 'ของใช้ในบ้าน';
  if (params.shoppingCategory === 'cat') return 'ของน้องแมว';
  if (params.shoppingCategory === 'other') return 'ช้อปปิ้ง';

  const combined = `${params.type || ''} ${params.folder || ''} ${params.topic || ''} ${params.content || ''}`.toLowerCase();
  if (params.type === 'meal' || /มื้อ|อาหาร|ข้าว|กาแฟ|ชา|ก๋วยเตี๋ยว|ขนม|meal|lunch|dinner|breakfast|coffee/.test(combined)) {
    return 'อาหารและเครื่องดื่ม';
  }
  if (/แมว|ทรายแมว|อาหารเม็ด|cat/.test(combined)) return 'ของน้องแมว';
  if (/สุขภาพ|ยา|หมอ|ความดัน|วิตามิน|health|clinic/.test(combined)) return 'สุขภาพ';
  if (/เดินทาง|รถ|น้ำมัน|bts|mrt|grab|taxi|transport/.test(combined)) return 'เดินทาง';
  if (/บิล|ค่าไฟ|ค่าน้ำ|ค่าเน็ต|ค่าโทร|bill|electric/.test(combined)) return 'บิลและค่าสาธารณูปโภค';
  if (/บ้าน|ซักผ้า|ล้างจาน|ทิชชู่|home|house/.test(combined)) return 'ของใช้ในบ้าน';
  if (/ซื้อ|ช้อป|shop/.test(combined)) return 'ช้อปปิ้ง';
  return 'ค่าใช้จ่ายทั่วไป';
}

/**
 * Automatically derives clean, relevant tags from a note's type, topic, folder, and content
 * so entries logged via the Assistant or Quick Note are always organized automatically.
 */
export function inferAutoTags(input: {
  type?: string;
  topic?: string;
  folder?: string;
  content?: string;
  mealPeriod?: MealPeriodId;
  existingTags?: string[];
  expenseAmount?: number;
}): string[] {
  const tags = new Set<string>(
    (input.existingTags || []).map((t) => t.trim().replace(/^#/, '')).filter(Boolean)
  );

  // 1. From entry type
  if (input.type === 'meal') tags.add('มื้ออาหาร');
  else if (input.type === 'dream') tags.add('ความฝัน');
  else if (input.type === 'idea') tags.add('ไอเดีย');
  else if (input.type === 'priority') tags.add('สำคัญ');
  else if (input.type === 'event') tags.add('นัดหมาย');
  else if (input.type === 'task') tags.add('ต้องทำ');

  // 2. From folder / topic
  const folder = (input.folder || '').trim();
  const topic = (input.topic || '').trim();
  const combinedMeta = `${folder} ${topic}`.toLowerCase();

  if (/งาน|โปรเจกต์|work/.test(combinedMeta)) tags.add('งาน');
  if (/สุขภาพ|ความดัน|health/.test(combinedMeta)) tags.add('สุขภาพ');
  if (/การเงิน|เงิน|ออม|บิล|finance|expense/.test(combinedMeta)) tags.add('การเงิน');
  if (/บ้าน|กิจวัตร|สุดสัปดาห์|home/.test(combinedMeta)) tags.add('บ้าน');
  if (/ไอเดีย|เรียน|idea/.test(combinedMeta)) tags.add('ไอเดีย');
  if (/ความฝัน|ฝัน|dream/.test(combinedMeta)) tags.add('ความฝัน');
  if (/มื้ออาหาร|อาหาร|meal/.test(combinedMeta)) tags.add('มื้ออาหาร');
  if (/ครอบครัว|สัมพันธ์|family/.test(combinedMeta)) tags.add('ครอบครัว');
  if (/ช้อป|ซื้อของ|shop/.test(combinedMeta)) tags.add('ช้อปปิ้ง');

  // If topic itself is a concise meaningful label (not generic "หน้าหลัก"/"ทั่วไป"), include it
  const genericTopics = new Set(['หน้าหลัก', 'ทั่วไป', 'general', 'บันทึก', 'note', '']);
  if (topic && !genericTopics.has(topic.toLowerCase()) && topic.length <= 20) {
    // Map folder-style long names to clean tag names
    const topicMap: Record<string, string> = {
      'งานและโปรเจกต์': 'งาน',
      'สุขภาพและความดัน': 'สุขภาพ',
      'บ้านและกิจวัตร': 'บ้าน',
      'คลังไอเดีย': 'ไอเดีย',
      'บันทึกก่อนนอน': 'บันทึกประจำวัน',
      'แผนสัปดาห์': 'งาน',
      'สุดสัปดาห์': 'บ้าน',
    };
    tags.add(topicMap[topic] || topic);
  }

  // 3. Meal period tag
  const mealP = input.type === 'meal' ? detectMealPeriod(input.content || '', input.mealPeriod) : undefined;
  if (mealP) {
    const mealMeta = MEAL_PERIOD_OPTIONS.find((m) => m.id === mealP);
    if (mealMeta) tags.add(mealMeta.labelTh);
  }

  // 4. Expense tag if linked expense
  if (input.expenseAmount && input.expenseAmount > 0) {
    tags.add('การเงิน');
  }

  // 5. Light keyword detection & explicit inline #hashtags from content
  const content = input.content || '';
  const inlineMatches = content.match(/#([^\s#.,!?;:]+)/g);
  if (inlineMatches) {
    inlineMatches.forEach((m) => {
      const clean = m.replace(/^#/, '').trim();
      if (clean && clean.length <= 20) tags.add(clean);
    });
  }
  if (/ความดัน|ออกกำลัง|วิตามิน|เดิน|หาหมอ/.test(content)) tags.add('สุขภาพ');
  if (/แมว|ทรายแมว|อาหารเม็ด/.test(content)) tags.add('แมว');

  return Array.from(tags);
}

export type JournalCategoryGroupId =
  | 'meal'
  | 'dream'
  | 'idea'
  | 'health'
  | 'finance'
  | 'work'
  | 'general';

export interface JournalCategoryTheme {
  id: JournalCategoryGroupId;
  emoji: string;
  labelTh: string;
  labelEn: string;
  accentHex: string;
  surfaceClass: string;
  borderClass: string;
  badgeTextClass: string;
}

export const JOURNAL_CATEGORY_THEMES: Record<JournalCategoryGroupId, JournalCategoryTheme> = {
  meal: {
    id: 'meal',
    emoji: '🍲',
    labelTh: 'มื้ออาหารวันนี้',
    labelEn: "Today's Meals",
    accentHex: '#C26D27',
    surfaceClass: 'bg-[#FFF8F1] dark:bg-[#231B15]',
    borderClass: 'border-[#E6C5A4]/70 dark:border-[#C26D27]/30',
    badgeTextClass: 'text-[#9F5114] dark:text-[#F0AF75]',
  },
  dream: {
    id: 'dream',
    emoji: '🌙',
    labelTh: 'บันทึกความฝัน',
    labelEn: 'Dreams',
    accentHex: '#6D4C96',
    surfaceClass: 'bg-[#F7F4FF] dark:bg-[#1B1726]',
    borderClass: 'border-[#D5C6EC]/70 dark:border-[#8B68B8]/30',
    badgeTextClass: 'text-[#5A3A82] dark:text-[#C5A7EA]',
  },
  idea: {
    id: 'idea',
    emoji: '💡',
    labelTh: 'ไอเดีย & แรงบันดาลใจ',
    labelEn: 'Ideas & Inspiration',
    accentHex: '#B27C16',
    surfaceClass: 'bg-[#FFFBF0] dark:bg-[#231E12]',
    borderClass: 'border-[#EAD89D]/75 dark:border-[#C79B32]/30',
    badgeTextClass: 'text-[#8C5E0B] dark:text-[#EDCA72]',
  },
  health: {
    id: 'health',
    emoji: '🩺',
    labelTh: 'สุขภาพ & กิจวัตร',
    labelEn: 'Health & Routine',
    accentHex: '#2F6B4F',
    surfaceClass: 'bg-[#F2FAF6] dark:bg-[#13211B]',
    borderClass: 'border-[#B9DEC9]/75 dark:border-[#2F6B4F]/35',
    badgeTextClass: 'text-[#23563E] dark:text-[#7AC49D]',
  },
  finance: {
    id: 'finance',
    emoji: '💰',
    labelTh: 'การเงิน & ช้อปปิ้ง',
    labelEn: 'Finance & Shopping',
    accentHex: '#8E4A7D',
    surfaceClass: 'bg-[#FCF5FA] dark:bg-[#221720]',
    borderClass: 'border-[#E4C2DA]/70 dark:border-[#A86296]/30',
    badgeTextClass: 'text-[#753464] dark:text-[#DFA0CE]',
  },
  work: {
    id: 'work',
    emoji: '💼',
    labelTh: 'งาน & โปรเจกต์',
    labelEn: 'Work & Projects',
    accentHex: '#2E5E84',
    surfaceClass: 'bg-[#F3F8FC] dark:bg-[#141E26]',
    borderClass: 'border-[#BFD6E8]/75 dark:border-[#3D76A3]/30',
    badgeTextClass: 'text-[#224B6B] dark:text-[#86BCE6]',
  },
  general: {
    id: 'general',
    emoji: '📝',
    labelTh: 'บันทึกทั่วไป & เรื่องเล่าวันนี้',
    labelEn: 'Notes & Reflections',
    accentHex: '#5E6B63',
    surfaceClass: 'bg-white dark:bg-[#17211C]',
    borderClass: 'border-black/8 dark:border-white/10',
    badgeTextClass: 'text-[#4B5850] dark:text-[#A4B3AA]',
  },
};

export function getJournalCategoryGroup(entry: {
  type?: string;
  folder?: string;
  topic?: string;
  tags?: string[];
  expenseAmount?: number;
}): JournalCategoryGroupId {
  if (entry.type === 'meal') return 'meal';
  if (entry.type === 'dream') return 'dream';
  if (entry.type === 'idea') return 'idea';

  const meta = `${entry.folder || ''} ${entry.topic || ''} ${(entry.tags || []).join(' ')}`.toLowerCase();
  if (/มื้ออาหาร|อาหาร|meal/.test(meta)) return 'meal';
  if (/ความฝัน|dream/.test(meta)) return 'dream';
  if (/ไอเดีย|คลังไอเดีย|idea/.test(meta)) return 'idea';
  if (/สุขภาพ|ความดัน|health/.test(meta)) return 'health';
  if ((entry.expenseAmount && entry.expenseAmount > 0) || /การเงิน|ช้อปปิ้ง|finance|shopping/.test(meta)) {
    return 'finance';
  }
  if (/งาน|โปรเจกต์|work/.test(meta)) return 'work';
  return 'general';
}

export const FREQUENT_SHOPPING_GUIDES: Record<
  ShoppingCategory,
  { nameTh: string; nameEn: string; defaultQtyTh?: string; defaultQtyEn?: string }[]
> = {
  home: [
    { nameTh: 'กระดาษทิชชู่', nameEn: 'Tissue paper', defaultQtyTh: '1 แพ็ค', defaultQtyEn: '1 pack' },
    { nameTh: 'น้ำยาล้างจาน', nameEn: 'Dish soap', defaultQtyTh: '1 ขวด', defaultQtyEn: '1 bottle' },
    { nameTh: 'น้ำยาซักผ้า', nameEn: 'Laundry detergent', defaultQtyTh: '1 ถุง', defaultQtyEn: '1 bag' },
    { nameTh: 'สบู่ / แชมพู', nameEn: 'Soap / Shampoo', defaultQtyTh: '1 ขวด', defaultQtyEn: '1 bottle' },
    { nameTh: 'ถุงขยะ', nameEn: 'Trash bags', defaultQtyTh: '1 ม้วน', defaultQtyEn: '1 roll' },
    { nameTh: 'ยาสีฟัน', nameEn: 'Toothpaste', defaultQtyTh: '1 หลอด', defaultQtyEn: '1 tube' },
  ],
  food: [
    { nameTh: 'ไข่ไก่', nameEn: 'Eggs', defaultQtyTh: '1 แผง', defaultQtyEn: '1 tray' },
    { nameTh: 'นม / นมโอ๊ต', nameEn: 'Milk / Oat milk', defaultQtyTh: '1 กล่อง', defaultQtyEn: '1 carton' },
    { nameTh: 'น้ำดื่ม', nameEn: 'Drinking water', defaultQtyTh: '1 แพ็ค', defaultQtyEn: '1 pack' },
    { nameTh: 'ผักสด / สลัด', nameEn: 'Fresh greens', defaultQtyTh: '1 ชุด', defaultQtyEn: '1 bunch' },
    { nameTh: 'ผลไม้', nameEn: 'Fruits', defaultQtyTh: '1 ถุง', defaultQtyEn: '1 bag' },
    { nameTh: 'ขนมปัง / กาแฟ', nameEn: 'Bread / Coffee', defaultQtyTh: '1 ชิ้น', defaultQtyEn: '1 item' },
  ],
  cat: [
    { nameTh: 'ทรายแมว', nameEn: 'Cat litter', defaultQtyTh: '1 ถุง', defaultQtyEn: '1 bag' },
    { nameTh: 'อาหารเม็ดน้องแมว', nameEn: 'Dry cat food', defaultQtyTh: '1 ถุง', defaultQtyEn: '1 bag' },
    { nameTh: 'อาหารเปียกน้องแมว', nameEn: 'Wet cat food', defaultQtyTh: '1 โหล', defaultQtyEn: '12 pouches' },
    { nameTh: 'ขนมแมวเลีย', nameEn: 'Cat treats', defaultQtyTh: '1 แพ็ค', defaultQtyEn: '1 pack' },
    { nameTh: 'ทิชชู่เปียกสัตว์เลี้ยง', nameEn: 'Pet wipes', defaultQtyTh: '1 ห่อ', defaultQtyEn: '1 pack' },
  ],
  other: [
    { nameTh: 'วิตามิน / ยาสามัญ', nameEn: 'Vitamins / Medicine', defaultQtyTh: '1 กล่อง', defaultQtyEn: '1 box' },
    { nameTh: 'ถ่านไฟฉาย / สายชาร์จ', nameEn: 'Batteries / Cable', defaultQtyTh: '1 ชิ้น', defaultQtyEn: '1 pc' },
    { nameTh: 'สมุด / ปากกา', nameEn: 'Notebook / Pen', defaultQtyTh: '1 ชิ้น', defaultQtyEn: '1 pc' },
  ],
};

export const TODO_PRIORITY_META: Record<
  'high' | 'medium' | 'low',
  { labelTh: string; labelEn: string; dotColor: string; textClass: string }
> = {
  high: {
    labelTh: 'ด่วน / สำคัญมาก',
    labelEn: 'High',
    dotColor: '#C44D6D',
    textClass: 'text-[#B53D5D] dark:text-[#F09BB2]',
  },
  medium: {
    labelTh: 'ปกติ',
    labelEn: 'Medium',
    dotColor: '#C26D27',
    textClass: 'text-[#A65A1A] dark:text-[#F0B47E]',
  },
  low: {
    labelTh: 'ไม่รีบ',
    labelEn: 'Low',
    dotColor: '#2F6B4F',
    textClass: 'text-[#2F6B4F] dark:text-[#86CEA6]',
  },
};

export const SHOPPING_CATEGORY_META: Record<
  ShoppingCategory,
  { id: ShoppingCategory; emoji: string; labelTh: string; labelEn: string }
> = {
  home: { id: 'home', emoji: '🏠', labelTh: 'ของใช้ในบ้าน', labelEn: 'Household' },
  food: { id: 'food', emoji: '🛒', labelTh: 'อาหาร/ของสด', labelEn: 'Groceries' },
  cat: { id: 'cat', emoji: '🐱', labelTh: 'ของน้องแมว', labelEn: 'Cat Supplies' },
  other: { id: 'other', emoji: '✨', labelTh: 'อื่นๆ', labelEn: 'Other' },
};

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

// Concise Today's Command Center Dashboard Layout (5 customizable cards)
export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetConfig[] = [
  { id: 'heroAssistant', visible: true },
  { id: 'todayFocus', visible: true },
  { id: 'quickHabits', visible: true },
  { id: 'quickCheckin', visible: true },
  { id: 'catteryMini', visible: true },
];

export const DEFAULT_GOALS_SECTIONS: GoalsSectionConfig[] = [
  { id: 'horizonFilter', visible: true },
  { id: 'dimensionFilter', visible: true },
  { id: 'activeGoals', visible: true },
  { id: 'endedArchive', visible: true },
  { id: 'addGoalCta', visible: true },
];

export const GOALS_SECTION_LABELS: Record<
  GoalsSectionId,
  { th: string; en: string; descTh: string; descEn: string }
> = {
  horizonFilter: {
    th: 'แถบกรองระยะเวลา (ชีวิต/ปี/เดือน/สัปดาห์/วัน)',
    en: 'Time Horizon Filter Bar',
    descTh: 'เลือกดูเป้าหมายตามช่วงเวลาที่ตั้งไว้',
    descEn: 'Filter goals by life, year, month, week, or day horizon',
  },
  dimensionFilter: {
    th: 'แถบกรอง 6 มิติชีวิต',
    en: '6 Life Dimensions Filter Bar',
    descTh: 'แยกดูเป้าหมายตามหมวดงาน การเงิน สุขภาพ ฯลฯ',
    descEn: 'Filter goals by work, finance, health, growth, etc.',
  },
  activeGoals: {
    th: 'การ์ดเป้าหมายที่กำลังดำเนินการ',
    en: 'Active Goals & Check-in Cards',
    descTh: 'แสดงรายการเป้าหมายพร้อมช่องกรอกยอดความคืบหน้า',
    descEn: 'Active goal cards with progress bars and check-in forms',
  },
  endedArchive: {
    th: 'คลังเป้าหมายที่สิ้นสุดการติดตาม',
    en: 'Ended Goals Archive',
    descTh: 'แสดงเป้าหมายที่จบแล้วหรือเข้า Hall of Fame',
    descEn: 'Previously completed or concluded goals ready for renewal',
  },
  addGoalCta: {
    th: 'กล่องปุ่มตั้งเป้าหมายใหม่ด้านล่าง',
    en: 'Bottom Create Goal Card',
    descTh: 'การ์ดทางลัดสร้างเป้าหมายใหม่ท้ายหน้าเป้าหมาย',
    descEn: 'Quick prompt card at the bottom to create a new goal',
  },
};

export const DEFAULT_PLANNER_SECTIONS: PlannerSectionConfig[] = [
  { id: 'pendingTasks', visible: true },
  { id: 'remindersEvents', visible: true },
  { id: 'dailyNotes', visible: true },
  { id: 'composer', visible: true },
  { id: 'todayFinance', visible: true },
  { id: 'dailyTrackerMood', visible: true },
];

export const PLANNER_SECTION_LABELS: Record<
  PlannerSectionId,
  { th: string; en: string; descTh: string; descEn: string }
> = {
  pendingTasks: {
    th: 'งานที่ค้างวันนี้ (Tasks & To-Do)',
    en: 'Pending Tasks & To-Do',
    descTh: 'รายการงานและ To-Do ที่ยังไม่เสร็จของวันนั้น',
    descEn: 'Open daily tasks and active To-Do items',
  },
  remindersEvents: {
    th: 'แจ้งเตือน & ตารางนัดหมาย',
    en: 'Reminders & Scheduled Events',
    descTh: 'นัดหมายจากปฏิทินและโน้ตที่ตั้งแจ้งเตือนเวลาไว้',
    descEn: 'Calendar events and time-scheduled reminders',
  },
  dailyNotes: {
    th: 'บันทึก มื้ออาหาร ความฝัน & ไอเดีย',
    en: 'Grouped Daily Notes & Meals',
    descTh: 'บันทึกประจำวันแบ่งหมวดสีตามประเภทอัตโนมัติ',
    descEn: 'Color-grouped meals, dreams, ideas, and journal notes',
  },
  composer: {
    th: 'กล่องจดบันทึกด่วนรายวัน',
    en: 'Daily Quick Entry Composer',
    descTh: 'ฟอร์มเพิ่มงาน มื้ออาหาร รูปภาพ และค่าใช้จ่ายด่วน',
    descEn: 'Form to add tasks, meals, photos, and quick expenses',
  },
  todayFinance: {
    th: 'สรุปรายรับ-รายจ่ายวันนี้',
    en: "Today's Spending & Quick Log",
    descTh: 'รายการเงินเข้า-ออกของวันและฟอร์มจดด่วน',
    descEn: 'Daily income/expense list with inline quick logger',
  },
  dailyTrackerMood: {
    th: 'Daily Tracker เป้าหมาย & อารมณ์ประจำวัน',
    en: 'Daily Goal Trackers & Mood',
    descTh: 'บันทึกยอดเป้าหมายรายวัน ระดับอารมณ์ และกิจกรรม',
    descEn: 'Inline goal check-ins, mood selector, and daily activities',
  },
};

export const DEFAULT_CATTERY_SECTIONS: CatterySectionConfig[] = [
  { id: 'roomScene', visible: true },
  { id: 'secretBuffs', visible: true },
  { id: 'catDetailCard', visible: true },
];

export const CATTERY_SECTION_LABELS: Record<
  CatterySectionId,
  { th: string; en: string; descTh: string; descEn: string }
> = {
  roomScene: {
    th: 'ฉากห้องนั่งเล่น / สวนพฤกษศาสตร์น้องแมว',
    en: 'Cat Living Room & Botanical Garden Scene',
    descTh: 'พื้นที่อินเทอร์แอกทีฟสำหรับดู ลูบหัว และจัดวางน้องแมว',
    descEn: 'Interactive room and garden canvas for petting and arranging cats',
  },
  secretBuffs: {
    th: 'แถบสกิลติดตัวแมวซีเคร็ต (Active Buffs)',
    en: 'Secret Cat Active Buffs Bar',
    descTh: 'สรุปโบนัสพิเศษจากแมวซีเคร็ตที่คุณปลดล็อคแล้ว',
    descEn: 'Shows passive buffs granted by unlocked Secret Cats',
  },
  catDetailCard: {
    th: 'การ์ดดูแลน้องแมว & ป้อนอาหาร',
    en: 'Cat Care & Feeding Card',
    descTh: 'ข้อมูลสถานะ อารมณ์ สกิล และการป้อนอาหารน้องแมวที่เลือก',
    descEn: 'Selected cat profile, status bars, passive skills, and feeding controls',
  },
};

export const DIMENSION_FOLDER_MAP: Record<LifeDimension, string> = {
  work: 'งานและโปรเจกต์',
  finance: 'การเงิน',
  relationships: 'ความสัมพันธ์',
  growth: 'การเรียนรู้',
  physical: 'สุขภาพ',
  mental: 'ใจและอารมณ์',
};

export interface SecretCatMeta {
  id: SecretCatId;
  nameTh: string;
  nameEn: string;
  breedTh: string;
  breedEn: string;
  titleTh: string;
  titleEn: string;
  hintTh: string;
  hintEn: string;
  buffTh: string;
  buffEn: string;
  buffShortTh: string;
  buffShortEn: string;
  accentHex: string;
  baseCoat: CatCoat;
  dimension: LifeDimension;
}

export const SECRET_CATS: SecretCatMeta[] = [
  {
    id: 'secret_harmony',
    nameTh: 'น้องสายรุ้ง',
    nameEn: 'Prism',
    breedTh: 'แมวสีรุ้ง (The Harmony Cat)',
    breedEn: 'The Harmony Cat',
    titleTh: 'ผู้พิทักษ์สมดุลทั้ง 6 มิติชีวิต',
    titleEn: 'Guardian of 6-Dimension Balance',
    hintTh: 'จะปรากฏตัวเมื่อคุณพิชิตเป้าหมายเข้า Hall of Fame ได้ครบทั้ง 6 มิติชีวิต',
    hintEn: 'Appears when you graduate at least 1 goal into Hall of Fame across all 6 life dimensions',
    buffTh: 'สกิล: ช่วยเพิ่ม XP ให้เพื่อนแมวในห้อง +5%',
    buffEn: 'Skill: +5% bonus XP for all companion cats in the house',
    buffShortTh: '+5% XP แมวทุกตัว',
    buffShortEn: '+5% Cat XP',
    accentHex: '#9B6EE8',
    baseCoat: 'white_cream',
    dimension: 'mental',
  },
  {
    id: 'secret_phoenix',
    nameTh: 'น้องฟีนิกซ์',
    nameEn: 'Ember',
    breedTh: 'แมวฟีนิกซ์ (The Comeback Cat)',
    breedEn: 'The Comeback Cat',
    titleTh: 'เจ้าเหมียวแห่งการลุกขึ้นสู้อีกครั้ง',
    titleEn: 'Spirit of Resilient Comebacks',
    hintTh: 'จะบินมาหาผู้ที่ไม่ยอมแพ้ และกลับมาดูแลเป้าหมายที่เคยหยุดชะงักจนสมบูรณ์อีกครั้ง',
    hintEn: 'Flies to those who never give up and complete a paused, renewed, or runaway cat goal',
    buffTh: 'สกิล: ลดความหิวของน้องแมวในบ้าน 25% และเพิ่มโบนัสพลังใจ +10%',
    buffEn: 'Skill: 25% slower hunger decay & +10% comeback check-in bonus',
    buffShortTh: 'หิวช้าลง 25%',
    buffShortEn: '-25% Hunger',
    accentHex: '#E06434',
    baseCoat: 'ginger',
    dimension: 'physical',
  },
  {
    id: 'secret_mystic',
    nameTh: 'น้องลูน่า',
    nameEn: 'Luna Mystic',
    breedTh: 'แมวแม่มด (The Mystic Cat)',
    breedEn: 'The Mystic Cat',
    titleTh: 'คู่หูพยากรณ์และบันทึกใจก่อนนอน',
    titleEn: 'Companion of Tarot & Night Reflection',
    hintTh: 'หลงใหลในคำทำนายของพี่สาวประจำวัน และการสำรวจใจตัวเองก่อนนอนครบ 14 วัน',
    hintEn: 'Drawn to Daily Sister tarot readings and 14 days of bedtime mood reflections',
    buffTh: 'สกิล: เพิ่มโบนัสแต้มขนมส่วนกลาง +10% เมื่อบันทึกอารมณ์หรือเปิดไพ่ประจำวัน',
    buffEn: 'Skill: +10% Shared Treat Points from mood reflections & tarot readings',
    buffShortTh: '+10% แต้มขนมใจ',
    buffShortEn: '+10% Treats',
    accentHex: '#6D4C96',
    baseCoat: 'grey_blue',
    dimension: 'growth',
  },
  {
    id: 'secret_maneki',
    nameTh: 'น้องกวักทอง',
    nameEn: 'Maneki Gold',
    breedTh: 'แมวกวักนำโชค (The Maneki-Neko)',
    breedEn: 'The Maneki-Neko',
    titleTh: 'เหมียวเรียกทรัพย์ผู้รักวินัยการออม',
    titleEn: 'Lucky Fortune Keeper of Mindful Spending',
    hintTh: 'ชื่นชอบคนมีวินัยทางการเงินที่พิชิตวันงดช้อปปิ้ง (No Spending Day) ครบ 10 วัน',
    hintEn: 'Loves mindful savers who complete 10 No Spending Days',
    buffTh: 'สกิล: เพิ่มโบนัสแต้มออมเงินและอาหารแมวการเงิน +10%',
    buffEn: 'Skill: +10% bonus finance goal food & savings points',
    buffShortTh: '+10% โบนัสการเงิน',
    buffShortEn: '+10% Finance',
    accentHex: '#D49A2A',
    baseCoat: 'calico',
    dimension: 'finance',
  },
  {
    id: 'secret_shadow',
    nameTh: 'น้องชาโดว์',
    nameEn: 'Shadow',
    breedTh: 'แมวดำนำโชค (The Shadow Cat)',
    breedEn: 'The Shadow Cat',
    titleTh: 'เหมียวลึกลับที่ตกหลุมรักมืออุ่นๆ',
    titleEn: 'Velvet Midnight Cat Who Adores Gentle Pets',
    hintTh: 'จะแอบย่องออกมาเล่นด้วย เมื่อคุณกดลูบหัวน้องแมวในห้องนั่งเล่นครบ 100 ครั้ง',
    hintEn: 'Sneaks out to play after you pet cats in the living room 100 times',
    buffTh: 'สกิล: เพิ่มโบนัสความสุขและความสนิท +15% ทุกครั้งที่ลูบหัวน้องแมว',
    buffEn: 'Skill: +15% happiness & bonding boost whenever you pet any cat',
    buffShortTh: '+15% ลูบหัวแฮปปี้',
    buffShortEn: '+15% Petting',
    accentHex: '#3A3E4A',
    baseCoat: 'tuxedo',
    dimension: 'relationships',
  },
];

export const SECRET_CAT_MAP: Record<SecretCatId, SecretCatMeta> = SECRET_CATS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<SecretCatId, SecretCatMeta>
);

export function getBondingInfo(bondingXp = 0): {
  level: number;
  pct: number;
  currentInLevel: number;
  neededForNext: number;
  titleTh: string;
  titleEn: string;
} {
  const safeXp = Math.max(0, bondingXp);
  const perLevel = 60;
  const level = Math.min(10, Math.floor(safeXp / perLevel) + 1);
  const currentInLevel = level >= 10 ? perLevel : safeXp % perLevel;
  const pct = level >= 10 ? 100 : Math.min(100, Math.round((currentInLevel / perLevel) * 100));
  const titlesTh = [
    'เพิ่งทำความรู้จัก',
    'แอบมองใกล้ๆ',
    'เริ่มมาคลอเคลีย',
    'เพื่อนคู่ใจ',
    'อ้อนเก่งสุดๆ',
    'ซี้ปึ้กประจำบ้าน',
    'ผู้พิทักษ์ข้างกาย',
    'สายใยวิเศษ',
    'คู่หูระดับตำนาน',
    'หัวใจเดียวกัน (MAX)',
  ];
  const titlesEn = [
    'Curious Newcomer',
    'Shy Admirer',
    'Gentle Cuddler',
    'Trusted Buddy',
    'Affectionate Pal',
    'Home Bestie',
    'Loyal Guardian',
    'Mystic Bond',
    'Legendary Partner',
    'Soulmates (MAX)',
  ];
  return {
    level,
    pct,
    currentInLevel,
    neededForNext: perLevel,
    titleTh: titlesTh[level - 1] || titlesTh[0],
    titleEn: titlesEn[level - 1] || titlesEn[0],
  };
}

export interface CatCoatMeta {
  id: CatCoat;
  nameTh: string;
  nameEn: string;
  breedTh: string;
  breedEn: string;
  defaultNameTh: string;
  defaultNameEn: string;
  taglineTh: string;
  taglineEn: string;
  baseHex: string;
  patchHex: string;
  patch2Hex: string;
  collarHex: string;
}

export const CAT_COATS: Record<CatCoat, CatCoatMeta> = {
  calico: {
    id: 'calico',
    nameTh: 'แมวสามสี',
    nameEn: 'Calico Cat',
    breedTh: 'สามสีนำโชค (Calico)',
    breedEn: 'Lucky Calico',
    defaultNameTh: 'น้องสามสี',
    defaultNameEn: 'Mochi Calico',
    taglineTh: 'แมวสามสีเรียกทรัพย์ ประจำเป้าหมายการเงิน',
    taglineEn: 'Lucky charm companion for Finance goals',
    baseHex: '#FFFDF8',
    patchHex: '#EC8F47',
    patch2Hex: '#373230',
    collarHex: '#7B4FA3',
  },
  ginger: {
    id: 'ginger',
    nameTh: 'แมวส้มลายเสือ',
    nameEn: 'Ginger Tabby',
    breedTh: 'ส้มแท็บบี้ (Ginger Tabby)',
    breedEn: 'Ginger Tabby',
    defaultNameTh: 'น้องส้มจี๊ด',
    defaultNameEn: 'Marmalade',
    taglineTh: 'จอมพลังร่าเริง ประจำเป้าหมายสุขภาพกาย',
    taglineEn: 'Energetic buddy for Physical Health goals',
    baseHex: '#F4A656',
    patchHex: '#CF732A',
    patch2Hex: '#FFF6E8',
    collarHex: '#2F6B4F',
  },
  tuxedo: {
    id: 'tuxedo',
    nameTh: 'แมวทักซิโด้',
    nameEn: 'Tuxedo Cat',
    breedTh: 'ดำ-ขาวสุขุม (Tuxedo)',
    breedEn: 'Classic Tuxedo',
    defaultNameTh: 'คุณทักซิโด้',
    defaultNameEn: 'Mr. Tuxedo',
    taglineTh: 'มาดเนี้ยบตั้งใจทำงาน ประจำเป้าหมายการงาน',
    taglineEn: 'Focused partner for Work & Career goals',
    baseHex: '#2F3338',
    patchHex: '#FFFFFF',
    patch2Hex: '#1C1F23',
    collarHex: '#C26D27',
  },
  siamese: {
    id: 'siamese',
    nameTh: 'แมววิเชียรมาศ',
    nameEn: 'Siamese Cat',
    breedTh: 'วิเชียรมาศไทย (Siamese)',
    breedEn: 'Royal Siamese',
    defaultNameTh: 'น้องมาศ',
    defaultNameEn: 'Milo Siamese',
    taglineTh: 'ขี้อ้อนตาสีฟ้า ประจำเป้าหมายความสัมพันธ์',
    taglineEn: 'Affectionate companion for Relationship goals',
    baseHex: '#F3E7D3',
    patchHex: '#5C4638',
    patch2Hex: '#75AEE3',
    collarHex: '#C44D6D',
  },
  grey_blue: {
    id: 'grey_blue',
    nameTh: 'แมวเทาฟ้า',
    nameEn: 'Blue Shorthair',
    breedTh: 'บริติชเทาฟ้า (Blue Shorthair)',
    breedEn: 'British Blue Shorthair',
    defaultNameTh: 'น้องหมอก',
    defaultNameEn: 'Misty Blue',
    taglineTh: 'ช่างสังเกตและใฝ่รู้ ประจำการพัฒนาตัวเอง',
    taglineEn: 'Curious scholar for Self-Growth goals',
    baseHex: '#8E9EAD',
    patchHex: '#6F7F8E',
    patch2Hex: '#DCE3EA',
    collarHex: '#35699E',
  },
  white_cream: {
    id: 'white_cream',
    nameTh: 'แมวขาวมณี',
    nameEn: 'Khao Manee',
    breedTh: 'ขาวมณีนุ่มฟู (Khao Manee)',
    breedEn: 'Fluffy Khao Manee',
    defaultNameTh: 'น้องปุย',
    defaultNameEn: 'Cloudy',
    taglineTh: 'อ่อนโยนสงบใจ ประจำเป้าหมายสุขภาพใจ',
    taglineEn: 'Peaceful companion for Mental Wellness goals',
    baseHex: '#FAF7F0',
    patchHex: '#F3DFC8',
    patch2Hex: '#F2A3B2',
    collarHex: '#2F6B4F',
  },
};

export interface CatStageInfo {
  stage: CatStage;
  labelTh: string;
  labelEn: string;
  minXp: number;
  nextXp: number | null;
  descriptionTh: string;
  descriptionEn: string;
}

export const CAT_STAGES: CatStageInfo[] = [
  {
    stage: 1,
    labelTh: 'ลูกแมวตัวจิ๋ว',
    labelEn: 'Tiny Kitten',
    minXp: 0,
    nextXp: 100,
    descriptionTh: 'เพิ่งรับมาดูแล ต้องการอาหารและความสม่ำเสมอทุกวัน',
    descriptionEn: 'Newly adopted kitten thriving on daily consistency',
  },
  {
    stage: 2,
    labelTh: 'แมววัยซน',
    labelEn: 'Playful Junior',
    minXp: 100,
    nextXp: 250,
    descriptionTh: 'เริ่มโตและขี้เล่น แข็งแรงขึ้นจากการทำเป้าหมายทุกวัน',
    descriptionEn: 'Growing energetic from your daily goal streaks',
  },
  {
    stage: 3,
    labelTh: 'แมวโตแข็งแรง',
    labelEn: 'Healthy Adult',
    minXp: 250,
    nextXp: 500,
    descriptionTh: 'ขนเงางาม ใส่ปลอกคอกระดิ่ง พร้อมลุยทุกเป้าหมาย',
    descriptionEn: 'Shiny coat with a lucky bell collar, ready for any goal',
  },
  {
    stage: 4,
    labelTh: 'เจ้าเหมียวแชมป์',
    labelEn: 'Champion Cat',
    minXp: 500,
    nextXp: null,
    descriptionTh: 'เติบโตเต็มที่ สุขภาพแข็งแรงและอารมณ์ดีสุดๆ',
    descriptionEn: 'Fully grown, glowing with joy and proud milestones',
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
  if (!cat.unlocked || cat.isRunaway) return false;
  return (
    (cat.overfedScore ?? 0) >= 1 ||
    (cat.foodUnits ?? 0) >= 220 ||
    (cat.fullness >= 98 && cat.mealsEaten >= 4)
  );
}

/**
 * Continuous plumpness factor (-0.5 thin .. 0 balanced .. 1.5 very round/chubby)
 * that grows smoothly with fullness & portion-weighted meals eaten.
 */
export function getCatPlumpness(cat: CompanionCat, isThin = false): number {
  if (!cat.unlocked || cat.isRunaway) return 0;
  if (isThin) return -0.5;
  const fullnessComponent = Math.max(0, (cat.fullness - 40) / 60) * 0.55;
  const overfedComponent = Math.min(0.95, (cat.overfedScore ?? 0) * 0.24);
  return Math.round(Math.min(1.5, fullnessComponent + overfedComponent) * 100) / 100;
}

export function getCatBodyLabel(
  plumpness: number,
  isThin: boolean,
  isEn: boolean
): string {
  if (isThin) return isEn ? 'Thin & Hungry' : 'ผอมหิว';
  if (plumpness >= 1.15) return isEn ? 'Super Plump' : 'กลมตุ้ยสุดๆ';
  if (plumpness >= 0.72) return isEn ? 'Chubby' : 'อ้วนตุ้ยนุ้ย';
  if (plumpness >= 0.38) return isEn ? 'Well-Fed' : 'อิ่มแน่นกำลังดี';
  return isEn ? 'Healthy Fit' : 'สมส่วนแข็งแรง';
}

/** Unlock spacious Botanical Cat Garden / Expanded Conservatory when user has MORE than 10 cats (11+) */
export const CAT_GARDEN_UNLOCK_THRESHOLD = 10;

export function getDaysBetweenDateKeys(earlierKey: string, laterKey: string): number {
  const a = new Date(`${earlierKey}T00:00:00`).getTime();
  const b = new Date(`${laterKey}T00:00:00`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.max(0, Math.floor((b - a) / (1000 * 60 * 60 * 24)));
}

export interface CatCareStatus {
  daysSinceCare: number;
  daysUntilRunaway: number;
  isThin: boolean;
  isWarningBeforeRunaway: boolean;
  isRunaway: boolean;
}

export function getCatCareStatus(cat: CompanionCat, todayKey = formatLocalDateKey()): CatCareStatus {
  if (!cat.unlocked || cat.isSecret || cat.inHallOfFame || cat.archivedRetired) {
    return {
      daysSinceCare: 0,
      daysUntilRunaway: 7,
      isThin: false,
      isWarningBeforeRunaway: false,
      isRunaway: false,
    };
  }

  const careDates = [cat.lastFedAt, cat.lastProgressAt, cat.returnedAt, cat.unlockedAt, cat.createdAt].filter(
    (d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d))
  );
  const latestCare = careDates.sort().at(-1) || todayKey;
  const daysSinceCare = getDaysBetweenDateKeys(latestCare, todayKey);
  const isRunaway = Boolean(cat.isRunaway);
  const isThin = !isRunaway && (cat.fullness <= 28 || daysSinceCare >= 4);
  const isWarningBeforeRunaway =
    !isRunaway && (daysSinceCare >= 4 || cat.fullness <= 25);
  const daysUntilRunaway = isRunaway ? 0 : Math.max(1, 7 - daysSinceCare);

  return {
    daysSinceCare,
    daysUntilRunaway,
    isThin,
    isWarningBeforeRunaway,
    isRunaway,
  };
}

export const HALL_OF_FAME_MIN_PCT = 70;
export const HALL_OF_FAME_MIN_FULLNESS = 45;

export interface HallOfFameEligibility {
  eligible: boolean;
  progressPct: number;
  meetsProgress: boolean;
  isHungryOrRunaway: boolean;
  fullness: number;
  reasonsTh: string[];
  reasonsEn: string[];
}

export function getHallOfFameEligibility(
  goal: Goal,
  cat?: CompanionCat,
  todayKey = formatLocalDateKey()
): HallOfFameEligibility {
  const progressPct =
    goal.totalTarget > 0
      ? Math.min(100, Math.round((goal.currentProgress / goal.totalTarget) * 100))
      : 0;
  const meetsProgress = progressPct >= HALL_OF_FAME_MIN_PCT;
  const care = cat ? getCatCareStatus(cat, todayKey) : null;
  const fullness = cat ? cat.fullness : 0;
  const isHungryOrRunaway =
    !cat ||
    !cat.unlocked ||
    Boolean(care?.isRunaway) ||
    Boolean(care?.isThin) ||
    fullness < HALL_OF_FAME_MIN_FULLNESS;

  const reasonsTh: string[] = [];
  const reasonsEn: string[] = [];

  if (!meetsProgress) {
    reasonsTh.push(
      `ความคืบหน้าทำได้ ${progressPct}% (ต้องได้อย่างน้อย ${HALL_OF_FAME_MIN_PCT}% ขึ้นไป)`
    );
    reasonsEn.push(
      `Progress is ${progressPct}% (requires at least ${HALL_OF_FAME_MIN_PCT}%)`
    );
  }
  if (!cat || !cat.unlocked) {
    reasonsTh.push('น้องแมวยังไม่ได้ถูกปลดล็อคจากการเริ่มลงมือทำ');
    reasonsEn.push('Companion cat has not been unlocked yet');
  } else if (care?.isRunaway) {
    reasonsTh.push(`น้อง ${cat.name} หนีเที่ยวเพราะหิวมานาน (ต้องเพิ่ม Progress เรียกน้องกลับและป้อนอาหารก่อน)`);
    reasonsEn.push(`${cat.name} ran away from hunger (log progress to call them home and feed first)`);
  } else if (care?.isThin || fullness < HALL_OF_FAME_MIN_FULLNESS) {
    reasonsTh.push(
      `น้อง ${cat.name} ยังหิวอยู่ (ความอิ่ม ${fullness}% — ต้องป้อนอาหารให้อิ่มอย่างน้อย ${HALL_OF_FAME_MIN_FULLNESS}%)`
    );
    reasonsEn.push(
      `${cat.name} is still hungry (${fullness}% fullness — feed to at least ${HALL_OF_FAME_MIN_FULLNESS}%)`
    );
  }

  return {
    eligible: meetsProgress && !isHungryOrRunaway,
    progressPct,
    meetsProgress,
    isHungryOrRunaway,
    fullness,
    reasonsTh,
    reasonsEn,
  };
}

export function isGoalReadyForCompletionDecision(
  goal: Goal,
  todayKey = formatLocalDateKey()
): boolean {
  if (goal.trackingEnded) return false;
  const reachedTarget = goal.totalTarget > 0 && goal.currentProgress >= goal.totalTarget;
  const reachedDate = Boolean(goal.targetDate && todayKey >= goal.targetDate);
  return reachedTarget || reachedDate;
}

export interface NegativeHabitPreset {
  id: string;
  emoji: string;
  dimension: LifeDimension;
  titleTh: string;
  titleEn: string;
  defaultTriggersTh: string[];
  defaultTriggersEn: string[];
  defaultReplacementsTh: string[];
  defaultReplacementsEn: string[];
  unitTh: string;
  unitEn: string;
  totalDays: number;
  miniHabitTh: string;
  miniHabitEn: string;
  reminderTime: string;
}

export const NEGATIVE_HABIT_PRESETS: NegativeHabitPreset[] = [
  {
    id: 'neg-no-sweets',
    emoji: '🍰',
    dimension: 'physical',
    titleTh: 'งดของหวาน / เครื่องดื่มน้ำตาลสูง',
    titleEn: 'Cut back on sweets & sugary drinks',
    defaultTriggersTh: [
      'บ่ายๆ ง่วงหรือเครียดจากงานเลยอยากกินหวาน',
      'เห็นเพื่อนสั่งชานมหรือเดินผ่านร้านขนม',
      'กินข้าวเสร็จแล้วติดต้องตบท้ายของหวาน',
    ],
    defaultTriggersEn: [
      'Afternoon slump or work stress',
      'Seeing coworkers order sweet drinks or passing dessert shops',
      'Habit of wanting dessert right after meals',
    ],
    defaultReplacementsTh: [
      'ดื่มน้ำเย็น ชาไม่หวาน หรืออเมริกาโน่ไม่ใส่น้ำตาลแทน',
      'หยิบผลไม้สดหรือถั่วอบแทนขนมหวาน',
      'แปรงฟันหรือเคี้ยวหมากฝรั่งไร้น้ำตาลหลังมื้ออาหาร',
    ],
    defaultReplacementsEn: [
      'Drink cold water, unsweetened tea, or black coffee instead',
      'Reach for fresh fruit or roasted nuts instead of candy',
      'Brush teeth or chew sugar-free gum after meals',
    ],
    unitTh: 'วัน',
    unitEn: 'days',
    totalDays: 21,
    miniHabitTh: 'งดของหวานอย่างน้อย 1 มื้อ/วัน',
    miniHabitEn: 'Skip sweets for at least 1 meal/day',
    reminderTime: '14:30',
  },
  {
    id: 'neg-no-phone-bed',
    emoji: '📱',
    dimension: 'mental',
    titleTh: 'งดเล่นมือถือก่อนนอน 1 ชั่วโมง',
    titleEn: 'No phone 1 hour before bedtime',
    defaultTriggersTh: [
      'เลื่อนฟีดหรือดูคลิปสั้นเพลินก่อนหลับ',
      'รู้สึกว่าต้องเช็กแชต/งานให้ครบก่อนปิดตา',
      'วางมือถือไว้ข้างหมอนเลยเผลอหยิบอัตโนมัติ',
    ],
    defaultTriggersEn: [
      'Scrolling feeds or short videos in bed',
      'Feeling the urge to check work/messages one last time',
      'Keeping the phone right next to the pillow',
    ],
    defaultReplacementsTh: [
      'วางมือถือชาร์จไว้นอกเตียงแล้วอ่านหนังสือ 5 หน้า',
      'เปิดโหมดห้ามรบกวนและยืดเหยียดเบาๆ 3 นาที',
      'จดเรื่องที่ค้างในหัวลงสมุดก่อนเข้านอน',
    ],
    defaultReplacementsEn: [
      'Charge the phone away from bed and read 5 pages',
      'Turn on Do Not Disturb and stretch gently for 3 min',
      'Write a quick brain-dump note before lights out',
    ],
    unitTh: 'คืน',
    unitEn: 'nights',
    totalDays: 21,
    miniHabitTh: 'วางมือถือห่างเตียง 30 นาทีก่อนนอน',
    miniHabitEn: 'Put phone away 30 min before sleep',
    reminderTime: '21:30',
  },
  {
    id: 'neg-no-late-snack',
    emoji: '🌙',
    dimension: 'physical',
    titleTh: 'งดกินจุกจิกหลัง 2 ทุ่ม',
    titleEn: 'No late-night snacking after 8 PM',
    defaultTriggersTh: [
      'ดูซีรีส์ตอนดึกแล้วปากว่าง',
      'นอนดึกเลยเริ่มหิวรอบสอง',
      'กินมื้อเย็นน้อยเกินไปหรือไม่ตรงเวลา',
    ],
    defaultTriggersEn: [
      'Snacking mindlessly while watching shows',
      'Staying up late and getting second-wind hunger',
      'Eating dinner too lightly or skipping balanced meals',
    ],
    defaultReplacementsTh: [
      'จิบน้ำอุ่นหรือชาคาโมมายล์แทนของกินเล่น',
      'แปรงฟันให้เรียบร้อยตั้งแต่ 2 ทุ่ม',
      'เตรียมมื้อเย็นให้อิ่มพอดีตั้งแต่ก่อน 19:30 น.',
    ],
    defaultReplacementsEn: [
      'Sip warm water or chamomile tea instead',
      'Brush teeth right at 8 PM to signal kitchen closed',
      'Eat a satisfying dinner before 7:30 PM',
    ],
    unitTh: 'คืน',
    unitEn: 'nights',
    totalDays: 21,
    miniHabitTh: 'ปิดครัวและจิบน้ำอุ่นหลัง 2 ทุ่ม',
    miniHabitEn: 'Close the kitchen and sip warm water after 8 PM',
    reminderTime: '20:00',
  },
  {
    id: 'neg-no-impulse-buy',
    emoji: '🛍️',
    dimension: 'finance',
    titleTh: 'งดช้อปปิ้งออนไลน์ตามอารมณ์',
    titleEn: 'Avoid impulse online shopping',
    defaultTriggersTh: [
      'เครียดหรือเหนื่อยเลยเปิดแอพช้อปปิ้งคลายเครียด',
      'เห็นโปรแฟลชเซลหรือไลฟ์สดแล้วกลัวพลาด',
      'ไถมือถือตอนดึกแล้วกดใส่ตะกร้าเพลิน',
    ],
    defaultTriggersEn: [
      'Retail therapy when stressed or tired',
      'Flash sales and FOMO notifications',
      'Late-night browsing and instant checkout',
    ],
    defaultReplacementsTh: [
      'พักของไว้ในตะกร้า 48 ชั่วโมงก่อนตัดสินใจซื้อ',
      'โอนเงินจำนวนเท่าที่เกือบซื้อเข้าบัญชีออมแทน',
      'ปิดแจ้งเตือนโปรโมชั่นแอพช้อปปิ้ง',
    ],
    defaultReplacementsEn: [
      'Wait 48 hours in the cart before buying anything',
      'Transfer the money you almost spent into savings',
      'Mute promotional shopping notifications',
    ],
    unitTh: 'วัน',
    unitEn: 'days',
    totalDays: 30,
    miniHabitTh: 'ไม่กดซื้อของนอกรายการช้อปปิ้งวันนี้',
    miniHabitEn: 'Zero unplanned purchases today',
    reminderTime: '20:30',
  },
  {
    id: 'neg-no-sleep-late',
    emoji: '🛌',
    dimension: 'physical',
    titleTh: 'งดนอนดึกเกินเที่ยงคืน',
    titleEn: 'Stop staying up past midnight',
    defaultTriggersTh: [
      'อยากมีเวลาส่วนตัวตอนดึก (Revenge Bedtime)',
      'ติดซีรีส์หรือเกมจนลืมดูเวลา',
      'ดื่มกาแฟหรือชาตอนบ่ายแก่ๆ',
    ],
    defaultTriggersEn: [
      'Revenge bedtime procrastination for me-time',
      'Binge-watching or gaming past bedtime',
      'Late afternoon caffeine keeping me awake',
    ],
    defaultReplacementsTh: [
      'ตั้งปลุกเตือนเตรียมตัวเข้านอนตอน 23:00 น.',
      'อาบน้ำอุ่นและหรี่ไฟในห้องก่อน 23:30 น.',
      'จัดเวลาพักผ่อนให้ตัวเองตั้งแต่ช่วงค่ำ 20:00 น.',
    ],
    defaultReplacementsEn: [
      'Set a wind-down alarm for 11:00 PM',
      'Take a warm shower and dim lights by 11:30 PM',
      'Schedule guilt-free relax time earlier at 8:00 PM',
    ],
    unitTh: 'คืน',
    unitEn: 'nights',
    totalDays: 21,
    miniHabitTh: 'ปิดไฟขึ้นเตียงก่อน 23:45 น.',
    miniHabitEn: 'Lights off and in bed before 11:45 PM',
    reminderTime: '22:45',
  },
  {
    id: 'neg-no-negative-self-talk',
    emoji: '🌿',
    dimension: 'mental',
    titleTh: 'ลดการกดดันหรือตำหนิตัวเองเกินไป',
    titleEn: 'Reduce harsh self-criticism & overthinking',
    defaultTriggersTh: [
      'เปรียบเทียบตัวเองกับคนอื่นในโซเชียล',
      'ทำพลาดเรื่องเล็กน้อยแล้ววนคิดซ้ำทั้งวัน',
      'เหนื่อยล้าแต่ยังไม่ยอมอนุญาตให้ตัวเองพัก',
    ],
    defaultTriggersEn: [
      'Comparing myself to others on social media',
      'Replaying small mistakes over and over',
      'Feeling exhausted yet refusing to rest',
    ],
    defaultReplacementsTh: [
      'พูดกับตัวเองแบบที่พูดปลอบเพื่อนสนิท 1 ประโยค',
      'จดสิ่งที่วันนี้ทำได้ดีอย่างน้อย 1 อย่าง',
      'วางหน้าจอแล้วหายใจเข้าออกลึกๆ 5 ครั้ง',
    ],
    defaultReplacementsEn: [
      'Speak to myself as kindly as I would to a close friend',
      'Write down at least 1 thing I handled well today',
      'Step away from screens for 5 slow deep breaths',
    ],
    unitTh: 'วัน',
    unitEn: 'days',
    totalDays: 21,
    miniHabitTh: 'หยุดคิดวนแล้วชมตัวเองเบาๆ 1 เรื่องวันนี้',
    miniHabitEn: 'Pause spiraling and name 1 kind win today',
    reminderTime: '21:00',
  },
];

export interface AuspiciousColorSwatch {
  name: string;
  nameEn?: string;
  hex: string;
}

export interface AuspiciousDayColors {
  dayNameTh: string;
  dayNameEn: string;
  health: AuspiciousColorSwatch[]; // สุขภาพ
  authority: AuspiciousColorSwatch[]; // อำนาจ บารมี
  fortune: AuspiciousColorSwatch[]; // โชคลาภ เสน่ห์
  wealth: AuspiciousColorSwatch[]; // การเงิน
  patron: AuspiciousColorSwatch[]; // ผู้ใหญ่อุปถัมภ์
  avoid: AuspiciousColorSwatch[]; // เลี่ยง (กาลกิณี)
}

const MAHA_YELLOW_CREAM_WHITE: AuspiciousColorSwatch[] = [
  { name: 'สีเหลือง', nameEn: 'Yellow', hex: '#F2CB3C' },
  { name: 'ครีม', nameEn: 'Cream', hex: '#F4EBD0' },
  { name: 'ขาว', nameEn: 'White', hex: '#F8F9FA' },
];
const MAHA_YELLOW_WHITE_CREAM: AuspiciousColorSwatch[] = [
  { name: 'สีเหลือง', nameEn: 'Yellow', hex: '#F2CB3C' },
  { name: 'ขาว', nameEn: 'White', hex: '#F8F9FA' },
  { name: 'ครีม', nameEn: 'Cream', hex: '#F4EBD0' },
];
const MAHA_PINK_OLDROSE: AuspiciousColorSwatch[] = [
  { name: 'สีชมพู', nameEn: 'Pink', hex: '#F29CB8' },
  { name: 'สีโอลด์โรส', nameEn: 'Old Rose', hex: '#C9828D' },
];
const MAHA_GREEN: AuspiciousColorSwatch[] = [
  { name: 'สีเขียว', nameEn: 'Green', hex: '#3D9A63' },
];
const MAHA_BLACK_PURPLE_BROWN: AuspiciousColorSwatch[] = [
  { name: 'สีดำ', nameEn: 'Black', hex: '#1E2024' },
  { name: 'ม่วงเข้ม', nameEn: 'Deep Purple', hex: '#4B2A6B' },
  { name: 'น้ำตาลเข้ม', nameEn: 'Dark Brown', hex: '#5C3A21' },
];
const MAHA_CHARCOAL_GRAY: AuspiciousColorSwatch[] = [
  { name: 'สีดำหม่น', nameEn: 'Dull Black', hex: '#3B3F46' },
  { name: 'สีเทา', nameEn: 'Gray', hex: '#8C959E' },
];
const MAHA_SKY_INDIGO_BLUE: AuspiciousColorSwatch[] = [
  { name: 'สีฟ้า', nameEn: 'Sky Blue', hex: '#6EC1E4' },
  { name: 'คราม', nameEn: 'Indigo', hex: '#3A5BA0' },
  { name: 'น้ำเงิน', nameEn: 'Navy Blue', hex: '#1E3A8A' },
];
const MAHA_BLUE_SKY_INDIGO: AuspiciousColorSwatch[] = [
  { name: 'สีน้ำเงิน', nameEn: 'Navy Blue', hex: '#1E3A8A' },
  { name: 'ฟ้า', nameEn: 'Sky Blue', hex: '#6EC1E4' },
  { name: 'คราม', nameEn: 'Indigo', hex: '#3A5BA0' },
];
const MAHA_TANGERINE_ORANGE: AuspiciousColorSwatch[] = [
  { name: 'สีแสด', nameEn: 'Tangerine', hex: '#FF6B2B' },
  { name: 'สีส้ม', nameEn: 'Orange', hex: '#F59331' },
];
const MAHA_RED: AuspiciousColorSwatch[] = [
  { name: 'สีแดง', nameEn: 'Red', hex: '#D92D20' },
  { name: 'โทนสีแดงสด', nameEn: 'Bright Red', hex: '#F03E3E' },
];

// Maha Thaksa Auspicious Colors by Day of Week (0 = Sunday ... 6 = Saturday)
// อ้างอิงตามหลักมหาทักษา
export const AUSPICIOUS_COLORS_BY_DAY: Record<number, AuspiciousDayColors> = {
  0: {
    dayNameTh: 'วันอาทิตย์',
    dayNameEn: 'Sunday',
    health: MAHA_YELLOW_CREAM_WHITE,
    authority: MAHA_PINK_OLDROSE,
    fortune: MAHA_GREEN,
    wealth: MAHA_BLACK_PURPLE_BROWN,
    patron: MAHA_CHARCOAL_GRAY,
    avoid: MAHA_SKY_INDIGO_BLUE,
  },
  1: {
    dayNameTh: 'วันจันทร์',
    dayNameEn: 'Monday',
    health: MAHA_PINK_OLDROSE,
    authority: MAHA_GREEN,
    fortune: MAHA_BLACK_PURPLE_BROWN,
    wealth: MAHA_TANGERINE_ORANGE,
    patron: MAHA_BLUE_SKY_INDIGO,
    avoid: MAHA_RED,
  },
  2: {
    dayNameTh: 'วันอังคาร',
    dayNameEn: 'Tuesday',
    health: MAHA_GREEN,
    authority: MAHA_BLACK_PURPLE_BROWN,
    fortune: MAHA_TANGERINE_ORANGE,
    wealth: MAHA_CHARCOAL_GRAY,
    patron: MAHA_RED,
    avoid: MAHA_YELLOW_WHITE_CREAM,
  },
  3: {
    dayNameTh: 'วันพุธ',
    dayNameEn: 'Wednesday',
    health: MAHA_BLACK_PURPLE_BROWN,
    authority: MAHA_TANGERINE_ORANGE,
    fortune: MAHA_CHARCOAL_GRAY,
    wealth: MAHA_BLUE_SKY_INDIGO,
    patron: MAHA_YELLOW_WHITE_CREAM,
    avoid: MAHA_PINK_OLDROSE,
  },
  4: {
    dayNameTh: 'วันพฤหัสบดี',
    dayNameEn: 'Thursday',
    health: MAHA_CHARCOAL_GRAY,
    authority: MAHA_BLUE_SKY_INDIGO,
    fortune: MAHA_RED,
    wealth: MAHA_YELLOW_WHITE_CREAM,
    patron: MAHA_GREEN,
    avoid: MAHA_BLACK_PURPLE_BROWN,
  },
  5: {
    dayNameTh: 'วันศุกร์',
    dayNameEn: 'Friday',
    health: MAHA_RED,
    authority: MAHA_YELLOW_WHITE_CREAM,
    fortune: MAHA_PINK_OLDROSE,
    wealth: MAHA_GREEN,
    patron: MAHA_TANGERINE_ORANGE,
    avoid: MAHA_CHARCOAL_GRAY,
  },
  6: {
    dayNameTh: 'วันเสาร์',
    dayNameEn: 'Saturday',
    health: MAHA_TANGERINE_ORANGE,
    authority: MAHA_CHARCOAL_GRAY,
    fortune: MAHA_BLUE_SKY_INDIGO,
    wealth: MAHA_RED,
    patron: MAHA_PINK_OLDROSE,
    avoid: MAHA_GREEN,
  },
};

export const DEFAULT_TIME_PERIOD_SCHEDULE = {
  morningStart: 4, // 04:00 - 09:59
  middayStart: 10, // 10:00 - 15:59
  eveningStart: 16, // 16:00 - 20:59
  nightStart: 21, // 21:00 - 03:59 (next day)
} as const;

export function normalizeTimePeriodSchedule(schedule?: {
  morningStart?: number;
  middayStart?: number;
  eveningStart?: number;
  nightStart?: number;
}): { morningStart: number; middayStart: number; eveningStart: number; nightStart: number } {
  const clampInt = (v: unknown, fallback: number, min: number, max: number) => {
    const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : fallback;
    return Math.max(min, Math.min(max, n));
  };
  const morningStart = clampInt(schedule?.morningStart, DEFAULT_TIME_PERIOD_SCHEDULE.morningStart, 0, 12);
  const middayStart = clampInt(
    schedule?.middayStart,
    DEFAULT_TIME_PERIOD_SCHEDULE.middayStart,
    Math.min(20, morningStart + 1),
    20
  );
  const eveningStart = clampInt(
    schedule?.eveningStart,
    DEFAULT_TIME_PERIOD_SCHEDULE.eveningStart,
    Math.min(22, middayStart + 1),
    22
  );
  const nightStart = clampInt(
    schedule?.nightStart,
    DEFAULT_TIME_PERIOD_SCHEDULE.nightStart,
    Math.min(23, eveningStart + 1),
    23
  );
  return { morningStart, middayStart, eveningStart, nightStart };
}

export function formatPeriodRangeLabel(startHour: number, nextStartHour: number): string {
  const endHour = (nextStartHour + 23) % 24;
  return `${String(startHour).padStart(2, '0')}:00–${String(endHour).padStart(2, '0')}:59`;
}

export function isLateNightAfterMidnight(
  date: Date = new Date(),
  schedule?: { morningStart?: number; middayStart?: number; eveningStart?: number; nightStart?: number }
): boolean {
  const norm = normalizeTimePeriodSchedule(schedule);
  const hour = date.getHours();
  return norm.morningStart > 0 && hour >= 0 && hour < norm.morningStart;
}

export function formatLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns the effective "journal day" Date using a 04:00 AM rollover cutoff.
 * Between 00:00 and 03:59, late-night check-ins still belong to the previous calendar day
 * so bedtime prompts never falsely treat 00:03 AM as a blank new morning.
 */
export function getJournalDayDate(now: Date = new Date(), cutoffHour = 4): Date {
  const d = new Date(now);
  if (d.getHours() < cutoffHour) {
    d.setDate(d.getDate() - 1);
  }
  return d;
}

export function getJournalDateKey(now: Date = new Date(), cutoffHour = 4): string {
  return formatLocalDateKey(getJournalDayDate(now, cutoffHour));
}

export function getIsoWeekKey(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00`);
  const day = date.getDay() || 7;
  date.setDate(date.getDate() + 4 - day);
  const yearStart = new Date(date.getFullYear(), 0, 1);
  const weekNo = Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${date.getFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getThaiFullDate(date: Date = new Date(), lang: AppLanguage = 'th'): string {
  if (lang === 'en') {
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }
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

/**
 * Returns a 100% clean, empty AppState for "Reset All Data" (no demo goals, cats, notes, or logs).
 */
export function createEmptyAppState(options?: {
  language?: AppLanguage;
  theme?: 'light' | 'dark';
  accentTheme?: AccentTheme;
}): AppState {
  return {
    hasCompletedFirstGoal: false,
    hasSeenTutorial: true,
    userName: options?.language === 'en' ? 'You' : 'คุณ',
    goals: [],
    cats: [],
    foodUnits: 0,
    weeklyBonusKeys: [],
    bujoEntries: [],
    dailyLogs: {},
    transactions: [],
    calendarEvents: [],
    emailAccounts: [],
    shoppingList: [],
    todoList: [],
    privacy: {
      biometricEnabled: false,
      pinEnabled: false,
      hideFinancialAmounts: false,
      localOnlyMode: true,
    },
    customTopics: ['งาน', 'สุขภาพ', 'การเงิน', 'ความสัมพันธ์', 'ไอเดีย', 'ความฝัน', 'มื้ออาหาร'],
    customFolders: [...DEFAULT_NOTION_FOLDERS],
    customTags: [...DEFAULT_JOURNAL_TAGS],
    customActivities: [],
    ownedCatRoomItems: [],
    placedCatRoomItems: [],
    routineReminders: [],
    points: 0,
    theme: options?.theme || 'light',
    language: options?.language || 'th',
    accentTheme: options?.accentTheme || 'forest',
    dashboardConfig: DEFAULT_DASHBOARD_WIDGETS.map((w) => ({ ...w })),
    goalsConfig: DEFAULT_GOALS_SECTIONS.map((s) => ({ ...s })),
    plannerConfig: DEFAULT_PLANNER_SECTIONS.map((s) => ({ ...s })),
    plannerDefaultView: 'day',
  };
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
    hasSeenTutorial: false,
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
        reminderTime: '17:30',
        miniHabitLabel: 'เดินเบาๆ ในบ้านแค่ 500 ก้าว',
        miniHabitTarget: 500,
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
        reminderTime: '20:00',
        miniHabitLabel: 'หยอดเงินออมเบาๆ แค่ 50 บาท',
        miniHabitTarget: 50,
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
        reminderTime: '21:30',
        miniHabitLabel: 'เปิดหนังสืออ่านแค่ 1 หน้า (2 นาที)',
        miniHabitTarget: 1,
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
        tags: ['งาน', 'สำคัญ'],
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
        tags: ['สุขภาพ', 'ต้องทำ'],
        folder: 'สุขภาพ',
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
        content: 'ดื่มน้ำอุ่นตอนเช้า ยืดเส้นยืดสายเบาๆ 5 นาที รู้สึกสดชื่นขึ้นมาก',
        topic: 'สุขภาพ',
        tags: ['สุขภาพ'],
        folder: 'สุขภาพ',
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
        folder: 'สุขภาพ',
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
    todoList: [
      {
        id: 'todo-1',
        title: 'สรุปงานสำคัญประจำสัปดาห์ให้เรียบร้อย',
        dueDate: today,
        priority: 'high',
        tags: ['งาน', 'สำคัญ'],
        done: false,
        createdAt: today,
      },
      {
        id: 'todo-2',
        title: 'เช็กทรายแมวและเติมน้ำสะอาดให้น้องแมว',
        dueDate: today,
        priority: 'medium',
        tags: ['แมว'],
        done: false,
        createdAt: today,
      },
    ],
    shoppingList: [
      {
        id: 'shop-1',
        name: 'ทรายแมวเต้าหู้ / อาหารเปียกน้องแมว',
        quantity: '2 ถุง',
        estimatedPrice: 320,
        category: 'cat',
        checked: false,
        createdAt: today,
      },
      {
        id: 'shop-2',
        name: 'ผักสด ผลไม้ และนมสด',
        quantity: '1 ชุด',
        estimatedPrice: 250,
        category: 'food',
        checked: false,
        createdAt: today,
      },
      {
        id: 'shop-3',
        name: 'น้ำยาซักผ้า / ทิชชู่',
        quantity: '1 แพ็ก',
        estimatedPrice: 180,
        category: 'home',
        checked: true,
        createdAt: yesterdayKey,
      },
    ],
    customTopics: ['ทั่วไป', 'งาน', 'การเงิน', 'สุขภาพ', 'ความฝัน', 'มื้ออาหาร', 'ไอเดีย'],
    customFolders: DEFAULT_NOTION_FOLDERS,
    customTags: DEFAULT_JOURNAL_TAGS,
    customActivities: [],
    ownedCatRoomItems: [],
    placedCatRoomItems: [],
    routineReminders: [],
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
        title: 'ทบทวนเป้าหมายประจำสัปดาห์กับ Cattery Journal',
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
    goalsConfig: DEFAULT_GOALS_SECTIONS.map((s) => ({ ...s })),
    plannerConfig: DEFAULT_PLANNER_SECTIONS.map((s) => ({ ...s })),
    catteryConfig: DEFAULT_CATTERY_SECTIONS.map((s) => ({ ...s })),
    sharedTreats: 30,
    totalCatPets: 0,
    plannerDefaultView: 'day',
    periodSettings: {
      enabled: true,
      defaultCycleLength: 28,
      defaultPeriodLength: 5,
      remindPeriodDaysBefore: 3,
      remindOvulation: true,
    },
    periodLogs: [],
    budgetSettings: {
      enabled: false,
    },
  };
}
