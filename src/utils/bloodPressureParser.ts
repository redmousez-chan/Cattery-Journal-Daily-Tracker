export interface ParsedBloodPressure {
  systolic: number;
  diastolic: number;
  pulse?: number;
}

export interface ParseBloodPressureOptions {
  /**
   * True when surrounding metadata (e.g. entry topic or tags like #ความดัน / #BP)
   * already establishes blood pressure context, allowing a leading bare pair
   * like "144 77" or "เช้านี้ 144 77".
   */
  hasBpContext?: boolean;
}

export const BLOOD_PRESSURE_CONTEXT_REGEX =
  /ความดัน|ชีพจร|ตัวบน|ตัวล่าง|ค่าบน|ค่าล่าง|blood\s*pressure|\bbp\b|mm\s*hg|\bbpm\b|systolic|diastolic/i;

const THAI_DIGIT_MAP: Record<string, string> = {
  '๐': '0',
  '๑': '1',
  '๒': '2',
  '๓': '3',
  '๔': '4',
  '๕': '5',
  '๖': '6',
  '๗': '7',
  '๘': '8',
  '๙': '9',
};

function normalizeDigits(text: string): string {
  return text.replace(/[๐-๙]/g, (ch) => THAI_DIGIT_MAP[ch] ?? ch);
}

export function isValidBloodPressure(systolic: number, diastolic: number): boolean {
  return (
    Number.isInteger(systolic) &&
    Number.isInteger(diastolic) &&
    systolic >= 60 &&
    systolic <= 260 &&
    diastolic >= 30 &&
    diastolic <= 180 &&
    systolic > diastolic
  );
}

export function isValidPulse(pulse: number): boolean {
  return Number.isInteger(pulse) && pulse >= 35 && pulse <= 220;
}

export function hasBloodPressureContext(text?: string): boolean {
  if (!text) return false;
  return BLOOD_PRESSURE_CONTEXT_REGEX.test(text);
}

const NON_BP_OR_PULSE_UNIT_FOLLOWING_REGEX =
  /^\s*(?:บาท|บ\.|baht\b|thb\b|฿|ก้าว|steps?\b|นาที|mins?\b|minutes?\b|ชม\.?|ชั่วโมง|hrs?\b|hours?\b|%|กม\.?|km\b|กก\.?|kg\b|กรัม|g\b|ml\b|มล\.?|แก้ว|ลิตร|kcal\b|แคล|วัน|เดือน|ปี|น\.|นาฬิกา|โมง|ทุ่ม|am\b|pm\b|ครั้ง(?!\s*\/?\s*นาที|\s*ต่อ\s*นาที)|:\s*\d)/i;

const EXPLICIT_PULSE_PATTERNS = [
  /(?:ชีพจร|อัตราการเต้น(?:ของ)?หัวใจ|หัวใจเต้น|pulse|\bhr\b|heart\s*rate)\s*(?:อยู่ที่|วัดได้|ได้|คือ|[:=@-])?\s*(\d{2,3})(?![\d]|\.\d|,\d{3}|\s*:\s*\d)/i,
  /(?<![\d.,])(\d{2,3})\s*(?:bpm\b|ครั้ง\s*\/\s*นาที|ครั้งต่อนาที)/i,
];

export function parsePulseFromText(raw?: string): number | undefined {
  if (!raw) return undefined;
  const text = normalizeDigits(raw);
  for (const re of EXPLICIT_PULSE_PATTERNS) {
    const m = text.match(re);
    if (m) {
      const val = Number(m[1]);
      if (isValidPulse(val)) return val;
    }
  }
  return undefined;
}

function extractTrailingBarePulse(afterBpText: string): number | undefined {
  if (!afterBpText) return undefined;
  const m = afterBpText.match(
    /^\s*(?:mm\s*hg\b)?\s*(?:[,/／\-–—·•|]\s*|\s+)(\d{2,3})(?![\d]|\.\d|,\d{3})/i
  );
  if (!m) return undefined;
  const afterThird = afterBpText.slice(m[0].length);
  if (NON_BP_OR_PULSE_UNIT_FOLLOWING_REGEX.test(afterThird)) return undefined;
  if (/^\s*[/／]\s*\d/.test(afterThird)) return undefined;
  const val = Number(m[1]);
  return isValidPulse(val) ? val : undefined;
}

const BP_BENIGN_FILLER =
  '(?:\\s*(?:วันนี้|เช้านี้|บ่ายนี้|เย็นนี้|คืนนี้|ก่อนนอน|หลังตื่น|ตอนเช้า|ตอนบ่าย|ตอนเย็น|ตอนกลางคืน|ช่วงเช้า|ช่วงบ่าย|ช่วงเย็น|ล่าสุด|อยู่ที่|วัดได้|ได้|คือ|ค่า|ตัวบน|ค่าบน|บน|systolic|\\bsys\\b|[:=@-])\\s*)*';

const BP_FLEXIBLE_SEPARATOR =
  '(?:\\s*[/／]\\s*|\\s*(?:ทับ|\\bover\\b)\\s*|\\s*[,;]?\\s*(?:ตัวล่าง|ค่าล่าง|ล่าง|diastolic|\\bdia\\b)\\s*(?:อยู่ที่|วัดได้|ได้|คือ|[:=@-])?\\s*|\\s*[-–—,，]\\s*|\\s+)';

