import type { RewardAssetType, RewardLogItem } from '../types/journal';

export const MAX_REWARD_HISTORY_ITEMS = 180;

export interface NewRewardLogInput {
  assetType: RewardAssetType;
  amount: number;
  reason: string;
  reasonEn?: string;
  dateKey: string;
  timestamp?: string;
}

const VALID_ASSET_TYPES = new Set<RewardAssetType>(['coins', 'treats', 'family_treats']);

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val && typeof val === 'object' && !Array.isArray(val));
}

export function normalizeRewardHistory(raw: unknown): RewardLogItem[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: RewardLogItem[] = [];
  const seenIds = new Set<string>();

  for (const item of raw) {
    if (!isPlainRecord(item)) continue;
    const assetType = item.assetType as RewardAssetType;
    if (!VALID_ASSET_TYPES.has(assetType)) continue;
    const amount = Number(item.amount);
    if (!Number.isFinite(amount) || amount === 0) continue;
    const reason = typeof item.reason === 'string' ? item.reason.trim() : '';
    if (!reason) continue;
    const dateKey =
      typeof item.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.dateKey.trim())
        ? item.dateKey.trim()
        : '';
    if (!dateKey) continue;
    const timestamp =
      typeof item.timestamp === 'string' && !Number.isNaN(Date.parse(item.timestamp))
        ? item.timestamp
        : `${dateKey}T12:00:00.000Z`;
    const id =
      typeof item.id === 'string' && item.id.trim()
        ? item.id.trim()
        : `rw-${dateKey}-${cleaned.length}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const reasonEn =
      typeof item.reasonEn === 'string' && item.reasonEn.trim()
        ? item.reasonEn.trim()
        : undefined;

    cleaned.push({
      id,
      timestamp,
      dateKey,
      assetType,
      amount: Math.round(amount),
      reason,
      ...(reasonEn ? { reasonEn } : {}),
    });

    if (cleaned.length >= MAX_REWARD_HISTORY_ITEMS) break;
  }

  return cleaned;
}

export function appendRewardLogs(
  existing: RewardLogItem[] | undefined,
  entries: NewRewardLogInput[]
): RewardLogItem[] {
  const base = Array.isArray(existing) ? existing : [];
  const validEntries = entries.filter(
    (e) =>
      VALID_ASSET_TYPES.has(e.assetType) &&
      Number.isFinite(e.amount) &&
      Math.round(e.amount) !== 0 &&
      typeof e.reason === 'string' &&
      e.reason.trim().length > 0 &&
      typeof e.dateKey === 'string' &&
      e.dateKey.trim().length > 0
  );

  if (validEntries.length === 0) {
    return base.slice(0, MAX_REWARD_HISTORY_ITEMS);
  }

  const nowMs = Date.now();
  const created: RewardLogItem[] = validEntries.map((entry, idx) => ({
    id: `rw-${nowMs + idx}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: entry.timestamp || new Date(nowMs + idx).toISOString(),
    dateKey: entry.dateKey,
    assetType: entry.assetType,
    amount: Math.round(entry.amount),
    reason: entry.reason.trim(),
    ...(entry.reasonEn?.trim() ? { reasonEn: entry.reasonEn.trim() } : {}),
  }));

  return [...created.reverse(), ...base].slice(0, MAX_REWARD_HISTORY_ITEMS);
}
