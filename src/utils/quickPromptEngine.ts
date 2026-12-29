import type { BuJoEntry, CompanionCat, Goal, WeatherSnapshot } from '../types/journal';
import { formatWeatherConditionDisplay } from '../services/weatherAndHealth';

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
