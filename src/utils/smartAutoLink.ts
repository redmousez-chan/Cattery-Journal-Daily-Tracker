import type { Goal } from '../types/journal';

export type AutoLinkCategory = 'finance_log' | 'no_spending' | 'journal_mood' | 'sleep_log';

export interface AutoLinkNotification {
  id: number;
  goalId: string;
  goalTitle: string;
  category: AutoLinkCategory;
  xpAwarded: number;
  dateKey: string;
}

const FINANCE_LOG_GOAL_REGEX =
  /จดรายรับ|รายรับ-รายจ่าย|รายรับรายจ่าย|บันทึกรายจ่าย|บันทึกรายรับ|ทำบัญชี|บัญชีรายรับ|บัญชีการเงิน|คุมรายจ่าย|จดค่าใช้จ่าย|track\s*expense|expense\s*log|income\s*log|budget\s*log|finance\s*log|money\s*log|record\s*spending/i;

const NO_SPENDING_GOAL_REGEX =
  /no\s*spend|no-spend|งดช้อป|ไม่ช้อป|งดซื้อของฟุ่มเฟือย|ไม่ใช้เงินฟุ่มเฟือย|วันปลอดรายจ่าย|งดใช้จ่าย|งดช้อปปิ้ง|ไม่ซื้อของฟุ่มเฟือย/i;

const JOURNAL_MOOD_GOAL_REGEX =
  /สำรวจใจ|จดบันทึก|เขียนไดอารี่|ไดอารี่|บันทึกอารมณ์|บันทึกประจำวัน|เขียนบันทึก|เช็กอินอารมณ์|เช็คอินอารมณ์|บันทึกความฝัน|ขอบคุณตัวเอง|เขียนขอบคุณ|journal|diary|mood\s*check|self[\s-]*reflect|reflect|mindful|gratitude|dream\s*log/i;

const SLEEP_LOG_GOAL_REGEX =
  /นอนหลับ|การนอน|นอนให้ครบ|นอนให้พอ|เข้านอน|ชั่วโมงนอน|พักผ่อนให้พอ|sleep|bedtime/i;

export function isNoSpendingEntryText(text: string): boolean {
  return NO_SPENDING_GOAL_REGEX.test(text);
}

/**
 * Find active (non-ended) goals matching an auto-link trigger category
 * that have NOT yet been auto-linked on the given day (strictly max 1x/day per goal).
 */
export function findAutoLinkTargets(
  goals: Goal[],
  category: AutoLinkCategory,
  alreadyLinkedIds: string[] = []
): Goal[] {
  const regex =
    category === 'finance_log'
      ? FINANCE_LOG_GOAL_REGEX
      : category === 'no_spending'
      ? NO_SPENDING_GOAL_REGEX
      : category === 'sleep_log'
      ? SLEEP_LOG_GOAL_REGEX
      : JOURNAL_MOOD_GOAL_REGEX;

  const alreadySet = new Set(alreadyLinkedIds);

  return goals.filter((goal) => {
    if (goal.trackingEnded) return false;
    if (alreadySet.has(goal.id)) return false;

    const haystack = `${goal.title || ''} ${goal.actionPlanTitle || ''} ${goal.vision || ''}`;
    if (!regex.test(haystack)) return false;

    // Avoid falsely matching a "No Spending Day" goal when logging a regular expense
    if (category === 'finance_log' && NO_SPENDING_GOAL_REGEX.test(haystack)) {
      return false;
    }

    return true;
  });
}

/**
 * Format an ISO timestamp into a friendly Thai or English relative sync label
 * e.g. "ซิงก์ข้อมูลล่าสุดเมื่อ 2 นาทีที่แล้ว"
 */
export function formatRelativeSyncTime(isoString?: string, isEn = false): string {
  if (!isoString) {
    return isEn ? 'Not synced to Cloud yet' : 'ยังไม่เคยซิงก์ข้อมูลขึ้น Cloud';
  }
  const ms = new Date(isoString).getTime();
  if (Number.isNaN(ms)) {
    return isEn ? 'Synced recently' : 'ซิงก์ข้อมูลล่าสุดเมื่อสักครู่';
  }
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 45) {
    return isEn ? 'Last synced just now' : 'ซิงก์ข้อมูลล่าสุดเมื่อสักครู่';
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return isEn
      ? `Last synced ${diffMin} min ago`
      : `ซิงก์ข้อมูลล่าสุดเมื่อ ${diffMin} นาทีที่แล้ว`;
  }
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) {
    return isEn
      ? `Last synced ${diffHr} hr ago`
      : `ซิงก์ข้อมูลล่าสุดเมื่อ ${diffHr} ชั่วโมงที่แล้ว`;
  }
  const diffDay = Math.floor(diffHr / 24);
  return isEn
    ? `Last synced ${diffDay} day${diffDay > 1 ? 's' : ''} ago`
    : `ซิงก์ข้อมูลล่าสุดเมื่อ ${diffDay} วันที่แล้ว`;
}
