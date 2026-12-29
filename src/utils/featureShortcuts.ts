export type FeatureShortcutId =
  | 'diary'
  | 'finance'
  | 'mood'
  | 'period'
  | 'tarot'
  | 'stats'
  | 'shopping'
  | 'todo'
  | 'appointments'
  | 'collections'
  | 'health'
  | 'lucky-colors'
  | 'sister'
  | 'family'
  | 'cat-house'
  | 'focus';

export type FeatureHubMode = 'auto' | 'manual';

export interface FeatureShortcutOption {
  id: FeatureShortcutId;
  labelTh: string;
  labelEn: string;
  emoji: string;
  tone: string;
}

export interface FeatureHubPreferences {
  mode: FeatureHubMode;
  manualIds: FeatureShortcutId[];
}

export const FEATURE_USAGE_COUNTS_STORAGE_KEY = 'cattery_feature_usage_counts';
export const FEATURE_HUB_PREFS_STORAGE_KEY = 'cattery_feature_hub_prefs';
export const FEATURE_HUB_UPDATED_EVENT = 'cattery:feature-hub-updated';

export const DEFAULT_TOP_SHORTCUT_IDS: FeatureShortcutId[] = [
  'focus',
  'diary',
  'finance',
  'mood',
  'stats',
];

export const MAX_MANUAL_FEATURE_SHORTCUTS = 5;

export const ALL_FEATURE_SHORTCUTS: readonly FeatureShortcutOption[] = [
  {
    id: 'focus',
    labelTh: 'โฟกัส',
    labelEn: 'Focus',
    emoji: '⏱️',
    tone: 'bg-[#EAF4EE] text-[#2F6B4F] dark:bg-[#193024] dark:text-[#7AC49D]',
  },
  {
    id: 'diary',
    labelTh: 'ไดอารี่',
    labelEn: 'Journal',
    emoji: '📖',
    tone: 'bg-emerald-500/12 text-[#2F6B4F] dark:text-[#7AC49D]',
  },
  {
    id: 'finance',
    labelTh: 'การเงิน',
    labelEn: 'Finance',
    emoji: '💰',
    tone: 'bg-amber-500/14 text-amber-800 dark:text-amber-300',
  },
  {
    id: 'mood',
    labelTh: 'อารมณ์',
    labelEn: 'Mood',
    emoji: '😊',
    tone: 'bg-[#FFF1EA] text-[#C26D27] dark:bg-[#2E1E14] dark:text-[#F0B47A]',
  },
  {
    id: 'period',
    labelTh: 'รอบเดือน',
    labelEn: 'Cycle',
    emoji: '🌸',
    tone: 'bg-[#FFF0F5] text-[#C4557A] dark:bg-[#2A1820] dark:text-[#F095B4]',
  },
  {
    id: 'tarot',
    labelTh: 'ไพ่ทาโรต์ & หิน',
    labelEn: 'Tarot & Crystals',
    emoji: '✨',
    tone: 'bg-violet-500/12 text-violet-700 dark:text-violet-300',
  },
  {
    id: 'stats',
    labelTh: 'สถิติ',
    labelEn: 'Insights',
    emoji: '📊',
    tone: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
  },
  {
    id: 'shopping',
    labelTh: 'ช้อปปิ้ง',
    labelEn: 'Shopping List',
    emoji: '🛒',
    tone: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  },
  {
    id: 'todo',
    labelTh: 'To-Do',
    labelEn: 'To-Do',
    emoji: '✅',
    tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  },
  {
    id: 'appointments',
    labelTh: 'นัดหมาย',
    labelEn: 'Appointments',
    emoji: '📅',
    tone: 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300',
  },
  {
    id: 'collections',
    labelTh: 'คลังของสะสม',
    labelEn: 'Collections',
    emoji: '🗂️',
    tone: 'bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300',
  },
  {
    id: 'health',
    labelTh: 'สุขภาพ',
    labelEn: 'Health',
    emoji: '❤️‍🩹',
    tone: 'bg-rose-50 text-rose-600 dark:bg-rose-950/45 dark:text-rose-300',
  },
  {
    id: 'lucky-colors',
    labelTh: 'สีประจำวัน',
    labelEn: 'Lucky Colors',
    emoji: '🎨',
    tone: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  },
  {
    id: 'sister',
    labelTh: 'พี่สาว',
    labelEn: 'Daily Sister',
    emoji: '💬',
    tone: 'bg-[#FFF3E8] text-[#B85D38] dark:bg-[#2F1E18] dark:text-[#F2B397]',
  },
  {
    id: 'family',
    labelTh: 'ครอบครัว',
    labelEn: 'Family',
    emoji: '🏡',
    tone: 'bg-rose-50 text-rose-600 dark:bg-rose-950/45 dark:text-rose-300',
  },
  {
    id: 'cat-house',
    labelTh: 'บ้านแมว',
    labelEn: 'Cat House',
    emoji: '🐱',
    tone: 'bg-[#F9EFE4] text-[#9A5A2B] dark:bg-[#2B1F16] dark:text-[#E8B88A]',
  },
];

const VALID_SHORTCUT_IDS = new Set<string>(ALL_FEATURE_SHORTCUTS.map((f) => f.id));

function isValidShortcutId(id: unknown): id is FeatureShortcutId {
  return typeof id === 'string' && VALID_SHORTCUT_IDS.has(id);
}

function notifyFeatureHubUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(FEATURE_HUB_UPDATED_EVENT));
  }
}

export function readFeatureUsageCounts(): Partial<Record<FeatureShortcutId, number>> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(FEATURE_USAGE_COUNTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Partial<Record<FeatureShortcutId, number>> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (isValidShortcutId(key) && typeof val === 'number' && Number.isFinite(val) && val > 0) {
        result[key] = Math.floor(val);
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function recordFeatureUsage(id: FeatureShortcutId): void {
  if (typeof window === 'undefined' || !isValidShortcutId(id)) return;
  try {
    const current = readFeatureUsageCounts();
    const next: Partial<Record<FeatureShortcutId, number>> = {
      ...current,
      [id]: (current[id] || 0) + 1,
    };
    window.localStorage.setItem(FEATURE_USAGE_COUNTS_STORAGE_KEY, JSON.stringify(next));
    notifyFeatureHubUpdated();
  } catch {
    // ignore storage quota/privacy errors
  }
}

export function resetFeatureUsageCounts(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(FEATURE_USAGE_COUNTS_STORAGE_KEY);
    notifyFeatureHubUpdated();
  } catch {
    // ignore storage errors
  }
}

export function readFeatureHubPreferences(): FeatureHubPreferences {
  if (typeof window === 'undefined') {
    return { mode: 'auto', manualIds: [...DEFAULT_TOP_SHORTCUT_IDS] };
  }
  try {
    const raw = window.localStorage.getItem(FEATURE_HUB_PREFS_STORAGE_KEY);
    if (!raw) {
      return { mode: 'auto', manualIds: [...DEFAULT_TOP_SHORTCUT_IDS] };
    }
    const parsed = JSON.parse(raw) as { mode?: unknown; manualIds?: unknown };
    const mode: FeatureHubMode = parsed?.mode === 'manual' ? 'manual' : 'auto';
    const rawIds = Array.isArray(parsed?.manualIds) ? parsed.manualIds : [];
    const seen = new Set<FeatureShortcutId>();
    const manualIds: FeatureShortcutId[] = [];
    for (const item of rawIds) {
      if (isValidShortcutId(item) && !seen.has(item)) {
        seen.add(item);
        manualIds.push(item);
        if (manualIds.length >= MAX_MANUAL_FEATURE_SHORTCUTS) break;
      }
    }
    return {
      mode,
      manualIds: manualIds.length > 0 ? manualIds : [...DEFAULT_TOP_SHORTCUT_IDS],
    };
  } catch {
    return { mode: 'auto', manualIds: [...DEFAULT_TOP_SHORTCUT_IDS] };
  }
}

export function saveFeatureHubPreferences(prefs: FeatureHubPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    const seen = new Set<FeatureShortcutId>();
    const cleanIds: FeatureShortcutId[] = [];
    for (const id of prefs.manualIds) {
      if (isValidShortcutId(id) && !seen.has(id)) {
        seen.add(id);
        cleanIds.push(id);
        if (cleanIds.length >= MAX_MANUAL_FEATURE_SHORTCUTS) break;
      }
    }
    const payload: FeatureHubPreferences = {
      mode: prefs.mode === 'manual' ? 'manual' : 'auto',
      manualIds: cleanIds,
    };
    window.localStorage.setItem(FEATURE_HUB_PREFS_STORAGE_KEY, JSON.stringify(payload));
    notifyFeatureHubUpdated();
  } catch {
    // ignore storage errors
  }
}

/**
 * Resolves the 5 shortcut feature IDs to display in Dashboard's Feature Hub
 * (slot 6 is always fixed to "More" / เพิ่มเติม).
 */
export function resolveTopFeatureShortcutIds(opts?: {
  periodEnabled?: boolean;
  prefs?: FeatureHubPreferences;
  counts?: Partial<Record<FeatureShortcutId, number>>;
}): FeatureShortcutId[] {
  const periodEnabled = opts?.periodEnabled !== false;
  const prefs = opts?.prefs ?? readFeatureHubPreferences();
  const counts = opts?.counts ?? readFeatureUsageCounts();

  const availablePool = ALL_FEATURE_SHORTCUTS.map((f) => f.id).filter(
    (id) => periodEnabled || id !== 'period'
  );
  const availableSet = new Set<FeatureShortcutId>(availablePool);

  if (prefs.mode === 'manual') {
    const picked = prefs.manualIds
      .filter((id) => availableSet.has(id))
      .slice(0, MAX_MANUAL_FEATURE_SHORTCUTS);
    if (picked.length > 0) return picked;
  }

  // Auto mode: rank by usage count descending, preserving DEFAULT_TOP_SHORTCUT_IDS priority on ties
  const defaultPriority = new Map<FeatureShortcutId, number>();
  DEFAULT_TOP_SHORTCUT_IDS.forEach((id, idx) => defaultPriority.set(id, idx));

  const ranked = [...availablePool].sort((a, b) => {
    const diff = (counts[b] || 0) - (counts[a] || 0);
    if (diff !== 0) return diff;
    const pa = defaultPriority.has(a) ? (defaultPriority.get(a) as number) : 100 + availablePool.indexOf(a);
    const pb = defaultPriority.has(b) ? (defaultPriority.get(b) as number) : 100 + availablePool.indexOf(b);
    return pa - pb;
  });

  return ranked.slice(0, MAX_MANUAL_FEATURE_SHORTCUTS);
}
