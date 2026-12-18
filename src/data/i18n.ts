import type { AppLanguage, DashboardWidgetId } from '../types/journal';

export interface Translations {
  navDashboard: string;
  navGoals: string;
  navPlanner: string;
  navCats: string;
  navMore: string;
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
  navPlanner: 'สมุดไดอารี่',
  navCats: 'บ้านแมว',
  navMore: 'เพิ่มเติม',
  navSettings: 'ตั้งค่า & ส่วนตัว',
  navPrivacyShort: 'ตั้งค่า',
  assistantToday: 'ผู้ช่วยวันนี้',
  talkToAssistant: 'คุยกับผู้ช่วยตอนนี้',
  dailyTarot: 'ไพ่ทาโรต์ประจำวัน',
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
  tarotTitle: 'ไพ่ทาโรต์ประจำวัน',
  weatherTitle: 'อากาศวันนี้',
  auspiciousColorsTitle: 'สีมงคลประจำวัน',
  goalsPageTitle: 'เป้าหมายและ Action Plan',
  goalsCreateBtn: 'สร้างเป้าหมายใหม่',
  shareGoalBtn: 'แชร์ความสำเร็จ',
  shareCatBtn: 'แชร์ภาพน้องแมว',
  settingsTitle: 'การตั้งค่าแอป',
  shoppingListTitle: 'ช้อปปิ้งลิสต์',
  tutorialBtn: 'คู่มือการใช้งาน',
  saveBtn: 'บันทึก',
  savedToast: 'บันทึกเรียบร้อยแล้ว',
};

const EN: Translations = {
  navDashboard: 'Dashboard',
  navGoals: 'Goals',
  navPlanner: 'Journal',
  navCats: 'Cat Home',
  navMore: 'More',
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
    th: 'พี่สาวประจำวัน & ปุ่มบันทึกด่วน',
    en: 'Daily Sister & Quick Capture',
    descTh: 'คำทักทายตามช่วงเวลา พร้อมปุ่มบันทึกด้วยเสียง จดบันทึกด่วน และปุ่มวันนี้ขอพักใจ',
    descEn: 'Time-of-day greeting with Voice Note, Quick Note, and Rest Day toggle',
  },
  todayJournal: {
    th: 'บันทึกวันนี้ (Today’s Journal)',
    en: "Today's Journal",
    descTh: 'แสดงรายการบันทึก มื้ออาหาร ความฝัน และโน้ตล่าสุดของวันนี้ พร้อมปุ่มจดบันทึกและลิงก์ไปสมุดบันทึก',
    descEn: "Shows today's latest journal notes, meals, dreams, and quick entry button",
  },
  todayFocus: {
    th: 'To-Do & นัดหมายวันนี้',
    en: "Today's To-Do & Schedule",
    descTh: 'สรุปนัดหมายภายใน 3 ชม. ข้างหน้า หรือรายการค้างวันนี้สูงสุด 2 ข้อ แตะเพื่อเปิดหน้า To-Do / ปฏิทิน',
    descEn: 'Next 3-hour schedule or up to 2 pending items today, tap to open To-Do or Calendar',
  },
  healthConnect: {
    th: 'สรุปสุขภาพ Health Connect',
    en: 'Health Connect Summary',
    descTh: 'แถบสรุปก้าวเดิน การนอน และการออกกำลังกายวันนี้ พร้อมปุ่มซิงก์จาก Health Connect',
    descEn: 'Daily steps, sleep, and workout summary with quick Health Connect sync',
  },
  quickHabits: {
    th: 'เป้าหมายวันนี้ (ซ่อนข้อที่เสร็จแล้วอัตโนมัติ)',
    en: "Today's Goals (Auto-Collapsing)",
    descTh: 'แสดงเฉพาะเป้าหมายที่ต้องทำวันนี้ และพับข้อที่ทำเสร็จแล้วเก็บไว้ด้านล่างให้หน้าหลักสบายตา',
    descEn: 'Shows only active goals due today and automatically collapses completed items below',
  },
  quickCheckin: {
    th: 'กล่องบันทึกด่วน 3 วินาที (อารมณ์ & การเงิน)',
    en: '3-Second Mood & Finance Check-in',
    descTh: 'สลับแท็บเลือกอารมณ์พร้อมกิจกรรม หรือพิมพ์จดรายจ่ายด่วนในบรรทัดเดียว',
    descEn: 'Tabbed quick mood + activity logger and smart 1-line expense input',
  },
  catteryMini: {
    th: 'บ้านแมววันนี้ & ไพ่/หินมงคลประจำวัน',
    en: 'Cat Sanctuary & Daily Tarot',
    descTh: 'สถานะน้องแมวในบ้านจับคู่สมดุลกับการ์ดไพ่ทาโรต์ หินนำโชค และสีมงคลประจำวัน',
    descEn: 'Companion cat status paired proportionally with daily tarot, lucky stone, and colors',
  },
};
