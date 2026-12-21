import {
  formatLocalDateKey,
  inferDefaultExpenseCategory,
  inferDimensionFromFolder,
} from '../data/dimensions';
import { getLogicalTodayDate } from './logicalDate';
import { getWeekdayOfYmd } from './recurrence';
import type {
  AppLanguage,
  BuJoEntryType,
  BuJoRecurrenceEndType,
  BuJoRecurrenceFreq,
  LifeDimension,
  ShoppingCategory,
  ShoppingScope,
} from '../types/journal';

export type SmartVoiceCategory =
  | 'shopping'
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
  rawContent?: string;
  amount?: number;
  expenseCategory?: string;
  shoppingScope?: ShoppingScope;
  shoppingCategory?: ShoppingCategory;
  reminderDate?: string;
  reminderTime?: string;
  remindBeforeMinutes?: number;
  recurrenceFreq?: BuJoRecurrenceFreq;
  recurrenceWeekdays?: number[];
  recurrenceEndType?: BuJoRecurrenceEndType;
  recurrenceCount?: number;
  recurrenceUntil?: string;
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
  shopping: {
    emoji: '🛒',
    labelTh: 'ช้อปปิ้งลิสต์',
    labelEn: 'Shopping List',
    badgeClass:
      'bg-teal-500/12 text-teal-800 dark:text-teal-300 border-teal-500/25',
  },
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
    labelTh: 'To-Do List',
    labelEn: 'To-Do List',
    badgeClass:
      'bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] border-[#2F6B4F]/25',
  },
  event: {
    emoji: '🔔',
    labelTh: 'แจ้งเตือน / นัดหมาย',
    labelEn: 'Reminder / Event',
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

function getTodayKey(): string {
  return formatLocalDateKey(getLogicalTodayDate());
}

function getOffsetDayKey(deltaDays: number): string {
  const d = getLogicalTodayDate();
  d.setDate(d.getDate() + deltaDays);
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
  สิบสอง: 12,
  สิบสี่: 14,
  สามสิบ: 30,
};

function parseThaiOrArabicNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const clean = raw.trim();
  if (THAI_NUM_WORDS[clean] !== undefined) return THAI_NUM_WORDS[clean];
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
}

function parseOptionalThaiMinutes(suffix: string | undefined): string {
  if (!suffix) return '00';
  if (/ครึ่ง/.test(suffix)) return '30';
  const minMatch = suffix.match(/([0-5]?\d)\s*(?:นาที|น\.)?/);
  if (minMatch) {
    const mins = Math.min(59, Math.max(0, Number(minMatch[1])));
    return String(mins).padStart(2, '0');
  }
  return '00';
}

function formatHhMm(hour: number, minute: string | number = '00'): string {
  const h = Math.min(23, Math.max(0, Math.floor(hour)));
  const m =
    typeof minute === 'number'
      ? String(Math.min(59, Math.max(0, Math.floor(minute)))).padStart(2, '0')
      : minute.padStart(2, '0');
  return `${String(h).padStart(2, '0')}:${m}`;
}

