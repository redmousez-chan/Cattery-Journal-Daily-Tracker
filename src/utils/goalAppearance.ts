import { DIMENSION_MAP } from '../data/dimensions';
import { formatCalendarDateKey } from './logicalDate';
import type { DailyTrackerLog, Goal, LifeDimension } from '../types/journal';

export interface GoalAccentOption {
  id: string;
  hex: string;
  labelTh: string;
  labelEn: string;
}

export const GOAL_ACCENT_PALETTE: GoalAccentOption[] = [
  { id: 'forest', hex: '#2F6B4F', labelTh: 'เขียวใบไม้', labelEn: 'Forest' },
  { id: 'sky', hex: '#3B82C4', labelTh: 'ฟ้าใส', labelEn: 'Sky' },
  { id: 'teal', hex: '#2E9086', labelTh: 'มิ้นต์', labelEn: 'Mint' },
  { id: 'lavender', hex: '#7B61B8', labelTh: 'ลาเวนเดอร์', labelEn: 'Lavender' },
  { id: 'amber', hex: '#D98A2B', labelTh: 'อำพัน', labelEn: 'Amber' },
  { id: 'coral', hex: '#D96B4F', labelTh: 'พีชส้ม', labelEn: 'Coral' },
  { id: 'rose', hex: '#C95A7A', labelTh: 'ชมพูโรส', labelEn: 'Rose' },
  { id: 'sage', hex: '#5E8C61', labelTh: 'เขียวเสจ', labelEn: 'Sage' },
  { id: 'indigo', hex: '#4F63B5', labelTh: 'น้ำเงินคราม', labelEn: 'Indigo' },
  { id: 'cocoa', hex: '#9A6540', labelTh: 'คาราเมล', labelEn: 'Cocoa' },
];

export const GOAL_ICON_PRESETS: string[] = [
  '💧',
  '🏃',
  '📖',
  '💰',
  '🧘',
  '😴',
  '🥗',
  '🧹',
  '✍️',
  '🌿',
  '🎯',
  '🚶',
  '💪',
  '🎨',
  '💊',
  '☀️',
];

export const DEFAULT_ICON_BY_DIMENSION: Record<LifeDimension, string> = {
  physical: '🏃',
  mental: '🧘',
  work: '🎯',
  finance: '💰',
  relationships: '💛',
  growth: '📖',
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidGoalAccentHex(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value.trim());
}

export function resolveGoalAccentColor(
  goal: Pick<Goal, 'accentColor' | 'dimension'> & { title?: string }
): string {
  if (isValidGoalAccentHex(goal.accentColor)) {
    return goal.accentColor.trim();
  }
  const suggested = goal.title ? suggestGoalAppearance(goal.title) : null;
  if (suggested?.accentColor) {
    return suggested.accentColor;
  }
  return DIMENSION_MAP[goal.dimension]?.accentHex || '#2F6B4F';
}

