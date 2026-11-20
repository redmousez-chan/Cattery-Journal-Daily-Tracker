import saturdaySisterAvatar from '../assets/images/saturday_sister_avatar.jpg';
import type {
  AccentTheme,
  ActivityCategory,
  AppLanguage,
  AppState,
  CatCoat,
  CatStage,
  CompanionCat,
  CustomActivityItem,
  DailyTrackerLog,
  DashboardWidgetConfig,
  Goal,
  GoalFrequency,
  GoalHorizon,
  LifeDimension,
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
  'สุขภาพและความดัน',
  'การเงิน',
  'บ้านและกิจวัตร',
  'คลังไอเดีย',
];

export const FOLDER_EN_LABELS: Record<string, string> = {
  'หน้าหลัก': 'General',
  'งานและโปรเจกต์': 'Work & Projects',
  'สุขภาพและความดัน': 'Health & Wellness',
  'การเงิน': 'Finance',
  'บ้านและกิจวัตร': 'Home & Routine',
  'คลังไอเดีย': 'Ideas & Learning',
};

export function getFolderLabel(folder: string, lang: AppLanguage): string {
  if (lang === 'en') {
    return FOLDER_EN_LABELS[folder] || folder;
  }
  return folder;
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
  'ไอเดีย',
  'ครอบครัว',
  'แมว',
  'ความฝัน',
  'ต้องทำ',
];

export const TAG_EN_LABELS: Record<string, string> = {
  'สำคัญ': 'Important',
  'งาน': 'Work',
  'สุขภาพ': 'Health',
  'การเงิน': 'Finance',
  'ไอเดีย': 'Idea',
  'ครอบครัว': 'Family',
  'แมว': 'Cats',
  'ความฝัน': 'Dream',
  'ต้องทำ': 'Action',
};

export function getTagLabel(tag: string, lang: AppLanguage): string {
  if (lang === 'en') {
    return TAG_EN_LABELS[tag] || tag;
  }
  return tag;
}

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

// Ordered from Present (Today/Now) -> Short-Term -> Future (Long-Term Goals & Milestones)
export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetConfig[] = [
  { id: 'weather', visible: true },
  { id: 'auspiciousColors', visible: true },
  { id: 'tarot', visible: true },
  { id: 'mood', visible: true },
  { id: 'dailyTrackers', visible: true },
  { id: 'reminders', visible: true },
  { id: 'calendarEmail', visible: true },
  { id: 'cats', visible: true },
  { id: 'finance', visible: true },
  { id: 'weeklyInsights', visible: true },
  { id: 'dimensions', visible: true },
  { id: 'milestones', visible: true },
];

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
  if (!cat.unlocked) return false;
  return (
    (cat.overfedScore ?? 0) >= 1 ||
    (cat.foodUnits ?? 0) >= 220 ||
    (cat.fullness >= 98 && cat.mealsEaten >= 4)
  );
}

export interface AuspiciousDayColors {
  dayNameTh: string;
  dayNameEn: string;
  luckyWork: { name: string; nameEn?: string; hex: string }[];
  luckyWealth: { name: string; nameEn?: string; hex: string }[];
  luckyLove: { name: string; nameEn?: string; hex: string }[];
  avoid: { name: string; nameEn?: string; hex: string };
}