export function extractReminderTime(text: string): string | undefined {
  // 1a. Explicit 24h HH:mm with colon (e.g. "17:30", "14:30", "9:00")
  const explicitColon = text.match(
    /(?:^|\s|เวลา\s*|ตอน\s*|ก่อน\s*|at\s+)([01]?\d|2[0-3]):([0-5]\d)(?:\s*น\.?)?(?:\s|$|[^\d])/i
  );
  if (explicitColon) {
    return formatHhMm(Number(explicitColon[1]), explicitColon[2]);
  }

  // 1b. Thai dot-separated HH.mm ONLY when accompanied by explicit time markers ("08.30 น.", "เวลา 14.30", "ตอน 09.30")
  // so decimal prices like "Lunch 12.50" or "Bus 2.50" are never misread as clock times.
  const explicitDotWithSuffix = text.match(
    /(?:^|\s|เวลา\s*|ตอน\s*|ก่อน\s*)([01]?\d|2[0-3])\.([0-5]\d)\s*(?:น\.|นาฬิกา)(?:\s|$|[^\d])/
  );
  if (explicitDotWithSuffix) {
    return formatHhMm(Number(explicitDotWithSuffix[1]), explicitDotWithSuffix[2]);
  }
  const explicitDotWithPrefix = text.match(
    /(?:เวลา|ตอน|ก่อน|\bat)\s+([01]?\d|2[0-3])\.([0-5]\d)(?:\s|$|[^\d])/i
  );
  if (explicitDotWithPrefix) {
    return formatHhMm(Number(explicitDotWithPrefix[1]), explicitDotWithPrefix[2]);
  }

  // 2. Thai "ตี 1..5" (01:00–05:59)
  const thaiEarly = text.match(
    /ตี\s*([1-5]|หนึ่ง|สอง|สาม|สี่|ห้า)(?:\s*(ครึ่ง|[0-5]?\d\s*นาที))?/
  );
  if (thaiEarly) {
    const num = parseThaiOrArabicNumber(thaiEarly[1]);
    if (num && num >= 1 && num <= 5) {
      return formatHhMm(num, parseOptionalThaiMinutes(thaiEarly[2]));
    }
  }

  // 3. Thai "1..6 โมงเย็น" (13:00–18:59)
  const thaiPm = text.match(
    /([1-6]|หนึ่ง|สอง|สาม|สี่|ห้า|หก)\s*โมง\s*(?:(ครึ่ง|[0-5]?\d\s*นาที)\s*)?เย็น|([1-6]|หนึ่ง|สอง|สาม|สี่|ห้า|หก)\s*โมงเย็น(?:\s*(ครึ่ง|[0-5]?\d\s*นาที))?/
  );
  if (thaiPm) {
    const rawHour = thaiPm[1] || thaiPm[3];
    const rawMin = thaiPm[2] || thaiPm[4];
    const num = parseThaiOrArabicNumber(rawHour);
    if (num && num >= 1 && num <= 6) {
      return formatHhMm(num + 12, parseOptionalThaiMinutes(rawMin));
    }
  }

  // 4. Thai "1..5 ทุ่ม" (19:00–23:59)
  const thaiNight = text.match(
    /([1-5]|หนึ่ง|สอง|สาม|สี่|ห้า)\s*ทุ่ม(?:\s*(ครึ่ง|[0-5]?\d\s*นาที))?/
  );
  if (thaiNight) {
    const num = parseThaiOrArabicNumber(thaiNight[1]);
    if (num && num >= 1 && num <= 5) {
      return formatHhMm(num + 18, parseOptionalThaiMinutes(thaiNight[2]));
    }
  }

  // 5. Thai "บ่าย 1..5" / "บ่ายโมง" / "บ่าย 2 ครึ่ง" (13:00–17:59)
  const thaiAfternoon = text.match(
    /บ่าย\s*([1-5]|โมง|หนึ่ง|สอง|สาม|สี่|ห้า)(?:\s*โมง)?(?:\s*(ครึ่ง|[0-5]?\d\s*นาที))?/
  );
  if (thaiAfternoon) {
    const raw = thaiAfternoon[1];
    const num = raw === 'โมง' ? 1 : parseThaiOrArabicNumber(raw);
    if (num && num >= 1 && num <= 5) {
      return formatHhMm(num + 12, parseOptionalThaiMinutes(thaiAfternoon[2]));
    }
  }

  // 6. Thai "6..11 โมงเช้า" OR plain "6..11 โมง" (e.g. "9 โมง", "8 โมงเช้า", "9 โมงครึ่ง", "10 โมง 15")
  const thaiMorningOrPlain = text.match(
    /(1[01]|[6-9]|หก|เจ็ด|แปด|เก้า|สิบเอ็ด|สิบ)\s*โมง(?:\s*เช้า)?(?:\s*(ครึ่ง|[0-5]?\d\s*(?:นาที)?))?(?:\s*เช้า)?/
  );
  if (thaiMorningOrPlain) {
    const num = parseThaiOrArabicNumber(thaiMorningOrPlain[1]);
    if (num && num >= 6 && num <= 11) {
      return formatHhMm(num, parseOptionalThaiMinutes(thaiMorningOrPlain[2]));
    }
  }

  // 7. Plain spoken "1..5 โมง" (Thai afternoon convention: 4 โมง = 16:00, 5 โมง = 17:00)
  const thaiAfternoonPlain = text.match(
    /(?:^|\s|ตอน|เวลา)([1-5]|หนึ่ง|สอง|สาม|สี่|ห้า)\s*โมง(?:\s*(ครึ่ง|[0-5]?\d\s*(?:นาที)?))?/
  );
  if (thaiAfternoonPlain) {
    const num = parseThaiOrArabicNumber(thaiAfternoonPlain[1]);
    if (num && num >= 1 && num <= 5) {
      return formatHhMm(num + 12, parseOptionalThaiMinutes(thaiAfternoonPlain[2]));
    }
  }

  // 8. Thai "X นาฬิกา" / "X น." (e.g. "9 นาฬิกา", "14 น.")
  const thaiClock = text.match(
    /(?:เวลา|ตอน)?\s*([01]?\d|2[0-3])\s*(?:นาฬิกา|น\.)(?:\s*(ครึ่ง|[0-5]?\d\s*นาที))?/
  );
  if (thaiClock) {
    const num = Number(thaiClock[1]);
    if (Number.isFinite(num) && num >= 0 && num <= 23) {
      return formatHhMm(num, parseOptionalThaiMinutes(thaiClock[2]));
    }
  }

  // 9. Noon / Midnight
  if (/เที่ยงครึ่ง/.test(text)) return '12:30';
  if (/เที่ยงคืน|midnight/i.test(text)) return '00:00';
  if (/เที่ยงวัน|ตอนเที่ยง|เที่ยงตรง|\bnoon\b/i.test(text)) return '12:00';

  // 10. English am/pm (e.g. "8am", "9:30 am", "2pm", "5:15 pm")
  const enTime = text.match(/\b(1[0-2]|0?[1-9])(?::([0-5]\d))?\s*(am|pm)\b/i);
  if (enTime) {
    let h = Number(enTime[1]);
    const m = enTime[2] || '00';
    const mer = enTime[3].toLowerCase();
    if (mer === 'pm' && h !== 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
    return formatHhMm(h, m);
  }

  return undefined;
}

function extractRemindBeforeMinutes(text: string): number | undefined {
  if (/(?:ล่วงหน้า|ก่อน)\s*(?:1|หนึ่ง)\s*วัน|1\s*day\s*before/i.test(text)) {
    return 1440;
  }
  if (/(?:ล่วงหน้า|ก่อน)\s*(?:1|หนึ่ง)\s*(?:ชั่วโมง|ชม\.?)|1\s*(?:hour|hr)\s*before/i.test(text)) {
    return 60;
  }
  if (/(?:ล่วงหน้า|ก่อน)\s*(?:30\s*นาที|ครึ่ง\s*(?:ชั่วโมง|ชม\.?))|30\s*(?:min|minute)s?\s*before/i.test(text)) {
    return 30;
  }
  if (/(?:ล่วงหน้า|ก่อน)\s*10\s*นาที|10\s*(?:min|minute)s?\s*before/i.test(text)) {
    return 10;
  }
  return undefined;
}

interface ExtractedRecurrence {
  recurrenceFreq?: BuJoRecurrenceFreq;
  recurrenceWeekdays?: number[];
  recurrenceEndType?: BuJoRecurrenceEndType;
  recurrenceCount?: number;
  recurrenceUntil?: string;
}

const WEEKDAY_PATTERNS: Array<{ dayIndex: number; regex: RegExp }> = [
  { dayIndex: 1, regex: /(?:วัน)?จันทร์|\bmonday\b|\bmon\b/i },
  { dayIndex: 2, regex: /(?:วัน)?อังคาร|\btuesday\b|\btue\b/i },
  { dayIndex: 3, regex: /(?:วัน)?พุธ|\bwednesday\b|\bwed\b/i },
  { dayIndex: 4, regex: /(?:วัน)?พฤหัส(?:บดี)?|\bthursday\b|\bthu\b/i },
  { dayIndex: 5, regex: /(?:วัน)?ศุกร์|\bfriday\b|\bfri\b/i },
  { dayIndex: 6, regex: /(?:วัน)?เสาร์|\bsaturday\b|\bsat\b/i },
  { dayIndex: 0, regex: /วันอาทิตย์|\bsunday\b|\bsun\b/i },
];

export function extractRecurrence(text: string, baseDateKey: string): ExtractedRecurrence {
  const lower = text.toLowerCase();
  let freq: BuJoRecurrenceFreq | undefined;
  let weekdays: number[] | undefined;

  // 1. Check specific weekday recurrence ("ทุกวันจันทร์", "ทุกจันทร์ พุธ ศุกร์", "ทุกวันธรรมดา", "ทุกสุดสัปดาห์")
  if (/ทุกวันธรรมดา|ทุกจันทร์ถึงศุกร์|every\s+weekday|weekdays/i.test(lower)) {
    freq = 'weekly';
    weekdays = [1, 2, 3, 4, 5];
  } else if (/ทุกวันหยุด|ทุกเสาร์\s*[-–]?\s*อาทิตย์|ทุกสุดสัปดาห์|every\s+weekend|weekends/i.test(lower)) {
    freq = 'weekly';
    weekdays = [6, 0];
  } else {
    // Check if "ทุก" / "every" precedes any weekday name(s)
    const hasEveryToken = /ทุกๆ?|every/i.test(lower);
    if (hasEveryToken) {
      const matchedDays = WEEKDAY_PATTERNS.filter((p) => p.regex.test(lower)).map(
        (p) => p.dayIndex
      );
      if (matchedDays.length > 0) {
        freq = 'weekly';
        weekdays = Array.from(new Set(matchedDays));
      }
    }
  }

  // 2. Check Monthly ("ทุกเดือน", "ประจำเดือน", "ทุกสิ้นเดือน", "every month", "monthly")
  if (
    !freq &&
    /(?:ทุกๆ?\s*เดือน|ประจำเดือน|ทุกสิ้นเดือน|ทุกต้นเดือน|ทุกวันที่\s*\d{1,2}|every\s+month|\bmonthly\b)/i.test(
      lower
    )
  ) {
    freq = 'monthly';
  }

  // 3. Check Weekly ("ทุกสัปดาห์", "ทุกอาทิตย์", "ประจำสัปดาห์", "every week", "weekly")
  if (
    !freq &&
    /(?:ทุกๆ?\s*สัปดาห์|ทุกๆ?\s*อาทิตย์|ประจำสัปดาห์|สัปดาห์ละครั้ง|every\s+week|\bweekly\b)/i.test(
      lower
    )
  ) {
    freq = 'weekly';
    weekdays = [getWeekdayOfYmd(baseDateKey)];
  }

  // 4. Check Daily ("ทุกวัน", "ทุกเช้า", "ทุกเย็น", "ทุกคืน", "ประจำวัน", "everyday", "daily")
  if (
    !freq &&
    /(?:ทุกๆ?\s*วัน(?!จันทร์|อังคาร|พุธ|พฤหัส|ศุกร์|เสาร์|อาทิตย์|ที่)|ทุกๆ?\s*(?:เช้า|กลางวัน|เที่ยง|เย็น|คืน|ก่อนนอน)|ประจำวัน|วันละครั้ง|every\s*day|\bdaily\b)/i.test(
      lower
    )
  ) {
    freq = 'daily';
  }

  if (!freq) {
    return {};
  }

  // 5. Optional count duration (e.g. "เป็นเวลา 7 วัน", "7 วัน", "5 ครั้ง", "for 7 days")
  let endType: BuJoRecurrenceEndType = 'never';
  let count: number | undefined;

  const durationMatch = text.match(
    /(?:เป็นเวลา\s*|ติดต่อกัน\s*|นาน\s*|ครบ\s*|อีก\s*|for\s+)?(\d{1,3}|หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ|สิบสี่|สามสิบ)\s*(วัน|ครั้ง|days?|times?)/i
  );
  if (durationMatch) {
    // Guard against matching "ล่วงหน้า 1 วัน" or "วันที่ 7"
    const matchIndex = durationMatch.index ?? 0;
    const prefixSlice = text.slice(Math.max(0, matchIndex - 12), matchIndex);
    if (!/(?:ล่วงหน้า|ก่อน|วันที่)\s*$/.test(prefixSlice)) {
      const parsedCount = parseThaiOrArabicNumber(durationMatch[1]);
      if (parsedCount && parsedCount >= 1 && parsedCount <= 365) {
        endType = 'count';
        count = parsedCount;
      }
    }
  }

  return {
    recurrenceFreq: freq,
    recurrenceWeekdays: weekdays,
    recurrenceEndType: endType,
    recurrenceCount: count,
  };
}

function parseMoneyNumber(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  // Reject leading-zero codes/phone numbers like "08", "0123" (allow decimals like "0.50")
  if (/^0\d/.test(trimmed)) return undefined;

  let normalized = trimmed;
  if (/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(trimmed)) {
    normalized = trimmed.replace(/,/g, '');
  } else if (/^\d+,\d{1,2}$/.test(trimmed)) {
    normalized = trimmed.replace(',', '.');
  } else {
    normalized = trimmed.replace(/,/g, '');
  }

  const val = Number(normalized);
  if (!Number.isFinite(val) || val <= 0 || val >= 10_000_000) return undefined;
  return val;
}

const NON_MONEY_UNIT_FOLLOWING_REGEX =
  /^\s*(?:ก้าว|นาที|ชม\.?|ชั่วโมง|แก้ว|กิโลกรัม|กิโล|โล|กรัม|ขีด|ลิตร|มล\.?|มิลลิลิตร|ชิ้น|ครั้ง|รอบ|น\.|นาฬิกา|โมง|ทุ่ม|วันที่|วัน|เดือน|ปี|สัปดาห์|อาทิตย์|มื้อ|คน|ตัว|อัน|ขวด|กล่อง|ซอง|ถุง|แผ่น|ฟอง|ใบ|ลูก|คู่|ชุด|เม็ด|แคปซูล|ช้อน|ถ้วย|จาน|ชาม|ตอน|บท|หน้า|ข้อ|ห้อง|ชั้น|สาย|%|kcal|cal|steps?|mins?|minutes?|hrs?|hours?|glass(?:es)?|cups?|kg|lbs?|liters?|litres?|l|ml|pcs?|pieces?|items?|times?|reps?|sets?|days?|weeks?|months?|years?|am|pm)(?=\s|$|[,.;!?)]|[^\u0E00-\u0E7Fa-zA-Z])/i;

