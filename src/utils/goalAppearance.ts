import { DIMENSION_MAP, getIsoWeekKey } from '../data/dimensions';
import {
  getGoalTargetSpec,
  isGoalDayCompletedHistorically,
  resolveGoalTargetForDate,
  resolveGoalWeeklyTargetForWindow,
} from './goalPeriod';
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
 * Blends an accent hex color toward warm off-white (#F4F7F5) so text/borders stay legible
 * on dark surfaces (#17211C / #131A17) in both Classic Dark and Pastel Stationery Dark modes.
 */
export function lightenHexForDarkMode(hex: string, mixRatio = 0.48): string {
  const clean = isValidGoalAccentHex(hex) ? hex.trim() : '#2F6B4F';
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  const blend = (channel: number, target: number) =>
    Math.min(255, Math.max(0, Math.round(channel + (target - channel) * mixRatio)));
  const nr = blend(r, 244).toString(16).padStart(2, '0');
  const ng = blend(g, 247).toString(16).padStart(2, '0');
  const nb = blend(b, 245).toString(16).padStart(2, '0');
  return `#${nr}${ng}${nb}`;
}

/**
 * Returns CSS custom properties so any goal card, badge, or heatmap card automatically
 * adapts its pastel wash, dashed border, and dark-mode text contrast without touching Classic Light mode.
 */
export function buildGoalColorVars(accentHex: string): Record<string, string> {
  const safe = isValidGoalAccentHex(accentHex) ? accentHex.trim() : '#2F6B4F';
  const darkReadable = lightenHexForDarkMode(safe, 0.48);
  return {
    '--goal-accent': safe,
    '--goal-accent-text': safe,
    '--goal-accent-text-dark': darkReadable,
    '--goal-accent-border': hexToRgba(safe, 0.72),
    '--goal-accent-border-dark': hexToRgba(darkReadable, 0.78),
    '--goal-accent-chip-bg': hexToRgba(safe, 0.13),
    '--goal-accent-chip-bg-dark': hexToRgba(darkReadable, 0.18),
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

export type HeatmapCellStatus =
  | 'done'
  | 'partial'
  | 'rest'
  | 'empty'
  | 'before_start'
  | 'after_end';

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
  activeDays: number;
  totalDays: number;
}

const ISO_DATE_PREFIX_RE = /^(\d{4}-\d{2}-\d{2})/;

function extractDateKey(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const match = raw.trim().match(ISO_DATE_PREFIX_RE);
  return match ? match[1] : null;
}

/**
 * Generates an ordered (left-to-right, oldest -> todayKey) 14-day or 28-day heatmap for a goal.
 * - `done`: met daily target (or logged > 0 on non-daily periodic/cumulative goals)
 * - `partial`: logged > 0 but below dailyTarget on daily multi-unit goals
 * - `rest`: user marked Rest Day on that date (gentle green dot, never looks like a failure)
 * - `empty`: active day within the goal's schedule with no log yet
 * - `before_start`: before the goal's start date (not counted in activeDays denominator)
 * - `after_end`: after the goal's target/ended date (not counted in activeDays denominator)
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

  // Resolve goal start date (createdAt -> createdAtIso fallback), clamped to todayKey for timezone safety
  const rawStartKey = extractDateKey(goal.createdAt) || extractDateKey(goal.createdAtIso);
  const startDateKey = rawStartKey && rawStartKey > todayKey ? todayKey : rawStartKey;

  // Resolve goal end date (targetDate; if tracking already ended earlier via completedAt, respect it)
  const targetDateKey = extractDateKey(goal.targetDate);
  const completedDateKey = goal.trackingEnded ? extractDateKey(goal.completedAt) : null;
  const endDateKey =
    completedDateKey && targetDateKey
      ? completedDateKey < targetDateKey
        ? completedDateKey
        : targetDateKey
      : completedDateKey || targetDateKey;

  const days: HeatmapDayCell[] = [];
  let doneDays = 0;
  let restDays = 0;
  let activeDays = 0;

  for (let offset = rangeDays - 1; offset >= 0; offset--) {
    const d = new Date(baseDate.getTime());
    d.setDate(d.getDate() - offset);
    const dateKey = formatCalendarDateKey(d);
    const log = dailyLogs[dateKey];
    const logged = Number(log?.goalProgress?.[goal.id] || 0);
    const isRest = Boolean(log?.restDay);

    const isBeforeStart = Boolean(startDateKey && dateKey < startDateKey);
    const isAfterEnd = Boolean(endDateKey && dateKey > endDateKey);

    const resolvedForDate = resolveGoalTargetForDate(goal, dailyLogs, dateKey, todayKey);
    const cellTarget =
      resolvedForDate.periodKind === 'day' ? resolvedForDate.dailyTarget : dayTarget;
    const isCompleted =
      logged > 0 && isGoalDayCompletedHistorically(goal, dailyLogs, dateKey, todayKey, logged);

    let status: HeatmapCellStatus = 'empty';
    if (isCompleted) {
      status = 'done';
      doneDays += 1;
      activeDays += 1;
    } else if (logged > 0) {
      status = 'partial';
      activeDays += 1;
    } else if (isBeforeStart) {
      status = 'before_start';
    } else if (isAfterEnd) {
      status = 'after_end';
    } else if (isRest) {
      status = 'rest';
      restDays += 1;
      activeDays += 1;
    } else {
      status = 'empty';
      activeDays += 1;
    }

    days.push({
      dateKey,
      logged,
      target: cellTarget,
      status,
      isToday: dateKey === todayKey,
    });
  }

  return {
    days,
    doneDays,
    restDays,
    activeDays,
    totalDays: rangeDays,
  };
}

export type WeeklyHeatmapBarStatus =
  | 'done'
  | 'partial'
  | 'empty'
  | 'before_start'
  | 'after_end';

export interface WeeklyWindowRange {
  weekKey: string;
  startDateKey: string;
  endDateKey: string;
  dateKeys: string[];
  weekOffset: number; // 0 = current week, 1 = last week, ...
  isCurrentWeek: boolean;
  labelTh: string;
  labelEn: string;
}

/**
 * Generates ordered (oldest -> current week) ISO Monday–Sunday week windows:
 * - rangeDays === 14 -> 2 weeks (Last week, This week)
 * - rangeDays === 28 -> 4 weeks (past 4 weeks, oldest to newest)
 */
export function getWeeklyWindowRanges(
  todayKey: string,
  rangeDays: 14 | 28
): WeeklyWindowRange[] {
  const parts = todayKey.split('-').map(Number);
  const baseDate =
    parts.length === 3 && parts.every((n) => Number.isFinite(n))
      ? new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0)
      : new Date();

  const dayOfWeek = baseDate.getDay() || 7; // Mon=1 .. Sun=7
  const currentMonday = new Date(baseDate.getTime());
  currentMonday.setDate(currentMonday.getDate() - (dayOfWeek - 1));

  const weekCount = rangeDays === 14 ? 2 : 4;
  const ranges: WeeklyWindowRange[] = [];

  for (let weekOffset = weekCount - 1; weekOffset >= 0; weekOffset -= 1) {
    const startDate = new Date(currentMonday.getTime());
    startDate.setDate(startDate.getDate() - weekOffset * 7);
    const dateKeys: string[] = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(startDate.getTime());
      d.setDate(d.getDate() + i);
      dateKeys.push(formatCalendarDateKey(d));
    }
    const startDateKey = dateKeys[0];
    const endDateKey = dateKeys[6];
    const weekKey = getIsoWeekKey(startDateKey);
    const isCurrentWeek = weekOffset === 0;

    let labelTh: string;
    let labelEn: string;
    if (isCurrentWeek) {
      labelTh = 'สัปดาห์นี้';
      labelEn = weekCount === 2 ? 'This week' : 'This wk';
    } else if (weekOffset === 1) {
      labelTh = weekCount === 2 ? 'สัปดาห์ก่อน' : 'ส.ก่อน';
      labelEn = weekCount === 2 ? 'Last week' : 'Last wk';
    } else {
      labelTh = `${weekOffset} ส.ก่อน`;
      labelEn = `${weekOffset}w ago`;
    }

    ranges.push({
      weekKey,
      startDateKey,
      endDateKey,
      dateKeys,
      weekOffset,
      isCurrentWeek,
      labelTh,
      labelEn,
    });
  }

  return ranges;
}

export interface PersonalWeeklyHeatmapBar {
  weekKey: string;
  startDateKey: string;
  endDateKey: string;
  logged: number;
  target: number;
  pct: number;
  status: WeeklyHeatmapBarStatus;
  isCurrentWeek: boolean;
  labelTh: string;
  labelEn: string;
}

export interface GoalWeeklyHeatmapSummary {
  weeks: PersonalWeeklyHeatmapBar[];
  doneWeeks: number;
  activeWeeks: number;
  totalWeeks: number;
  restDays: number;
}

/**
 * Builds a 2-week (14d) or 4-week (28d) weekly progress heatmap for Personal weekly goals.
 * Separates out-of-range weeks (`before_start` / `after_end`) from active weeks so
 * `activeWeeks` accurately reflects the goal's schedule denominator.
 */
export function buildPersonalGoalWeeklyHeatmap(
  goal: Goal,
  dailyLogs: Record<string, DailyTrackerLog>,
  todayKey: string,
  rangeDays: 14 | 28
): GoalWeeklyHeatmapSummary {
  const ranges = getWeeklyWindowRanges(todayKey, rangeDays);

  const rawStartKey = extractDateKey(goal.createdAt) || extractDateKey(goal.createdAtIso);
  const startDateKey = rawStartKey && rawStartKey > todayKey ? todayKey : rawStartKey;
  const targetDateKey = extractDateKey(goal.targetDate);
  const completedDateKey = goal.trackingEnded ? extractDateKey(goal.completedAt) : null;
  const endDateKey =
    completedDateKey && targetDateKey
      ? completedDateKey < targetDateKey
        ? completedDateKey
        : targetDateKey
      : completedDateKey || targetDateKey;

  const weeks: PersonalWeeklyHeatmapBar[] = [];
  let doneWeeks = 0;
  let activeWeeks = 0;
  let restDays = 0;

  for (const w of ranges) {
    const weekTarget = Math.max(
      1,
      resolveGoalWeeklyTargetForWindow(goal, w.endDateKey, todayKey)
    );
    let logged = 0;
    for (const dk of w.dateKeys) {
      const log = dailyLogs[dk];
      if (!log) continue;
      logged += Number(log.goalProgress?.[goal.id] || 0);
      if (dk <= todayKey && log.restDay) {
        restDays += 1;
      }
    }

    const isBeforeStart = Boolean(startDateKey && w.endDateKey < startDateKey);
    const isAfterEnd = Boolean(endDateKey && w.startDateKey > endDateKey);

    let status: WeeklyHeatmapBarStatus = 'empty';
    if (logged >= weekTarget) {
      status = 'done';
      doneWeeks += 1;
      activeWeeks += 1;
    } else if (logged > 0) {
      status = 'partial';
      activeWeeks += 1;
    } else if (isBeforeStart) {
      status = 'before_start';
    } else if (isAfterEnd) {
      status = 'after_end';
    } else {
      status = 'empty';
      activeWeeks += 1;
    }

    const pct = Math.min(100, Math.max(0, Math.round((logged / weekTarget) * 100)));

    weeks.push({
      weekKey: w.weekKey,
      startDateKey: w.startDateKey,
      endDateKey: w.endDateKey,
      logged,
      target: weekTarget,
      pct,
      status,
      isCurrentWeek: w.isCurrentWeek,
      labelTh: w.labelTh,
      labelEn: w.labelEn,
    });
  }

  return {
    weeks,
    doneWeeks,
    activeWeeks,
    totalWeeks: ranges.length,
    restDays,
  };
}
