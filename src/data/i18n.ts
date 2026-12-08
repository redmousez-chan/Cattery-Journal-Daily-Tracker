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
  syncBtn: 'ซิงก์',
  tarotTitle: 'ไพ่ประจำวัน',
  weatherTitle: 'อากาศวันนี้',
  auspiciousColorsTitle: 'สีมงคลประจำวัน',
  goalsPageTitle: 'เป้าหมายและ Action Plan',
  goalsCreateBtn: 'สร้างเป้าหมายใหม่',
  shareGoalBtn: 'แชร์ความสำเร็จ',
  shareCatBtn: 'แชร์ภาพน้องแมว',
  settingsTitle: 'การตั้งค่าแอป',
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
  settingsTitle: 'App Settings',
  shoppingListTitle: 'Shopping List',
  tutorialBtn: 'App Guide',
  saveBtn: 'Save',
  savedToast: 'Saved successfully',
};

export function getT(lang: AppLanguage): Translations {
  return lang === 'en' ? EN : TH;
}

export const WIDGET_LABELS: Record<DashboardWidgetId, { th: string; en: string; descTh: string; descEn: string }> = {
  heroAssistant: {
    th: 'พี่สาวแวะมาสะกิด (Speech Bubble)',
    en: 'Daily Sister Speech Bubble',
    descTh: 'กล่องข้อความกะทัดรัดจากพี่สาว 1-2 บรรทัด พร้อมปุ่มทำเลยและพักก่อน',
    descEn: 'Compact 1-2 line speech bubble from Daily Sister with quick action buttons',
  },
  todayFocus: {
    th: 'โฟกัส 3 งานสำคัญวันนี้',
    en: "Today's Top 3 Focus Tasks",
    descTh: 'รายการงานด่วนสูงสุด 3 ข้อ ติ๊กเสร็จรับ +10 XP ให้น้องแมว หรือเลื่อนไปวันหลังได้',
    descEn: 'Up to 3 priority tasks with +10 XP rewards and easy rescheduling',
  },
  healthConnect: {
    th: 'สรุปสุขภาพ Health Connect',
    en: 'Health Connect Summary',
    descTh: 'แถบสรุปก้าวเดิน การนอน และการออกกำลังกายวันนี้ พร้อมปุ่มซิงก์จาก Health Connect',
    descEn: 'Daily steps, sleep, and workout summary with quick Health Connect sync',
  },
  quickHabits: {
    th: 'กิจวัตรวันนี้ (เช็กอินแตะเดียว)',
    en: "Today's Habits (1-Tap Checklist)",
    descTh: 'รายการกิจวัตรแถวเดียวกระชับ แตะวงกลมส่งหัวใจลอยขึ้นบ้านแมว หรือปัดซ้าย-ขวาได้ทันที',
    descEn: 'Compact 1-tap habit checklist with rising heart animation and swipe gestures',
  },
  quickCheckin: {
    th: 'กล่องบันทึกด่วน 3 วินาที (อารมณ์ & การเงิน)',
    en: '3-Second Mood & Finance Check-in',
    descTh: 'สลับแท็บเลือกอารมณ์พร้อมกิจกรรม หรือพิมพ์จดรายจ่ายด่วนในบรรทัดเดียว',
    descEn: 'Tabbed quick mood + activity logger and smart 1-line expense input',
  },
  catteryMini: {
    th: 'บ้านแมววันนี้ (ส่วนบนสุด)',
    en: 'Cattery Room Hero',
    descTh: 'ฉากบ้านแมวสดด้านบนสุด พร้อมไอคอนแสดงอารมณ์น้องแมวและการ์ดต้อนรับรวมใบเดียว',
    descEn: 'Top Hero Cattery Room scene with visual mood icons and single consolidated welcome card',
  },
};