const NON_MONEY_PREFIX_GUARD_REGEX =
  /(?:(?:วันที่|เดือนที่|พ\.ศ\.|ค\.ศ\.|ตอนที่|บทที่|หน้าที่|ข้อที่|ห้องที่|ชั้นที่|มื้อที่|ตึก|อาคาร|ซอย|หมู่ที่|เลขที่|เบอร์|หมายเลข|รหัส|ลำดับที่|ลำดับ|อันดับที่|อันดับ|ครั้งที่|รอบที่|ชุดที่|รุ่นที่|เวอร์ชัน|เล่มที่|ภาคที่|โต๊ะที่|คิวที่|ชานชาลา|เกต)|(?<!ทา|มาส์ก|ล้าง|เช็ด|บำรุง|พอก)หน้า|(?<!สาม)ชั้น|ห้อง|ข้อ|(?:^|[\s(])(?:ปี|ตอน|หมู่|รุ่น|เล่ม|ภาค|โต๊ะ|คิว|สาย|ประตู|เวลา|ตี|บ่าย|บ่ายโมง|ep\.?|episode|room|floor|page|pg\.?|chapter|ch\.?|part|step|day|no\.?|#|gate|version|v\.|id|code))\s*$/i;

const HEALTH_VITAL_PREFIX_REGEX =
  /(?:ความดัน|น้ำตาลในเลือด|ค่าน้ำตาล|น้ำหนัก|หนัก|ส่วนสูง|อุณหภูมิ|วัดไข้|ชีพจร|หัวใจเต้น|รอบเอว|\bbp\b|\bbmi\b|\btemp\b|\bweight\b)/i;

const ANIMAL_OR_PERSON_ORDINAL_PREFIX_REGEX =
  /(?:^|[\s(])(?:แมว|น้องแมว|เหมียว|หมา|น้องหมา|สุนัข|นก|ปลา|กระต่าย|หนู|สัตว์|คน|พี่|พี่สาว|พี่ชาย|น้อง|น้องสาว|น้องชาย|แม่|พ่อ|ลูก|เพื่อน|คุณ|หมอ|ครู|ทีม|กลุ่ม|บ้าน|หลัง|คัน|ตัว|อัน|แบบ|อย่าง|แผน|งาน|ไฟล์|รูป|ภาพ|คลิป|เพลง|เกม|ด่าน|เลเวล|level|lv\.?|cats?|dogs?|pets?|kitt(?:y|en)|person|team|group|items?|option|test|demo)\s*$/i;

const EXPLICIT_PRODUCT_OR_EXPENSE_HINT_REGEX =
  /(?:อาหาร|ขนม|ทราย|น้ำ|ข้าว|กาแฟ|ชา|หมู|ไก่|ก๋วยเตี๋ยว|สุกี้|ผลไม้|วิน|รถ|มอเตอร์ไซค์|มอไซค์|แท็กซี่|ค่า|ซื้อ|จ่าย|โอน|ของเล่น|ปลอกคอ|แชมพู|ยา|ทิชชู่|บิล|\buber\b|\bgrab\b|\bbolt\b|\bbts\b|\bmrt\b|\btaxi\b|\bbus\b|\btrain\b|\bgas\b|\bfuel\b|\bparking\b|\btoll\b|\bcoffee\b|\btea\b|\blunch\b|\bdinner\b|\bbreakfast\b|\bdrink\b|\bwater\b|\bmilk\b|\bfood\b|\bcafe\b|\bmeal\b|\bsnack\b|\bgrocer(?:y|ies)\b|\blatte\b|\bmatcha\b)/i;

function extractExplicitMoneyAmount(text: string): number | undefined {
  // 1. Explicit leading currency symbols/codes: "฿250", "$12 lunch", "Coffee $5", "Tea £3.50", "€8", "USD 15"
  const leadingCurrencyPattern =
    /(?:฿|THB|\$|£|€|¥|\bUSD\b|\bEUR\b|\bGBP\b)\s*([0-9][0-9,]*(?:[.,][0-9]{1,2})?)/i;
  const leadingMatch = text.match(leadingCurrencyPattern);
  if (leadingMatch && leadingMatch[1]) {
    const val = parseMoneyNumber(leadingMatch[1]);
    if (val !== undefined) return val;
  }

  // 2. Explicit trailing currency units: "85 บาท", "1,200บ.", "Grab 120 baht", "Taxi 20 bucks", "15 dollars"
  const trailingCurrencyPattern =
    /([0-9][0-9,]*(?:[.,][0-9]{1,2})?)\s*(?:บาท|บ\.|baht|thb|฿|bucks?|dollars?|usd|pounds?|gbp|euros?|eur|£|€|\$)(?=\s|$|[,.;!?)]|[^\u0E00-\u0E7Fa-zA-Z])/i;
  const trailingMatch = text.match(trailingCurrencyPattern);
  if (trailingMatch && trailingMatch[1]) {
    const val = parseMoneyNumber(trailingMatch[1]);
    if (val !== undefined) return val;
  }

  // 3. Explicit money action verbs (TH & EN): "Paid 15 parking", "Bought milk 4", "Spent 30 groceries", "จ่าย 50"
  // Ensure the matched number is NOT followed by a non-money unit (e.g. "Bought 2 items", "Bought 2 cups")
  const verbMatch = text.match(
    /(?:ราคา|จ่าย|ค่า|หมดไป|โอน|ซื้อ|ได้เงิน|เงินเข้า|รายรับ|รายจ่าย|\bpaid\b|\bpay\b|\bspent\b|\bspend\b|\bbought\b|\bcost\b)\s*[^\d\n]{0,24}?([0-9][0-9,]*(?:[.,][0-9]{1,2})?)(.*)$/i
  );
  if (verbMatch && verbMatch[1]) {
    const trailing = verbMatch[2] || '';
    if (!NON_MONEY_UNIT_FOLLOWING_REGEX.test(trailing)) {
      const val = parseMoneyNumber(verbMatch[1]);
      if (val !== undefined) return val;
    }
  }

  return undefined;
}

/**
 * Detects short spoken/typed expense items in "[Item] [Amount]" format
 * in both Thai and English (e.g. "น้ำอัดลม 17", "ผลไม้ 45", "มอเตอร์ไซค์รับจ้าง 20",
 * "Coffee 5", "Lunch 12.50", "Uber 18") while strictly rejecting non-money units,
 * clock times, vitals, ordinals ("ตอนที่ 12", "หน้า 45", "ห้อง 302", "ชั้น 5", "ข้อ 1",
 * "Room 302", "Floor 5", "Chapter 3", "Page 45", "Day 12"), and animal/person
 * small numbering ("แมว 1", "แมว 2", "Cat 1", "Cat 2").
 */
function extractBareTrailingExpenseAmount(text: string): number | undefined {
  const trimmed = text.trim();
  if (!trimmed) return undefined;

  // Never treat a clause with a recognized clock time (e.g. "14:30", "9 โมง", "7 am") as a bare-number expense
  if (extractReminderTime(trimmed)) return undefined;

  const match = trimmed.match(
    /^(.+?)\s+(\d+(?:,\d{3})*(?:[.,]\d{1,2})?)\s*(?:บาท|฿|บ\.?|baht|bucks?|dollars?|usd|gbp|eur)?$/i
  );
  if (!match) return undefined;

  const rawLabel = match[1].trim();
  const rawNum = match[2].trim();
  const hasExplicitCurrency =
    /(?:บาท|฿|บ\.?|baht|bucks?|dollars?|usd|gbp|eur)$/i.test(trimmed);

  // Label must contain at least 2 meaningful characters and not be a long narrative sentence
  if (rawLabel.length < 2 || (!hasExplicitCurrency && rawLabel.length > 48)) return undefined;
  // Reject ratios/dates/times attached via slash or colon (e.g. "ความดัน 120/80", "14:30", "20/12")
  if (/[/:]\s*$/.test(rawLabel) || /\d\s*[/:]\s*\d/.test(trimmed)) return undefined;

  const val = parseMoneyNumber(rawNum);
  if (val === undefined) return undefined;

  if (!hasExplicitCurrency) {
    // Reject absurdly large bare numbers (phone/code/ID) without currency symbol
    if (val >= 100_000) return undefined;
    // Reject ordinal/location/date/chapter prefixes ("ตอนที่ 12", "หน้า 45", "ห้อง 302", "ชั้น 5", "ข้อ 1", "Day 12", "Room 5")
    if (NON_MONEY_PREFIX_GUARD_REGEX.test(rawLabel)) return undefined;
    // Reject health measurements ("ความดัน 120", "น้ำหนัก 55", "Weight 60")
    if (HEALTH_VITAL_PREFIX_REGEX.test(rawLabel)) return undefined;

    const isKnownProductOrExpense = EXPLICIT_PRODUCT_OR_EXPENSE_HINT_REGEX.test(rawLabel);
    const hasTwoDecimalCents = /[.,]\d{2}$/.test(rawNum);
    const isAnimalOrPersonOrdinal = ANIMAL_OR_PERSON_ORDINAL_PREFIX_REGEX.test(rawLabel);

    // Reject animal/person/generic ordinal numbering (e.g. "แมว 1", "แมว 2", "Cat 1", "Cat 2", "แมว 10", "คน 5")
    if (isAnimalOrPersonOrdinal && val <= 20 && !isKnownProductOrExpense) {
      return undefined;
    }

    // Reject very small bare numbers (1–4) unless it's a clear decimal price (e.g. 3.50)
    // or a short English food/transport item (e.g. "Coffee 4", "Bus 3") without Thai animal/ordinal wording
    if (val < 5) {
      const isEnglishAsciiLabel = /^[a-zA-Z][a-zA-Z\s'&-]{1,28}$/.test(rawLabel);
      if (!(hasTwoDecimalCents || (isEnglishAsciiLabel && isKnownProductOrExpense))) {
        return undefined;
      }
    }
  }

  return val;
}

/**
 * Relaxed money extractor used ONLY when the user explicitly switches an item
 * to Expense or Income in the review UI (e.g. manually flipping "ลูกอม 3" -> Expense).
 */
export function extractRelaxedMoneyAmount(text: string): number | undefined {
  const explicit = extractExplicitMoneyAmount(text);
  if (explicit !== undefined) return explicit;

  const trailingMatch = text
    .trim()
    .match(/(\d+(?:,\d{3})*(?:[.,]\d{1,2})?)\s*(?:บาท|฿|บ\.?|baht|bucks?|dollars?)?$/i);
  if (trailingMatch && trailingMatch[1]) {
    const val = parseMoneyNumber(trailingMatch[1]);
    if (val !== undefined) return val;
  }

  const anyNumMatch = text.match(/(\d+(?:,\d{3})*(?:[.,]\d{1,2})?)/);
  if (anyNumMatch && anyNumMatch[1]) {
    return parseMoneyNumber(anyNumMatch[1]);
  }
  return undefined;
}

export function extractMoneyAmount(text: string): number | undefined {
  const explicit = extractExplicitMoneyAmount(text);
  if (explicit !== undefined) return explicit;
  return extractBareTrailingExpenseAmount(text);
}

export function detectShoppingScope(text: string): ShoppingScope {
  if (
    /(?:ของบ้าน|ของส่วนกลาง|ส่วนกลาง|ของใช้ในบ้าน|ซื้อเข้าบ้าน|เข้าบ้าน|สำหรับบ้าน|ของครอบครัว|ในบ้าน|\bfamily\b|\bhousehold\b|\bshared\b)/i.test(
      text
    )
  ) {
    return 'family';
  }
  return 'personal';
}

export function inferShoppingCategory(text: string): ShoppingCategory {
  if (
    /(?:แมว|ทรายแมว|อาหารเม็ด|อาหารเปียก|ขนมแมว|แมวเลีย|กระบะทราย|ของเล่นแมว|แชมพูแมว|ปลอกคอ|สัตว์เลี้ยง|\bcat\b|\blitter\b|\bkibble\b|\bpet\b)/i.test(
      text
    )
  ) {
    return 'cat';
  }
  if (
    /(?:ข้าวสาร|ข้าว|นม|ไข่|ขนม|ผลไม้|ผัก|เนื้อ|หมู|ไก่|ปลา|กุ้ง|น้ำดื่ม|น้ำเปล่า|กาแฟ|ชา|เครื่องดื่ม|อาหาร|ซอส|น้ำปลา|ซีอิ๊ว|น้ำมันพืช|น้ำตาล|ขนมปัง|โยเกิร์ต|ไอติม|ไอศกรีม|เบเกอรี่|เนย|ชีส|\bmilk\b|\begg\b|\bbread\b|\bfruit\b|\bveg|\bsnack\b|\bcoffee\b|\btea\b|\bdrink\b|\bfood\b|\bgrocery\b)/i.test(
      text
    )
  ) {
    return 'food';
  }
  if (
    /(?:น้ำยา|ผงซักฟอก|ปรับผ้านุ่ม|ล้างจาน|ถูพื้น|ล้างห้องน้ำ|ซักผ้า|สบู่|ครีมอาบน้ำ|แชมพู|ยาสระผม|ยาสีฟัน|แปรงสีฟัน|ทิชชู่|กระดาษชำระ|ถุงขยะ|ฟองน้ำ|ไม้กวาด|หลอดไฟ|ถ่าน|ของใช้|detergent|softener|soap|shampoo|tissue|toothpaste|cleaner|sponge)/i.test(
      text
    )
  ) {
    return 'home';
  }
  return 'other';
}

export function cleanShoppingTitle(raw: string): string {
  const original = raw.trim();
  if (!original) return original;

  let cleaned = original;
  // Strip repeated command prefixes like "เพิ่ม Shopping List ซื้อน้ำยาปรับผ้านุ่ม" or "ของหมด ต้องซื้อนมสด"
  for (let i = 0; i < 3; i++) {
    const next = cleaned
      .replace(
        /^(?:ช่วย|ฝาก|จด|ใส่|บันทึก|ลง)?\s*(?:เพิ่ม|เข้า|ลง)?\s*(?:ใน|เข้า)?\s*(?:ช้อปปิ้งลิสต์|ช้อปปิ้ง|shopping\s*list|shopping)\s*(?:หน่อย|ด้วย|ให้หน่อย|ว่า|:|-|–)?\s*/i,
        ''
      )
      .replace(
        /^(?:ของหมดแล้ว|ของหมด|หมดแล้ว|หมด)\s*(?:ต้องซื้อ|ซื้อ|คือ|:|-|–)?\s*/i,
        ''
      )
      .replace(
        /^(?:อย่าลืม|ต้อง|ไป|แวะ|ช่วย|ฝาก)?\s*(?:ต้องซื้อ|ซื้อของเข้าบ้าน|ซื้อเข้าบ้าน|ซื้อ|add\s+to\s+shopping\s*list|need\s+to\s+buy|buy)\s*(?:ของ|:|-|–)?\s*/i,
        ''
      )
      .replace(/^[,.;:\-–—•\s]+|[,.;:\-–—\s]+$/g, '')
      .trim();
    if (next === cleaned) break;
    if (next.length >= 2) {
      cleaned = next;
    } else {
      break;
    }
  }

  // Strip trailing scope tags when item name still has substance
  const withoutScope = cleaned
    .replace(
      /\s*(?:ของบ้าน|ของส่วนกลาง|ส่วนกลาง|เข้าบ้าน|ของใช้ในบ้าน|สำหรับบ้าน|ของครอบครัว|\bfor\s+(?:family|home|house)\b)\s*$/i,
      ''
    )
    .trim();
  if (withoutScope.length >= 2) {
    cleaned = withoutScope;
  }

  // Strip trailing explicit price suffix (amount is preserved separately as estimatedPrice)
  const withoutPrice = cleaned
    .replace(/\s*(?:ราคา\s*|ประมาณ\s*)?(?:฿|THB|\$)?\s*[0-9][0-9,]*(?:\.[0-9]{1,2})?\s*(?:บาท|บ\.|baht|thb|฿)\s*$/i, '')
    .trim();
  if (withoutPrice.length >= 2) {
    cleaned = withoutPrice;
  }

  return cleaned.length >= 2 ? cleaned : original;
}

export function cleanTodoTitle(raw: string): string {
  const original = raw.trim();
  if (!original) return original;

  const cleaned = original
    .replace(
      /^(?:ช่วย|ฝาก|จด|ใส่|บันทึก)?\s*(?:เพิ่ม|สร้าง|ใส่|ลง)?\s*(?:ใน|เข้า)?\s*(?:to-?do\s*list|to-?do|ทูดูลิสต์|ทูดู)\s*(?:หน่อย|ด้วย|ให้หน่อย|ว่า|:|-|–)?\s*/i,
      ''
    )
    .replace(/^[,.;:\-–—•\s]+|[,.;:\-–—\s]+$/g, '')
    .trim();

  return cleaned.length >= 2 ? cleaned : original;
}

function cleanClause(raw: string): string {
  let cleaned = raw
    .replace(
      /^(?:แล้วก็|และก็|แล้ว|และ|ส่วนเรื่อง|ส่วน|นอกจากนี้|อีกอย่าง(?:คือ)?|ต่อมา|อ้อ|เออ|คือว่า|and also|also|then|plus|oh and|and)\s*/i,
      ''
    )
    .replace(/^[,.;:\-–—•\s]+|[,;:\-–—\s]+$/g, '')
    .trim();
  if (
    cleaned.endsWith('.') &&
    !/(?:ชม|น|บ|กก|กม|มล|พ\.ศ|ค\.ศ|ดร|นพ|พญ|ม\.ค|ก\.พ|มี\.ค|เม\.ย|พ\.ค|มิ\.ย|ก\.ค|ส\.ค|ก\.ย|ต\.ค|พ\.ย|ธ\.ค)\.$/.test(
      cleaned
    )
  ) {
    cleaned = cleaned.replace(/\.+$/, '').trim();
  }
  return cleaned;
}

export function splitIntoClauses(rawText: string): string[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  // 1. Insert delimiters at natural multi-intent Thai & English clause boundaries
  const marked = normalized
    // Newlines and semicolons always separate items
    .replace(/\n+/g, ' ||| ')
    .replace(/[;]/g, ' ||| ')
    // Strong Thai connectors between separate thoughts
    .replace(
      /\s*(?:แล้วก็|และก็|แล้วอย่าลืม|และอย่าลืม|นอกจากนี้|อีกอย่างคือ|อีกอย่าง|ส่วนเรื่อง|ส่วนไอเดีย|ส่วนงาน|ส่วนรายจ่าย|ส่วนช้อปปิ้ง|ส่วนพรุ่งนี้|แล้วพรุ่งนี้)\s*/g,
      (m) => {
        if (/อย่าลืม/.test(m)) return ' ||| อย่าลืม';
        if (/ไอเดีย/.test(m)) return ' ||| ไอเดีย';
        if (/งาน/.test(m)) return ' ||| งาน';
        if (/รายจ่าย/.test(m)) return ' ||| รายจ่าย';
        if (/ช้อปปิ้ง/.test(m)) return ' ||| ช้อปปิ้ง';
        if (/พรุ่งนี้/.test(m)) return ' ||| พรุ่งนี้';
        return ' ||| ';
      }
    )
    // Split after "บาท" when followed by a new action/intent verb
    .replace(
      /(บาท|บ\.|baht)\s*(?:แล้ว|และ|กับ|ส่วน)?\s*(?=(?:ซื้อ|จ่าย|กิน|ทาน|ดื่มน้ำ|กินน้ำ|ต้อง|อย่าลืม|แจ้งเตือน|เตือน|นัด|ประชุม|โทร|ส่ง|เคลียร์|ไป|ฝัน|ไอเดีย|อยาก|ได้รับ|ได้เงิน|เงินเข้า|โอน|ค่า|มื้อ|วันนี้|พรุ่งนี้|บันทึก|โน้ต|ช้อปปิ้ง|shopping|to-?do|ทูดู|ของหมด|เพิ่ม|note|task|buy|bought|paid|spent|need|remember|don't forget|remind|meeting|idea|dream))/gi,
      '$1 ||| '
    )
    // Split on Thai "แล้ว" / "และ" / "ส่วน" when followed by strong intent trigger
    .replace(
      /\s+(?:แล้ว|และ|ส่วน)\s*(?=(?:เพิ่ม\s*(?:ช้อปปิ้ง|shopping|to-?do|ทูดู)|ช้อปปิ้ง|shopping|to-?do|ทูดู|ของหมด|ต้อง|อย่าลืม|แจ้งเตือน|เตือนให้|ฝากเตือน|ช่วยเตือน|ซื้อ|จ่าย|กิน|ทาน|ดื่มน้ำ|กินน้ำ|นัด|ประชุม|ฝัน|ไอเดีย|ได้รับ|ได้เงิน|เงินเข้า|โทรหา|ส่งงาน|ส่งรายงาน|เคลียร์|ซักผ้า|ล้างจาน|ไปหา|ค่า))/gi,
      ' ||| '
    )
    // Split space-separated multi-intent clauses (e.g. "ซื้อน้ำยาปรับผ้านุ่ม ส่งรายงาน 5 โมงเย็น และดื่มน้ำ 2 แก้ว")
    // Avoid splitting right after command prefixes like "เพิ่ม", "ของหมด", "อย่าลืม", "ต้อง"
    .replace(
      /([^\s]{3,})\s+(?=(?:ส่งรายงาน|ส่งงาน|เคลียร์|อย่าลืม|ต้องทำ|ต้องส่ง|ต้องซื้อ|ช้อปปิ้งลิสต์|shopping\s*list|to-?do\s*list|ทูดูลิสต์|แจ้งเตือน|เตือนให้|ดื่มน้ำ|กินน้ำ))/gi,
      (match, prevToken: string) => {
        if (
          /(?:เพิ่ม|ใส่|ลง|จด|บันทึก|เข้า|ของหมด|หมดแล้ว|อย่าลืม|ต้อง|ช่วย|ฝาก|แล้ว|และ|หรือ|กับ|ที่|จะ|ให้|ใน|to-?do|ทูดู|list|ลิสต์|ช้อปปิ้ง|shopping)$/i.test(
            prevToken
          )
        ) {
          return match;
        }
        return `${prevToken} ||| `;
      }
    )
    // English multi-intent dividers
    .replace(
      /\s*(?:,\s*and\s+|\band also\b|\balso\b|\band then\b|\bplus\b|\band don't forget\b|\band remember to\b|\band remind me\b|\band I need to\b|\band need to\b|\band drink\b|\band buy\b|\band submit\b)/gi,
      (m) => {
        if (/don't forget|remember|remind|need to|drink|buy|submit/i.test(m)) {
          return ` ||| ${m.replace(/^[\s,]*and\s+/i, '').trim()} `;
        }
        return ' ||| ';
      }
    );

  // Split space-separated sequences of short expense items (TH & EN: e.g. "น้ำอัดลม 17 ผลไม้ 45 มอเตอร์ไซค์รับจ้าง 20", "Coffee 5 Lunch 12.50 Uber 18")
  // ONLY when every resulting chunk is a valid money item, preventing false splits on normal sentences.
  const splitMultiShortExpenses = (segment: string): string[] => {
    const trimmed = segment.trim();
    if (!trimmed) return [];
    const candidate = trimmed.replace(
      /(\d+(?:,\d{3})*(?:[.,]\d{1,2})?\s*(?:บาท|บ\.|baht|thb|฿|bucks?|dollars?|usd|pounds?|gbp|euros?|eur|£|€|\$)?)(?:\s+(?:และ|กับ|แล้ว|and)?\s*)(?=[^\d\s])/gi,
      (full, numToken: string, offset: number, source: string) => {
        const after = source.slice(offset + full.length);
        if (NON_MONEY_UNIT_FOLLOWING_REGEX.test(after)) {
          return full;
        }
        return `${numToken} ||| `;
      }
    );
    if (!candidate.includes('|||')) return [trimmed];
    const parts = candidate
      .split('|||')
      .map(cleanClause)
      .filter((s) => s.length >= 2);
    if (
      parts.length >= 2 &&
      parts.every(
        (p) =>
          extractExplicitMoneyAmount(p) !== undefined ||
          extractBareTrailingExpenseAmount(p) !== undefined
      )
    ) {
      return parts;
    }
    return [trimmed];
  };

  // Also split on commas (avoiding thousand separators like 1,200) and space-separated short expense lists
  const roughParts = marked
    .split('|||')
    .flatMap((part) => {
      const trimmed = part.trim();
      if (!trimmed.includes(',')) return [trimmed];
      // Avoid splitting thousand separators like 1,200
      const commaParts = trimmed.split(/,(?!\d)/);
      if (commaParts.length > 1 && commaParts.every((p) => p.trim().length >= 3)) {
        return commaParts;
      }
      return [trimmed];
    })
    .flatMap((part) => splitMultiShortExpenses(part))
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

    const exactIdx = deduped.findIndex((existing) => normalizeForCompare(existing) === norm);
    if (exactIdx !== -1) continue;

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

export const HEALTH_VOICE_REGEX =
  /(?:กินยา|ทานยา|ป้อนยา|วิตามิน|อาหารเสริม|ความดัน|วัดความดัน|น้ำตาลในเลือด|ออกกำลัง|เดิน|วิ่ง|โยคะ|หาหมอ|พบหมอ|หมอฟัน|โรงพยาบาล|คลินิก|ฉีดวัคซีน|ตรวจสุขภาพ|ดื่มน้ำ|สุขภาพ|medicine|medication|pill|vitamin|doctor|clinic|hospital|blood pressure|health)/i;

export const WORK_VOICE_REGEX =
  /(?:ประชุม|ส่งงาน|ส่งรายงาน|รายงาน|โปรเจกต์|ลูกค้า|ออฟฟิศ|เอกสาร|พรีเซนต์|สัมภาษณ์|work|meeting|project|report|client|office|submit)/i;

function classifyClause(clause: string): Omit<ParsedVoiceItem, 'id'> {
  const lower = clause.toLowerCase();
  const explicitAmount = extractExplicitMoneyAmount(clause);
  const reminderTime = extractReminderTime(clause);
  const remindBeforeMinutes = extractRemindBeforeMinutes(clause);

  const reminderDate = /มะรืน|day after tomorrow/i.test(clause)
    ? getOffsetDayKey(2)
    : /พรุ่งนี้|tomorrow/i.test(clause)
    ? getOffsetDayKey(1)
    : undefined;

  const baseDateKey = reminderDate || getTodayKey();
  const recurrence = extractRecurrence(clause, baseDateKey);
  const hasRecurrence = Boolean(recurrence.recurrenceFreq && recurrence.recurrenceFreq !== 'none');

  const isIncome =
    /(?:รายรับ|ได้รับเงิน|ได้เงิน|เงินเข้า|เงินเดือน|โบนัส|เงินคืน|ได้คืน|ขายได้|รับโอน|ค่าจ้าง|ค่าขนม|income|salary|received|refund|earned|bonus)/i.test(
      lower
    );
  const isExplicitShoppingList =
    /(?:ช้อปปิ้งลิสต์|ช้อปปิ้ง|shopping\s*list|\bshopping\b|ต้องซื้อ|ของหมด|ซื้อของเข้าบ้าน|ซื้อเข้าบ้าน|จดซื้อ|ลิสต์ซื้อ|buy\s+list|need\s+to\s+buy|\bout\s+of\b)/i.test(
      lower
    );
  const isExplicitTodo =
    /(?:to-?do\s*list|\bto-?do\b|ทูดูลิสต์|ทูดู)/i.test(lower);
  const isBuyKeyword = /(?:^|\s|อย่าลืม|ต้อง|ไป|แวะ|ช่วย|ฝาก)(?:ซื้อ|\bbuy\b)/i.test(lower);
  const isDream =
    /(?:ฝันว่า|ฝันเห็น|ความฝัน|เมื่อคืนฝัน|ฝันถึง|dreamed|dreamt|nightmare|\bdream\b)/i.test(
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
  const isReminderIntent =
    /(?:แจ้งเตือน|เตือนให้|ฝากเตือน|ช่วยเตือน|ตั้งเตือน|เตือนด้วย|เตือนฉัน|เตือนกิน|เตือนทาน|remind me|set a reminder|\breminder\b)/i.test(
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
    /(?:to-?do|ทูดู|ต้องทำ|ต้องส่ง|ต้องไป|ต้องโทร|ต้องจ่าย|ต้องเตรียม|ต้องเคลียร์|ต้องเช็ค|ต้องแก้|ต้องอ่าน|ต้องเขียน|อย่าลืม|ต้อง|ส่งงาน|ส่งรายงาน|เคลียร์|โทรหา|ซักผ้า|ล้างจาน|ทำความสะอาด|need to|have to|must|don't forget|remember to|submit|finish)/i.test(
      lower
    );

  // Only infer bare trailing "[Item] [Amount]" when the clause is not a dream/idea/event/reminder/task/time
  const allowBareTrailingExpense =
    !isDream &&
    !isIdea &&
    !isEvent &&
    !isReminderIntent &&
    !hasRecurrence &&
    !isTask &&
    !reminderTime;
  const bareAmount = allowBareTrailingExpense
    ? extractBareTrailingExpenseAmount(clause)
    : undefined;
  const amount = explicitAmount ?? bareAmount;

  const schedulePayload = {
    reminderDate,
    reminderTime,
    remindBeforeMinutes,
    ...recurrence,
  };

  // Priority decision tree
  if (isIncome && amount) {
    return {
      category: 'income',
      content: clause,
      rawContent: clause,
      amount,
      expenseCategory: 'รายรับ',
    };
  }

  // Explicit Shopping List commands ("เพิ่ม Shopping List ซื้อน้ำยาปรับผ้านุ่ม", "ต้องซื้อนม", "ของหมด...")
  if (isExplicitShoppingList) {
    const cleanedName = cleanShoppingTitle(clause);
    return {
      category: 'shopping',
      content: cleanedName,
      rawContent: clause,
      amount,
      shoppingScope: detectShoppingScope(clause),
      shoppingCategory: inferShoppingCategory(clause),
    };
  }

  // Explicit To-Do List commands ("เพิ่ม to-do เคลียร์อีเมล")
  if (isExplicitTodo) {
    return {
      category: 'task',
      content: cleanTodoTitle(clause),
      rawContent: clause,
      ...schedulePayload,
    };
  }

  // Already-paid expense when an explicit or bare short-form money amount is present
  // (e.g. "ซื้อกาแฟ 60 บาท", "น้ำอัดลม 17", "Coffee 5", "Lunch 12.50", "$12 lunch", "Paid 15 parking", "Bought milk 4")
  if (amount && (isExpenseKeyword || (!isTask && !isReminderIntent && !hasRecurrence))) {
    const expCat = inferDefaultExpenseCategory({ content: clause });
    const isNarrativeMeal =
      isMeal &&
      /(?:มื้อเช้า|มื้อกลางวัน|มื้อเที่ยง|มื้อเย็น|กิน|ทาน|\bate\b|\bhad\b)/i.test(lower) &&
      !isExpenseKeyword &&
      !/(?:฿|\$|£|€|\bbucks?\b|\bdollars?\b)/i.test(lower);
    return {
      category: isNarrativeMeal ? 'meal' : 'expense',
      content: clause,
      rawContent: clause,
      amount,
      expenseCategory: expCat,
    };
  }

  if (isDream) {
    return { category: 'dream', content: clause, rawContent: clause };
  }

  if (isIdea) {
    return { category: 'idea', content: clause, rawContent: clause };
  }

  // Explicit appointment, explicit reminder command ("แจ้งเตือนให้...", "เตือนให้กินยา..."), or recurring schedule
  if (isEvent || isReminderIntent || hasRecurrence) {
    return {
      category: 'event',
      content: clause,
      rawContent: clause,
      ...schedulePayload,
      // Default to 08:00 if user asked for a recurring reminder without mentioning a clock hour
      reminderTime: reminderTime || (hasRecurrence && isReminderIntent ? '08:00' : undefined),
    };
  }

  // Buy intent without paid money amount -> Shopping List (e.g. "ซื้อน้ำยาปรับผ้านุ่ม", "อย่าลืมซื้อไข่ไก่")
  if (isBuyKeyword && !amount) {
    const cleanedName = cleanShoppingTitle(clause);
    return {
      category: 'shopping',
      content: cleanedName,
      rawContent: clause,
      shoppingScope: detectShoppingScope(clause),
      shoppingCategory: inferShoppingCategory(clause),
    };
  }

  if (isTask) {
    return {
      category: 'task',
      content: cleanTodoTitle(clause),
      rawContent: clause,
      amount: /ต้อง|อย่าลืม|พรุ่งนี้/.test(lower) ? undefined : explicitAmount,
      ...schedulePayload,
    };
  }

  if (isMeal) {
    return {
      category: 'meal',
      content: clause,
      rawContent: clause,
      amount,
      expenseCategory: amount ? 'อาหารและเครื่องดื่ม' : undefined,
      ...schedulePayload,
    };
  }

  if (amount) {
    return {
      category: 'expense',
      content: clause,
      rawContent: clause,
      amount,
      expenseCategory: inferDefaultExpenseCategory({ content: clause }),
    };
  }

  // If a standalone spoken sentence has a clear clock time (e.g. "กินยา 9 โมง"), promote to Reminder/Event
  if (reminderTime) {
    return {
      category: 'event',
      content: clause,
      rawContent: clause,
      ...schedulePayload,
    };
  }

  return {
    category: 'note',
    content: clause,
    rawContent: clause,
    ...schedulePayload,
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
  category: SmartVoiceCategory,
  content = ''
): {
  type: BuJoEntryType;
  folder: string;
  topic: string;
  dimension: LifeDimension;
} {
  const isHealth = HEALTH_VOICE_REGEX.test(content);
  const isWork = WORK_VOICE_REGEX.test(content);
  const isPet =
    /(?:แมว|หมา|สุนัข|สัตว์เลี้ยง|ทรายแมว|อาหารเม็ด|อาบน้ำแมว|น้องเหมียว|cat|pet|dog)/i.test(
      content
    );
  const isFinance =
    /(?:ค่าไฟ|ค่าน้ำ|ค่าเน็ต|ค่าบ้าน|จ่ายบิล|โอนเงิน|ออมเงิน|บิล|bill|rent)/i.test(content);

  switch (category) {
    case 'task':
      if (isHealth && !isWork) {
        return {
          type: 'task',
          folder: 'สุขภาพ',
          topic: 'สุขภาพ',
          dimension: 'physical',
        };
      }
      if (isFinance && !isWork) {
        return {
          type: 'task',
          folder: 'การเงิน',
          topic: 'การเงิน',
          dimension: 'finance',
        };
      }
      return {
        type: 'task',
        folder: isWork ? 'งาน' : 'หน้าหลัก',
        topic: isWork ? 'งาน' : 'ต้องทำ',
        dimension: isWork ? 'work' : 'growth',
      };
    case 'event':
      if (isHealth && !isWork) {
        return {
          type: 'event',
          folder: 'สุขภาพ',
          topic: 'สุขภาพ',
          dimension: 'physical',
        };
      }
      if (isPet && !isWork) {
        return {
          type: 'event',
          folder: 'หน้าหลัก',
          topic: 'สัตว์เลี้ยง',
          dimension: 'relationships',
        };
      }
      if (isFinance && !isWork) {
        return {
          type: 'event',
          folder: 'การเงิน',
          topic: 'การเงิน',
          dimension: 'finance',
        };
      }
      if (isWork) {
        return {
          type: 'event',
          folder: 'งาน',
          topic: 'นัดหมาย',
          dimension: 'work',
        };
      }
      return {
        type: 'event',
        folder: 'หน้าหลัก',
        topic: 'แจ้งเตือน',
        dimension: 'growth',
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
    case 'shopping':
      return {
        type: 'note',
        folder: 'ช้อปปิ้งลิสต์',
        topic: 'ช้อปปิ้งลิสต์',
        dimension: 'growth',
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
        folder: isHealth ? 'สุขภาพ' : 'หน้าหลัก',
        topic: isHealth ? 'สุขภาพ' : 'บันทึกเสียง',
        dimension: isHealth ? 'physical' : inferDimensionFromFolder('หน้าหลัก'),
      };
  }
}
