import type {
  DailyTrackerLog,
  FamilyMemberProfile,
  FamilyRoom,
  FamilySharedGoal,
} from '../types/journal';
import { formatCalendarDateKey } from './logicalDate';
import {
  getWeeklyWindowRanges,
  hexToRgba,
  lightenHexForDarkMode,
  type HeatmapCellStatus,
  type WeeklyHeatmapBarStatus,
} from './goalAppearance';

export interface FamilyMemberColorPreset {
  id: string;
  hex: string;
  nameTh: string;
  nameEn: string;
}

/**
 * Curated cozy pastel-botanical palette harmonized with Cattery Journal's warm paper & forest-green theme.
 * High visual separation on stacked progress bars in both light and dark modes (8 colors for max 7 household members).
 */
export const FAMILY_MEMBER_COLOR_PRESETS: readonly FamilyMemberColorPreset[] = [
  { id: 'sage', hex: '#52A67D', nameTh: 'เขียวเสจ', nameEn: 'Sage Green' },
  { id: 'peach', hex: '#E89268', nameTh: 'พีชอุ่น', nameEn: 'Warm Peach' },
  { id: 'sky', hex: '#62A4DC', nameTh: 'ฟ้าพาสเทล', nameEn: 'Pastel Sky' },
  { id: 'lavender', hex: '#9E82DB', nameTh: 'ลาเวนเดอร์', nameEn: 'Soft Lavender' },
  { id: 'rose', hex: '#E37F9B', nameTh: 'ชมพูซากุระ', nameEn: 'Blossom Rose' },
  { id: 'honey', hex: '#E5B552', nameTh: 'เหลืองน้ำผึ้ง', nameEn: 'Honey Gold' },
  { id: 'teal', hex: '#4DB0AE', nameTh: 'มิ้นต์ทะเล', nameEn: 'Seafoam Teal' },
  { id: 'coral', hex: '#D97C6C', nameTh: 'ปะการังอ่อน', nameEn: 'Soft Coral' },
] as const;

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export function normalizeMemberColorHex(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const byId = FAMILY_MEMBER_COLOR_PRESETS.find((c) => c.id === trimmed.toLowerCase());
  if (byId) return byId.hex;
  if (HEX_COLOR_RE.test(trimmed)) return trimmed.toUpperCase();
  return undefined;
}

function hashMemberId(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Safely extracts a finite non-negative numeric contribution amount from either
 * a FamilyGoalContribution object (`{ amount, displayName, lastUpdatedAt }`)
 * or a legacy/plain numeric value. Prevents `NaN` in all calculations.
 */
export function extractContributionAmount(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.max(0, raw) : 0;
  }
  if (typeof raw === 'string') {
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  }
  if (raw && typeof raw === 'object') {
    const candidate = (raw as { amount?: unknown }).amount;
    const n = Number(candidate);
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  }
  return 0;
}

/**
 * Deterministic member color resolver shared across the entire app:
 * 1. Honors explicit `explicitColor` or `member.memberColor` saved in `familyRooms`.
 * 2. When `familyRoom` is provided, resolves deterministic room-wide default colors
 *    without collisions between household members (up to 7 members across 8 pastel hues).
 * 3. Falls back to stable hash of `memberId` when called outside a room context.
 */
export function getFamilyMemberColor(
  memberId: string,
  familyRoom?: FamilyRoom | null,
  explicitColor?: string | null
): string {
  const safeUid = (memberId || '').trim();
  const explicitHex = normalizeMemberColorHex(explicitColor);
  if (explicitHex) return explicitHex;

  const memberObj: FamilyMemberProfile | undefined = safeUid
    ? familyRoom?.members?.[safeUid]
    : undefined;
  const savedHex = normalizeMemberColorHex(memberObj?.memberColor);
  if (savedHex) return savedHex;

  const paletteLen = FAMILY_MEMBER_COLOR_PRESETS.length;
  if (!safeUid) return FAMILY_MEMBER_COLOR_PRESETS[0].hex;

  if (familyRoom && familyRoom.members) {
    // Stable ordered member list (owner first, then sorted remaining UIDs) for consistent collision-free assignment
    const allUids = Array.from(
      new Set([
        ...(familyRoom.ownerId ? [familyRoom.ownerId] : []),
        ...(Array.isArray(familyRoom.memberIds) ? familyRoom.memberIds : []),
        ...Object.keys(familyRoom.members),
      ])
    ).filter(Boolean);

    const orderedUids = [
      ...(familyRoom.ownerId && allUids.includes(familyRoom.ownerId) ? [familyRoom.ownerId] : []),
      ...allUids.filter((u) => u !== familyRoom.ownerId).sort(),
    ];

    const usedHexes = new Set<string>();
    const assigned = new Map<string, string>();

    // First pass: register explicit saved colors so auto-assigned members avoid clashing with them
    for (const uid of orderedUids) {
      const hex = normalizeMemberColorHex(familyRoom.members[uid]?.memberColor);
      if (hex) {
        assigned.set(uid, hex);
        usedHexes.add(hex);
      }
    }

    // Second pass: assign deterministic collision-free defaults to members without an explicit color
    for (const uid of orderedUids) {
      if (assigned.has(uid)) continue;
      const startIdx = hashMemberId(uid) % paletteLen;
      let chosenHex = FAMILY_MEMBER_COLOR_PRESETS[startIdx].hex;
      for (let offset = 0; offset < paletteLen; offset += 1) {
        const candidate = FAMILY_MEMBER_COLOR_PRESETS[(startIdx + offset) % paletteLen].hex;
        if (!usedHexes.has(candidate)) {
          chosenHex = candidate;
          break;
        }
      }
      assigned.set(uid, chosenHex);
      usedHexes.add(chosenHex);
    }

    const fromRoom = assigned.get(safeUid);
    if (fromRoom) return fromRoom;
  }

  return FAMILY_MEMBER_COLOR_PRESETS[hashMemberId(safeUid) % paletteLen].hex;
}

