import type { BuJoEntry, CompanionCat, Goal, WeatherSnapshot } from '../types/journal';
import { formatSleepDuration, formatWeatherConditionDisplay } from '../services/weatherAndHealth';
import type { EmotionalTone } from './sisterPsychology';

export interface QuickPromptReply {
  primary: string;
  secondary: string;
  sourceTag?: string;
}

export interface LunchPromptContext {
  entries: BuJoEntry[];
  todayKey: string;
  yesterdayKey: string;
  tick: number;
  isEn: boolean;
  weather?: WeatherSnapshot | null;
  unlockedCats: CompanionCat[];
}

export interface DynamicQuickPromptContext {
  todayKey: string;
  tick: number;
  isEn: boolean;
  addressTh: string;
  addressEn: string;
  weather?: WeatherSnapshot | null;
  unlockedCats: CompanionCat[];
  activeGoals: Goal[];
  unloggedActiveGoals: Goal[];
  workUnfinishedCount: number;
  todayCompletedTasksCount: number;
  completedGoalsTodayCount: number;
  todayEntriesCount: number;
}

interface ExtractedMealItem {
  key: string;
  label: string;
  lastDate: string;
  count: number;
  daysSince: number;
  eatenRecently: boolean; // eaten today or yesterday
}

interface BaseLunchMenu {
  id: string;
  labelTh: string;
  labelEn: string;
  emoji: string;
  weatherTag: 'hot' | 'rainy' | 'any';
  keywords: string[];
  primaryTh: string;
  secondaryTh: string;
  primaryEn: string;
  secondaryEn: string;
}

/** Deterministic integer hash for date-based rotation */
function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Mulberry32 deterministic PRNG */
function createPrng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Non-mutating deterministic Fisher-Yates shuffle */
function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const arr = [...items];
  const rand = createPrng(seed);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function diffDaysBetweenKeys(olderKey: string, newerKey: string): number {
  const [y1, m1, d1] = olderKey.split('-').map(Number);
  const [y2, m2, d2] = newerKey.split('-').map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.max(0, Math.round((t2 - t1) / 86400000));
}

function normalizeDishKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\s\-_.,'"!()[\]{}:;/?~`฿]+/g, '')
    .trim();
}

const GENERIC_MEAL_WORDS = new Set([
  'ข้าว',
  'อาหาร',
  'กับข้าว',
  'มื้อเช้า',
  'มื้อกลางวัน',
  'มื้อเที่ยง',
  'มื้อเย็น',
  'มื้อค่ำ',
  'ของว่าง',
  'ขนม',
  'น้ำ',
  'น้ำเปล่า',
  'กาแฟ',
  'ชา',
  'กินข้าว',
  'ทานข้าว',
  'meal',
  'food',
  'lunch',
  'breakfast',
  'dinner',
  'snack',
  'water',
  'coffee',
  'tea',
  'eat',
]);

function isMealLogEntry(entry: BuJoEntry): boolean {
  if (entry.type === 'meal' || Boolean(entry.mealPeriod)) return true;
  const topic = (entry.topic || '').trim().toLowerCase();
  if (topic === 'มื้ออาหาร' || topic === 'อาหาร' || topic === 'meal' || topic === 'meals') {
    return true;
  }
  if (Array.isArray(entry.tags)) {
    return entry.tags.some((t) => /^(มื้ออาหาร|อาหาร|meal|food|lunch|dinner|breakfast)$/i.test(t.trim()));
  }
  return false;
}

function cleanMealNameFromContent(rawContent: string): string | null {
  if (!rawContent) return null;
  // Take first line or primary clause
  let text = rawContent.split(/\r?\n/)[0] || '';
  text = text.split(/[|—–•·]/)[0] || text;

  // Strip leading meal period prefixes
  text = text.replace(
    /^\s*(?:🍽️|🍜|🍚|🍲|🥗|🍳|🍱|🥢|🍛|🥘|🍞|🥪|☕)?\s*(?:มื้อเช้า|มื้อกลางวัน|มื้อเที่ยง|มื้อเย็น|มื้อค่ำ|อาหารเช้า|อาหารกลางวัน|อาหารเที่ยง|อาหารเย็น|ของว่าง|มื้อดึก|breakfast|lunch|dinner|brunch|snack)\s*[:：\-]?\s*/i,
    ''
  );

  // Strip leading verbs like "กิน" / "ทาน" / "สั่ง"
  text = text.replace(/^\s*(?:กิน|ทาน|สั่ง|ทำ|ซื้อ|ate|had|eat)\s+/i, '');

  // Remove hashtags and parenthetical metadata like (60 บาท) or (350 kcal)
  text = text.replace(/#[^\s#]+/g, ' ');
  text = text.replace(/\([^)]*\)/g, ' ');
  text = text.replace(/\[[^\]]*\]/g, ' ');

  // Remove trailing price/calorie amounts
  text = text.replace(/\s*(?:฿\s*\d+(?:[.,]\d+)?|\d+(?:[.,]\d+)?\s*(?:บาท|บ\.|.-|thb|baht|kcal|cal|แคล))\s*$/gi, '');
  text = text.replace(/^[\s\-–—•*:：,.'"]+/, '').replace(/[\s\-–—•*:：,.'"]+$/, '');
  text = text.replace(/\s{2,}/g, ' ').trim();

  if (text.length < 2 || text.length > 36) return null;
  if (/[?？!]/.test(text)) return null;
  if (/^\d+(?:[.,]\d+)?$/.test(text)) return null;

  const norm = normalizeDishKey(text);
  if (!norm || norm.length < 2 || GENERIC_MEAL_WORDS.has(norm)) return null;

  return text;
}

function extractMealHistory(
  entries: BuJoEntry[],
  todayKey: string,
  yesterdayKey: string
): { items: ExtractedMealItem[]; recentKeys: Set<string>; recentLabels: string[] } {
  const byKey = new Map<string, ExtractedMealItem>();
  const recentKeys = new Set<string>();
  const recentLabels: string[] = [];

  for (const entry of entries) {
    if (!isMealLogEntry(entry)) continue;
    const cleaned = cleanMealNameFromContent(entry.content || '');
    if (!cleaned) continue;
    const key = normalizeDishKey(cleaned);
    if (!key) continue;

    const entryDate = entry.date || '';
    const isRecent = entryDate === todayKey || entryDate === yesterdayKey;
    if (isRecent) {
      recentKeys.add(key);
      recentLabels.push(cleaned.toLowerCase());
    }

    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, {
        key,
        label: cleaned,
        lastDate: entryDate,
        count: 1,
        daysSince: entryDate ? diffDaysBetweenKeys(entryDate, todayKey) : 7,
        eatenRecently: isRecent,
      });
    } else {
      existing.count += 1;
      if (isRecent) existing.eatenRecently = true;
      if (entryDate && (!existing.lastDate || entryDate > existing.lastDate)) {
        existing.lastDate = entryDate;
        existing.daysSince = diffDaysBetweenKeys(entryDate, todayKey);
        existing.label = cleaned;
      }
    }
  }

  return {
    items: Array.from(byKey.values()),
    recentKeys,
    recentLabels,
  };
}

const BASE_LUNCH_MENUS: readonly BaseLunchMenu[] = [
  {
    id: 'clear-noodle',
    labelTh: 'ก๋วยเตี๋ยวน้ำใสลูกชิ้นปลา',
    labelEn: 'Clear Fishball Noodle Soup',
    emoji: '🍜',
    weatherTag: 'hot',
    keywords: ['ก๋วยเตี๋ยวน้ำใส', 'ก๋วยเตี๋ยวลูกชิ้นปลา', 'noodle soup'],
    primaryTh: 'ลองก๋วยเตี๋ยวน้ำใสลูกชิ้นปลาหอมๆ ซดคล่องคอ ไม่หนักท้องเกินไปดีไหมคะ 🍜',
    secondaryTh: 'อย่าลืมดื่มน้ำเปล่าตามสัก 1 แก้ว และพักสายตาจากหน้าจอระหว่างทานข้าวนะคะ',
    primaryEn: 'How about a light clear noodle soup with fishballs to keep lunch fresh and easy? 🍜',
    secondaryEn: 'Pair it with a glass of water and give your eyes a break from screens while eating.',
  },
  {
    id: 'kaprao-egg',
    labelTh: 'ข้าวผัดกะเพราไก่ไข่ดาว',
    labelEn: 'Basil Chicken Rice with Fried Egg',
    emoji: '🍳',
    weatherTag: 'any',
    keywords: ['กะเพรา', 'ข้าวผัดกะเพรา', 'kaprao', 'basil chicken'],
    primaryTh: 'มื้อเที่ยงนี้จัดข้าวผัดกะเพราไก่ไข่ดาวไม่สุก เติมพลังให้ช่วงบ่ายกันดีไหมคะ 🍳',
    secondaryTh: 'สั่งหวานน้อยหรือลดเค็มนิดหนึ่ง จะได้อิ่มอร่อยและช่วงบ่ายไม่คอแห้งนะ',
    primaryEn: 'Recharge with Thai basil stir-fry and a soft-yolk egg over warm rice 🍳',
    secondaryEn: 'Ask for light seasoning so you feel energized without afternoon sluggishness.',
  },
  {
    id: 'suki-soup',
    labelTh: 'สุกี้น้ำรวมมิตรผักเยอะๆ',
    labelEn: 'Mixed Veggie Suki Soup',
    emoji: '🥬',
    weatherTag: 'rainy',
    keywords: ['สุกี้', 'สุกี้น้ำ', 'suki'],
    primaryTh: 'สุกี้น้ำรวมมิตรผักเยอะๆ อุ่นท้องและได้กากใยครบเลยค่ะ 🥬',
    secondaryTh: 'ทานเสร็จแล้วลองลุกเดินยืดเส้นเบาๆ สัก 3 นาที จะช่วยให้ช่วงบ่ายไม่ง่วงนะ',
    primaryEn: 'Warm mixed veggie suki soup — cozy, light, and packed with greens 🥬',
    secondaryEn: 'A gentle 3-minute walk afterward helps keep afternoon sleepiness away.',
  },
  {
    id: 'chicken-rice',
    labelTh: 'ข้าวมันไก่ต้มไม่หนัง',
    labelEn: 'Steamed Chicken Rice',
    emoji: '🍚',
    weatherTag: 'any',
    keywords: ['ข้าวมันไก่', 'chicken rice'],
    primaryTh: 'ข้าวมันไก่ต้มไม่หนังพร้อมน้ำซุปร้อนๆ โปรตีนแน่น อิ่มกำลังดีเลยค่ะ 🍚',
    secondaryTh: 'ถ้าบ่ายนี้ต้องใช้สมาธิเยอะ ลองเลี่ยงน้ำหวานจัดนิดหนึ่งจะได้ไม่พลังตกนะ',
    primaryEn: 'Steamed lean chicken rice with warm clear broth — comforting and balanced 🍚',
    secondaryEn: 'Keeping sugar light at lunch helps your afternoon focus stay steady.',
  },
  {
    id: 'glass-noodle-salad',
    labelTh: 'ยำวุ้นเส้นหมูสับ',
    labelEn: 'Spicy Glass Noodle Salad',
    emoji: '🥗',
    weatherTag: 'hot',
    keywords: ['ยำวุ้นเส้น', 'glass noodle salad'],
    primaryTh: 'ลองยำวุ้นเส้นหมูสับรสแซ่บเบาๆ เปรี้ยวหวานสดชื่น ตื่นเต็มตาแน่นอนค่ะ 🥗',
    secondaryTh: 'เมนูเส้นเบาๆ แบบนี้ช่วยให้อิ่มสบายท้อง ไม่ทำให้ง่วงตอนบ่ายด้วยนะ',
    primaryEn: 'Zesty glass noodle salad with fresh herbs — bright, refreshing, and light 🥗',
    secondaryEn: 'Light carbs plus tangy flavors perk up midday energy naturally.',
  },
  {
    id: 'fish-porridge',
    labelTh: 'ข้าวต้มปลา',
    labelEn: 'Warm Fish Rice Soup',
    emoji: '🍲',
    weatherTag: 'rainy',
    keywords: ['ข้าวต้มปลา', 'ข้าวต้ม', 'fish porridge'],
    primaryTh: 'ข้าวต้มปลาร้อนๆ โรยขิงซอยหอมๆ ทานง่าย สบายท้องสุดๆ เลยค่ะ 🍲',
    secondaryTh: 'ทานเสร็จแล้วแวะกด "+ บันทึกมื้ออาหาร" เก็บไว้ให้พี่สาวจำเมนูโปรดของเธอได้นะ',
    primaryEn: 'Warm fish rice soup with fresh ginger — gentle on the stomach and soothing 🍲',
    secondaryEn: 'Tap "+ Log Meal" afterward so I can learn your favorite comfort dishes.',
  },
  {
    id: 'rad-na',
    labelTh: 'ราดหน้าเส้นหมี่ผักคะน้า',
    labelEn: 'Rad Na Noodles with Kale',
    emoji: '🥢',
    weatherTag: 'any',
    keywords: ['ราดหน้า', 'rad na'],
    primaryTh: 'ราดหน้าเส้นหมี่หมูนุ่มผักคะน้ากรอบๆ ซดน้ำราดอุ่นๆ อร่อยลงตัวมากค่ะ 🥢',
    secondaryTh: 'ค่อยๆ เคี้ยวช้าๆ ไม่ต้องรีบ ให้มื้อเที่ยงเป็นช่วงพักเบรกของใจด้วยนะ',
    primaryEn: 'Silky rice vermicelli in savory gravy with crisp Chinese kale 🥢',
    secondaryEn: 'Eat slowly and let lunch be a genuine mental pause from your to-do list.',
  },
  {
    id: 'chicken-salad',
    labelTh: 'สลัดอกไก่ไข่มะตูม',
    labelEn: 'Grilled Chicken & Soft-Egg Salad',
    emoji: '🥑',
    weatherTag: 'hot',
    keywords: ['สลัด', 'สลัดอกไก่', 'chicken salad'],
    primaryTh: 'สลัดอกไก่ไข่มะตูมหรือสลัดโรลผักสด อิ่มเบาๆ สดชื่นรับช่วงบ่ายดีไหมคะ 🥑',
    secondaryTh: 'ได้ทั้งโปรตีนและวิตามินแบบไม่หนักท้อง สมองปลอดโปร่งตลอดบ่ายเลยค่ะ',
    primaryEn: 'Grilled chicken salad with a soft-boiled egg — crisp, light, and satisfying 🥑',
    secondaryEn: 'Clean protein and fresh greens keep your mind clear all afternoon.',
  },
  {
    id: 'creamy-egg-shrimp',
    labelTh: 'ข้าวไข่ข้นกุ้ง',
    labelEn: 'Creamy Scrambled Egg & Shrimp Rice',
    emoji: '🍤',
    weatherTag: 'any',
    keywords: ['ข้าวไข่ข้น', 'ไข่ข้น', 'scrambled egg rice'],
    primaryTh: 'ข้าวไข่ข้นกุ้งนุ่มละมุน เยียวยาใจกลางวันได้ดีมากเลยค่ะ 🍤',
    secondaryTh: 'ถ้าสั่งเพิ่มแกงจืดถ้วยเล็กๆ มาซดคู่กัน จะยิ่งอิ่มละมุนครบมื้อเลยนะ',
    primaryEn: 'Fluffy creamy egg over rice with tender shrimp — pure midday comfort 🍤',
    secondaryEn: 'Pair it with a small clear soup or fresh fruit for a well-rounded lunch.',
  },
  {
    id: 'bbq-pork-noodle',
    labelTh: 'บะหมี่หมูแดงน้ำใส',
    labelEn: 'Egg Noodles with Roast Pork',
    emoji: '🍜',
    weatherTag: 'any',
    keywords: ['บะหมี่หมูแดง', 'บะหมี่เกี๊ยว', 'roast pork noodle'],
    primaryTh: 'บะหมี่เกี๊ยวหมูแดงน้ำใสใส่กวางตุ้งเยอะๆ ทานง่าย รวดเร็ว แต่อร่อยครบค่ะ 🍜',
    secondaryTh: 'พักวางมือถือระหว่างทานข้าวสัก 10 นาที ให้สมองได้ชาร์จพลังเต็มที่นะ',
    primaryEn: 'Springy egg noodles with roast pork and greens in light broth 🍜',
    secondaryEn: 'Set your phone aside for 10 minutes while you eat so your mind truly rests.',
  },
  {
    id: 'japanese-pork-bowl',
    labelTh: 'ข้าวหน้าหมูซอสญี่ปุ่น',
    labelEn: 'Japanese Teriyaki Pork Rice Bowl',
    emoji: '🍱',
    weatherTag: 'any',
    keywords: ['ข้าวหน้าหมู', 'บูตะด้ง', 'ข้าวหน้าเนื้อ', 'teriyaki', 'donburi'],
    primaryTh: 'ข้าวหน้าหมูอบซอสญี่ปุ่นหรือข้าวหน้าไก่เทอริยากิ หอมหวานกำลังดี น่าทานมากค่ะ 🍱',
    secondaryTh: 'เพิ่มผักสลัดหรือซุปมิโสะอีกถ้วยก็จะได้มื้อเที่ยงที่กลมกล่อมสุดๆ เลย',
    primaryEn: 'Savory Japanese pork or teriyaki chicken rice bowl — cozy and filling 🍱',
    secondaryEn: 'Add a small miso soup or side greens for extra midday balance.',
  },
  {
    id: 'pad-see-ew',
    labelTh: 'ผัดซีอิ๊วเส้นใหญ่',
    labelEn: 'Pad See Ew Stir-Fried Noodles',
    emoji: '🥡',
    weatherTag: 'any',
    keywords: ['ผัดซีอิ๊ว', 'pad see ew'],
    primaryTh: 'ผัดซีอิ๊วเส้นใหญ่หอมกระทะ ใส่ไข่กับคะน้าแน่นๆ เติมแรงได้ดีเลยค่ะ 🥡',
    secondaryTh: 'จิบน้ำเปล่าหรือชาไม่หวานตาม จะช่วยให้สดชื่นและไม่เลี่ยนตอนบ่ายนะคะ',
    primaryEn: 'Wok-charred Pad See Ew noodles with egg and crisp greens 🥡',
    secondaryEn: 'Follow with plain water or unsweetened tea to stay refreshed.',
  },
  {
    id: 'braised-pork-soup',
    labelTh: 'เกาเหลาหมูตุ๋นข้าวสวย',
    labelEn: 'Braised Pork Clear Soup & Rice',
    emoji: '🍲',
    weatherTag: 'rainy',
    keywords: ['เกาเหลา', 'หมูตุ๋น', 'ต้มเลือดหมู', 'braised pork soup'],
    primaryTh: 'เกาเหลาหมูตุ๋นหรือต้มเลือดหมูผักจิงจูฉ่ายกับข้าวสวยร้อนๆ อุ่นใจมากค่ะ 🍲',
    secondaryTh: 'น้ำซุปร้อนๆ ช่วยผ่อนคลายความล้าจากการทำงานช่วงเช้าได้ดีเลยนะ',
    primaryEn: 'Herbal braised pork clear soup with steamed jasmine rice — deeply comforting 🍲',
    secondaryEn: 'A warm broth helps melt away morning tension in minutes.',
  },
  {
    id: 'garlic-pork-rice',
    labelTh: 'ข้าวหมูทอดกระเทียมไข่ต้ม',
    labelEn: 'Garlic Pork Rice with Boiled Egg',
    emoji: '🧄',
    weatherTag: 'any',
    keywords: ['หมูกระเทียม', 'หมูทอดกระเทียม', 'garlic pork'],
    primaryTh: 'ข้าวหมูทอดกระเทียมพริกไทยหอมๆ คู่แตงกวาเย็นๆ และไข่ต้มสักฟองดีไหมคะ 🧄',
    secondaryTh: 'เพิ่มแตงกวาหรือมะเขือเทศสดคู่จาน ช่วยให้สดชื่นและได้ใยอาหารเพิ่มด้วยนะ',
    primaryEn: 'Fragrant garlic-pepper pork over rice with cool cucumber slices and boiled egg 🧄',
    secondaryEn: 'Fresh crunchy veggies on the side keep the plate bright and balanced.',
  },
  {
    id: 'kua-gai',
    labelTh: 'ก๋วยเตี๋ยวคั่วไก่',
    labelEn: 'Wok-Tossed Chicken Noodles',
    emoji: '🍳',
    weatherTag: 'any',
    keywords: ['คั่วไก่', 'ก๋วยเตี๋ยวคั่วไก่'],
    primaryTh: 'ก๋วยเตี๋ยวคั่วไก่หอมกลิ่นกระทะ รองผักกาดหอมกรอบๆ อร่อยไม่จำเจเลยค่ะ 🍳',
    secondaryTh: 'ทานคู่ซอสพริกนิดหน่อย แล้วอย่าลืมลุกยืดแขนยืดขาหลังมื้ออาหารนะ',
    primaryEn: 'Smoky wok-tossed rice noodles with chicken, egg, and crisp lettuce 🍳',
    secondaryEn: 'Do a quick shoulder stretch after lunch to reset for the afternoon.',
  },
  {
    id: 'kapi-rice',
    labelTh: 'ข้าวคลุกกะปิเครื่องครบ',
    labelEn: 'Shrimp Paste Fried Rice Platter',
    emoji: '🍛',
    weatherTag: 'hot',
    keywords: ['ข้าวคลุกกะปิ', 'กะปิ'],
    primaryTh: 'ข้าวคลุกกะปิเครื่องครบ มะม่วงเปรี้ยว หมูหวาน หอมแดง สดชื่นครบรสเลยค่ะ 🍛',
    secondaryTh: 'รสเปรี้ยวจากมะม่วงและมะนาวช่วยปลุกความกระปรี้กระเปร่าตอนกลางวันได้ดีมาก',
    primaryEn: 'Colorful shrimp-paste rice with sweet pork, green mango, and fresh shallots 🍛',
    secondaryEn: 'The bright tang of green mango and lime wakes up midday tastebuds.',
  },
  {
    id: 'tofu-soup-rice',
    labelTh: 'ต้มจืดเต้าหู้หมูสับข้าวสวย',
    labelEn: 'Tofu & Minced Pork Clear Soup with Rice',
    emoji: '🥣',
    weatherTag: 'rainy',
    keywords: ['ต้มจืด', 'แกงจืด', 'เต้าหู้หมูสับ', 'tofu soup'],
    primaryTh: 'แกงจืดเต้าหู้ไข่หมูสับสาหร่ายกับข้าวสวยร้อนๆ เรียบง่ายแต่อบอุ่นหัวใจค่ะ 🥣',
    secondaryTh: 'มื้อเบาๆ สบายท้องแบบนี้เหมาะกับวันที่อยากดูแลร่างกายแบบอ่อนโยนมากเลย',
    primaryEn: 'Silky egg tofu & seaweed clear soup with steamed rice — gentle and nourishing 🥣',
    secondaryEn: 'A simple, soothing bowl is perfect when you want to care kindly for your body.',
  },
  {
    id: 'crab-fried-rice',
    labelTh: 'ข้าวผัดไข่หอมๆ หรือข้าวผัดปู',
    labelEn: 'Classic Egg or Crab Fried Rice',
    emoji: '🦀',
    weatherTag: 'any',
    keywords: ['ข้าวผัด', 'ข้าวผัดปู', 'ข้าวผัดไข่', 'fried rice'],
    primaryTh: 'ข้าวผัดปูหรือข้าวผัดไข่หอมๆ บีบมะนาวสดนิดๆ ทานง่ายถูกใจทุกวันค่ะ 🦀',
    secondaryTh: 'ทานเสร็จแล้วพักหายใจเบาๆ สัก 2 นาทีก่อนลุยช่วงบ่ายต่อนะ',
    primaryEn: 'Fragrant egg or crab fried rice with a squeeze of fresh lime 🦀',
    secondaryEn: 'Take two calm minutes after eating before jumping back into tasks.',
  },
];