// Stage 1a: Explicit systolic/diastolic labels ("ตัวบน 144 ตัวล่าง 77", "ความดันตัวบน 144 ตัวล่าง 77", "systolic 130 diastolic 85")
const LABELED_SYS_DIA_REGEX =
  /(?:ตัวบน|ค่าบน|systolic|\bsys\b)\s*(?:อยู่ที่|วัดได้|ได้|คือ|[:=@-])?\s*(\d{2,3})(?![\d]|\.\d|,\d{3})\s*(?:mm\s*hg\b)?\s*[,;]?\s*(?:ตัวล่าง|ค่าล่าง|ล่าง|diastolic|\bdia\b)\s*(?:อยู่ที่|วัดได้|ได้|คือ|[:=@-])?\s*(\d{2,3})(?![\d]|\.\d|,\d{3})/gi;

// Stage 1b: Explicit BP keyword ("ความดัน", "ความดันโลหิต", "วัดความดัน", "BP", "blood pressure") + flexible separator
const KEYWORD_BP_REGEX = new RegExp(
  `(?:วัด)?(?:ความดัน(?:โลหิต)?|blood\\s*pressure|\\bbp\\b)\\s*${BP_BENIGN_FILLER}(?<![\\d.,])(\\d{2,3})(?![\\d]|\\.\\d|,\\d{3})${BP_FLEXIBLE_SEPARATOR}(\\d{2,3})(?![\\d]|\\.\\d|,\\d{3})`,
  'gi'
);

// Stage 2: Leading pair when metadata (topic/tags) already specifies BP context (e.g. topic="ความดัน", content="144 77")
const CONTEXT_LEADING_BP_REGEX = new RegExp(
  `^\\s*${BP_BENIGN_FILLER}(\\d{2,3})(?![\\d]|\\.\\d|,\\d{3})${BP_FLEXIBLE_SEPARATOR}(\\d{2,3})(?![\\d]|\\.\\d|,\\d{3})`,
  'i'
);

// Stage 3: Standalone slash format ("120/80", "118/76 mmHg") — guards against dates (12/05/2026) and decimals
const STANDALONE_SLASH_BP_REGEX =
  /(?<![\d.,/／])(\d{2,3})\s*[/／]\s*(\d{2,3})(?![\d]|\.\d|,\d{3}|\s*[/／]\s*\d)/g;

/**
 * Parses blood pressure (systolic/diastolic) and optional pulse from typed,
 * voice-dictated, or imported health text.
 *
 * Supported formats:
 * - With slash: "ความดัน 144/77", "BP 120/80", "118/76 mmHg", "120/80"
 * - Without slash (requires BP keyword or explicit BP context):
 *   "ความดัน 144 77", "ความดัน 144-77", "ความดัน 144, 77",
 *   "ความดัน 144 ทับ 77", "ความดัน 144 ตัวล่าง 77", "ตัวบน 144 ตัวล่าง 77"
 * - Optional pulse: "ความดัน 144 77 ชีพจร 72", "ความดัน 144/77 72", "ความดัน 144 77 72"
 *
 * Clinical sanity bounds enforced on all matches:
 * - systolic: 60–260, diastolic: 30–180, systolic > diastolic
 * - pulse: 35–220
 */
export function parseBloodPressureReading(
  raw?: string,
  options?: ParseBloodPressureOptions
): ParsedBloodPressure | null {
  if (!raw) return null;
  const text = normalizeDigits(raw);
  const explicitPulse = parsePulseFromText(text);

  const tryMatch = (
    match: RegExpMatchArray,
    allowTrailingBarePulse: boolean,
    rejectSlashAfterDia: boolean
  ): ParsedBloodPressure | null => {
    const systolic = Number(match[1]);
    const diastolic = Number(match[2]);
    if (!isValidBloodPressure(systolic, diastolic)) return null;

    const matchIndex = match.index ?? 0;
    const afterDia = text.slice(matchIndex + match[0].length);
    if (NON_BP_OR_PULSE_UNIT_FOLLOWING_REGEX.test(afterDia)) return null;
    if (rejectSlashAfterDia && /^\s*[/／]\s*\d/.test(afterDia)) return null;
    if (/^\s*[/／]\s*\d{4}/.test(afterDia)) return null;

    const pulse =
      explicitPulse ??
      (allowTrailingBarePulse ? extractTrailingBarePulse(afterDia) : undefined);

    return pulse !== undefined
      ? { systolic, diastolic, pulse }
      : { systolic, diastolic };
  };

  // 1a. Labeled systolic/diastolic ("ตัวบน 144 ตัวล่าง 77", "ความดันตัวบน 144 ตัวล่าง 77")
  for (const m of text.matchAll(LABELED_SYS_DIA_REGEX)) {
    const parsed = tryMatch(m, true, false);
    if (parsed) return parsed;
  }

  // 1b. Explicit BP keyword + flexible separator ("ความดัน 144 77", "ความดัน 144-77", "ความดัน 144 ทับ 77", etc.)
  for (const m of text.matchAll(KEYWORD_BP_REGEX)) {
    const parsed = tryMatch(m, true, false);
    if (parsed) return parsed;
  }

  // 2. Leading pair when topic/tags already provide BP context (e.g. topic "ความดัน", content "144 77")
  if (options?.hasBpContext) {
    const m = text.match(CONTEXT_LEADING_BP_REGEX);
    if (m) {
      const parsed = tryMatch(m, true, false);
      if (parsed) return parsed;
    }
  }

  // 3. Standalone slash format ("118/76 mmHg", "120/80")
  for (const m of text.matchAll(STANDALONE_SLASH_BP_REGEX)) {
    const matchIndex = m.index ?? 0;
    const afterDia = text.slice(matchIndex + m[0].length);
    const hasMmHgRightAfter = /^\s*mm\s*hg\b/i.test(afterDia);
    const parsed = tryMatch(m, Boolean(options?.hasBpContext || hasMmHgRightAfter), true);
    if (parsed) return parsed;
  }

  return null;
}
