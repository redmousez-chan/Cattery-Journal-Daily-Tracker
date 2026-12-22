import type { FamilyMemberProfile, FamilyRoom, FamilySharedGoal } from '../types/journal';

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