function formatThaiCatName(rawName: string): string {
  const trimmed = rawName.trim();
  if (!trimmed) return 'น้องแมว';
  return trimmed.startsWith('น้อง') ? trimmed : `น้อง${trimmed}`;
}

function pickCatName(
  cats: CompanionCat[],
  seed: number,
  tick: number,
  isEn: boolean
): { display: string; hasRealCat: boolean } {
  const valid = cats.filter((c) => c.unlocked && !c.isRunaway && !c.archivedRetired && c.name?.trim());
  if (valid.length === 0) {
    return { display: isEn ? 'your cats' : 'น้องแมว', hasRealCat: false };
  }
  const chosen = valid[(seed + tick) % valid.length];
  return {
    display: isEn ? chosen.name.trim() : formatThaiCatName(chosen.name),
    hasRealCat: true,
  };
}

function pickGoalTitle(
  unloggedActiveGoals: Goal[],
  activeGoals: Goal[],
  seed: number,
  tick: number
): string | null {
  const pool = unloggedActiveGoals.length > 0 ? unloggedActiveGoals : activeGoals;
  if (pool.length === 0) return null;
  const chosen = pool[(seed + tick) % pool.length];
  return chosen?.title?.trim() || null;
}

function describeWeatherShort(
  weather: WeatherSnapshot | null | undefined,
  isEn: boolean
): {
  phrase: string;
  isHot: boolean;
  isRainy: boolean;
  isCool: boolean;
  hasWeather: boolean;
} {
  if (!weather || typeof weather.temperatureC !== 'number') {
    return { phrase: '', isHot: false, isRainy: false, isCool: false, hasWeather: false };
  }
  const cond = formatWeatherConditionDisplay(weather, isEn);
  const temp = Math.round(weather.temperatureC);
  const isHot = temp >= 33;
  const isCool = temp <= 24;
  const isRainy = /ฝน|พายุ|rain|shower|storm|drizzle/i.test(
    `${weather.conditionTh || ''} ${weather.conditionEn || ''}`
  );
  const phrase = isEn ? `${cond} (${temp}°C)` : `${cond} ${temp}°C`;
  return { phrase, isHot, isRainy, isCool, hasWeather: true };
}

/**
 * 1. Lunch recommender: learns from real meal history (deduplicated, concise),
 * merges with 18 curated menus, avoids yesterday's & today's meals,
 * rotates deterministically by dateKey + user shuffle tick.
 */
export function getLunchPromptReply(ctx: LunchPromptContext): QuickPromptReply {
  const { entries, todayKey, yesterdayKey, tick, isEn, weather, unlockedCats } = ctx;
  const { items: historyItems, recentKeys, recentLabels } = extractMealHistory(
    entries,
    todayKey,
    yesterdayKey
  );
  const weatherInfo = describeWeatherShort(weather, isEn);
  const baseSeed = hashSeed(`${todayKey}::midday_lunch`);
  const catPick = pickCatName(unlockedCats, baseSeed, tick, isEn);

  // Filter out history dishes eaten yesterday or today
  const eligibleHistory = historyItems.filter((item) => !item.eatenRecently);

  // Prefer dishes not eaten in a while (>= 3 days), shuffled deterministically by dateKey
  const olderHistory = seededShuffle(
    eligibleHistory.filter((i) => i.daysSince >= 3),
    hashSeed(`${todayKey}::lunch_hist_old`)
  );
  const midHistory = seededShuffle(
    eligibleHistory.filter((i) => i.daysSince < 3),
    hashSeed(`${todayKey}::lunch_hist_mid`)
  );
  const orderedHistory = [...olderHistory, ...midHistory];

  // Collect keys & lowercase names of all history items to avoid duplicating base menus
  const historyKeys = new Set(historyItems.map((h) => h.key));
  const historyLowerLabels = historyItems.map((h) => h.label.toLowerCase());

  const matchesAnyLabel = (keywords: string[], labels: string[], keysSet: Set<string>): boolean => {
    for (const kw of keywords) {
      const kwNorm = normalizeDishKey(kw);
      if (keysSet.has(kwNorm)) return true;
      const kwLower = kw.toLowerCase();
      if (labels.some((lbl) => lbl.includes(kwLower) || kwLower.includes(lbl))) {
        return true;
      }
    }
    return false;
  };

  // Exclude base menus eaten yesterday/today or already covered by user history
  const eligibleBase = BASE_LUNCH_MENUS.filter((m) => {
    if (matchesAnyLabel(m.keywords, recentLabels, recentKeys)) return false;
    if (matchesAnyLabel(m.keywords, historyLowerLabels, historyKeys)) return false;
    return true;
  });

  // Sort base menus so weather-matched menus get a gentle priority, still deterministically shuffled per dateKey
  const weatherPreferredBase = eligibleBase.filter(
    (m) =>
      (weatherInfo.isHot && m.weatherTag === 'hot') ||
      (weatherInfo.isRainy && m.weatherTag === 'rainy')
  );
  const otherBase = eligibleBase.filter((m) => !weatherPreferredBase.includes(m));
  const orderedBase = [
    ...seededShuffle(weatherPreferredBase, hashSeed(`${todayKey}::lunch_base_w`)),
    ...seededShuffle(otherBase, hashSeed(`${todayKey}::lunch_base_o`)),
  ];

  // Interleave user meal history and base menus (H, B, H, B, ...) so user's real history feels vivid & varied
  type LunchCandidate =
    | { kind: 'history'; item: ExtractedMealItem }
    | { kind: 'base'; item: BaseLunchMenu };

  const deck: LunchCandidate[] = [];
  let hi = 0;
  let bi = 0;
  while (hi < orderedHistory.length || bi < orderedBase.length) {
    if (hi < orderedHistory.length) {
      deck.push({ kind: 'history', item: orderedHistory[hi++] });
    }
    if (bi < orderedBase.length) {
      deck.push({ kind: 'base', item: orderedBase[bi++] });
    }
  }

  // Fallback safety if somehow everything was filtered out
  if (deck.length === 0) {
    const fallbackShuffled = seededShuffle(BASE_LUNCH_MENUS, baseSeed);
    for (const item of fallbackShuffled) {
      deck.push({ kind: 'base', item });
    }
  }

  const chosen = deck[Math.abs(tick) % deck.length];

  if (chosen.kind === 'history') {
    const dish = chosen.item;
    const daysTextTh =
      dish.daysSince >= 14
        ? `ไม่ได้จดมา ${dish.daysSince} วันแล้ว`
        : dish.daysSince >= 4
        ? `บันทึกล่าสุดเมื่อ ${dish.daysSince} วันที่แล้ว`
        : 'เป็นเมนูที่คุณเคยบันทึกไว้';
    const daysTextEn =
      dish.daysSince >= 4
        ? `Last logged ${dish.daysSince} days ago`
        : 'From your past meal log';

    const secondaryExtraTh = weatherInfo.isHot
      ? `อากาศร้อน (${weatherInfo.phrase}) อย่าลืมจิบน้ำเย็นตามให้สดชื่นนะคะ`
      : weatherInfo.isRainy
      ? `ข้างนอก${weatherInfo.phrase} ทานอุ่นๆ ให้สบายท้องนะ ${catPick.display}คอยเชียร์อยู่`
      : 'ทานเสร็จแล้วพักสายตาสัก 5 นาทีและดื่มน้ำเปล่าตามให้สดชื่นนะคะ';

    const secondaryExtraEn = weatherInfo.isHot
      ? `It's warm (${weatherInfo.phrase}), so remember to pair it with plenty of water.`
      : weatherInfo.isRainy
      ? `With ${weatherInfo.phrase} outside, enjoy a cozy unhurried lunch.`
      : 'Rest your eyes for 5 minutes after eating and sip a glass of water.';

    if (isEn) {
      return {
        primary: `Missing "${dish.label}"? You haven't logged it in a while — how about having it for lunch today? 🍽️`,
        secondary: `${daysTextEn} · ${secondaryExtraEn}`,
      };
    }

    return {
      primary:
        dish.daysSince >= 4
          ? `คิดถึง "${dish.label}" ไหมคะ? ไม่ได้จดเมนูนี้นานแล้วนะ มื้อนี้ลองจัดเลยไหม 🍽️`
          : `คิดถึง "${dish.label}" ไหมคะ? เมนูอร่อยที่เคยจดไว้ มื้อนี้ลองจัดอีกสักรอบไหม 🍽️`,
      secondary: `${daysTextTh} · ${secondaryExtraTh}`,
    };
  }

  const menu = chosen.item;
  if (isEn) {
    const weatherLead =
      weatherInfo.isHot && menu.weatherTag === 'hot'
        ? `Since it's ${weatherInfo.phrase}: `
        : weatherInfo.isRainy && menu.weatherTag === 'rainy'
        ? `On a ${weatherInfo.phrase} day: `
        : '';
    return {
      primary: `${weatherLead}${menu.primaryEn}`,
      secondary: menu.secondaryEn,
    };
  }

  const weatherLeadTh =
    weatherInfo.isHot && menu.weatherTag === 'hot'
      ? `อากาศร้อน (${weatherInfo.phrase}) แบบนี้ `
      : weatherInfo.isRainy && menu.weatherTag === 'rainy'
      ? `อากาศ${weatherInfo.phrase}แบบนี้ `
      : '';

  return {
    primary: `${weatherLeadTh}${menu.primaryTh}`,
    secondary: menu.secondaryTh,
  };
}

/**
 * 2. Morning Boost (14 rich, context-aware variants)
 */
