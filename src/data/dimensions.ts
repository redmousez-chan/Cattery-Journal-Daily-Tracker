import { SISTER_IMAGES } from './githubAssets';
import {
  DEFAULT_CUSTOM_DAY_START,
  getLogicalTodayDate,
  getLogicalTodayKey,
} from '../utils/logicalDate';
import {
  getNonJudgmentalGoalNudge,
  getWarmCheckinFeedback,
  type EmotionalTone,
} from '../utils/sisterPsychology';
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
  DashboardWidgetId,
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

export const APP_VERSION = '2.2.5';

export interface DimensionMeta {
  id: LifeDimension;
  labelTh: string;
  labelEn: string;
  shortTh: string;
  shortEn: string;
  descriptionTh: string;
  descriptionEn: string;
  defaultCatCoat: CatCoat;
  catCoats: [CatCoat, CatCoat, CatCoat];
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
    catCoats: ['tuxedo', 'brown_tabby', 'scottish_fold'],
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
    defaultCatCoat: 'siamese',
    catCoats: ['siamese', 'ginger', 'white_cream'],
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
    defaultCatCoat: 'calico',
    catCoats: ['calico', 'ragdoll', 'birman'],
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
    defaultCatCoat: 'bombay',
    catCoats: ['bombay', 'russian_blue', 'bengal'],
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
    defaultCatCoat: 'cow_cat',
    catCoats: ['cow_cat', 'abyssinian', 'turkish_angora'],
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
    defaultCatCoat: 'grey_blue',
    catCoats: ['grey_blue', 'havana_brown', 'tortoiseshell'],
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
  titleEn: string;
  vision: string;
  visionEn: string;
  actionPlanTitle: string;
  actionPlanTitleEn: string;
  miniHabitLabel: string;
  miniHabitLabelEn: string;
  miniChipLabelEn?: string;
  miniHabitTarget: number;
  dailyTarget: number;
  totalTarget: number;
  unit: string;
  unitEn: string;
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
      titleEn: 'Organize key tasks & focus without distractions',
      vision: 'ทำงานเสร็จตามเวลา มีเวลาพักผ่อนช่วงเย็นแบบสบายใจ',
      visionEn: 'Finish work on time and enjoy a calm, guilt-free evening',
      actionPlanTitle: 'เขียน 3 งานสำคัญตอนเช้าและทำทีละอย่าง',
      actionPlanTitleEn: 'Write 3 morning priorities and finish them one by one',
      miniHabitLabel: 'จดงานสำคัญที่สุด 1 อย่างของวันนี้ (2 นาที)',
      miniHabitLabelEn: "Write today's #1 most important task (2 mins)",
      miniHabitTarget: 1,
      dailyTarget: 3,
      totalTarget: 60,
      unit: 'งาน',
      unitEn: 'tasks',
      horizon: 'month',
      frequency: 'custom_weekly',
      daysPerWeek: 5,
      suggestedReminderTime: '09:00',
    },
    {
      id: 'sample-work-deep',
      dimension: 'work',
      title: 'ฝึกโฟกัสงานลึกวันละ 30 นาที',
      titleEn: 'Practice 30 mins of daily deep work',
      vision: 'งานใหญ่เดินหน้าทุกวันโดยไม่รู้สึกเร่งรีบ',
      visionEn: 'Move big projects forward daily without feeling rushed',
      actionPlanTitle: 'ปิดแจ้งเตือนแล้วลุยงานหลักต่อเนื่อง',
      actionPlanTitleEn: 'Silence notifications and focus on your core task',
      miniHabitLabel: 'เปิดไฟล์งานและทำแค่ 5 นาทีแรก',
      miniHabitLabelEn: 'Open your work file and focus for just 5 mins',
      miniHabitTarget: 5,
      dailyTarget: 30,
      totalTarget: 600,
      unit: 'นาที',
      unitEn: 'mins',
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
      titleEn: 'Comfortably save ฿3,000 a month',
      vision: 'มีเงินสำรองอุ่นใจโดยไม่ต้องอดจนอึดอัด',
      visionEn: 'Build a reassuring safety cushion without feeling restricted',
      actionPlanTitle: 'หยอดกระปุกหรือโอนเงินออมทุกวันละนิด',
      actionPlanTitleEn: 'Set aside a small savings amount every day',
      miniHabitLabel: 'หยอดเงินออมเบาๆ แค่ 20 บาท',
      miniHabitLabelEn: 'Put aside ฿20 effortlessly each day',
      miniChipLabelEn: 'Save a small $1 / ฿20 today',
      miniHabitTarget: 20,
      dailyTarget: 100,
      totalTarget: 3000,
      unit: 'บาท',
      unitEn: 'THB',
      horizon: 'month',
      frequency: 'daily',
      daysPerWeek: 7,
      suggestedReminderTime: '20:00',
    },
    {
      id: 'sample-finance-log',
      dimension: 'finance',
      title: 'จดรายรับ-รายจ่ายให้ครบ 30 วัน',
      titleEn: 'Log income & expenses for 30 days',
      vision: 'เห็นภาพการใช้เงินชัดเจนและจัดการงบได้ง่ายขึ้น',
      visionEn: 'See your spending clearly and manage your budget with ease',
      actionPlanTitle: 'จดสรุปค่าใช้จ่ายก่อนนอนวันละ 2 นาที',
      actionPlanTitleEn: 'Log daily expenses for 2 mins before bed',
      miniHabitLabel: 'จดค่าใช้จ่ายมื้อหลักแค่ 1 รายการ',
      miniHabitLabelEn: 'Log just 1 main meal expense',
      miniHabitTarget: 1,
      dailyTarget: 1,
      totalTarget: 30,
      unit: 'วัน',
      unitEn: 'days',
      horizon: 'month',
      frequency: 'daily',
      daysPerWeek: 7,
      suggestedReminderTime: '21:00',
    },
    {
      id: 'sample-finance-budget',
      dimension: 'finance',
      title: 'คุมงบประมาณค่าใช้จ่ายไม่เกินเป้า (Budgeting)',
      titleEn: 'Stay within your spending budget',
      vision: 'ใช้จ่ายอย่างมีสติ เหลือเงินเก็บตามแผนทุกเดือนโดยไม่เครียด',
      visionEn: 'Spend mindfully and hit your monthly savings plan stress-free',
      actionPlanTitle: 'คุมงบรายวัน/รายสัปดาห์/รายเดือนในหน้าการเงินให้ผ่านเกณฑ์',
      actionPlanTitleEn: 'Keep daily, weekly & monthly spending within your ledger budget',
      miniHabitLabel: 'เช็กยอดใช้จ่ายวันนี้เทียบกับงบที่ตั้งไว้',
      miniHabitLabelEn: "Check today's spending against budget",
      miniHabitTarget: 1,
      dailyTarget: 1,
      totalTarget: 30,
      unit: 'วันคุมงบอยู่',
      unitEn: 'days',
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
      titleEn: 'Check in regularly with loved ones',
      vision: 'รักษาความอบอุ่นกับครอบครัวและเพื่อนสนิทแม้ในวันที่ยุ่ง',
      visionEn: 'Stay warm and connected with family and close friends even on busy days',
      actionPlanTitle: 'ทักแชทหรือโทรคุยถามสารทุกข์สุกดิบ',
      actionPlanTitleEn: 'Send a message or call to catch up with someone you care about',
      miniHabitLabel: 'ส่งข้อความสั้นๆ ถามไถ่ 1 คน (2 นาที)',
      miniHabitLabelEn: 'Send a quick warm message to 1 person (2 mins)',
      miniHabitTarget: 1,
      dailyTarget: 1,
      totalTarget: 12,
      unit: 'ครั้ง',
      unitEn: 'times',
      horizon: 'month',
      frequency: 'custom_weekly',
      daysPerWeek: 3,
      suggestedReminderTime: '19:30',
    },
    {
      id: 'sample-rel-quality',
      dimension: 'relationships',
      title: 'กินข้าวหรือใช้เวลาคุณภาพร่วมกันสัปดาห์ละครั้ง',
      titleEn: 'Share a meal or quality time once a week',
      vision: 'มีช่วงเวลาดีๆ ที่วางมือถือแล้วคุยกันเต็มที่',
      visionEn: 'Enjoy screen-free moments together with genuine conversation',
      actionPlanTitle: 'นัดเจอกินข้าวหรือเดินเล่นด้วยกัน',
      actionPlanTitleEn: 'Plan a shared meal or a relaxed walk together',
      miniHabitLabel: 'นั่งคุยแลกเปลี่ยนเรื่องวันนี้สัก 5 นาที',
      miniHabitLabelEn: 'Spend 5 screen-free mins chatting about today',
      miniHabitTarget: 1,
      dailyTarget: 1,
      totalTarget: 4,
      unit: 'ครั้ง',
      unitEn: 'times',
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
      titleEn: 'Read 150 pages a month to grow',
      vision: 'ได้มุมมองใหม่ๆ ทุกวันแบบไม่กดดันตัวเอง',
      visionEn: 'Discover fresh ideas every day at a calm, enjoyable pace',
      actionPlanTitle: 'อ่านหนังสือสบายๆ ก่อนนอนวันละ 5 หน้า',
      actionPlanTitleEn: 'Read 5 relaxed pages every evening before sleep',
      miniHabitLabel: 'เปิดหนังสืออ่านแค่ 1 หน้า (2 นาที)',
      miniHabitLabelEn: 'Open your book and read just 1 page (2 mins)',
      miniHabitTarget: 1,
      dailyTarget: 5,
      totalTarget: 150,
      unit: 'หน้า',
      unitEn: 'pages',
      horizon: 'month',
      frequency: 'daily',
      daysPerWeek: 7,
      suggestedReminderTime: '21:30',
    },
    {
      id: 'sample-growth-lang',
      dimension: 'growth',
      title: 'ฝึกภาษาหรือทักษะใหม่วันละ 10 นาที',
      titleEn: 'Practice a language or new skill 10 mins/day',
      vision: 'เก่งขึ้นทีละนิดอย่างเป็นธรรมชาติในทุกๆ เดือน',
      visionEn: 'Improve naturally little by little every single month',
      actionPlanTitle: 'ทบทวนคำศัพท์หรือดูคลิปความรู้สั้นๆ',
      actionPlanTitleEn: 'Review vocabulary or watch a short learning clip',
      miniHabitLabel: 'ท่องศัพท์หรือฟังคลิปสั้นๆ แค่ 3 นาที',
      miniHabitLabelEn: 'Review words or listen to a 3-min clip',
      miniHabitTarget: 3,
      dailyTarget: 10,
      totalTarget: 300,
      unit: 'นาที',
      unitEn: 'mins',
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
      title: 'ดื่มน้ำให้สดชื่นครบวันละ 8 แก้ว',
      titleEn: 'Stay hydrated with 8 glasses of water daily',
      vision: 'ร่างกายสดชื่น ผิวดี ไม่ปวดหัวง่ายระหว่างวัน',
      visionEn: 'Feel refreshed, glowing, and energized throughout the day',
      actionPlanTitle: 'จิบน้ำสะอาดหลังตื่นนอนและระหว่างทำงานให้ครบ 8 แก้ว',
      actionPlanTitleEn: 'Sip clean water after waking up and throughout the day (8 glasses)',
      miniHabitLabel: 'เริ่มแก้วแรกหลังตื่นนอน หรือวางขวดน้ำไว้ใกล้ตัว',
      miniHabitLabelEn: 'Start with your first glass after waking up or keep a bottle nearby',
      miniHabitTarget: 2,
      dailyTarget: 8,
      totalTarget: 240,
      unit: 'แก้ว',
      unitEn: 'glasses',
      horizon: 'month',
      frequency: 'daily',
      daysPerWeek: 7,
      suggestedReminderTime: '08:00',
    },
    {
      id: 'sample-physical-stretch',
      dimension: 'physical',
      title: 'ยืดเส้นยืดสายหรือเดินเบาๆ วันละ 15 นาที',
      titleEn: 'Stretch or take a gentle 15-min walk daily',
      vision: 'คลายเมื่อยบ่าไหล่และหลับสบายขึ้นทุกคืน',
      visionEn: 'Release shoulder tension and sleep deeper every night',
      actionPlanTitle: 'ยืดเหยียดร่างกายหรือเดินเล่นช่วงเย็น',
      actionPlanTitleEn: 'Stretch your body or take a light evening walk',
      miniHabitLabel: 'ยืดเหยียดคอบ่าไหล่เบาๆ แค่ 3 นาที',
      miniHabitLabelEn: 'Do a gentle 3-min neck & shoulder stretch',
      miniHabitTarget: 3,
      dailyTarget: 15,
      totalTarget: 450,
      unit: 'นาที',
      unitEn: 'mins',
      horizon: 'month',
      frequency: 'daily',
      daysPerWeek: 7,
      suggestedReminderTime: '18:00',
    },
    {
      id: 'sample-physical-steps',
      dimension: 'physical',
      title: 'เดินขยับร่างกายวันละ 6,000 ก้าว',
      titleEn: 'Move your body with 6,000 steps a day',
      vision: 'ร่างกายกระฉับกระเฉง ระบบเผาผลาญดีขึ้นทุกวัน',
      visionEn: 'Keep your body active and boost daily energy naturally',
      actionPlanTitle: 'เดินเล่นหลังมื้ออาหารหรือเดินขึ้นบันไดสะสมระหว่างวัน',
      actionPlanTitleEn: 'Take a stroll after meals or take the stairs during the day',
      miniHabitLabel: 'ลุกเดินเบาๆ รอบบ้านหรือที่ทำงาน 500 ก้าว',
      miniHabitLabelEn: 'Take a light 500-step walk around home or work',
      miniHabitTarget: 500,
      dailyTarget: 6000,
      totalTarget: 180000,
      unit: 'ก้าว',
      unitEn: 'steps',
      horizon: 'month',
      frequency: 'daily',
      daysPerWeek: 7,
      suggestedReminderTime: '18:30',
    },
  ],
  mental: [
    {
      id: 'sample-mental-breathe',
      dimension: 'mental',
      title: 'พักใจหายใจลึกๆ วันละ 5 นาที',
      titleEn: 'Unwind with 5 mins of deep breathing daily',
      vision: 'วางความกังวลลงได้ไวขึ้นและใจเบาขึ้นในทุกวัน',
      visionEn: 'Release tension faster and feel lighter in mind each day',
      actionPlanTitle: 'นั่งพักหลับตาหายใจเข้า-ออกช้าๆ ก่อนนอน',
      actionPlanTitleEn: 'Sit calmly and take slow deep breaths before bed',
      miniHabitLabel: 'หายใจเข้า-ออกลึกๆ ช้าๆ 2 นาที',
      miniHabitLabelEn: 'Take slow, deep breaths for 2 mins',
      miniHabitTarget: 2,
      dailyTarget: 5,
      totalTarget: 150,
      unit: 'นาที',
      unitEn: 'mins',
      horizon: 'month',
      frequency: 'daily',
      daysPerWeek: 7,
      suggestedReminderTime: '22:00',
    },
    {
      id: 'sample-mental-gratitude',
      dimension: 'mental',
      title: 'จดเรื่องดีๆ ที่ขอบคุณวันนี้ 30 วัน',
      titleEn: 'Write 1 gratitude note a day for 30 days',
      vision: 'มองเห็นเรื่องน่ารักเล็กๆ รอบตัวและใจดีกับตัวเองมากขึ้น',
      visionEn: 'Notice lovely little moments around you and be kinder to yourself',
      actionPlanTitle: 'จดสิ่งเล็กๆ ที่ทำให้ยิ้มได้วันละ 1 ข้อ',
      actionPlanTitleEn: 'Jot down 1 small thing that made you smile today',
      miniHabitLabel: 'นึกถึงเรื่องดีๆ 1 อย่างก่อนหลับตา',
      miniHabitLabelEn: 'Think of 1 good moment before closing your eyes',
      miniHabitTarget: 1,
      dailyTarget: 1,
      totalTarget: 30,
      unit: 'เรื่อง',
      unitEn: 'entries',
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
    id: 'ceramic_bowl',
    nameTh: 'ชามอาหารคู่',
    nameEn: 'Twin Food Bowls',
    descTh: 'ชามคู่น้ำ-อาหารเซรามิกน่ารัก ช่วยให้น้องทานสบายคอ',
    descEn: 'Cute twin ceramic food and water bowls',
    priceCoins: 35,
    emoji: '🥣',
    category: 'cozy',
  },
  {
    id: 'cardboard_fort',
    nameTh: 'กล่องกระดาษ',
    nameEn: 'Cardboard Box',
    descTh: 'ของโปรดอันดับ 1 ของแมวทุกสายพันธุ์ ชอบมุดเข้าไปนอน',
    descEn: 'Classic cat-favorite cardboard hideout',
    priceCoins: 35,
    emoji: '📦',
    category: 'cozy',
  },
  {
    id: 'catnip_pot',
    nameTh: 'ต้นกัญชาแมว (Catnip)',
    nameEn: 'Catnip Plant',
    descTh: 'กระถางแคทนิปหอมฟิน ให้น้องแมวดมอารมณ์ดีทั้งวัน',
    descEn: 'Fresh catnip pot for happy purrs',
    priceCoins: 40,
    emoji: '🪴',
    category: 'cozy',
  },
  {
    id: 'cardboard_scratcher',
    nameTh: 'ที่ลับเล็บกระดาษลูกฟูก',
    nameEn: 'Cardboard Scratcher',
    descTh: 'แผ่นลับเล็บกระดาษลูกฟูก นอนเกาก็ได้ลับเล็บก็เพลิน',
    descEn: 'Corrugated cardboard scratcher lounge pad',
    priceCoins: 40,
    emoji: '🪵',
    category: 'toy',
  },
  {
    id: 'soft_rug',
    nameTh: 'พรมอุ้งเท้า',
    nameEn: 'Paw Rug',
    descTh: 'พรมลายอุ้งเท้านุ่มฟู นอนกลิ้งกลางห้องสบายสุดๆ',
    descEn: 'Soft paw-shaped rug for cozy lounging',
    priceCoins: 45,
    emoji: '🐾',
    category: 'cozy',
  },
  {
    id: 'donut_bed',
    nameTh: 'ที่นอนโดนัท',
    nameEn: 'Donut Bed',
    descTh: 'ที่นอนกลมขอบนูนโอบอุ่น นอนขดตัวฟินทั้งวัน',
    descEn: 'Plush bolstered donut bed for curled-up naps',
    priceCoins: 45,
    emoji: '🍩',
    category: 'cozy',
  },
  {
    id: 'toy_basket',
    nameTh: 'ตะกร้าของเล่น',
    nameEn: 'Toy Basket',
    descTh: 'ตะกร้าสานใส่ไม้ตกแมวและลูกบอลหลากสีครบชุด',
    descEn: 'Woven basket packed with playful cat toys',
    priceCoins: 45,
    emoji: '🧺',
    category: 'toy',
  },
  {
    id: 'plush_bed',
    nameTh: 'เบาะเมฆ',
    nameEn: 'Cloud Cushion',
    descTh: 'เบาะเมฆนุ่มนิ่มสีครีมสำหรับวันพักผ่อนสบายๆ',
    descEn: 'Ultra-soft cloud cushion for dreamy naps',
    priceCoins: 50,
    emoji: '☁️',
    category: 'cozy',
  },
  {
    id: 'air_plant',
    nameTh: 'กระถางต้นไม้',
    nameEn: 'Planter Pot',
    descTh: 'ต้นไม้ฟอกอากาศใบสวย เติมความสดชื่นให้บ้านและสวน',
    descEn: 'Pet-safe indoor leafy planter for fresh green vibes',
    priceCoins: 50,
    emoji: '🌿',
    category: 'cozy',
  },
  {
    id: 'ball_track',
    nameTh: 'รางบอล 3 ชั้น',
    nameEn: '3-Tier Ball Track',
    descTh: 'ของเล่นเขี่ยลูกบอลกลิ้งวน 3 ชั้น เล่นเพลินทั้งวัน',
    descEn: 'Spinning three-level ball tower toy',
    priceCoins: 55,
    emoji: '🧶',
    category: 'toy',
  },
  {
    id: 'scratch_post',
    nameTh: 'เสาฝนเล็บ',
    nameEn: 'Scratching Post',
    descTh: 'เสาเชือกป่านธรรมชาติห้อยลูกปอมปอม ถูกใจสายเกาเล็บ',
    descEn: 'Sturdy sisal scratching post with pom-pom',
    priceCoins: 55,
    emoji: '🪵',
    category: 'toy',
  },
  {
    id: 'water_fountain',
    nameTh: 'น้ำพุแมว',
    nameEn: 'Cat Water Fountain',
    descTh: 'น้ำพุไหลเย็นสดชื่น ชวนน้องแมวดื่มน้ำมากขึ้น',
    descEn: 'Fresh bubbling water fountain for healthy hydration',
    priceCoins: 60,
    emoji: '⛲',
    category: 'furniture',
  },
  {
    id: 'small_shelf',
    nameTh: 'ชั้นวางของเล็ก',
    nameEn: 'Small Shelf',
    descTh: 'ชั้นไม้มินิมอลวางของจุกจิกและให้เหมียวแอบมอง',
    descEn: 'Compact wooden shelf for cozy room styling',
    priceCoins: 65,
    emoji: '🗄️',
    category: 'furniture',
  },
  {
    id: 'cat_tunnel',
    nameTh: 'อุโมงค์แมว',
    nameEn: 'Cat Tunnel',
    descTh: 'อุโมงค์ซ่อนแอบวิ่งทะลุไปมา สนุกสุดๆ ทั้งแก๊ง',
    descEn: 'Crinkly play tunnel for joyful zoomies',
    priceCoins: 70,
    emoji: '🎪',
    category: 'toy',
  },
  {
    id: 'auto_feeder',
    nameTh: 'เครื่องให้อาหารอัตโนมัติ',
    nameEn: 'Auto Feeder',
    descTh: 'เครื่องจ่ายเม็ดอาหารตรงเวลา น้องแมวมารอทุกมื้อ',
    descEn: 'Smart automatic feeder for punctual meals',
    priceCoins: 80,
    emoji: '🍽️',
    category: 'furniture',
  },
  {
    id: 'window_hammock',
    nameTh: 'เปลญวนแมว',
    nameEn: 'Cat Hammock',
    descTh: 'เปลผ้านุ่มรับแดดอุ่นๆ นอนแกว่งไกวสบายทั้งบ่าย',
    descEn: 'Cozy suspended cat hammock for sunlit naps',
    priceCoins: 85,
    emoji: '🌤️',
    category: 'furniture',
  },
  {
    id: 'teepee_tent',
    nameTh: 'เต็นท์กระโจม',
    nameEn: 'Teepee Tent',
    descTh: 'กระโจมผ้าฝ้ายสไตล์มินิมอล วางในห้องหรือสวนก็น่ารัก',
    descEn: 'Minimal canvas teepee hideout for indoor or garden',
    priceCoins: 90,
    emoji: '⛺',
    category: 'cozy',
  },
  {
    id: 'bookshelf',
    nameTh: 'ชั้นหนังสือใหญ่',
    nameEn: 'Big Bookshelf',
    descTh: 'ชั้นหนังสือไม้โอ๊คขนาดใหญ่ เก็บสมุดบันทึกและเป็นมุมปีนเล่น',
    descEn: 'Tall oak bookcase that doubles as a cat perch',
    priceCoins: 95,
    emoji: '📚',
    category: 'furniture',
  },
  {
    id: 'garden_swing',
    nameTh: 'ชิงช้าไม้',
    nameEn: 'Wooden Swing',
    descTh: 'ชิงช้าไม้ไกวเบาๆ สุดชิคประจำห้องและสวนแมว',
    descEn: 'Charming wooden swing seat for breezy afternoons',
    priceCoins: 95,
    emoji: '🌳',
    category: 'furniture',
  },
  {
    id: 'cat_tree',
    nameTh: 'คอนโดแมว',
    nameEn: 'Cat Condo',
    descTh: 'หอคอยคอนโดหลายชั้นพร้อมมุมชมวิวสุดโปรดของเจ้านาย',
    descEn: 'Tall multi-level cat condo tower',
    priceCoins: 100,
    emoji: '🏠',
    category: 'furniture',
  },
  {
    id: 'cat_castle',
    nameTh: 'ปราสาทแมว',
    nameEn: 'Cat Castle',
    descTh: 'ปราสาทไม้หลังอลังการ ระดับอาณาจักรของแก๊งเหมียว',
    descEn: 'Grand multi-tower wooden cat castle',
    priceCoins: 140,
    emoji: '🏰',
    category: 'furniture',
  },
];