export interface FamilyStackedSegment {
  uid: string;
  name: string;
  avatar: string;
  amount: number;
  sharePct: number; // % share among contributors (0..100)
  barWidthPct: number; // % width inside the total progress track (sums to filledPct)
  colorHex: string;
}

export interface FamilyStackedProgressData {
  filledPct: number;
  segments: FamilyStackedSegment[];
}

/**
 * Builds multi-color stacked progress segments for a shared family goal.
 * - For overall/cumulative bars (`periodKey` omitted): uses `goal.contributions` against `goal.targetTotal`.
 * - For periodic bars (`periodKey` + `periodTarget` provided): uses `goal.memberPeriodContributions[periodKey]`
 *   when populated, gracefully falling back to overall contribution proportions scaled to `periodLogged / periodTarget`.
 */
export function buildFamilyGoalStackedProgress(
  goal: FamilySharedGoal,
  familyRoom?: FamilyRoom | null,
  options?: {
    isEn?: boolean;
    periodKey?: string;
    periodLogged?: number;
    periodTarget?: number;
  }
): FamilyStackedProgressData {
  const isEn = Boolean(options?.isEn);
  const usePeriod = Boolean(options?.periodKey && options?.periodTarget && options.periodTarget > 0);
  const totalLogged = usePeriod
    ? Math.max(0, Number(options?.periodLogged) || 0)
    : Math.max(0, Number(goal.currentTotal) || 0);
  const totalTarget = usePeriod
    ? Math.max(1, Number(options?.periodTarget) || 1)
    : Math.max(1, Number(goal.targetTotal) || 1);

  const filledPct = Math.min(100, Math.max(0, (totalLogged / totalTarget) * 100));
  if (totalLogged <= 0 || filledPct <= 0) {
    return { filledPct: 0, segments: [] };
  }

  const rawEntries: Array<{ uid: string; name: string; avatar: string; amount: number }> = [];

  const periodMap =
    usePeriod && options?.periodKey
      ? goal.memberPeriodContributions?.[options.periodKey]
      : undefined;

  if (periodMap && Object.keys(periodMap).length > 0) {
    for (const [uid, rawVal] of Object.entries(periodMap)) {
      const amt = extractContributionAmount(rawVal);
      if (amt <= 0) continue;
      const member = familyRoom?.members?.[uid];
      const overallInfo = goal.contributions?.[uid];
      rawEntries.push({
        uid,
        name:
          member?.displayName ||
          (overallInfo && typeof overallInfo === 'object' ? overallInfo.displayName : '') ||
          (isEn ? 'Member' : 'สมาชิก'),
        avatar: member?.avatarEmoji || '🐱',
        amount: amt,
      });
    }
  } else {
    for (const [uid, rawInfo] of Object.entries(goal.contributions || {})) {
      const amt = extractContributionAmount(rawInfo);
      if (amt <= 0) continue;
      const member = familyRoom?.members?.[uid];
      const infoName =
        rawInfo && typeof rawInfo === 'object' && 'displayName' in rawInfo
          ? String((rawInfo as { displayName?: string }).displayName || '')
          : '';
      rawEntries.push({
        uid,
        name: member?.displayName || infoName || (isEn ? 'Member' : 'สมาชิก'),
        avatar: member?.avatarEmoji || '🐱',
        amount: amt,
      });
    }
  }

  // Fallback for legacy goals that have currentTotal > 0 without recorded contributions map
  if (rawEntries.length === 0) {
    const fallbackUid = goal.createdByUid || familyRoom?.ownerId || 'family';
    const fallbackMember = familyRoom?.members?.[fallbackUid];
    rawEntries.push({
      uid: fallbackUid,
      name: fallbackMember?.displayName || goal.createdByName || (isEn ? 'Family' : 'ครอบครัว'),
      avatar: fallbackMember?.avatarEmoji || '🏠',
      amount: totalLogged,
    });
  }

  rawEntries.sort((a, b) => b.amount - a.amount || a.uid.localeCompare(b.uid));

  const sumAmounts = rawEntries.reduce((acc, item) => acc + item.amount, 0);
  const safeSum = sumAmounts > 0 ? sumAmounts : 1;

  const segments: FamilyStackedSegment[] = rawEntries.map((item) => {
    const ratio = item.amount / safeSum;
    return {
      uid: item.uid,
      name: item.name,
      avatar: item.avatar,
      amount: item.amount,
      sharePct: Math.min(100, Math.round(ratio * 100)),
      barWidthPct: ratio * filledPct,
      colorHex: getFamilyMemberColor(item.uid, familyRoom),
    };
  });

  return { filledPct, segments };
}