export function getMorningBoostReply(ctx: DynamicQuickPromptContext): QuickPromptReply {
  const seed = hashSeed(`${ctx.todayKey}::morning_boost`);
  const cat = pickCatName(ctx.unlockedCats, seed, ctx.tick, ctx.isEn);
  const goal = pickGoalTitle(ctx.unloggedActiveGoals, ctx.activeGoals, seed, ctx.tick);
  const w = describeWeatherShort(ctx.weather, ctx.isEn);
  const { addressTh, addressEn } = ctx;

  const thPool: QuickPromptReply[] = [
    {
      primary: `เช้านี้แค่${addressTh}ค่อยๆ เดินทีละก้าวเล็กๆ ก็เก่งมากแล้วนะคะ ☀️`,
      secondary: `${cat.display}กับพี่สาวคอยเชียร์อยู่ข้างๆ เสมอ เริ่มจากจิบน้ำเปล่าแล้วค่อยขยับแบบสบายใจนะ`,
    },
    {
      primary: `เริ่มต้นวันใหม่ด้วยใจอ่อนโยนนะ ${cat.display}เพิ่งบิดขี้เกียจส่งพลังให้${addressTh}ด้วย 🐾`,
      secondary: goal
        ? `วันนี้ไม่ต้องเร่งทั้งหมด แค่แวะทำ "${goal}" สักนิดเดียวก็นับเป็นชัยชนะเล็กๆ แล้วค่ะ`
        : 'เรื่องเล็กๆ ที่ทำสำเร็จวันนี้มีค่ามากเสมอ ทำเท่าที่ไหวก็เพียงพอแล้วค่ะ',
    },
    {
      primary: w.hasWeather
        ? `เช้านี้ข้างนอก${w.phrase} ดูแลร่างกายให้สบายตัวก่อนเริ่มวันนะ 🌤️`
        : `ถ้าเช้านี้ยังตื่นไม่เต็มตา ลองยืดไหล่และหายใจลึกๆ สัก 3 ครั้งก่อนนะ 🌿`,
      secondary: w.isHot
        ? 'อากาศค่อนข้างร้อน อย่าลืมจิบน้ำบ่อยๆ และพักในที่ร่มเย็นระหว่างวันด้วยนะคะ'
        : w.isRainy
        ? 'วันฝนโปรยแบบนี้ค่อยๆ ไปตามจังหวะนุ่มๆ พกร่มและดูแลตัวเองให้อุ่นไว้นะคะ'
        : 'เลือกทำแค่เรื่องที่สำคัญที่สุด 1 อย่างก่อน ส่วนที่เหลือปล่อยไหลตามจังหวะสบายๆ ได้เลย',
    },
    {
      primary: `ความสม่ำเสมอไม่ได้แปลว่าต้องสมบูรณ์แบบทุกวัน แปลว่ากลับมาดูแลใจตัวเองได้เสมอ ✨`,
      secondary: `แค่เปิดสมุดมาทักทายพี่สาวกับ${cat.display}เช้านี้ ก็แสดงว่า${addressTh}ใส่ใจตัวเองมากแล้วค่ะ`,
    },
    {
      primary: goal
        ? `วันนี้ลองมอง "${goal}" เป็นของขวัญชิ้นเล็กที่ทำให้ตัวเอง ไม่ใช่ภาระนะ 🎁`
        : `วันใหม่คือหน้ากระดาษสะอาดๆ ที่${addressTh}เขียนจังหวะของตัวเองได้เสมอ 📖`,
      secondary: `ทำได้นิดเดียวก็เก่งแล้วค่ะ เดี๋ยว${cat.display}รอปรบอุ้งเท้าให้อยู่ตรงนี้นะ`,
    },
    {
      primary: `ไม่ว่าเมื่อวานจะเหนื่อยแค่ไหน เช้านี้เราเริ่มนับหนึ่งใหม่แบบเบาๆ กันได้เสมอ 🌅`,
      secondary: 'ปล่อยความกังวลของเมื่อวานวางไว้ข้างหลัง แล้วพกแค่ความใจดีกับตัวเองไปในวันนี้นะคะ',
    },
    {
      primary: `ยิ้มให้ตัวเองในกระจกนิดหนึ่งก่อนออกจากบ้านหรือเปิดคอมนะคะ ${addressTh} 😊`,
      secondary: w.hasWeather
        ? `วันนี้อากาศ${w.phrase} ขอให้เป็นวันที่อ่อนโยนกับพลังใจของคุณนะ`
        : 'ขอให้เช้านี้มีแต่จังหวะดีๆ และเรื่องเล็กๆ ที่ทำให้ใจฟูเข้ามาหานะคะ',
    },
    {
      primary: `พลังงานของแต่ละวันไม่เท่ากัน วันไหนมีน้อยก็ใช้เท่าที่มี ไม่ต้องฝืนเกินกำลังนะ 🍃`,
      secondary: `แม้แต่วันที่เดินช้าลง ${cat.display}ก็ยังรักและอยู่เป็นเพื่อน${addressTh}เหมือนเดิมค่ะ`,
    },
    {
      primary: `ลองตั้งเจตนาเบาๆ เช้านี้ดูไหม: "วันนี้ฉันจะใจดีกับตัวเองให้มากกว่าเมื่อวาน" 💛`,
      secondary: goal
        ? `ถ้ามีจังหวะว่าง ค่อยแวะเก็บ "${goal}" ทีละนิดแบบไม่กดดันนะคะ`
        : 'เรื่องไหนรีบค่อยทำ เรื่องไหนรอได้ก็อนุญาตให้ตัวเองพักหายใจก่อนนะ',
    },
    {
      primary: `จิบน้ำอุ่นๆ สักแก้ว ยืดแขนขึ้นฟ้าให้สุด แล้วปล่อยไหล่ลงช้าๆ พร้อมเริ่มเช้าดีๆ ค่ะ 💧`,
      secondary: 'ร่างกายที่ได้ยืดเส้นตอนเช้าจะช่วยให้สมองโล่งและอารมณ์นิ่งขึ้นเยอะเลยนะ',
    },
    {
      primary: `เก่งมากเลยที่ตื่นมาดูแลเช้านี้ของตัวเอง ${cat.display}ยังอยากอ้อนเป็นรางวัลเลย 🐱`,
      secondary: 'ไม่ต้องรอให้ถึงเส้นชัยใหญ่ๆ ค่อยภูมิใจ แค่เริ่มขยับเช้านี้ก็ควรได้คำชมแล้วค่ะ',
    },
    {
      primary: `ถ้ามีหลายอย่างในหัว ลองหยิบออกมาวางบนสมุดทีละข้อ ใจจะเบาลงทันทีเลยค่ะ 📝`,
      secondary: w.hasWeather
        ? `เช้านี้${w.phrase} ค่อยๆ จัดการทีละอย่างแล้วอย่าลืมพักสายตาระหว่างวันนะ`
        : 'ทำทีละเรื่องอย่างมีสติ จะเหนื่อยน้อยกว่าทำหลายอย่างพร้อมกันเยอะเลยค่ะ',
    },
    {
      primary: `เชื่อไหมว่าก้าวเล็กๆ ที่ทำตอนเช้า มักจะส่งพลังดีๆ ไปจนถึงตอนเย็นเลยนะ 🌱`,
      secondary: goal
        ? `ลองเริ่มจากก้าวที่ง่ายที่สุดของ "${goal}" แค่ 2–3 นาทีก็พอให้โมเมนตัมหมุนแล้วค่ะ`
        : 'ลองเริ่มจากเรื่องที่ใช้เวลาไม่เกิน 5 นาที จะช่วยให้รู้สึกสดชื่นและมั่นใจขึ้นทันทีเลย',
    },
    {
      primary: `ขอให้วันนี้เป็นวันที่${addressTh}ได้หัวเราะเบาๆ และได้ทานของอร่อยสักมื้อนะคะ 🍀`,
      secondary: `ถ้าช่วงไหนเหนื่อย แวะกลับมาพักคุยกับพี่สาวและ${cat.display}ได้ตลอดเวลาเลยนะ`,
    },
  ];

  const enPool: QuickPromptReply[] = [
    {
      primary: `One gentle step this morning is already more than enough, ${addressEn} ☀️`,
      secondary: `${cat.display} and I are cheering beside you — sip some water and start with the lightest task.`,
    },
    {
      primary: `Begin gently today — ${cat.display} just stretched and sent warm energy your way 🐾`,
      secondary: goal
        ? `Even a tiny check-in on "${goal}" counts as a lovely morning win.`
        : 'Small acts of self-care carry more weight than rushing ever could.',
    },
    {
      primary: w.hasWeather
        ? `Outside it's ${w.phrase} — dress comfortably and pace your morning kindly 🌤️`
        : `Still waking up? Roll your shoulders back and take 3 slow breaths first 🌿`,
      secondary: w.isHot
        ? 'Stay hydrated in the heat and keep your pace cool and steady today.'
        : w.isRainy
        ? 'Rainy skies invite a slower rhythm — keep cozy and be extra gentle with yourself.'
        : 'Pick just one meaningful thing first and let the rest unfold naturally.',
    },
    {
      primary: `Consistency isn't perfection — it's warmly returning to care for yourself ✨`,
      secondary: `Checking in with ${cat.display} this morning already shows how much you care.`,
    },
    {
      primary: goal
        ? `Treat "${goal}" like a small gift to yourself today, not a chore 🎁`
        : `Today is a clean page — you get to set your own gentle rhythm 📖`,
      secondary: `Even two minutes of effort deserves a proud smile from you and ${cat.display}.`,
    },
    {
      primary: `No matter how heavy yesterday felt, this morning lets you begin fresh 🌅`,
      secondary: 'Leave yesterday’s tension behind and carry only kindness into today.',
    },
    {
      primary: `Give yourself a quiet smile before opening your tasks today, ${addressEn} 😊`,
      secondary: w.hasWeather
        ? `With ${w.phrase} today, may your hours feel unhurried and kind.`
        : 'May small moments of ease and delight find you throughout the day.',
    },
    {
      primary: `Energy ebbs and flows — honoring a low-energy morning is wisdom, not weakness 🍃`,
      secondary: `Even on slower days, ${cat.display} is happily curled up right beside you.`,
    },
    {
      primary: `Try a soft morning intention: "Today I will speak to myself like a good friend" 💛`,
      secondary: goal
        ? `Whenever you're ready, nudge "${goal}" forward at your own comfortable pace.`
        : 'Tackle what matters, pause when you need, and let the rest wait calmly.',
    },
    {
      primary: `Drink a glass of water, stretch your arms up high, and exhale slowly 💧`,
      secondary: 'A 30-second physical reset clears morning fog faster than hurrying.',
    },
    {
      primary: `Proud of you for showing up this morning — ${cat.display} is already purring for you 🐱`,
      secondary: 'You don’t need a giant milestone to be worthy of encouragement today.',
    },
    {
      primary: `If your mind feels crowded, park one thought on paper so your shoulders drop 📝`,
      secondary: 'Single-tasking gently protects your energy far better than juggling everything.',
    },
  ];

  const pool = ctx.isEn ? enPool : thPool;
  const shuffled = seededShuffle(pool, seed);
  return shuffled[Math.abs(ctx.tick) % shuffled.length];
}

/**
 * 3. Midday 2-Min Calm Break (12 rich, context-aware variants)
 */
export function getMiddayBreatheReply(ctx: DynamicQuickPromptContext): QuickPromptReply {
  const seed = hashSeed(`${ctx.todayKey}::midday_breathe`);
  const cat = pickCatName(ctx.unlockedCats, seed, ctx.tick, ctx.isEn);
  const goal = pickGoalTitle(ctx.unloggedActiveGoals, ctx.activeGoals, seed, ctx.tick);
  const w = describeWeatherShort(ctx.weather, ctx.isEn);

  const thPool: QuickPromptReply[] = [
    {
      primary: 'พักใจ 2 นาที: หายใจเข้า 4 วิ · กลั้นเบาๆ 4 วิ · ผ่อนออกช้าๆ 6 วิ (ทำ 4 รอบ) 🌿',
      secondary: 'ปล่อยไหล่ที่เกร็งให้ตกลงมา คลายกราม แล้วพักสายตามองจุดไกลๆ นอกหน้าต่างสักครู่นะคะ',
    },
    {
      primary: 'กฎ 20-20-20 พักสายตา: มองไกลออกไป 20 ฟุต นาน 20 วินาที พร้อมจิบน้ำเย็นๆ 💧',
      secondary: 'ครึ่งวันเช้าผ่านไปแล้ว คุณทำได้ดีมากเลย ช่วงบ่ายค่อยๆ ไปต่อแบบไม่กดดันนะ',
    },
    {
      primary: 'ยืดคอบ่าไหล่เบาๆ: เอียงศีรษะซ้าย-ขวาข้างละ 15 วิ แล้วหมุนไหล่ไปด้านหลัง 5 รอบ 🧘',
      secondary: 'ให้ร่างกายได้รีเซ็ตสั้นๆ แค่ 2 นาที สมองจะโล่งขึ้นเยอะเลยค่ะ',
    },
    {
      primary: `หลับตาเบาๆ 30 วินาที แล้วนึกภาพเสียงกรนครืดๆ อุ่นๆ ของ${cat.display}ข้างๆ ตัว 🐾`,
      secondary: 'วางทุกเรื่องที่ยังค้างไว้ชั่วคราว อนุญาตให้ใจได้พักจริงจังสัก 2 นาทีนะคะ',
    },
    {
      primary: 'เทคนิค 5-4-3-2-1 ดึงใจกลับมาปัจจุบัน: มองรอบตัว 3 สิ่งที่สบายตา + ฟัง 2 เสียงเบาๆ 🍃',
      secondary: 'ช่วยให้ความคิดที่วิ่งวนช้าลง และกลับมาอยู่กับจังหวะลมหายใจของตัวเองค่ะ',
    },
    {
      primary: 'ถูฝ่ามือทั้งสองข้างให้อุ่น แล้วประคบเบาๆ บนเปลือกตาที่ปิดอยู่ 20 วินาที ✋✨',
      secondary: 'ความอุ่นจากฝ่ามือช่วยคลายความล้าของกล้ามเนื้อตาจากการจ้องจอได้ดีมากเลยนะ',
    },
    {
      primary: 'เช็ก 3 จุดเกร็งตอนนี้: คลายคิ้วที่ขมวด · ปล่อยลิ้นจากเพดานปาก · ลดไหล่ลง 1 นิ้ว 😌',
      secondary: 'สังเกตดูสิว่าแค่คลาย 3 จุดนี้ ลมหายใจก็ยาวและเบาขึ้นทันทีเลยค่ะ',
    },
    {
      primary: w.hasWeather
        ? `ลองมองออกไปข้างนอกสักครู่ วันนี้อากาศ${w.phrase} ให้สายตาได้พักจากแสงจอนะ 🌤️`
        : 'ลุกขึ้นยืนยืดหลังตรง 1 นาที แล้วค่อยๆ เดินไปเติมน้ำเปล่าสักแก้วค่ะ 🚶‍♀️',
      secondary: w.isHot
        ? 'อากาศร้อนทำให้ล้าไว จิบน้ำเปล่าช้าๆ 3 อึกให้ร่างกายสดชื่นขึ้นนะคะ'
        : 'การเปลี่ยนอิริยาบถสั้นๆ ช่วยกระตุ้นเลือดไหลเวียนและไล่อาการง่วงช่วงบ่ายได้ดีมาก',
    },
    {
      primary: 'หายใจแบบกล่อง (Box Breathing): เข้า 4 · ค้าง 4 · ออก 4 · พัก 4 ทำช้าๆ 3 รอบ 🟦',
      secondary: goal
        ? `พักให้ใจนิ่งก่อน แล้วช่วงบ่ายค่อยกลับมาลุย "${goal}" ต่อแบบสบายๆ นะคะ`
        : 'จังหวะสม่ำเสมอแบบนี้ช่วยให้ระบบประสาทผ่อนคลายลงเร็วมากเลยค่ะ',
    },
    {
      primary: 'ยืดข้อมือและนิ้วมือ: กางนิ้วให้สุด 5 วิ แล้วกำหลวมๆ สลับกัน 5 ครั้ง 🤲',
      secondary: 'ใครที่พิมพ์งานหรือจับมือถือทั้งเช้า ท่านี้ช่วยคลายตึงแขนและข้อมือได้ทันทีเลย',
    },
    {
      primary: 'ลองถอนหายใจแบบ Physiological Sigh: สูดเข้า 2 จังหวะติดกัน แล้วเป่าออกยาวๆ 3 ครั้ง 🌬️',
      secondary: 'เป็นวิธีลดความตึงเครียดที่เร็วที่สุดในธรรมชาติ ทำแค่ 3 ครั้งใจก็โล่งขึ้นแล้วค่ะ',
    },
    {
      primary: `พักดื่มน้ำเปล่าแบบมีสติ 3 อึก รับรู้ความเย็นที่ไหลผ่านลำคอช้าๆ 💧`,
      secondary: `ดูแลตัวเองวันละนิดแบบนี้ ${cat.display}ภูมิใจในตัวเธอมากเลยนะคะ`,
    },
  ];

  const enPool: QuickPromptReply[] = [
    {
      primary: '2-Min Reset: Inhale 4s · Hold 4s · Slow exhale 6s (repeat 4 times) 🌿',
      secondary: 'Drop your shoulders, unclench your jaw, and look softly at something far away.',
    },
    {
      primary: '20-20-20 Eye Break: Gaze 20 feet away for 20 seconds and take a sip of water 💧',
      secondary: 'You already made it halfway through the day — pace the afternoon kindly.',
    },
    {
      primary: 'Gentle Neck & Shoulder Stretch: Tilt left/right for 15s and roll shoulders back 5 times 🧘',
      secondary: 'Two quiet minutes is enough to clear midday mental clutter.',
    },
    {
      primary: `Close your eyes for 30 seconds and imagine ${cat.display} purring warmly nearby 🐾`,
      secondary: 'Give yourself full permission to pause — tasks can wait two calm minutes.',
    },
    {
      primary: 'Quick Grounding: Notice 3 calm things you can see and 2 gentle sounds around you 🍃',
      secondary: 'Bringing attention back to your senses quiets a racing midday mind.',
    },
    {
      primary: 'Warm Palm Eye Rest: Rub your palms together and cup them gently over closed eyes for 20s ✋✨',
      secondary: 'Warm darkness relaxes strained eye muscles right away.',
    },
    {
      primary: '3-Point Unclench: Soften your brow · drop your tongue from the roof of your mouth · lower your shoulders 😌',
      secondary: 'Notice how much easier your next breath feels right away.',
    },
    {
      primary: w.hasWeather
        ? `Glance outside for a moment (${w.phrase}) and let your eyes rest from screens 🌤️`
        : 'Stand up tall for 60 seconds and take a slow walk to refill your water glass 🚶‍♀️',
      secondary: 'A tiny shift in posture refreshes focus better than pushing through fatigue.',
    },
    {
      primary: 'Box Breathing: Inhale 4 · Hold 4 · Exhale 4 · Rest 4 (3 gentle cycles) 🟦',
      secondary: goal
        ? `Reset your calm first, then return to "${goal}" whenever you're ready.`
        : 'Steady breathing tells your nervous system that everything is safe.',
    },
    {
      primary: 'Wrist & Hand Release: Spread fingers wide for 5s, relax into a soft fist, repeat 5 times 🤲',
      secondary: 'Perfect midday relief if you have been typing or tapping all morning.',
    },
    {
      primary: 'Double-Inhale Sigh: Take two short inhales through your nose, then one long slow exhale (3x) 🌬️',
      secondary: 'One of the fastest natural resets to let afternoon tension melt away.',
    },
    {
      primary: `Take 3 slow, mindful sips of cool water without looking at any screen 💧`,
      secondary: `Little pauses like this keep both you and ${cat.display} smiling through the day.`,
    },
  ];

  const pool = ctx.isEn ? enPool : thPool;
  const shuffled = seededShuffle(pool, seed);
  return shuffled[Math.abs(ctx.tick) % shuffled.length];
}