export interface FamilySampleGoalTemplate extends SampleGoalTemplate {
  emoji: string;
}

export const FAMILY_SAMPLE_GOALS: FamilySampleGoalTemplate[] = [
  {
    id: 'family-workout-together',
    emoji: '🏃',
    dimension: 'physical',
    title: 'ออกกำลังกายด้วยกัน 30 นาที',
    titleEn: 'Work out together 30 mins',
    vision: 'ชวนกันขยับร่างกายให้แข็งแรง สดชื่น และมีเวลาสนุกด้วยกันทุกสัปดาห์',
    visionEn: 'Stay active, refreshed, and have fun moving together every week',
    actionPlanTitle: 'ออกกำลังกายหรือเดินเร็วด้วยกันครั้งละ 30 นาที',
    actionPlanTitleEn: 'Exercise or brisk walk together for 30 mins',
    miniHabitLabel: 'ยืดเส้นหรือเดินเล่นด้วยกันเบาๆ 10 นาที',
    miniHabitLabelEn: 'Light 10-min stretch or walk together',
    miniHabitTarget: 10,
    dailyTarget: 30,
    totalTarget: 300,
    unit: 'นาที',
    unitEn: 'mins',
    horizon: 'month',
    frequency: 'custom_weekly',
    daysPerWeek: 3,
    suggestedReminderTime: '18:00',
  },
  {
    id: 'family-travel-fund',
    emoji: '✈️',
    dimension: 'finance',
    title: 'เก็บเงินเที่ยวต่างประเทศ 50,000 บาท',
    titleEn: 'Save ฿50,000 for Overseas Trip',
    vision: 'ช่วยกันหยอดกระปุกทีละนิดเพื่อทริปพักผ่อนในฝันของบ้านเรา',
    visionEn: 'Save up together little by little for our dream family getaway',
    actionPlanTitle: 'ช่วยกันออมเงินเข้ากองกลางทริปเที่ยว',
    actionPlanTitleEn: 'Pool savings together into our trip fund',
    miniHabitLabel: 'หยอดเงินออมร่วมกันคนละ 200 บาท',
    miniHabitLabelEn: 'Add ฿200 each to the travel jar',
    miniHabitTarget: 200,
    dailyTarget: 1000,
    totalTarget: 50000,
    unit: 'บาท',
    unitEn: 'THB',
    horizon: 'year',
    frequency: 'weekly_once',
    daysPerWeek: 1,
    suggestedReminderTime: '20:00',
  },
  {
    id: 'family-chores-coop',
    emoji: '🧹',
    dimension: 'work',
    title: 'ช่วยกันทำงานบ้าน 15 นาที',
    titleEn: 'Tidy up home together 15 mins',
    vision: 'แบ่งเบาภาระกันคนละไม้คนละมือ ให้บ้านน่าอยู่และมีเวลาพักผ่อนมากขึ้น',
    visionEn: 'Share home chores together for a cozy home and more rest time',
    actionPlanTitle: 'เก็บกวาด ล้างจาน หรือจัดบ้านด้วยกันวันละ 15 นาที',
    actionPlanTitleEn: 'Tidy up, do dishes, or organize home for 15 mins',
    miniHabitLabel: 'ช่วยกันเก็บของให้เข้าที่ 5 นาที',
    miniHabitLabelEn: 'Quick 5-min tidy-up together',
    miniHabitTarget: 5,
    dailyTarget: 15,
    totalTarget: 300,
    unit: 'นาที',
    unitEn: 'mins',
    horizon: 'month',
    frequency: 'daily',
    daysPerWeek: 7,
    suggestedReminderTime: '19:30',
  },
  {
    id: 'family-home-cooking',
    emoji: '🍳',
    dimension: 'relationships',
    title: 'ทำกับข้าวกินเองที่บ้าน 12 มื้อ',
    titleEn: 'Cook homemade meals together (12 meals)',
    vision: 'ได้ใช้เวลาอบอุ่นในครัว ประหยัดค่าใช้จ่าย และดูแลสุขภาพไปพร้อมกัน',
    visionEn: 'Enjoy warm kitchen time, save money, and eat healthier together',
    actionPlanTitle: 'ช่วยกันทำอาหารกินเองที่บ้านสัปดาห์ละ 3 มื้อ',
    actionPlanTitleEn: 'Cook & enjoy 3 homemade meals per week',
    miniHabitLabel: 'ทำเมนูง่ายๆ กินด้วยกัน 1 มื้อ',
    miniHabitLabelEn: 'Cook 1 simple meal together',
    miniHabitTarget: 1,
    dailyTarget: 1,
    totalTarget: 12,
    unit: 'มื้อ',
    unitEn: 'meals',
    horizon: 'month',
    frequency: 'custom_weekly',
    daysPerWeek: 3,
    suggestedReminderTime: '17:30',
  },
  {
    id: 'family-walk-talk',
    emoji: '🌿',
    dimension: 'mental',
    title: 'เดินเล่นพักสมองคุยกัน 20 นาที',
    titleEn: 'Evening walk & chat together 20 mins',
    vision: 'วางหน้าจอลงแล้วรับลมเย็นๆ ฟังเรื่องราวของกันและกันในแต่ละวัน',
    visionEn: 'Unplug from screens and listen to each other’s stories in the cool breeze',
    actionPlanTitle: 'ออกไปเดินเล่นหรือนั่งคุยผ่อนคลายด้วยกัน 20 นาที',
    actionPlanTitleEn: 'Unplug for a relaxing 20-min walk & chat',
    miniHabitLabel: 'นั่งคุยถามสารทุกข์สุกดิบ 5 นาที',
    miniHabitLabelEn: 'Warm 5-min evening check-in chat',
    miniHabitTarget: 5,
    dailyTarget: 20,
    totalTarget: 240,
    unit: 'นาที',
    unitEn: 'mins',
    horizon: 'month',
    frequency: 'custom_weekly',
    daysPerWeek: 3,
    suggestedReminderTime: '20:30',
  },
  {
    id: 'family-reading-club',
    emoji: '📖',
    dimension: 'growth',
    title: 'อ่านหนังสือหรือแชร์ไอเดียด้วยกัน 15 นาที',
    titleEn: 'Read or share ideas together 15 mins',
    vision: 'เติมความรู้และแรงบันดาลใจใหม่ๆ ให้เติบโตไปพร้อมกัน',
    visionEn: 'Fuel curiosity and fresh inspiration to grow together',
    actionPlanTitle: 'อ่านหนังสือแล้วเล่าสิ่งที่น่าสนใจให้กันฟัง 15 นาที',
    actionPlanTitleEn: 'Read & share one interesting takeaway for 15 mins',
    miniHabitLabel: 'แชร์เรื่องดีๆ ที่ได้เรียนรู้วันนี้ 5 นาที',
    miniHabitLabelEn: 'Share one fun thing learned today (5 mins)',
    miniHabitTarget: 5,
    dailyTarget: 15,
    totalTarget: 180,
    unit: 'นาที',
    unitEn: 'mins',
    horizon: 'month',
    frequency: 'custom_weekly',
    daysPerWeek: 3,
    suggestedReminderTime: '21:00',
  },
];