export interface FamilyHeatmapMemberContribution {
  uid: string;
  name: string;
  avatar: string;
  amount: number;
  colorHex: string;
  darkColorHex: string;
}

export interface FamilyHeatmapDayCell {
  dateKey: string;
  logged: number;
  target: number;
  status: HeatmapCellStatus;
  isToday: boolean;
  contributors: FamilyHeatmapMemberContribution[];
}

export interface FamilyHeatmapLegendItem {
  uid: string;
  name: string;
  avatar: string;
  colorHex: string;
  darkColorHex: string;
  hasContributed: boolean;
}

export interface FamilyGoalHeatmapSummary {
  days: FamilyHeatmapDayCell[];
  doneDays: number;
  restDays: number;
  activeDays: number;
  totalDays: number;
  legendMembers: FamilyHeatmapLegendItem[];
}

const ISO_DATE_PREFIX_RE = /^(\d{4}-\d{2}-\d{2})/;

function extractIsoDateKey(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const match = raw.trim().match(ISO_DATE_PREFIX_RE);
  return match ? match[1] : null;
}

export interface ResolvedFamilyHistoricalTarget {
  trackingMode: 'cumulative' | 'periodic';
  frequency?: 'daily' | 'weekly' | 'monthly';
  dayTarget: number;
  periodTarget: number;
  isHistoricalSnapshot: boolean;
}

/**
 * Resolves the target that applied to a FamilySharedGoal on `dateKey`.
 * - For `dateKey >= todayKey`: always uses the live goal target & frequency.
 * - For `dateKey < todayKey`: honors `goal.dateTargetSnapshots[dateKey]` and `goal.targetHistory`
 *   so raising a target or switching frequency today never invalidates past completed days.
 */
export function resolveFamilyGoalTargetForDate(
  goal: FamilySharedGoal,
  dateKey: string,
  todayKey: string
): ResolvedFamilyHistoricalTarget {
  const liveMode = goal.trackingMode === 'periodic' ? 'periodic' : 'cumulative';
  const liveFreq = liveMode === 'periodic' ? goal.frequency || 'weekly' : undefined;
  const liveDayTarget = Math.max(
    1,
    liveMode === 'periodic' && liveFreq === 'daily'
      ? Number(goal.periodTarget ?? goal.dailyStepHint) || 1
      : Number(goal.dailyStepHint) || 1
  );
  const livePeriodTarget = Math.max(
    1,
    liveMode === 'periodic'
      ? Number(goal.periodTarget ?? goal.dailyStepHint) || 1
      : Number(goal.targetTotal) || 1
  );

  if (dateKey >= todayKey) {
    return {
      trackingMode: liveMode,
      frequency: liveFreq,
      dayTarget: liveDayTarget,
      periodTarget: livePeriodTarget,
      isHistoricalSnapshot: false,
    };
  }

  let resolvedMode: 'cumulative' | 'periodic' = liveMode;
  let resolvedFreq = liveFreq;
  let resolvedDayTarget = liveDayTarget;
  let resolvedPeriodTarget = livePeriodTarget;
  let isHistoricalSnapshot = false;

  const history = Array.isArray(goal.targetHistory) ? goal.targetHistory : [];
  if (history.length > 0) {
    let matched = null as (typeof history)[number] | null;
    for (const entry of history) {
      if (entry && entry.effectiveFrom && entry.effectiveFrom <= dateKey) {
        if (!matched || entry.effectiveFrom >= matched.effectiveFrom) {
          matched = entry;
        }
      }
    }
    if (matched) {
      resolvedMode = matched.trackingMode === 'periodic' ? 'periodic' : 'cumulative';
      resolvedFreq = resolvedMode === 'periodic' ? matched.frequency || 'weekly' : undefined;
      resolvedPeriodTarget = Math.max(
        1,
        resolvedMode === 'periodic'
          ? Number(matched.periodTarget ?? matched.dailyStepHint) || 1
          : Number(matched.targetTotal) || 1
      );
      resolvedDayTarget = Math.max(
        1,
        resolvedMode === 'periodic' && resolvedFreq === 'daily'
          ? resolvedPeriodTarget
          : Number(matched.dailyStepHint) || 1
      );
      isHistoricalSnapshot = true;
    }
  }

  const snapDayTarget = Number(goal.dateTargetSnapshots?.[dateKey] || 0);
  if (Number.isFinite(snapDayTarget) && snapDayTarget > 0) {
    resolvedDayTarget = snapDayTarget;
    if (resolvedMode === 'periodic' && resolvedFreq === 'daily') {
      resolvedPeriodTarget = snapDayTarget;
    }
    isHistoricalSnapshot = true;
  }

  return {
    trackingMode: resolvedMode,
    frequency: resolvedFreq,
    dayTarget: resolvedDayTarget,
    periodTarget: resolvedPeriodTarget,
    isHistoricalSnapshot,
  };
}