/**
 * 4. Evening Unplug from Work (12 rich, context-aware variants; truthful to workUnfinishedCount)
 */
export function getEveningUnplugReply(ctx: DynamicQuickPromptContext): QuickPromptReply {
  const seed = hashSeed(`${ctx.todayKey}::evening_unplug`);
  const cat = pickCatName(ctx.unlockedCats, seed, ctx.tick, ctx.isEn);
  const goal = pickGoalTitle(ctx.unloggedActiveGoals, ctx.activeGoals, seed, ctx.tick);
  const w = describeWeatherShort(ctx.weather, ctx.isEn);
  const hasWorkLeft = ctx.workUnfinishedCount > 0;
  const count = ctx.workUnfinishedCount;

  const statusSuffixTh = hasWorkLeft
    ? ` (งานค้าง ${count} อย่างฝากไว้พรุ่งนี้ได้นะ)`
    : ' วันนี้ไม่มีงานค้างแล้ว เก่งมาก!';
  const statusSuffixEn = hasWorkLeft
    ? ` (${count} work item${count > 1 ? 's' : ''} can safely wait for tomorrow)`
    : ' — zero open work tasks left today!';

  const thPool: QuickPromptReply[] = [
    {
      primary: `ได้เวลาปิดโหมดทำงานแล้วนะคะ 🌆${statusSuffixTh}`,
      secondary: hasWorkLeft
        ? 'ลองเลื่อนงานที่ยังไม่จบไปพรุ่งนี้ในรายการด้านล่าง ปิดหน้าจองาน แล้วกลับมาเป็นเวลาส่วนตัวของเธอได้เลยค่ะ'
        : `ถอนหายใจยาวๆ เปลี่ยนชุดสบายๆ แล้วพักผ่อนกับ${cat.display}ให้เต็มที่นะคะ`,
    },
    {
      primary: `ปิดแท็บงาน ปิดแจ้งเตือน แล้วบอกตัวเองดังๆ ในใจว่า "วันนี้พอแค่นี้ก่อนนะ" 🔕`,
      secondary: hasWorkLeft
        ? `งานที่เหลืออีก ${count} อย่างจะยังมีพรุ่งนี้ให้ทำต่อ แต่เวลาพักเย็นนี้มีแค่คืนนี้นะคะ`
        : 'เธอทุ่มเทมาทั้งวันแล้ว อนุญาตให้สมองเข้าสู่โหมดพักผ่อนอย่างเต็มที่ได้เลย',
    },
    {
      primary: `พิธีปิดวันเล็กๆ: ล้างหน้าหรือล้างมือด้วยน้ำเย็น เพื่อส่งสัญญาณให้สมองรู้ว่าเลิกงานแล้ว 🫧`,
      secondary: `${cat.display}รอต้อนรับเธอกลับเข้าสู่เวลาพักใจอยู่ตรงนี้แล้วนะคะ`,
    },
    {
      primary: `เปลี่ยนจากชุดทำงานมาเป็นชุดอยู่บ้านนุ่มๆ คือปุ่มสวิตช์ปิดโหมดงานที่ดีที่สุดเลย 🛋️`,
      secondary: hasWorkLeft
        ? `จดงานค้าง ${count} ข้อไว้ในรายการด้านล่างแล้วปล่อยวางจากหัวได้เลย พรุ่งนี้ค่อยเปิดดูใหม่นะ`
        : 'เปิดเพลงเบาๆ หรือจิบเครื่องดื่มอุ่นๆ ให้ร่างกายค่อยๆ คลายความล้าลงค่ะ',
    },
    {
      primary: w.hasWeather
        ? `เย็นนี้อากาศ${w.phrase} ได้เวลาวางงานแล้วดูแลตัวเองให้สบายตัวแล้วค่ะ 🌇`
        : `พระอาทิตย์กำลังตกแล้ว ปล่อยความเร่งรีบของวันทำงานทิ้งไว้ตรงนี้เถอะนะ 🌇`,
      secondary: w.isRainy
        ? 'ถ้าฝนตกหรือรถติด ลองฟังเพลงโปรดหรือพอดแคสต์สบายๆ ระหว่างเดินทางกลับบ้านนะคะ'
        : 'เดินช้าลงอีกนิด สูดลมหายใจลึกๆ แล้วค่อยๆ กลับเข้าโหมดชีวิตส่วนตัวค่ะ',
    },
    {
      primary: `เก็บโต๊ะทำงานให้โล่ง 30 วินาที แล้วปิดฝาโน้ตบุ๊ก = สัญญาณเลิกงานอย่างเป็นทางการ ✨`,
      secondary: hasWorkLeft
        ? `ไม่ต้องหอบงานค้าง ${count} อย่างกลับไปคิดต่อในหัว ฝากไว้บนสมุดนี้ก่อนได้เลยค่ะ`
        : 'พรุ่งนี้เช้ากลับมาเห็นโต๊ะโล่งๆ จะยิ่งรู้สึกสดชื่นพร้อมเริ่มวันใหม่เลยนะ',
    },
    {
      primary: `วันนี้${ctx.addressTh}รับมือมาเยอะมากแล้ว ขอบคุณตัวเองสักคำก่อนเข้าโหมดพักผ่อนนะ 💛`,
      secondary: `กลับมาดูแลใจเบาๆ ${cat.display}ส่งเสียงเมี๊ยวๆ ชวนพักผ่อนแล้วค่ะ`,
    },
    {
      primary: `ลองวางมือถือโหมดงานห่างตัวสัก 15 นาที แล้วทานมื้อเย็นแบบไม่ต้องรีบร้อนดูไหมคะ 🍲`,
      secondary: 'การกินข้าวเย็นโดยไม่ไถแชทงานช่วยให้ร่างกายคลายความเครียดสะสมได้ดีมากเลย',
    },
    {
      primary: `งานไม่เคยหมดในวันเดียว แต่พลังใจต้องเติมใหม่ทุกเย็นนะคะ 🔋`,
      secondary: hasWorkLeft
        ? `ฝากงานที่เหลือ ${count} อย่างไว้พรุ่งนี้ได้อย่างสบายใจเลย เธอทำเต็มที่สำหรับวันนี้แล้ว`
        : 'วันนี้ปิดจ็อบได้เรียบร้อยสุดๆ เย็นนี้ให้รางวัลตัวเองด้วยการพักแบบไม่รู้สึกผิดนะ',
    },
    {
      primary: `ยืดเหยียดบ่าไหล่สัก 1 นาที เพื่อสลัดความตึงของวันทำงานออกจากร่างกาย 🧘‍♀️`,
      secondary: goal
        ? `ถ้ายังมีแรงเหลือเบาๆ ค่อยแวะเก็บ "${goal}" นิดหนึ่ง หรือพักยาวเลยก็ได้นะ`
        : 'อาบน้ำอุ่นๆ สักรอบจะช่วยให้ร่างกายรู้ว่าถึงเวลาพักผ่อนแล้วค่ะ',
    },
    {
      primary: `สลับโหมดจาก "ต้องทำให้เสร็จ" มาเป็น "แค่อยู่กับปัจจุบันให้สบายใจ" กันเถอะค่ะ 🌿`,
      secondary: `${cat.display}กำลังนอนขดรอเป็นเพื่อนช่วงเย็นอันแสนสงบของเธออยู่เลย`,
    },
    {
      primary: `ปิดสวิตช์ความกังวลเรื่องงานไว้ที่หน้าประตูบ้าน คืนนี้เป็นเวลาของ${ctx.addressTh}คนเดียวนะ 🏡`,
      secondary: hasWorkLeft
        ? `กดปัดเลื่อนงานค้าง ${count} รายการด้านล่างไปพรุ่งนี้ แล้วใจจะโล่งขึ้นทันทีค่ะ`
        : 'พักสายตา พักสมอง แล้วใช้เวลายามเย็นกับสิ่งที่ทำให้ใจอบอุ่นได้เลยค่ะ',
    },
  ];

  const enPool: QuickPromptReply[] = [
    {
      primary: `Time to close work mode 🌆${statusSuffixEn}`,
      secondary: hasWorkLeft
        ? 'Park open tasks in your Evening checklist below, close work tabs, and step into cozy rest.'
        : `Take a deep exhale, change into comfy clothes, and unwind with ${cat.display}.`,
    },
    {
      primary: `Close your work tabs, silence work pings, and say gently: "That is enough for today" 🔕`,
      secondary: hasWorkLeft
        ? `Those ${count} remaining items will still be there tomorrow — your evening rest is for tonight.`
        : 'You showed up fully today; let your mind clock out guilt-free.',
    },
    {
      primary: `Mini shutdown ritual: rinse your hands or face with cool water to mark the end of work 🫧`,
      secondary: `${cat.display} is waiting to welcome you back to your cozy personal time.`,
    },
    {
      primary: `Changing into soft home clothes is the fastest mental switch out of work mode 🛋️`,
      secondary: hasWorkLeft
        ? `Let the ${count} open work items sit safely on your list below so your brain can let go.`
        : 'Put on calm music or pour a warm drink and let the evening slow down.',
    },
    {
      primary: w.hasWeather
        ? `Evening weather is ${w.phrase} — step away from work and take gentle care of yourself 🌇`
        : `The workday is winding down — leave today's rush right here at the door 🌇`,
      secondary: 'Slow your pace, breathe deeply, and reclaim the evening as your own.',
    },
    {
      primary: `Tidy your desk for 30 seconds and close the laptop lid — officially off the clock ✨`,
      secondary: 'Tomorrow morning you will thank tonight’s you for leaving a calm workspace.',
    },
    {
      primary: `You handled a lot today, ${ctx.addressEn} — thank yourself once before unwinding 💛`,
      secondary: `${cat.display} is ready to curl up beside you for a peaceful evening.`,
    },
    {
      primary: `Try setting work chats out of reach for 15 minutes and enjoying dinner unhurriedly 🍲`,
      secondary: 'Eating without checking messages helps stress dissolve naturally.',
    },
    {
      primary: `Work never truly runs out, so protecting your evening recharge is essential 🔋`,
      secondary: hasWorkLeft
        ? `Snoozing ${count} open item${count > 1 ? 's' : ''} to tomorrow is smart pacing, not falling behind.`
        : 'All work tasks cleared — enjoy tonight with zero guilt.',
    },
    {
      primary: `Do a 60-second shoulder roll to shake off the posture of your workday 🧘‍♀️`,
      secondary: goal
        ? `If you feel up to it, a tiny touch on "${goal}" is great — otherwise pure rest wins.`
        : 'A warm shower soon will tell your body it is safe to relax.',
    },
    {
      primary: `Switch gears from "getting things done" to simply enjoying being here right now 🌿`,
      secondary: `${cat.display} is already modeling the art of cozy evening lounging.`,
    },
    {
      primary: `Leave work worries outside the door — tonight belongs wholly to you, ${ctx.addressEn} 🏡`,
      secondary: hasWorkLeft
        ? `Swipe those ${count} open tasks to tomorrow below and feel the immediate mental relief.`
        : 'Rest your eyes, soften your shoulders, and savor a gentle evening.',
    },
  ];

  const pool = ctx.isEn ? enPool : thPool;
  const shuffled = seededShuffle(pool, seed);
  return shuffled[Math.abs(ctx.tick) % shuffled.length];
}

/**
 * 5. Night Good Things / Gratitude Reflection (12 rich, context-aware variants; highlights real wins)
 */