export function resolveGoalIcon(
  goal: Pick<Goal, 'icon' | 'dimension'> & { title?: string }
): string {
  const savedIcon = typeof goal.icon === 'string' ? goal.icon.trim() : '';
  const dimDefault = DEFAULT_ICON_BY_DIMENSION[goal.dimension] || '🎯';
  // For legacy goals without an icon OR still holding only the generic dimension default (e.g. 🏃 on water/sleep goals),
  // apply Smart Keyword Suggestion so physical health goals show distinct icons (💧, 😴, 🏃, 🥗, etc.)
  if (!savedIcon || savedIcon === dimDefault) {
    const suggested = goal.title ? suggestGoalAppearance(goal.title) : null;
    if (suggested?.icon) {
      return suggested.icon;
    }
  }
  return savedIcon || dimDefault;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = isValidGoalAccentHex(hex) ? hex.trim() : '#2F6B4F';
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Returns CSS custom properties so any goal card or heatmap card automatically
 * adapts its pastel wash & dashed border in Pastel Stationery theme without touching Classic theme.
 */
export function buildGoalColorVars(accentHex: string): Record<string, string> {
  const safe = isValidGoalAccentHex(accentHex) ? accentHex.trim() : '#2F6B4F';
  return {
    '--goal-accent': safe,
    '--goal-pastel-bg': hexToRgba(safe, 0.08),
    '--goal-pastel-bg-dark': hexToRgba(safe, 0.16),
    '--goal-pastel-border': hexToRgba(safe, 0.48),
    '--goal-pastel-border-dark': hexToRgba(safe, 0.52),
  };
}

export interface GoalSmartSuggestion {
  icon: string;
  accentColor: string;
  matchedKeyword: string;
}

interface SuggestionRule {
  pattern: RegExp;
  icon: string;
  accentColor: string;
  preprocess?: (text: string) => string;
}

const NON_DRINKING_WATER_PHRASES_RE =
  /ว่ายน้ำ|รดน้ำ|อาบน้ำ|น้ำตาล|น้ำหนัก|น้ำหวาน|น้ำอัดลม|น้ำหอม|น้ำแข็ง|น้ำปลา|น้ำจิ้ม|น้ำมัน|น้ำซุป|น้ำแกง/gi;
const BEDTIME_MODIFIER_RE = /ก่อนเข้านอน|ก่อนนอน|before\s*bed|bedtime/gi;

const SMART_SUGGESTION_RULES: SuggestionRule[] = [
  {
    pattern: /(ดื่มน้ำ|กินน้ำ|จิบน้ำ|น้ำเปล่า|น้ำสะอาด|น้ำดื่ม|น้ำ|water|hydrat)/i,
    icon: '💧',
    accentColor: '#3B82C4',
    preprocess: (t) => t.replace(NON_DRINKING_WATER_PHRASES_RE, ''),
  },
  {
    pattern: /(เข้านอน|นอนหลับ|การนอน|นอน|หลับ|งีบ|sleep|nap)/i,
    icon: '😴',
    accentColor: '#7B61B8',
    preprocess: (t) => t.replace(BEDTIME_MODIFIER_RE, ''),
  },
  {
    pattern:
      /(เดิน|วิ่ง|ออกกำลังกาย|ออกกำลัง|ก้าว|ฟิตเนส|เวท|คาร์ดิโอ|แพลงก์|วิดพื้น|walk|step|run|jog|workout|exercise|gym|fitness|cardio)/i,
    icon: '🏃',
    accentColor: '#2F6B4F',
  },
  {
    pattern:
      /(ออม|เก็บเงิน|รายจ่าย|รายรับ|บัญชี|งบ|ลงทุน|ประหยัด|เงิน|หยอดกระปุก|save|saving|budget|money|finance|expense|invest)/i,
    icon: '💰',
    accentColor: '#D98A2B',
  },
  {
    pattern: /(อ่าน|หนังสือ|เรียน|ภาษา|ทบทวน|สอบ|คอร์ส|read|book|study|learn|language|course)/i,
    icon: '📖',
    accentColor: '#4F63B5',
  },
  {
    pattern:
      /(สมาธิ|หายใจ|โยคะ|ยืดเหยียด|ยืดเส้น|ผ่อนคลาย|ใจเย็น|พักใจ|meditat|breath|yoga|stretch|mindful|calm)/i,
    icon: '🧘',
    accentColor: '#2E9086',
  },
  {
    pattern:
      /(ผัก|สลัด|ผลไม้|อาหาร|กินคลีน|ลดหวาน|งดของหวาน|ของหวาน|ลดน้ำตาล|ชานม|กาแฟ|กินข้าว|salad|veggie|fruit|diet|clean|sugar|sweet|meal|eat)/i,
    icon: '🥗',
    accentColor: '#5E8C61',
  },
  {
    pattern:
      /(เก็บบ้าน|ทำความสะอาด|จัดโต๊ะ|จัดห้อง|ซักผ้า|ล้างจาน|กวาด|clean|tidy|organize|chore|laundry)/i,
    icon: '🧹',
    accentColor: '#9A6540',
  },
  {
    pattern: /(เขียน|ไดอารี่|จดบันทึก|จดความรู้สึก|บันทึก|journal|write|diary|blog|note)/i,
    icon: '✍️',
    accentColor: '#D96B4F',
  },
  {
    pattern: /(ต้นไม้|รดน้ำ|สวน|ธรรมชาติ|ปลูก|plant|garden|nature|herb)/i,
    icon: '🌿',
    accentColor: '#5E8C61',
  },
  {
    pattern: /(ยา|วิตามิน|อาหารเสริม|ครีม|กันแดด|skincare|vitamin|pill|med)/i,
    icon: '💊',
    accentColor: '#C95A7A',
  },
  {
    pattern: /(วาด|ศิลปะ|ดนตรี|เปียโน|กีตาร์|ถ่ายรูป|draw|paint|art|music|sketch)/i,
    icon: '🎨',
    accentColor: '#C95A7A',
  },
  {
    pattern: /(ตื่นเช้า|แสงแดด|รับแดด|เช้า|morning|wake|sunlight)/i,
    icon: '☀️',
    accentColor: '#D98A2B',
  },
  {
    pattern: /(กล้าม|ยกเวท|ดัมเบล|strength|lift|muscle)/i,
    icon: '💪',
    accentColor: '#D96B4F',
  },
  {
    pattern: /(ครอบครัว|พ่อ|แม่|แฟน|เพื่อน|โทรหา|โทรคุย|family|call|friend|love)/i,
    icon: '💛',
    accentColor: '#C95A7A',
  },
];

export function suggestGoalAppearance(title: string): GoalSmartSuggestion | null {
  const trimmed = (title || '').trim();
  if (!trimmed) return null;
  for (const rule of SMART_SUGGESTION_RULES) {
    const targetText = rule.preprocess ? rule.preprocess(trimmed) : trimmed;
    const match = targetText.match(rule.pattern);
    if (match) {
      return {
        icon: rule.icon,
        accentColor: rule.accentColor,
        matchedKeyword: match[0],
      };
    }
  }
  return null;
}

export type HeatmapCellStatus = 'done' | 'partial' | 'rest' | 'empty';

export interface HeatmapDayCell {
  dateKey: string;
  logged: number;
  target: number;
  status: HeatmapCellStatus;
  isToday: boolean;
}

export interface GoalHeatmapSummary {
  days: HeatmapDayCell[];
  doneDays: number;
  restDays: number;
  totalDays: number;
}

/**
 * Generates an ordered (left-to-right, oldest -> todayKey) 14-day or 28-day heatmap for a goal.
 * - `done`: met daily target (or logged > 0 on non-daily periodic/cumulative goals)
 * - `partial`: logged > 0 but below dailyTarget on daily multi-unit goals
 * - `rest`: user marked Rest Day on that date (gentle green dot, never looks like a failure)
 * - `empty`: no log
 */
export function buildGoalHeatmapDays(
  goal: Goal,
  dailyLogs: Record<string, DailyTrackerLog>,
  todayKey: string,
  rangeDays: 14 | 28
): GoalHeatmapSummary {
  const parts = todayKey.split('-').map(Number);
  const baseDate =
    parts.length === 3 && parts.every((n) => Number.isFinite(n))
      ? new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0)
      : new Date();

  const isDailyHabit =
    (goal.trackingMode || 'periodic') === 'periodic' &&
    (!goal.frequency || goal.frequency === 'daily');
  const dayTarget = Math.max(
    1,
    isDailyHabit ? Number(goal.periodTarget ?? goal.dailyTarget) || 1 : Number(goal.dailyTarget) || 1
  );

  const days: HeatmapDayCell[] = [];
  let doneDays = 0;
  let restDays = 0;

  for (let offset = rangeDays - 1; offset >= 0; offset--) {
    const d = new Date(baseDate.getTime());
    d.setDate(d.getDate() - offset);
    const dateKey = formatCalendarDateKey(d);
    const log = dailyLogs[dateKey];
    const logged = Number(log?.goalProgress?.[goal.id] || 0);
    const isRest = Boolean(log?.restDay);

    let status: HeatmapCellStatus = 'empty';
    if (isDailyHabit) {
      if (logged >= dayTarget) {
        status = 'done';
        doneDays += 1;
      } else if (logged > 0) {
        status = 'partial';
      } else if (isRest) {
        status = 'rest';
        restDays += 1;
      }
    } else {
      // Weekly / Monthly / Cumulative goals: any logged session on that day is a positive check-in
      if (logged > 0) {
        status = 'done';
        doneDays += 1;
      } else if (isRest) {
        status = 'rest';
        restDays += 1;
      }
    }

    days.push({
      dateKey,
      logged,
      target: dayTarget,
      status,
      isToday: dateKey === todayKey,
    });
  }

  return {
    days,
    doneDays,
    restDays,
    totalDays: rangeDays,
  };
}