/**
 * Evaluates whether a FamilySharedGoal check-in on `dateKey` counts as 100% completed,
 * preserving historical fairness for past dates (`dateKey < todayKey`).
 */
export function isFamilyGoalDayCompletedHistorically(
  goal: FamilySharedGoal,
  dateKey: string,
  todayKey: string,
  logged: number
): boolean {
  if (logged <= 0) return false;
  if (dateKey < todayKey && goal.dateCompletedSnapshots?.[dateKey] === true) {
    return true;
  }
  const resolved = resolveFamilyGoalTargetForDate(goal, dateKey, todayKey);
  if (resolved.trackingMode === 'periodic' && resolved.frequency === 'daily') {
    return logged >= resolved.dayTarget;
  }
  return logged > 0;
}

/**
 * Resolves the weekly target for a past ISO week window (`weekEndDateKey < todayKey`)
 * from `goal.targetHistory`, while always using the live target for the current week.
 */
export function resolveFamilyGoalWeeklyTargetForWindow(
  goal: FamilySharedGoal,
  weekEndDateKey: string,
  todayKey: string
): number {
  const liveWeeklyTarget = Math.max(1, Number(goal.periodTarget || goal.dailyStepHint) || 1);
  if (weekEndDateKey >= todayKey) {
    return liveWeeklyTarget;
  }
  const history = Array.isArray(goal.targetHistory) ? goal.targetHistory : [];
  if (history.length > 0) {
    let matched = null as (typeof history)[number] | null;
    for (const entry of history) {
      if (entry && entry.effectiveFrom && entry.effectiveFrom <= weekEndDateKey) {
        if (!matched || entry.effectiveFrom >= matched.effectiveFrom) {
          matched = entry;
        }
      }
    }
    if (matched && matched.trackingMode === 'periodic' && matched.frequency === 'weekly') {
      return Math.max(1, Number(matched.periodTarget || matched.dailyStepHint) || liveWeeklyTarget);
    }
  }
  return liveWeeklyTarget;
}

/**
 * Brightens a member hex color gently so it stays vibrant & high-contrast on dark backgrounds (#17211C / #111915).
 */
export function getFamilyMemberDarkColor(hex: string): string {
  return lightenHexForDarkMode(hex, 0.24);
}

/**
 * Generates CSS background value for a Family Heatmap cell based on the members who logged on that day:
 * - 1 member: solid member color (translucent when partial)
 * - 2+ members: crisp diagonal split gradient showing each member's color simultaneously
 */
export function buildFamilyHeatmapCellBackground(
  contributors: FamilyHeatmapMemberContribution[],
  options?: { isPartial?: boolean; isDark?: boolean }
): string | undefined {
  if (!contributors || contributors.length === 0) return undefined;
  const isPartial = Boolean(options?.isPartial);
  const isDark = Boolean(options?.isDark);
  const palette = contributors.slice(0, 4).map((c) => {
    const base = isDark ? c.darkColorHex : c.colorHex;
    return isPartial ? hexToRgba(base, isDark ? 0.62 : 0.48) : base;
  });

  if (palette.length === 1) {
    return palette[0];
  }

  const step = 100 / palette.length;
  const stops = palette.map((color, idx) => {
    const start = (idx * step).toFixed(1);
    const end = ((idx + 1) * step).toFixed(1);
    return `${color} ${start}% ${end}%`;
  });
  return `linear-gradient(135deg, ${stops.join(', ')})`;
}

/**
 * Shared accessible tooltip & aria-label formatter for a Family Heatmap cell.
 */
