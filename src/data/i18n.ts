import type { AppLanguage, DashboardWidgetId } from '../types/journal';

export interface Translations {
  navDashboard: string;
  navGoals: string;
  navPlanner: string;
  navCats: string;
  navSettings: string;
  navPrivacyShort: string;
  assistantToday: string;
  talkToAssistant: string;
  dailyTarot: string;
  summaryPeriodLabel: string;
  periodDay: string;
  periodWeek: string;
  periodMonth: string;
  periodYear: string;
  searchNotesShortcut: string;
  activeDimensionsTitle: string;
  addOtherDimGoal: string;
  viewAll: string;
  moodColorTitle: string;
  dailyTrackerTitle: string;
  addGoalBtn: string;
  catHouseTitle: string;
  feedTreatBtn: string;
  collectFoodBtn: string;
  enterCatHouseBtn: string;
  financeTitle: string;
  addFinanceBtn: string;
  savingLabel: string;
  expenseLabel: string;
  incomeLabel: string;
  remindersTitle: string;
  manageNotesBtn: string;
  calendarEmailTitle: string;
  syncBtn: string;
  tarotTitle: string;
  weatherTitle: string;
  auspiciousColorsTitle: string;
  goalsPageTitle: string;
  goalsCreateBtn: string;
  shareGoalBtn: string;
  shareCatBtn: string;
  settingsTitle: string;
  shoppingListTitle: string;
  tutorialBtn: string;
  saveBtn: string;
  savedToast: string;
}

const TH: Translations = {
  navDashboard: 'หน้าหลัก',
  navGoals: 'เป้าหมาย',
  navPlanner: 'สมุดบันทึก',
  navCats: 'บ้านแมว',
  navSettings: 'ตั้งค่า & ส่วนตัว',
  navPrivacyShort: 'ตั้งค่า',
  assistantToday: 'ผู้ช่วยวันนี้',
  talkToAssistant: 'คุยกับผู้ช่วยตอนนี้',
  dailyTarot: 'ไพ่ประจำวัน',
  summaryPeriodLabel: 'ช่วงสรุปผล:',
  periodDay: 'วันนี้',
  periodWeek: 'สัปดาห์นี้',
  periodMonth: 'เดือนนี้',
  periodYear: 'ปีนี้',
  searchNotesShortcut: 'ค้นหาโน้ตย้อนหลัง & โฟลเดอร์',
  activeDimensionsTitle: 'เป้าหมายที่กำลังดูแล',
  addOtherDimGoal: 'เพิ่มเป้ามิติอื่น',
  viewAll: 'ทั้งหมด',
  moodColorTitle: 'สีอารมณ์',
  dailyTrackerTitle: 'Daily Tracker วันนี้',
  addGoalBtn: 'เพิ่มเป้า',
  catHouseTitle: 'บ้านแมว',
  feedTreatBtn: 'ป้อนขนม',
  collectFoodBtn: 'เก็บอาหาร',
  enterCatHouseBtn: 'เข้าบ้านแมว',
  financeTitle: 'การเงิน',
  addFinanceBtn: 'จดเพิ่ม',
  savingLabel: 'ออมสะสม',
  expenseLabel: 'รายจ่าย',
  incomeLabel: 'รายรับ',
  remindersTitle: 'เตือนความจำ',
  manageNotesBtn: 'จัดการโน้ต',
  calendarEmailTitle: 'ปฏิทินและอีเมล',
  syncBtn: 'ซิงค์',
  tarotTitle: 'ไพ่ประจำวัน',
  weatherTitle: 'อากาศวันนี้',
  auspiciousColorsTitle: 'สีมงคลประจำวัน',
  goalsPageTitle: 'เป้าหมายและ Action Plan',
  goalsCreateBtn: 'สร้างเป้าหมายใหม่',
  shareGoalBtn: 'แชร์ความสำเร็จ',
  shareCatBtn: 'แชร์ภาพน้องแมว',
  settingsTitle: 'การตั้งค่าและความปลอดภัย',
  shoppingListTitle: 'รายการซื้อของ',
  tutorialBtn: 'คู่มือการใช้งาน',
  saveBtn: 'บันทึก',
  savedToast: 'บันทึกเรียบร้อยแล้ว',
};

