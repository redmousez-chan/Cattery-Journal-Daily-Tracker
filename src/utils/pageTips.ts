import type { SisterPose } from '../data/githubAssets';

export type PageTipId =
  | 'home'
  | 'goals'
  | 'journal'
  | 'cat_room'
  | 'appointments'
  | 'shopping'
  | 'finance'
  | 'mood'
  | 'period'
  | 'collection'
  | 'todo'
  | 'tarot_daily'
  | 'more';

export type PageTipTone = 'warm' | 'sage' | 'amber' | 'rose' | 'indigo' | 'teal';

export interface PageTipDefinition {
  id: PageTipId;
  storageKey: `seen_tip_${PageTipId}`;
  order: number;
  emoji: string;
  pageNameTh: string;
  pageNameEn: string;
  titleTh: string;
  titleEn: string;
  bodyTh: string;
  bodyEn: string;
  pose: SisterPose;
  tone: PageTipTone;
}

export const PAGE_TIPS_RESET_EVENT = 'cattery:page-tips-reset';

export const PAGE_TIPS_LIST: readonly PageTipDefinition[] = [
  {
    id: 'home',
    storageKey: 'seen_tip_home',
    order: 1,
    emoji: '🏡',
    pageNameTh: 'หน้าหลัก',
    pageNameEn: 'Home',
    titleTh: 'พี่สาวแนะนำหน้าหลัก',
    titleEn: 'Welcome to Home',
    bodyTh:
      'ศูนย์รวมชีวิตวันนี้ของคุณ แตะการ์ดพี่สาวเพื่อดูคำแนะนำประจำวัน หรือแตะน้องแมวเพื่อเข้าไปดูแลบ้านแมวและเป้าหมายได้เลย',
    bodyEn:
      'Your daily hub. Tap Saturday Sister’s card for daily guidance, or tap your cats to visit the Cat House and check your goals.',
    pose: 'happy',
    tone: 'warm',
  },
  {
    id: 'goals',
    storageKey: 'seen_tip_goals',
    order: 2,
    emoji: '🎯',
    pageNameTh: 'เป้าหมาย',
    pageNameEn: 'Goals',
    titleTh: 'พี่สาวแนะนำหน้าเป้าหมาย',
    titleEn: 'Gentle Goals & Companion Cats',
    bodyTh:
      'ตั้งเป้าหมายเล็กๆ แบบไม่กดดัน แล้วจะมีน้องแมวเดินเข้ามาดูแลเป้าหมายนี้เป็นเพื่อน พอทำเสร็จรับปลาไปเลี้ยงน้องได้นะ',
    bodyEn:
      'Set small, stress-free goals and a companion cat will walk alongside you. Complete progress to earn Cat Food and feed your cats.',
    pose: 'happy',
    tone: 'sage',
  },
  {
    id: 'journal',
    storageKey: 'seen_tip_journal',
    order: 3,
    emoji: '📓',
    pageNameTh: 'สมุดไดอารี่',
    pageNameEn: 'Daily Journal',
    titleTh: 'พี่สาวแนะนำสมุดไดอารี่',
    titleEn: 'Your Cozy Journal',
    bodyTh:
      'พื้นที่ปลอดภัยสำหรับจดเรื่องราว อัดเสียงให้ AI ช่วยแยกหมวด หรือแชร์สรุปไดอารี่เป็นภาพสวยๆ ลงโซเชียลได้',
    bodyEn:
      'A safe space to jot down your story, record voice notes with smart AI sorting, or share pretty journal summary cards.',
    pose: 'idle',
    tone: 'warm',
  },
  {
    id: 'cat_room',
    storageKey: 'seen_tip_cat_room',
    order: 4,
    emoji: '🐱',
    pageNameTh: 'บ้านแมว',
    pageNameEn: 'Cat House',
    titleTh: 'พี่สาวแนะนำบ้านแมว',
    titleEn: 'Welcome to Cat House',
    bodyTh:
      'ลูบหัวและป้อนขนมให้น้องแมวที่มาอยู่เป็นเพื่อนได้ทุกวัน พอทำเป้าหมายเสร็จก็จะได้รับปลาเพิ่มมาดูแลน้องและปลดล็อกห้องใหม่ ๆ ด้วยนะ',
    bodyEn:
      'Pet and feed your companion cats every day. Completing goals earns extra Cat Food to care for them and unlock cozy new rooms!',
    pose: 'happy',
    tone: 'warm',
  },
  {
    id: 'appointments',
    storageKey: 'seen_tip_appointments',
    order: 5,
    emoji: '⏰',
    pageNameTh: 'นัดหมาย / แจ้งเตือน',
    pageNameEn: 'Appointments & Reminders',
    titleTh: 'พี่สาวแนะนำหน้านัดหมาย',
    titleEn: 'Appointments & Repeating Routines',
    bodyTh:
      'รวมนัดหมายและกิจวัตรเตือนซ้ำ (เช่น กินยาทุกวัน) แตะที่รายการเพื่อแก้เวลาแจ้งเตือน ความถี่ หรือวันสิ้นสุดได้ทันที',
    bodyEn:
      'All appointments and repeating routines (like daily medication) in one place. Tap any item to edit reminder time, frequency, or end date.',
    pose: 'idle',
    tone: 'teal',
  },
  {
    id: 'shopping',
    storageKey: 'seen_tip_shopping',
    order: 6,
    emoji: '🛒',
    pageNameTh: 'ช้อปปิ้งลิสต์',
    pageNameEn: 'Shopping List',
    titleTh: 'พี่สาวแนะนำช้อปปิ้งลิสต์',
    titleEn: 'Personal & Family Shopping Lists',
    bodyTh:
      'จดของที่ต้องซื้อและมื้ออาหาร แยกได้ทั้งของส่วนตัวและของส่วนกลางสำหรับบ้านครอบครัว ไม่ต้องกลัวซื้อของซ้ำ',
    bodyEn:
      'Track groceries and meals separately for yourself and your Family Space—no more buying duplicates.',
    pose: 'happy',
    tone: 'amber',
  },
  {
    id: 'finance',
    storageKey: 'seen_tip_finance',
    order: 7,
    emoji: '💰',
    pageNameTh: 'การเงิน & รายงาน',
    pageNameEn: 'Finance & Reports',
    titleTh: 'พี่สาวแนะนำหน้าการเงิน',
    titleEn: 'Quick Finance & Auto-Sync',
    bodyTh:
      'จดรายรับ-รายจ่ายและเงินออมได้ในไม่กี่วิ ข้อมูลจะเชื่อมกับมื้ออาหารและรายการซื้อของให้เองอัตโนมัติ',
    bodyEn:
      'Log income, expenses, and savings in seconds. Entries automatically sync with your meals and shopping lists.',
    pose: 'idle',
    tone: 'indigo',
  },
  {
    id: 'mood',
    storageKey: 'seen_tip_mood',
    order: 8,
    emoji: '😊',
    pageNameTh: 'อารมณ์',
    pageNameEn: 'Mood',
    titleTh: 'พี่สาวช่วยบันทึกและติดตามอารมณ์ประจำวัน',
    titleEn: 'Track your daily mood & reflections',
    bodyTh:
      'แตะปุ่มบันทึกหรือแก้อารมณ์เพื่อเลือกความรู้สึกย่อย กิจกรรมที่ทำ และเขียนโน้ตสั้นๆ แล้วดูภาพรวมในปฏิทินอารมณ์ได้เลย',
    bodyEn:
      'Tap to log or edit your mood, nuanced feelings, activities, and a short note—then review patterns on your mood calendar.',
    pose: 'comfort',
    tone: 'warm',
  },
  {
    id: 'period',
    storageKey: 'seen_tip_period',
    order: 9,
    emoji: '🌸',
    pageNameTh: 'รอบเดือน',
    pageNameEn: 'Cycle',
    titleTh: 'พี่สาวช่วยดูแลรอบเดือนและพยากรณ์วันตกไข่ให้',
    titleEn: 'Track your cycle & ovulation forecast',
    bodyTh:
      'ลองกด "+ บันทึกรอบเดือน / อาการ" เพื่อบันทึกวันแรกของรอบเดือนล่าสุด พี่สาวจะช่วยคำนวณวันตกไข่และเตือนล่วงหน้าให้แบบพอดีๆ',
    bodyEn:
      'Tap "+ Log Period / Symptoms" to record your latest cycle start date—Saturday Sister will estimate ovulation and send gentle reminders.',
    pose: 'comfort',
    tone: 'rose',
  },
  {
    id: 'collection',
    storageKey: 'seen_tip_collection',
    order: 9,
    emoji: '🗂️',
    pageNameTh: 'คลังของสะสม',
    pageNameEn: 'Collections',
    titleTh: 'พี่สาวแนะนำคลังของสะสม',
    titleEn: 'Your Collections & Reviews',
    bodyTh:
      'รวมของสะสม รีวิวหนังสือ/หนัง หรือสิ่งของที่คุณชอบ พร้อมเพิ่มลิงก์อ้างอิง สถานะ และคะแนนความประทับใจไว้ดูย้อนหลังได้ง่ายๆ',
    bodyEn:
      'Keep your favorite collectibles, book/movie reviews, reference links, statuses, and ratings organized for easy revisiting.',
    pose: 'idle',
    tone: 'indigo',
  },
  {
    id: 'todo',
    storageKey: 'seen_tip_todo',
    order: 10,
    emoji: '✅',
    pageNameTh: 'To-Do List',
    pageNameEn: 'To-Do List',
    titleTh: 'พี่สาวแนะนำ To-Do List',
    titleEn: 'Prioritized To-Do List',
    bodyTh:
      'จดสิ่งที่ต้องทำแบบเรียงลำดับ แตะเช็กเมื่อเสร็จ หรือสลับมุมมองแบบการ์ด/รายการได้ตามถนัด',
    bodyEn:
      'Jot down prioritized tasks, tap to check them off as you finish, and switch between card or list view anytime.',
    pose: 'happy',
    tone: 'sage',
  },
  {
    id: 'tarot_daily',
    storageKey: 'seen_tip_tarot_daily',
    order: 11,
    emoji: '🔮',
    pageNameTh: 'ไพ่ทาโรต์ประจำวัน',
    pageNameEn: 'Daily Tarot',
    titleTh: 'Saturday Sister · สำรับ 78 ใบ',
    titleEn: 'Saturday Sister · 78-Card Deck',
    bodyTh: 'คำทำนายอ่านง่ายๆ เป็นกำลังใจและแนวทางวางแผนวันนี้',
    bodyEn: 'Warm, clear daily guidance for planning your day',
    pose: 'idle',
    tone: 'indigo',
  },
  {
    id: 'more',
    storageKey: 'seen_tip_more',
    order: 12,
    emoji: '✨',
    pageNameTh: 'เพิ่มเติม',
    pageNameEn: 'More',
    titleTh: 'พี่สาวแนะนำหน้าเพิ่มเติม',
    titleEn: 'Extra Tools & Instant Search',
    bodyTh:
      'รวมทุกเมนูเสริม เช่น ไพ่ทาโรต์, สีประจำวัน, สุขภาพ และช่องค้นหาที่ช่วยดึงทั้งบันทึกและ #แท็ก เก่าๆ ขึ้นมาดูได้ทันที',
    bodyEn:
      'Find Tarot, Lucky Colors, Health, and instant search to pull up past notes and #tags anytime.',
    pose: 'happy',
    tone: 'warm',
  },
];

export const PAGE_TIPS_MAP: Record<PageTipId, PageTipDefinition> = PAGE_TIPS_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<PageTipId, PageTipDefinition>
);

export function getPageTipStorageKey(tipId: PageTipId): string {
  return PAGE_TIPS_MAP[tipId].storageKey;
}

export function hasSeenPageTip(tipId: PageTipId): boolean {
  try {
    return window.localStorage.getItem(getPageTipStorageKey(tipId)) === '1';
  } catch {
    return false;
  }
}

export function markPageTipSeen(tipId: PageTipId): void {
  try {
    window.localStorage.setItem(getPageTipStorageKey(tipId), '1');
  } catch {
    // ignore storage errors
  }
}

export function resetAllPageTips(): void {
  try {
    for (const tip of PAGE_TIPS_LIST) {
      window.localStorage.removeItem(tip.storageKey);
    }
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith('cattery_hint_')) {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // ignore storage errors
  }
  try {
    window.dispatchEvent(new CustomEvent(PAGE_TIPS_RESET_EVENT));
  } catch {
    // ignore
  }
}