export function formatFamilyHeatmapCellTooltip(
  cell: FamilyHeatmapDayCell,
  unit: string,
  isEn = false
): string {
  const safeUnit = (unit || '').trim() || (isEn ? 'times' : 'ครั้ง');
  const locale = isEn ? 'en-US' : 'th-TH';
  const contributorList =
    cell.contributors.length > 0
      ? cell.contributors
          .map((c) => `${c.name} (${c.amount.toLocaleString(locale)} ${safeUnit})`)
          .join(', ')
      : '';

  if (cell.status === 'done') {
    const base = isEn
      ? `${cell.dateKey}: Completed (${cell.logged.toLocaleString(locale)}/${cell.target.toLocaleString(locale)} ${safeUnit})`
      : `${cell.dateKey}: ทำสำเร็จ (${cell.logged.toLocaleString(locale)}/${cell.target.toLocaleString(locale)} ${safeUnit})`;
    return contributorList ? `${base} · ${contributorList}` : base;
  }
  if (cell.status === 'partial') {
    const base = isEn
      ? `${cell.dateKey}: In progress (${cell.logged.toLocaleString(locale)}/${cell.target.toLocaleString(locale)} ${safeUnit})`
      : `${cell.dateKey}: ทำไปบางส่วน (${cell.logged.toLocaleString(locale)}/${cell.target.toLocaleString(locale)} ${safeUnit})`;
    return contributorList ? `${base} · ${contributorList}` : base;
  }
  if (cell.status === 'rest') {
    return isEn ? `${cell.dateKey}: Rest Day` : `${cell.dateKey}: วันพักใจ`;
  }
  if (cell.status === 'before_start') {
    return isEn ? `${cell.dateKey}: Goal not started yet` : `${cell.dateKey}: ยังไม่เริ่มเป้าหมาย`;
  }
  if (cell.status === 'after_end') {
    return isEn ? `${cell.dateKey}: Goal period ended` : `${cell.dateKey}: หมดระยะเวลาแล้ว`;
  }
  return isEn ? `${cell.dateKey}: Not logged` : `${cell.dateKey}: ยังไม่ทำ`;
}

/**
 * Single Source of Truth for building a 14-day or 28-day member-colored Heatmap
 * for a Family Shared Goal across Goals Overview, Goal Detail Modal, and Reports.
 */