export interface SubEmotionOption {
  id: string;
  th: string;
  en: string;
}

export interface SubEmotionGroup {
  score: 1 | 2 | 3 | 4 | 5;
  promptTh: string;
  promptEn: string;
  panelBgClass: string;
  panelBorderClass: string;
  chipActiveClass: string;
  chipIdleClass: string;
  accentTextClass: string;
  options: SubEmotionOption[];
}

export const SUB_EMOTION_GROUPS: Record<1 | 2 | 3 | 4 | 5, SubEmotionGroup> = {
  5: {
    score: 5,
    promptTh: 'วันนี้มีเรื่องอะไรที่ทำให้ใจฟูบ้างคะ ลองเลือกความรู้สึกที่ใกล้เคียงดูนะคะ',
    promptEn: 'What made your heart feel bright today? Pick up to 3 feelings:',
    panelBgClass: 'bg-[#FFFBF0] dark:bg-[#241E12]',
    panelBorderClass: 'border-amber-300/60 dark:border-amber-500/35',
    chipActiveClass: 'bg-amber-500 text-white border-amber-500 shadow-xs',
    chipIdleClass: 'bg-white/90 dark:bg-white/8 text-amber-950 dark:text-amber-100 border-amber-300/60 dark:border-amber-400/25 hover:border-amber-500',
    accentTextClass: 'text-amber-800 dark:text-amber-300',
    options: [
      { id: 'เบิกบาน', th: 'เบิกบาน', en: 'Joyful' },
      { id: 'ภูมิใจ', th: 'ภูมิใจ', en: 'Proud' },
      { id: 'ตื่นเต้น', th: 'ตื่นเต้น', en: 'Excited' },
      { id: 'สนใจ', th: 'สนใจ', en: 'Curious' },
      { id: 'มีพลัง', th: 'มีพลัง', en: 'Energized' },
      { id: 'อบอุ่นใจ', th: 'อบอุ่นใจ', en: 'Heartwarmed' },
      { id: 'มองในแง่ดี', th: 'มองในแง่ดี', en: 'Optimistic' },
    ],
  },
  4: {
    score: 4,
    promptTh: 'ความสงบแบบไหนที่อยู่กับคุณในวันนี้?',
    promptEn: 'What kind of calm is with you today? Pick up to 3:',
    panelBgClass: 'bg-[#F2FAF5] dark:bg-[#14231B]',
    panelBorderClass: 'border-emerald-300/60 dark:border-emerald-500/35',
    chipActiveClass: 'bg-[#2F6B4F] text-white border-[#2F6B4F] shadow-xs',
    chipIdleClass: 'bg-white/90 dark:bg-white/8 text-emerald-950 dark:text-emerald-100 border-emerald-300/60 dark:border-emerald-400/25 hover:border-[#2F6B4F]',
    accentTextClass: 'text-[#2F6B4F] dark:text-[#7AC49D]',
    options: [
      { id: 'สันติสุข', th: 'สันติสุข', en: 'Peaceful' },
      { id: 'ผ่อนคลาย', th: 'ผ่อนคลาย', en: 'Relaxed' },
      { id: 'โล่งใจ', th: 'โล่งใจ', en: 'Relieved' },
      { id: 'เชื่อมั่น', th: 'เชื่อมั่น', en: 'Confident' },
      { id: 'ยอมรับ', th: 'ยอมรับ', en: 'Accepting' },
      { id: 'พึงพอใจ', th: 'พึงพอใจ', en: 'Content' },
      { id: 'ปลอดภัย', th: 'ปลอดภัย', en: 'Safe' },
    ],
  },
  3: {
    score: 3,
    promptTh: 'ในความเรียบง่ายวันนี้ มีความรู้สึกไหนแอบซ่อนอยู่ไหม?',
    promptEn: 'Inside today’s quiet pace, any subtle feelings underneath?',
    panelBgClass: 'bg-[#F3F8FC] dark:bg-[#152028]',
    panelBorderClass: 'border-sky-300/55 dark:border-sky-500/30',
    chipActiveClass: 'bg-sky-600 text-white border-sky-600 shadow-xs',
    chipIdleClass: 'bg-white/90 dark:bg-white/8 text-slate-800 dark:text-sky-100 border-sky-300/55 dark:border-sky-400/25 hover:border-sky-500',
    accentTextClass: 'text-sky-800 dark:text-sky-300',
    options: [
      { id: 'นิ่งสงบ', th: 'นิ่งสงบ', en: 'Still' },
      { id: 'เบื่อเล็กน้อย', th: 'เบื่อเล็กน้อย', en: 'A bit bored' },
      { id: 'ครุ่นคิด', th: 'ครุ่นคิด', en: 'Thoughtful' },
      { id: 'คาดการณ์', th: 'คาดการณ์', en: 'Anticipating' },
      { id: 'สับสนนิดหน่อย', th: 'สับสนนิดหน่อย', en: 'Slightly unsure' },
      { id: 'ปล่อยวาง', th: 'ปล่อยวาง', en: 'Letting go' },
    ],
  },
  2: {
    score: 2,
    promptTh: 'วันนี้หนักหนาใช่ไหมคะ... รู้สึกอย่างไรบ้างเล่าให้ฟังได้นะคะ',
    promptEn: 'Was today a bit heavy? Tell me what feels closest:',
    panelBgClass: 'bg-[#FAF5FC] dark:bg-[#201926]',
    panelBorderClass: 'border-purple-300/55 dark:border-purple-400/30',
    chipActiveClass: 'bg-purple-600 text-white border-purple-600 shadow-xs',
    chipIdleClass: 'bg-white/90 dark:bg-white/8 text-purple-950 dark:text-purple-100 border-purple-300/55 dark:border-purple-400/25 hover:border-purple-500',
    accentTextClass: 'text-purple-800 dark:text-purple-300',
    options: [
      { id: 'หมดไฟ', th: 'หมดไฟ', en: 'Burned out' },
      { id: 'กดดัน', th: 'กดดัน', en: 'Pressured' },
      { id: 'รำคาญ', th: 'รำคาญ', en: 'Irritated' },
      { id: 'หวั่นใจ', th: 'หวั่นใจ', en: 'Uneasy' },
      { id: 'ล้าทางใจ', th: 'ล้าทางใจ', en: 'Mentally drained' },
      { id: 'อ่อนแรง', th: 'อ่อนแรง', en: 'Exhausted' },
      { id: 'อยากพักเงียบๆ', th: 'อยากพักเงียบๆ', en: 'Need quiet rest' },
    ],
  },
  1: {
    score: 1,
    promptTh: 'ไม่เป็นไรเลยนะคะที่จะรู้สึกแบบนี้ ตอนนี้ใจกำลังรู้สึกแบบไหนอยู่คะ',
    promptEn: 'It is completely okay to feel this way. What is your heart carrying right now?',
    panelBgClass: 'bg-[#FDF4F6] dark:bg-[#24181D]',
    panelBorderClass: 'border-rose-300/55 dark:border-rose-400/30',
    chipActiveClass: 'bg-rose-600 text-white border-rose-600 shadow-xs',
    chipIdleClass: 'bg-white/90 dark:bg-white/8 text-rose-950 dark:text-rose-100 border-rose-300/55 dark:border-rose-400/25 hover:border-rose-500',
    accentTextClass: 'text-rose-800 dark:text-rose-300',
    options: [
      { id: 'หม่นหมอง', th: 'หม่นหมอง', en: 'Gloomy' },
      { id: 'เสียใจ', th: 'เสียใจ', en: 'Sad' },
      { id: 'กังวล', th: 'กังวล', en: 'Anxious' },
      { id: 'โกรธ', th: 'โกรธ', en: 'Angry' },
      { id: 'อึดอัด', th: 'อึดอัด', en: 'Suffocated' },
      { id: 'น้อยใจ', th: 'น้อยใจ', en: 'Hurt' },
      { id: 'โดดเดี่ยว', th: 'โดดเดี่ยว', en: 'Lonely' },
    ],
  },
};