export function getNightGoodThingsReply(ctx: DynamicQuickPromptContext): QuickPromptReply {
  const seed = hashSeed(`${ctx.todayKey}::night_good_things`);
  const cat = pickCatName(ctx.unlockedCats, seed, ctx.tick, ctx.isEn);
  const goal = pickGoalTitle(ctx.activeGoals, ctx.activeGoals, seed, ctx.tick);
  const w = describeWeatherShort(ctx.weather, ctx.isEn);
  const { addressTh, addressEn } = ctx;

  const highlightsTh: string[] = [];
  const highlightsEn: string[] = [];
  if (ctx.todayCompletedTasksCount > 0) {
    highlightsTh.push(`ทำเสร็จ ${ctx.todayCompletedTasksCount} งาน`);
    highlightsEn.push(
      `finished ${ctx.todayCompletedTasksCount} task${ctx.todayCompletedTasksCount > 1 ? 's' : ''}`
    );
  }
  if (ctx.completedGoalsTodayCount > 0) {
    highlightsTh.push(`เก็บเป้าหมายครบ ${ctx.completedGoalsTodayCount}/${ctx.activeGoals.length}`);
    highlightsEn.push(`hit ${ctx.completedGoalsTodayCount}/${ctx.activeGoals.length} goals`);
  }
  if (ctx.todayEntriesCount > 0) {
    highlightsTh.push(`จดบันทึกไว้ ${ctx.todayEntriesCount} เรื่อง`);
    highlightsEn.push(
      `wrote ${ctx.todayEntriesCount} journal note${ctx.todayEntriesCount > 1 ? 's' : ''}`
    );
  }

  const realWinTh = highlightsTh.length > 0 ? `วันนี้คุณ${highlightsTh.join(' · ')} ` : '';
  const realWinEn = highlightsEn.length > 0 ? `Today you ${highlightsEn.join(', ')}. ` : '';

  const thPool: QuickPromptReply[] = [
    {
      primary: realWinTh
        ? `${realWinTh}เก่งมากๆ เลยค่ะ 🌙✨`
        : `แค่${addressTh}ผ่านวันนี้มาได้และแวะมาดูแลใจก่อนนอน ก็เป็นเรื่องดีๆ ที่น่ารักมากแล้วค่ะ 🌙`,
      secondary:
        'ก่อนหลับลองนึกถึงเรื่องเล็กๆ อีก 1 อย่างที่ทำให้ยิ้มได้หรือรู้สึกอุ่นใจวันนี้ แล้วจดเก็บไว้ในไดอารี่ก่อนนอนได้นะ',
    },
    {
      primary: `ก่อนปิดไฟนอน มีโมเมนต์สั้นๆ ไหนของวันนี้ที่อยากเก็บใส่กล่องความทรงจำไหมคะ? 🕯️`,
      secondary: realWinTh
        ? `${realWinTh}— อย่าลืมชื่นชมตัวเองเบาๆ ก่อนห่มผ้านะ ${cat.display}คอยกล่อมนอนอยู่ตรงนี้`
        : `อาจเป็นแค่คำพูดดีๆ อาหารอร่อย หรือลมเย็นๆ ตอนเย็นก็ล้วนเป็นเรื่องดีๆ ของวันค่ะ`,
    },
    {
      primary: `ขอบคุณร่างกายที่พา${addressTh}เดินผ่านทุกชั่วโมงของวันนี้มาจนถึงเตียงนุ่มๆ นะ 🛏️💛`,
      secondary: `คืนนี้วางทุกอย่างลงก่อน ${cat.display}ห่มผ้าเป็นเพื่อนแล้ว ขอให้หลับลึกฝันดีนะคะ`,
    },
    {
      primary: `ลองหา "เรื่องดีๆ ชิ้นจิ๋ว" ของวันนี้ 1 อย่าง เช่น น้ำเย็นๆ แก้วนั้น หรือเพลงที่ฟังแล้วสบายใจ 🎵`,
      secondary: realWinTh
        ? `แถม${realWinTh}อีกด้วย ปิดวันได้งดงามมากเลยค่ะ`
        : 'การมองเห็นความสุขเล็กๆ ก่อนนอนช่วยให้สมองหลับสบายและตื่นมาสดใสขึ้นนะ',
    },
    {
      primary: realWinTh
        ? `ปรบมือให้ตัวเองก่อนนอนเลย: ${realWinTh}เก่งมากแล้วนะ! 👏🌙`
        : `วันธรรมดาที่ไม่มีเรื่องร้าย ก็เป็นวันที่อ่อนโยนและน่าขอบคุณมากแล้วค่ะ 🌿🌙`,
      secondary: 'จดความรู้สึกดีๆ สัก 1 บรรทัดลงไดอารี่ก่อนนอน ไว้กลับมาอ่านวันหลังจะยิ้มออกแน่นอน',
    },
    {
      primary: `วันนี้มีใครหรือเรื่องไหนที่ทำให้${addressTh}รู้สึกอุ่นใจขึ้นแม้แต่นิดเดียวไหมคะ? 💫`,
      secondary: `และอย่าลืมขอบคุณตัวเองด้วยนะ ที่กลับมาดูแลใจกับพี่สาวและ${cat.display}คืนนี้`,
    },
    {
      primary: w.hasWeather
        ? `คืนนี้อากาศ${w.phrase} ได้พักผ่อนในพื้นที่ปลอดภัยของตัวเองก็เป็นความสุขเรียบง่ายแล้วนะ 🌌`
        : `ความสุขก่อนนอนบางทีก็เรียบง่ายแค่หมอนนุ่มๆ ผ้าห่มอุ่นๆ และใจที่ค่อยๆ สงบลง 🌌`,
      secondary: realWinTh
        ? `${realWinTh}— วันนี้เธอทำหน้าที่ของตัวเองได้ดีมากแล้ว พักได้เต็มที่เลยค่ะ`
        : 'หายใจออกยาวๆ ปล่อยเรื่องค้างคาไว้ให้พรุ่งนี้จัดการ คืนนี้หลับให้สบายนะ',
    },
    {
      primary: goal
        ? `แม้แค่ได้คิดถึงหรือขยับเรื่อง "${goal}" ทีละนิด ก็คือการรักตัวเองในแบบที่น่ารักมากแล้วค่ะ 🌱`
        : `ทุกก้าวเล็กๆ ที่${addressTh}ทำเพื่อตัวเองวันนี้ กำลังค่อยๆ เติบโตอย่างเงียบๆ นะ 🌱`,
      secondary: `${cat.display}ส่งพลังกอดอุ่นๆ ให้ก่อนนอน ขอให้คืนนี้หลับสนิทตลอดคืนค่ะ`,
    },
    {
      primary: `ถ้าต้องตั้งชื่อตอนให้วันนี้เป็นชื่อหนังสั้นน่ารักๆ 1 ชื่อ ${addressTh}จะตั้งว่าอะไรดีคะ? 🎬🌙`,
      secondary: realWinTh
        ? `ไฮไลต์วันนี้มีทั้ง ${highlightsTh.join(' · ')} ด้วยนะ ลองจดชื่อตอนไว้ในไดอารี่สิ!`
        : 'ลองพิมพ์เก็บไว้สั้นๆ ด้านล่าง เก็บเป็นเรื่องราวเล็กๆ ของวันนี้นะคะ',
    },
    {
      primary: `ไม่ว่าวันนี้จะเต็มไปด้วยเรื่องวุ่นวายหรือเงียบสงบ เธอก็พามันผ่านมาได้อย่างเข้มแข็งแล้วค่ะ ⭐`,
      secondary: 'อนุญาตให้ตัวเองวางความคาดหวังทั้งหมดลงข้างหมอน แล้วพักผ่อนอย่างสบายใจนะ',
    },
    {
      primary: `คืนนี้ลองส่งคำชมให้ตัวเอง 1 ประโยคก่อนวางมือถือดูไหมคะ? 💬💛`,
      secondary: `เช่น "วันนี้ฉันอดทนเก่งมาก" หรือ "ดีใจที่ได้ทานของอร่อย" — ${cat.display}เห็นด้วยเต็มร้อยเลย!`,
    },
    {
      primary: `อีกหนึ่งวันที่ผ่านไปอย่างปลอดภัยและมี${cat.display}อยู่เคียงข้างในบ้านแมวหลังนี้ 🐾🌙`,
      secondary: realWinTh
        ? `บันทึกไว้เลยว่า${realWinTh}— ราตรีสวัสดิ์นะคะ ขอให้ตื่นมาพร้อมพลังสดใสพรุ่งนี้`
        : 'ปิดหน้าจอให้เร็วขึ้นอีกนิด ดื่มน้ำอุ่นจิบเล็กๆ แล้วนอนหลับฝันดีนะคะ',
    },
  ];

  const enPool: QuickPromptReply[] = [
    {
      primary: realWinEn
        ? `${realWinEn}Well done today 🌙✨`
        : `Simply making it through today kindly is already a good thing, ${addressEn} 🌙`,
      secondary:
        'Before sleeping, think of one small moment that brought warmth or a smile — you can save it in your Night Diary below.',
    },
    {
      primary: `Before lights out, is there one small moment from today worth keeping in your memory jar? 🕯️`,
      secondary: realWinEn
        ? `${realWinEn}Give yourself a soft pat on the back while ${cat.display} keeps you company.`
        : 'Even a warm drink, a kind word, or a quiet breeze counts as a real gift of the day.',
    },
    {
      primary: `Thank your body for carrying you through every hour of today all the way to bed 🛏️💛`,
      secondary: `Set everything down now — ${cat.display} is curled up nearby wishing you deep sleep.`,
    },
    {
      primary: `Spot one tiny good thing from today: a tasty bite, a song you loved, or a calm minute 🎵`,
      secondary: realWinEn
        ? `Plus ${realWinEn.toLowerCase()}What a thoughtful close to your day.`
        : 'Ending the night with one tiny gratitude helps your mind drift off peacefully.',
    },
    {
      primary: realWinEn
        ? `Quiet applause before sleep: ${realWinEn}👏🌙`
        : `An ordinary, peaceful day with no big storms is quietly wonderful in its own right 🌿🌙`,
      secondary: 'Jot one gentle sentence below so future-you can smile reading it back.',
    },
    {
      primary: `Was there a person or small detail that made you feel a little safer or warmer today? 💫`,
      secondary: `And thank yourself too for pausing to check in with ${cat.display} tonight.`,
    },
    {
      primary: w.hasWeather
        ? `Tonight it's ${w.phrase} — being cozy in your own safe space is a quiet blessing 🌌`
        : `Sometimes bedtime happiness is just a soft pillow, a warm blanket, and a slowing breath 🌌`,
      secondary: realWinEn
        ? `${realWinEn}You did plenty today — rest deeply now.`
        : 'Exhale slowly and hand tomorrow’s puzzles to tomorrow morning.',
    },
    {
      primary: goal
        ? `Even thinking of or taking a tiny step on "${goal}" is a lovely way of caring for yourself 🌱`
        : `Every small gentle choice you made today is quietly taking root 🌱`,
      secondary: `${cat.display} sends a warm goodnight purr — sleep soundly tonight.`,
    },
    {
      primary: `If today were a cozy short film, what sweet title would you give it, ${addressEn}? 🎬🌙`,
      secondary: 'Capture a one-line title in your Night Diary below before you close your eyes.',
    },
    {
      primary: `Whether today felt busy or quiet, you navigated it with quiet resilience ⭐`,
      secondary: 'Leave expectations beside your pillow and let yourself simply rest.',
    },
    {
      primary: `Whisper one kind compliment to yourself before putting down your phone tonight 💬💛`,
      secondary: `Something simple like "I handled today with care" — ${cat.display} wholeheartedly agrees!`,
    },
    {
      primary: `Another day safely lived, with ${cat.display} right beside you in this cozy cattery 🐾🌙`,
      secondary: realWinEn
        ? `${realWinEn}Goodnight — may tomorrow greet you gently.`
        : 'Dim the screen soon, relax your shoulders, and have the sweetest dreams.',
    },
  ];

  const pool = ctx.isEn ? enPool : thPool;
  const shuffled = seededShuffle(pool, seed);
  return shuffled[Math.abs(ctx.tick) % shuffled.length];
}

/**
 * Deterministically picks `count` Quick Prompt Chips for the given `dateKey` + `periodKey`
 * so the displayed chips stay completely stable throughout the same day while rotating daily.
 */
export function selectDailyQuickChips<T>(
  chips: readonly T[],
  dateKey: string,
  periodKey: string,
  count = 2
): T[] {
  if (chips.length <= count) return [...chips];
  const seed = hashSeed(`${dateKey}::daily_quick_chips::${periodKey}`);
  return seededShuffle(chips, seed).slice(0, count);
}

export interface MoodAwareQuickPromptContext {
  todayKey: string;
  tick: number;
  isEn: boolean;
  tone: EmotionalTone;
  addressTh: string;
  addressEn: string;
  weather?: WeatherSnapshot | null;
  unlockedCats: CompanionCat[];
  sleepMinutes?: number | null;
}

/**
 * 6. Morning Energy Check: references actual last-night sleep duration + encourages hydration,
 * modulated gently by the user's emotional tone (compassion / gentle / momentum).
 */
export function getMorningEnergyReply(ctx: MoodAwareQuickPromptContext): QuickPromptReply {
  const { sleepMinutes, isEn, tone, addressTh, addressEn, weather, todayKey, tick } = ctx;
  const w = describeWeatherShort(weather, isEn);
  const seed = hashSeed(`${todayKey}::morning_energy::${tone}`);
  const hasSleep = typeof sleepMinutes === 'number' && sleepMinutes > 0;
  const sleepLabel = hasSleep ? formatSleepDuration(sleepMinutes, isEn) : '';

  if (hasSleep && sleepMinutes < 360) {
    const thPool: QuickPromptReply[] = [
      {
        primary:
          tone === 'compassion'
            ? `เมื่อคืนนอนไป ${sleepLabel} พลังกายอาจยังไม่เต็มถัง — เริ่มเช้านี้ด้วยการจิบน้ำอุ่นๆ สัก 1 แก้วก่อนนะคะ 💧`
            : `เมื่อคืนได้พักไป ${sleepLabel} ค่อนข้างน้อยเลย ลองดื่มน้ำเปล่าช้าๆ 1 แก้วช่วยปลุกร่างกายแบบอ่อนโยนก่อนนะ 💧`,
        secondary:
          'วันนี้ลดความคาดหวังลงนิดหนึ่ง โฟกัสแค่เรื่องจำเป็นที่สุด แล้วถ้ามีจังหวะพักสายตาสัก 10 นาทีตอนบ่ายจะช่วยได้มากค่ะ',
      },
      {
        primary: `นอนน้อยนิดหนึ่ง (${sleepLabel}) ไม่ต้องฝืนเร่งตั้งแต่เช้านะ ${addressTh} เติมน้ำเปล่าให้ร่างกายชุ่มชื้นก่อนเลย 💧`,
        secondary: w.isHot
          ? `วันนี้อากาศ${w.phrase}ด้วย จิบน้ำเปล่าทีละนิดตลอดเช้าและเลี่ยงแดดแรงๆ นะคะ`
          : 'ยืดไหล่เบาๆ หายใจเข้าออกลึกๆ แล้วค่อยๆ เดินตามจังหวะที่สบายใจที่สุดของวันนี้นะ',
      },
    ];
    const enPool: QuickPromptReply[] = [
      {
        primary:
          tone === 'compassion'
            ? `You got ${sleepLabel} of sleep last night, so your battery may feel low — start gently with a full glass of water 💧`
            : `With ${sleepLabel} of rest last night, wake your body up softly with a tall glass of water first 💧`,
        secondary:
          'Keep today light on pressure, prioritize just the essentials, and sneak in a 10-minute afternoon rest if you can.',
      },
      {
        primary: `Short sleep (${sleepLabel}) calls for extra kindness, ${addressEn} — hydrate first before rushing into tasks 💧`,
        secondary: w.isHot
          ? `It's ${w.phrase} today too, so keep sipping water steadily through the morning.`
          : 'Roll your shoulders gently, take three calm breaths, and honor a softer pace today.',
      },
    ];
    const pool = isEn ? enPool : thPool;
    return seededShuffle(pool, seed)[Math.abs(tick) % pool.length];
  }

  if (hasSleep && sleepMinutes < 420) {
    const thPool: QuickPromptReply[] = [
      {
        primary:
          tone === 'momentum'
            ? `เมื่อคืนนอนไป ${sleepLabel} กำลังพอไปได้สวย! เติมน้ำเปล่า 1 แก้วใหญ่ให้สมองตื่นเต็มที่กันค่ะ 💧`
            : `เมื่อคืนได้พักไป ${sleepLabel} ถือว่าพอมีแรงเลย ลองดื่มน้ำเปล่า 1 แก้วแล้วยืดเส้นเบาๆ สัก 1 นาทีนะคะ 💧`,
        secondary:
          tone === 'compassion'
            ? 'ถ้ายังมีอาการงัวเงียหรือล้าอยู่ ค่อยๆ อุ่นเครื่องทีละนิด ไม่ต้องกดดันตัวเองนะ'
            : 'น้ำเปล่าแก้วแรกของวันช่วยให้เลือดไหลเวียนดีและลดอาการง่วงช่วงสายได้เยอะเลยค่ะ',
      },
      {
        primary: `เช็กพลังกายเช้านี้: นอนไป ${sleepLabel} แล้ว อย่าลืมเติมน้ำให้ร่างกายสักแก้วก่อนเปิดงานนะคะ 💧`,
        secondary: w.hasWeather
          ? `ข้างนอก${w.phrase} ดูแลความชุ่มชื้นและรับแสงธรรมชาติสั้นๆ จะช่วยให้สดชื่นขึ้นไวมากค่ะ`
          : 'เปิดม่านรับแสงเช้าและจิบน้ำช้าๆ สักครู่ ร่างกายจะค่อยๆ ตื่นอย่างสดใสเลยนะ',
      },
    ];
    const enPool: QuickPromptReply[] = [
      {
        primary:
          tone === 'momentum'
            ? `You logged ${sleepLabel} of sleep — solid footing! Drink a big glass of water to wake your focus up 💧`
            : `You rested ${sleepLabel} last night — pair it with a fresh glass of water and a 1-minute stretch 💧`,
        secondary:
          tone === 'compassion'
            ? 'If you still feel a bit sluggish, warm up slowly with zero pressure.'
            : 'Your first glass of water boosts circulation and keeps mid-morning fatigue away.',
      },
      {
        primary: `Morning energy check: ${sleepLabel} of sleep logged — hydrate with a glass of water before diving in 💧`,
        secondary: w.hasWeather
          ? `Outside it's ${w.phrase} — a bit of daylight and steady sips of water will refresh you fast.`
          : 'Let in some natural morning light while sipping slowly to help your body wake gently.',
      },
    ];
    const pool = isEn ? enPool : thPool;
    return seededShuffle(pool, seed)[Math.abs(tick) % pool.length];
  }

  if (hasSleep) {
    const thPool: QuickPromptReply[] = [
      {
        primary:
          tone === 'compassion'
            ? `เมื่อคืนได้นอนเต็มอิ่ม ${sleepLabel} เลยนะ! แม้ใจอาจยังล้าอยู่บ้าง ลองจิบน้ำเปล่าช้าๆ ปลุกความสดชื่นกันค่ะ 💧`
            : `ว้าว เมื่อคืนนอนเต็มอิ่มถึง ${sleepLabel}! เติมน้ำเปล่าอีก 1 แก้วใหญ่ พลังเช้านี้พร้อมสุดๆ เลยค่ะ 💧✨`,
        secondary: w.isHot
          ? `วันนี้อากาศ${w.phrase} พกน้ำเปล่าไว้ใกล้มือจะได้คงความสดชื่นไปตลอดทั้งวันนะ`
          : 'ร่างกายได้ชาร์จแบตมาดีแล้ว ลองขยับยืดแขนเบาๆ แล้วเริ่มต้นวันด้วยรอยยิ้มได้เลยค่ะ',
      },
      {
        primary: `เช็กพลังกายเช้านี้: แบตการนอนเต็มสวย (${sleepLabel}) เติมน้ำเปล่าอีกแก้วก็พร้อมลุยแบบสบายใจแล้วค่ะ 💧`,
        secondary:
          tone === 'momentum'
            ? 'ใช้ความสดชื่นช่วงเช้ากับงานสำคัญสัก 1 อย่าง จะลื่นไหลและเสร็จไวมากเลยนะ'
            : 'ค่อยๆ ประคองพลังดีๆ นี้ไปทั้งวัน อย่าลืมพักจิบน้ำระหว่างชั่วโมงด้วยนะคะ',
      },
    ];
    const enPool: QuickPromptReply[] = [
      {
        primary:
          tone === 'compassion'
            ? `You got a nourishing ${sleepLabel} of sleep! Even if your mind feels tender, a cool glass of water will gently refresh you 💧`
            : `Lovely rest — ${sleepLabel} of sleep! Top it off with a crisp glass of water to lock in that fresh morning energy 💧✨`,
        secondary: w.isHot
          ? `Since it's ${w.phrase} today, keep water nearby so your energy stays steady.`
          : 'Your body recharged nicely — stretch your arms up and enjoy an unhurried start.',
      },
      {
        primary: `Morning check-in: sleep battery looks great (${sleepLabel}) — hydrate now to keep your mind clear 💧`,
        secondary:
          tone === 'momentum'
            ? 'Channel this crisp morning clarity into one meaningful task while energy is high.'
            : 'Pace this good energy kindly and remember to sip water every hour or two.',
      },
    ];
    const pool = isEn ? enPool : thPool;
    return seededShuffle(pool, seed)[Math.abs(tick) % pool.length];
  }

  // No sleep logged yet
  const thNoSleep: QuickPromptReply[] = [
    {
      primary:
        tone === 'compassion'
          ? `เช้านี้ยังไม่ได้จดชั่วโมงนอนเลย เมื่อคืนหลับสบายไหมคะ ${addressTh}? ลองจิบน้ำเปล่าช้าๆ สัก 1 แก้วเติมพลังก่อนนะ 💧`
          : `ยังไม่ได้บันทึกชั่วโมงนอนเมื่อคืนเลยค่ะ — เริ่มเช้านี้ด้วยการดื่มน้ำเปล่า 1 แก้วใหญ่ให้ร่างกายสดชื่นก่อนดีไหม 💧`,
      secondary:
        'ถ้ารู้สึกตึงบ่าหรือยังงัวเงีย ยืดแขนเบาๆ สัก 30 วินาที แล้วแวะกดจดชั่วโมงนอนในการ์ดสุขภาพด้านล่างเก็บไว้ได้นะ',
    },
    {
      primary: `เช็กพลังกายเช้านี้: เติมน้ำเปล่าแก้วแรกของวันแล้วหรือยังคะ? ดื่มสัก 1 แก้วช่วยปลุกสมองได้ไวมากเลย 💧`,
      secondary: w.hasWeather
        ? `เช้านี้ข้างนอก${w.phrase} จิบน้ำให้ชุ่มคอและค่อยๆ เช็กความพร้อมของร่างกายก่อนเริ่มวันนะคะ`
        : 'เมื่อคืนนอนไปกี่ชั่วโมงแวะจดไว้ได้นะ พี่สาวจะได้ช่วยปรับจังหวะดูแลเธอได้ตรงใจมากขึ้นค่ะ',
    },
  ];
  const enNoSleep: QuickPromptReply[] = [
    {
      primary:
        tone === 'compassion'
          ? `No sleep hours logged yet — how did you rest last night, ${addressEn}? Start softly with a glass of water first 💧`
          : `Sleep isn't logged yet for last night — kick off your morning energy with a full glass of water first 💧`,
      secondary:
        'Stretch your shoulders for 30 seconds, and feel free to log last night’s sleep in the health card below anytime.',
    },
    {
      primary: `Morning energy check: have you had your first glass of water yet? A quick sip wakes up your body fast 💧`,
      secondary: w.hasWeather
        ? `Outside it's ${w.phrase} — hydrate well and listen gently to your body’s pace today.`
        : 'Log your sleep hours whenever you like so I can tailor your morning energy check-ins even better.',
    },
  ];
  const pool = isEn ? enNoSleep : thNoSleep;
  return seededShuffle(pool, seed)[Math.abs(tick) % pool.length];
}