const EN: Translations = {
  navDashboard: 'Dashboard',
  navGoals: 'Goals',
  navPlanner: 'Journal',
  navCats: 'Cat Home',
  navSettings: 'Settings',
  navPrivacyShort: 'Settings',
  assistantToday: 'Assistant',
  talkToAssistant: 'Open Assistant',
  dailyTarot: 'Daily Tarot',
  summaryPeriodLabel: 'Period:',
  periodDay: 'Today',
  periodWeek: 'This Week',
  periodMonth: 'This Month',
  periodYear: 'This Year',
  searchNotesShortcut: 'Search Notes & Folders',
  activeDimensionsTitle: 'Active Goal Dimensions',
  addOtherDimGoal: 'Add Dimension',
  viewAll: 'View All',
  moodColorTitle: 'Mood Colors',
  dailyTrackerTitle: "Today's Trackers",
  addGoalBtn: 'New Goal',
  catHouseTitle: 'Cat Home',
  feedTreatBtn: 'Feed Treat',
  collectFoodBtn: 'Get Food',
  enterCatHouseBtn: 'Visit Cats',
  financeTitle: 'Finance',
  addFinanceBtn: 'Log Tx',
  savingLabel: 'Saved',
  expenseLabel: 'Expense',
  incomeLabel: 'Income',
  remindersTitle: 'Reminders',
  manageNotesBtn: 'Manage Notes',
  calendarEmailTitle: 'Calendar & Email',
  syncBtn: 'Sync',
  tarotTitle: 'Daily Tarot',
  weatherTitle: "Today's Weather",
  auspiciousColorsTitle: 'Lucky Colors',
  goalsPageTitle: 'Goals & Action Plans',
  goalsCreateBtn: 'Create New Goal',
  shareGoalBtn: 'Share Milestone',
  shareCatBtn: 'Share Cat Card',
  settingsTitle: 'Settings & Privacy',
  shoppingListTitle: 'Shopping List',
  tutorialBtn: 'App Guide',
  saveBtn: 'Save',
  savedToast: 'Saved successfully',
};

export function getT(lang: AppLanguage): Translations {
  return lang === 'en' ? EN : TH;
}

export const WIDGET_LABELS: Record<DashboardWidgetId, { th: string; en: string; descTh: string; descEn: string }> = {
  weather: {
    th: 'อากาศวันนี้ (ซิงค์สด)',
    en: "Today's Weather",
    descTh: 'อุณหภูมิ สภาพอากาศ และความชื้นปัจจุบัน',
    descEn: 'Live temperature, condition, and humidity',
  },
  auspiciousColors: {
    th: 'สีมงคลประจำวัน',
    en: 'Auspicious Colors',
    descTh: 'สีเสริมการงาน การเงิน ความรัก และสีที่ควรเลี่ยงวันนี้',
    descEn: 'Daily lucky colors for work, wealth, love, and avoid',
  },
  tarot: {
    th: 'ไพ่ทาโรต์ประจำวัน (78 ใบ)',
    en: 'Daily Tarot Card',
    descTh: 'แตะเพื่อเปิดการ์ดไพ่ Saturday Sister ประจำวันทันที',
    descEn: 'Tap to draw your daily card from the 78-card deck',
  },
  mood: {
    th: 'อารมณ์และกิจกรรมประจำวัน',
    en: 'Mood & Activities',
    descTh: 'สีอารมณ์พร้อมอีโมจิน่ารักและกิจกรรมประจำวันแบบ Daylio',
    descEn: 'Emoji mood tracker and daily activity summary',
  },
  dailyTrackers: {
    th: 'ความคืบหน้าเป้าหมายวันนี้',
    en: "Today's Goal Progress",
    descTh: 'แสดงผลเป้าหมายวันนี้ แตะที่รายการเพื่อเปิดรายละเอียดและบันทึกยอด',
    descEn: 'View goal progress; tap any goal to open details and log progress',
  },
  reminders: {
    th: 'โน้ตเตือนความจำที่ตั้งไว้',
    en: 'Note Reminders',
    descTh: 'รายการโน้ตที่เปิดแจ้งเตือนตามวัน-เวลา',
    descEn: 'Scheduled note notifications',
  },
  calendarEmail: {
    th: 'ปฏิทินและอีเมลที่เชื่อมต่อ',
    en: 'Calendar & Email',
    descTh: 'สรุปกิจกรรมวันนี้และบัญชีงาน/ส่วนตัว',
    descEn: 'Today schedule & connected email accounts',
  },
  cats: {
    th: 'บ้านแมวคู่ใจ (Tamagotchi)',
    en: 'Cat Companion Room',
    descTh: 'แสดงน้องแมวทุกตัวที่มี พร้อมสถานะอาหารเฉพาะตัว',
    descEn: 'All companion cats with goal-specific food status',
  },
  finance: {
    th: 'สรุปการเงิน (ออม / รับ / จ่าย)',
    en: 'Finance Summary',
    descTh: 'ยอดเงินออม รายรับ และรายจ่ายตามช่วงเวลา',
    descEn: 'Savings, income, and expense summary by period',
  },
  weeklyInsights: {
    th: 'กราฟวิเคราะห์ Weekly Insights',
    en: 'Weekly Insights Charts',
    descTh: 'กราฟแนวโน้มอารมณ์ นิสัย และเป้าหมายรายสัปดาห์',
    descEn: 'Recharts analytics for weekly habits & mood',
  },
  dimensions: {
    th: 'ภาพรวมมิติชีวิตที่มีเป้าหมาย',
    en: 'Active Goal Dimensions',
    descTh: 'วงกลมความคืบหน้าของแต่ละมิติที่มีเป้าหมายแล้ว',
    descEn: 'Progress rings for dimensions with active goals',
  },
  milestones: {
    th: 'Milestones & เหรียญความสำเร็จ',
    en: 'Milestones & Badges',
    descTh: 'ติดตามสถิติต่อเนื่อง 10 วัน เหรียญปลดล็อคแมว และความสำเร็จระยะยาว',
    descEn: 'Track streaks, cat unlocks, and long-term achievement badges',
  },
};