export function formatSubEmotionLabel(id: string, language: AppLanguage): string {
  if (language !== 'en') return id;
  for (const group of Object.values(SUB_EMOTION_GROUPS)) {
    const found = group.options.find((o) => o.id === id || o.th === id);
    if (found) return found.en;
  }
  return id;
}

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
  titleEn: string;
  messageTh: string;
  messageEn: string;
  primaryLabelTh: string;
  primaryLabelEn: string;
  secondaryLabelTh: string;
  secondaryLabelEn: string;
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
      const miniTextTh =
        s.goal.miniHabitLabel || `${miniAmount.toLocaleString('th-TH')} ${s.goal.unit}`;
      const miniTextEn =
        s.goal.miniHabitLabel || `${miniAmount.toLocaleString('en-US')} ${s.goal.unit}`;
      return {
        kind: 'recovery',
        goal: s.goal,
        titleTh: 'พี่สาวแวะมาถามไถ่เบาๆ',
        titleEn: 'A gentle check-in from Saturday Sister',
        messageTh: `ช่วงนี้ยุ่งหรือเหนื่อยอยู่หรือเปล่า? ไม่เป็นไรเลยนะ ถ้า "${s.goal.actionPlanTitle || s.goal.title}" มันหนักไป วันนี้ลดเหลือแค่ ${miniTextTh} หรือจะพักก่อนก็ได้ พรุ่งนี้ค่อยมาเริ่มกันใหม่นะ`,
        messageEn: `Feeling busy or tired lately? That's completely okay. If "${s.goal.actionPlanTitle || s.goal.title}" feels heavy today, scale it down to just ${miniTextEn}, or take a rest day and start fresh tomorrow.`,
        primaryLabelTh: `โอเค เอาแค่ ${miniAmount.toLocaleString('th-TH')} ${s.goal.unit} พอ`,
        primaryLabelEn: `Okay, just ${miniAmount.toLocaleString('en-US')} ${s.goal.unit} today`,
        secondaryLabelTh: 'วันนี้ขอพักก่อนนะ',
        secondaryLabelEn: 'Take a rest day today',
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
        titleEn: 'This habit is becoming second nature',
        messageTh: `นิสัย "${s.goal.title}" เริ่มอยู่ตัวแล้วเนอะ (${s.activeDays} วันแล้ว) ตอนนี้อยากลองปักหมุดเป้าหมายใหญ่ขึ้นอีกนิดไหม? จะได้เห็นชัดขึ้นว่าเรากำลังเดินไปทางไหนกัน`,
        messageEn: `Your "${s.goal.title}" habit is really taking root (${s.activeDays} active days!). Ready to set a bigger long-term milestone so you can see how far you're growing?`,
        primaryLabelTh: 'ลองตั้งเป้าหมายดู',
        primaryLabelEn: 'Set a bigger milestone',
        secondaryLabelTh: 'ไว้ก่อนนะ ยังไม่รีบ',
        secondaryLabelEn: 'Not now, no rush',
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
        titleEn: 'One full week — well done!',
        messageTh: `ทำ "${s.goal.actionPlanTitle || s.goal.title}" มาครบสัปดาห์แล้วนะ เริ่มชินมือหรือยัง? ถ้าไหว ลองขยับเพิ่มขึ้นอีกนิดไหม หรือจะเอาเท่านี้ก่อนก็ได้นะ เอาที่สบายใจเลย`,
        messageEn: `You've kept up "${s.goal.actionPlanTitle || s.goal.title}" for a week! Feeling comfortable? You can nudge the target up slightly, or keep it right where it feels good.`,
        primaryLabelTh: 'ลองขยับเพิ่มอีกนิด',
        primaryLabelEn: 'Nudge target up slightly',
        secondaryLabelTh: 'เอาเท่านี้ก่อน กำลังสบาย',
        secondaryLabelEn: 'Keep current pace',
        miniAmount: getGoalMiniAmount(s.goal),
      };
    }
  }

  return null;
}

export function getGentleSisterCheckinFeedback(
  isMiniHabit: boolean,
  language: AppLanguage = 'th'
): string {
  return getWarmCheckinFeedback(isMiniHabit, language);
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

export function getGentleReminderMessage(
  actionLabel: string,
  hour: number,
  language: AppLanguage = 'th',
  tone: EmotionalTone = 'gentle'
): string {
  return getNonJudgmentalGoalNudge(actionLabel, hour, tone, language);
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
  'คลังของสะสม',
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
  'คลังของสะสม': 'Collections',
  'คอลเลกชัน & รีวิว': 'Collections',
  'Collection & Reviews': 'Collections',
};

export function normalizeVaultFolderName(folder?: string): string | undefined {
  if (!folder) return folder;
  const trimmed = folder.trim();
  if (!trimmed) return undefined;
  if (trimmed === 'สุขภาพและความดัน') return 'สุขภาพ';
  if (trimmed === 'คอลเลกชัน & รีวิว' || trimmed === 'Collection & Reviews') {
    return 'คลังของสะสม';
  }
  return trimmed;
}

export function getFolderLabel(folder: string, lang: AppLanguage): string {
  const normalized = normalizeVaultFolderName(folder) || folder;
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

export const SISTER_AVATAR_URL = SISTER_IMAGES.idle;

export const DEFAULT_JOURNAL_TAGS = [
  'สำคัญ',
  'งาน',
  'สุขภาพ',
  'การเงิน',
  'มื้ออาหาร',
  'สัตว์เลี้ยง',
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
  'สัตว์เลี้ยง': 'Pets',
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
  'บันทึกเสียง': 'Voice Note',
  'ไพ่ทาโรต์': 'Tarot',
  'ติดตามต่อ': 'Follow-up',
  'แผนสัปดาห์': 'Weekly Plan',
  'บันทึกก่อนนอน': 'Bedtime Note',
  'สุดสัปดาห์': 'Weekend',
  'ทั่วไป': 'General',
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

export const INCOME_CATEGORY_EN_LABELS: Record<string, string> = {
  'เงินเดือน / รายได้หลัก': 'Salary / Main Income',
  'รายได้เสริม / ฟรีแลนซ์': 'Side Income / Freelance',
  'ดอกเบี้ย / ปันผล': 'Interest / Dividends',
  'โบนัส / ของขวัญ': 'Bonus / Gift',
  'รายรับอื่นๆ': 'Other Income',
  'รายรับ': 'Income',
  'ออมเงิน': 'Savings',
  'เงินออม': 'Savings',
  'ค่าใช้จ่ายประจำวัน': 'Daily Expense',
  'ดูแลน้องแมว': 'Cat Care',
};

export function getFinanceCategoryLabel(category: string, lang: AppLanguage): string {
  if (lang !== 'en') return category;
  const exp = EXPENSE_CATEGORIES.find((c) => c.id === category || c.labelTh === category);
  if (exp) return exp.labelEn;
  return INCOME_CATEGORY_EN_LABELS[category] || category;
}

export function formatSleepQualityLabel(quality: string | undefined, lang: AppLanguage): string {
  if (!quality) return '';
  if (lang !== 'en') return quality;
  const map: Record<string, string> = {
    'ดีมาก': 'Great',
    'ดี': 'Good',
    'ปานกลาง': 'Fair',
    'พักผ่อนน้อย': 'Low Rest',
  };
  return map[quality.trim()] || quality;
}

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
  if (/แมว|ทรายแมว|อาหารเม็ด|อาหารเปียก|ขนมแมว|\bcat\b|\blitter\b|\bkibble\b/.test(combined)) {
    return 'ของน้องแมว';
  }
  if (/บิล|ค่าไฟ|ค่าน้ำ(?!มัน)|ค่าเน็ต|ค่าโทร|ค่าเช่า|ค่าบ้าน|\bbill\b|electric|utility/.test(combined)) {
    return 'บิลและค่าสาธารณูปโภค';
  }
  if (/น้ำยา|ผงซักฟอก|ปรับผ้านุ่ม|ล้างจาน|ซักผ้า|ทิชชู่|สบู่|แชมพู|ยาสีฟัน|ของใช้ในบ้าน|ถุงขยะ/.test(combined)) {
    return 'ของใช้ในบ้าน';
  }
  if (
    /เดินทาง|มอเตอร์ไซค์|มอไซค์|วินมอเตอร์ไซค์|วินมอไซค์|ค่าวิน|นั่งวิน|ขึ้นวิน|(?:^|\s)วิน(?:\s|$|\d)|แท็กซี่|ค่ารถ|น้ำมัน(?!พืช|หอย|งา)|รถเมล์|รถตู้|รถไฟฟ้า|ทางด่วน|ค่าจอดรถ|จอดรถ|\buber\b|\bgrab\b|\bbolt\b|\btaxi\b|\bbus\b|\btrain\b|\bbts\b|\bmrt\b|\bgas\b|\bfuel\b|\bparking\b|\btoll\b|\bsubway\b|\bmetro\b|transport|รถ/.test(
      combined
    )
  ) {
    return 'เดินทาง';
  }
  if (
    params.type === 'meal' ||
    /มื้อ|อาหาร|ข้าว|กาแฟ|ชา|ก๋วยเตี๋ยว|หมู|ไก่|สุกี้|ผลไม้|ขนม|นม|ปลา|กุ้ง|เนื้อ|ไข่|ส้มตำ|ชาบู|เค้ก|เบเกอรี่|ไอติม|ไอศกรีม|เครื่องดื่ม|น้ำ(?!มัน(?!พืช)|ยา)|\bmeal\b|\blunch\b|\bdinner\b|\bbreakfast\b|\bcoffee\b|\btea\b|\bdrink\b|\bwater\b|\bmilk\b|\bfood\b|\bcafe\b|\bfruit\b|\bsnack\b|\bnoodle\b|\bgrocer(?:y|ies)\b|\blatte\b|\bmatcha\b/.test(
      combined
    )
  ) {
    return 'อาหารและเครื่องดื่ม';
  }
  if (/สุขภาพ|ยา(?!สระผม|สีฟัน|ปรับผ้านุ่ม|ล้างจาน)|หมอ|คลินิก|โรงพยาบาล|ความดัน|วิตามิน|health|clinic|medicine/.test(combined)) {
    return 'สุขภาพ';
  }
  if (/บ้าน|\bhome\b|\bhouse\b/.test(combined)) return 'ของใช้ในบ้าน';
  if (/ซื้อ|ช้อป|เสื้อ|กางเกง|รองเท้า|กระเป๋า|\bshop\b/.test(combined)) return 'ช้อปปิ้ง';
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
  if (
    /ความดัน|ออกกำลัง|วิตามิน|เดิน|วิ่ง|โยคะ|หาหมอ|โรงพยาบาล|ยา|ป่วย|นอน|น้ำหนัก|สุขภาพ|ก้าว|health|doctor|workout|blood pressure/i.test(
      content
    )
  ) {
    tags.add('สุขภาพ');
  }
  if (/แมว|หมา|สุนัข|สัตว์เลี้ยง|ทรายแมว|อาหารเม็ด|อาบน้ำแมว|น้องเหมียว|กระต่าย|pet|cat|dog/i.test(content)) {
    tags.add('สัตว์เลี้ยง');
  }
  if (/ซื้อ|จ่าย|บาท|ราคา|โอน|ค่าไฟ|ค่าน้ำ|ค่าเน็ต|เงิน|ออม|บิล|รายรับ|รายจ่าย|baht|paid|spent|cost/i.test(content)) {
    tags.add('การเงิน');
  }
  if (/ประชุม|ส่งงาน|รายงาน|โปรเจกต์|ลูกค้า|ออฟฟิศ|work|meeting|project/i.test(content)) {
    tags.add('งาน');
  }
  if (/ครอบครัว|คุณแม่|คุณพ่อ|แม่|พ่อ|ลูก|แฟน|family/i.test(content)) {
    tags.add('ครอบครัว');
  }
  if (/ซักผ้า|ล้างจาน|ทำความสะอาด|กวาดบ้าน|ถูบ้าน|จัดบ้าน|งานบ้าน|chores/i.test(content)) {
    tags.add('บ้าน');
  }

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

// Calm 40+ Daily At-a-Glance Home Screen Hierarchy:
// 1. Daily Sister -> 2. Cat House & Compact Tarot/Crystal -> 3. Today's Goals Summary -> 4. Today's To-Do & Schedule (3-Tier Priority)
// Extra widgets (todayJournal, quickCheckin, healthConnect) hidden by default (still toggleable in Customize Home).
export const DEFAULT_DASHBOARD_WIDGETS: DashboardWidgetConfig[] = [
  { id: 'heroAssistant', visible: true },
  { id: 'catteryMini', visible: true },
  { id: 'quickHabits', visible: true },
  { id: 'todayFocus', visible: true },
  { id: 'todayJournal', visible: false },
  { id: 'quickCheckin', visible: false },
  { id: 'healthConnect', visible: false },
];

const LEGACY_DEFAULT_ORDER_V6 = 'heroAssistant,catteryMini,quickHabits,todayJournal,todayFocus,quickCheckin,healthConnect';
const LEGACY_DEFAULT_ORDER_V5 = 'heroAssistant,catteryMini,quickHabits,todayJournal,todayFocus,quickCheckin,healthConnect';
const LEGACY_DEFAULT_ORDER_V4 = 'heroAssistant,todayJournal,todayFocus,quickHabits,catteryMini,quickCheckin,healthConnect';
const LEGACY_DEFAULT_ORDER_V3 = 'heroAssistant,todayFocus,quickHabits,catteryMini,quickCheckin,healthConnect';
const LEGACY_DEFAULT_ORDER_V2 = 'heroAssistant,quickHabits,todayFocus,catteryMini,quickCheckin,healthConnect';
const LEGACY_DEFAULT_ORDER_V1 = 'catteryMini,heroAssistant,quickHabits,todayFocus,healthConnect,quickCheckin';
const LEGACY_DEFAULT_ORDER_V0 = 'catteryMini,heroAssistant,quickHabits,todayFocus,quickCheckin';

export function normalizeDashboardWidgets(
  raw?: DashboardWidgetConfig[] | null
): DashboardWidgetConfig[] {
  const validIds = new Set(DEFAULT_DASHBOARD_WIDGETS.map((w) => w.id));
  const seen = new Set<DashboardWidgetId>();
  const existing: DashboardWidgetConfig[] = [];
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (item && validIds.has(item.id) && !seen.has(item.id)) {
        seen.add(item.id);
        existing.push({ id: item.id, visible: Boolean(item.visible) });
      }
    }
  }
  if (existing.length === 0) {
    return DEFAULT_DASHBOARD_WIDGETS.map((w) => ({ ...w }));
  }
  // Smoothly upgrade untouched legacy default configs to the Daily At-a-Glance Home screen
  const existingSig = existing.map((w) => w.id).join(',');
  const isPriorV6Untouched =
    existingSig === LEGACY_DEFAULT_ORDER_V6 &&
    existing
      .filter((w) => w.visible)
      .map((w) => w.id)
      .join(',') === 'heroAssistant,catteryMini,quickHabits';
  if (
    isPriorV6Untouched ||
    (existing.every((w) => w.visible) &&
      (existingSig === LEGACY_DEFAULT_ORDER_V5 ||
        existingSig === LEGACY_DEFAULT_ORDER_V4 ||
        existingSig === LEGACY_DEFAULT_ORDER_V3 ||
        existingSig === LEGACY_DEFAULT_ORDER_V2 ||
        existingSig === LEGACY_DEFAULT_ORDER_V1 ||
        existingSig === LEGACY_DEFAULT_ORDER_V0))
  ) {
    return DEFAULT_DASHBOARD_WIDGETS.map((w) => ({ ...w }));
  }
  const result = [...existing];
  for (const def of DEFAULT_DASHBOARD_WIDGETS) {
    if (!seen.has(def.id)) {
      result.push({ ...def });
    }
  }
  return result;
}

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
    th: 'To-Do List & งานที่ค้างวันนี้',
    en: 'To-Do List',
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
    th: 'เป้าหมาย & อารมณ์ประจำวัน',
    en: 'Goals & Daily Mood',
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
    descTh: 'สรุปโบนัสพิเศษจากแมวซีเคร็ตที่คุณปลดล็อกแล้ว',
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
  unlockReasonTh: string;
  unlockReasonEn: string;
  buffTh: string;
  buffEn: string;
  buffShortTh: string;
  buffShortEn: string;
  accentHex: string;
  baseCoat: CatCoat;
  dimension: LifeDimension;
  isFamilyCoop?: boolean;
  isProGift?: boolean;
}

