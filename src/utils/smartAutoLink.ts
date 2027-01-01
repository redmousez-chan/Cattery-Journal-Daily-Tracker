import type { Goal } from '../types/journal';

export type AutoLinkCategory =
  | 'finance_log'
  | 'no_spending'
  | 'mood_checkin'
  | 'dream_log'
  | 'journal_diary';

export interface AutoLinkNotification {
  id: number;
  goalId: string;
  goalTitle: string;
  category: AutoLinkCategory;
  xpAwarded: number;
  dateKey: string;
}

const FINANCE_LOG_GOAL_REGEX =
  /จดรายรับ|รายรับ-รายจ่าย|รายรับรายจ่าย|บันทึกรายจ่าย|บันทึกรายรับ|ทำบัญชี|บัญชีรายรับ|บัญชีการเงิน|จดค่าใช้จ่าย|track\s*expense|expense\s*log|income\s*log|budget\s*log|finance\s*log|money\s*log|record\s*spending/i;

const FINANCE_CAP_OR_AVOID_REGEX =
  /ไม่เกิน|ห้ามเกิน|จำกัดงบ|งดซื้อ|ไม่ใช้เงิน|ไม่ซื้อ|งดใช้จ่าย|\blimit\b|\bunder\b|\bcap\b/i;

const NO_SPENDING_GOAL_REGEX =
  /no\s*spend|no-spend|งดช้อป|ไม่ช้อป|งดซื้อของฟุ่มเฟือย|ไม่ใช้เงินฟุ่มเฟือย|วันปลอดรายจ่าย|งดใช้จ่าย|งดช้อปปิ้ง|ไม่ซื้อของฟุ่มเฟือย/i;

const NO_SPENDING_FAILURE_REGEX =
  /แต่ซื้อ|แต่จ่าย|เผลอซื้อ|เผลอจ่าย|หลุด|อดใจไม่ไหว|จ่ายไป|ซื้อไป|เสียเงินไป|หมดไป|spent|bought\s*anyway|failed\s*no[\s-]*spend|broke\s*no[\s-]*spend/i;

const MOOD_CHECKIN_GOAL_REGEX =
  /สำรวจใจ|บันทึกอารมณ์|เช็กอินอารมณ์|เช็คอินอารมณ์|เช็กอารมณ์|ติดตามอารมณ์|mood\s*check|mood\s*track|mood\s*log|check[\s-]*in\s*mood/i;

const DREAM_LOG_GOAL_REGEX =
  /บันทึกความฝัน|จดความฝัน|จดฝัน|ไดอารี่ความฝัน|dream\s*log|dream\s*journal|dream\s*diary/i;

const JOURNAL_DIARY_GOAL_REGEX =
  /จดบันทึก|เขียนไดอารี่|ไดอารี่|บันทึกประจำวัน|เขียนบันทึก|ขอบคุณตัวเอง|เขียนขอบคุณ|ทบทวนตัวเอง|ทบทวนวัน|journal|diary|self[\s-]*reflect|gratitude/i;

/**
 * Smart auto-link always increments by +1 check/session.
 * Never auto-link into quantitative goals measured in money, duration, steps, glasses, pages, etc.
 */
const QUANTITATIVE_UNIT_REGEX =
  /(?:บาท|฿|\bthb\b|\busd\b|\$|นาที|\bmins?\b|\bminutes?\b|ชั่วโมง|ชม\.?|\bhrs?\b|\bhours?\b|ก้าว|\bsteps?\b|แก้ว|\bglass(?:es)?\b|\bcups?\b|หน้า|\bpages?\b|กิโล|กม\.?|\bkm\b|\bkg\b|ลิตร|\bliters?\b|\bml\b|มล\.?)/i;

export function isNoSpendingEntryText(text: string): boolean {
  if (!text) return false;
  return NO_SPENDING_GOAL_REGEX.test(text) && !NO_SPENDING_FAILURE_REGEX.test(text);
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
      : category === 'mood_checkin'
      ? MOOD_CHECKIN_GOAL_REGEX
      : category === 'dream_log'
      ? DREAM_LOG_GOAL_REGEX
      : JOURNAL_DIARY_GOAL_REGEX;

  const alreadySet = new Set(alreadyLinkedIds);

  return goals.filter((goal) => {
    if (goal.trackingEnded) return false;
    if (alreadySet.has(goal.id)) return false;
    if (QUANTITATIVE_UNIT_REGEX.test((goal.unit || '').trim())) return false;

    // Match strictly against goal title and actionPlanTitle (exclude broad vision copy)
    const haystack = `${goal.title || ''} ${goal.actionPlanTitle || ''}`;
    if (!regex.test(haystack)) return false;

    // Avoid falsely matching a "No Spending Day" or spending-cap goal when logging a regular expense
    if (
      category === 'finance_log' &&
      (NO_SPENDING_GOAL_REGEX.test(haystack) || FINANCE_CAP_OR_AVOID_REGEX.test(haystack))
    ) {
      return false;
    }

    // Keep dream-specific goals triggered only by actual dream entries
    if (category === 'journal_diary' && DREAM_LOG_GOAL_REGEX.test(haystack)) {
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