export function buildFamilyGoalHeatmapDays(
  goal: FamilySharedGoal,
  familyRoom: FamilyRoom | null | undefined,
  todayKey: string,
  rangeDays: 14 | 28,
  options?: {
    isEn?: boolean;
    dailyLogs?: Record<string, DailyTrackerLog>;
  }
): FamilyGoalHeatmapSummary {
  const isEn = Boolean(options?.isEn);
  const dailyLogs = options?.dailyLogs;

  const parts = todayKey.split('-').map(Number);
  const baseDate =
    parts.length === 3 && parts.every((n) => Number.isFinite(n))
      ? new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0)
      : new Date();

  const isDailyPeriodic = goal.trackingMode === 'periodic' && goal.frequency === 'daily';
  const dayTarget = Math.max(
    1,
    isDailyPeriodic
      ? Number(goal.periodTarget ?? goal.dailyStepHint) || 1
      : Number(goal.dailyStepHint) || 1
  );

  const rawStartKey = extractIsoDateKey(goal.createdAt);
  const startDateKey = rawStartKey && rawStartKey > todayKey ? todayKey : rawStartKey;
  const targetDateKey = extractIsoDateKey(goal.targetDate);
  const completedDateKey = goal.completed ? extractIsoDateKey(goal.completedAt) : null;
  const endDateKey =
    completedDateKey && targetDateKey
      ? completedDateKey < targetDateKey
        ? completedDateKey
        : targetDateKey
      : completedDateKey || targetDateKey;

  const resolveMemberMeta = (uid: string) => {
    const member = familyRoom?.members?.[uid];
    const overallInfo = goal.contributions?.[uid];
    const infoName =
      overallInfo && typeof overallInfo === 'object' && 'displayName' in overallInfo
        ? String((overallInfo as { displayName?: string }).displayName || '')
        : '';
    const colorHex = getFamilyMemberColor(uid, familyRoom);
    return {
      uid,
      name: member?.displayName || infoName || (isEn ? 'Member' : 'สมาชิก'),
      avatar: member?.avatarEmoji || '🐱',
      colorHex,
      darkColorHex: getFamilyMemberDarkColor(colorHex),
    };
  };

  // Pre-index contributors by their lastUpdatedAt ISO date for graceful fallback on legacy weekly/monthly logs
  const lastUpdatedByDate = new Map<string, Array<{ uid: string; amount: number }>>();
  for (const [uid, rawInfo] of Object.entries(goal.contributions || {})) {
    const amt = extractContributionAmount(rawInfo);
    if (amt <= 0) continue;
    const updatedKey =
      rawInfo && typeof rawInfo === 'object' && 'lastUpdatedAt' in rawInfo
        ? extractIsoDateKey((rawInfo as { lastUpdatedAt?: string }).lastUpdatedAt)
        : null;
    if (updatedKey) {
      const list = lastUpdatedByDate.get(updatedKey) || [];
      list.push({ uid, amount: amt });
      lastUpdatedByDate.set(updatedKey, list);
    }
  }

  const days: FamilyHeatmapDayCell[] = [];
  const contributedUids = new Set<string>();
  let doneDays = 0;
  let restDays = 0;
  let activeDays = 0;

  for (let offset = rangeDays - 1; offset >= 0; offset -= 1) {
    const d = new Date(baseDate.getTime());
    d.setDate(d.getDate() - offset);
    const dateKey = formatCalendarDateKey(d);
    const isRest = Boolean(dailyLogs?.[dateKey]?.restDay);

    const exactMemberMap = goal.memberPeriodContributions?.[dateKey];
    const contributors: FamilyHeatmapMemberContribution[] = [];

    if (exactMemberMap && Object.keys(exactMemberMap).length > 0) {
      for (const [uid, rawAmt] of Object.entries(exactMemberMap)) {
        const amt = extractContributionAmount(rawAmt);
        if (amt <= 0) continue;
        const meta = resolveMemberMeta(uid);
        contributors.push({ ...meta, amount: amt });
        contributedUids.add(uid);
      }
    }

    let logged = contributors.reduce((sum, item) => sum + item.amount, 0);
    const directPeriodLog = Number(goal.periodLogs?.[dateKey] || 0);
    if (directPeriodLog > logged) {
      logged = directPeriodLog;
    }

    // Fallback 1: direct daily periodLogs exists without member map
    if (logged > 0 && contributors.length === 0) {
      const matched = lastUpdatedByDate.get(dateKey);
      if (matched && matched.length > 0) {
        for (const m of matched) {
          const meta = resolveMemberMeta(m.uid);
          contributors.push({ ...meta, amount: logged / matched.length });
          contributedUids.add(m.uid);
        }
      } else {
        const fallbackUid =
          Object.keys(goal.contributions || {})[0] ||
          goal.createdByUid ||
          familyRoom?.ownerId ||
          'family';
        const meta = resolveMemberMeta(fallbackUid);
        contributors.push({ ...meta, amount: logged });
        contributedUids.add(fallbackUid);
      }
    }

    // Fallback 2: pre-existing weekly/monthly goal logged on dateKey before daily mirror was enabled
    if (logged <= 0 && contributors.length === 0) {
      const matched = lastUpdatedByDate.get(dateKey);
      if (matched && matched.length > 0) {
        for (const m of matched) {
          const meta = resolveMemberMeta(m.uid);
          const inferredAmt = Math.max(1, Math.min(m.amount, dayTarget));
          contributors.push({ ...meta, amount: inferredAmt });
          contributedUids.add(m.uid);
          logged += inferredAmt;
        }
      }
    }

    contributors.sort((a, b) => b.amount - a.amount || a.uid.localeCompare(b.uid));

    const isBeforeStart = Boolean(startDateKey && dateKey < startDateKey);
    const isAfterEnd = Boolean(endDateKey && dateKey > endDateKey);

    const resolvedForDate = resolveFamilyGoalTargetForDate(goal, dateKey, todayKey);
    const cellTarget =
      resolvedForDate.trackingMode === 'periodic' && resolvedForDate.frequency === 'daily'
        ? resolvedForDate.dayTarget
        : dayTarget;
    const isCompleted =
      logged > 0 && isFamilyGoalDayCompletedHistorically(goal, dateKey, todayKey, logged);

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
      contributors,
    });
  }

  // Build ordered Member Legend (active contributors in this goal + all room members)
  const allLegendUids = Array.from(
    new Set([
      ...Array.from(contributedUids),
      ...Object.keys(goal.contributions || {}).filter(
        (uid) => extractContributionAmount(goal.contributions[uid]) > 0
      ),
      ...(familyRoom?.ownerId ? [familyRoom.ownerId] : []),
      ...(Array.isArray(familyRoom?.memberIds) ? familyRoom.memberIds : []),
      ...Object.keys(familyRoom?.members || {}),
    ])
  ).filter(Boolean);

  const legendMembers: FamilyHeatmapLegendItem[] = allLegendUids
    .filter((uid) => {
      const m = familyRoom?.members?.[uid];
      return !m || m.status !== 'pending';
    })
    .map((uid) => {
      const meta = resolveMemberMeta(uid);
      const hasContributed =
        contributedUids.has(uid) || extractContributionAmount(goal.contributions?.[uid]) > 0;
      return {
        ...meta,
        hasContributed,
      };
    })
    .sort((a, b) => {
      if (a.hasContributed !== b.hasContributed) return a.hasContributed ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

  return {
    days,
    doneDays,
    restDays,
    activeDays,
    totalDays: rangeDays,
    legendMembers,
  };
}

export interface FamilyWeeklyHeatmapBar {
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
  contributors: FamilyHeatmapMemberContribution[];
}

export interface FamilyGoalWeeklyHeatmapSummary {
  weeks: FamilyWeeklyHeatmapBar[];
  doneWeeks: number;
  activeWeeks: number;
  totalWeeks: number;
  restDays: number;
  legendMembers: FamilyHeatmapLegendItem[];
}

export function formatFamilyWeeklyHeatmapTooltip(
  bar: FamilyWeeklyHeatmapBar,
  unit: string,
  isEn = false
): string {
  const safeUnit = (unit || '').trim() || (isEn ? 'times' : 'ครั้ง');
  const locale = isEn ? 'en-US' : 'th-TH';
  const label = isEn ? bar.labelEn : bar.labelTh;
  const rangeStr = `${bar.startDateKey} – ${bar.endDateKey}`;
  const contributorList =
    bar.contributors.length > 0
      ? bar.contributors
          .map((c) => `${c.name} (${c.amount.toLocaleString(locale)} ${safeUnit})`)
          .join(', ')
      : '';

  if (bar.status === 'done') {
    const base = isEn
      ? `${label} (${rangeStr}): Completed (${bar.logged.toLocaleString(locale)}/${bar.target.toLocaleString(locale)} ${safeUnit})`
      : `${label} (${rangeStr}): ทำครบเป้า (${bar.logged.toLocaleString(locale)}/${bar.target.toLocaleString(locale)} ${safeUnit})`;
    return contributorList ? `${base} · ${contributorList}` : base;
  }
  if (bar.status === 'partial') {
    const base = isEn
      ? `${label} (${rangeStr}): In progress (${bar.logged.toLocaleString(locale)}/${bar.target.toLocaleString(locale)} ${safeUnit})`
      : `${label} (${rangeStr}): ทำไปบางส่วน (${bar.logged.toLocaleString(locale)}/${bar.target.toLocaleString(locale)} ${safeUnit})`;
    return contributorList ? `${base} · ${contributorList}` : base;
  }
  if (bar.status === 'before_start') {
    return isEn
      ? `${label} (${rangeStr}): Goal not started yet`
      : `${label} (${rangeStr}): ยังไม่เริ่มเป้าหมาย`;
  }
  if (bar.status === 'after_end') {
    return isEn
      ? `${label} (${rangeStr}): Goal period ended`
      : `${label} (${rangeStr}): หมดระยะเวลาแล้ว`;
  }
  return isEn
    ? `${label} (${rangeStr}): 0/${bar.target.toLocaleString(locale)} ${safeUnit}`
    : `${label} (${rangeStr}): ยังไม่ทำ (0/${bar.target.toLocaleString(locale)} ${safeUnit})`;
}

/**
 * Builds a 2-week (14d) or 4-week (28d) weekly progress heatmap for Family Shared weekly goals,
 * preserving member-colored contributor dots per week and the household member legend.
 */
export function buildFamilyGoalWeeklyHeatmap(
  goal: FamilySharedGoal,
  familyRoom: FamilyRoom | null | undefined,
  todayKey: string,
  rangeDays: 14 | 28,
  options?: {
    isEn?: boolean;
    dailyLogs?: Record<string, DailyTrackerLog>;
  }
): FamilyGoalWeeklyHeatmapSummary {
  const isEn = Boolean(options?.isEn);
  const dailyLogs = options?.dailyLogs;
  const ranges = getWeeklyWindowRanges(todayKey, rangeDays);

  const rawStartKey = extractIsoDateKey(goal.createdAt);
  const startDateKey = rawStartKey && rawStartKey > todayKey ? todayKey : rawStartKey;
  const targetDateKey = extractIsoDateKey(goal.targetDate);
  const completedDateKey = goal.completed ? extractIsoDateKey(goal.completedAt) : null;
  const endDateKey =
    completedDateKey && targetDateKey
      ? completedDateKey < targetDateKey
        ? completedDateKey
        : targetDateKey
      : completedDateKey || targetDateKey;

  const resolveMemberMeta = (uid: string) => {
    const member = familyRoom?.members?.[uid];
    const overallInfo = goal.contributions?.[uid];
    const infoName =
      overallInfo && typeof overallInfo === 'object' && 'displayName' in overallInfo
        ? String((overallInfo as { displayName?: string }).displayName || '')
        : '';
    const colorHex = getFamilyMemberColor(uid, familyRoom);
    return {
      uid,
      name: member?.displayName || infoName || (isEn ? 'Member' : 'สมาชิก'),
      avatar: member?.avatarEmoji || '🐱',
      colorHex,
      darkColorHex: getFamilyMemberDarkColor(colorHex),
    };
  };

  const weeks: FamilyWeeklyHeatmapBar[] = [];
  const contributedUids = new Set<string>();
  let doneWeeks = 0;
  let activeWeeks = 0;
  let restDays = 0;

  for (const w of ranges) {
    const weekTarget = resolveFamilyGoalWeeklyTargetForWindow(goal, w.endDateKey, todayKey);
    const memberTotals = new Map<string, number>();

    // 1. Prefer exact ISO-week member contributions map when present
    const weekMemberMap = goal.memberPeriodContributions?.[w.weekKey];
    if (weekMemberMap && Object.keys(weekMemberMap).length > 0) {
      for (const [uid, rawAmt] of Object.entries(weekMemberMap)) {
        const amt = extractContributionAmount(rawAmt);
        if (amt > 0) {
          memberTotals.set(uid, (memberTotals.get(uid) || 0) + amt);
        }
      }
    } else {
      // 2. Otherwise aggregate daily mirrored member contributions across Mon–Sun
      for (const dk of w.dateKeys) {
        const dayMap = goal.memberPeriodContributions?.[dk];
        if (!dayMap) continue;
        for (const [uid, rawAmt] of Object.entries(dayMap)) {
          const amt = extractContributionAmount(rawAmt);
          if (amt > 0) {
            memberTotals.set(uid, (memberTotals.get(uid) || 0) + amt);
          }
        }
      }
    }

    let dailyPeriodSum = 0;
    for (const dk of w.dateKeys) {
      dailyPeriodSum += Number(goal.periodLogs?.[dk] || 0);
      if (dk <= todayKey && dailyLogs?.[dk]?.restDay) {
        restDays += 1;
      }
    }

    const directWeekLog = Number(goal.periodLogs?.[w.weekKey] || 0);
    const memberSum = Array.from(memberTotals.values()).reduce((sum, v) => sum + v, 0);
    const logged = Math.max(directWeekLog, dailyPeriodSum, memberSum);

    // 3. Fallback contributor attribution for legacy weekly logs without memberPeriodContributions
    if (logged > 0 && memberTotals.size === 0) {
      const matchedInWeek: Array<{ uid: string; amount: number }> = [];
      for (const [uid, rawInfo] of Object.entries(goal.contributions || {})) {
        const amt = extractContributionAmount(rawInfo);
        if (amt <= 0) continue;
        const updatedKey =
          rawInfo && typeof rawInfo === 'object' && 'lastUpdatedAt' in rawInfo
            ? extractIsoDateKey((rawInfo as { lastUpdatedAt?: string }).lastUpdatedAt)
            : null;
        if (updatedKey && updatedKey >= w.startDateKey && updatedKey <= w.endDateKey) {
          matchedInWeek.push({ uid, amount: amt });
        }
      }
      if (matchedInWeek.length > 0) {
        for (const item of matchedInWeek) {
          memberTotals.set(item.uid, logged / matchedInWeek.length);
        }
      } else {
        const fallbackUid =
          Object.keys(goal.contributions || {})[0] ||
          goal.createdByUid ||
          familyRoom?.ownerId ||
          'family';
        memberTotals.set(fallbackUid, logged);
      }
    }

    const contributors: FamilyHeatmapMemberContribution[] = Array.from(memberTotals.entries())
      .map(([uid, amount]) => {
        contributedUids.add(uid);
        return {
          ...resolveMemberMeta(uid),
          amount,
        };
      })
      .sort((a, b) => b.amount - a.amount || a.uid.localeCompare(b.uid));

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
      contributors,
    });
  }

  const allLegendUids = Array.from(
    new Set([
      ...Array.from(contributedUids),
      ...Object.keys(goal.contributions || {}).filter(
        (uid) => extractContributionAmount(goal.contributions[uid]) > 0
      ),
      ...(familyRoom?.ownerId ? [familyRoom.ownerId] : []),
      ...(Array.isArray(familyRoom?.memberIds) ? familyRoom.memberIds : []),
      ...Object.keys(familyRoom?.members || {}),
    ])
  ).filter(Boolean);

  const legendMembers: FamilyHeatmapLegendItem[] = allLegendUids
    .filter((uid) => {
      const m = familyRoom?.members?.[uid];
      return !m || m.status !== 'pending';
    })
    .map((uid) => {
      const meta = resolveMemberMeta(uid);
      const hasContributed =
        contributedUids.has(uid) || extractContributionAmount(goal.contributions?.[uid]) > 0;
      return {
        ...meta,
        hasContributed,
      };
    })
    .sort((a, b) => {
      if (a.hasContributed !== b.hasContributed) return a.hasContributed ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

  return {
    weeks,
    doneWeeks,
    activeWeeks,
    totalWeeks: ranges.length,
    restDays,
    legendMembers,
  };
}