export const SECRET_CATS: SecretCatMeta[] = [
  {
    id: 'secret_crystal',
    nameTh: 'น้องคริสตัล',
    nameEn: 'Crystal',
    breedTh: 'น้องคริสตัล (Crystal Cat)',
    breedEn: 'Crystal Cat',
    titleTh: 'ของขวัญสุดพิเศษสำหรับผู้ใช้ Cattery Pro',
    titleEn: 'Exclusive Gift for Cattery Pro Members',
    hintTh: 'ปลดล็อกอัตโนมัติทันทีเป็นของขวัญเมื่ออัปเกรดเป็น Cattery Pro',
    hintEn: 'Automatically unlocked immediately as a gift when you upgrade to Cattery Pro',
    unlockReasonTh: 'ปลดล็อกเป็นของขวัญพิเศษจากการอัปเกรดเป็น Cattery Pro',
    unlockReasonEn: 'Unlocked as an exclusive gift for upgrading to Cattery Pro',
    buffTh: 'สกิล Pro: ช่วยเพิ่มโบนัสแต้มความผูกพันให้น้องแมวทุกตัวในบ้าน +10%',
    buffEn: 'Pro Skill: +10% bonus Bond Points for every companion cat in your house',
    buffShortTh: '+10% แต้มความผูกพันแมวทุกตัว',
    buffShortEn: '+10% Cat Bond',
    accentHex: '#67B7DC',
    baseCoat: 'white_cream',
    dimension: 'growth',
    isProGift: true,
  },
  {
    id: 'secret_harmony',
    nameTh: 'น้องซากุระ',
    nameEn: 'Sakura',
    breedTh: 'แมวซากุระ (Sakura Cat)',
    breedEn: 'Sakura Cat',
    titleTh: 'ผู้พิทักษ์สมดุลทั้ง 6 มิติชีวิต',
    titleEn: 'Guardian of 6-Dimension Balance',
    hintTh: 'จะปรากฏตัวเมื่อคุณพิชิตเป้าหมายเข้า Hall of Fame ได้ครบทั้ง 6 มิติชีวิต',
    hintEn: 'Appears when you graduate at least 1 goal into Hall of Fame across all 6 life dimensions',
    unlockReasonTh: 'ปลดล็อกจากการพิชิตเป้าหมายเข้า Hall of Fame ครบทั้ง 6 มิติชีวิต',
    unlockReasonEn: 'Unlocked by graduating a goal into Hall of Fame across all 6 life dimensions',
    buffTh: 'สกิล: ช่วยเพิ่มแต้มความผูกพันให้เพื่อนแมวในห้อง +5%',
    buffEn: 'Skill: +5% bonus Bond Points for all companion cats in the house',
    buffShortTh: '+5% แต้มความผูกพันแมวทุกตัว',
    buffShortEn: '+5% Cat Bond',
    accentHex: '#E07AA0',
    baseCoat: 'white_cream',
    dimension: 'mental',
  },
  {
    id: 'secret_phoenix',
    nameTh: 'น้องเมนคูน',
    nameEn: 'Maine Coon',
    breedTh: 'เมนคูน (Maine Coon)',
    breedEn: 'Maine Coon',
    titleTh: 'เจ้าเหมียวขนฟูแห่งการลุกขึ้นสู้อีกครั้ง',
    titleEn: 'Majestic Spirit of Resilient Comebacks',
    hintTh: 'จะมาหาผู้ที่ไม่ยอมแพ้ และกลับมาดูแลเป้าหมายที่เคยหยุดชะงักจนสมบูรณ์อีกครั้ง',
    hintEn: 'Arrives for those who never give up and complete a paused, renewed, or runaway cat goal',
    unlockReasonTh: 'ปลดล็อกจากการกลับมาปรับเป้าหมายหรือตามน้องแมวกลับบ้านจนทำสำเร็จครบ 100%',
    unlockReasonEn: 'Unlocked by reviving a scaled goal or bringing a runaway cat home to 100% completion',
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
    nameTh: 'น้องสฟิงซ์',
    nameEn: 'Sphynx',
    breedTh: 'สฟิงซ์ (Sphynx)',
    breedEn: 'Sphynx Cat',
    titleTh: 'คู่หูพยากรณ์และบันทึกใจก่อนนอน',
    titleEn: 'Companion of Tarot & Night Reflection',
    hintTh: 'หลงใหลในคำทำนายของพี่สาวประจำวัน และการสำรวจใจตัวเองก่อนนอนครบ 14 วัน',
    hintEn: 'Drawn to Daily Sister tarot readings and 14 days of bedtime mood reflections',
    unlockReasonTh: 'ปลดล็อกจากการเปิดไพ่ทาโรต์ประจำวันและบันทึกอารมณ์/ใจก่อนนอนครบ 14 วัน',
    unlockReasonEn: 'Unlocked by drawing daily tarot and logging 14 days of mood or bedtime reflections',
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
    nameTh: 'น้องกวักนำโชค',
    nameEn: 'Maneki-Neko',
    breedTh: 'กวักนำโชค (Maneki-Neko)',
    breedEn: 'Lucky Maneki-Neko',
    titleTh: 'เหมียวเรียกทรัพย์ผู้รักวินัยการออม',
    titleEn: 'Lucky Fortune Keeper of Mindful Spending',
    hintTh: 'ชื่นชอบคนมีวินัยทางการเงินที่พิชิตวันงดช้อปปิ้ง (No Spending Day) ครบ 10 วัน',
    hintEn: 'Loves mindful savers who complete 10 No Spending Days',
    unlockReasonTh: 'ปลดล็อกจากการพิชิตวันงดช้อปปิ้ง (No Spending Day) ครบ 10 วัน',
    unlockReasonEn: 'Unlocked by completing 10 No Spending Days',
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
    nameTh: 'น้องดำลึกลับ',
    nameEn: 'Black Cat',
    breedTh: 'แมวดำลึกลับ (Black Cat)',
    breedEn: 'Mystic Black Cat',
    titleTh: 'เหมียวลึกลับที่ตกหลุมรักมืออุ่นๆ',
    titleEn: 'Velvet Midnight Cat Who Adores Gentle Pets',
    hintTh: 'จะแอบย่องออกมาเล่นด้วย เมื่อคุณกดลูบหัวน้องแมวในห้องนั่งเล่นครบ 100 ครั้ง',
    hintEn: 'Sneaks out to play after you pet cats in the living room 100 times',
    unlockReasonTh: 'ปลดล็อกจากการลูบหัวน้องแมวในบ้านครบ 100 ครั้ง',
    unlockReasonEn: 'Unlocked by petting your cats 100 times at home',
    buffTh: 'สกิล: เพิ่มโบนัสความสุขและความสนิท +15% ทุกครั้งที่ลูบหัวน้องแมว',
    buffEn: 'Skill: +15% happiness & bonding boost whenever you pet any cat',
    buffShortTh: '+15% ลูบหัวแฮปปี้',
    buffShortEn: '+15% Petting',
    accentHex: '#3A3E4A',
    baseCoat: 'tuxedo',
    dimension: 'relationships',
  },
  {
    id: 'secret_harmony_twins',
    nameTh: 'น้องสีสวาด',
    nameEn: 'Korat',
    breedTh: 'โคราช / สีสวาด (Korat)',
    breedEn: 'Korat Cat',
    titleTh: 'เหมียวมงคลคู่สายใยบ้าน 7 วันติด',
    titleEn: 'Auspicious Guardian of 7-Day Family Harmony',
    hintTh: 'ปลดล็อกเมื่อสมาชิกในบ้านช่วยกันทำเป้าหมายครอบครัวครบตามเป้าต่อเนื่อง 7 วัน',
    hintEn: 'Unlocks when your family keeps up co-op goal check-ins for 7 consecutive days',
    unlockReasonTh: 'ปลดล็อกจากการช่วยกันทำเป้าหมายครอบครัวต่อเนื่องครบ 7 วัน',
    unlockReasonEn: 'Unlocked by completing family co-op goals for 7 consecutive days',
    buffTh: 'สกิลครอบครัว: เพิ่มโบนัสขนมส่วนกลาง +20% เมื่อทำเป้าหมายครอบครัวสำเร็จ',
    buffEn: 'Family Skill: +20% Shared Treats bonus when completing family goals',
    buffShortTh: '+20% ขนมส่วนกลาง',
    buffShortEn: '+20% Shared Treats',
    accentHex: '#6BAE75',
    baseCoat: 'white_cream',
    dimension: 'relationships',
    isFamilyCoop: true,
  },
  {
    id: 'secret_cozy_homemaker',
    nameTh: 'น้องครีมขนมปัง',
    nameEn: 'Pastry Cream Cat',
    breedTh: 'แมวครีมขนมปัง (Pastry Cream)',
    breedEn: 'Pastry Cream Cat',
    titleTh: 'เจ้าเหมียวขนมปังอุ่นๆ ผู้ช่วยดูแลบ้าน',
    titleEn: 'Warm Pastry Keeper of a Cozy Home',
    hintTh: 'ปลดล็อกเมื่อช่วยกันสะสมเป้าหมายหมวดงานบ้าน/ดูแลบ้านครบ 15 ครั้ง',
    hintEn: 'Unlocks when your family completes 15 household or home-care check-ins together',
    unlockReasonTh: 'ปลดล็อกจากการช่วยกันเช็กอินเป้าหมายหมวดงานบ้าน/ดูแลบ้านครบ 15 ครั้ง',
    unlockReasonEn: 'Unlocked by completing 15 family household & home-care check-ins',
    buffTh: 'สกิลครอบครัว: ชะลอความหิวของน้องแมวทั้งบ้านลง 20%',
    buffEn: 'Family Skill: 20% slower hunger decay for every cat at home',
    buffShortTh: 'หิวช้าลง 20%',
    buffShortEn: '-20% Hunger',
    accentHex: '#D98A6C',
    baseCoat: 'ginger',
    dimension: 'mental',
    isFamilyCoop: true,
  },
  {
    id: 'secret_active_buddy',
    nameTh: 'น้องมันช์กิ้น',
    nameEn: 'Munchkin',
    breedTh: 'มันช์กิ้น (Munchkin)',
    breedEn: 'Munchkin Cat',
    titleTh: 'เจ้าเหมียวขาสั้นสายลุยคู่หูออกกำลังกาย',
    titleEn: 'Energetic Short-Legged Partner for Walks & Workouts',
    hintTh: 'ปลดล็อกเมื่อสะสมเป้าหมายออกกำลังกาย/เดินวิ่งร่วมกันครบ 10 ครั้ง',
    hintEn: 'Unlocks when your family logs 10 shared exercise or walking check-ins together',
    unlockReasonTh: 'ปลดล็อกจากการช่วยกันเช็กอินเป้าหมายออกกำลังกาย/เดินวิ่งครบ 10 ครั้ง',
    unlockReasonEn: 'Unlocked by completing 10 family exercise or walking check-ins',
    buffTh: 'สกิลครอบครัว: เพิ่มอาหารแมวโบนัส +10% ทุกครั้งที่เช็กอินเป้าหมาย',
    buffEn: 'Family Skill: +10% bonus cat food whenever you log goal progress',
    buffShortTh: '+10% อาหารแมว',
    buffShortEn: '+10% Food',
    accentHex: '#4E94C4',
    baseCoat: 'grey_blue',
    dimension: 'physical',
    isFamilyCoop: true,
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

/** Total bonding XP required to reach Bonding Lv.10 (MAX) for Secret Cats (9 * 60 XP). */
export const SECRET_CAT_MAX_BONDING_XP = 540;

/**
 * Maps a Secret Cat's bondingXp (0..540) onto the exact same 0..100 growth percentage
 * used by `getCatAgeStageFromProgress` so Secret Cats start as kittens (0% -> 0.70x)
 * and grow smoothly into Junior (0.85x) and Adult (1.00x + crown at 100%).
 */
export function getSecretCatGrowthProgressPercent(bondingXp = 0): number {
  const safeXp = Number.isFinite(Number(bondingXp)) ? Math.max(0, Number(bondingXp)) : 0;
  return Math.min(100, Math.max(0, Math.round((safeXp / SECRET_CAT_MAX_BONDING_XP) * 100)));
}

export interface CatCoatMeta {
  id: CatCoat;
  dimension: LifeDimension;
  nameTh: string;
  nameEn: string;
  breedTh: string;
  breedEn: string;
  appearanceTh: string;
  appearanceEn: string;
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
  // === WORK (งาน) ===
  tuxedo: {
    id: 'tuxedo',
    dimension: 'work',
    nameTh: 'แมวทักซิโด้',
    nameEn: 'Tuxedo',
    breedTh: 'ทักซิโด้',
    breedEn: 'Tuxedo',
    appearanceTh: 'ขนสีดำ-ขาวคล้ายชุดทักซิโด้ มาดเนี้ยบ',
    appearanceEn: 'Sleek black-and-white tuxedo coat',
    defaultNameTh: 'โอเลี้ยง',
    defaultNameEn: 'Oreo',
    taglineTh: 'มาดเนี้ยบตั้งใจทำงาน ประจำเป้าหมายด้านงาน',
    taglineEn: 'Sharp & focused partner for Work goals',
    baseHex: '#2F3338',
    patchHex: '#FFFFFF',
    patch2Hex: '#1C1F23',
    collarHex: '#C26D27',
  },
  brown_tabby: {
    id: 'brown_tabby',
    dimension: 'work',
    nameTh: 'แมวลายสลิด',
    nameEn: 'Brown Tabby',
    breedTh: 'ลายสลิด',
    breedEn: 'Brown Tabby',
    appearanceTh: 'ขนลายสลิดสีน้ำตาลอบอุ่น ลายเสือคลาสสิก',
    appearanceEn: 'Warm brown classic tabby stripes',
    defaultNameTh: 'ชาไทย',
    defaultNameEn: 'Chai',
    taglineTh: 'ขยันสม่ำเสมอ มีวินัย ประจำเป้าหมายด้านงาน',
    taglineEn: 'Steady & dependable buddy for Work goals',
    baseHex: '#B6895B',
    patchHex: '#634328',
    patch2Hex: '#F3E4CE',
    collarHex: '#C26D27',
  },
  scottish_fold: {
    id: 'scottish_fold',
    dimension: 'work',
    nameTh: 'แมวสก็อตติชโฟลด์',
    nameEn: 'Scottish Fold',
    breedTh: 'สก็อตติชโฟลด์',
    breedEn: 'Scottish Fold',
    appearanceTh: 'ขนสีเทาเงินหนานุ่ม หูพับกลมน่ารัก',
    appearanceEn: 'Plush silver-grey coat with signature folded ears',
    defaultNameTh: 'โมจิ',
    defaultNameEn: 'Mochi',
    taglineTh: 'หูพับสุขุม ช่างคิดวางแผน ประจำเป้าหมายด้านงาน',
    taglineEn: 'Calm folded-ear planner for Work goals',
    baseHex: '#B8C2CC',
    patchHex: '#83919F',
    patch2Hex: '#EEF2F6',
    collarHex: '#C26D27',
  },

  // === FINANCE (การเงิน) ===
  siamese: {
    id: 'siamese',
    dimension: 'finance',
    nameTh: 'แมววิเชียรมาศ',
    nameEn: 'Siamese',
    breedTh: 'วิเชียรมาศ',
    breedEn: 'Siamese',
    appearanceTh: 'ขนสีครีมแต้มสีน้ำตาลเข้ม 9 จุด ตาสีฟ้าสดใส',
    appearanceEn: 'Cream coat with dark seal points and sapphire eyes',
    defaultNameTh: 'ถุงทอง',
    defaultNameEn: 'Milo',
    taglineTh: 'แมวมงคลคู่ทรัพย์ ประจำเป้าหมายการเงิน',
    taglineEn: 'Royal auspicious companion for Finance goals',
    baseHex: '#F3E7D3',
    patchHex: '#5C4638',
    patch2Hex: '#75AEE3',
    collarHex: '#7B4FA3',
  },
  ginger: {
    id: 'ginger',
    dimension: 'finance',
    nameTh: 'แมวส้ม',
    nameEn: 'Ginger Cat',
    breedTh: 'แมวส้ม',
    breedEn: 'Ginger Cat',
    appearanceTh: 'ขนสีส้มทองอุ่น พุงกลมนำโชค',
    appearanceEn: 'Warm golden-orange tabby coat with a cozy belly',
    defaultNameTh: 'ไข่ตุ๋น',
    defaultNameEn: 'Marmalade',
    taglineTh: 'แมวส้มพุงอุ่นกวักโชค ประจำเป้าหมายการเงิน',
    taglineEn: 'Chubby lucky ginger buddy for Finance goals',
    baseHex: '#F4A656',
    patchHex: '#CF732A',
    patch2Hex: '#FFF6E8',
    collarHex: '#7B4FA3',
  },
  white_cream: {
    id: 'white_cream',
    dimension: 'finance',
    nameTh: 'แมวขาวมณี',
    nameEn: 'Khao Manee',
    breedTh: 'ขาวมณี',
    breedEn: 'Khao Manee',
    appearanceTh: 'ขนสีขาวสะอาด ตาเพชรสองสี (ฟ้า-เหลืองอำพัน)',
    appearanceEn: 'Pure snow-white coat with odd diamond eyes (blue & amber)',
    defaultNameTh: 'กะทิ',
    defaultNameEn: 'Pearl',
    taglineTh: 'ขาวสะอาดตาเพชรสองสี เรียกโชคลาภด้านการเงิน',
    taglineEn: 'Diamond-eyed lucky Khao Manee for Finance goals',
    baseHex: '#FCF9F2',
    patchHex: '#F3DFC8',
    patch2Hex: '#67B0DE',
    collarHex: '#7B4FA3',
  },

  // === RELATIONSHIPS (ความสัมพันธ์) ===
  calico: {
    id: 'calico',
    dimension: 'relationships',
    nameTh: 'แมวสามสี',
    nameEn: 'Calico',
    breedTh: 'แมวสามสี',
    breedEn: 'Calico',
    appearanceTh: 'ขนสามสีขาว-ส้ม-ดำ ลวดลายสดใสไม่ซ้ำใคร',
    appearanceEn: 'Vibrant tri-color white, orange, and black patches',
    defaultNameTh: 'ขนมผิง',
    defaultNameEn: 'Peaches',
    taglineTh: 'สดใสขี้อ้อน สร้างความอบอุ่นให้เป้าหมายความสัมพันธ์',
    taglineEn: 'Warm-hearted companion for Relationship goals',
    baseHex: '#FFFDF8',
    patchHex: '#EC8F47',
    patch2Hex: '#373230',
    collarHex: '#C44D6D',
  },
  ragdoll: {
    id: 'ragdoll',
    dimension: 'relationships',
    nameTh: 'แมวแร็กดอลล์',
    nameEn: 'Ragdoll',
    breedTh: 'แร็กดอลล์',
    breedEn: 'Ragdoll',
    appearanceTh: 'ขนยาวฟูนุ่มสีขาว-เทา ตาสีฟ้าละมุน',
    appearanceEn: 'Silky fluffy coat with soft blue eyes',
    defaultNameTh: 'ปุยฝ้าย',
    defaultNameEn: 'Cotton',
    taglineTh: 'ขนฟูตาสีฟ้า ขี้อ้อนติดคน ประจำเป้าหมายความสัมพันธ์',
    taglineEn: 'Cuddly blue-eyed Ragdoll for Relationship goals',
    baseHex: '#FAF7F2',
    patchHex: '#7D8A99',
    patch2Hex: '#63A8E0',
    collarHex: '#C44D6D',
  },
  birman: {
    id: 'birman',
    dimension: 'relationships',
    nameTh: 'แมวเบอร์แมน',
    nameEn: 'Birman',
    breedTh: 'เบอร์แมน',
    breedEn: 'Birman',
    appearanceTh: 'ขนลายจุดสีครีม-คาราเมล พร้อมถุงเท้าสีขาวสะอาด',
    appearanceEn: 'Cream-point silky coat with pure white paws',
    defaultNameTh: 'นมสด',
    defaultNameEn: 'Latte',
    taglineTh: 'อ่อนโยนถุงเท้าขาว ประจำเป้าหมายความสัมพันธ์',
    taglineEn: 'Gentle white-gloved Birman for Relationship goals',
    baseHex: '#FCF6EA',
    patchHex: '#C99562',
    patch2Hex: '#FFFFFF',
    collarHex: '#C44D6D',
  },

  // === SELF-GROWTH (การพัฒนาตัวเอง) ===
  bombay: {
    id: 'bombay',
    dimension: 'growth',
    nameTh: 'แมวบอมเบย์',
    nameEn: 'Bombay',
    breedTh: 'บอมเบย์',
    breedEn: 'Bombay',
    appearanceTh: 'ขนสีดำเงางามดุจกำมะหยี่ ตาสีทองสุกใส',
    appearanceEn: 'Glossy jet-black coat with bright golden eyes',
    defaultNameTh: 'เฉาก๊วย',
    defaultNameEn: 'Shadow',
    taglineTh: 'ดำเงางามตาสีทองฉลาดเฉลียว ประจำการพัฒนาตัวเอง',
    taglineEn: 'Clever glossy black cat for Self-Growth goals',
    baseHex: '#23242B',
    patchHex: '#15161B',
    patch2Hex: '#F4BC33',
    collarHex: '#35699E',
  },
  russian_blue: {
    id: 'russian_blue',
    dimension: 'growth',
    nameTh: 'แมวรัสเซียนบลู',
    nameEn: 'Russian Blue',
    breedTh: 'รัสเซียนบลู',
    breedEn: 'Russian Blue',
    appearanceTh: 'ขนสีเทาเงินเหลือบเงา ตาสีเขียวมรกต',
    appearanceEn: 'Shimmering silver-blue plush coat with emerald eyes',
    defaultNameTh: 'มัทฉะ',
    defaultNameEn: 'Matcha',
    taglineTh: 'ขนเงินเงาตาสีมรกต ช่างเรียนรู้ ประจำการพัฒนาตัวเอง',
    taglineEn: 'Elegant emerald-eyed scholar for Self-Growth goals',
    baseHex: '#738599',
    patchHex: '#55677A',
    patch2Hex: '#43B574',
    collarHex: '#35699E',
  },
  bengal: {
    id: 'bengal',
    dimension: 'growth',
    nameTh: 'แมวเบงกอล',
    nameEn: 'Bengal',
    breedTh: 'เบงกอล',
    breedEn: 'Bengal',
    appearanceTh: 'ขนสีทองลายจุดเสือดาวสง่างาม',
    appearanceEn: 'Golden spotted leopard-like rosette coat',
    defaultNameTh: 'ปังปิ้ง',
    defaultNameEn: 'Leo',
    taglineTh: 'ลายจุดเสือดาวใฝ่รู้ชอบผจญภัย ประจำการพัฒนาตัวเอง',
    taglineEn: 'Curious spotted explorer for Self-Growth goals',
    baseHex: '#E5A852',
    patchHex: '#6F421D',
    patch2Hex: '#FFF1D6',
    collarHex: '#35699E',
  },

  // === PHYSICAL HEALTH (สุขภาพกาย) ===
  cow_cat: {
    id: 'cow_cat',
    dimension: 'physical',
    nameTh: 'แมวลายวัว',
    nameEn: 'Cow Cat',
    breedTh: 'แมวลายวัว',
    breedEn: 'Cow Cat',
    appearanceTh: 'ขนลายวัวสีขาว-ดำตัดกันชัด ขี้เล่นพลังงานล้น',
    appearanceEn: 'Playful black-and-white cow-spotted coat',
    defaultNameTh: 'บัวลอย',
    defaultNameEn: 'Boba',
    taglineTh: 'ซุกซนพลังงานล้นเหลือ ชวนขยับตัวด้านสุขภาพกาย',
    taglineEn: 'Playful energetic buddy for Physical Health goals',
    baseHex: '#FFFFFF',
    patchHex: '#2C2E33',
    patch2Hex: '#F2F4F7',
    collarHex: '#D19A15',
  },
  abyssinian: {
    id: 'abyssinian',
    dimension: 'physical',
    nameTh: 'แมวอะบิสซิเนียน',
    nameEn: 'Abyssinian',
    breedTh: 'อะบิสซิเนียน',
    breedEn: 'Abyssinian',
    appearanceTh: 'ขนสีน้ำตาลแดงเงางาม รูปร่างเพรียวปราดเปรียว',
    appearanceEn: 'Ruddy reddish-brown ticked coat with an athletic build',
    defaultNameTh: 'ทับทิม',
    defaultNameEn: 'Cinnamon',
    taglineTh: 'ปราดเปรียวว่องไว ประจำเป้าหมายสุขภาพกาย',
    taglineEn: 'Agile & athletic runner for Physical Health goals',
    baseHex: '#C96A3B',
    patchHex: '#8C3F1E',
    patch2Hex: '#F8DFC4',
    collarHex: '#D19A15',
  },
  turkish_angora: {
    id: 'turkish_angora',
    dimension: 'physical',
    nameTh: 'แมวเตอร์กิชแองโกร่า',
    nameEn: 'Turkish Angora',
    breedTh: 'เตอร์กิชแองโกร่า',
    breedEn: 'Turkish Angora',
    appearanceTh: 'ขนสีขาวนุ่มสลวย หางฟูพลิ้วไหวสง่างาม',
    appearanceEn: 'Silky pure-white coat with a long fluffy plume tail',
    defaultNameTh: 'เต้าหู้',
    defaultNameEn: 'Tofu',
    taglineTh: 'ขนขาวหางฟูพลิ้วไหว ชอบกระโดดเล่นด้านสุขภาพกาย',
    taglineEn: 'Graceful fluffy-tailed jumper for Physical Health goals',
    baseHex: '#FFFFFF',
    patchHex: '#F2F5F8',
    patch2Hex: '#7BC0E3',
    collarHex: '#D19A15',
  },

  // === MENTAL WELLNESS (สุขภาพใจ) ===
  grey_blue: {
    id: 'grey_blue',
    dimension: 'mental',
    nameTh: 'แมวบริติชช็อตแฮร์',
    nameEn: 'British Shorthair',
    breedTh: 'บริติชช็อตแฮร์',
    breedEn: 'British Shorthair',
    appearanceTh: 'ขนสีเทาหนานุ่ม แก้มกลมอ่อนโยนน่ากอด',
    appearanceEn: 'Dense plush blue-grey coat with round chubby cheeks',
    defaultNameTh: 'หมอก',
    defaultNameEn: 'Misty',
    taglineTh: 'แก้มกลมอ่อนโยน สงบใจ ประจำเป้าหมายสุขภาพใจ',
    taglineEn: 'Plush peaceful companion for Mental Wellness goals',
    baseHex: '#8E9EAD',
    patchHex: '#6F7F8E',
    patch2Hex: '#DCE3EA',
    collarHex: '#2F6B4F',
  },
  havana_brown: {
    id: 'havana_brown',
    dimension: 'mental',
    nameTh: 'แมวฮาวานาบราวน์',
    nameEn: 'Havana Brown',
    breedTh: 'ฮาวานาบราวน์',
    breedEn: 'Havana Brown',
    appearanceTh: 'ขนสีน้ำตาลช็อกโกแลตเนียนเงา ตาสีเขียวอ่อนโยน',
    appearanceEn: 'Rich chocolate-brown coat with warm green eyes',
    defaultNameTh: 'โกโก้',
    defaultNameEn: 'Cocoa',
    taglineTh: 'สีช็อกโกแลตอุ่นใจ ตาสีเขียวอ่อนโยน ประจำสุขภาพใจ',
    taglineEn: 'Warm chocolate comfort cat for Mental Wellness goals',
    baseHex: '#6F4834',
    patchHex: '#4E3021',
    patch2Hex: '#D8B9A3',
    collarHex: '#2F6B4F',
  },
  tortoiseshell: {
    id: 'tortoiseshell',
    dimension: 'mental',
    nameTh: 'แมวลายกระดองเต่า',
    nameEn: 'Tortoiseshell',
    breedTh: 'ลายกระดองเต่า',
    breedEn: 'Tortoiseshell',
    appearanceTh: 'ขนลายกระดองเต่าสีดำ-ส้ม-ทองผสมผสานอย่างมีเอกลักษณ์',
    appearanceEn: 'Cozy marbled black, amber, and gold tortoiseshell coat',
    defaultNameTh: 'น้ำตาล',
    defaultNameEn: 'Caramel',
    taglineTh: 'ลวดลายเอกลักษณ์อบอุ่นใจ ประจำเป้าหมายสุขภาพใจ',
    taglineEn: 'Unique cozy marbled tortie for Mental Wellness goals',
    baseHex: '#3A2F2C',
    patchHex: '#DE8233',
    patch2Hex: '#F5C469',
    collarHex: '#2F6B4F',
  },
};

export const ALL_CAT_COATS: CatCoat[] = Object.keys(CAT_COATS) as CatCoat[];

export const CUTE_CAT_NAMES_TH: string[] = [
  'ถุงทอง',
  'กะทิ',
  'โมจิ',
  'เฉาก๊วย',
  'ชาไทย',
  'โอเลี้ยง',
  'ไข่ตุ๋น',
  'ขนมผิง',
  'นมสด',
  'มัทฉะ',
  'ปังปิ้ง',
  'บัวลอย',
  'ข้าวต้ม',
  'ถั่วแดง',
  'โกโก้',
  'น้ำตาล',
  'ทับทิม',
  'ข้าวเหนียว',
  'ชานม',
  'ปุยฝ้าย',
  'ลูกชิ้น',
  'มะลิ',
  'ส้มโอ',
  'มังคุด',
  'เต้าหู้',
  'พุดดิ้ง',
  'คุกกี้',
  'มาการอง',
  'ลอดช่อง',
  'สาคู',
  'สังขยา',
  'ข้าวปั้น',
  'ป๊อปคอร์น',
  'กาแฟ',
  'เนยสด',
  'ไข่มุก',
];

export const CUTE_CAT_NAMES_EN: string[] = [
  'Mochi',
  'Matcha',
  'Latte',
  'Boba',
  'Pudding',
  'Cookie',
  'Tofu',
  'Sesame',
  'Waffle',
  'Biscuit',
  'Peanut',
  'Honey',
  'Cinnamon',
  'Pumpkin',
  'Noodle',
  'Cocoa',
  'Caramel',
  'Peach',
  'Yuzu',
  'Miso',
  'Dumpling',
  'Bento',
  'Truffle',
  'Olive',
  'Maple',
  'Clover',
  'Muffin',
  'Chai',
  'Oreo',
  'Pearl',
];

export function getCatCoatMeta(coat?: string): CatCoatMeta {
  if (coat && coat in CAT_COATS) {
    return CAT_COATS[coat as CatCoat];
  }
  return CAT_COATS.calico;
}

/**
 * Single source of truth for a cat's life dimension.
 * Every non-secret breed belongs strictly to one canonical dimension in CAT_COATS.
 */
export function getCanonicalCatDimension(cat: {
  coat: CatCoat;
  dimension: LifeDimension;
  isSecret?: boolean;
}): LifeDimension {
  if (cat.isSecret) return cat.dimension;
  return CAT_COATS[cat.coat]?.dimension ?? cat.dimension;
}

/**
 * Guarantees a cat coat belongs to the requested life dimension.
 * Falls back to the dimension's canonical default breed when mismatched or absent.
 */
export function resolveCatCoatForDimension(
  dimension: LifeDimension,
  preferredCoat?: string
): CatCoat {
  if (
    preferredCoat &&
    preferredCoat in CAT_COATS &&
    CAT_COATS[preferredCoat as CatCoat].dimension === dimension
  ) {
    return preferredCoat as CatCoat;
  }
  return DIMENSION_MAP[dimension]?.defaultCatCoat || 'grey_blue';
}

export function pickUniqueCatName(
  existingNames: string[],
  language: AppLanguage = 'th'
): string {
  const pool = language === 'en' ? CUTE_CAT_NAMES_EN : CUTE_CAT_NAMES_TH;
  const normalize = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .replace(/^น้อง/, '')
      .replace(/^คุณ/, '');
  const used = new Set(existingNames.filter(Boolean).map(normalize));
  const available = pool.filter((name) => !used.has(normalize(name)));
  if (available.length > 0) {
    return available[Math.floor(Math.random() * available.length)];
  }
  const base = pool[Math.floor(Math.random() * pool.length)];
  for (let i = 2; i <= 99; i += 1) {
    const candidate = `${base} ${i}`;
    if (!used.has(normalize(candidate))) return candidate;
  }
  return `${base} ✨`;
}

/**
 * Picks a diverse breed from the 3 signature breeds of a life dimension,
 * favoring breeds that are least used (or unused) among existing cats.
 */
export function pickDiverseCatCoat(
  dimension: LifeDimension,
  existingCoats: CatCoat[] = [],
  excludeCoat?: CatCoat
): CatCoat {
  const dimCoats = DIMENSION_MAP[dimension]?.catCoats || ['calico', 'ginger', 'tuxedo'];
  const candidates = excludeCoat
    ? dimCoats.filter((c) => c !== excludeCoat)
    : [...dimCoats];
  const pool = candidates.length > 0 ? candidates : [...dimCoats];
  const counts = new Map<CatCoat, number>();
  pool.forEach((c) => counts.set(c, 0));
  existingCoats.forEach((c) => {
    if (counts.has(c)) counts.set(c, (counts.get(c) || 0) + 1);
  });
  let minCount = Infinity;
  counts.forEach((n) => {
    if (n < minCount) minCount = n;
  });
  const leastUsed = pool.filter((c) => (counts.get(c) || 0) === minCount);
  return leastUsed[Math.floor(Math.random() * leastUsed.length)] || pool[0];
}

/**
 * Rolls a fresh random breed different from currentCoat.
 * When preferDimension is given and includeAllBreeds is false, rolls among that dimension's 3 breeds;
 * otherwise rolls across all 18 breeds.
 */
export function rollRandomCatCoat(
  currentCoat: CatCoat,
  dimension?: LifeDimension,
  includeAllBreeds = true
): CatCoat {
  const source: CatCoat[] =
    !includeAllBreeds && dimension && DIMENSION_MAP[dimension]
      ? [...DIMENSION_MAP[dimension].catCoats]
      : ALL_CAT_COATS;
  const filtered = source.filter((c) => c !== currentCoat);
  const pool = filtered.length > 0 ? filtered : ALL_CAT_COATS;
  return pool[Math.floor(Math.random() * pool.length)];
}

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

export const DEFAULT_CAT_BODY_SCORE = 50;
export const CAT_SLIM_BODY_THRESHOLD = 30;
export const CAT_CHUBBY_BODY_THRESHOLD = 75;

export type CatBodyCondition = 'slim' | 'healthy' | 'chubby';
export type CatAgeStageId = 'kitten' | 'junior' | 'adult';

export interface CatAgeStageInfo {
  id: CatAgeStageId;
  scale: number;
  labelTh: string;
  labelEn: string;
  rangeLabel: string;
  hasCrown: boolean;
  progressPercent: number;
}

export function getGoalProgressPercent(goal?: Pick<Goal, 'currentProgress' | 'totalTarget'> | null): number {
  if (!goal || !goal.totalTarget || goal.totalTarget <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round(((goal.currentProgress || 0) / goal.totalTarget) * 100)));
}

export function getCatAgeStageFromProgress(progressPercent = 0): CatAgeStageInfo {
  const pct = Math.min(100, Math.max(0, Math.round(Number.isFinite(progressPercent) ? progressPercent : 0)));
  if (pct <= 33) {
    return {
      id: 'kitten',
      scale: 0.7,
      labelTh: 'วัยลูกแมว',
      labelEn: 'Kitten',
      rangeLabel: '0–33%',
      hasCrown: false,
      progressPercent: pct,
    };
  }
  if (pct <= 79) {
    return {
      id: 'junior',
      scale: 0.85,
      labelTh: 'วัยแมวรุ่น',
      labelEn: 'Junior Cat',
      rangeLabel: '34–79%',
      hasCrown: false,
      progressPercent: pct,
    };
  }
  return {
    id: 'adult',
    scale: 1.0,
    labelTh: 'วัยแมวโตเต็มวัย',
    labelEn: 'Adult Cat',
    rangeLabel: '80–100%',
    hasCrown: pct >= 100,
    progressPercent: pct,
  };
}

/** True when a goal has already reached 100% progress or been concluded/archived. */
export function isGoalAlreadyCompleted(
  goal?: Pick<Goal, 'currentProgress' | 'totalTarget' | 'trackingEnded' | 'completedAt' | 'completionOutcome'> | null
): boolean {
  if (!goal) return false;
  if (goal.trackingEnded || goal.completedAt || goal.completionOutcome) return true;
  return getGoalProgressPercent(goal) >= 100;
}

/**
 * True when an active non-secret cat is still in Stage 1 (ระยะ 1/4, xp < 100).
 * Newly unlocked Stage 1 kittens must never inherit an old 100%-completed goal.
 */
export function isNewlyAdoptedStageOneCat(cat?: CompanionCat | null): boolean {
  if (!cat || cat.isSecret || cat.inHallOfFame || cat.archivedRetired) return false;
  return getCatStageFromXp(cat.xp) === 1;
}

/**
 * Resolves the valid linked Goal for a companion cat, enforcing:
 * 1) No active Stage 1 cat (ระยะ 1/4) may be bound to an already-100%-completed goal.
 * 2) Strict 1 Goal = 1 Cat ownership (no second cat may share a goal already cared for by another cat).
 */
export function resolveValidLinkedGoalForCat(
  cat: CompanionCat | null | undefined,
  goals: Goal[],
  allCats?: CompanionCat[]
): Goal | undefined {
  if (!cat || cat.isSecret) return undefined;
  const trimmedGoalId = typeof cat.goalId === 'string' ? cat.goalId.trim() : '';
  if (!trimmedGoalId) return undefined;

  const matched = goals.find((g) => g.id === trimmedGoalId);
  if (!matched) return undefined;

  // Newly unlocked brand-new Stage 1 kittens (never progressed, not runaway) should not inherit
  // an already formally concluded/archived goal from the past. Active live goals (even at 100%
  // waiting for renew/Hall of Fame) and runaway cats MUST always retain their linked goal.
  const isGoalConcluded = Boolean(
    matched.trackingEnded || matched.completedAt || matched.completionOutcome
  );
  if (
    isNewlyAdoptedStageOneCat(cat) &&
    !cat.isRunaway &&
    (cat.xp || 0) === 0 &&
    !cat.lastProgressAt &&
    isGoalConcluded
  ) {
    return undefined;
  }

  // Enforce 1 Goal = 1 Cat (canonical owner keeps the goal; newer/lower-XP duplicates do not)
  if (allCats && allCats.length > 1) {
    const owners = allCats.filter((other) => !other.isSecret && other.goalId === matched.id);
    if (owners.length > 1) {
      const canonicalOwner = [...owners].sort((a, b) => {
        if (Boolean(a.inHallOfFame) !== Boolean(b.inHallOfFame)) return a.inHallOfFame ? -1 : 1;
        if (b.xp !== a.xp) return b.xp - a.xp;
        const aTime = a.createdAt || '';
        const bTime = b.createdAt || '';
        if (aTime !== bTime) return aTime.localeCompare(bTime);
        return 0;
      })[0];
      if (canonicalOwner && canonicalOwner.id !== cat.id) {
        return undefined;
      }
    }
  }

  return matched;
}

/**
 * Returns the canonical growth progress percentage (0..100) that determines a cat's age stage & sprite scale.
 * - Secret cats grow via their bonding XP (`0%` Kitten -> `34%` Junior -> `80%` Adult -> `100%` Crown).
 * - Hall of Fame / retired cats keep their final completion percentage.
 * - Unlinked active cats (or newly adopted Stage 1 cats unbound from old 100% goals) ALWAYS return `0` (วัยลูกแมว).
 */
export function getEffectiveCatGoalProgressPercent(
  cat: CompanionCat | null | undefined,
  goals: Goal[],
  allCats?: CompanionCat[]
): number | undefined {
  if (!cat) return undefined;
  if (cat.isSecret) {
    return getSecretCatGrowthProgressPercent(cat.bondingXp ?? 0);
  }
  if (cat.inHallOfFame || cat.archivedRetired) {
    if (typeof cat.hallOfFameFinalPct === 'number' && Number.isFinite(cat.hallOfFameFinalPct)) {
      return Math.min(100, Math.max(0, Math.round(cat.hallOfFameFinalPct)));
    }
    const hofGoal = cat.goalId ? goals.find((g) => g.id === cat.goalId) : undefined;
    return hofGoal ? getGoalProgressPercent(hofGoal) : 100;
  }
  const validGoal = resolveValidLinkedGoalForCat(cat, goals, allCats);
  if (!validGoal) return 0;
  return getGoalProgressPercent(validGoal);
}

/**
 * Returns unfinished (< 100% & not ended/completed) goals that currently have NO companion cat caring for them.
 * Sorted with 0% brand-new goals first, then newest createdAt.
 */
export function getAvailableUnassignedGoalsForCat(
  goals: Goal[],
  allCats: CompanionCat[],
  excludeCatId?: string
): Goal[] {
  const claimedGoalIds = new Set(
    allCats
      .filter((c) => !c.isSecret && c.id !== excludeCatId && typeof c.goalId === 'string' && c.goalId.trim())
      .map((c) => c.goalId.trim())
  );
  return goals
    .filter((g) => !isGoalAlreadyCompleted(g) && !claimedGoalIds.has(g.id))
    .sort((a, b) => {
      const aZero = getGoalProgressPercent(a) === 0 ? 0 : 1;
      const bZero = getGoalProgressPercent(b) === 0 ? 0 : 1;
      if (aZero !== bZero) return aZero - bZero;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
}

export function getCatBodyScore(cat: CompanionCat): number {
  if (cat.isSecret) return DEFAULT_CAT_BODY_SCORE;
  if (typeof cat.bodyScore === 'number' && Number.isFinite(cat.bodyScore)) {
    return Math.min(100, Math.max(0, Math.round(cat.bodyScore)));
  }
  if (cat.fullness <= 25) return 24;
  if ((cat.overfedScore ?? 0) >= 1 || cat.fullness >= 85) {
    return Math.min(100, Math.round(78 + (cat.overfedScore ?? 0) * 4));
  }
  return DEFAULT_CAT_BODY_SCORE;
}

export function getCatBodyCondition(cat: CompanionCat): CatBodyCondition {
  if (!cat.unlocked || cat.isSecret) return 'healthy';
  const score = getCatBodyScore(cat);
  if (score < CAT_SLIM_BODY_THRESHOLD) return 'slim';
  if (score > CAT_CHUBBY_BODY_THRESHOLD) return 'chubby';
  return 'healthy';
}

export function getCatBodyConditionLabel(condition: CatBodyCondition, isEn: boolean): string {
  if (condition === 'slim') return isEn ? 'Thin & Hungry' : 'ผอมโซ';
  if (condition === 'chubby') return isEn ? 'Chubby' : 'อ้วนกลม';
  return isEn ? 'Healthy Fit' : 'หุ่นสมส่วน';
}

export function isCatChubby(cat: CompanionCat): boolean {
  if (!cat.unlocked || cat.isRunaway || cat.isSecret) return false;
  return getCatBodyScore(cat) > CAT_CHUBBY_BODY_THRESHOLD;
}

/**
 * Continuous plumpness factor (-0.5 thin .. 0 balanced .. 1.5 very round/chubby)
 * synced with bodyScore (<30 slim, 30..75 healthy, >75 chubby).
 */
export function getCatPlumpness(cat: CompanionCat, isThin = false): number {
  if (!cat.unlocked || cat.isRunaway || cat.isSecret) return 0;
  const score = getCatBodyScore(cat);
  if (isThin || score < CAT_SLIM_BODY_THRESHOLD) return -0.5;
  if (score > CAT_CHUBBY_BODY_THRESHOLD) {
    const excessRatio = (score - CAT_CHUBBY_BODY_THRESHOLD) / (100 - CAT_CHUBBY_BODY_THRESHOLD);
    return Math.round((0.8 + excessRatio * 0.7) * 100) / 100;
  }
  const healthyRatio = (score - CAT_SLIM_BODY_THRESHOLD) / (CAT_CHUBBY_BODY_THRESHOLD - CAT_SLIM_BODY_THRESHOLD);
  return Math.round(healthyRatio * 0.45 * 100) / 100;
}

export function getCatBodyLabel(
  plumpness: number,
  isThin: boolean,
  isEn: boolean
): string {
  if (isThin || plumpness < 0) return isEn ? 'Thin & Hungry' : 'ผอมโซ';
  if (plumpness >= 1.15) return isEn ? 'Super Chubby' : 'อ้วนกลมตุ้ยนุ้ย';
  if (plumpness >= 0.75) return isEn ? 'Chubby' : 'อ้วนกลม';
  return isEn ? 'Healthy Fit' : 'หุ่นสมส่วน';
}

/** Unlock Cozy Bedroom (2nd scene) when user has 6 or more unlocked personal cats */
export const CAT_BEDROOM_UNLOCK_THRESHOLD = 6;
/** Unlock Private Cat Garden (3rd scene) when user has 12 or more unlocked personal cats */
export const CAT_GARDEN_UNLOCK_THRESHOLD = 12;
/** Unlock Study Room (4th scene) when user has 18 or more unlocked personal cats */
export const CAT_STUDY_UNLOCK_THRESHOLD = 18;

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

export function getCatCareStatus(
  cat: CompanionCat,
  todayKey = formatLocalDateKey(),
  options?: {
    isRestDay?: boolean;
    dailyLogs?: Record<string, { restDay?: boolean }>;
  }
): CatCareStatus {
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
  const rawDaysSinceCare = getDaysBetweenDateKeys(latestCare, todayKey);
  let restDaysCount = 0;
  if (options?.dailyLogs) {
    for (const [dKey, log] of Object.entries(options.dailyLogs)) {
      if (log?.restDay && dKey > latestCare && dKey <= todayKey) {
        restDaysCount += 1;
      }
    }
  }
  const daysSinceCare = Math.max(0, rawDaysSinceCare - restDaysCount);
  const isRunaway = Boolean(cat.isRunaway);
  const isRestDayActive = Boolean(options?.isRestDay || options?.dailyLogs?.[todayKey]?.restDay);
  const bodyScore = getCatBodyScore(cat);
  const isThin =
    !isRunaway &&
    !isRestDayActive &&
    (bodyScore < CAT_SLIM_BODY_THRESHOLD || cat.fullness <= 28 || daysSinceCare >= 4);
  const isWarningBeforeRunaway =
    !isRunaway && !isRestDayActive && (daysSinceCare >= 4 || cat.fullness <= 25);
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
  todayKey = getLogicalTodayKey(),
  options?: { isRestDay?: boolean; dailyLogs?: Record<string, DailyTrackerLog> }
): HallOfFameEligibility {
  const progressPct =
    goal.totalTarget > 0
      ? Math.min(100, Math.round((goal.currentProgress / goal.totalTarget) * 100))
      : 0;
  const meetsProgress = progressPct >= HALL_OF_FAME_MIN_PCT;
  const care = cat ? getCatCareStatus(cat, todayKey, options) : null;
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
    reasonsTh.push('น้องแมวยังไม่ได้ถูกปลดล็อกจากการเริ่มลงมือทำ');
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
      'เครียดหรือเหนื่อยเลยเปิดแอปช้อปปิ้งคลายเครียด',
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
      'ปิดแจ้งเตือนโปรโมชั่นแอปช้อปปิ้ง',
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

export interface LuckyStoneMeta {
  nameTh: string;
  nameEn: string;
  meaningTh: string;
  meaningEn: string;
  gemHex: string;
}

export const LUCKY_STONE_BY_DAY: Record<number, LuckyStoneMeta> = {
  0: {
    nameTh: 'ซันสโตน (Sunstone)',
    nameEn: 'Sunstone',
    meaningTh: 'เติมความอบอุ่นและความมั่นใจเบาๆ',
    meaningEn: 'Gentle warmth and quiet confidence',
    gemHex: '#E07A3F',
  },
  1: {
    nameTh: 'มูนสโตน (Moonstone)',
    nameEn: 'Moonstone',
    meaningTh: 'ปลอบประโลมใจให้สงบและอ่อนโยน',
    meaningEn: 'Calm intuition and soft emotional balance',
    gemHex: '#8FB2D9',
  },
  2: {
    nameTh: 'โรสควอตซ์ (Rose Quartz)',
    nameEn: 'Rose Quartz',
    meaningTh: 'โอบกอดตัวเองด้วยความเมตตา',
    meaningEn: 'Self-kindness and gentle heart energy',
    gemHex: '#E59BB1',
  },
  3: {
    nameTh: 'หยกเขียว (Green Jade)',
    nameEn: 'Green Jade',
    meaningTh: 'สมดุล ราบรื่น และสบายใจ',
    meaningEn: 'Harmony, ease, and steady flow',
    gemHex: '#4E9A6E',
  },
  4: {
    nameTh: 'ซิทริน (Citrine)',
    nameEn: 'Citrine',
    meaningTh: 'เปิดรับความสดใสและพลังบวก',
    meaningEn: 'Sunny clarity and uplifting focus',
    gemHex: '#D9A136',
  },
  5: {
    nameTh: 'อะความารีน (Aquamarine)',
    nameEn: 'Aquamarine',
    meaningTh: 'ผ่อนคลายความล้าเหมือนสายน้ำเย็น',
    meaningEn: 'Refreshing calm and clear breath',
    gemHex: '#5CA9BE',
  },
  6: {
    nameTh: 'อะเมทิสต์ (Amethyst)',
    nameEn: 'Amethyst',
    meaningTh: 'พักใจให้สงบและนอนหลับสบาย',
    meaningEn: 'Deep serenity and restful mind',
    gemHex: '#8B6BB8',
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
export function getJournalDayDate(now: Date = new Date(), cutoffHour?: number): Date {
  if (typeof cutoffHour === 'number') {
    const d = new Date(now);
    if (d.getHours() < cutoffHour) {
      d.setDate(d.getDate() - 1);
    }
    return d;
  }
  return getLogicalTodayDate(undefined, now);
}

export function getJournalDateKey(now: Date = new Date(), cutoffHour?: number): string {
  if (typeof cutoffHour === 'number') {
    return formatLocalDateKey(getJournalDayDate(now, cutoffHour));
  }
  return getLogicalTodayKey(undefined, now);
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
  hasSeenTutorial?: boolean;
}): AppState {
  return {
    hasCompletedFirstGoal: false,
    hasSeenTutorial: options?.hasSeenTutorial ?? true,
    firstActiveDate: new Date().toISOString(),
    userName: options?.language === 'en' ? 'You' : 'คุณ',
    goals: [],
    cats: [],
    foodUnits: 0,
    weeklyBonusKeys: [],
    bujoEntries: [],
    dailyLogs: {},
    transactions: [],
    calendarEvents: [],
    hiddenGoogleEventIds: [],
    emailAccounts: [],
    shoppingList: [],
    todoList: [],
    privacy: {
      biometricEnabled: false,
      pinEnabled: false,
      hideFinancialAmounts: false,
      localOnlyMode: true,
    },
    customTopics: ['ทั่วไป', 'งาน', 'สุขภาพ', 'การเงิน', 'ความสัมพันธ์', 'ไอเดีย', 'ความฝัน', 'มื้ออาหาร'],
    customFolders: [...DEFAULT_NOTION_FOLDERS],
    customTags: [...DEFAULT_JOURNAL_TAGS],
    customActivities: [],
    ownedCatRoomItems: [],
    placedCatRoomItems: [],
    placedParkItems: [],
    routineReminders: [],
    points: 0,
    sharedTreats: 0,
    totalCatPets: 0,
    theme: options?.theme || 'light',
    language: options?.language || 'th',
    accentTheme: options?.accentTheme || 'forest',
    dashboardConfig: DEFAULT_DASHBOARD_WIDGETS.map((w) => ({ ...w })),
    goalsConfig: DEFAULT_GOALS_SECTIONS.map((s) => ({ ...s })),
    plannerConfig: DEFAULT_PLANNER_SECTIONS.map((s) => ({ ...s })),
    catteryConfig: DEFAULT_CATTERY_SECTIONS.map((s) => ({ ...s })),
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
    familyRoomId: undefined,
    familyInviteCode: undefined,
    localFamilyRoom: null,
    guestUserId: undefined,
    cloudSyncEnabled: false,
    cloudAccountEmail: undefined,
    lastCloudSyncAt: undefined,
    timePeriodSchedule: { ...DEFAULT_TIME_PERIOD_SCHEDULE },
    customDayStart: { ...DEFAULT_CUSTOM_DAY_START },
  };
}

export function createInitialAppState(): AppState {
  return createEmptyAppState({
    language: 'th',
    theme: 'light',
    accentTheme: 'forest',
    hasSeenTutorial: false,
  });
}
