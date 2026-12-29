export const MINIMAL_MODE_STORAGE_KEY = 'cattery_minimal_mode_v1';
export const MINIMAL_TOP3_STORAGE_KEY = 'cattery_minimal_top3_v1';
export const MINIMAL_TOP3_UPDATED_EVENT = 'cattery:minimal-top3-updated';

export interface MinimalPriorityPin {
  kind: 'goal' | 'todo' | 'bujo';
  id: string;
}

export type MinimalTimeSlotId = 'morning' | 'afternoon' | 'evening' | 'anytime';

export function readStoredMinimalMode(): boolean {
  try {
    return window.localStorage.getItem(MINIMAL_MODE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveStoredMinimalMode(enabled: boolean): void {
  try {
    window.localStorage.setItem(MINIMAL_MODE_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

export function applyMinimalModeToDocument(enabled: boolean): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('minimal-mode', enabled);
  if (enabled) {
    root.dataset.minimalMode = 'true';
  } else {
    delete root.dataset.minimalMode;
  }
}

function readTop3Map(): Record<string, MinimalPriorityPin[]> {
  try {
    const raw = window.localStorage.getItem(MINIMAL_TOP3_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as Record<string, MinimalPriorityPin[]>;
  } catch {
    return {};
  }
}

export function readMinimalTop3(dateKey: string): MinimalPriorityPin[] {
  const map = readTop3Map();
  const list = map[dateKey];
  if (!Array.isArray(list)) return [];
  return list
    .filter(
      (item): item is MinimalPriorityPin =>
        Boolean(item) &&
        (item.kind === 'goal' || item.kind === 'todo' || item.kind === 'bujo') &&
        typeof item.id === 'string' &&
        item.id.length > 0
    )
    .slice(0, 3);
}

export function saveMinimalTop3(dateKey: string, pins: MinimalPriorityPin[]): void {
  try {
    const map = readTop3Map();
    const deduped: MinimalPriorityPin[] = [];
    const seen = new Set<string>();
    for (const p of pins) {
      const k = `${p.kind}:${p.id}`;
      if (seen.has(k)) continue;
      seen.add(k);
      deduped.push(p);
      if (deduped.length >= 3) break;
    }
    map[dateKey] = deduped;
    // Keep only the latest 30 dates so localStorage stays lean
    const keys = Object.keys(map).sort().reverse();
    const pruned: Record<string, MinimalPriorityPin[]> = {};
    for (const k of keys.slice(0, 30)) {
      pruned[k] = map[k];
    }
    window.localStorage.setItem(MINIMAL_TOP3_STORAGE_KEY, JSON.stringify(pruned));
    window.dispatchEvent(new CustomEvent(MINIMAL_TOP3_UPDATED_EVENT, { detail: { dateKey } }));
  } catch {
    // ignore storage errors
  }
}

export function classifyMinimalTimeSlot(rawTime?: string | null): MinimalTimeSlotId {
  if (!rawTime || typeof rawTime !== 'string') return 'anytime';
  const match = rawTime.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return 'anytime';
  const hour = Number(match[1]);
  if (!Number.isFinite(hour)) return 'anytime';
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}