/**
 * 7. Evening Cat Visit reply: uses real unlocked cat names + adapts to emotional tone.
 */
export function getEveningCatReply(ctx: MoodAwareQuickPromptContext): QuickPromptReply {
  const seed = hashSeed(`${ctx.todayKey}::evening_cat::${ctx.tone}`);
  const cat = pickCatName(ctx.unlockedCats, seed, ctx.tick, ctx.isEn);
  const { tone, addressTh, addressEn, isEn } = ctx;

  const thByTone: Record<EmotionalTone, QuickPromptReply[]> = {
    compassion: [
      {
        primary: `วันนี้เหนื่อยมาทั้งวันแล้ว ${cat.display}กำลังนั่งรอให้${addressTh}มาลูบหัวฮีลใจอยู่นะ 🐾💗`,
        secondary: 'แวะเข้าไปฟังเสียงเพอร์เบาๆ หรือป้อนขนมให้น้องสัก 1 นาที ให้ใจได้คลายความล้าก่อนพักผ่อนค่ะ',
      },
      {
        primary: `${cat.display}ทำหน้าอ้อนรออยู่หน้าบ้านแมวแล้วค่ะ — เหมือนจะรู้เลยว่าวันนี้${addressTh}ต้องการอ้อมกอดอุ่นๆ 🐱`,
        secondary: 'ไม่ต้องคิดเรื่องงานสักครู่ แวะไปลูบพุงนุ่มๆ ให้หายเหนื่อยกันนะ',
      },
    ],
    gentle: [
      {
        primary: `เย็นนี้แวะไปทักทาย${cat.display}สักหน่อยไหมคะ? น้องกำลังนอนกลิ้งรอ${addressTh}อยู่ในห้องเลย 🐾`,
        secondary: 'แบ่งเวลาเล็กๆ เล่นกับน้องแมวหรือจัดมุมห้องแมวเบาๆ ช่วยเปลี่ยนโหมดเข้าสู่ช่วงพักผ่อนได้ดีมากค่ะ',
      },
      {
        primary: `${cat.display}เดินมาคลอเคลียส่งสัญญาณว่า "ได้เวลาพักแล้วนะ" ค่ะ 🐱✨`,
        secondary: 'แวะเข้าไปเช็กความสุขและเติมอาหารให้น้องสักครู่ก่อนมื้อเย็นกันไหมคะ',
      },
    ],
    momentum: [
      {
        primary: `เย็นนี้อารมณ์ดีแบบนี้ ไปฉลองเล็กๆ ด้วยการแวะเล่นกับ${cat.display}กันเลยไหมคะ! 🐾🎉`,
        secondary: 'น้องแมวรอรับขนมและแต้มความผูกพันจากความตั้งใจของเธอวันนี้อยู่เต็มที่เลยค่ะ',
      },
      {
        primary: `${cat.display}กระโดดดึ๋งๆ รอต้อนรับ${addressTh}กลับบ้านแมวแล้วค่ะ 🐱💛`,
        secondary: 'แวะไปลูบหัวน้องและดูของแต่งห้องน่ารักๆ เพิ่มพลังบวกให้ช่วงเย็นกันนะ',
      },
    ],
  };

  const enByTone: Record<EmotionalTone, QuickPromptReply[]> = {
    compassion: [
      {
        primary: `After a heavy day, ${cat.display} is curled up waiting for your gentle pets to soothe your heart 🐾💗`,
        secondary: 'Spend a quiet minute listening to soft purrs and giving treats — let your shoulders melt.',
      },
      {
        primary: `${cat.display} is peeking out with soft eyes, as if sensing you need a warm hug tonight, ${addressEn} 🐱`,
        secondary: 'Step away from stress for a moment and unwind in the cat house.',
      },
    ],
    gentle: [
      {
        primary: `Want to drop by and say hi to ${cat.display}? They’ve been rolling around waiting for you 🐾`,
        secondary: 'A cozy two-minute visit with your cats is a sweet way to shift into evening mode.',
      },
      {
        primary: `${cat.display} just nudged your hand as a gentle reminder that it’s time to unwind 🐱✨`,
        secondary: 'Pop into the cat house to feed, pet, and share a calm evening moment.',
      },
    ],
    momentum: [
      {
        primary: `Riding a lovely evening mood? Go celebrate with ${cat.display} in the cat house! 🐾🎉`,
        secondary: 'Your cats are ready for treats, playtime, and happy purrs after your great day.',
      },
      {
        primary: `${cat.display} is bouncing happily to welcome you back to the cattery, ${addressEn} 🐱💛`,
        secondary: 'Drop by for some playful pets and enjoy the cozy room you’ve built.',
      },
    ],
  };

  const pool = isEn ? enByTone[tone] : thByTone[tone];
  return seededShuffle(pool, seed)[Math.abs(ctx.tick) % pool.length];
}

/**
 * 8. Bedtime Healing (💗 ฮีลใจก่อนนอน): 7 soothing messages per tone (TH + EN).
 */
export function getNightHealingReply(ctx: MoodAwareQuickPromptContext): QuickPromptReply {
  const seed = hashSeed(`${ctx.todayKey}::night_healing::${ctx.tone}`);
  const cat = pickCatName(ctx.unlockedCats, seed, ctx.tick, ctx.isEn);
  const { tone, addressTh, addressEn, isEn } = ctx;

  const thByTone: Record<EmotionalTone, QuickPromptReply[]> = {
    compassion: [
      {
        primary: `คืนนี้วางความเหนื่อยทั้งหมดลงข้างเตียงได้แล้วนะ ${addressTh} เธอทำดีที่สุดเท่าที่ไหวในวันนี้แล้วจริงๆ 💗`,
        secondary: `ไม่มีอะไรต้องพิสูจน์ในคืนนี้แล้ว แค่หายใจช้าๆ และปล่อยให้${cat.display}อยู่เป็นเพื่อนจนหลับนะคะ`,
      },
      {
        primary: `ถ้าวันนี้มีเรื่องที่ทำให้ใจเจ็บหรืออึดอัด อนุญาตให้ตัวเองวางมันไว้ตรงนี้ก่อน คืนนี้เป็นพื้นที่ปลอดภัยของเธอค่ะ 🤍`,
        secondary: 'กอดตัวเองเบาๆ ผ่านผ้าห่มอุ่นๆ พรุ่งนี้ค่อยเริ่มดูแลใจกันใหม่ทีละนิดนะ',
      },
      {
        primary: `ไม่เป็นไรเลยถ้าวันนี้ไม่ได้เป็นวันที่สดใสที่สุด แค่เธอพาตัวเองกลับมาพักตรงนี้ได้ก็เข้มแข็งมากแล้วค่ะ 🌷`,
        secondary: 'ปล่อยความคิดที่วนซ้ำให้ลอยผ่านไปเหมือนก้อนเมฆ คืนนี้ขอให้หัวใจได้พักเต็มที่นะ',
      },
      {
        primary: `เสียงวิจารณ์ในหัวปิดพักไว้ก่อนได้นะคืนนี้ — เธอสมควรได้รับความอ่อนโยนไม่ต่างจากคนที่เธอรักเลย 💗`,
        secondary: 'วางมือเบาๆ ที่หน้าอก สัมผัสจังหวะหายใจที่ค่อยๆ ช้าลง แล้วบอกตัวเองว่า "ปลอดภัยแล้วนะ"',
      },
      {
        primary: `ความล้าที่สะสมมาทั้งวันกำลังจะถูกเยียวยาระหว่างที่เธอหลับ อย่าฝืนคิดแก้ปัญหาตอนดึกเลยนะ 🌙`,
        secondary: `${cat.display}ส่งเสียงเพอร์อุ่นๆ กล่อมอยู่ข้างๆ คืนนี้พักใจได้เต็มร้อยเลยค่ะ`,
      },
      {
        primary: `ต่อให้วันนี้มีหลายอย่างยังไม่เสร็จ ก็ไม่ได้ลดคุณค่าของเธอลงเลยแม้แต่นิดเดียวค่ะ 🕯️`,
        secondary: 'ร่างกายและหัวใจต้องการการพักผ่อนมากกว่าความสมบูรณ์แบบ ห่มผ้าอุ่นๆ แล้วพักนะ',
      },
      {
        primary: `หายใจออกยาวๆ เพื่อปล่อยความตึงเครียดที่แบกมาตลอดวันออกไปทีละนิดนะคะ 🌿💗`,
        secondary: 'คืนนี้เธอไม่ต้องเก่งหรือเข้มแข็งเพื่อใคร แค่เป็นตัวเองที่ปลอดภัยและได้พักผ่อนก็พอแล้ว',
      },
    ],
    gentle: [
      {
        primary: `ขอบคุณหัวใจที่อ่อนโยนและพา${addressTh}ผ่านวันนี้มาอย่างสงบเรียบร้อยนะคะ 💗🌙`,
        secondary: 'ค่อยๆ ปล่อยเรื่องราวของวันให้จางลง แล้วโอบรับความเงียบสบายก่อนหลับนะ',
      },
      {
        primary: `ทุกวันธรรมดาที่มีลมหายใจนิ่งๆ ก่อนนอน คือการเยียวยาใจที่เรียบง่ายและล้ำค่ามากค่ะ 🕯️`,
        secondary: `วางความกังวลเล็กๆ ไว้บนโต๊ะข้างเตียง พรุ่งนี้ค่อยหยิบขึ้นมาดูด้วยสายตาที่สดใสกว่าเดิมนะ`,
      },
      {
        primary: `คืนนี้ลองส่งความใจดีกลับเข้ามาให้ตัวเองสัก 10 วินาที เหมือนที่เธอใจดีกับคนรอบข้างเสมอ 💛`,
        secondary: `${cat.display}ขดตัวอุ่นๆ รอส่งเธอเข้านอนอย่างสบายใจแล้วค่ะ`,
      },
      {
        primary: `ใจที่เคยวิ่งวุ่นทั้งวันสมควรได้หยุดพักในความเงียบที่นุ่มนวลคืนนี้ค่ะ 🌌`,
        secondary: 'ผ่อนคลายคิ้ว กราม และไหล่ลงช้าๆ แล้วปล่อยให้ความง่วงโอบกอดอย่างอ่อนโยนนะ',
      },
      {
        primary: `ไม่มีวันที่เสียเปล่าเลย เมื่อเธอกลับมาทบทวนและดูแลใจตัวเองก่อนนอนแบบนี้ 🌷`,
        secondary: 'เก็บแค่ความรู้สึกอุ่นใจไว้ใต้หมอน ส่วนเรื่องรกใจปล่อยให้หลุดลอยไปกับคืนนี้นะคะ',
      },
      {
        primary: `ขอให้ความเงียบสงบของคืนนี้ค่อยๆ เติมพลังอ่อนโยนกลับคืนสู่หัวใจของ${addressTh}นะคะ 💫`,
        secondary: 'หลับตาเบาๆ แล้วนึกถึงพื้นที่ที่ทำให้รู้สึกสบายใจที่สุดสักครู่ก่อนหลับนะ',
      },
      {
        primary: `วันนี้เธอดูแลหลายอย่างมาดีแล้ว ถึงเวลาปล่อยให้คืนนี้ดูแลเธอกลับบ้างค่ะ 🛏️💗`,
        secondary: 'ขอให้เป็นค่ำคืนที่นุ่มนวล หลับสนิท และตื่นมาพร้อมหัวใจที่เบาสบายนะ',
      },
    ],
    momentum: [
      {
        primary: `วันนี้เธอทุ่มเทและส่งพลังบวกได้งดงามมาก คืนนี้ถึงเวลาฮีลร่างกายและใจให้ฟูเต็มถังแล้วค่ะ 💗✨`,
        secondary: 'การพักผ่อนที่ดีคือเชื้อเพลิงของวันพรุ่งนี้ที่สดใส ภูมิใจกับตัวเองแล้วหลับให้สบายนะ',
      },
      {
        primary: `ใจที่อิ่มเอมในวันนี้คือของขวัญชั้นดีก่อนนอนเลย — เก็บความรู้สึกอบอุ่นนี้ไว้กล่อมใจให้หลับลึกนะคะ 🌙`,
        secondary: `${cat.display}ก็ดีใจไปกับวันดีๆ ของเธอด้วย ขอให้ฝันหวานตลอดคืนเลยค่ะ`,
      },
      {
        primary: `แม้ในวันที่พลังดี เราก็ยังต้องการความอ่อนโยนก่อนนอนเพื่อค่อยๆ ชะลอจังหวะใจลงอย่างนุ่มนวล 🌷`,
        secondary: 'หายใจเข้าลึกๆ รับความภูมิใจ และหายใจออกยาวๆ เพื่อเข้าสู่โหมดพักผ่อนเต็มตัวนะ',
      },
      {
        primary: `ขอบคุณตัวเองที่วันนี้กล้าลงมือทำและใส่ใจชีวิตของตัวเองอย่างน่ารักขนาดนี้ค่ะ 💛✨`,
        secondary: 'ปล่อยให้ร่างกายได้ซ่อมแซมและเติมพลังเงียบๆ ตลอดคืน พรุ่งนี้จะยิ่งสดใสขึ้นอีกนะ',
      },
      {
        primary: `ปิดไฟวันดีๆ ลงอย่างละมุนใจ เก็บรอยยิ้มเล็กๆ ของวันนี้ไว้เป็นแสงอุ่นก่อนหลับนะคะ 🕯️`,
        secondary: 'วางแผนพรุ่งนี้ไว้ก่อน คืนนี้อนุญาตให้สมองได้พักแบบไร้กังวลเต็มที่เลยค่ะ',
      },
      {
        primary: `ความสม่ำเสมออันอบอุ่นของเธอในวันนี้กำลังสร้างวันที่ดีในอนาคตอยู่เงียบๆ นะ 🌱💗`,
        secondary: 'ชื่นชมตัวเองเบาๆ 1 ครั้ง แล้วห่มผ้าหลับให้เต็มอิ่มนะคะ',
      },
      {
        primary: `คืนนี้หัวใจได้ยิ้มแล้ว ก็ถึงเวลาให้เปลือกตาได้พักบ้างนะ ${addressTh} 🌌`,
        secondary: 'ราตรีสวัสดิ์ค่ะ ขอให้พรุ่งนี้ต้อนรับเธอด้วยพลังที่สดชื่นและใจที่เบาสบายเหมือนเดิมนะ',
      },
    ],
  };

  const enByTone: Record<EmotionalTone, QuickPromptReply[]> = {
    compassion: [
      {
        primary: `You can set every heavy thing beside your bed tonight, ${addressEn} — you truly did enough today 💗`,
        secondary: `Nothing left to prove tonight. Breathe slowly while ${cat.display} keeps quiet company beside you.`,
      },
      {
        primary: `If anything hurt or drained you today, let this room be a safe pause where your heart can just rest 🤍`,
        secondary: 'Wrap yourself in warmth; tomorrow can wait until your energy has gently returned.',
      },
      {
        primary: `It’s okay if today wasn’t bright — bringing yourself safely to bed tonight is quiet courage 🌷`,
        secondary: 'Let looping thoughts drift past like clouds while your heart softens into sleep.',
      },
      {
        primary: `Turn down your inner critic tonight — you deserve the exact gentleness you offer people you love 💗`,
        secondary: 'Place a soft hand over your chest, feel your breath slow, and whisper "I am safe to rest."',
      },
      {
        primary: `The tiredness you carried all day heals while you sleep — no need to solve life after dark 🌙`,
        secondary: `${cat.display} sends warm goodnight purrs so your mind can finally exhale.`,
      },
      {
        primary: `Unfinished tasks never shrink your worth — your body needs rest far more than perfection tonight 🕯️`,
        secondary: 'Tuck in warmly and let tomorrow’s fresh eyes handle what remains.',
      },
      {
        primary: `Exhale slowly and let the day’s tension slip off your shoulders one breath at a time 🌿💗`,
        secondary: 'Tonight you don’t have to be strong for anyone — simply resting is more than enough.',
      },
    ],
    gentle: [
      {
        primary: `Thank your gentle heart for carrying you calmly through every hour of today, ${addressEn} 💗🌙`,
        secondary: 'Let the noise of the day fade and welcome the quiet comfort of bedtime.',
      },
      {
        primary: `An ordinary, peaceful breath before sleep is one of life’s quietest forms of healing 🕯️`,
        secondary: 'Park any small worries on the nightstand — they will look lighter in morning sun.',
      },
      {
        primary: `Offer yourself ten quiet seconds of kindness tonight, just as warmly as you care for others 💛`,
        secondary: `${cat.display} is curled up cozy, ready to wish you deep, restorative sleep.`,
      },
      {
        primary: `A mind that worked steadily all day deserves a soft, unhurried landing tonight 🌌`,
        secondary: 'Unclench your jaw, drop your shoulders, and let sleep arrive gently.',
      },
      {
        primary: `No day is ever wasted when you return to care tenderly for yourself before bed 🌷`,
        secondary: 'Keep only what felt warm beneath your pillow and release the rest into the night.',
      },
      {
        primary: `May tonight’s quietness gently refill every ounce of calm inside you 💫`,
        secondary: 'Close your eyes for a moment and picture the coziest place you know.',
      },
      {
        primary: `You cared for so much today — now let this quiet night take care of you in return 🛏️💗`,
        secondary: 'Sleep deeply and wake with a soft, rested heart.',
      },
    ],
    momentum: [
      {
        primary: `You brought such lovely energy into today — now let deep sleep heal and refill your bright spark 💗✨`,
        secondary: 'Rest is the quiet foundation of every joyful tomorrow. Sleep proud and peaceful.',
      },
      {
        primary: `A content heart is the sweetest lullaby — let today’s warm wins rock you gently to sleep 🌙`,
        secondary: `${cat.display} is celebrating your good day right beside you. Sweet dreams!`,
      },
      {
        primary: `Even after a wonderful day, slowing down tenderly helps your body savor and store the good energy 🌷`,
        secondary: 'Inhale quiet pride, exhale smoothly, and shift completely into rest mode.',
      },
      {
        primary: `Thank yourself for showing up with care and bright intention today 💛✨`,
        secondary: 'Let your body restore overnight so tomorrow greets you refreshed.',
      },
      {
        primary: `Close the curtain on a good day gently, keeping one tiny smile as your nightlight 🕯️`,
        secondary: 'Tomorrow’s plans can sleep too — give your mind full permission to drift off.',
      },
      {
        primary: `Your steady kindness today is quietly blooming into lovely days ahead 🌱💗`,
        secondary: 'Give yourself a warm nod and sink into your pillows.',
      },
      {
        primary: `Your heart smiled today; now let your eyes rest completely, ${addressEn} 🌌`,
        secondary: 'Goodnight — may tomorrow morning feel crisp, bright, and kind.',
      },
    ],
  };

  const pool = isEn ? enByTone[tone] : thByTone[tone];
  return seededShuffle(pool, seed)[Math.abs(ctx.tick) % pool.length];
}

