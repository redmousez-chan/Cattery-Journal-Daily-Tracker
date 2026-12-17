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
} from '../types/journal';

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
  // 1. Explicit 24h HH:mm or HH.mm (e.g. "17:30", "08.30 น.", "9:00")
  const explicit = text.match(
    /(?:^|\s|เวลา\s*|ตอน\s*|ก่อน\s*)([01]?\d|2[0-3])[:.]([0-5]\d)(?:\s*น\.?)?(?:\s|$|[^\d])/
  );
  if (explicit) {
    return formatHhMm(Number(explicit[1]), explicit[2]);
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
  const marked = normalized
    // Newlines and semicolons always separate items
    .replace(/\n+/g, ' ||| ')
    .replace(/[;]/g, ' ||| ')
    // Strong Thai connectors between separate thoughts
    .replace(
      /\s*(?:แล้วก็|และก็|แล้วอย่าลืม|และอย่าลืม|นอกจากนี้|อีกอย่างคือ|อีกอย่าง|ส่วนเรื่อง|ส่วนไอเดีย|ส่วนงาน|ส่วนรายจ่าย|ส่วนพรุ่งนี้|แล้วพรุ่งนี้)\s*/g,
      (m) => {
        if (/อย่าลืม/.test(m)) return ' ||| อย่าลืม';
        if (/ไอเดีย/.test(m)) return ' ||| ไอเดีย';
        if (/งาน/.test(m)) return ' ||| งาน';
        if (/รายจ่าย/.test(m)) return ' ||| รายจ่าย';
        if (/พรุ่งนี้/.test(m)) return ' ||| พรุ่งนี้';
        return ' ||| ';
      }
    )
    // Split after "บาท" when followed by a new action/intent verb
    .replace(
      /(บาท|บ\.|baht)\s*(?:แล้ว|และ|กับ|ส่วน)?\s*(?=(?:ซื้อ|จ่าย|กิน|ทาน|ต้อง|อย่าลืม|แจ้งเตือน|เตือน|นัด|ประชุม|โทร|ส่ง|ไป|ฝัน|ไอเดีย|อยาก|ได้รับ|ได้เงิน|เงินเข้า|โอน|ค่า|มื้อ|วันนี้|พรุ่งนี้|บันทึก|โน้ต|note|task|buy|bought|paid|spent|need|remember|don't forget|remind|meeting|idea|dream))/gi,
      '$1 ||| '
    )
    // Split on Thai "แล้ว" / "และ" / "ส่วน" when followed by strong intent trigger
    .replace(
      /\s+(?:แล้ว|และ|ส่วน)\s*(?=(?:ต้อง|อย่าลืม|แจ้งเตือน|เตือนให้|ฝากเตือน|ช่วยเตือน|ซื้อ|จ่าย|กิน|ทาน|นัด|ประชุม|ฝัน|ไอเดีย|ได้รับ|ได้เงิน|เงินเข้า|โทรหา|ส่งงาน|ส่งรายงาน|ไปหา|ค่า))/g,
      ' ||| '
    )
    // English multi-intent dividers
    .replace(
      /\s*(?:,\s*and\s+|\band also\b|\balso\b|\band then\b|\bplus\b|\band don't forget\b|\band remember to\b|\band remind me\b|\band I need to\b|\band need to\b)/gi,
      (m) => {
        if (/don't forget|remember|remind|need to/i.test(m)) {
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
  const amount = extractMoneyAmount(clause);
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
    /(?:ต้องทำ|ต้องส่ง|ต้องไป|ต้องโทร|ต้องจ่าย|ต้องซื้อ|ต้องเตรียม|ต้องเคลียร์|ต้องเช็ค|ต้องแก้|ต้องอ่าน|ต้องเขียน|อย่าลืม|ต้อง|ส่งงาน|ส่งรายงาน|โทรหา|ซักผ้า|ล้างจาน|ทำความสะอาด|todo|to-do|need to|have to|must|don't forget|remember to|submit|finish)/i.test(
      lower
    );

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
      amount,
      expenseCategory: 'รายรับ',
    };
  }

  if (amount && (isExpenseKeyword || (!isTask && !isReminderIntent && !hasRecurrence))) {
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

  // Explicit appointment, explicit reminder command ("แจ้งเตือนให้...", "เตือนให้กินยา..."), or recurring schedule
  if (isEvent || isReminderIntent || hasRecurrence) {
    return {
      category: 'event',
      content: clause,
      ...schedulePayload,
      // Default to 08:00 if user asked for a recurring reminder without mentioning a clock hour
      reminderTime: reminderTime || (hasRecurrence && isReminderIntent ? '08:00' : undefined),
    };
  }

  if (isTask) {
    return {
      category: 'task',
      content: clause,
      amount: /ต้อง|อย่าลืม|พรุ่งนี้/.test(lower) ? undefined : amount,
      ...schedulePayload,
    };
  }

  if (isMeal) {
    return {
      category: 'meal',
      content: clause,
      amount,
      expenseCategory: amount ? 'อาหารและเครื่องดื่ม' : undefined,
      ...schedulePayload,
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

  // If a standalone spoken sentence has a clear clock time (e.g. "กินยา 9 โมง"), promote to Reminder/Event
  if (reminderTime) {
    return {
      category: 'event',
      content: clause,
      ...schedulePayload,
    };
  }

  return {
    category: 'note',
    content: clause,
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
