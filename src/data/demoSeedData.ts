import {
  CAT_COATS,
  CAT_ROOM_SHOP_ITEMS,
  SECRET_CATS,
  SECRET_CAT_MAP,
  formatLocalDateKey,
  getIsoWeekKey,
} from './dimensions';
import { getLogicalTodayDate } from '../utils/logicalDate';
import { formatSleepDuration } from '../services/weatherAndHealth';
import type {
  AppLanguage,
  AppState,
  BuJoEntry,
  CatCoat,
  CatSanctuaryScene,
  CompanionCat,
  DailyTrackerLog,
  FamilyCheerMessage,
  FamilyRoom,
  FamilySharedGoal,
  FinanceTransaction,
  FolderDatabaseConfig,
  Goal,
  HealthDailyRecord,
  ShoppingItem,
  TodoItem,
} from '../types/journal';

export type DemoProfileId = 'free_7d' | 'pro_14d' | 'full_30d';

export const DEMO_MODE_ACTIVE_KEY = 'cattery_demo_mode_active_v1';
export const DEMO_PROFILE_KEY = 'cattery_demo_profile_v1';
export const DEMO_HIDE_BANNER_KEY = 'cattery_demo_hide_banner_v1';
export const DEMO_BACKUP_STATE_KEY = 'cattery_demo_real_backup_v1';
export const DEMO_STATE_STORAGE_KEY = 'demo_app_state_v1';
export const DEMO_SEED_VERSION_KEY = 'demo_seed_version_v1';
export const DEMO_SEED_VERSION = '2026-12-31-v6';
const REAL_USER_STORAGE_KEY = 'bloomnote_journal_state_v1';