/**
 * 9. Bedtime Wind-Down (🛌 เตรียมตัวหลับสบาย): 7 practical sleep-prep rituals per tone (TH + EN).
 */
export function getNightWinddownReply(ctx: MoodAwareQuickPromptContext): QuickPromptReply {
  const seed = hashSeed(`${ctx.todayKey}::night_winddown::${ctx.tone}`);
  const cat = pickCatName(ctx.unlockedCats, seed, ctx.tick, ctx.isEn);
  const w = describeWeatherShort(ctx.weather, ctx.isEn);
  const { tone, isEn } = ctx;

  const thByTone: Record<EmotionalTone, QuickPromptReply[]> = {
    compassion: [
      {
        primary: 'ลองเทคนิคหายใจ 4-7-8 เบาๆ สัก 3 รอบ: เข้า 4 วิ · กลั้นเบาๆ 7 วิ · ผ่อนออกยาว 8 วิ 🛌',
        secondary: 'ช่วยให้ระบบประสาทที่ตึงมาทั้งวันค่อยๆ ลดความตื่นตัวและหลับได้ง่ายขึ้นโดยไม่ต้องฝืนค่ะ',
      },
      {
        primary: 'วางมือถือคว่ำหน้าห่างตัวสัก 1 ช่วงแขน แล้วหรี่ไฟในห้องให้อุ่นสลัวก่อนนอน 15 นาที 🕯️',
        secondary: 'ลดแสงสีฟ้าและเสียงแจ้งเตือนลง เพื่อให้สมองรู้ว่าถึงเวลาปลอดภัยสำหรับการพักผ่อนแล้วนะ',
      },
      {
        primary: 'สแกนร่างกายจากหัวจรดเท้า: คลายคิ้วที่ขมวด ปล่อยลิ้นออกจากเพดานปาก แล้วทิ้งน้ำหนักไหล่ลงหมอน 🌿',
        secondary: 'เวลาเหนื่อยหรือเครียด เรามักเกร็งกรามกับบ่าโดยไม่รู้ตัว แค่คลาย 3 จุดนี้ใจจะเบาขึ้นทันทีเลยค่ะ',
      },
      {
        primary: 'ถ้าหัวกำลังคิดเรื่องพรุ่งนี้ไม่หยุด ลองจดใส่สมุดสั้นๆ แค่ 1 บรรทัดเพื่อ "ฝากสมุดจำแทน" 📝🛌',
        secondary: 'พอสมองรู้ว่าไม่ลืมแน่ๆ แล้ว จะยอมวางเรื่องค้างคาและหลับได้สนิทขึ้นเยอะเลยค่ะ',
      },
      {
        primary: 'จิบน้ำอุ่นหรือชคาโมมายล์อุ่นๆ สัก 2–3 อึกเล็กๆ แล้วซุกตัวใต้ผ้าห่มนุ่มๆ นะ 🍵',
        secondary: w.isCool
          ? `คืนนี้อากาศ${w.phrase} อย่าลืมห่มผ้าให้อุ่นและใส่ถุงเท้านุ่มๆ ถ้าเท้าเย็นนะคะ`
          : 'ความอุ่นเล็กๆ ช่วยส่งสัญญาณผ่อนคลายให้ร่างกายพร้อมเข้าสู่การหลับลึกค่ะ',
      },
      {
        primary: 'ยืดคอและหมุนข้อเท้าช้าๆ บนเตียงสัก 30 วินาทีเพื่อไล่ความเมื่อยล้าออกจากกล้ามเนื้อ 🌙',
        secondary: `${cat.display}ก็บิดขี้เกียจเตรียมนอนแล้วเหมือนกัน คืนนี้ขอให้หลับสบายไม่ตื่นกลางดึกนะ`,
      },
      {
        primary: 'เปิดเสียงฝนเบาๆ หรือความเงียบสงบ แล้วโฟกัสแค่ลมหายใจที่ท้องค่อยๆ พองและยุบ 🌧️🛌',
        secondary: 'ไม่ต้องพยายามบังคับตัวเองให้รีบหลับ แค่นอนพักนิ่งๆ ให้ร่างกายได้ชาร์จแบตก็ดีมากแล้วค่ะ',
      },
    ],
    gentle: [
      {
        primary: 'เตรียมโหมดหลับสบาย 3 ขั้นตอน: หรี่ไฟห้อง · ลดแสงจอมือถือ · ดื่มน้ำอุ่นจิบเล็กๆ 🛌✨',
        secondary: 'ทำเป็นกิจวัตรเบาๆ ซ้ำทุกคืน สมองจะจำสัญญาณและพาเข้านอนได้ไวขึ้นเองค่ะ',
      },
      {
        primary: 'จัดหมอนและผ้าห่มให้เข้ามุมที่สบายที่สุด แล้วสูดหายใจลึก 3 ครั้งก่อนวางมือถือนะคะ 🛏️',
        secondary: 'การเตรียมพื้นที่นอนให้น่านอนคือการบอกรักร่างกายแบบที่เรียบง่ายที่สุดเลยค่ะ',
      },
      {
        primary: 'ลองยืดหลังเบาๆ ท่ากอดเข่าบนเตียงสัก 20 วินาที คลายความล้าจากการนั่งมาทั้งวัน 🌿',
        secondary: 'กล้ามเนื้อหลังที่คลายตัวจะช่วยให้หลับลึกและตื่นเช้ามาไม่ปวดเมื่อยด้วยนะ',
      },
      {
        primary: 'เช็กนาฬิกาปลุกพรุ่งนี้ให้เรียบร้อย แล้วเปิดโหมดห้ามรบกวน (Do Not Disturb) เลยค่ะ 📵🌙',
        secondary: 'เมื่อรู้ว่าตั้งปลุกครบแล้ว ใจจะหมดห่วงและหลับได้ต่อเนื่องจนถึงเช้าเลย',
      },
      {
        primary: 'ลูบครีมบำรุงมือหรือกลิ่นหอมอ่อนๆ ที่ชอบเบาๆ ให้จมูกได้กลิ่นความผ่อนคลายก่อนนอน 🕯️',
        secondary: 'กลิ่นหอมละมุนช่วยดึงสติกลับมาอยู่กับปัจจุบันและชวนง่วงอย่างอ่อนโยนค่ะ',
      },
      {
        primary: 'วางแผนชุดหรือของใช้พรุ่งนี้ไว้คร่าวๆ ในใจ 10 วินาที แล้วปิดสวิตช์ความคิดได้เลย 🛌',
        secondary: `${cat.display}รอห่มผ้าเป็นเพื่อนอยู่ตรงนี้ ขอให้คืนนี้หลับสนิทฝันดีนะคะ`,
      },
      {
        primary: 'พักสายตาจากหน้าจอ 10 นาทีก่อนหลับ ลองอ่านหนังสือน่ารักๆ สัก 2 หน้าหรือฟังเพลงบรรเลงเบาๆ 📖',
        secondary: 'ช่วยเปลี่ยนจังหวะสมองจากโหมดรับข้อมูลมาเป็นโหมดพักผ่อนได้อย่างละมุนมากค่ะ',
      },
    ],
    momentum: [
      {
        primary: 'ถึงเวลาชะลอเครื่องจากวันสุดคึกคัก: หรี่ไฟ · ปิดแจ้งเตือน · หายใจออกยาวกว่าหายใจเข้า 🛌✨',
        secondary: 'การนอนหลับที่มีคุณภาพคือเคล็ดลับที่ทำให้พรุ่งนี้ยังมีพลังดีๆ แบบวันนี้ต่อได้อีกค่ะ',
      },
      {
        primary: 'ตั้งเวลาวางมือถือแล้วให้รางวัลตัวเองด้วยการนอนยืดตัวให้สุดบนที่นอนนุ่มๆ สัก 15 วินาที 🌙',
        secondary: 'ปล่อยความตื่นตัวของวันให้ค่อยๆ สงบลง เพื่อหลับลึกและตื่นมาสดใสตั้งแต่เช้าค่ะ',
      },
      {
        primary: 'เช็กอุณหภูมิห้องและผ้าห่มให้เย็นสบายกำลังดี ร่างกายจะเข้าสู่ช่วงหลับลึกได้เร็วขึ้นเยอะเลย 🌌',
        secondary: w.isHot
          ? `คืนนี้อากาศ${w.phrase} อาบน้ำอุ่นคลายร้อนก่อนนอนสักนิดจะหลับสบายมากค่ะ`
          : 'เตรียมพื้นที่พักผ่อนให้ลงตัวแล้วพักสายตาให้เต็มอิ่มนะคะ',
      },
      {
        primary: 'ลองจดไอเดียหรือแผนเด็ดของพรุ่งนี้ฝากไว้ในสมุด 1 ข้อ จะได้ไม่ต้องเก็บไว้คิดตอนปิดไฟ 📝',
        secondary: 'สมองที่โล่งเบาจะพาเธอหลับลึกและตื่นมาลุยวันใหม่ได้คมชัดขึ้นค่ะ',
      },
      {
        primary: 'หายใจแบบจังหวะช้า 4-4-6 (เข้า 4 · พัก 4 · ออก 6) สัก 4 รอบ เพื่อปรับชีพจรให้สงบพร้อมหลับ 🌿',
        secondary: 'แค่นาทีเดียวก็ช่วยให้ร่างกายเปลี่ยนเกียร์เข้าสู่โหมดชาร์จแบตเต็มที่แล้วค่ะ',
      },
      {
        primary: 'จิบน้ำเล็กน้อย ล้างหน้าทาครีมให้สบายผิว แล้วให้คืนนี้เป็นค่ำคืนแห่งการฟื้นฟูร่างกายเต็มที่ 💧🛌',
        secondary: `${cat.display}เตรียมขดตัวหลับข้างๆ แล้ว ราตรีสวัสดิ์นะคะ!`,
      },
      {
        primary: 'เปิดโหมดพักผ่อนเต็มตัว: ปิดเสียงแจ้งเตือนงานทั้งหมด แล้วให้เวลาคืนนี้เป็นของเธอ 100% 📵💛',
        secondary: 'หลับให้เต็มอิ่ม 7–8 ชั่วโมง พรุ่งนี้ตื่นมาจะได้สดชื่นเต็มพลังเลยค่ะ',
      },
    ],
  };

  const enByTone: Record<EmotionalTone, QuickPromptReply[]> = {
    compassion: [
      {
        primary: 'Try 3 gentle rounds of 4-7-8 breathing: inhale 4s · hold softly 7s · exhale 8s 🛌',
        secondary: 'It calms an overtired nervous system naturally without forcing sleep.',
      },
      {
        primary: 'Place your phone face-down an arm’s length away and dim the lights 15 minutes early 🕯️',
        secondary: 'Soft light tells your brain it is finally safe to let go of the day.',
      },
      {
        primary: 'Quick body scan: soften your brow, drop your tongue from the roof of your mouth, and relax your shoulders 🌿',
        secondary: 'Stress hides quietly in the jaw and neck — loosening these three spots brings instant ease.',
      },
      {
        primary: 'If tomorrow’s thoughts keep racing, jot one quick line in your journal so the page remembers for you 📝🛌',
        secondary: 'Once it’s written down, your mind feels much safer letting go for the night.',
      },
      {
        primary: 'Take two small sips of warm water or chamomile tea, then sink under a cozy blanket 🍵',
        secondary: w.isCool
          ? `With ${w.phrase} tonight, keep extra warm — cozy socks help you fall asleep faster.`
          : 'Gentle warmth cues your body to drift into deeper rest.',
      },
      {
        primary: 'Do a 30-second gentle neck tilt and ankle roll in bed to release the day’s stiffness 🌙',
        secondary: `${cat.display} already stretched out for bedtime too — wishing you uninterrupted sleep.`,
      },
      {
        primary: 'Put on soft rain sounds or pure quiet and simply notice your belly rising and falling 🌧️🛌',
        secondary: 'Even resting quietly with closed eyes restores your energy — no pressure to fall asleep instantly.',
      },
    ],
    gentle: [
      {
        primary: 'Simple 3-step wind-down: dim lights · lower screen brightness · take a small warm sip of water 🛌✨',
        secondary: 'Repeating a tiny bedtime ritual trains your body to unwind smoothly each night.',
      },
      {
        primary: 'Fluff your pillow, adjust your blanket just right, and take 3 slow breaths before setting your phone down 🛏️',
        secondary: 'Making your bed feel inviting is one of the kindest signals you can give your body.',
      },
      {
        primary: 'Hug your knees gently in bed for 20 seconds to unwind your lower back after sitting today 🌿',
        secondary: 'Relaxed muscles help you sleep deeper and wake feeling lighter.',
      },
      {
        primary: 'Double-check tomorrow’s alarm once, then switch on Do Not Disturb for an undisturbed night 📵🌙',
        secondary: 'Knowing your alarm is set lets your mind settle right into sleep.',
      },
      {
        primary: 'Smooth a bit of comforting hand cream or calming scent before lights out 🕯️',
        secondary: 'A familiar gentle scent anchors you in the present and invites drowsiness.',
      },
      {
        primary: 'Picture tomorrow’s outfit or essentials for 10 seconds, then happily flip the mental switch off 🛌',
        secondary: `${cat.display} is curled up nearby wishing you the sweetest sleep.`,
      },
      {
        primary: 'Trade the last 10 minutes of scrolling for two calm book pages or soft instrumental music 📖',
        secondary: 'It shifts your brain smoothly from information mode into dream mode.',
      },
    ],
    momentum: [
      {
        primary: 'Time to land gently from a bright day: dim the lights, silence alerts, and make your exhales longer than inhales 🛌✨',
        secondary: 'Great sleep is the secret fuel that keeps tomorrow’s energy just as vibrant.',
      },
      {
        primary: 'Set your phone to charge and enjoy a full-body stretch from fingertips to toes on your mattress 🌙',
        secondary: 'Let the day’s buzz settle calmly so you drop right into deep recovery sleep.',
      },
      {
        primary: 'Set your room slightly cool and comfy — a fresh, cozy room helps deep sleep arrive faster 🌌',
        secondary: w.isHot
          ? `It’s ${w.phrase} tonight, so a quick lukewarm rinse before bed will feel amazing.`
          : 'Get your sleep nest just right and recharge completely.',
      },
      {
        primary: 'Park any sparkling idea for tomorrow in one quick note so your mind stays clear at lights out 📝',
        secondary: 'A decluttered mind sleeps deeper and wakes sharper.',
      },
      {
        primary: 'Do 4 slow rounds of 4-4-6 breathing (in 4s · pause 4s · out 6s) to slow your evening pulse 🌿',
        secondary: 'One calm minute smoothly shifts your body into full overnight recharge.',
      },
      {
        primary: 'Finish your skincare, sip a tiny bit of water, and let tonight restore every cell 💧🛌',
        secondary: `${cat.display} is tucked in beside you — goodnight!`,
      },
      {
        primary: 'Full rest mode ON: mute work pings and claim tonight 100% for your recovery 📵💛',
        secondary: 'Aim for a nourishing 7–8 hours so you wake bright and refreshed tomorrow.',
      },
    ],
  };

  const pool = isEn ? enByTone[tone] : thByTone[tone];
  return seededShuffle(pool, seed)[Math.abs(ctx.tick) % pool.length];
}