// Traditional Thai Auspicious Colors by Day of Week (0 = Sunday ... 6 = Saturday)
export const AUSPICIOUS_COLORS_BY_DAY: Record<number, AuspiciousDayColors> = {
  0: {
    dayNameTh: 'วันอาทิตย์',
    dayNameEn: 'Sunday',
    luckyWork: [{ name: 'ชมพู', nameEn: 'Pink', hex: '#E07A9B' }, { name: 'แดงอ่อน', nameEn: 'Soft Red', hex: '#D95B5B' }],
    luckyWealth: [{ name: 'เขียวเหนี่ยวทรัพย์', nameEn: 'Forest Green', hex: '#3B7A57' }],
    luckyLove: [{ name: 'เทาเงิน', nameEn: 'Silver Gray', hex: '#8A939E' }, { name: 'ดำสุขุม', nameEn: 'Charcoal', hex: '#2B3036' }],
    avoid: { name: 'ฟ้า / น้ำเงิน', nameEn: 'Blue / Sky', hex: '#4B83BA' },
  },
  1: {
    dayNameTh: 'วันจันทร์',
    dayNameEn: 'Monday',
    luckyWork: [{ name: 'เขียวใบไม้', nameEn: 'Leaf Green', hex: '#4A8C64' }],
    luckyWealth: [{ name: 'ส้ม', nameEn: 'Orange', hex: '#DF7F3E' }, { name: 'เหลืองทอง', nameEn: 'Golden Yellow', hex: '#E6B73D' }],
    luckyLove: [{ name: 'ฟ้า', nameEn: 'Sky Blue', hex: '#5D9BD1' }, { name: 'ม่วงอ่อน', nameEn: 'Lavender', hex: '#9D79C9' }],
    avoid: { name: 'แดงสด', nameEn: 'Bright Red', hex: '#C94242' },
  },
  2: {
    dayNameTh: 'วันอังคาร',
    dayNameEn: 'Tuesday',
    luckyWork: [{ name: 'ม่วงเข้ม', nameEn: 'Deep Purple', hex: '#774C9E' }, { name: 'เทา', nameEn: 'Gray', hex: '#7A828C' }],
    luckyWealth: [{ name: 'ส้มอิฐ', nameEn: 'Terracotta', hex: '#D4723B' }, { name: 'ทอง', nameEn: 'Gold', hex: '#D8A62E' }],
    luckyLove: [{ name: 'แดงทับทิม', nameEn: 'Ruby Red', hex: '#BA4250' }],
    avoid: { name: 'ขาว / เหลืองนวล', nameEn: 'White / Cream', hex: '#EAE4D3' },
  },
  3: {
    dayNameTh: 'วันพุธ',
    dayNameEn: 'Wednesday',
    luckyWork: [{ name: 'ส้ม', nameEn: 'Orange', hex: '#DB7B39' }, { name: 'น้ำตาลอบอุ่น', nameEn: 'Warm Brown', hex: '#8D6346' }],
    luckyWealth: [{ name: 'ฟ้า', nameEn: 'Sky Blue', hex: '#5796CD' }, { name: 'น้ำเงิน', nameEn: 'Navy Blue', hex: '#376194' }],
    luckyLove: [{ name: 'ขาวครีม', nameEn: 'Cream White', hex: '#EDE7D9' }, { name: 'เหลือง', nameEn: 'Yellow', hex: '#EAC045' }],
    avoid: { name: 'ชมพู', nameEn: 'Pink', hex: '#E07A9B' },
  },
  4: {
    dayNameTh: 'วันพฤหัสบดี',
    dayNameEn: 'Thursday',
    luckyWork: [{ name: 'ฟ้า', nameEn: 'Sky Blue', hex: '#5C98CE' }, { name: 'น้ำเงิน', nameEn: 'Navy', hex: '#355D8E' }],
    luckyWealth: [{ name: 'แดง', nameEn: 'Red', hex: '#C94A4A' }, { name: 'ขาวนวล', nameEn: 'Ivory', hex: '#ECE7DC' }],
    luckyLove: [{ name: 'เขียวเซจ', nameEn: 'Sage Green', hex: '#568D6F' }],
    avoid: { name: 'ม่วง', nameEn: 'Purple', hex: '#7D54A3' },
  },
  5: {
    dayNameTh: 'วันศุกร์',
    dayNameEn: 'Friday',
    luckyWork: [{ name: 'ขาว', nameEn: 'White', hex: '#EFECE4' }, { name: 'เหลืองนวล', nameEn: 'Soft Yellow', hex: '#EAD07A' }],
    luckyWealth: [{ name: 'ชมพู', nameEn: 'Pink', hex: '#DF7C9A' }, { name: 'เขียว', nameEn: 'Green', hex: '#498863' }],
    luckyLove: [{ name: 'ส้มพีช', nameEn: 'Peach', hex: '#E49065' }],
    avoid: { name: 'เทาเข้ม / ดำ', nameEn: 'Dark Gray / Black', hex: '#373C42' },
  },
  6: {
    dayNameTh: 'วันเสาร์',
    dayNameEn: 'Saturday',
    luckyWork: [{ name: 'เทา', nameEn: 'Gray', hex: '#777F88' }, { name: 'เงิน', nameEn: 'Silver', hex: '#B4BCC4' }],
    luckyWealth: [{ name: 'ฟ้า', nameEn: 'Sky Blue', hex: '#5995CA' }, { name: 'น้ำเงิน', nameEn: 'Deep Blue', hex: '#355C8C' }],
    luckyLove: [{ name: 'ชมพู', nameEn: 'Pink', hex: '#DD7B98' }],
    avoid: { name: 'เขียวสด', nameEn: 'Bright Green', hex: '#3F865B' },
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
        tags: ['สุขภาพ'],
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
  };
}
