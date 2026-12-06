import {
  formatLocalDateKey,
  inferDefaultExpenseCategory,
  inferDimensionFromFolder,
} from '../data/dimensions';
import { getLogicalTodayDate } from './logicalDate';
import type { AppLanguage, BuJoEntryType, LifeDimension } from '../types/journal';

export type SmartVoiceCategory =
  | 'expense'
  | 'income'
  | 'task'
  | 'event'
  | 'meal'
  | 'idea'
  | 'dream'
  | 'note';

export interface ParsedVoiceItem {
  id: string;
  category: SmartVoiceCategory;
  content: string;
  amount?: number;
  expenseCategory?: string;
  reminderDate?: string;
  reminderTime?: string;
}

export const SMART_VOICE_CATEGORY_META: Record<
  SmartVoiceCategory,
  {
    emoji: string;
    labelTh: string;
    labelEn: string;
    badgeClass: string;
  }
> = {
  expense: {
    emoji: '💸',
    labelTh: 'รายจ่าย',
    labelEn: 'Expense',
    badgeClass:
      'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25',
  },
  income: {
    emoji: '💰',
    labelTh: 'รายรับ',
    labelEn: 'Income',
    badgeClass:
      'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  },
  task: {
    emoji: '✅',
    labelTh: 'งาน',
    labelEn: 'Task',
    badgeClass:
      'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] border-[#2F6B4F]/25',
  },
  event: {
    emoji: '📅',
    labelTh: 'นัดหมาย',
    labelEn: 'Event',
    badgeClass:
      'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25',
  },
  meal: {
    emoji: '🍲',
    labelTh: 'อาหาร',
    labelEn: 'Meal',
    badgeClass:
      'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/25',
  },
  idea: {
    emoji: '💡',
    labelTh: 'ไอเดีย',
    labelEn: 'Idea',
    badgeClass:
      'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25',
  },
  dream: {
    emoji: '🌙',
    labelTh: 'ความฝัน',
    labelEn: 'Dream',
    badgeClass:
      'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25',
  },
  note: {
    emoji: '📝',
    labelTh: 'โน้ต',
    labelEn: 'Note',
    badgeClass:
      'bg-black/6 dark:bg-white/10 text-[#324039] dark:text-[#C5D1CA] border-black/10 dark:border-white/15',
  },
};

function getTomorrowKey(): string {
  const d = getLogicalTodayDate();
  d.setDate(d.getDate() + 1);
  return formatLocalDateKey(d);
}

const THAI_NUM_WORDS: Record<string, number> = {
  หนึ่ง: 1,
  สอง: 2,
  สาม: 3,
  สี่: 4,
  ห้า: 5,
  หก: 6,
  เจ็ด: 7,
  แปด: 8,
  เก้า: 9,
  สิบ: 10,
  สิบเอ็ด: 11,
};

function extractReminderTime(text: string): string | undefined {
  // Explicit 24h HH:mm or HH.mm
  const explicit = text.match(/(?:^|\s|เวลา\s*|ตอน\s*|ก่อน\s*)([01]?\d|2[0-3])[:.]([0-5]\d)(?:\s*น\.?)?(?:\s|$)/);
  if (explicit) {
    const h = String(Number(explicit[1])).padStart(2, '0');
    const m = explicit[2];
    return `${h}:${m}`;
  }

  // Thai afternoon / evening spoken hours
  const thaiPm = text.match(/([1-6]|หนึ่ง|สอง|สาม|สี่|ห้า|หก)\s*โมงเย็น/);
  if (thaiPm) {
    const raw = thaiPm[1];
    const num = THAI_NUM_WORDS[raw] ?? Number(raw);
    if (num >= 1 && num <= 6) {
      return `${String(num + 12).padStart(2, '0')}:00`;
    }
  }

  const thaiNight = text.match(/([1-5]|หนึ่ง|สอง|สาม|สี่|ห้า)\s*ทุ่ม/);
  if (thaiNight) {
    const raw = thaiNight[1];
    const num = THAI_NUM_WORDS[raw] ?? Number(raw);
    if (num >= 1 && num <= 5) {
      return `${String(num + 18).padStart(2, '0')}:00`;
    }
  }

  const thaiAfternoon = text.match(/บ่าย\s*([1-5]|โมง|หนึ่ง|สอง|สาม|สี่|ห้า)/);
  if (thaiAfternoon) {
    const raw = thaiAfternoon[1];
    const num = raw === 'โมง' ? 1 : THAI_NUM_WORDS[raw] ?? Number(raw);
    if (num >= 1 && num <= 5) {
      return `${String(num + 12).padStart(2, '0')}:00`;
    }
  }

  const thaiMorning = text.match(/([6-9]|1[01]|หก|เจ็ด|แปด|เก้า|สิบ|สิบเอ็ด)\s*โมงเช้า/);
  if (thaiMorning) {
    const raw = thaiMorning[1];
    const num = THAI_NUM_WORDS[raw] ?? Number(raw);
    if (num >= 6 && num <= 11) {
      return `${String(num).padStart(2, '0')}:00`;
    }
  }

  if (/เที่ยงวัน|ตอนเที่ยง/.test(text)) return '12:00';

  // English am/pm
  const enTime = text.match(/\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(am|pm)\b/i);
  if (enTime) {
    let h = Number(enTime[1]);
    const m = enTime[2] || '00';
    const mer = enTime[3].toLowerCase();
    if (mer === 'pm' && h !== 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${m}`;
  }

  return undefined;
}

function extractMoneyAmount(text: string): number | undefined {
  // Match explicit currency patterns first: "85 บาท", "1,200บ.", "฿250", "$15", "85 baht"
  const currencyPatterns = [
    /(?:฿|THB|\$)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)/i,
    /([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:บาท|บ\.|baht|thb|฿)/i,
    /(?:ราคา|จ่าย|ค่า|หมดไป|โอน|ซื้อ|ได้เงิน|เงินเข้า|รายรับ|รายจ่าย|paid|spent|cost)\s*[^\d\n]{0,18}?([0-9][0-9,]*(?:\.[0-9]{1,2})?)(?:\s|$)/i,
  ];

  for (const regex of currencyPatterns) {
    const match = text.match(regex);
    if (match && match[1]) {
      const val = Number(match[1].replace(/,/g, ''));
      if (Number.isFinite(val) && val > 0 && val < 10_000_000) {
        return val;
      }
    }
  }
  return undefined;
}

function cleanClause(raw: string): string {
  return raw
    .replace(
      /^(?:แล้วก็|และก็|แล้ว|และ|ส่วนเรื่อง|ส่วน|นอกจากนี้|อีกอย่าง(?:คือ)?|ต่อมา|อ้อ|เออ|คือว่า|and also|also|then|plus|oh and|and)\s*/i,
      ''
    )
    .replace(/^[,.;:\-–—•\s]+|[,.;:\-–—\s]+$/g, '')
    .trim();
}

function splitIntoClauses(rawText: string): string[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  // 1. Insert delimiters at natural multi-intent Thai & English clause boundaries
  let marked = normalized
    // Newlines and semicolons always separate items
    .replace(/\n+/g, ' ||| ')
    .replace(/[;]/g, ' ||| ')
    // Strong Thai connectors between separate thoughts
    .replace(/\s*(?:แล้วก็|และก็|แล้วอย่าลืม|และอย่าลืม|นอกจากนี้|อีกอย่างคือ|อีกอย่าง|ส่วนเรื่อง|ส่วนไอเดีย|ส่วนงาน|ส่วนรายจ่าย|ส่วนพรุ่งนี้|แล้วพรุ่งนี้)\s*/g, (m) => {
      // Preserve meaningful starter words like อย่าลืม / ไอเดีย / พรุ่งนี้ in the next clause
      if (/อย่าลืม/.test(m)) return ' ||| อย่าลืม';
      if (/ไอเดีย/.test(m)) return ' ||| ไอเดีย';
      if (/งาน/.test(m)) return ' ||| งาน';
      if (/รายจ่าย/.test(m)) return ' ||| รายจ่าย';
      if (/พรุ่งนี้/.test(m)) return ' ||| พรุ่งนี้';
      return ' ||| ';
    })
    // Split after "บาท" when followed by a new action/intent verb
    .replace(
      /(บาท|บ\.|baht)\s*(?:แล้ว|และ|กับ|ส่วน)?\s*(?=(?:ซื้อ|จ่าย|กิน|ทาน|ต้อง|อย่าลืม|นัด|ประชุม|โทร|ส่ง|ไป|ฝัน|ไอเดีย|อยาก|ได้รับ|ได้เงิน|เงินเข้า|โอน|ค่า|มื้อ|วันนี้|พรุ่งนี้|บันทึก|โน้ต|note|task|buy|bought|paid|spent|need|remember|don't forget|meeting|idea|dream))/gi,
      '$1 ||| '
    )
    // Split on Thai "แล้ว" / "และ" / "ส่วน" when followed by strong intent trigger
    .replace(
      /\s+(?:แล้ว|และ|ส่วน)\s*(?=(?:ต้อง|อย่าลืม|ซื้อ|จ่าย|กิน|ทาน|นัด|ประชุม|ฝัน|ไอเดีย|ได้รับ|ได้เงิน|เงินเข้า|โทรหา|ส่งงาน|ส่งรายงาน|ไปหา|ค่า))/g,
      ' ||| '
    )
    // English multi-intent dividers
    .replace(
      /\s*(?:,\s*and\s+|\band also\b|\balso\b|\band then\b|\bplus\b|\band don't forget\b|\band remember to\b|\band I need to\b|\band need to\b)/gi,
      (m) => {
        if (/don't forget|remember|need to/i.test(m)) {
          return ` ||| ${m.replace(/^[\s,]*and\s+/i, '').trim()} `;
        }
        return ' ||| ';
      }
    );

  // Also split on commas when each side has substantial content (>= 8 chars) and looks like separate items
  const roughParts = marked
    .split('|||')
    .flatMap((part) => {
      const trimmed = part.trim();
      if (!trimmed.includes(',')) return [trimmed];
      // Avoid splitting thousand separators like 1,200
      const commaParts = trimmed.split(/,(?!\d)/);
      if (commaParts.length > 1 && commaParts.every((p) => p.trim().length >= 6)) {
        return commaParts;
      }
      return [trimmed];
    })
    .map(cleanClause)
    .filter((s) => s.length >= 2);

  // Deduplicate exact duplicates and Android Web Speech cumulative echo artifacts
  const normalizeForCompare = (s: string) =>
    s
      .toLowerCase()
      .replace(/[\s,.;:!?'"()\-–—]+/g, '')
      .trim();

  const deduped: string[] = [];
  for (const part of roughParts) {
    const norm = normalizeForCompare(part);
    if (!norm) continue;

    // Check if already seen identically
    const exactIdx = deduped.findIndex((existing) => normalizeForCompare(existing) === norm);
    if (exactIdx !== -1) continue;

    // Check if the previous clause is a strict prefix of this clause (cumulative speech echo)
    if (deduped.length > 0) {
      const prevNorm = normalizeForCompare(deduped[deduped.length - 1]);
      if (norm.startsWith(prevNorm) && norm.length > prevNorm.length) {
        deduped[deduped.length - 1] = part;
        continue;
      }
      if (prevNorm.startsWith(norm)) {
        continue;
      }
    }

    deduped.push(part);
  }

  return deduped.length > 0 ? deduped : [normalized];
}

function classifyClause(clause: string): Omit<ParsedVoiceItem, 'id'> {
  const lower = clause.toLowerCase();
  const amount = extractMoneyAmount(clause);
  const reminderTime = extractReminderTime(clause);
  const reminderDate = /พรุ่งนี้|tomorrow/i.test(clause) ? getTomorrowKey() : undefined;

  const isIncome =
    /(?:รายรับ|ได้รับเงิน|ได้เงิน|เงินเข้า|เงินเดือน|โบนัส|เงินคืน|ได้คืน|ขายได้|รับโอน|ค่าจ้าง|ค่าขนม|income|salary|received|refund|earned|bonus)/i.test(
      lower
    );
  const isDream = /(?:ฝันว่า|ฝันเห็น|ความฝัน|เมื่อคืนฝัน|ฝันถึง|dreamed|dreamt|nightmare|\bdream\b)/i.test(
    lower
  );
  const isIdea =
    /(?:ไอเดีย|ความคิดใหม่|นึกออกว่า|คิดออกว่า|อยากทำคลิป|อยากสร้าง|โปรเจกต์ใหม่|\bidea\b|brainstorm|concept)/i.test(
      lower
    );
  const isEvent =
    /(?:นัดหมาย|นัดหมอ|นัดคุย|นัดกิน|นัดเจอ|นัดประชุม|ประชุม|พบหมอ|หาหมอ|หมอฟัน|สัมภาษณ์|วันเกิด|\bmeeting\b|\bappointment\b|\bdentist\b|\binterview\b)/i.test(
      lower
    );
  const isMeal =
    /(?:มื้อเช้า|มื้อกลางวัน|มื้อเที่ยง|มื้อเย็น|ของว่าง|กินข้าว|ทานข้าว|กินก๋วยเตี๋ยว|กินขนม|กินกาแฟ|กินชา|กินสลัด|กินส้มตำ|กินหมูกระทะ|อาหารเช้า|อาหารกลางวัน|อาหารเย็น|breakfast|lunch|dinner|snack|\bate\b)/i.test(
      lower
    );
  const isExpenseKeyword =
    /(?:ซื้อ|จ่าย|ค่า|หมดไป|รายจ่าย|โอนค่า|เติมน้ำมัน|ค่ารถ|ค่าข้าว|ค่ากาแฟ|ค่าไฟ|ค่าน้ำ|ค่าเน็ต|bought|paid|spent|expense|cost)/i.test(
      lower
    );
  const isTask =
    /(?:ต้องทำ|ต้องส่ง|ต้องไป|ต้องโทร|ต้องจ่าย|ต้องซื้อ|ต้องเตรียม|ต้องเคลียร์|ต้องเช็ค|ต้องแก้|ต้องอ่าน|ต้องเขียน|อย่าลืม|เตือนให้|ฝากเตือน|ช่วยเตือน|ต้อง|ส่งงาน|ส่งรายงาน|โทรหา|ซักผ้า|ล้างจาน|ทำความสะอาด|todo|to-do|need to|have to|must|don't forget|remember to|remind me|submit|finish)/i.test(
      lower
    );

  // Priority decision tree
  if (isIncome && amount) {
    return {
      category: 'income',
      content: clause,
      amount,
      expenseCategory: 'รายรับ',
    };
  }

  if (amount && (isExpenseKeyword || !isTask)) {
    // If it's clearly a meal with price (e.g. "กินข้าวมันไก่ 60 บาท") vs general expense ("ซื้อกาแฟ 85 บาท")
    const expCat = inferDefaultExpenseCategory({ content: clause });
    return {
      category: isMeal && !/ซื้อ|จ่าย|ค่า/.test(lower) ? 'meal' : 'expense',
      content: clause,
      amount,
      expenseCategory: expCat,
    };
  }

  if (isDream) {
    return { category: 'dream', content: clause };
  }

  if (isIdea) {
    return { category: 'idea', content: clause };
  }

  if (isEvent) {
    return {
      category: 'event',
      content: clause,
      reminderDate,
      reminderTime,
    };
  }

  if (isTask) {
    // Special case: "ต้องจ่ายค่าไฟ 1200 บาท" -> task with expense or expense?
    // If "ต้องจ่าย" / "อย่าลืมจ่าย" with amount, it's a future bill task!
    return {
      category: 'task',
      content: clause,
      amount: /ต้อง|อย่าลืม|พรุ่งนี้/.test(lower) ? undefined : amount,
      reminderDate,
      reminderTime,
    };
  }

  if (isMeal) {
    return {
      category: 'meal',
      content: clause,
      amount,
      expenseCategory: amount ? 'อาหารและเครื่องดื่ม' : undefined,
    };
  }

  if (amount) {
    return {
      category: 'expense',
      content: clause,
      amount,
      expenseCategory: inferDefaultExpenseCategory({ content: clause }),
    };
  }

  return {
    category: 'note',
    content: clause,
    reminderDate,
    reminderTime,
  };
}

export function parseSmartVoiceTranscript(
  rawText: string,
  _language: AppLanguage = 'th'
): ParsedVoiceItem[] {
  const clauses = splitIntoClauses(rawText);
  return clauses.map((clause, idx) => ({
    id: `voice-item-${idx}-${clause.slice(0, 10)}`,
    ...classifyClause(clause),
  }));
}

export function mapSmartCategoryToBuJoMeta(
  category: SmartVoiceCategory
): {
  type: BuJoEntryType;
  folder: string;
  topic: string;
  dimension: LifeDimension;
} {
  switch (category) {
    case 'task':
      return {
        type: 'task',
        folder: 'งาน',
        topic: 'งาน',
        dimension: 'work',
      };
    case 'event':
      return {
        type: 'event',
        folder: 'หน้าหลัก',
        topic: 'นัดหมาย',
        dimension: 'work',
      };
    case 'meal':
      return {
        type: 'meal',
        folder: 'หน้าหลัก',
        topic: 'มื้ออาหาร',
        dimension: 'physical',
      };
    case 'idea':
      return {
        type: 'idea',
        folder: 'คลังไอเดีย',
        topic: 'ไอเดีย',
        dimension: 'growth',
      };
    case 'dream':
      return {
        type: 'dream',
        folder: 'หน้าหลัก',
        topic: 'ความฝัน',
        dimension: 'mental',
      };
    case 'expense':
      return {
        type: 'note',
        folder: 'การเงิน',
        topic: 'การเงิน',
        dimension: 'finance',
      };
    default:
      return {
        type: 'note',
        folder: 'หน้าหลัก',
        topic: 'บันทึกเสียง',
        dimension: inferDimensionFromFolder('หน้าหลัก'),
      };
  }
}