/**
 * 10. Weekend Recharge Idea (☕ กิจกรรมพักใจวันหยุด): 8 cozy ideas per tone (TH + EN).
 */
export function getWeekendRestIdeaReply(ctx: MoodAwareQuickPromptContext): QuickPromptReply {
  const seed = hashSeed(`${ctx.todayKey}::weekend_rest_idea::${ctx.tone}`);
  const cat = pickCatName(ctx.unlockedCats, seed, ctx.tick, ctx.isEn);
  const w = describeWeatherShort(ctx.weather, ctx.isEn);
  const { tone, isEn } = ctx;

  const thByTone: Record<EmotionalTone, QuickPromptReply[]> = {
    compassion: [
      {
        primary: '☕ ชงเครื่องดื่มอุ่นๆ ที่ชอบ แล้วนั่งจิบเงียบๆ ริมหน้าต่าง 10 นาทีโดยไม่ต้องหยิบมือถือ',
        secondary: 'ให้สายตาได้มองฟ้าหรือต้นไม้เบาๆ แค่นี้ก็ช่วยรีชาร์จใจที่ล้ามาทั้งสัปดาห์ได้เยอะเลยค่ะ',
      },
      {
        primary: '🛌 อนุญาตให้ตัวเองงีบกลางวัน 20 นาทีแบบไม่รู้สึกผิดเลยสักนิด',
        secondary: 'ร่างกายที่ผ่านสัปดาห์หนักๆ มามีสิทธิ์พักเต็มที่ ตื่นมาค่อยดื่มน้ำเย็นๆ สักแก้วนะคะ',
      },
      {
        primary: '🎧 เปิดเพลย์ลิสต์เพลงเบาๆ หรือเสียงธรรมชาติ แล้วเอนหลังพักสายตาใต้ผ้าห่มนุ่มๆ',
        secondary: `${cat.display}ก็จะมานอนฟังเพลงเป็นเพื่อนเธอด้วย ไม่ต้องรีบทำอะไรเลยค่ะวันนี้`,
      },
      {
        primary: '🛁 อาบน้ำอุ่นนานขึ้นอีกนิด หรือแช่เท้าในน้ำอุ่นสัก 10 นาทีให้กล้ามเนื้อคลายความล้า',
        secondary: 'การดูแลร่างกายแบบช้าๆ ช่วยส่งสัญญาณให้ใจรู้สึกปลอดภัยและเบาขึ้นมากเลยค่ะ',
      },
      {
        primary: '📖 หยิบหนังสือเล่มโปรดหรือการ์ตูนอบอุ่นใจมาอ่านแค่ 5–10 หน้าแบบไม่ต้องตั้งเป้า',
        secondary: 'อ่านเพื่อความเพลิดเพลินล้วนๆ อยากวางเมื่อไหร่ก็วางได้เลยค่ะ',
      },
      {
        primary: '🌤️ ออกไปรับลมเบาๆ หน้าบ้านหรือระเบียงสัก 5 นาที ยืดแขนรับอากาศสดชื่น',
        secondary: w.isRainy
          ? `ข้างนอก${w.phrase} แค่นั่งฟังเสียงฝนในบ้านอุ่นๆ ก็ฮีลใจสุดๆ แล้วนะ`
          : 'เปลี่ยนบรรยากาศสั้นๆ ช่วยให้สมองโล่งขึ้นโดยไม่ต้องเหนื่อยเดินทางเลยค่ะ',
      },
      {
        primary: '🖍️ ขีดเขียน วาดรูปเล่น หรือระบายสีเบาๆ ลงกระดาษโดยไม่ต้องสนว่าจะสวยไหม',
        secondary: 'ปล่อยมือให้เคลื่อนไหวช้าๆ ช่วยระบายความเครียดออกจากหัวได้ดีมากเลยนะ',
      },
      {
        primary: '🍵 สั่งหรือทำของอร่อยที่กินแล้วใจฟูสัก 1 อย่าง แล้วค่อยๆ ละเลียดทานอย่างตั้งใจ',
        secondary: 'วันหยุดนี้ดูแลตัวเองเหมือนดูแลเพื่อนสนิทที่เธอรักที่สุดนะคะ',
      },
    ],
    gentle: [
      {
        primary: '☕ แวะร้านกาแฟมุมสงบหรือชงกาแฟ/ชาแก้วโปรดเองที่บ้าน แล้วนั่งปล่อยใจเรื่อยเปื่อยสักครึ่งชั่วโมง',
        secondary: 'พกสมุดเล่มเล็กไปด้วย เผื่อมีไอเดียน่ารักๆ แวบเข้ามาจะได้จดเก็บไว้ค่ะ',
      },
      {
        primary: '🪴 รดน้ำต้นไม้ เช็ดใบไม้ หรือจัดมุมเล็กๆ บนโต๊ะให้ดูโปร่งสบายตาขึ้นสัก 1 มุม',
        secondary: 'ทำแค่มุมเดียวพอ ไม่ต้องจัดทั้งบ้าน แค่เห็นมุมสวยๆ ใจก็สดชื่นขึ้นทันทีเลยค่ะ',
      },
      {
        primary: '🚶‍♀️ เดินเล่นช้าๆ ในสวนหรือซอยแถวบ้าน 15 นาที ลองสังเกตดอกไม้หรือท้องฟ้าวันนี้ดูนะ',
        secondary: w.isHot
          ? `วันนี้อากาศ${w.phrase} เลือกเดินช่วงเช้าหรือแดดร่มลมตกจะสบายตัวที่สุดค่ะ`
          : 'เดินแบบไม่รีบไม่จับเวลา ช่วยจัดระเบียบความคิดได้ดีเกินคาดเลยค่ะ',
      },
      {
        primary: '🎬 เปิดหนังหรือซีรีส์ฟีลกู๊ดที่ดูแล้วสบายใจ พร้อมขนมชิ้นโปรดสักอย่าง',
        secondary: 'ปล่อยให้วันหยุดมีช่วงเวลาที่ได้หัวเราะหรือยิ้มเบาๆ โดยไม่ต้องคิดเรื่องงานเลยนะ',
      },
      {
        primary: '📷 เดินเก็บภาพสิ่งเล็กๆ น่ารักรอบตัววันนี้สัก 3 รูป แล้วเอามาแปะเก็บในสมุดไดอารี่',
        secondary: 'การมองหาความสวยงามเล็กๆ ในวันธรรมดาช่วยให้วันหยุดมีความหมายขึ้นเยอะเลยค่ะ',
      },
      {
        primary: '🍞 ลองทำเมนูง่ายๆ ที่อยากกิน เช่น ขนมปังปิ้งหอมๆ หรือไข่เจียวฟูๆ แบบไม่ต้องรีบ',
        secondary: 'กลิ่นอาหารหอมๆ ในบ้านวันหยุดสร้างความสุขเรียบง่ายได้ดีมากเลยค่ะ',
      },
      {
        primary: '🧘‍♀️ ยืดเหยียดร่างกายเบาๆ ตามคลิป 10 นาที หรือเปิดเพลงคลอแล้วบิดขี้เกียจให้สุดตัว',
        secondary: `${cat.display}ขอจองพื้นที่ข้างเสื่อโยคะเป็นกำลังใจให้ด้วยนะ!`,
      },
      {
        primary: '💌 ส่งข้อความทักทายสั้นๆ หาเพื่อนหรือคนในครอบครัวที่คิดถึงสัก 1 คน',
        secondary: 'บทสนทนาอุ่นๆ สั้นๆ ในวันหยุดมักเติมพลังใจให้ทั้งสองฝ่ายได้ดีเสมอค่ะ',
      },
    ],
    momentum: [
      {
        primary: '☕ ลองไปคาเฟ่ร้านใหม่ที่เล็งไว้ หรือสร้างมุมโฮมคาเฟ่เก๋ๆ ทำเมนูพิเศษให้ตัวเองสักแก้ว!',
        secondary: 'ถ่ายรูปเก็บไว้ในหน้าสมุดไดอารี่วันนี้เป็นความทรงจำสดใสของวันหยุดด้วยนะ',
      },
      {
        primary: '🍳 ลองทำอาหารหรือขนมเมนูใหม่ที่อยากลองมานานสัก 1 อย่าง เปิดเพลงสนุกๆ คลอไปด้วยเลย!',
        secondary: 'ได้ทั้งความภูมิใจและของอร่อยสดใหม่ เป็นการชาร์จพลังที่สนุกมากค่ะ',
      },
      {
        primary: '🌿 ออกไปเดินเล่นสวนสาธารณะหรือร้านหนังสืออิสระ เติมแรงบันดาลใจใหม่ๆ ให้หัวใจ',
        secondary: w.isRainy
          ? `วันนี้${w.phrase} ลองเลือกเป็นร้านหนังสือหรือมุมอินดอร์อุ่นๆ ก็เพลินมากเลยค่ะ`
          : 'การเปลี่ยนฉากใหม่ๆ ช่วยให้ความคิดสร้างสรรค์พุ่งขึ้นมาแบบไม่รู้ตัวเลยนะ',
      },
      {
        primary: '🗂️ จัดมุมโปรดหรือเคลียร์ของที่ไม่ได้ใช้ 10 นาที แล้วตกแต่งมุมนั้นให้น่านั่งกว่าเดิม',
        secondary: 'เสร็จแล้วชงเครื่องดื่มเย็นๆ มานั่งชมผลงาน จะรู้สึกสดชื่นและภูมิใจสุดๆ เลยค่ะ',
      },
      {
        primary: '🎨 ลองให้เวลา 30 นาทีกับงานอดิเรกที่ชอบ — วาดรูป ถักไหมพรม ถ่ายรูป หรือเขียนบทความยาวในสมุด',
        secondary: 'ทำสิ่งที่หัวใจตื่นเต้นโดยไม่มีเดดไลน์ คือความสุขบริสุทธิ์ของวันหยุดเลยค่ะ',
      },
      {
        primary: '🏃‍♀️ ขยับร่างกายเบาๆ อย่างเดินเร็ว ปั่นจักรยาน หรือเต้นตามเพลงโปรด 15 นาทีให้เหงื่อซึม',
        secondary: 'สารเอ็นดอร์ฟินจะช่วยเติมความสดใสให้วันหยุดยิ่งกระปรี้กระเปร่าไปจนถึงเย็นเลยนะ',
      },
      {
        primary: '📚 เลือกหนังสือหรือพอดแคสต์ดีๆ สัก 1 ตอน ฟังระหว่างจัดบ้านหรือเดินเล่นรับลม',
        secondary: 'ได้ทั้งความเพลิดเพลินและมุมมองใหม่ๆ เก็บไว้เป็นเชื้อไฟดีๆ สำหรับสัปดาห์หน้าค่ะ',
      },
      {
        primary: '🐾 ชวนคนรู้ใจหรือใช้เวลาคุณภาพเล่นกับสัตว์เลี้ยงให้เต็มที่ แล้วเก็บโมเมนต์น่ารักลงไดอารี่',
        secondary: `${cat.display}ในแอปก็พร้อมฉลองวันหยุดสุดสดใสไปกับเธอเหมือนกันนะ!`,
      },
    ],
  };

  const enByTone: Record<EmotionalTone, QuickPromptReply[]> = {
    compassion: [
      {
        primary: '☕ Make your favorite warm drink and sip it slowly by a window for 10 phone-free minutes',
        secondary: 'Resting your eyes on the sky or trees quietly refills a week’s worth of tired energy.',
      },
      {
        primary: '🛌 Give yourself full permission for a guilt-free 20-minute afternoon nap',
        secondary: 'After a heavy week, rest is productive. Follow it with a cool glass of water when you wake.',
      },
      {
        primary: '🎧 Put on a soft lo-fi or rain playlist and lie back under a cozy blanket with closed eyes',
        secondary: `${cat.display} is curled up listening with you — zero rush on your schedule today.`,
      },
      {
        primary: '🛁 Take an unhurried warm shower or a 10-minute warm foot soak to melt away tension',
        secondary: 'Slow physical care sends a deep signal of safety and comfort to your mind.',
      },
      {
        primary: '📖 Read just 5–10 pages of a comforting book or comic with zero goal to finish',
        secondary: 'Pure cozy enjoyment — close it whenever you feel like drifting off.',
      },
      {
        primary: '🌤️ Step onto your balcony or porch for 5 quiet minutes of fresh air and a soft stretch',
        secondary: w.isRainy
          ? `With ${w.phrase} outside, simply listening to the rain indoors is pure therapy.`
          : 'A tiny change of air clears mental fog without draining your energy.',
      },
      {
        primary: '🖍️ Doodle, color, or scribble freely on paper without caring how it turns out',
        secondary: 'Gentle hand motion helps quiet busy thoughts effortlessly.',
      },
      {
        primary: '🍵 Order or prepare one favorite comfort treat and savor every bite slowly',
        secondary: 'Care for yourself this weekend the way you would care for your dearest friend.',
      },
    ],
    gentle: [
      {
        primary: '☕ Brew a cozy home-cafe cup or visit a quiet coffee corner for an unhurried half hour',
        secondary: 'Bring your journal along in case any sweet weekend thoughts float by.',
      },
      {
        primary: '🪴 Water your plants or tidy just one small corner of your desk until it feels fresh',
        secondary: 'Skip cleaning the whole place — one peaceful corner lifts your whole mood.',
      },
      {
        primary: '🚶‍♀️ Take a slow 15-minute neighborhood or park stroll and spot three pretty details',
        secondary: w.isHot
          ? `Since it’s ${w.phrase} today, an early morning or late afternoon walk will feel loveliest.`
          : 'Walking without a stopwatch gently untangles the mind.',
      },
      {
        primary: '🎬 Watch a feel-good movie or cozy episode paired with your favorite snack',
        secondary: 'Give your weekend space to smile and laugh with zero work tabs open.',
      },
      {
        primary: '📷 Snap 3 tiny cheerful photos around you today and save them into your Scrapbook Diary',
        secondary: 'Noticing everyday beauty turns an ordinary weekend into a keepsake.',
      },
      {
        primary: '🍞 Cook a simple cozy treat — warm toast, fluffy eggs, or fruit — completely unhurried',
        secondary: 'Good kitchen aromas create instant weekend calm.',
      },
      {
        primary: '🧘‍♀️ Follow a gentle 10-minute stretch video or play soft music and stretch your back',
        secondary: `${cat.display} claims the sunny spot right beside your mat!`,
      },
      {
        primary: '💌 Send a warm quick hello to one friend or family member you’ve been thinking of',
        secondary: 'A tiny heartfelt check-in brightens both your weekends.',
      },
    ],
    momentum: [
      {
        primary: '☕ Explore a new cafe on your wishlist or craft a fun specialty iced drink at home!',
        secondary: 'Snap a quick photo for your diary to remember this bright weekend pause.',
      },
      {
        primary: '🍳 Try cooking or baking one fun recipe you’ve been curious about with upbeat music on!',
        secondary: 'Creative kitchen time brings both joy and a delicious homemade reward.',
      },
      {
        primary: '🌿 Browse a cozy indie bookstore or stroll through a leafy park for fresh inspiration',
        secondary: w.isRainy
          ? `With ${w.phrase} outside, a cozy bookstore or indoor gallery is an ideal pick.`
          : 'New scenery sparks creativity effortlessly.',
      },
      {
        primary: '🗂️ Spend 10 breezy minutes refreshing a favorite shelf or cozy nook, then admire it with a drink',
        secondary: 'A tiny refresh makes your whole space feel brand new.',
      },
      {
        primary: '🎨 Dedicate 30 joyful minutes to a hobby — sketching, photography, crafts, or writing a long journal piece',
        secondary: 'Creating with zero deadlines is pure weekend magic.',
      },
      {
        primary: '🏃‍♀️ Move your body playfully — a brisk walk, bike ride, or 15-minute living-room dance break',
        secondary: 'Fresh endorphins keep your sunny weekend momentum glowing.',
      },
      {
        primary: '📚 Put on an inspiring podcast episode while tidying lightly or walking in the breeze',
        secondary: 'You’ll gather lovely fresh perspectives to carry gently into next week.',
      },
      {
        primary: '🐾 Spend quality playful time with loved ones or pets and capture a happy snapshot',
        secondary: `${cat.display} in your cattery is ready to celebrate this sunny weekend with you too!`,
      },
    ],
  };

  const pool = isEn ? enByTone[tone] : thByTone[tone];
  return seededShuffle(pool, seed)[Math.abs(ctx.tick) % pool.length];
}
