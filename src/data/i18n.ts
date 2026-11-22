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
  heroAssistant: {
    th: 'พี่สาวประจำวัน',
    en: 'Daily Sister',
    descTh: 'คำทักทายอบอุ่นตามช่วงเวลา กล่องข้อความขยายตามขนาดตัวอักษร พร้อมแตะเปิดผู้ช่วย',
    descEn: 'Warm greeting with auto-scaling text box and 1-tap Daily Assistant launcher',
  },
  todayFocus: {
    th: 'โฟกัส 3 งานสำคัญวันนี้',
    en: "Today's Top 3 Focus Tasks",
    descTh: 'รายการงานด่วนสูงสุด 3 ข้อ ติ๊กเสร็จรับ +10 XP ให้น้องแมว หรือเลื่อนไปวันหลังได้',
    descEn: 'Up to 3 priority tasks with +10 XP rewards and easy rescheduling',
  },
  quickHabits: {
    th: 'เช็กอินกิจวัตร',
    en: 'Habit Check-in',
    descTh: 'แตะบวกด่วนหรือพิมพ์ระบุตัวเลขได้ทันที พร้อมข้อความยืนยันและรางวัลอาหารให้น้องแมว',
    descEn: 'Quick-step or numeric habit check-in with save confirmation and cat food rewards',
  },
  quickCheckin: {
    th: 'กล่องบันทึกด่วน 3 วินาที (อารมณ์ & การเงิน)',
    en: '3-Second Mood & Finance Check-in',
    descTh: 'สลับแท็บเลือกอารมณ์พร้อมกิจกรรม หรือพิมพ์จดรายจ่ายด่วนในบรรทัดเดียว',
    descEn: 'Tabbed quick mood + activity logger and smart 1-line expense input',
  },
  catteryMini: {
    th: 'มุมฮีลใจประจำวัน (น้องแมวปัจจุบัน)',
    en: 'Daily Cattery Corner',
    descTh: 'แสดงห้องนั่งเล่นพร้อมน้องแมวที่คุณมีอยู่ปัจจุบัน ปุ่มให้อาหาร/ลูบหัว และทางเข้าบ้านแมว',
    descEn: 'Live living room showing your current unlocked cats with quick feed/pet and Cat Sanctuary link',
  },
};