export function isDemoModeStored(): boolean {
  try {
    return localStorage.getItem(DEMO_MODE_ACTIVE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setDemoModeStored(active: boolean): void {
  try {
    if (active) {
      localStorage.setItem(DEMO_MODE_ACTIVE_KEY, 'true');
    } else {
      localStorage.removeItem(DEMO_MODE_ACTIVE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function readDemoProfileStored(): DemoProfileId {
  try {
    const raw = localStorage.getItem(DEMO_PROFILE_KEY);
    if (raw === 'free_7d' || raw === 'pro_14d' || raw === 'full_30d') {
      return raw;
    }
    return 'full_30d';
  } catch {
    return 'full_30d';
  }
}

export function setDemoProfileStored(profile: DemoProfileId | null): void {
  try {
    if (profile) {
      localStorage.setItem(DEMO_PROFILE_KEY, profile);
    } else {
      localStorage.removeItem(DEMO_PROFILE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function isDemoBannerHiddenStored(): boolean {
  try {
    return localStorage.getItem(DEMO_HIDE_BANNER_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setDemoBannerHiddenStored(hidden: boolean): void {
  try {
    if (hidden) {
      localStorage.setItem(DEMO_HIDE_BANNER_KEY, 'true');
    } else {
      localStorage.removeItem(DEMO_HIDE_BANNER_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function isDemoStateSnapshot(state: Partial<AppState> | null | undefined): boolean {
  if (!state || typeof state !== 'object') return false;
  const hasDemoCat =
    Array.isArray(state.cats) &&
    state.cats.some((c) => typeof c?.id === 'string' && c.id.startsWith('demo-cat-'));
  const hasDemoGoal =
    Array.isArray(state.goals) &&
    state.goals.some((g) => typeof g?.id === 'string' && g.id.startsWith('demo-goal-'));
  return hasDemoCat || hasDemoGoal;
}

/**
 * Clears ONLY isolated demo_* cache keys in localStorage.
 * NEVER touches real user storage (bloomnote_journal_state_v1) or cloud sync data.
 */
export function clearDemoStorageCache(): void {
  try {
    localStorage.removeItem(DEMO_STATE_STORAGE_KEY);
    localStorage.removeItem(DEMO_SEED_VERSION_KEY);
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith('demo_')) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => {
      try {
        localStorage.removeItem(k);
      } catch {
        // ignore individual removal errors
      }
    });
  } catch {
    // ignore storage errors
  }
}

export function saveDemoStateToStorage(state: AppState): void {
  try {
    localStorage.setItem(DEMO_STATE_STORAGE_KEY, JSON.stringify(state));
    localStorage.setItem(DEMO_SEED_VERSION_KEY, DEMO_SEED_VERSION);
  } catch {
    // ignore storage quota errors
  }
}

export function readDemoStateFromStorage(): {
  state: Partial<AppState>;
  version: string | null;
} | null {
  try {
    const raw = localStorage.getItem(DEMO_STATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const version = localStorage.getItem(DEMO_SEED_VERSION_KEY);
    return { state: parsed, version };
  } catch {
    return null;
  }
}

export function readUntouchedRealStorageState(): AppState | null {
  try {
    const raw = localStorage.getItem(REAL_USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppState;
    if (isDemoStateSnapshot(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveRealBackupSnapshot(state: AppState): void {
  try {
    if (isDemoStateSnapshot(state)) return;
    // Only write real backup if none exists yet so toggling language inside Demo Mode never overwrites real data
    if (!localStorage.getItem(DEMO_BACKUP_STATE_KEY)) {
      localStorage.setItem(DEMO_BACKUP_STATE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function readRealBackupSnapshot(): AppState | null {
  try {
    const raw = localStorage.getItem(DEMO_BACKUP_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppState;
    if (isDemoStateSnapshot(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearDemoModeBackup(): void {
  try {
    localStorage.removeItem(DEMO_BACKUP_STATE_KEY);
    localStorage.removeItem(DEMO_MODE_ACTIVE_KEY);
    localStorage.removeItem(DEMO_PROFILE_KEY);
  } catch {
    // ignore storage errors
  }
}

function dateOffsetKey(baseDate: Date, deltaDays: number): string {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + deltaDays);
  return formatLocalDateKey(d);
}

const BP_READINGS: Array<{ sys: number; dia: number; pulse: number }> = [
  { sys: 118, dia: 78, pulse: 68 },
  { sys: 122, dia: 80, pulse: 72 },
  { sys: 115, dia: 75, pulse: 66 },
  { sys: 120, dia: 79, pulse: 70 },
  { sys: 116, dia: 76, pulse: 67 },
  { sys: 124, dia: 81, pulse: 74 },
  { sys: 117, dia: 77, pulse: 69 },
  { sys: 119, dia: 78, pulse: 71 },
  { sys: 114, dia: 74, pulse: 65 },
  { sys: 121, dia: 80, pulse: 73 },
];

const DEMO_MOOD_SCORES: Array<3 | 4 | 5> = [5, 4, 5, 4, 3, 5, 4, 5, 4, 5];

const DEMO_SUB_EMOTIONS: Record<3 | 4 | 5, string[][]> = {
  5: [
    ['grateful', 'energized'],
    ['proud', 'joyful'],
    ['peaceful', 'motivated'],
  ],
  4: [
    ['calm', 'content'],
    ['focused', 'hopeful'],
    ['relaxed', 'grateful'],
  ],
  3: [
    ['tired', 'calm'],
    ['neutral', 'reflective'],
  ],
};

const DEMO_ACTIVITIES: string[][] = [
  ['act-exercise', 'act-cat', 'act-coffee'],
  ['act-work', 'act-family', 'act-cat'],
  ['act-relax', 'act-cat', 'act-exercise'],
  ['act-work', 'act-coffee', 'act-relax'],
  ['act-family', 'act-exercise', 'act-cat'],
];

const ROOM_PLACED_DECOR_IDS = [
  'ceramic_bowl',
  'cardboard_fort',
  'catnip_pot',
  'soft_rug',
  'sunbeam_window_hammock',
  'plush_donut_bed',
  'luxury_cat_tree',
  'cozy_floor_lamp',
  'ceramic_water_fountain',
  'hanging_leaf_macrame',
];

const PARK_PLACED_DECOR_IDS = [
  'catnip_pot',
  'cardboard_scratcher',
  'soft_rug',
  'plush_donut_bed',
  'luxury_cat_tree',
  'ceramic_bowl',
];

function buildDemoCollections(
  profile: DemoProfileId,
  isEn: boolean,
  todayDate: Date
): {
  customFolders: string[];
  folderDatabases: Record<string, FolderDatabaseConfig>;
  collectionEntries: BuJoEntry[];
} {
  const movieStatusOptions = ['ดูจบแล้ว', 'กำลังดู', 'อยากดู', 'สะสมแล้ว'];
  const cafeStatusOptions = ['เคยไปแล้ว', 'อยากไป', 'สะสมแล้ว'];

  const makeCollectionConfig = (
    icon: string,
    statusOptions: string[]
  ): FolderDatabaseConfig => ({
    templateId: 'collection',
    viewMode: 'gallery',
    icon,
    fields: [
      { id: 'creator', name: 'รายละเอียดเพิ่มเติม / ผู้แต่ง / ช่องทาง', type: 'text' },
      { id: 'link', name: 'ลิงก์อ้างอิง (URL)', type: 'url' },
      { id: 'progress', name: 'สถานะ', type: 'select', options: statusOptions },
      { id: 'rating', name: 'คะแนนความประทับใจ', type: 'rating' },
    ],
  });

  if (profile === 'free_7d') {
    const movieFolder = isEn ? 'My Favorite Movies' : 'หนังโปรดของฉัน';
    const tagMovie = isEn ? 'Movies' : 'หนังโปรด';
    const movies: Array<{
      id: string;
      daysAgo: number;
      title: string;
      creator: string;
      status: string;
      rating: number;
      noteTh: string;
      noteEn: string;
    }> = [
      {
        id: 'demo-col-movie-1',
        daysAgo: 1,
        title: 'Past Lives',
        creator: 'Celine Song · 2023',
        status: 'ดูจบแล้ว',
        rating: 5,
        noteTh: 'หนังละมุนมาก เงียบแต่กินใจ พูดถึงจังหวะชีวิตและความทรงจำที่สวยงามแบบไม่เร่งรีบ',
        noteEn: 'Quietly heartbreaking and tender — a beautiful reflection on timing and gentle memories.',
      },
      {
        id: 'demo-col-movie-2',
        daysAgo: 2,
        title: 'My Neighbor Totoro',
        creator: 'Studio Ghibli · 1988',
        status: 'ดูจบแล้ว',
        rating: 5,
        noteTh: 'ดูทีไรใจฟูทุกที เหมือนได้พักสายตาท่ามกลางทุ่งหญ้าและเสียงฝนเบาๆ',
        noteEn: 'Instant comfort movie — feels like taking a slow breath beside warm summer rain.',
      },
      {
        id: 'demo-col-movie-3',
        daysAgo: 4,
        title: 'The Secret Life of Walter Mitty',
        creator: 'Ben Stiller · 2013',
        status: 'ดูจบแล้ว',
        rating: 5,
        noteTh: 'ดูจบแล้วอยากออกไปใช้ชีวิตและลองทำสิ่งเล็กๆ ที่เคยลังเลให้เป็นจริง',
        noteEn: 'Makes me want to step outside, embrace small adventures, and live more bravely.',
      },
      {
        id: 'demo-col-movie-4',
        daysAgo: 5,
        title: 'About Time',
        creator: 'Richard Curtis · 2013',
        status: 'ดูจบแล้ว',
        rating: 5,
        noteTh: 'เตือนใจได้ดีมากว่าวันธรรมดาที่เรียบง่ายคือของขวัญที่มีค่าที่สุดแล้ว',
        noteEn: 'A gentle reminder that ordinary days with the people we love are the greatest gift.',
      },
      {
        id: 'demo-col-movie-5',
        daysAgo: 6,
        title: "Kiki's Delivery Service",
        creator: 'Studio Ghibli · 1989',
        status: 'อยากดู',
        rating: 4,
        noteTh: 'เก็บไว้ดูคืนวันอาทิตย์พร้อมชาร้อนๆ ตอนอยากเติมแรงบันดาลใจเบาๆ',
        noteEn: 'Saving for a cozy Sunday evening with warm tea when I need a soft creative reset.',
      },
    ];

    return {
      customFolders: [movieFolder],
      folderDatabases: {
        [movieFolder]: makeCollectionConfig('🎬', movieStatusOptions),
      },
      collectionEntries: movies.map((m) => {
        const dk = dateOffsetKey(todayDate, -m.daysAgo);
        return {
          id: m.id,
          date: dk,
          type: 'note',
          status: m.status === 'ดูจบแล้ว' ? 'done' : 'open',
          title: m.title,
          content: isEn ? m.noteEn : m.noteTh,
          topic: tagMovie,
          tags: [tagMovie],
          dimension: 'mental',
          folder: movieFolder,
          customProps: {
            creator: m.creator,
            progress: m.status,
            rating: m.rating,
          },
          createdAt: `${dk}T20:15:00.000Z`,
        };
      }),
    };
  }

  // Pro 14d & Full 30d: 3 warm, curated collections (Movies, Series, Cafes)
  const movieFolder = isEn ? 'Cozy Favorite Movies' : 'หนังโปรดอบอุ่นใจ';
  const seriesFolder = isEn ? 'Currently Watching Series' : 'ซีรีส์ที่กำลังดู';
  const cafeFolder = isEn ? 'Dream Cafes to Visit' : 'คาเฟ่ที่อยากไป';

  const items: Array<{
    id: string;
    folder: string;
    topicTh: string;
    topicEn: string;
    daysAgo: number;
    title: string;
    creator: string;
    status: string;
    rating: number;
    noteTh: string;
    noteEn: string;
  }> = [
    // 1. Cozy Favorite Movies (5)
    {
      id: 'demo-col-pro-movie-1',
      folder: movieFolder,
      topicTh: 'หนังโปรด',
      topicEn: 'Movies',
      daysAgo: 1,
      title: 'Past Lives',
      creator: 'Celine Song · 2023',
      status: 'ดูจบแล้ว',
      rating: 5,
      noteTh: 'จังหวะหนังนุ่มนวลและจริงใจมาก ดูจบแล้วยังคิดถึงบรรยากาศเงียบๆ ในเรื่องอยู่เลย',
      noteEn: 'Soft, honest pacing that lingers warmly long after the credits roll.',
    },
    {
      id: 'demo-col-pro-movie-2',
      folder: movieFolder,
      topicTh: 'หนังโปรด',
      topicEn: 'Movies',
      daysAgo: 3,
      title: 'My Neighbor Totoro',
      creator: 'Studio Ghibli · 1988',
      status: 'ดูจบแล้ว',
      rating: 5,
      noteTh: 'เปิดดูวันเหนื่อยๆ แล้วใจเบาขึ้นทันที เหมือนได้กลับไปเป็นเด็กอีกครั้ง',
      noteEn: 'Instant emotional reset on tiring days — warm, innocent, and deeply comforting.',
    },
    {
      id: 'demo-col-pro-movie-3',
      folder: movieFolder,
      topicTh: 'หนังโปรด',
      topicEn: 'Movies',
      daysAgo: 5,
      title: 'The Secret Life of Walter Mitty',
      creator: 'Ben Stiller · 2013',
      status: 'ดูจบแล้ว',
      rating: 5,
      noteTh: 'ภาพสวย เพลงดี และทำให้รู้สึกอยากลองออกเดินทางตามฝันเล็กๆ ของตัวเอง',
      noteEn: 'Breathtaking landscapes and music that spark quiet courage to chase small dreams.',
    },
    {
      id: 'demo-col-pro-movie-4',
      folder: movieFolder,
      topicTh: 'หนังโปรด',
      topicEn: 'Movies',
      daysAgo: 8,
      title: 'About Time',
      creator: 'Richard Curtis · 2013',
      status: 'ดูจบแล้ว',
      rating: 5,
      noteTh: 'สอนให้เห็นความน่ารักของวันธรรมดาและการอยู่กับปัจจุบันอย่างเต็มหัวใจ',
      noteEn: 'Teaches us to savor ordinary mornings and be fully present with loved ones.',
    },
    {
      id: 'demo-col-pro-movie-5',
      folder: movieFolder,
      topicTh: 'หนังโปรด',
      topicEn: 'Movies',
      daysAgo: 10,
      title: 'Perfect Days',
      creator: 'Wim Wenders · 2023',
      status: 'อยากดู',
      rating: 5,
      noteTh: 'ได้ยินว่าถ่ายทอดความสุขจากกิจวัตรเล็กๆ ในโตเกียวได้อบอุ่นมาก ไว้ดูคืนวันศุกร์',
      noteEn: 'Heard it captures the quiet beauty of daily rituals in Tokyo — saved for Friday night.',
    },
    // 2. Currently Watching Series (4)
    {
      id: 'demo-col-pro-series-1',
      folder: seriesFolder,
      topicTh: 'ซีรีส์',
      topicEn: 'Series',
      daysAgo: 0,
      title: 'Hospital Playlist',
      creator: 'Netflix · EP 8/12',
      status: 'กำลังดู',
      rating: 5,
      noteTh: 'ดูวันละตอนตอนทานข้าวเย็น มิตรภาพของแก๊งคุณหมออบอุ่นและตลกน่ารักมาก',
      noteEn: 'One cozy episode over dinner — the friendships and band songs are pure comfort.',
    },
    {
      id: 'demo-col-pro-series-2',
      folder: seriesFolder,
      topicTh: 'ซีรีส์',
      topicEn: 'Series',
      daysAgo: 2,
      title: 'Midnight Diner: Tokyo Stories',
      creator: 'Netflix · SS2 EP 4',
      status: 'กำลังดู',
      rating: 4,
      noteTh: 'ตอนสั้นๆ 25 นาที เหมาะเปิดดูคลายเครียดก่อนนอน อาหารแต่ละจานน่ากินสุดๆ',
      noteEn: 'Gentle 25-minute stories before bed, each wrapped around a comforting midnight dish.',
    },
    {
      id: 'demo-col-pro-series-3',
      folder: seriesFolder,
      topicTh: 'ซีรีส์',
      topicEn: 'Series',
      daysAgo: 6,
      title: 'Hometown Cha-Cha-Cha',
      creator: 'Netflix · 16 EP',
      status: 'ดูจบแล้ว',
      rating: 5,
      noteTh: 'วิวทะเลกงจินสวยสดใส เคมีพระนางน่ารัก ดูแล้วอารมณ์ดีทั้งสัปดาห์',
      noteEn: 'Sunny seaside village vibes and heartwarming neighbors that lift your mood all week.',
    },
    {
      id: 'demo-col-pro-series-4',
      folder: seriesFolder,
      topicTh: 'ซีรีส์',
      topicEn: 'Series',
      daysAgo: 11,
      title: 'My Liberation Notes',
      creator: 'Netflix · 16 EP',
      status: 'ดูจบแล้ว',
      rating: 5,
      noteTh: 'บทสนทนาเรียบง่ายแต่ตรงใจวัยทำงานมาก เหมือนมีเพื่อนมานั่งเข้าใจเงียบๆ',
      noteEn: 'Honest, poetic dialogue for quiet souls — feels like a friend sitting gently beside you.',
    },
    // 3. Dream Cafes to Visit (5)
    {
      id: 'demo-col-pro-cafe-1',
      folder: cafeFolder,
      topicTh: 'คาเฟ่',
      topicEn: 'Cafes',
      daysAgo: 1,
      title: isEn ? 'Ari Slow Bar Coffee' : 'Ari Slow Bar Coffee · อารีย์',
      creator: isEn ? 'Hand-drip & quiet wooden nook' : 'ดริปหอมๆ มุมไม้เงียบสงบ',
      status: 'เคยไปแล้ว',
      rating: 5,
      noteTh: 'กาแฟดริปคั่วอ่อนหอมมาก แสงบ่ายส่องผ่านหน้าต่างสวย นั่งเขียนไดอารี่เพลินเลย',
      noteEn: 'Fragrant light-roast pour-over with golden afternoon light — ideal for journaling.',
    },
    {
      id: 'demo-col-pro-cafe-2',
      folder: cafeFolder,
      topicTh: 'คาเฟ่',
      topicEn: 'Cafes',
      daysAgo: 3,
      title: isEn ? 'Songwat Matcha House' : 'บ้านมัทฉะทรงวาด · Songwat',
      creator: isEn ? 'Ceremonial Uji matcha & wagashi' : 'มัทฉะอูจิชงสด & ขนมญี่ปุ่น',
      status: 'อยากไป',
      rating: 5,
      noteTh: 'เล็งไว้ไปช่วงเช้าวันเสาร์ ชอบตึกเก่าสไตล์อบอุ่นและมัทฉะไม่หวาน',
      noteEn: 'Planned for a calm Saturday morning — love the heritage shophouse vibe and unsweetened matcha.',
    },
    {
      id: 'demo-col-pro-cafe-3',
      folder: cafeFolder,
      topicTh: 'คาเฟ่',
      topicEn: 'Cafes',
      daysAgo: 6,
      title: isEn ? 'Warm Oven Bakery & Tea' : 'Warm Oven Bakery · เอกมัย',
      creator: isEn ? 'Sourdough, scones & Earl Grey' : 'ขนมปังซาวโดวจ์ สโคน & ชาเอิร์ลเกรย์',
      status: 'เคยไปแล้ว',
      rating: 5,
      noteTh: 'สโคนอุ่นๆ หอมเนยมาก กินคู่ชาเอิร์ลเกรย์แล้วรู้สึกเหมือนวันหยุดที่สมบูรณ์แบบ',
      noteEn: 'Warm buttery scones paired with Earl Grey tea — felt like the coziest weekend treat.',
    },
    {
      id: 'demo-col-pro-cafe-4',
      folder: cafeFolder,
      topicTh: 'คาเฟ่',
      topicEn: 'Cafes',
      daysAgo: 9,
      title: isEn ? 'Garden Glasshouse Cafe' : 'คาเฟ่เรือนกระจกในสวน · พุทธมณฑล',
      creator: isEn ? 'Botanical garden & herbal tea' : 'สวนต้นไม้เขียวๆ & ชาดอกไม้',
      status: 'อยากไป',
      rating: 4,
      noteTh: 'ชวนแม่กับน้องสาวไปนั่งจิบชาพักผ่อนวันหยุด น่าจะถ่ายรูปสวยมาก',
      noteEn: 'Want to bring Mom and Sis here for a peaceful weekend tea surrounded by greenery.',
    },
    {
      id: 'demo-col-pro-cafe-5',
      folder: cafeFolder,
      topicTh: 'คาเฟ่',
      topicEn: 'Cafes',
      daysAgo: 12,
      title: isEn ? 'Cat & Book Roastery' : 'Cat & Book Roastery · เชียงใหม่',
      creator: isEn ? 'Bookshelves, jazz & resident cats' : 'ร้านหนังสือ กาแฟ & น้องแมวเจ้าถิ่น',
      status: 'เคยไปแล้ว',
      rating: 5,
      noteTh: 'ร้านน่ารักมาก มีน้องแมวสามสีมานอนข้างโต๊ะ อ่านหนังสือได้ยาวๆ แบบไม่รู้ตัว',
      noteEn: 'A sweet calico curled up beside my table while I read for two peaceful hours.',
    },
  ];

  return {
    customFolders: [movieFolder, seriesFolder, cafeFolder],
    folderDatabases: {
      [movieFolder]: makeCollectionConfig('🎬', movieStatusOptions),
      [seriesFolder]: makeCollectionConfig('📺', movieStatusOptions),
      [cafeFolder]: makeCollectionConfig('☕', cafeStatusOptions),
    },
    collectionEntries: items.map((item) => {
      const dk = dateOffsetKey(todayDate, -item.daysAgo);
      const topic = isEn ? item.topicEn : item.topicTh;
      return {
        id: item.id,
        date: dk,
        type: 'note',
        status: item.status === 'ดูจบแล้ว' || item.status === 'เคยไปแล้ว' ? 'done' : 'open',
        title: item.title,
        content: isEn ? item.noteEn : item.noteTh,
        topic,
        tags: [topic],
        dimension: 'mental',
        folder: item.folder,
        customProps: {
          creator: item.creator,
          progress: item.status,
          rating: item.rating,
        },
        createdAt: `${dk}T19:30:00.000Z`,
      };
    }),
  };
}

function buildDemoFamilyRoom(
  profile: DemoProfileId,
  isEn: boolean,
  todayDate: Date,
  currentUid: string,
  currentUserName: string
): FamilyRoom {
  const todayKey = formatLocalDateKey(todayDate);
  const weekKey = getIsoWeekKey(todayKey);
  const nowIso = new Date().toISOString();
  const meName = currentUserName.trim() || (isEn ? 'Me' : 'เรา');
  const defaultPrivacy = {
    shareMood: true,
    shareRestDay: true,
    shareSharedGoals: true,
    shareFamilyCalendarAndList: true,
    shareCatsHighlight: true,
  };

  if (profile === 'free_7d') {
    // Free 7d: User is an invited member of a friend's family room ("บ้านแมวอบอุ่น", 3 members, 1 shared goal)
    const ownerUid = 'demo-family-owner-ton';
    const mindUid = 'demo-family-member-mind';
    const tonName = isEn ? "P'Ton" : 'พี่ต้น';
    const mindName = isEn ? 'Mind' : 'น้องมายด์';

    const sharedGoal: FamilySharedGoal = {
      id: 'demo-family-goal-walk-7d',
      title: isEn
        ? 'Walk & move together 3 days/week'
        : 'ช่วยกันเดินออกกำลังกายสัปดาห์ละ 3 วัน',
      description: isEn
        ? 'Light evening walks together to keep everyone healthy'
        : 'ชวนกันเดินเบาๆ หลังเลิกงาน เก็บแต้มสุขภาพไปด้วยกัน',
      dimension: 'physical',
      category: 'active',
      unit: isEn ? 'sessions' : 'ครั้ง',
      targetTotal: 12,
      currentTotal: 7,
      trackingMode: 'periodic',
      frequency: 'weekly',
      periodTarget: 3,
      periodLogs: { [weekKey]: 2 },
      memberPeriodContributions: {
        [weekKey]: {
          [ownerUid]: 1,
          [currentUid]: 1,
        },
      },
      dailyStepHint: 1,
      targetDate: dateOffsetKey(todayDate, 24),
      catCoat: 'ginger',
      catName: isEn ? 'Marmalade' : 'น้องส้ม',
      createdByUid: ownerUid,
      createdByName: tonName,
      contributions: {
        [ownerUid]: { displayName: tonName, amount: 3, lastUpdatedAt: `${todayKey}T07:30:00.000Z` },
        [currentUid]: { displayName: meName, amount: 2, lastUpdatedAt: `${todayKey}T08:15:00.000Z` },
        [mindUid]: {
          displayName: mindName,
          amount: 2,
          lastUpdatedAt: `${dateOffsetKey(todayDate, -1)}T18:20:00.000Z`,
        },
      },
      completed: false,
      createdAt: dateOffsetKey(todayDate, -6),
    };

    const cheers: FamilyCheerMessage[] = [
      {
        id: 'demo-cheer-free-1',
        fromUid: ownerUid,
        fromName: tonName,
        toUid: currentUid,
        toName: meName,
        goalTitle: sharedGoal.title,
        type: 'cheer',
        emoji: '🐾',
        message: isEn
          ? 'Welcome to Warm Cat Home! Great job checking in your walk today!'
          : 'ยินดีต้อนรับเข้าบ้านแมวอบอุ่นนะ วันนี้เช็กอินเดินออกกำลังเก่งมาก!',
        createdAt: `${todayKey}T08:40:00.000Z`,
      },
      {
        id: 'demo-cheer-free-2',
        fromUid: mindUid,
        fromName: mindName,
        toUid: currentUid,
        toName: meName,
        type: 'hug',
        emoji: '💛',
        message: isEn
          ? 'Sending cozy energy for your evening — let’s hit our 3rd walk tomorrow!'
          : 'ส่งกำลังใจอุ่นๆ ให้เย็นนี้น้า พรุ่งนี้มาเดินเก็บครบ 3 วันด้วยกันนะ',
        createdAt: `${dateOffsetKey(todayDate, -1)}T19:10:00.000Z`,
      },
    ];

    return {
      roomId: 'demo-family-room-free-7d',
      inviteCode: 'WARM77',
      roomName: isEn ? 'Warm Cat Home' : 'บ้านแมวอบอุ่น',
      ownerId: ownerUid,
      memberIds: [ownerUid, currentUid, mindUid],
      members: {
        [ownerUid]: {
          uid: ownerUid,
          displayName: tonName,
          avatarEmoji: '🐱',
          memberColor: '#2F6B4F',
          role: 'owner',
          status: 'approved',
          joinedAt: dateOffsetKey(todayDate, -7),
          isDemoMember: true,
          todayMoodScore: 5,
          todayMoodLabel: isEn ? 'Refreshed' : 'สดใส',
          todayDate: todayKey,
          activeCatsCount: 4,
          favoriteCatCoat: 'ginger',
          privacy: defaultPrivacy,
          lastActiveAt: `${todayKey}T08:40:00.000Z`,
        },
        [currentUid]: {
          uid: currentUid,
          displayName: meName,
          avatarEmoji: '🐾',
          memberColor: '#C4704F',
          role: 'member',
          status: 'approved',
          joinedAt: dateOffsetKey(todayDate, -5),
          todayMoodScore: 4,
          todayMoodLabel: isEn ? 'Calm' : 'สบายใจ',
          todayDate: todayKey,
          activeCatsCount: 3,
          favoriteCatCoat: 'scottish_fold',
          privacy: defaultPrivacy,
          lastActiveAt: nowIso,
        },
        [mindUid]: {
          uid: mindUid,
          displayName: mindName,
          avatarEmoji: '🌸',
          memberColor: '#7C68B8',
          role: 'member',
          status: 'approved',
          joinedAt: dateOffsetKey(todayDate, -6),
          isDemoMember: true,
          todayMoodScore: 5,
          todayMoodLabel: isEn ? 'Happy' : 'อารมณ์ดี',
          todayDate: todayKey,
          activeCatsCount: 3,
          favoriteCatCoat: 'calico',
          privacy: defaultPrivacy,
          lastActiveAt: `${todayKey}T09:05:00.000Z`,
        },
      },
      sharedGoals: [sharedGoal],
      cheers,
      unlockedFamilySecretCats: [],
      totalCoopCheckIns: 7,
      totalCheersSent: 5,
      completedGoalsCount: 0,
      sharedCalendarItems: [
        {
          id: 'demo-fcal-free-1',
          title: isEn ? 'Sunday park walk together' : 'นัดเดินเล่นสวนสาธารณะเช้าวันอาทิตย์',
          date: dateOffsetKey(todayDate, 2),
          time: '08:00',
          addedByName: tonName,
          createdAt: dateOffsetKey(todayDate, -2),
        },
      ],
      coopStats: {
        streakDays: 5,
        lastActiveDate: todayKey,
        choreCheckIns: 2,
        activeCheckIns: 5,
      },
      isLocalDemo: true,
      createdAt: dateOffsetKey(todayDate, -7),
      updatedAt: nowIso,
    };
  }

  // Pro 14d & Full 30d: User is the Host ("บ้านแมวแสนสุข", 4 members: เรา, แฟน, แม่, น้องสาว; 2 shared goals + lively cheers)
  const partnerUid = 'demo-family-partner';
  const momUid = 'demo-family-mom';
  const sisUid = 'demo-family-sis';
  const partnerName = isEn ? 'Partner' : 'แฟน';
  const momName = isEn ? 'Mom' : 'แม่';
  const sisName = isEn ? 'Little Sis' : 'น้องสาว';

  const yesterdayKey = dateOffsetKey(todayDate, -1);
  const twoDaysAgoKey = dateOffsetKey(todayDate, -2);
  const threeDaysAgoKey = dateOffsetKey(todayDate, -3);

  const tidyGoal: FamilySharedGoal = {
    id: 'demo-family-goal-tidy-14d',
    title: isEn ? '15-min daily house tidy together' : 'ช่วยกันทำงานบ้าน 15 นาที',
    description: isEn
      ? 'Quick 15-minute evening reset so our home stays cozy'
      : 'ช่วยกันเก็บกวาดคนละนิดวันละ 15 นาที ให้บ้านโล่งน่าอยู่ทุกวัน',
    dimension: 'relationships',
    category: 'chore',
    unit: isEn ? 'rounds' : 'รอบ',
    targetTotal: 28,
    currentTotal: 19,
    trackingMode: 'periodic',
    frequency: 'daily',
    periodTarget: 2,
    periodLogs: {
      [todayKey]: 2,
      [yesterdayKey]: 2,
      [twoDaysAgoKey]: 3,
      [threeDaysAgoKey]: 2,
    },
    memberPeriodContributions: {
      [todayKey]: { [currentUid]: 1, [partnerUid]: 1 },
      [yesterdayKey]: { [momUid]: 1, [sisUid]: 1 },
      [twoDaysAgoKey]: { [currentUid]: 1, [partnerUid]: 1, [momUid]: 1 },
    },
    dailyStepHint: 1,
    targetDate: dateOffsetKey(todayDate, 16),
    catCoat: 'calico',
    catName: isEn ? 'Biscuit' : 'น้องบิสกิต',
    createdByUid: currentUid,
    createdByName: meName,
    contributions: {
      [currentUid]: { displayName: meName, amount: 6, lastUpdatedAt: `${todayKey}T09:10:00.000Z` },
      [partnerUid]: { displayName: partnerName, amount: 5, lastUpdatedAt: `${todayKey}T11:20:00.000Z` },
      [momUid]: { displayName: momName, amount: 5, lastUpdatedAt: `${yesterdayKey}T17:45:00.000Z` },
      [sisUid]: { displayName: sisName, amount: 3, lastUpdatedAt: `${yesterdayKey}T19:00:00.000Z` },
    },
    completed: false,
    createdAt: dateOffsetKey(todayDate, -14),
  };

  const groceryGoal: FamilySharedGoal = {
    id: 'demo-family-goal-grocery-14d',
    title: isEn ? 'Home groceries & cooking together' : 'ซื้อของเข้าบ้านด้วยกัน',
    description: isEn
      ? 'Restock fresh veggies, fruit, and cozy weekend meals'
      : 'ช่วยกันเลือกซื้อผักผลไม้และของใช้เข้าบ้านทุกสัปดาห์',
    dimension: 'finance',
    category: 'finance',
    unit: isEn ? 'trips' : 'ครั้ง',
    targetTotal: 8,
    currentTotal: 5,
    trackingMode: 'periodic',
    frequency: 'weekly',
    periodTarget: 2,
    periodLogs: { [weekKey]: 1 },
    memberPeriodContributions: {
      [weekKey]: { [momUid]: 1 },
    },
    dailyStepHint: 1,
    targetDate: dateOffsetKey(todayDate, 20),
    catCoat: 'white_cream',
    catName: isEn ? 'Mochi' : 'น้องโมจิบ้านเรา',
    createdByUid: currentUid,
    createdByName: meName,
    contributions: {
      [currentUid]: { displayName: meName, amount: 2, lastUpdatedAt: `${twoDaysAgoKey}T16:10:00.000Z` },
      [partnerUid]: { displayName: partnerName, amount: 1, lastUpdatedAt: `${threeDaysAgoKey}T18:00:00.000Z` },
      [momUid]: { displayName: momName, amount: 1, lastUpdatedAt: `${todayKey}T10:05:00.000Z` },
      [sisUid]: { displayName: sisName, amount: 1, lastUpdatedAt: `${yesterdayKey}T15:30:00.000Z` },
    },
    completed: false,
    createdAt: dateOffsetKey(todayDate, -13),
  };

  const cheers: FamilyCheerMessage[] = [
    {
      id: 'demo-cheer-pro-1',
      fromUid: partnerUid,
      fromName: partnerName,
      toUid: currentUid,
      toName: meName,
      goalTitle: tidyGoal.title,
      type: 'cheer',
      emoji: '✨',
      message: isEn
        ? 'Living room looks spotless! I just finished washing the dishes too.'
        : 'ห้องนั่งเล่นโล่งน่านอนมาก เค้าล้างจานเก็บครัวเสร็จเรียบร้อยแล้วน้า',
      createdAt: `${todayKey}T11:25:00.000Z`,
    },
    {
      id: 'demo-cheer-pro-2',
      fromUid: momUid,
      fromName: momName,
      toUid: currentUid,
      toName: meName,
      goalTitle: groceryGoal.title,
      type: 'cheer',
      emoji: '🍲',
      message: isEn
        ? 'Picked up fresh fruit and veggies at the market — making clear soup tonight!'
        : 'แม่ซื้อผักสดกับผลไม้เข้าบ้านแล้วนะ เย็นนี้ทำแกงจืดร้อนๆ รอเลยลูก',
      createdAt: `${todayKey}T10:12:00.000Z`,
    },
    {
      id: 'demo-cheer-pro-3',
      fromUid: sisUid,
      fromName: sisName,
      toUid: currentUid,
      toName: meName,
      type: 'hug',
      emoji: '🤗',
      message: isEn
        ? 'Sending a big hug! Thanks for organizing our family cat home.'
        : 'ส่งกอดใหญ่ๆ ให้น้า ขอบคุณที่ชวนทั้งบ้านมาเล่นบ้านแมวด้วยกัน สนุกมาก!',
      createdAt: `${yesterdayKey}T20:15:00.000Z`,
    },
    {
      id: 'demo-cheer-pro-4',
      fromUid: partnerUid,
      fromName: partnerName,
      toUid: momUid,
      toName: momName,
      type: 'cheer',
      emoji: '💛',
      message: isEn
        ? 'Weekend groceries list is ready — let’s go together Saturday morning!'
        : 'จดลิสต์ของเข้าบ้านไว้ครบแล้ว เช้าวันเสาร์ไปตลาดด้วยกันนะครับแม่',
      createdAt: `${twoDaysAgoKey}T18:40:00.000Z`,
    },
  ];

  return {
    roomId: profile === 'pro_14d' ? 'demo-family-room-pro-14d' : 'demo-family-room-full-30d',
    inviteCode: 'COZY14',
    roomName: isEn ? 'Happy Cat Home' : 'บ้านแมวแสนสุข',
    ownerId: currentUid,
    memberIds: [currentUid, partnerUid, momUid, sisUid],
    members: {
      [currentUid]: {
        uid: currentUid,
        displayName: meName,
        avatarEmoji: '🐱',
        memberColor: '#2F6B4F',
        role: 'owner',
        status: 'approved',
        joinedAt: dateOffsetKey(todayDate, -14),
        todayMoodScore: 5,
        todayMoodLabel: isEn ? 'Warm & Happy' : 'อุ่นใจ',
        todayDate: todayKey,
        activeCatsCount: profile === 'pro_14d' ? 5 : 23,
        favoriteCatCoat: 'tuxedo',
        privacy: defaultPrivacy,
        lastActiveAt: nowIso,
      },
      [partnerUid]: {
        uid: partnerUid,
        displayName: partnerName,
        avatarEmoji: '🦊',
        memberColor: '#C4704F',
        role: 'member',
        status: 'approved',
        joinedAt: dateOffsetKey(todayDate, -14),
        isDemoMember: true,
        todayMoodScore: 5,
        todayMoodLabel: isEn ? 'Energized' : 'สดชื่น',
        todayDate: todayKey,
        activeCatsCount: 4,
        favoriteCatCoat: 'calico',
        privacy: defaultPrivacy,
        lastActiveAt: `${todayKey}T11:25:00.000Z`,
      },
      [momUid]: {
        uid: momUid,
        displayName: momName,
        avatarEmoji: '🌷',
        memberColor: '#B85D78',
        role: 'member',
        status: 'approved',
        joinedAt: dateOffsetKey(todayDate, -13),
        isDemoMember: true,
        todayMoodScore: 4,
        todayMoodLabel: isEn ? 'Peaceful' : 'สงบสบาย',
        todayDate: todayKey,
        activeCatsCount: 3,
        favoriteCatCoat: 'white_cream',
        privacy: defaultPrivacy,
        lastActiveAt: `${todayKey}T10:12:00.000Z`,
      },
      [sisUid]: {
        uid: sisUid,
        displayName: sisName,
        avatarEmoji: '🐰',
        memberColor: '#6E7CC2',
        role: 'member',
        status: 'approved',
        joinedAt: dateOffsetKey(todayDate, -12),
        isDemoMember: true,
        todayMoodScore: 5,
        todayMoodLabel: isEn ? 'Cheerful' : 'ร่าเริง',
        todayDate: todayKey,
        activeCatsCount: 4,
        favoriteCatCoat: 'scottish_fold',
        privacy: defaultPrivacy,
        lastActiveAt: `${yesterdayKey}T20:15:00.000Z`,
      },
    },
    sharedGoals: [tidyGoal, groceryGoal],
    cheers,
    unlockedFamilySecretCats: [],
    totalCoopCheckIns: 24,
    totalCheersSent: 14,
    completedGoalsCount: 1,
    sharedCalendarItems: [
      {
        id: 'demo-fcal-pro-1',
        title: isEn ? 'Family grocery run & dinner' : 'ช้อปปิ้งเข้าบ้าน & ทานข้าวพร้อมหน้า',
        date: dateOffsetKey(todayDate, 1),
        time: '10:30',
        addedByName: momName,
        createdAt: yesterdayKey,
      },
      {
        id: 'demo-fcal-pro-2',
        title: isEn ? 'Movie night at home' : 'คืนดูหนังครอบครัวในห้องนั่งเล่น',
        date: dateOffsetKey(todayDate, 3),
        time: '20:00',
        addedByName: sisName,
        createdAt: todayKey,
      },
    ],
    sharedHouseList: [
      {
        id: 'demo-fhouse-1',
        title: isEn ? 'Fresh oranges & cherry tomatoes' : 'ส้มสายน้ำผึ้ง & มะเขือเทศราชินี',
        kind: 'shopping',
        checked: true,
        addedByName: momName,
        checkedByName: momName,
        checkedAt: `${todayKey}T10:00:00.000Z`,
        createdAt: yesterdayKey,
      },
      {
        id: 'demo-fhouse-2',
        title: isEn ? 'Oat milk & green tea' : 'นมโอ๊ต & ชาเขียวไม่หวาน',
        kind: 'shopping',
        checked: false,
        addedByName: partnerName,
        createdAt: todayKey,
      },
    ],
    coopStats: {
      streakDays: 12,
      lastActiveDate: todayKey,
      choreCheckIns: 14,
      activeCheckIns: 10,
    },
    isLocalDemo: true,
    createdAt: dateOffsetKey(todayDate, -14),
    updatedAt: nowIso,
  };
}

function buildDemoFree7dState(
  baseState: AppState,
  language: AppLanguage,
  familyUid: string
): AppState {
  const isEn = language === 'en';
  const todayDate = getLogicalTodayDate(baseState.customDayStart);
  const todayKey = formatLocalDateKey(todayDate);
  const created7Key = dateOffsetKey(todayDate, -6);
  const targetFutureKey = dateOffsetKey(todayDate, 21);
  const nowIso = new Date().toISOString();
  const demoSourceLabel = isEn ? 'Demo Data' : 'ข้อมูลจำลอง';
  const userName = baseState.userName || (isEn ? 'Mina' : 'มีนา');

  // 4 realistic starter goals (2 completed today, 2 still open for check-in)
  const goals: Goal[] = [
    {
      id: 'demo-goal-water',
      title: isEn ? 'Drink 8 glasses of water daily' : 'ดื่มน้ำสะอาดวันละ 8 แก้ว',
      vision: isEn ? 'Stay refreshed and hydrated every day' : 'เติมความสดชื่นให้ร่างกายทุกวัน',
      dimension: 'physical',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Sip water regularly morning to evening' : 'จิบน้ำเรื่อยๆ ตั้งแต่เช้าถึงเย็น',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 14,
      currentProgress: 6,
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'cow_cat',
      rewardUnitLabel: isEn ? '1 day hydrated for 100 cat food' : 'ดื่มน้ำครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '10:00',
      reminderPeriods: ['morning', 'midday'],
      miniHabitLabel: isEn ? 'Drink 1 glass of water' : 'ดื่มน้ำสะอาด 1 แก้ว',
      miniHabitTarget: 1,
      createdAt: created7Key,
    },
    {
      id: 'demo-goal-read',
      title: isEn ? 'Read 15 mins before bed' : 'อ่านหนังสือ 15 นาทีก่อนนอน',
      vision: isEn ? 'Unwind gently away from screens' : 'พักสายตาจากหน้าจอและหลับสบายขึ้น',
      dimension: 'growth',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Read a few pages of a cozy book' : 'อ่านหนังสือเล่มโปรดวันละไม่กี่หน้า',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 14,
      currentProgress: 5,
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'scottish_fold',
      rewardUnitLabel: isEn ? '15 mins reading for 100 cat food' : 'อ่านครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '21:00',
      reminderPeriods: ['night'],
      miniHabitLabel: isEn ? 'Read 3 pages' : 'อ่าน 3 หน้า',
      miniHabitTarget: 1,
      createdAt: created7Key,
    },
    {
      id: 'demo-goal-savings',
      title: isEn ? 'Save small daily pocket money' : 'หยอดกระปุกออมเงินวันละนิด',
      vision: isEn ? 'Build a calm little safety cushion' : 'สร้างเงินออมเล็กๆ ให้อุ่นใจทุกวัน',
      dimension: 'finance',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Set aside daily savings' : 'แบ่งเงินออมเก็บเข้ากระปุกทุกเย็น',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 14,
      currentProgress: 4,
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'tuxedo',
      rewardUnitLabel: isEn ? 'Daily saving for 100 cat food' : 'ออม 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '20:00',
      reminderPeriods: ['evening'],
      createdAt: dateOffsetKey(todayDate, -5),
    },
    {
      id: 'demo-goal-meditate',
      title: isEn ? '5-min gentle breathing & gratitude' : 'หายใจผ่อนคลาย & จดเรื่องดีๆ 5 นาที',
      vision: isEn ? 'End each day with a softer mind' : 'วางเรื่องเหนื่อยๆ ลงก่อนเข้านอน',
      dimension: 'mental',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Take 5 slow breaths & write 1 gratitude line' : 'หายใจช้าๆ และเขียนเรื่องขอบคุณสั้นๆ',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 14,
      currentProgress: 4,
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'grey_blue',
      rewardUnitLabel: isEn ? '1 calm evening for 100 cat food' : 'ผ่อนคลาย 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '21:30',
      reminderPeriods: ['night'],
      createdAt: dateOffsetKey(todayDate, -4),
    },
  ];

  // Exactly 3 unlocked cats neatly spaced in the Living Room
  const cats: CompanionCat[] = [
    {
      id: 'demo-cat-cow_cat',
      name: isEn ? CAT_COATS.cow_cat.defaultNameEn : CAT_COATS.cow_cat.defaultNameTh,
      coat: 'cow_cat',
      dimension: 'physical',
      goalId: 'demo-goal-water',
      goalTitle: goals[0].title,
      unlocked: true,
      unlockedAt: created7Key,
      xp: 120,
      fullness: 85,
      happiness: 90,
      bodyScore: 55,
      overfedScore: 0,
      mealsEaten: 6,
      foodUnits: 90,
      lastFedAt: todayKey,
      lastProgressAt: todayKey,
      lastFullnessDecayDate: todayKey,
      preferredScene: 'room',
      roomPos: { xPercent: 24, bottomPx: 22, bottomPercent: 8 },
      createdAt: created7Key,
    },
    {
      id: 'demo-cat-scottish_fold',
      name: isEn ? CAT_COATS.scottish_fold.defaultNameEn : CAT_COATS.scottish_fold.defaultNameTh,
      coat: 'scottish_fold',
      dimension: 'growth',
      goalId: 'demo-goal-read',
      goalTitle: goals[1].title,
      unlocked: true,
      unlockedAt: dateOffsetKey(todayDate, -5),
      xp: 95,
      fullness: 78,
      happiness: 88,
      bodyScore: 52,
      overfedScore: 0,
      mealsEaten: 5,
      foodUnits: 80,
      lastFedAt: todayKey,
      lastProgressAt: todayKey,
      lastFullnessDecayDate: todayKey,
      preferredScene: 'room',
      roomPos: { xPercent: 52, bottomPx: 34, bottomPercent: 12 },
      createdAt: dateOffsetKey(todayDate, -5),
    },
    {
      id: 'demo-cat-tuxedo',
      name: isEn ? CAT_COATS.tuxedo.defaultNameEn : CAT_COATS.tuxedo.defaultNameTh,
      coat: 'tuxedo',
      dimension: 'finance',
      goalId: 'demo-goal-savings',
      goalTitle: goals[2].title,
      unlocked: true,
      unlockedAt: dateOffsetKey(todayDate, -4),
      xp: 65,
      fullness: 62,
      happiness: 84,
      bodyScore: 50,
      overfedScore: 0,
      mealsEaten: 4,
      foodUnits: 60,
      lastFedAt: dateOffsetKey(todayDate, -1),
      lastProgressAt: dateOffsetKey(todayDate, -1),
      lastFullnessDecayDate: todayKey,
      preferredScene: 'room',
      roomPos: { xPercent: 76, bottomPx: 20, bottomPercent: 7 },
      createdAt: dateOffsetKey(todayDate, -4),
    },
  ];

  // 7-day journal, daily logs, health & finance records
  const tagHealth = isEn ? 'Health' : 'สุขภาพ';
  const tagFinance = isEn ? 'Finance' : 'การเงิน';
  const tagDiary = isEn ? 'Daily Note' : 'บันทึกใจ';
  const tagMovie = isEn ? 'Movies' : 'หนังโปรด';

  const dailyLogs: Record<string, DailyTrackerLog> = {};
  const healthRecordsByDate: Record<string, HealthDailyRecord> = {};
  const bujoEntries: BuJoEntry[] = [];
  const transactions: FinanceTransaction[] = [];

  const steps7 = [6420, 7180, 5890, 8120, 6750, 7540, 6110];
  const sleep7 = [445, 422, 460, 412, 468, 435, 450];
  const thNotes7 = [
    'วันนี้ดื่มน้ำครบเป้า อ่านหนังสือได้ 1 บท และรู้สึกใจสงบขึ้นเยอะเลย',
    'เดินเล่นรับลมเย็นช่วงเย็นกับน้องแมวในบ้าน รู้สึกหายเหนื่อยจากงาน',
    'ชงชาร้อนดื่มตอนบ่ายแล้วหยอดกระปุกออมเงินได้ตามแผน ภูมิใจเล็กๆ',
    'วันนี้งานเยอะหน่อยแต่ได้พักเบรกยืดเส้นยืดสายและจดบันทึกสั้นๆ ก่อนนอน',
    'ดูหนังอบอุ่นใจจบอีกเรื่องแล้วจดรีวิวเก็บไว้ในคลังของสะสม',
    'วันสบายๆ ทำอาหารทานเองที่บ้าน ประหยัดค่ากาแฟไปได้เยอะเลย',
    'เริ่มต้นสัปดาห์แรกของการดูแลตัวเองแบบไม่กดดัน รู้สึกสนุกมาก',
  ];
  const enNotes7 = [
    'Hit my water goal, read a cozy chapter, and felt genuinely peaceful tonight.',
    'Took a light evening walk to clear my head and spent quiet time with the cats.',
    'Made warm tea in the afternoon and dropped spare change into my savings jar.',
    'Busy workday, but a short stretch break and 3 lines of journaling helped a lot.',
    'Finished a heartwarming movie and saved a short review in my Movies collection.',
    'Cooked a simple lunch at home and kept spending calm and mindful today.',
    'First gentle week of building small habits without pressure — feeling proud!',
  ];
  const thExpenses7 = [
    { note: 'ข้าวกลางวัน & น้ำเปล่า', amount: 85, cat: 'อาหารและเครื่องดื่ม' },
    { note: 'ลาเต้เย็นหวานน้อย', amount: 65, cat: 'คาเฟ่และเครื่องดื่ม' },
    { note: 'ค่าเดินทาง BTS', amount: 52, cat: 'เดินทาง' },
    { note: 'สลัดอกไก่และผลไม้สด', amount: 115, cat: 'อาหารและเครื่องดื่ม' },
    { note: 'ซื้อของใช้เข้าบ้านเล็กน้อย', amount: 180, cat: 'ของใช้ในบ้าน' },
    { note: 'ก๋วยเตี๋ยวน้ำใส & ชาเขียวไม่หวาน', amount: 75, cat: 'อาหารและเครื่องดื่ม' },
    { note: 'ขนมปังโฮลวีตและโยเกิร์ต', amount: 120, cat: 'อาหารและเครื่องดื่ม' },
  ];
  const enExpenses7 = [
    { note: 'Lunch bowl & sparkling water', amount: 10, cat: 'Food & Drinks' },
    { note: 'Lightly sweetened iced latte', amount: 5, cat: 'Coffee & Snacks' },
    { note: 'Train commute fare', amount: 4, cat: 'Transport' },
    { note: 'Grilled chicken salad & fruit', amount: 12, cat: 'Food & Drinks' },
    { note: 'Small home essentials', amount: 16, cat: 'Home & Groceries' },
    { note: 'Noodle soup & unsweetened tea', amount: 9, cat: 'Food & Drinks' },
    { note: 'Whole-wheat bread & yogurt', amount: 11, cat: 'Food & Drinks' },
  ];

  for (let daysAgo = 6; daysAgo >= 0; daysAgo -= 1) {
    const dk = dateOffsetKey(todayDate, -daysAgo);
    const steps = steps7[daysAgo];
    const sleepMinutes = sleep7[daysAgo];
    const sleepHours = sleepMinutes / 60;
    const sleepQuality = sleepMinutes >= 450 ? 'ดีมาก' : 'ดี';
    const moodScore = DEMO_MOOD_SCORES[daysAgo % DEMO_MOOD_SCORES.length];
    const exp = isEn ? enExpenses7[daysAgo] : thExpenses7[daysAgo];

    // Today: 2 goals completed (water, read), 2 still open (savings, meditate)
    const goalProgress: Record<string, number> =
      daysAgo === 0
        ? { 'demo-goal-water': 1, 'demo-goal-read': 1 }
        : {
            'demo-goal-water': 1,
            ...(daysAgo <= 4 ? { 'demo-goal-read': 1 } : {}),
            ...(daysAgo <= 4 && daysAgo >= 1 ? { 'demo-goal-savings': 1 } : {}),
            ...(daysAgo % 2 === 1 ? { 'demo-goal-meditate': 1 } : {}),
          };

    dailyLogs[dk] = {
      date: dk,
      goalProgress,
      moodScore,
      moodTags: [tagDiary],
      subEmotions: DEMO_SUB_EMOTIONS[moodScore][daysAgo % DEMO_SUB_EMOTIONS[moodScore].length],
      activities: DEMO_ACTIVITIES[daysAgo % DEMO_ACTIVITIES.length],
      moodReason: isEn ? enNotes7[daysAgo] : thNotes7[daysAgo],
      focusDimensions: ['physical', 'growth', 'finance', 'mental'],
      sleepMinutes,
      sleepHours,
      sleepQuality,
      sleepSource: demoSourceLabel,
      healthDataSource: 'demo',
      sleepDataSource: 'demo',
      stepsDataSource: 'demo',
      wakeFeeling: sleepMinutes >= 435 ? 'refreshed' : 'neutral',
      waterGlasses: daysAgo === 0 ? 6 : 8,
      googleFitSteps: steps,
      workoutMinutes: 20 + (daysAgo % 3) * 5,
      workoutSessions: 1,
      workoutTypes: [isEn ? 'Evening Walk' : 'เดินเบาๆ'],
    };

    healthRecordsByDate[dk] = {
      date: dk,
      steps,
      sleepMinutes,
      sleepHours,
      sleepQuality,
      workoutMinutes: 20 + (daysAgo % 3) * 5,
      workoutSessions: 1,
      workoutTypes: [isEn ? 'Evening Walk' : 'เดินเบาๆ'],
      calories: 1740 + daysAgo * 35,
      source: demoSourceLabel,
      sourceOrigin: 'demo',
      sleepSourceOrigin: 'demo',
      stepsSourceOrigin: 'demo',
      workoutSourceOrigin: 'demo',
      updatedAt: nowIso,
    };

    bujoEntries.push({
      id: `demo-free-note-${dk}`,
      date: dk,
      type: 'note',
      status: 'done',
      content: isEn ? enNotes7[daysAgo] : thNotes7[daysAgo],
      topic: tagDiary,
      tags: [tagDiary, tagHealth],
      dimension: 'mental',
      time: '20:30',
      folder: isEn ? 'Daily Journal' : 'บันทึกประจำวัน',
      createdAt: `${dk}T20:30:00.000Z`,
    });

    transactions.push({
      id: `demo-free-tx-${dk}`,
      date: dk,
      type: 'expense',
      amount: exp.amount,
      category: exp.cat,
      note: exp.note,
    });

    if (daysAgo === 1 || daysAgo === 4) {
      transactions.push({
        id: `demo-free-save-${dk}`,
        date: dk,
        type: 'saving',
        amount: isEn ? 25 : 300,
        category: isEn ? 'Savings' : 'ออมเงิน',
        note: isEn ? 'Daily pocket savings' : 'หยอดกระปุกเงินออม',
        linkedGoalId: 'demo-goal-savings',
      });
    }
    if (daysAgo === 6) {
      transactions.push({
        id: `demo-free-inc-${dk}`,
        date: dk,
        type: 'income',
        amount: isEn ? 650 : 8500,
        category: isEn ? 'Weekly Allowance / Freelance' : 'รายรับ / ฟรีแลนซ์',
        note: isEn ? 'Weekly budget deposit' : 'รายรับประจำสัปดาห์',
      });
    }
  }

  const collections = buildDemoCollections('free_7d', isEn, todayDate);
  const localFamilyRoom = buildDemoFamilyRoom('free_7d', isEn, todayDate, familyUid, userName);

  const todoList: TodoItem[] = [
    {
      id: 'demo-free-todo-1',
      title: isEn ? 'Drop spare change into savings jar' : 'หยอดกระปุกออมเงินก่อนนอน',
      done: false,
      priority: 'medium',
      dueDate: todayKey,
      createdAt: todayKey,
    },
    {
      id: 'demo-free-todo-2',
      title: isEn ? 'Pet and feed the 3 cats in Living Room' : 'แวะลูบหัวและให้อาหารน้องแมวทั้ง 3 ตัว',
      done: true,
      priority: 'low',
      dueDate: todayKey,
      createdAt: todayKey,
    },
  ];

  const shoppingList: ShoppingItem[] = [
    {
      id: 'demo-free-shop-1',
      name: isEn ? 'Unsweetened chamomile tea' : 'ชาคาโมมายล์ไม่หวาน',
      quantity: '1',
      category: 'food',
      checked: false,
      createdAt: todayKey,
    },
  ];

  return {
    ...baseState,
    language,
    hasCompletedFirstGoal: true,
    hasSeenTutorial: true,
    hasCompletedWelcomeOnboarding: true,
    userName,
    goals,
    cats,
    foodUnits: cats.reduce((sum, c) => sum + (c.foodUnits || 0), 0),
    sharedTreats: 35,
    totalCatPets: 18,
    points: 90, // 90 coins so Shop shows blurred Pro items preview cleanly
    bujoEntries: [...bujoEntries, ...collections.collectionEntries],
    todoList,
    shoppingList,
    customFolders: collections.customFolders,
    folderDatabases: collections.folderDatabases,
    customTags: [tagHealth, tagFinance, tagDiary, tagMovie],
    ownedCatRoomItems: [],
    placedCatRoomItems: [],
    placedParkItems: [],
    dailyLogs,
    transactions,
    localFamilyRoom,
    healthData: {
      enabled: true,
      autoSyncGoals: false,
      primarySource: demoSourceLabel,
      lastSyncedAt: nowIso,
      recordsByDate: healthRecordsByDate,
    },
    trackSleepEnabled: true,
    trackStepsEnabled: true,
  };
}

function buildDemoPro14dState(
  baseState: AppState,
  language: AppLanguage,
  familyUid: string
): AppState {
  const isEn = language === 'en';
  const todayDate = getLogicalTodayDate(baseState.customDayStart);
  const todayKey = formatLocalDateKey(todayDate);
  const created14Key = dateOffsetKey(todayDate, -13);
  const targetFutureKey = dateOffsetKey(todayDate, 30);
  const nowIso = new Date().toISOString();
  const demoSourceLabel = isEn ? 'Demo Data' : 'ข้อมูลจำลอง';
  const userName = baseState.userName || (isEn ? 'Mina' : 'มีนา');

  // 5 realistic personal goals across 5 life dimensions (+ 2 family goals in localFamilyRoom)
  const goals: Goal[] = [
    {
      id: 'demo-goal-work',
      title: isEn ? 'Morning deep work focus (45 mins)' : 'โฟกัสงานสำคัญช่วงเช้า 45 นาที',
      vision: isEn ? 'Finish key priorities calmly before lunch' : 'เคลียร์งานหลักให้จบไวแบบไม่เครียด',
      dimension: 'work',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? '1 phone-free focus session each morning' : 'โฟกัสงานหลักแบบไม่จับมือถือ 1 รอบ',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 21,
      currentProgress: 11,
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'tuxedo',
      rewardUnitLabel: isEn ? '1 focus day for 100 cat food' : 'โฟกัสครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '09:00',
      reminderPeriods: ['morning'],
      createdAt: created14Key,
    },
    {
      id: 'demo-goal-savings',
      title: isEn ? 'Daily calm savings jar' : 'ออมเงินสำรองทุกวันอย่างสบายใจ',
      vision: isEn ? 'Grow a peaceful emergency & travel fund' : 'สะสมเงินออมสำรองและทริปพักผ่อน',
      dimension: 'finance',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Log spending & save daily' : 'จดรายจ่ายและแบ่งเก็บออมทุกเย็น',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 21,
      currentProgress: 10,
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'siamese',
      rewardUnitLabel: isEn ? 'Daily saving for 100 cat food' : 'ออมครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '20:00',
      reminderPeriods: ['evening'],
      createdAt: created14Key,
    },
    {
      id: 'demo-goal-steps',
      title: isEn ? 'Walk 7,000 steps daily' : 'เดินขยับร่างกายวันละ 7,000 ก้าว',
      vision: isEn ? 'Keep energy bright and body light' : 'ขยับตัวให้สดชื่นและหลับสนิททุกคืน',
      dimension: 'physical',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Brisk walk morning or evening' : 'เดินเล่นรับลมเช้าหรือเย็นให้ครบเป้า',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 21,
      currentProgress: 12,
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'calico',
      rewardUnitLabel: isEn ? '7,000 steps/day for 100 cat food' : 'เดินครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '17:30',
      reminderPeriods: ['evening'],
      miniHabitLabel: isEn ? 'Walk 1,500 light steps' : 'เดินเบาๆ 1,500 ก้าว',
      miniHabitTarget: 1,
      healthConnectAutoSync: false,
      createdAt: created14Key,
    },
    {
      id: 'demo-goal-read',
      title: isEn ? 'Read 15 mins before bed' : 'อ่านหนังสือพัฒนาตัวเอง 15 นาที',
      vision: isEn ? 'Nourish curiosity with gentle nightly reading' : 'เติมความรู้และพักใจจากหน้าจอก่อนนอน',
      dimension: 'growth',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Read 15 mins with warm tea' : 'อ่านหนังสือ 15 นาทีคู่ชาร้อนก่อนนอน',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 21,
      currentProgress: 9,
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'scottish_fold',
      rewardUnitLabel: isEn ? '15 mins reading for 100 cat food' : 'อ่านครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '21:00',
      reminderPeriods: ['night'],
      miniHabitLabel: isEn ? 'Read 5 mins' : 'อ่าน 5 นาที',
      miniHabitTarget: 1,
      createdAt: dateOffsetKey(todayDate, -11),
    },
    {
      id: 'demo-goal-meditate',
      title: isEn ? 'Evening gratitude & calm breathing' : 'จดความรู้สึกและผ่อนคลายก่อนนอน',
      vision: isEn ? 'Sleep soundly with a gentle heart' : 'วางเรื่องหนักใจและขอบคุณตัวเองทุกคืน',
      dimension: 'mental',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? '5-min breathing & 3 gratitude lines' : 'หายใจลึกๆ และจด 3 เรื่องดีๆ วันนี้',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 21,
      currentProgress: 10,
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'white_cream',
      rewardUnitLabel: isEn ? '1 calm night for 100 cat food' : 'พักใจครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '21:45',
      reminderPeriods: ['night'],
      createdAt: dateOffsetKey(todayDate, -12),
    },
  ];

  // Exactly 5 unlocked cats nicely spaced in the Living Room (4 regular + 1 Cattery Pro Crystal Cat = 5 total!)
  const crystalMeta = SECRET_CAT_MAP.secret_crystal;
  const cats: CompanionCat[] = [
    {
      id: 'demo-cat-tuxedo',
      name: isEn ? CAT_COATS.tuxedo.defaultNameEn : CAT_COATS.tuxedo.defaultNameTh,
      coat: 'tuxedo',
      dimension: 'work',
      goalId: 'demo-goal-work',
      goalTitle: goals[0].title,
      unlocked: true,
      unlockedAt: created14Key,
      xp: 220,
      fullness: 88,
      happiness: 92,
      bodyScore: 56,
      overfedScore: 0,
      mealsEaten: 11,
      foodUnits: 120,
      lastFedAt: todayKey,
      lastProgressAt: todayKey,
      lastFullnessDecayDate: todayKey,
      preferredScene: 'room',
      roomPos: { xPercent: 17, bottomPx: 20, bottomPercent: 7 },
      createdAt: created14Key,
    },
    {
      id: 'demo-cat-siamese',
      name: isEn ? CAT_COATS.siamese.defaultNameEn : CAT_COATS.siamese.defaultNameTh,
      coat: 'siamese',
      dimension: 'finance',
      goalId: 'demo-goal-savings',
      goalTitle: goals[1].title,
      unlocked: true,
      unlockedAt: created14Key,
      xp: 195,
      fullness: 82,
      happiness: 90,
      bodyScore: 54,
      overfedScore: 0,
      mealsEaten: 10,
      foodUnits: 110,
      lastFedAt: todayKey,
      lastProgressAt: todayKey,
      lastFullnessDecayDate: todayKey,
      preferredScene: 'room',
      roomPos: { xPercent: 34, bottomPx: 38, bottomPercent: 13 },
      createdAt: created14Key,
    },
    {
      id: 'demo-cat-calico',
      name: isEn ? CAT_COATS.calico.defaultNameEn : CAT_COATS.calico.defaultNameTh,
      coat: 'calico',
      dimension: 'physical',
      goalId: 'demo-goal-steps',
      goalTitle: goals[2].title,
      unlocked: true,
      unlockedAt: dateOffsetKey(todayDate, -12),
      xp: 245,
      fullness: 92,
      happiness: 94,
      bodyScore: 58,
      overfedScore: 0,
      mealsEaten: 12,
      foodUnits: 130,
      lastFedAt: todayKey,
      lastProgressAt: todayKey,
      lastFullnessDecayDate: todayKey,
      preferredScene: 'room',
      roomPos: { xPercent: 52, bottomPx: 18, bottomPercent: 6 },
      createdAt: dateOffsetKey(todayDate, -12),
    },
    {
      id: 'demo-cat-scottish_fold',
      name: isEn ? CAT_COATS.scottish_fold.defaultNameEn : CAT_COATS.scottish_fold.defaultNameTh,
      coat: 'scottish_fold',
      dimension: 'growth',
      goalId: 'demo-goal-read',
      goalTitle: goals[3].title,
      unlocked: true,
      unlockedAt: dateOffsetKey(todayDate, -11),
      xp: 165,
      fullness: 72,
      happiness: 87,
      bodyScore: 52,
      overfedScore: 0,
      mealsEaten: 9,
      foodUnits: 95,
      lastFedAt: dateOffsetKey(todayDate, -1),
      lastProgressAt: dateOffsetKey(todayDate, -1),
      lastFullnessDecayDate: todayKey,
      preferredScene: 'room',
      roomPos: { xPercent: 70, bottomPx: 36, bottomPercent: 12 },
      createdAt: dateOffsetKey(todayDate, -11),
    },
    {
      id: 'secret_crystal',
      name: isEn
        ? crystalMeta?.nameEn || 'Crystal'
        : crystalMeta?.nameTh || 'น้องคริสตัล',
      coat: crystalMeta?.baseCoat || 'white_cream',
      dimension: 'mental',
      goalId: 'demo-goal-meditate',
      goalTitle: goals[4].title,
      unlocked: true,
      unlockedAt: dateOffsetKey(todayDate, -12),
      xp: 320,
      fullness: 95,
      happiness: 98,
      bodyScore: 54,
      overfedScore: 0,
      mealsEaten: 14,
      foodUnits: 140,
      lastFedAt: todayKey,
      lastProgressAt: todayKey,
      lastFullnessDecayDate: todayKey,
      isSecret: true,
      secretId: 'secret_crystal',
      bondingXp: 260,
      bondingLevel: 5,
      preferredScene: 'room',
      roomPos: { xPercent: 85, bottomPx: 22, bottomPercent: 8 },
      createdAt: dateOffsetKey(todayDate, -12),
    },
  ];

  // Tasteful light room decoration (6 cozy items, not cluttered)
  const allShopIds = CAT_ROOM_SHOP_ITEMS.map((item) => item.id);
  const proLightDecor = [
    'ceramic_bowl',
    'soft_rug',
    'sunbeam_window_hammock',
    'plush_donut_bed',
    'cozy_floor_lamp',
    'catnip_pot',
  ].filter((id) => allShopIds.includes(id));
  const proParkDecor = ['catnip_pot', 'soft_rug', 'plush_donut_bed', 'ceramic_bowl'].filter((id) =>
    allShopIds.includes(id)
  );

  // 14-day rich journal, balance wheel, mood, health & finance dataset
  const tagHealth = isEn ? 'Health' : 'สุขภาพ';
  const tagFinance = isEn ? 'Finance' : 'การเงิน';
  const tagWork = isEn ? 'Work' : 'งานและโปรเจกต์';
  const tagFamily = isEn ? 'Family' : 'ครอบครัว';
  const tagDiary = isEn ? 'Gratitude' : 'ขอบคุณตัวเอง';

  const dailyLogs: Record<string, DailyTrackerLog> = {};
  const healthRecordsByDate: Record<string, HealthDailyRecord> = {};
  const bujoEntries: BuJoEntry[] = [];
  const transactions: FinanceTransaction[] = [];

  const steps14 = [7840, 6920, 8650, 7210, 9340, 6580, 8120, 7490, 9820, 6840, 8390, 7610, 8950, 7280];
  const sleep14 = [462, 434, 456, 418, 478, 428, 468, 441, 452, 414, 474, 438, 465, 448];
  const thMeals14 = [
    { text: 'สลัดอกไก่ย่าง + กาแฟดำไม่หวาน', amount: 115, cat: 'อาหารและเครื่องดื่ม' },
    { text: 'ข้าวกล้องปลาแซลมอนย่าง + น้ำเปล่า', amount: 145, cat: 'อาหารและเครื่องดื่ม' },
    { text: 'ก๋วยเตี๋ยวน้ำใส + ชาเขียวไม่หวาน', amount: 85, cat: 'อาหารและเครื่องดื่ม' },
    { text: 'แกงจืดเต้าหู้หมูสับ + ผลไม้สด', amount: 95, cat: 'อาหารและเครื่องดื่ม' },
    { text: 'โยเกิร์ตกราโนล่า + อเมริกาโน่เย็น', amount: 105, cat: 'คาเฟ่และเครื่องดื่ม' },
  ];
  const enMeals14 = [
    { text: 'Grilled chicken salad & black coffee', amount: 11, cat: 'Food & Drinks' },
    { text: 'Salmon brown rice bowl & green tea', amount: 14, cat: 'Food & Drinks' },
    { text: 'Clear noodle soup & sparkling water', amount: 9, cat: 'Food & Drinks' },
    { text: 'Tofu soup & fresh seasonal fruit', amount: 10, cat: 'Food & Drinks' },
    { text: 'Greek yogurt granola & iced americano', amount: 8, cat: 'Coffee & Snacks' },
  ];
  const thJournal14 = [
    'โฟกัสงานช่วงเช้าได้ลื่นไหลมาก เย็นนี้ได้ช่วยกันเก็บห้องนั่งเล่นกับที่บ้านด้วย',
    'เดินครบ 7,000 ก้าวพร้อมฟังพอดแคสต์ รู้สึกสมองโล่งและนอนหลับสบายขึ้น',
    'วันนี้ได้ชวนแฟนกับแม่วางแผนเมนูวันหยุด รู้สึกอบอุ่นใจจัง',
    'ลดเวลาไถมือถือตอนค่ำแล้วหันมาอ่านหนังสือแทน หลับไวกว่าเดิมเยอะเลย',
    'ทบทวนรายรับรายจ่ายครึ่งเดือน ยังอยู่ในงบและมีเงินออมเพิ่มด้วย',
  ];
  const enJournal14 = [
    'Deep work flowed smoothly this morning, followed by a cozy 15-min tidy at home.',
    'Walked over 7,000 steps while listening to a podcast — head feels clear and light.',
    'Planned our weekend family dinner with Mom and Partner — feeling so grateful.',
    'Put my phone away early to read a chapter before sleep and fell asleep effortlessly.',
    'Reviewed our mid-month budget — right on track with extra savings added!',
  ];

  for (let daysAgo = 13; daysAgo >= 0; daysAgo -= 1) {
    const dk = dateOffsetKey(todayDate, -daysAgo);
    const steps = steps14[daysAgo];
    const sleepMinutes = sleep14[daysAgo];
    const sleepHours = sleepMinutes / 60;
    const sleepQuality = sleepMinutes >= 450 ? 'ดีมาก' : 'ดี';
    const bp = BP_READINGS[daysAgo % BP_READINGS.length];
    const bpText = `${bp.sys}/${bp.dia}`;
    const moodScore = DEMO_MOOD_SCORES[daysAgo % DEMO_MOOD_SCORES.length];
    const meal = isEn ? enMeals14[daysAgo % enMeals14.length] : thMeals14[daysAgo % thMeals14.length];
    const noteText = isEn
      ? enJournal14[daysAgo % enJournal14.length]
      : thJournal14[daysAgo % thJournal14.length];

    // Today: 3 personal goals done (work, savings, steps), 2 open (read, meditate)
    const goalProgress: Record<string, number> =
      daysAgo === 0
        ? { 'demo-goal-work': 1, 'demo-goal-savings': 1, 'demo-goal-steps': 1 }
        : {
            ...(daysAgo % 5 !== 4 ? { 'demo-goal-work': 1 } : {}),
            ...(daysAgo % 4 !== 3 ? { 'demo-goal-savings': 1 } : {}),
            ...(daysAgo % 6 !== 5 ? { 'demo-goal-steps': 1 } : {}),
            ...(daysAgo <= 10 && daysAgo % 3 !== 2 ? { 'demo-goal-read': 1 } : {}),
            ...(daysAgo <= 11 && daysAgo % 4 !== 2 ? { 'demo-goal-meditate': 1 } : {}),
          };

    dailyLogs[dk] = {
      date: dk,
      goalProgress,
      moodScore,
      moodTags: [tagDiary, tagFamily],
      subEmotions: DEMO_SUB_EMOTIONS[moodScore][daysAgo % DEMO_SUB_EMOTIONS[moodScore].length],
      activities: DEMO_ACTIVITIES[daysAgo % DEMO_ACTIVITIES.length],
      moodReason: noteText,
      focusDimensions: ['work', 'finance', 'physical', 'mental', 'growth', 'relationships'],
      sleepMinutes,
      sleepHours,
      sleepQuality,
      sleepSource: demoSourceLabel,
      healthDataSource: 'demo',
      sleepDataSource: 'demo',
      stepsDataSource: 'demo',
      workoutDataSource: 'demo',
      wakeFeeling: sleepMinutes >= 435 ? 'refreshed' : 'neutral',
      waterGlasses: daysAgo === 0 ? 6 : 7 + (daysAgo % 2),
      noSpendingDay: daysAgo > 0 && daysAgo % 4 === 1,
      googleFitSteps: steps,
      googleFitCalories: 1840 + (daysAgo % 5) * 55,
      googleFitHeartRateBpm: bp.pulse,
      googleFitBloodPressure: bpText,
      workoutMinutes: 26 + (daysAgo % 4) * 6,
      workoutSessions: 1,
      workoutTypes: [isEn ? 'Brisk Walking' : 'เดินเร็ว'],
    };

    healthRecordsByDate[dk] = {
      date: dk,
      steps,
      sleepMinutes,
      sleepHours,
      sleepQuality,
      workoutMinutes: 26 + (daysAgo % 4) * 6,
      workoutSessions: 1,
      workoutTypes: [isEn ? 'Brisk Walking' : 'เดินเร็ว'],
      calories: 1840 + (daysAgo % 5) * 55,
      heartRateBpm: bp.pulse,
      bloodPressure: bpText,
      source: demoSourceLabel,
      sourceOrigin: 'demo',
      sleepSourceOrigin: 'demo',
      stepsSourceOrigin: 'demo',
      workoutSourceOrigin: 'demo',
      updatedAt: nowIso,
    };

    bujoEntries.push({
      id: `demo-pro-note-${dk}`,
      date: dk,
      type: 'note',
      status: 'done',
      content: noteText,
      topic: tagDiary,
      tags: [tagDiary, tagFamily, tagWork],
      dimension: daysAgo % 2 === 0 ? 'mental' : 'relationships',
      time: '20:45',
      folder: isEn ? 'Daily Journal' : 'บันทึกประจำวัน',
      createdAt: `${dk}T20:45:00.000Z`,
    });

    bujoEntries.push({
      id: `demo-pro-meal-${dk}`,
      date: dk,
      type: 'meal',
      status: 'done',
      mealPeriod: 'lunch',
      content: isEn ? `${meal.text} ($${meal.amount})` : `มื้อกลางวัน ${meal.text} ${meal.amount} บาท`,
      topic: tagHealth,
      tags: [tagHealth, tagFinance],
      dimension: 'physical',
      time: '12:20',
      expenseAmount: meal.amount,
      expenseCategory: meal.cat,
      folder: isEn ? 'Daily Journal' : 'บันทึกประจำวัน',
      createdAt: `${dk}T12:20:00.000Z`,
    });

    if (!(daysAgo > 0 && daysAgo % 4 === 1)) {
      transactions.push({
        id: `demo-pro-tx-meal-${dk}`,
        date: dk,
        type: 'expense',
        amount: meal.amount,
        category: meal.cat,
        note: meal.text,
      });
    }

    if (daysAgo % 3 === 0) {
      transactions.push({
        id: `demo-pro-tx-save-${dk}`,
        date: dk,
        type: 'saving',
        amount: isEn ? 60 : 800,
        category: isEn ? 'Savings' : 'ออมเงิน',
        note: isEn ? 'Emergency & cozy trip fund' : 'ออมเข้ากระปุกสำรองและทริปพักผ่อน',
        linkedGoalId: 'demo-goal-savings',
      });
    }

    if (daysAgo === 12) {
      transactions.push({
        id: `demo-pro-tx-inc-${dk}`,
        date: dk,
        type: 'income',
        amount: isEn ? 2400 : 28500,
        category: isEn ? 'Salary & Bonus' : 'เงินเดือนและรายได้เสริม',
        note: isEn ? 'Monthly income deposit' : 'รายรับประจำรอบเดือน',
      });
    }
  }

  const collections = buildDemoCollections('pro_14d', isEn, todayDate);
  const localFamilyRoom = buildDemoFamilyRoom('pro_14d', isEn, todayDate, familyUid, userName);

  const todoList: TodoItem[] = [
    {
      id: 'demo-pro-todo-1',
      title: isEn ? 'Read 15 mins before sleep' : 'อ่านหนังสือ 15 นาทีก่อนนอน',
      done: false,
      priority: 'medium',
      dueDate: todayKey,
      createdAt: todayKey,
    },
    {
      id: 'demo-pro-todo-2',
      title: isEn ? 'Morning deep work focus block' : 'โฟกัสงานสำคัญช่วงเช้า 45 นาที',
      done: true,
      priority: 'high',
      dueDate: todayKey,
      createdAt: todayKey,
    },
    {
      id: 'demo-pro-todo-3',
      title: isEn ? 'Check in 15-min family house tidy' : 'เช็กอินช่วยกันทำงานบ้าน 15 นาทีกับครอบครัว',
      done: true,
      priority: 'medium',
      dueDate: todayKey,
      createdAt: todayKey,
    },
  ];

  const shoppingList: ShoppingItem[] = [
    {
      id: 'demo-pro-shop-1',
      name: isEn ? 'Fresh fruit & salad greens' : 'ผลไม้สดและผักสลัด',
      quantity: '2',
      category: 'food',
      checked: false,
      createdAt: todayKey,
    },
    {
      id: 'demo-pro-shop-2',
      name: isEn ? 'Oat milk & matcha powder' : 'นมโอ๊ตและผงมัทฉะ',
      quantity: '1',
      category: 'food',
      checked: true,
      createdAt: todayKey,
    },
  ];

  return {
    ...baseState,
    language,
    hasCompletedFirstGoal: true,
    hasSeenTutorial: true,
    hasCompletedWelcomeOnboarding: true,
    userName,
    goals,
    cats,
    foodUnits: cats.reduce((sum, c) => sum + (c.foodUnits || 0), 0),
    sharedTreats: 145,
    totalCatPets: 48,
    points: 460,
    bujoEntries: [...bujoEntries, ...collections.collectionEntries],
    todoList,
    shoppingList,
    customFolders: collections.customFolders,
    folderDatabases: collections.folderDatabases,
    customTags: [tagHealth, tagFinance, tagWork, tagFamily, tagDiary],
    ownedCatRoomItems: proLightDecor,
    placedCatRoomItems: proLightDecor,
    placedParkItems: proParkDecor,
    dailyLogs,
    transactions,
    localFamilyRoom,
    healthData: {
      enabled: true,
      autoSyncGoals: false,
      primarySource: demoSourceLabel,
      lastSyncedAt: nowIso,
      recordsByDate: healthRecordsByDate,
    },
    trackSleepEnabled: true,
    trackStepsEnabled: true,
  };
}

export function buildDemoAppState(
  baseState: AppState,
  language: AppLanguage,
  profile: DemoProfileId = 'full_30d',
  familyUid?: string
): AppState {
  const effectiveUid = familyUid || baseState.guestUserId || 'demo-local-user';
  if (profile === 'free_7d') {
    return buildDemoFree7dState(baseState, language, effectiveUid);
  }
  if (profile === 'pro_14d') {
    return buildDemoPro14dState(baseState, language, effectiveUid);
  }

  const isEn = language === 'en';
  const todayDate = getLogicalTodayDate(baseState.customDayStart);
  const todayKey = formatLocalDateKey(todayDate);
  const created30Key = dateOffsetKey(todayDate, -30);
  const targetFutureKey = dateOffsetKey(todayDate, 60);
  const nowIso = new Date().toISOString();

  // 1. Complete Demo Goals (1 Goal = 1 Cat Breed across all 18 breeds: 14 Active + 4 Hall-of-Fame)
  //    Active Regular (14) + Secret (9) = 23 Active Cats ("น้องแมวของฉัน (23)")
  //    - Cats 1–4  (โอเลี้ยง, โมจิ, ถุงทอง, กะทิ):     Kitten Lv.1 · 20% (6/30 วัน)  · fullness 55% · bodyScore 50
  //    - Cats 5–8  (ขนมผิง, ปุยฝ้าย, นมสด, เฉาก๊วย):  Junior Lv.2-3 · 60% (18/30 วัน) · fullness 65% · bodyScore 55
  //    - Cats 9–11 (ปังปิ้ง, บัวลอย, ทับทิม):          Hungry/Slim Lv.2 · 43-45% (13/30 วัน) · fullness 20% · bodyScore 20 -> หิว (3)
  //    - Cats 12–14 (เต้าหู้, หมอก, น้ำตาล):           Adult/Chubby Lv.4 · 93-95% (28/30 วัน) · fullness 100% · bodyScore 90 -> อ้วน (3)
  const coreGoals: Goal[] = [
    // === GROUP 1: Cats 1–4 (Kitten Lv.1 · 20% · 6/30 วัน · Fullness 55% · BodyScore 50) ===
    {
      id: 'demo-goal-work',
      title: isEn ? 'Morning deep work focus (30 days)' : 'โฟกัสงานสำคัญช่วงเช้า 30 วัน',
      vision: isEn ? 'Finish top priorities before noon' : 'เคลียร์งานสำคัญให้จบไวไม่ค้างคา',
      dimension: 'work',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Complete 1 deep work session daily' : 'โฟกัสงานหลักแบบไม่จับมือถือวันละ 1 รอบ',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 6, // 20% -> Kitten Lv.1 (โอเลี้ยง)
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'tuxedo',
      rewardUnitLabel: isEn ? '1 focus day for 100 cat food' : 'โฟกัสครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '09:00',
      reminderPeriods: ['morning'],
      createdAt: dateOffsetKey(todayDate, -7),
    },
    {
      id: 'demo-goal-ai-course',
      title: isEn ? 'Practice new work skills (30 days)' : 'อัปสกิลงาน & เครื่องมือใหม่ 30 วัน',
      vision: isEn ? 'Stay sharp and confident at work' : 'เรียนรู้เครื่องมือใหม่ให้ทำงานไวและสนุกขึ้น',
      dimension: 'work',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Watch 1 short lesson & take notes' : 'ดูบทเรียนสั้นๆ 1 บทและสรุปโน้ต',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 6, // 20% -> Kitten Lv.1 (โมจิ)
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'scottish_fold',
      rewardUnitLabel: isEn ? '1 lesson/day for 100 cat food' : 'เรียนครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '18:30',
      reminderPeriods: ['evening'],
      createdAt: dateOffsetKey(todayDate, -7),
    },
    {
      id: 'demo-goal-savings',
      title: isEn ? 'Daily emergency savings (30 days)' : 'ออมเงินสำรองทุกวัน 30 วัน',
      vision: isEn ? 'Build peace of mind with steady savings' : 'สร้างเกราะป้องกันทางการเงินอย่างอุ่นใจ',
      dimension: 'finance',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Set aside daily savings' : 'แบ่งเก็บออมเงินทุกวันอย่างสม่ำเสมอ',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 6, // 20% -> Kitten Lv.1 (ถุงทอง)
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'siamese',
      rewardUnitLabel: isEn ? 'Save daily to feed your Siamese kitten' : 'ออมสม่ำเสมอเพื่อเลี้ยงลูกแมววิเชียรมาศ',
      reminderTime: '20:00',
      reminderPeriods: ['evening'],
      createdAt: dateOffsetKey(todayDate, -7),
    },
    {
      id: 'demo-goal-travel-fund',
      title: isEn ? 'Save for Japan cozy trip (30 days)' : 'หยอดกระปุกทริปเที่ยวญี่ปุ่น 30 วัน',
      vision: isEn ? 'Reward yourself with a dream getaway' : 'สะสมเงินทริปในฝันทีละนิดอย่างมีความสุข',
      dimension: 'finance',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Drop spare change into travel jar' : 'หยอดกระปุกทริปท่องเที่ยววันละ 1 ครั้ง',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 6, // 20% -> Kitten Lv.1 (กะทิ)
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'white_cream',
      rewardUnitLabel: isEn ? 'Each day feeds Khao Manee kitten' : 'ออมแต่ละวันเพื่อเลี้ยงน้องกะทิ',
      reminderTime: '20:30',
      reminderPeriods: ['evening'],
      createdAt: dateOffsetKey(todayDate, -7),
    },

    // === GROUP 2: Cats 5–8 (Junior Lv.2–3 · 60% · 18/30 วัน · Fullness 65% · BodyScore 55) ===
    {
      id: 'demo-goal-family',
      title: isEn ? 'Quality family & friends check-in (30 days)' : 'โทรคุยหรือทานข้าวกับครอบครัว 30 วัน',
      vision: isEn ? 'Nurture warm bonds with loved ones' : 'รักษาสายใยอบอุ่นกับคนที่เรารักเสมอ',
      dimension: 'relationships',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Call or share a cozy meal together' : 'ทักทายหรือใช้เวลาร่วมกันอย่างตั้งใจ',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 18, // 60% -> Junior Lv.2 (ขนมผิง)
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'calico',
      rewardUnitLabel: isEn ? '1 check-in/day for 100 cat food' : 'ทักทายครอบครัว 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '19:00',
      reminderPeriods: ['evening', 'weekend'],
      createdAt: dateOffsetKey(todayDate, -20),
    },
    {
      id: 'demo-goal-friend-walk',
      title: isEn ? 'Share warm moments with friends (30 days)' : 'แบ่งปันเรื่องดีๆ กับเพื่อนสนิท 30 วัน',
      vision: isEn ? 'Keep joyful friendships alive' : 'เติมพลังบวกจากการได้พูดคุยกับเพื่อนดีๆ',
      dimension: 'relationships',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Chat or walk with a friend' : 'คุยเล่นหรือนัดเจอกันอย่างอบอุ่น',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 18, // 60% -> Junior Lv.2 (ปุยฝ้าย)
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'ragdoll',
      rewardUnitLabel: isEn ? 'Each check-in feeds fluffy Ragdoll' : 'เติมความสุขให้ทั้งเราและน้องปุยฝ้าย',
      reminderTime: '18:00',
      reminderPeriods: ['evening'],
      createdAt: dateOffsetKey(todayDate, -20),
    },
    {
      id: 'demo-goal-kind-note',
      title: isEn ? 'Send a kind message daily (30 days)' : 'ส่งข้อความให้กำลังใจคนใกล้ตัว 30 วัน',
      vision: isEn ? 'Spread small daily kindness' : 'ส่งต่อคำพูดดีๆ ให้คนรอบข้างอุ่นใจ',
      dimension: 'relationships',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Text someone you appreciate' : 'ทักแชทส่งคำขอบคุณหรือกำลังใจสั้นๆ',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 18, // 60% -> Junior Lv.3 (นมสด)
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'birman',
      rewardUnitLabel: isEn ? '1 warm message for 100 cat food' : 'ส่งกำลังใจ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '12:30',
      reminderPeriods: ['midday'],
      createdAt: dateOffsetKey(todayDate, -20),
    },
    {
      id: 'demo-goal-read',
      title: isEn ? 'Read 15 mins daily (30 days)' : 'อ่านหนังสือวันละ 15 นาที (30 วัน)',
      vision: isEn ? 'Learn something inspiring every evening' : 'เติมความรู้และพักสายตาจากหน้าจอก่อนนอน',
      dimension: 'growth',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Read 15 mins before bed' : 'อ่านหนังสือ 15 นาทีก่อนเข้านอน',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 18, // 60% -> Junior Lv.3 (เฉาก๊วย)
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'bombay',
      rewardUnitLabel: isEn ? 'Read 15 mins/day for 100 cat food' : 'อ่านครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '21:00',
      reminderPeriods: ['night'],
      miniHabitLabel: isEn ? 'Read 5 mins' : 'อ่านหนังสือ 5 นาที',
      miniHabitTarget: 1,
      createdAt: dateOffsetKey(todayDate, -20),
    },

    // === GROUP 3: Cats 9–11 (Hungry / Slim Lv.2 · ~45% · 13/30 วัน · Fullness 20% · BodyScore 20) ===
    {
      id: 'demo-goal-english',
      title: isEn ? 'Practice English 15 mins (30 days)' : 'ฝึกภาษาอังกฤษวันละ 15 นาที (30 วัน)',
      vision: isEn ? 'Communicate naturally and confidently' : 'ฟังพูดภาษาอังกฤษได้คล่องขึ้นทีละนิด',
      dimension: 'growth',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Listen to 1 podcast or practice 5 phrases' : 'ฟังพอดแคสต์สั้นๆ หรือฝึกพูด 5 ประโยค',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 13, // 43% (~45% · 13/30 วัน) -> Lv.2 Slim (ปังปิ้ง)
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'bengal',
      rewardUnitLabel: isEn ? '15 mins practice for 100 cat food' : 'ฝึกครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '19:30',
      reminderPeriods: ['evening'],
      createdAt: dateOffsetKey(todayDate, -18),
    },
    {
      id: 'demo-goal-water',
      title: isEn ? 'Drink 8 glasses of water (30 days)' : 'ดื่มน้ำสะอาดวันละ 8 แก้ว (30 วัน)',
      vision: isEn ? 'Stay hydrated and energized every day' : 'เติมความสดชื่นให้ร่างกายทุกวัน',
      dimension: 'physical',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Reach 8 glasses of clean water today' : 'ดื่มน้ำสะอาดครบ 8 แก้ววันนี้',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 13, // 43% (~45% · 13/30 วัน) -> Lv.2 Slim (บัวลอย)
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'cow_cat',
      rewardUnitLabel: isEn ? 'Drink 8 glasses/day for 100 cat food' : 'ดื่มครบ 8 แก้ว/วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '10:00',
      reminderPeriods: ['morning', 'midday', 'evening'],
      miniHabitLabel: isEn ? 'Drink 1 glass of clean water' : 'ดื่มน้ำสะอาด 1 แก้ว',
      miniHabitTarget: 1,
      createdAt: dateOffsetKey(todayDate, -18),
    },
    {
      id: 'demo-goal-steps',
      title: isEn ? 'Walk 8,000 steps daily (30 days)' : 'เดินวันละ 8,000 ก้าว (30 วัน)',
      vision: isEn ? 'Keep heart & joints strong every day' : 'หัวใจแข็งแรงและขยับร่างกายสม่ำเสมอ',
      dimension: 'physical',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Hit 8,000 brisk steps today' : 'เดินครบ 8,000 ก้าววันนี้',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 13, // 43% (~45% · 13/30 วัน) -> Lv.2 Slim (ทับทิม)
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'abyssinian',
      rewardUnitLabel: isEn ? 'Walk 8,000 steps/day for 100 cat food' : 'เดินครบ 8,000 ก้าว/วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '17:30',
      reminderPeriods: ['evening'],
      miniHabitLabel: isEn ? 'Walk 1,000 light steps' : 'เดินเบาๆ 1,000 ก้าว',
      miniHabitTarget: 1,
      healthConnectAutoSync: false,
      createdAt: dateOffsetKey(todayDate, -18),
    },

    // === GROUP 4: Cats 12–14 (Adult / Chubby Lv.4 · ~95% · 28/30 วัน · Fullness 100% · BodyScore 90) ===
    {
      id: 'demo-goal-sugarfree',
      title: isEn ? 'No sugary snacks (30 days)' : 'งดของหวานและชานม 30 วัน',
      vision: isEn ? 'Stable energy and balanced blood sugar' : 'ลดน้ำตาลเพื่อสุขภาพระยะยาวและหุ่นสดใส',
      dimension: 'physical',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Choose unsweetened tea or fruit instead' : 'เลือกดื่มน้ำเปล่าหรือชาไม่หวานแทนขนม',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 28, // 93% (~95% · 28/30 วัน) -> Adult Lv.4 Chubby (เต้าหู้)
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'turkish_angora',
      rewardUnitLabel: isEn ? '1 sugar-free day for 100 cat food' : 'งดของหวานครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '14:00',
      reminderPeriods: ['midday'],
      isNegativeHabit: true,
      habitTrigger: isEn ? 'Afternoon energy dip' : 'ง่วงช่วงบ่ายหลังอาหารเที่ยง',
      habitReplacement: isEn ? 'Sparkling water or unsweetened green tea' : 'น้ำเย็นหรือชาเขียวไม่หวาน',
      createdAt: created30Key,
    },
    {
      id: 'demo-goal-meditate',
      title: isEn ? 'Evening mindful meditation (30 days)' : 'นั่งสมาธิผ่อนคลายก่อนนอน 30 วัน',
      vision: isEn ? 'Calm mind and restorative deep sleep' : 'ใจสงบ ผ่อนคลายความเครียด และหลับสบาย',
      dimension: 'mental',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? '10 mins gentle breathing meditation' : 'ฝึกหายใจผ่อนคลาย 10 นาทีก่อนนอน',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 28, // 93% (~95% · 28/30 วัน) -> Adult Lv.4 Chubby (หมอก)
      trackingMode: 'periodic',
      periodTarget: 1,
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'grey_blue',
      rewardUnitLabel: isEn ? '10 mins meditation for 100 cat food' : 'ทำสมาธิครบ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '21:30',
      reminderPeriods: ['night'],
      createdAt: created30Key,
    },
    {
      id: 'demo-goal-mood-journal',
      title: isEn ? '5-min bedtime feeling journal (30 days)' : 'จดความรู้สึกก่อนนอน 5 นาที (30 วัน)',
      vision: isEn ? 'Release stress before sleep' : 'วางเรื่องหนักใจลงในสมุดก่อนหลับสบาย',
      dimension: 'mental',
      horizon: 'month',
      targetDate: targetFutureKey,
      actionPlanTitle: isEn ? 'Write 3 short reflection lines' : 'เขียนบันทึกใจสั้นๆ 3 บรรทัด',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 28, // 93% (~95% · 28/30 วัน) -> Adult Lv.4 Chubby (น้ำตาล)
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'tortoiseshell',
      rewardUnitLabel: isEn ? '1 evening reflection for 100 cat food' : 'จดบันทึกใจ 1 วัน รับอาหารแมว 100 หน่วย',
      reminderTime: '22:00',
      reminderPeriods: ['night'],
      createdAt: created30Key,
    },

    // === 4 Completed 100% Hall-of-Fame Goals (unlocks goal-complete-3 & hof-3 milestones; leaves 14 active regular + 9 secret = 23!) ===
    {
      id: 'demo-goal-hof-work',
      title: isEn ? 'Q1 Project Launch Sprint' : 'ปิดโปรเจกต์สำคัญไตรมาสแรกสำเร็จ',
      dimension: 'work',
      horizon: 'month',
      targetDate: dateOffsetKey(todayDate, -5),
      actionPlanTitle: isEn ? 'Deliver milestone tasks' : 'ส่งมอบงานตามแผน',
      unit: isEn ? 'tasks' : 'งาน',
      totalTarget: 20,
      currentProgress: 20,
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'brown_tabby',
      rewardUnitLabel: isEn ? 'Completed 100%!' : 'ทำสำเร็จครบ 100%!',
      trackingEnded: true,
      completedAt: dateOffsetKey(todayDate, -5),
      completionOutcome: 'hall_of_fame',
      createdAt: dateOffsetKey(todayDate, -40),
    },
    {
      id: 'demo-goal-hof-finance',
      title: isEn ? '30-Day Expense Tracking Challenge' : 'จดรายรับ-รายจ่ายครบ 30 วัน',
      dimension: 'finance',
      horizon: 'month',
      targetDate: dateOffsetKey(todayDate, -3),
      actionPlanTitle: isEn ? 'Log daily expenses cleanly' : 'บันทึกรายจ่ายทุกวัน',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 30,
      currentProgress: 30,
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'ginger',
      rewardUnitLabel: isEn ? 'Completed 100%!' : 'ทำสำเร็จครบ 100%!',
      trackingEnded: true,
      completedAt: dateOffsetKey(todayDate, -3),
      completionOutcome: 'hall_of_fame',
      createdAt: dateOffsetKey(todayDate, -35),
    },
    {
      id: 'demo-goal-hof-growth',
      title: isEn ? 'Finish 2 Inspiring Books' : 'อ่านหนังสือพัฒนาตัวเองจบ 2 เล่ม',
      dimension: 'growth',
      horizon: 'month',
      targetDate: dateOffsetKey(todayDate, -7),
      actionPlanTitle: isEn ? 'Read daily chapters' : 'อ่านวันละ 1 บท',
      unit: isEn ? 'chapters' : 'บท',
      totalTarget: 24,
      currentProgress: 24,
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'russian_blue',
      rewardUnitLabel: isEn ? 'Completed 100%!' : 'ทำสำเร็จครบ 100%!',
      trackingEnded: true,
      completedAt: dateOffsetKey(todayDate, -7),
      completionOutcome: 'hall_of_fame',
      createdAt: dateOffsetKey(todayDate, -38),
    },
    {
      id: 'demo-goal-hof-mental',
      title: isEn ? '21-Day Gratitude Journal' : 'เขียนเรื่องขอบคุณตัวเองครบ 21 วัน',
      dimension: 'mental',
      horizon: 'month',
      targetDate: dateOffsetKey(todayDate, -4),
      actionPlanTitle: isEn ? 'Write 3 gratitude lines' : 'เขียน 3 สิ่งที่ขอบคุณก่อนนอน',
      unit: isEn ? 'days' : 'วัน',
      totalTarget: 21,
      currentProgress: 21,
      trackingMode: 'cumulative',
      frequency: 'daily',
      dailyTarget: 1,
      catCoat: 'havana_brown',
      rewardUnitLabel: isEn ? 'Completed 100%!' : 'ทำสำเร็จครบ 100%!',
      trackingEnded: true,
      completedAt: dateOffsetKey(todayDate, -4),
      completionOutcome: 'hall_of_fame',
      createdAt: dateOffsetKey(todayDate, -32),
    },
  ];

  // 2. Per-breed Demo Cat Profiles (100% synced with coreGoals!)
  //    Active Regular (14) + Secret (9) = 23 Active Cats ("น้องแมวของฉัน (23)")
  //    - Cats 1–4  (โอเลี้ยง, โมจิ, ถุงทอง, กะทิ):     Lv.1 (xp 45)  · 6/30 (20%)  · fullness 55%  · bodyScore 50 (Healthy Kitten)
  //    - Cats 5–8  (ขนมผิง, ปุยฝ้าย, นมสด, เฉาก๊วย):  Lv.2-3        · 18/30 (60%) · fullness 65%  · bodyScore 55 (Healthy Junior)
  //    - Cats 9–11 (ปังปิ้ง, บัวลอย, ทับทิม):          Lv.2 (xp 145) · 13/30 (43%) · fullness 20%  · bodyScore 20 (Slim -> หิว (3))
  //    - Cats 12–14 (เต้าหู้, หมอก, น้ำตาล):           Lv.4 (xp 560) · 28/30 (93%) · fullness 100% · bodyScore 90 (Chubby -> อ้วน (3))
  interface DemoCatProfile {
    xp: number;
    bodyScore: number;
    fullness: number;
    happiness: number;
    overfedScore: number;
    mealsEaten: number;
    foodUnits: number;
    daysSinceFed: number;
    scene: CatSanctuaryScene;
    roomPos?: { xPercent: number; bottomPx: number; bottomPercent: number };
  }

  const DEMO_CAT_PROFILES: Record<CatCoat, DemoCatProfile> = {
    // --- Group 1: Cats 1–4 (Kitten Lv.1 · 6/30 วัน = 20% · fullness 55% · bodyScore 50) ---
    tuxedo: {
      // 1. โอเลี้ยง — Kitten Lv.1 · 20% · Healthy (Living Room showcase)
      xp: 45,
      bodyScore: 50,
      fullness: 55,
      happiness: 84,
      overfedScore: 0,
      mealsEaten: 3,
      foodUnits: 75,
      daysSinceFed: 0,
      scene: 'room',
      roomPos: { xPercent: 15, bottomPx: 18, bottomPercent: 6 },
    },
    scottish_fold: {
      // 2. โมจิ — Kitten Lv.1 · 20% · Healthy (Living Room showcase)
      xp: 45,
      bodyScore: 50,
      fullness: 55,
      happiness: 86,
      overfedScore: 0,
      mealsEaten: 3,
      foodUnits: 75,
      daysSinceFed: 0,
      scene: 'room',
      roomPos: { xPercent: 30, bottomPx: 39, bottomPercent: 13 },
    },
    siamese: {
      // 3. ถุงทอง — Kitten Lv.1 · 20% · Healthy
      xp: 45,
      bodyScore: 50,
      fullness: 55,
      happiness: 85,
      overfedScore: 0,
      mealsEaten: 3,
      foodUnits: 75,
      daysSinceFed: 0,
      scene: 'bedroom',
    },
    white_cream: {
      // 4. กะทิ — Kitten Lv.1 · 20% · Healthy
      xp: 45,
      bodyScore: 50,
      fullness: 55,
      happiness: 85,
      overfedScore: 0,
      mealsEaten: 3,
      foodUnits: 75,
      daysSinceFed: 0,
      scene: 'bedroom',
    },

    // --- Group 2: Cats 5–8 (Junior Lv.2–3 · 18/30 วัน = 60% · fullness 65% · bodyScore 55) ---
    calico: {
      // 5. ขนมผิง — Junior Lv.2 · 60% · Healthy (Living Room showcase)
      xp: 180,
      bodyScore: 55,
      fullness: 65,
      happiness: 88,
      overfedScore: 0,
      mealsEaten: 10,
      foodUnits: 110,
      daysSinceFed: 0,
      scene: 'room',
      roomPos: { xPercent: 45, bottomPx: 15, bottomPercent: 5 },
    },
    ragdoll: {
      // 6. ปุยฝ้าย — Junior Lv.2 · 60% · Healthy
      xp: 210,
      bodyScore: 55,
      fullness: 65,
      happiness: 89,
      overfedScore: 0,
      mealsEaten: 11,
      foodUnits: 110,
      daysSinceFed: 0,
      scene: 'bedroom',
    },
    birman: {
      // 7. นมสด — Junior Lv.3 · 60% · Healthy
      xp: 310,
      bodyScore: 55,
      fullness: 65,
      happiness: 90,
      overfedScore: 0,
      mealsEaten: 13,
      foodUnits: 115,
      daysSinceFed: 0,
      scene: 'garden',
    },
    bombay: {
      // 8. เฉาก๊วย — Junior Lv.3 · 60% · Healthy (Living Room showcase)
      xp: 360,
      bodyScore: 55,
      fullness: 65,
      happiness: 90,
      overfedScore: 0,
      mealsEaten: 14,
      foodUnits: 115,
      daysSinceFed: 0,
      scene: 'room',
      roomPos: { xPercent: 60, bottomPx: 36, bottomPercent: 12 },
    },

    // --- Group 3: Cats 9–11 (Hungry / Slim Lv.2 · 13/30 วัน ~45% · fullness 20% · bodyScore 20 -> หิว (3)) ---
    bengal: {
      // 9. ปังปิ้ง — Slim Lv.2 · 13/30 · Hungry (Living Room showcase)
      xp: 145,
      bodyScore: 20,
      fullness: 20,
      happiness: 64,
      overfedScore: 0,
      mealsEaten: 7,
      foodUnits: 120,
      daysSinceFed: 2,
      scene: 'room',
      roomPos: { xPercent: 74, bottomPx: 18, bottomPercent: 6 },
    },
    cow_cat: {
      // 10. บัวลอย — Slim Lv.2 · 13/30 · Hungry
      xp: 145,
      bodyScore: 20,
      fullness: 20,
      happiness: 64,
      overfedScore: 0,
      mealsEaten: 7,
      foodUnits: 120,
      daysSinceFed: 2,
      scene: 'garden',
    },
    abyssinian: {
      // 11. ทับทิม — Slim Lv.2 · 13/30 · Hungry
      xp: 145,
      bodyScore: 20,
      fullness: 20,
      happiness: 64,
      overfedScore: 0,
      mealsEaten: 7,
      foodUnits: 120,
      daysSinceFed: 2,
      scene: 'study',
    },

    // --- Group 4: Cats 12–14 (Adult / Chubby Lv.4 · 28/30 วัน ~95% · fullness 100% · bodyScore 90 -> อ้วน (3)) ---
    turkish_angora: {
      // 12. เต้าหู้ — Adult Lv.4 · 28/30 · Chubby (Living Room showcase)
      xp: 560,
      bodyScore: 90,
      fullness: 100,
      happiness: 98,
      overfedScore: 2.2,
      mealsEaten: 26,
      foodUnits: 165,
      daysSinceFed: 0,
      scene: 'room',
      roomPos: { xPercent: 87, bottomPx: 36, bottomPercent: 12 },
    },
    grey_blue: {
      // 13. หมอก — Adult Lv.4 · 28/30 · Chubby
      xp: 560,
      bodyScore: 90,
      fullness: 100,
      happiness: 98,
      overfedScore: 2.2,
      mealsEaten: 26,
      foodUnits: 165,
      daysSinceFed: 0,
      scene: 'garden',
    },
    tortoiseshell: {
      // 14. น้ำตาล — Adult Lv.4 · 28/30 · Chubby
      xp: 560,
      bodyScore: 90,
      fullness: 100,
      happiness: 98,
      overfedScore: 2.2,
      mealsEaten: 26,
      foodUnits: 165,
      daysSinceFed: 0,
      scene: 'study',
    },

    // --- 4 Hall-of-Fame Graduated Adult Cats (100% Completed) ---
    brown_tabby: {
      xp: 620,
      bodyScore: 55,
      fullness: 75,
      happiness: 96,
      overfedScore: 0,
      mealsEaten: 25,
      foodUnits: 120,
      daysSinceFed: 0,
      scene: 'study',
    },
    ginger: {
      xp: 610,
      bodyScore: 55,
      fullness: 75,
      happiness: 96,
      overfedScore: 0,
      mealsEaten: 24,
      foodUnits: 120,
      daysSinceFed: 0,
      scene: 'garden',
    },
    russian_blue: {
      xp: 600,
      bodyScore: 52,
      fullness: 72,
      happiness: 95,
      overfedScore: 0,
      mealsEaten: 23,
      foodUnits: 115,
      daysSinceFed: 0,
      scene: 'study',
    },
    havana_brown: {
      xp: 590,
      bodyScore: 54,
      fullness: 70,
      happiness: 95,
      overfedScore: 0,
      mealsEaten: 22,
      foodUnits: 110,
      daysSinceFed: 0,
      scene: 'bedroom',
    },
  };

  const coatGoalMap = new Map<CatCoat, Goal>();
  for (const g of coreGoals) {
    coatGoalMap.set(g.catCoat, g);
  }

  const allCoatKeys = Object.keys(CAT_COATS) as CatCoat[];
  const regularCats: CompanionCat[] = allCoatKeys.map((coatKey, idx) => {
    const meta = CAT_COATS[coatKey];
    const linkedGoal = coatGoalMap.get(coatKey)!;
    const profile = DEMO_CAT_PROFILES[coatKey];
    const isHof = Boolean(linkedGoal?.completionOutcome === 'hall_of_fame');
    const fedDateKey =
      profile.daysSinceFed > 0 ? dateOffsetKey(todayDate, -profile.daysSinceFed) : todayKey;

    return {
      id: `demo-cat-${coatKey}`,
      name: isEn ? meta.defaultNameEn : meta.defaultNameTh,
      coat: coatKey,
      dimension: meta.dimension,
      goalId: linkedGoal.id,
      goalTitle: linkedGoal.title,
      unlocked: true,
      unlockedAt: dateOffsetKey(todayDate, -Math.max(4, 30 - idx)),
      xp: profile.xp,
      fullness: profile.fullness,
      happiness: profile.happiness,
      bodyScore: profile.bodyScore,
      overfedScore: profile.overfedScore,
      mealsEaten: profile.mealsEaten,
      foodUnits: profile.foodUnits,
      lastFedAt: fedDateKey,
      lastProgressAt: fedDateKey,
      lastFullnessDecayDate: todayKey,
      inHallOfFame: isHof,
      hallOfFameAt: isHof ? linkedGoal.completedAt || dateOffsetKey(todayDate, -3) : undefined,
      hallOfFameGoalTitle: isHof ? linkedGoal.title : undefined,
      hallOfFameFinalPct: isHof ? 100 : undefined,
      preferredScene: profile.scene,
      roomPos: profile.roomPos,
      createdAt: linkedGoal.createdAt || created30Key,
    };
  });

  // Secret cats live in Bedroom, Garden & Study so Living Room stays cleanly focused on the 6 showcase cats!
  const secretRoomCycle: CatSanctuaryScene[] = ['bedroom', 'garden', 'study'];
  const secretCats: CompanionCat[] = SECRET_CATS.map((sc, idx) => ({
    id: `demo-${sc.id}`,
    name: isEn ? sc.nameEn : sc.nameTh,
    coat: sc.baseCoat,
    dimension: sc.dimension,
    goalId: `demo-secret-goal-${sc.id}`,
    goalTitle: isEn ? sc.titleEn : sc.titleTh,
    unlocked: true,
    unlockedAt: dateOffsetKey(todayDate, -10 - idx),
    xp: 720 + idx * 35,
    fullness: 100,
    happiness: 100,
    bodyScore: 50,
    mealsEaten: 24 + idx * 3,
    foodUnits: 180,
    lastFedAt: todayKey,
    lastProgressAt: todayKey,
    lastFullnessDecayDate: todayKey,
    isSecret: true,
    secretId: sc.id,
    bondingXp: 480 + idx * 40,
    bondingLevel: 8 + (idx % 3),
    preferredScene: secretRoomCycle[idx % secretRoomCycle.length],
    createdAt: created30Key,
  }));

  const allDemoCats: CompanionCat[] = [...regularCats, ...secretCats];

  // 3. Unlock ALL Room & Park Decorations
  const allShopIds = CAT_ROOM_SHOP_ITEMS.map((item) => item.id);
  const validRoomPlaced = ROOM_PLACED_DECOR_IDS.filter((id) => allShopIds.includes(id));
  const validParkPlaced = PARK_PLACED_DECOR_IDS.filter((id) => allShopIds.includes(id));

  // 4. Full 30-Day Journal Entries, Daily Logs, Health Connect Records & Finance Transactions
  const tagHealth = isEn ? 'Health' : 'สุขภาพ';
  const tagFinance = isEn ? 'Finance' : 'การเงิน';
  const tagWork = isEn ? 'Work' : 'งานและโปรเจกต์';
  const tagDiet = isEn ? 'Diet' : 'อาหาร';
  const tagSugarFree = isEn ? 'SugarFree' : 'งดของหวาน';

  const demoCustomTags = isEn
    ? ['Health', 'Finance', 'Work', 'Diet', 'SugarFree', 'Reading', 'Family', 'Gratitude']
    : ['สุขภาพ', 'การเงิน', 'งานและโปรเจกต์', 'อาหาร', 'งดของหวาน', 'อ่านหนังสือ', 'ครอบครัว', 'ขอบคุณตัวเอง'];

  const bujoEntries: BuJoEntry[] = [];
  const transactions: FinanceTransaction[] = [];
  const dailyLogs: Record<string, DailyTrackerLog> = {};
  const healthRecordsByDate: Record<string, HealthDailyRecord> = {};

  const thMeals = [
    { text: 'สลัดอกไก่ย่าง + กาแฟดำไม่หวาน', amount: 115, cat: 'อาหารและเครื่องดื่ม' },
    { text: 'ข้าวกล้องปลาแซลมอนย่างซีอิ๊ว + น้ำเปล่า', amount: 145, cat: 'อาหารและเครื่องดื่ม' },
    { text: 'ก๋วยเตี๋ยวน้ำใสไม่ใส่กระเทียมเจียว + ชาเขียวไม่หวาน', amount: 85, cat: 'อาหารและเครื่องดื่ม' },
    { text: 'ต้มจืดเต้าหู้หมูสับ + ผลไม้สดตามฤดูกาล', amount: 95, cat: 'อาหารและเครื่องดื่ม' },
    { text: 'โยเกิร์ตธรรมชาติ + กราโนล่า + อเมริกาโน่เย็นไม่หวาน', amount: 105, cat: 'คาเฟ่และเครื่องดื่ม' },
  ];

  const enMeals = [
    { text: 'Lunch salad & unsweetened iced coffee', amount: 11, cat: 'Food & Drinks' },
    { text: 'Grilled salmon bowl with brown rice & green tea', amount: 15, cat: 'Food & Drinks' },
    { text: 'Chicken soup with steamed veggies & sparkling water', amount: 10, cat: 'Food & Drinks' },
    { text: 'Greek yogurt with berries & black coffee', amount: 8, cat: 'Coffee & Snacks' },
    { text: 'Avocado toast with poached eggs & herbal tea', amount: 12, cat: 'Food & Drinks' },
  ];

  const thWorkNotes = [
    'สรุปความคืบหน้าโปรเจกต์ประจำวันและส่งอัปเดตให้ทีมเรียบร้อย',
    'จัดลำดับความสำคัญงานสัปดาห์นี้ โฟกัสงานหลักได้ต่อเนื่อง 60 นาที',
    'ประชุมวางแผนงานรอบใหม่และจดรายการสิ่งที่ต้องติดตามครบถ้วน',
    'เคลียร์เอกสารและตอบอีเมลสำคัญครบก่อนเที่ยง รู้สึกเบาใจขึ้นเยอะ',
    'ทบทวนแผนงานรายเดือนพร้อมปรับตารางให้สมดุลกับการพักผ่อน',
  ];

  const enWorkNotes = [
    'Completed daily project milestone review and shared summary with the team',
    'Protected a 60-minute deep work block in the morning and cleared key priorities',
    'Prepared sprint roadmap notes and organized upcoming deadlines cleanly',
    'Cleared inbox and wrapped up priority documents before lunch',
    'Reviewed monthly work goals and balanced deep focus with short stretch breaks',
  ];

  const thExtraExpenses = [
    { note: 'ค่าเดินทาง BTS / รถไฟฟ้า', amount: 68, cat: 'เดินทาง' },
    { note: 'ซื้อผักสดและผลไม้เข้าบ้าน', amount: 240, cat: 'ของใช้ในบ้าน' },
    { note: 'ซื้อวิตามินและของใช้ดูแลสุขภาพ', amount: 320, cat: 'สุขภาพ' },
    { note: 'ซื้อหนังสือพัฒนาตัวเองเล่มใหม่', amount: 295, cat: 'พัฒนาตัวเอง' },
    { note: 'เติมขนมและทรายแมวที่บ้าน', amount: 260, cat: 'สัตว์เลี้ยงและครอบครัว' },
  ];

  const enExtraExpenses = [
    { note: 'Transit pass & commute fare', amount: 6, cat: 'Transport' },
    { note: 'Fresh groceries and seasonal fruits', amount: 28, cat: 'Home & Groceries' },
    { note: 'Daily vitamins & pharmacy essentials', amount: 22, cat: 'Health' },
    { note: 'New paperback book for evening reading', amount: 16, cat: 'Personal Growth' },
    { note: 'Cat treats and cozy home supplies', amount: 19, cat: 'Home & Pets' },
  ];

  const sleepQualities: Array<'ดีมาก' | 'ดี' | 'ปานกลาง'> = ['ดีมาก', 'ดี', 'ดีมาก', 'ดี', 'ปานกลาง'];
  const demoSourceLabel = isEn ? 'Demo Data' : 'ข้อมูลจำลอง';

  // Realistic varied 30-day step & sleep patterns (index = daysAgo 0..29, no duplicate adjacent days)
  const DEMO_DAILY_STEPS = [
    8650, 7420, 9180, 6240, 10340, 7890, 5680, 8910, 11260, 6750,
    8320, 9540, 7110, 6480, 10820, 7960, 5940, 8470, 9730, 6890,
    11450, 7280, 8150, 6120, 9410, 10180, 7640, 6530, 8820, 9290,
  ];
  const DEMO_DAILY_SLEEP_MINS = [
    471, 428, 452, 388, 486, 415, 498, 434, 461, 392,
    445, 476, 408, 438, 492, 421, 378, 456, 468, 404,
    483, 429, 441, 385, 464, 495, 418, 449, 432, 474,
  ];
  const DEMO_DAILY_WORKOUT_MINS = [
    32, 24, 40, 18, 45, 28, 20, 35, 50, 22,
    30, 42, 25, 15, 48, 34, 20, 38, 44, 26,
    52, 29, 36, 18, 41, 46, 27, 23, 33, 39,
  ];

  // Historical streak days (-100..-30) so 100-day streak milestone is also unlocked!
  for (let daysAgo = 100; daysAgo >= 30; daysAgo -= 1) {
    const dk = dateOffsetKey(todayDate, -daysAgo);
    const histSleepMins = DEMO_DAILY_SLEEP_MINS[daysAgo % DEMO_DAILY_SLEEP_MINS.length];
    dailyLogs[dk] = {
      date: dk,
      goalProgress: {
        'demo-goal-water': 1,
        'demo-goal-steps': 1,
      },
      moodScore: DEMO_MOOD_SCORES[daysAgo % DEMO_MOOD_SCORES.length],
      moodTags: [],
      focusDimensions: ['physical'],
      sleepMinutes: histSleepMins,
      sleepHours: histSleepMins / 60,
      sleepSource: demoSourceLabel,
      healthDataSource: 'demo',
      sleepDataSource: 'demo',
      waterGlasses: 7 + (daysAgo % 3),
    };
  }

  // Full rich 30-day dataset (daysAgo = 29 down to 0 = today)
  for (let daysAgo = 29; daysAgo >= 0; daysAgo -= 1) {
    const dk = dateOffsetKey(todayDate, -daysAgo);
    const bp = BP_READINGS[daysAgo % BP_READINGS.length];
    const bpText = `${bp.sys}/${bp.dia}`;
    const steps = DEMO_DAILY_STEPS[daysAgo % DEMO_DAILY_STEPS.length];
    const sleepMinutes = DEMO_DAILY_SLEEP_MINS[daysAgo % DEMO_DAILY_SLEEP_MINS.length];
    const sleepHours = sleepMinutes / 60;
    const sleepQuality =
      sleepMinutes >= 450 ? 'ดีมาก' : sleepMinutes >= 410 ? 'ดี' : sleepQualities[daysAgo % sleepQualities.length];
    const workoutMins = DEMO_DAILY_WORKOUT_MINS[daysAgo % DEMO_DAILY_WORKOUT_MINS.length];
    const waterGlasses = daysAgo === 0 ? 6 : 6 + (daysAgo % 4); // today 6/8 so user can test +1 button!
    const sugarFreeDone = daysAgo >= 2 && daysAgo % 2 === 0 ? 1 : 0;
    const moodScore = DEMO_MOOD_SCORES[daysAgo % DEMO_MOOD_SCORES.length];
    const subPool = DEMO_SUB_EMOTIONS[moodScore];
    const subEmotions = subPool[daysAgo % subPool.length];
    const activities = DEMO_ACTIVITIES[daysAgo % DEMO_ACTIVITIES.length];
    const isNoSpend = daysAgo > 0 && daysAgo % 3 === 1;

    // Daily Tracker Log (values match unit: 'วัน' / dailyTarget: 1; hungry cats 9–11 have 0 on daysAgo < 2)
    dailyLogs[dk] = {
      date: dk,
      goalProgress: {
        'demo-goal-water': 1,
        'demo-goal-steps': 1,
        'demo-goal-read': 1,
        'demo-goal-work': 1,
        'demo-goal-savings': 1,
        ...(daysAgo < 6 ? { 'demo-goal-stretch': 1, 'demo-goal-sleep': 1, 'demo-goal-journal': 1, 'demo-goal-vocab': 1 } : {}),
        ...(daysAgo < 18 ? { 'demo-goal-clean': 1, 'demo-goal-budget': 1, 'demo-goal-vitamins': 1 } : {}),
        ...(daysAgo >= 2 && sugarFreeDone ? { 'demo-goal-sugarfree': 1 } : {}),
        ...(daysAgo >= 2 && daysAgo % 2 === 0 ? { 'demo-goal-meditate': 1 } : {}),
        ...(daysAgo >= 2 && daysAgo % 2 === 0 ? { 'demo-goal-family': 1 } : {}),
      },
      moodScore,
      moodTags: [tagHealth],
      subEmotions,
      activities,
      moodReason: isEn
        ? moodScore === 5
          ? 'Slept well, walked outdoors, and felt grateful today'
          : 'Steady productive rhythm and cozy evening with the cats'
        : moodScore === 5
        ? 'นอนเต็มอิ่ม ได้เดินออกกำลัง และรู้สึกภูมิใจกับตัวเองวันนี้'
        : 'วันสบายๆ จัดการงานได้ตามแผนและพักผ่อนกับน้องแมว',
      focusDimensions: ['physical', 'growth', 'finance'],
      sleepMinutes,
      sleepHours,
      sleepQuality,
      sleepSource: demoSourceLabel,
      healthDataSource: 'demo',
      sleepDataSource: 'demo',
      stepsDataSource: 'demo',
      workoutDataSource: 'demo',
      wakeFeeling: sleepMinutes >= 432 ? 'refreshed' : 'neutral',
      waterGlasses,
      noSpendingDay: isNoSpend,
      googleFitSteps: steps,
      googleFitCalories: 1820 + (daysAgo % 6) * 65,
      googleFitHeartRateBpm: bp.pulse,
      googleFitBloodPressure: bpText,
      workoutMinutes: workoutMins,
      workoutSessions: 1,
      workoutTypes: [isEn ? 'Brisk Walking' : 'เดินเร็ว'],
    };

    // Simulated Demo daily health record (explicitly marked 'demo', never Health Connect)
    healthRecordsByDate[dk] = {
      date: dk,
      steps,
      sleepMinutes,
      sleepHours,
      sleepQuality,
      workoutMinutes: workoutMins,
      workoutSessions: 1,
      workoutTypes: [isEn ? 'Brisk Walking' : 'เดินเร็ว'],
      calories: 1820 + (daysAgo % 6) * 65,
      heartRateBpm: bp.pulse,
      bloodPressure: bpText,
      source: demoSourceLabel,
      sourceOrigin: 'demo',
      sleepSourceOrigin: 'demo',
      stepsSourceOrigin: 'demo',
      workoutSourceOrigin: 'demo',
      updatedAt: nowIso,
    };

    // Entry 1: Morning Blood Pressure & Health log (every day for crisp 30-day BP & Health charts!)
    const sleepDurationText = formatSleepDuration(sleepMinutes, isEn);
    bujoEntries.push({
      id: `demo-note-bp-${dk}`,
      date: dk,
      type: 'note',
      status: 'done',
      content: isEn
        ? `Blood pressure ${bpText} mmHg, pulse ${bp.pulse} bpm · Slept ${sleepDurationText} and walked ${steps.toLocaleString('en-US')} steps`
        : `วัดความดันโลหิตเช้านี้ ${bpText} mmHg ชีพจร ${bp.pulse} bpm · นอน ${sleepDurationText} เดินได้ ${steps.toLocaleString('th-TH')} ก้าว`,
      topic: tagHealth,
      tags: [tagHealth],
      dimension: 'physical',
      time: '07:45',
      folder: isEn ? 'Health & Wellness' : 'สุขภาพและการดูแลตัวเอง',
      createdAt: `${dk}T07:45:00.000Z`,
    });

    // Entry 2: Diet / Meal + Sugar-free journal note
    const meal = isEn ? enMeals[daysAgo % enMeals.length] : thMeals[daysAgo % thMeals.length];
    bujoEntries.push({
      id: `demo-note-meal-${dk}`,
      date: dk,
      type: 'meal',
      status: 'done',
      mealPeriod: 'lunch',
      content: isEn
        ? `${meal.text} ($${meal.amount})${sugarFreeDone ? ' · Kept sugar-free streak strong!' : ' · Treated myself to a small fruit tart'}`
        : `มื้อเที่ยง${meal.text} ${meal.amount} บาท${sugarFreeDone ? ' · งดของหวานได้สำเร็จทั้งวัน' : ' · แบ่งทานขนมคำเล็กๆ พอหายอยาก'}`,
      topic: tagDiet,
      tags: sugarFreeDone ? [tagDiet, tagSugarFree, tagFinance] : [tagDiet, tagFinance],
      dimension: 'physical',
      time: '12:30',
      expenseAmount: meal.amount,
      expenseCategory: meal.cat,
      folder: isEn ? 'Daily Journal' : 'บันทึกประจำวัน',
      createdAt: `${dk}T12:30:00.000Z`,
    });

    // Entry 3: Work & Project task/note (every day)
    const workText = isEn
      ? enWorkNotes[daysAgo % enWorkNotes.length]
      : thWorkNotes[daysAgo % thWorkNotes.length];
    bujoEntries.push({
      id: `demo-note-work-${dk}`,
      date: dk,
      type: 'task',
      status: daysAgo === 0 ? 'open' : 'done',
      content: workText,
      topic: tagWork,
      tags: [tagWork],
      dimension: 'work',
      time: '10:30',
      folder: isEn ? 'Work & Projects' : 'งานและโปรเจกต์',
      createdAt: `${dk}T10:30:00.000Z`,
    });

    // Daily Finance Transactions (unless marked No-Spending Day, still log meal/saving selectively)
    if (!isNoSpend) {
      transactions.push({
        id: `demo-tx-meal-${dk}`,
        date: dk,
        type: 'expense',
        amount: meal.amount,
        category: meal.cat,
        note: meal.text,
      });

      if (daysAgo % 2 === 0) {
        const extra = isEn
          ? enExtraExpenses[(daysAgo / 2) % enExtraExpenses.length]
          : thExtraExpenses[(daysAgo / 2) % thExtraExpenses.length];
        transactions.push({
          id: `demo-tx-extra-${dk}`,
          date: dk,
          type: 'expense',
          amount: extra.amount,
          category: extra.cat,
          note: extra.note,
        });
      }
    }

    // Periodic Savings & Income transactions
    if (daysAgo % 5 === 0) {
      transactions.push({
        id: `demo-tx-save-${dk}`,
        date: dk,
        type: 'saving',
        amount: isEn ? 200 : 2000,
        category: isEn ? 'Savings' : 'ออมเงิน',
        note: isEn ? 'Emergency fund deposit' : 'โอนเข้าบัญชีเงินออมสำรอง',
        linkedGoalId: 'demo-goal-savings',
      });
    }

    if (daysAgo === 25 || daysAgo === 10) {
      transactions.push({
        id: `demo-tx-income-${dk}`,
        date: dk,
        type: 'income',
        amount: isEn ? 2400 : 28500,
        category: isEn ? 'Salary & Freelance' : 'เงินเดือนและรายได้เสริม',
        note: isEn ? 'Bi-weekly income deposit' : 'รายรับประจำรอบเดือน',
      });
    }
  }

  // Sample Todos & Shopping items
  const todoList: TodoItem[] = [
    {
      id: 'demo-todo-1',
      title: isEn ? 'Review monthly blood pressure trend in Insights' : 'เปิดดูกราฟความดันย้อนหลัง 30 วันในหน้าสถิติ',
      done: false,
      priority: 'high',
      dueDate: todayKey,
      createdAt: todayKey,
    },
    {
      id: 'demo-todo-2',
      title: isEn ? 'Pet and feed cats in the Cat Living Room' : 'แวะลูบหัวและป้อนขนมน้องแมวในบ้านแมว',
      done: true,
      priority: 'medium',
      dueDate: todayKey,
      createdAt: todayKey,
    },
    {
      id: 'demo-todo-3',
      title: isEn ? 'Prepare healthy snacks for tomorrow' : 'เตรียมผลไม้สดและน้ำดื่มสำหรับพรุ่งนี้',
      done: false,
      priority: 'low',
      dueDate: dateOffsetKey(todayDate, 1),
      createdAt: todayKey,
    },
  ];

  const shoppingList: ShoppingItem[] = [
    {
      id: 'demo-shop-1',
      name: isEn ? 'Fresh salad greens & avocado' : 'ผักสลัดสดและอะโวคาโด',
      quantity: '2',
      category: 'food',
      checked: false,
      createdAt: todayKey,
    },
    {
      id: 'demo-shop-2',
      name: isEn ? 'Unsweetened green tea bottles' : 'ชาเขียวไม่หวาน',
      quantity: '4',
      category: 'food',
      checked: true,
      createdAt: todayKey,
    },
  ];

  const fullCollections = buildDemoCollections('full_30d', isEn, todayDate);
  const fullUserName = baseState.userName || (isEn ? 'Demo User' : 'ผู้ทดลองใช้งาน');
  const fullFamilyRoom = buildDemoFamilyRoom(
    'full_30d',
    isEn,
    todayDate,
    effectiveUid,
    fullUserName
  );

  return {
    ...baseState,
    language,
    hasCompletedFirstGoal: true,
    hasSeenTutorial: true,
    hasCompletedWelcomeOnboarding: true,
    userName: fullUserName,
    goals: coreGoals,
    cats: allDemoCats,
    foodUnits: allDemoCats.reduce((sum, c) => sum + (c.foodUnits || 0), 0),
    sharedTreats: 320,
    totalCatPets: 135,
    points: 2450,
    bujoEntries: [...bujoEntries, ...fullCollections.collectionEntries],
    todoList,
    shoppingList,
    customFolders: fullCollections.customFolders,
    folderDatabases: fullCollections.folderDatabases,
    customTags: demoCustomTags,
    ownedCatRoomItems: allShopIds,
    placedCatRoomItems: validRoomPlaced,
    placedParkItems: validParkPlaced,
    dailyLogs,
    transactions,
    localFamilyRoom: fullFamilyRoom,
    healthData: {
      enabled: true,
      autoSyncGoals: false,
      primarySource: demoSourceLabel,
      lastSyncedAt: nowIso,
      recordsByDate: healthRecordsByDate,
    },
    trackSleepEnabled: true,
    trackStepsEnabled: true,
  };
}
