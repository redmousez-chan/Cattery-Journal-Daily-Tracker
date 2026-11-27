import React, { useEffect, useMemo, useState } from 'react';
import {
  BookHeart,
  Clock,
  CloudSun,
  Download,
  Image as ImageIcon,
  Layers,
  Maximize2,
  MoonStar,
  Palette,
  Share2,
  Shuffle,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react';
import {
  ACCENT_THEMES,
  MOOD_META,
  getAllActivityItems,
  getThaiFullDate,
} from '../data/dimensions';
import { SATURDAY_SISTER_CARDS } from '../data/tarotDeckData';
import { fetchLiveWeather } from '../services/weatherAndHealth';
import {
  BinderHolesStrip,
  CatPaperClipSvg,
  CornerWashiTape,
  DoodleCatFaceSketch,
  DoodleCatPawPrints,
  DoodleCatStickerStamp,
  DoodleCatWithYarn,
  DoodleCheerfulCat,
  DoodleComfortCat,
  DoodleCozyBlanket,
  DoodleCrescentMoon,
  DoodleFlower,
  DoodleLeaf,
  DoodleRainCloud,
  DoodleSleepingCat,
  DoodleSoftCloud,
  DoodleSprout,
  DoodleStars,
  DoodleSun,
  DoodleUmbrella,
  DoodleWarmCoffee,
  MiniBinderClipSvg,
  PaperClipSvg,
  PeekingCatDoodle,
  ScrapbookPinSvg,
  TornEdgeSvg,
  WashiTape,
  drawCatFaceDoodleOnCanvas,
  drawCatPaperClipOnCanvas,
  drawCatPawPrintsOnCanvas,
  drawCatStampOnCanvas,
  drawCheerfulCatDoodleOnCanvas,
  drawComfortCatDoodleOnCanvas,
  drawDoodleBlanketOnCanvas,
  drawDoodleCloudOnCanvas,
  drawDoodleCoffeeOnCanvas,
  drawDoodleFlowerOnCanvas,
  drawDoodleLeafOnCanvas,
  drawDoodleMoonOnCanvas,
  drawDoodleRainCloudOnCanvas,
  drawDoodleSproutOnCanvas,
  drawDoodleStarOnCanvas,
  drawDoodleSunOnCanvas,
  drawDoodleUmbrellaOnCanvas,
  drawMiniBinderClipOnCanvas,
  drawPaperClipOnCanvas,
  drawPeekingCatOnCanvas,
  drawPlaidWashiTapeOnCanvas,
  drawPushPinOnCanvas,
  drawSleepingCatDoodleOnCanvas,
  drawTornCardPathOnCanvas,
  type ScrapbookDecorPack,
  type WashiColor,
  type WashiVariant,
} from './ScrapbookDecorations';
import type {
  AccentTheme,
  AppLanguage,
  BuJoEntry,
  CustomActivityItem,
  DailyTrackerLog,
  FinanceTransaction,
  Goal,
  WeatherSnapshot,
} from '../types/journal';

export type DiarySectionKey =
  | 'sleep'
  | 'weather'
  | 'tarot'
  | 'mood'
  | 'notes'
  | 'photos'
  | 'finance'
  | 'goals';

export type ScrapbookLayoutId =
  | 'collage_grid'
  | 'torn_zigzag'
  | 'pastel_cloud'
  | 'ruled_notebook'
  | 'sticky_scrapbook';

type PhotoSize = 'sm' | 'md' | 'lg';
type DiarySortMode = 'time' | 'story';

type MoodScrapbookThemeId =
  | 'mood_sunny'
  | 'mood_calm'
  | 'mood_night_rest'
  | 'mood_rainy_hug';

type ClassicPaperThemeId =
  | 'cream_dots'
  | 'matcha_grid'
  | 'sakura_blush'
  | 'lavender_mist'
  | 'cozy_kraft';

type DiaryPaperThemeId = MoodScrapbookThemeId | ClassicPaperThemeId;
type PaperThemeSelection = 'auto_mood' | DiaryPaperThemeId;

interface ScrapbookLayoutDef {
  id: ScrapbookLayoutId;
  labelTh: string;
  labelEn: string;
  descTh: string;
  descEn: string;
}

const SCRAPBOOK_LAYOUTS: ScrapbookLayoutDef[] = [
  {
    id: 'collage_grid',
    labelTh: 'คอลลาจ 2 คอลัมน์',
    labelEn: '2-Column Collage',
    descTh: 'ตัดแปะคู่กัน 2 คอลัมน์ เอียงน่ารักพอดีตา',
    descEn: 'Balanced 2-column cut-and-paste collage',
  },
  {
    id: 'torn_zigzag',
    labelTh: 'กระดาษฉีกสลับซ้ายขวา',
    labelEn: 'Torn Zig-Zag',
    descTh: 'กระดาษฉีกขอบหยักเอียงสลับซ้ายขวาแปะเทปสก๊อต',
    descEn: 'Alternating hand-torn scraps with plaid tape',
  },
  {
    id: 'pastel_cloud',
    labelTh: 'ก้อนเมฆพาสเทล',
    labelEn: 'Pastel Cloud',
    descTh: 'การ์ดขอบนุ่มสีพาสเทลพร้อมดาวและดอกไม้วาดมือ',
    descEn: 'Soft pastel clouds with twinkling star doodles',
  },
  {
    id: 'ruled_notebook',
    labelTh: 'สมุดโน้ตมีเส้น',
    labelEn: 'Ruled Notebook',
    descTh: 'หน้าสมุดสันห่วงมีเส้นบรรทัด หนีบคลิปกระดาษ',
    descEn: 'Loose-leaf lined notebook with clipped cards',
  },
  {
    id: 'sticky_scrapbook',
    labelTh: 'โพสต์อิทคอลลาจ',
    labelEn: 'Post-It Board',
    descTh: 'บอร์ดโพสต์อิทหลากสีพาสเทลแบบแฮนด์เมด',
    descEn: 'Colorful pastel sticky-note pinboard collage',
  },
];

interface MoodThemeVisualMeta {
  id: MoodScrapbookThemeId;
  emoji: string;
  labelTh: string;
  labelEn: string;
  accentHex: string;
  stampLabel: string;
  stampColor: string;
  washiSecondary: WashiColor;
  healingQuoteTh: string;
  healingQuoteEn: string;
  healingCardBg: string;
  healingCardBorder: string;
  healingTextColor: string;
  healingCardClass: string;
}

const MOOD_THEME_META: Record<MoodScrapbookThemeId, MoodThemeVisualMeta> = {
  mood_sunny: {
    id: 'mood_sunny',
    emoji: '☀️',
    labelTh: 'สดใส',
    labelEn: 'Sunny & Bright',
    accentHex: '#C97824',
    stampLabel: 'SUNNY DAY',
    stampColor: '#D48636',
    washiSecondary: 'mint',
    healingQuoteTh: 'เก็บความสดใสของวันนี้ไว้เป็นพลังใจนะ ✨',
    healingQuoteEn: 'Keep today’s bright warmth tucked in your heart ✨',
    healingCardBg: '#FFF7E4',
    healingCardBorder: '#F0CB94',
    healingTextColor: '#7C4B16',
    healingCardClass:
      'bg-[#FFF7E4]/95 dark:bg-[#261F14]/90 border-[#F0CB94] dark:border-amber-400/30 text-[#7C4B16] dark:text-[#F6D59B]',
  },
  mood_calm: {
    id: 'mood_calm',
    emoji: '🍃',
    labelTh: 'สงบอบอุ่น',
    labelEn: 'Warm & Calm',
    accentHex: '#4D7A5C',
    stampLabel: 'CALM DAY',
    stampColor: '#8C6640',
    washiSecondary: 'mint',
    healingQuoteTh: 'ความเรียบง่ายที่สงบสุข คือของขวัญที่ดีที่สุดของวันธรรมดา 🍃',
    healingQuoteEn: 'Peaceful simplicity is the sweetest gift of an ordinary day 🍃',
    healingCardBg: '#F5EFE4',
    healingCardBorder: '#D4C2A8',
    healingTextColor: '#5B4631',
    healingCardClass:
      'bg-[#F5EFE4]/95 dark:bg-[#211C16]/90 border-[#D4C2A8] dark:border-[#8C6A44]/40 text-[#5B4631] dark:text-[#DFCCB4]',
  },
  mood_night_rest: {
    id: 'mood_night_rest',
    emoji: '🌙',
    labelTh: 'พักใจยามค่ำ',
    labelEn: 'Night Rest',
    accentHex: '#6E53A3',
    stampLabel: 'REST EASY',
    stampColor: '#7E63B3',
    washiSecondary: 'honey',
    healingQuoteTh: 'วันนี้เก่งมากแล้วที่ผ่านมันมาได้ วางทุกอย่างลงแล้วพักผ่อนให้เต็มที่นะ 🌙',
    healingQuoteEn: 'You did wonderfully getting through today — set everything down and rest deeply 🌙',
    healingCardBg: '#F4EEFC',
    healingCardBorder: '#D1C1EB',
    healingTextColor: '#553E82',
    healingCardClass:
      'bg-[#F4EEFC]/95 dark:bg-[#201A2D]/90 border-[#D1C1EB] dark:border-purple-400/30 text-[#553E82] dark:text-[#DACBF5]',
  },
  mood_rainy_hug: {
    id: 'mood_rainy_hug',
    emoji: '🌧️',
    labelTh: 'โอบกอดใจในวันฝนตก',
    labelEn: 'Rainy Day Hug',
    accentHex: '#4C7DA6',
    stampLabel: 'WARM HUG',
    stampColor: '#9E6078',
    washiSecondary: 'pink',
    healingQuoteTh: 'ทุกวันที่ฝนตกกำลังรดน้ำให้หัวใจคุณเติบโต ฟ้าหลังฝนสวยงามเสมอ 🌧️🌱',
    healingQuoteEn: 'Every rainy day gently waters your heart to grow — clear skies always follow 🌧️🌱',
    healingCardBg: '#FBF0F4',
    healingCardBorder: '#E3BAC8',
    healingTextColor: '#7C465A',
    healingCardClass:
      'bg-[#FBF0F4]/95 dark:bg-[#25181E]/90 border-[#E3BAC8] dark:border-pink-400/30 text-[#7C465A] dark:text-[#F0C4D4]',
  },
};

const RAINY_MOOD_TAG_PATTERN =
  /เศร้า|เครียด|กังวล|ท้อ|กดดัน|ร้องไห้|นอยด์|เสียใจ|หงุดหงิด|เหงา|sad|stress|anxious|worry|overwhelm|cry|down|lonely|upset/i;
const REST_TIRED_TAG_PATTERN =
  /เหนื่อย|ง่วง|เพลีย|หมดไฟ|ล้า|ไม่ไหว|พัก|tired|sleepy|exhaust|burnout|drain|groggy|rest/i;
const SUNNY_MOOD_TAG_PATTERN =
  /มีความสุข|สนุก|สดใส|ดีใจ|ภูมิใจ|ตื่นเต้น|แฮปปี้|อิ่มใจ|happy|fun|joy|bright|excited|proud|great/i;

function detectMoodScrapbookTheme(dayLog: DailyTrackerLog): MoodScrapbookThemeId {
  // 1. Rest Day mode always activates Night Rest soothing lavender theme
  if (dayLog.restDay) {
    return 'mood_night_rest';
  }

  const tagBlob = (dayLog.moodTags || []).join(' ');
  const hasRainyTag = RAINY_MOOD_TAG_PATTERN.test(tagBlob);
  const hasTiredTag = REST_TIRED_TAG_PATTERN.test(tagBlob);
  const hasSunnyTag = SUNNY_MOOD_TAG_PATTERN.test(tagBlob);

  // 2. Explicit emotional tags take gentle precedence
  if (hasRainyTag) return 'mood_rainy_hug';
  if (hasTiredTag) return 'mood_night_rest';

  // 3. Mood score mapping
  if (dayLog.moodScore === 1) return 'mood_rainy_hug';
  if (dayLog.moodScore === 2) return 'mood_night_rest';
  if (dayLog.moodScore === 4 || dayLog.moodScore === 5) return 'mood_sunny';
  if (dayLog.moodScore === 3) {
    if (
      (typeof dayLog.sleepHours === 'number' && dayLog.sleepHours > 0 && dayLog.sleepHours < 6) ||
      dayLog.wakeFeeling === 'groggy'
    ) {
      return 'mood_night_rest';
    }
    return 'mood_calm';
  }

  // 4. Fallback signals when no moodScore is recorded yet
  if (hasSunnyTag) return 'mood_sunny';
  if (
    (typeof dayLog.sleepHours === 'number' && dayLog.sleepHours > 0 && dayLog.sleepHours < 6) ||
    dayLog.wakeFeeling === 'groggy'
  ) {
    return 'mood_night_rest';
  }
  return 'mood_calm';
}

interface DiaryPaperThemeDef {
  id: DiaryPaperThemeId;
  isMoodTheme?: boolean;
  labelTh: string;
  labelEn: string;
  swatchHex: string;
  outerCanvasBg: string;
  sheetCanvasBg: string;
  borderHex: string;
  patternType: 'dots' | 'grid' | 'lines';
  patternRgba: string;
  washiColor: WashiColor;
  washiHex: string;
  dashedFrame?: boolean;
  cardBgClass: string;
  cardBorderClass: string;
}

const MOOD_PAPER_THEMES: DiaryPaperThemeDef[] = [
  {
    id: 'mood_sunny',
    isMoodTheme: true,
    labelTh: '☀️ สดใส',
    labelEn: '☀️ Sunny',
    swatchHex: '#FFF6CC',
    outerCanvasBg: '#FBF0D9',
    sheetCanvasBg: '#FFFDF3',
    borderHex: '#F0CA8E',
    patternType: 'dots',
    patternRgba: 'rgba(225, 162, 68, 0.14)',
    washiColor: 'honey',
    washiHex: '#DF9836',
    cardBgClass:
      'bg-gradient-to-br from-[#FFFDF2] via-[#FFF8EC] to-[#F1FAF4] dark:from-[#211E14] dark:via-[#1E1A16] dark:to-[#13201B] bujo-dots',
    cardBorderClass: 'border-2 border-[#F1CD99] dark:border-amber-400/30',
  },
  {
    id: 'mood_calm',
    isMoodTheme: true,
    labelTh: '🍃 สงบอบอุ่น',
    labelEn: '🍃 Warm Calm',
    swatchHex: '#F4ECE0',
    outerCanvasBg: '#ECE1D1',
    sheetCanvasBg: '#FCF9F2',
    borderHex: '#CBB69A',
    patternType: 'dots',
    patternRgba: 'rgba(118, 96, 68, 0.12)',
    washiColor: 'kraft',
    washiHex: '#8F6A42',
    cardBgClass:
      'bg-gradient-to-br from-[#FCF9F2] via-[#F8F3E8] to-[#EEF5EF] dark:from-[#1C1915] dark:via-[#1A1815] dark:to-[#141E18] bujo-dots',
    cardBorderClass: 'border-2 border-[#D4C2A8] dark:border-[#8C6A44]/40',
  },
  {
    id: 'mood_night_rest',
    isMoodTheme: true,
    labelTh: '🌙 พักใจยามค่ำ',
    labelEn: '🌙 Night Rest',
    swatchHex: '#F0E9FA',
    outerCanvasBg: '#EAE2F6',
    sheetCanvasBg: '#FCF9FF',
    borderHex: '#CBBBE8',
    patternType: 'dots',
    patternRgba: 'rgba(125, 98, 176, 0.13)',
    washiColor: 'lavender',
    washiHex: '#7E63B3',
    cardBgClass:
      'bg-gradient-to-br from-[#FAF6FF] via-[#FDF9F5] to-[#F2ECFC] dark:from-[#1A1624] dark:via-[#191722] dark:to-[#161421] bujo-dots',
    cardBorderClass: 'border-2 border-[#D2C3ED] dark:border-purple-400/30',
  },
  {
    id: 'mood_rainy_hug',
    isMoodTheme: true,
    labelTh: '🌧️ วันฝนตก',
    labelEn: '🌧️ Rainy Hug',
    swatchHex: '#E8F3FC',
    outerCanvasBg: '#E3EEF8',
    sheetCanvasBg: '#F8FBFE',
    borderHex: '#B9D4EC',
    patternType: 'dots',
    patternRgba: 'rgba(93, 146, 189, 0.14)',
    washiColor: 'sky',
    washiHex: '#5D92BD',
    dashedFrame: true,
    cardBgClass:
      'bg-gradient-to-br from-[#F4F9FE] via-[#FBF7FA] to-[#FBEFF4] dark:from-[#141E28] dark:via-[#1B1821] dark:to-[#22171D] bujo-dots',
    cardBorderClass: 'border-2 border-dashed border-[#BBD6EE] dark:border-sky-400/30',
  },
];

const CLASSIC_PAPER_THEMES: DiaryPaperThemeDef[] = [
  {
    id: 'cream_dots',
    labelTh: 'ครีมจุดนวล',
    labelEn: 'Warm Cream',
    swatchHex: '#FAF6EE',
    outerCanvasBg: '#F6EFE2',
    sheetCanvasBg: '#FFFDF8',
    borderHex: '#DFD4BE',
    patternType: 'dots',
    patternRgba: 'rgba(62, 54, 42, 0.11)',
    washiColor: 'mint',
    washiHex: '#2F6B4F',
    cardBgClass: 'bg-[#FFFDF8] dark:bg-[#151D19] bujo-dots',
    cardBorderClass: 'border-2 border-[#E5DCC8] dark:border-white/12',
  },
  {
    id: 'matcha_grid',
    labelTh: 'มัทฉะตาราง',
    labelEn: 'Matcha Grid',
    swatchHex: '#EDF5EF',
    outerCanvasBg: '#E7F1EA',
    sheetCanvasBg: '#FAFDFA',
    borderHex: '#A7CBB5',
    patternType: 'grid',
    patternRgba: 'rgba(47, 107, 79, 0.09)',
    washiColor: 'mint',
    washiHex: '#4E8C69',
    cardBgClass: 'bg-[#F4FAF6] dark:bg-[#131F19]',
    cardBorderClass: 'border-2 border-[#BBD7C6] dark:border-[#2F6B4F]/45',
  },
  {
    id: 'sakura_blush',
    labelTh: 'ซากุระขอบประ',
    labelEn: 'Sakura Frame',
    swatchHex: '#FDF1F5',
    outerCanvasBg: '#FCECF2',
    sheetCanvasBg: '#FFFDFE',
    borderHex: '#E5AEC0',
    patternType: 'dots',
    patternRgba: 'rgba(196, 85, 122, 0.12)',
    washiColor: 'pink',
    washiHex: '#C4557A',
    dashedFrame: true,
    cardBgClass: 'bg-[#FFF7FA] dark:bg-[#1F171B] bujo-dots',
    cardBorderClass: 'border-2 border-dashed border-[#E6B2C4] dark:border-[#C4557A]/45',
  },
  {
    id: 'lavender_mist',
    labelTh: 'ลาเวนเดอร์',
    labelEn: 'Lavender Mist',
    swatchHex: '#F4F0FA',
    outerCanvasBg: '#EFE9F8',
    sheetCanvasBg: '#FDFCFF',
    borderHex: '#C8B9E6',
    patternType: 'lines',
    patternRgba: 'rgba(124, 91, 166, 0.11)',
    washiColor: 'lavender',
    washiHex: '#7C5BA6',
    cardBgClass: 'bg-[#F9F6FE] dark:bg-[#1A1722]',
    cardBorderClass: 'border-2 border-[#D2C5EB] dark:border-[#7C5BA6]/45',
  },
  {
    id: 'cozy_kraft',
    labelTh: 'คราฟท์วินเทจ',
    labelEn: 'Vintage Kraft',
    swatchHex: '#F3E7D3',
    outerCanvasBg: '#EDE0CA',
    sheetCanvasBg: '#FDF8EE',
    borderHex: '#C9AE87',
    patternType: 'lines',
    patternRgba: 'rgba(143, 103, 52, 0.11)',
    washiColor: 'kraft',
    washiHex: '#B6763C',
    dashedFrame: true,
    cardBgClass: 'bg-[#F9F1E4] dark:bg-[#1E1A15]',
    cardBorderClass: 'border-2 border-[#D5BC98] dark:border-[#B6763C]/45',
  },
];

const DIARY_PAPER_THEMES: DiaryPaperThemeDef[] = [
  ...MOOD_PAPER_THEMES,
  ...CLASSIC_PAPER_THEMES,
];

const PAPER_THEME_STORAGE_KEY = 'cattery_diary_paper_theme_v2';
const SORT_MODE_STORAGE_KEY = 'cattery_diary_sort_mode_v1';
const DATE_LAYOUT_STORAGE_KEY = 'cattery_diary_layouts_by_date_v1';
const DECOR_PACK_STORAGE_KEY = 'cattery_diary_decor_pack_v1';

const SCRAPBOOK_DECOR_PACKS: {
  id: ScrapbookDecorPack;
  labelTh: string;
  labelEn: string;
}[] = [
  {
    id: 'handmade_full',
    labelTh: 'ครบเซตแฮนด์เมด (เทป+คลิป+แมว)',
    labelEn: 'Full Handmade Kit',
  },
  {
    id: 'cat_doodles',
    labelTh: 'เน้นลายเส้นน้องแมว Doodle',
    labelEn: 'Cat Doodles Focus',
  },
  {
    id: 'minimal_stationery',
    labelTh: 'มินิมอลเทป & คลิปหนีบ',
    labelEn: 'Minimal Tape & Clips',
  },
];

function loadSavedLayoutsByDate(): Record<string, ScrapbookLayoutId> {
  try {
    const raw = window.localStorage.getItem(DATE_LAYOUT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ScrapbookLayoutId>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLayoutForDate(dateKey: string, layoutId: ScrapbookLayoutId) {
  try {
    const existing = loadSavedLayoutsByDate();
    existing[dateKey] = layoutId;
    window.localStorage.setItem(DATE_LAYOUT_STORAGE_KEY, JSON.stringify(existing));
  } catch {
    // Ignore storage errors
  }
}

function getEntryTimeLabel(entry: BuJoEntry): string {
  if (entry.time && /^\d{1,2}:\d{2}/.test(entry.time.trim())) {
    return entry.time.trim().slice(0, 5);
  }
  if (entry.createdAt) {
    const dt = new Date(entry.createdAt);
    if (!Number.isNaN(dt.getTime())) {
      return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    }
  }
  return '';
}

function getEntryChronoKey(entry: BuJoEntry): string {
  const timePart = getEntryTimeLabel(entry) || '99:99';
  return `${timePart}::${entry.createdAt || entry.id}`;
}

function isDreamEntry(entry: BuJoEntry): boolean {
  const rawTopic = (entry.topic || '').trim();
  const tags = entry.tags || [];
  return entry.type === 'dream' || rawTopic === 'ความฝัน' || tags.includes('ความฝัน');
}

function getStoryGroupMeta(
  entry: BuJoEntry,
  isEn: boolean
): { key: string; emoji: string; label: string } {
  const rawTopic = (entry.topic || '').trim();
  const rawFolder = (entry.folder || '').trim();
  const tags = entry.tags || [];

  if (isDreamEntry(entry)) {
    return { key: 'dream', emoji: '🌙', label: isEn ? 'Dreams' : 'ความฝัน' };
  }
  if (rawTopic === 'ไพ่ทาโรต์' || tags.includes('ไพ่ทาโรต์')) {
    return { key: 'tarot', emoji: '✨', label: isEn ? 'Tarot Reflections' : 'ไพ่ทาโรต์' };
  }
  if (entry.type === 'meal' || rawTopic === 'มื้ออาหาร') {
    return { key: 'meal', emoji: '🍲', label: isEn ? 'Meals & Food' : 'มื้ออาหาร' };
  }
  if (entry.type === 'idea' || rawTopic === 'ไอเดีย') {
    return { key: 'idea', emoji: '💡', label: isEn ? 'Ideas' : 'ไอเดีย' };
  }
  if (rawTopic === 'การเงิน' || rawFolder === 'การเงิน' || entry.dimension === 'finance') {
    return { key: 'finance', emoji: '💰', label: isEn ? 'Finance' : 'การเงิน' };
  }
  if (rawTopic === 'สุขภาพ' || rawFolder === 'สุขภาพ' || entry.dimension === 'physical') {
    return { key: 'health', emoji: '🌿', label: isEn ? 'Health & Wellness' : 'สุขภาพ' };
  }
  if (rawTopic === 'งาน' || rawFolder === 'งานและโปรเจกต์' || entry.dimension === 'work') {
    return { key: 'work', emoji: '💼', label: isEn ? 'Work & Projects' : 'งานและโปรเจกต์' };
  }
  if (rawTopic) {
    return { key: `topic:${rawTopic}`, emoji: '📌', label: rawTopic };
  }
  if (rawFolder && rawFolder !== 'หน้าหลัก') {
    return { key: `folder:${rawFolder}`, emoji: '📂', label: rawFolder };
  }
  return {
    key: 'general',
    emoji: '📝',
    label: isEn ? 'Daily Stories' : 'เรื่องราวทั่วไป',
  };
}

function getWakeFeelingLabel(
  feeling: DailyTrackerLog['wakeFeeling'],
  isEn: boolean
): string {
  if (feeling === 'refreshed') return isEn ? 'Refreshed' : 'ตื่นมาสดชื่น';
  if (feeling === 'groggy') return isEn ? 'Sleepy' : 'ยังง่วงอยู่หน่อย';
  if (feeling === 'neutral') return isEn ? 'Calm & steady' : 'สบายๆ ปกติ';
  return '';
}

interface DailyDiaryViewProps {
  selectedDate: string;
  entries: BuJoEntry[];
  dayLog: DailyTrackerLog;
  transactions: FinanceTransaction[];
  goals: Goal[];
  customActivities: CustomActivityItem[];
  hideFinancialAmounts: boolean;
  language: AppLanguage;
  accentTheme: AccentTheme;
  onUpdateBuJoEntry: (
    id: string,
    patch: Partial<Pick<BuJoEntry, 'imageWidths'>>
  ) => void;
  onPreviewImage?: (src: string) => void;
  onActionToast?: (title: string, detail?: string) => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function splitWrappedLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const paragraphs = text.split(/\n+/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    const chars = Array.from(para.trim());
    let line = '';
    for (let i = 0; i < chars.length; i++) {
      const test = line + chars[i];
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        lines.push(line);
        if (lines.length >= maxLines) {
          lines[lines.length - 1] = `${lines[lines.length - 1].slice(0, -1)}…`;
          return lines;
        }
        line = chars[i];
      } else {
        line = test;
      }
    }
    if (line) {
      lines.push(line);
      if (lines.length >= maxLines) return lines;
    }
  }
  return lines;
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export const DailyDiaryView: React.FC<DailyDiaryViewProps> = ({
  selectedDate,
  entries,
  dayLog,
  transactions,
  goals,
  customActivities,
  hideFinancialAmounts,
  language,
  accentTheme,
  onUpdateBuJoEntry,
  onPreviewImage,
  onActionToast,
}) => {
  const isEn = language === 'en';
  const numLocale = isEn ? 'en-US' : 'th-TH';

  const [showSectionPicker, setShowSectionPicker] = useState(false);
  const [showPaperPicker, setShowPaperPicker] = useState(false);
  const [shuffleTick, setShuffleTick] = useState(0);

  const [layoutId, setLayoutId] = useState<ScrapbookLayoutId>(() => {
    const savedMap = loadSavedLayoutsByDate();
    const saved = savedMap[selectedDate];
    if (saved && SCRAPBOOK_LAYOUTS.some((l) => l.id === saved)) return saved;
    return 'collage_grid';
  });

  // Sync per-date saved layout whenever selectedDate changes
  useEffect(() => {
    const savedMap = loadSavedLayoutsByDate();
    const saved = savedMap[selectedDate];
    if (saved && SCRAPBOOK_LAYOUTS.some((l) => l.id === saved)) {
      setLayoutId(saved);
    } else {
      setLayoutId('collage_grid');
    }
  }, [selectedDate]);

  const [paperThemeSelection, setPaperThemeSelection] = useState<PaperThemeSelection>(() => {
    try {
      const saved = window.localStorage.getItem(PAPER_THEME_STORAGE_KEY) as PaperThemeSelection | null;
      if (saved === 'auto_mood') return 'auto_mood';
      if (saved && DIARY_PAPER_THEMES.some((t) => t.id === saved)) return saved;
    } catch {
      // Ignore storage errors
    }
    return 'auto_mood';
  });

  const [sortMode, setSortMode] = useState<DiarySortMode>(() => {
    try {
      const saved = window.localStorage.getItem(SORT_MODE_STORAGE_KEY) as DiarySortMode | null;
      if (saved === 'time' || saved === 'story') return saved;
    } catch {
      // Ignore storage errors
    }
    return 'time';
  });

  const [decorPack, setDecorPack] = useState<ScrapbookDecorPack>(() => {
    try {
      const saved = window.localStorage.getItem(DECOR_PACK_STORAGE_KEY) as ScrapbookDecorPack | null;
      if (
        saved === 'handmade_full' ||
        saved === 'cat_doodles' ||
        saved === 'minimal_stationery'
      ) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return 'handmade_full';
  });

  const [included, setIncluded] = useState<Record<DiarySectionKey, boolean>>({
    sleep: true,
    weather: true,
    tarot: true,
    mood: true,
    notes: true,
    photos: true,
    finance: true,
    goals: true,
  });

  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [exportBusy, setExportBusy] = useState(false);

  const activeLayout = useMemo(
    () => SCRAPBOOK_LAYOUTS.find((l) => l.id === layoutId) || SCRAPBOOK_LAYOUTS[0],
    [layoutId]
  );

  // Auto-detect today's mood theme from daily check-in, mood tags, sleep, or Rest Day mode
  const detectedMoodThemeId = useMemo(() => detectMoodScrapbookTheme(dayLog), [dayLog]);

  const isAutoMoodActive = paperThemeSelection === 'auto_mood';

  const resolvedMoodThemeId: MoodScrapbookThemeId = useMemo(() => {
    if (
      paperThemeSelection === 'mood_sunny' ||
      paperThemeSelection === 'mood_calm' ||
      paperThemeSelection === 'mood_night_rest' ||
      paperThemeSelection === 'mood_rainy_hug'
    ) {
      return paperThemeSelection;
    }
    return detectedMoodThemeId;
  }, [paperThemeSelection, detectedMoodThemeId]);

  const activeMoodMeta = MOOD_THEME_META[resolvedMoodThemeId];

  const activePaperTheme = useMemo(() => {
    const effectiveId: DiaryPaperThemeId =
      paperThemeSelection === 'auto_mood' ? detectedMoodThemeId : paperThemeSelection;
    return DIARY_PAPER_THEMES.find((t) => t.id === effectiveId) || MOOD_PAPER_THEMES[1];
  }, [paperThemeSelection, detectedMoodThemeId]);

  const handleSelectLayout = (nextId: ScrapbookLayoutId, notify = false) => {
    setLayoutId(nextId);
    setShuffleTick((t) => t + 1);
    saveLayoutForDate(selectedDate, nextId);
    if (notify) {
      const def = SCRAPBOOK_LAYOUTS.find((l) => l.id === nextId);
      if (def) {
        onActionToast?.(
          isEn ? `Layout: ${def.labelEn}` : `จัดหน้าใหม่แบบ: ${def.labelTh}`,
          isEn
            ? `Keeping ${activeMoodMeta.labelEn} mood theme`
            : `คงโทนสีและของตกแต่งธีม “${activeMoodMeta.labelTh}” ไว้ครบถ้วน`
        );
      }
    }
  };

  const handleShuffleLayout = () => {
    const others = SCRAPBOOK_LAYOUTS.filter((l) => l.id !== layoutId);
    const picked = others[Math.floor(Math.random() * others.length)] || SCRAPBOOK_LAYOUTS[0];
    handleSelectLayout(picked.id, true);
  };

  const handleSelectPaperTheme = (id: PaperThemeSelection) => {
    setPaperThemeSelection(id);
    try {
      window.localStorage.setItem(PAPER_THEME_STORAGE_KEY, id);
    } catch {
      // Ignore storage errors
    }
  };

  const handleSelectSortMode = (mode: DiarySortMode) => {
    setSortMode(mode);
    try {
      window.localStorage.setItem(SORT_MODE_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
  };

  const handleSelectDecorPack = (pack: ScrapbookDecorPack) => {
    setDecorPack(pack);
    try {
      window.localStorage.setItem(DECOR_PACK_STORAGE_KEY, pack);
    } catch {
      // Ignore storage errors
    }
  };

  useEffect(() => {
    let active = true;
    fetchLiveWeather()
      .then((snap) => {
        if (active) setWeather(snap);
      })
      .catch(() => {
        // Optional weather snapshot
      });
    return () => {
      active = false;
    };
  }, []);

  const accentMeta = useMemo(
    () => ACCENT_THEMES.find((a) => a.id === accentTheme) || ACCENT_THEMES[0],
    [accentTheme]
  );

  const selectedDateObj = useMemo(() => new Date(`${selectedDate}T00:00:00`), [selectedDate]);
  const fullDateLabel = useMemo(
    () => getThaiFullDate(selectedDateObj, language),
    [selectedDateObj, language]
  );

  const allActivities = useMemo(
    () => getAllActivityItems(customActivities),
    [customActivities]
  );

  const tarotCard = useMemo(() => {
    if (!dayLog.tarotDraw) return null;
    return SATURDAY_SISTER_CARDS[dayLog.tarotDraw.cardId] || null;
  }, [dayLog.tarotDraw]);

  const moodMeta = dayLog.moodScore ? MOOD_META[dayLog.moodScore] : null;
  const loggedActivities = useMemo(
    () =>
      (dayLog.activities || [])
        .map((id) => allActivities.find((a) => a.id === id))
        .filter((a): a is NonNullable<typeof a> => Boolean(a)),
    [dayLog.activities, allActivities]
  );

  const sortedEntriesByTime = useMemo(
    () =>
      [...entries].sort((a, b) =>
        getEntryChronoKey(a).localeCompare(getEntryChronoKey(b))
      ),
    [entries]
  );

  // Extract dream entries for the Sleep & Dream scrapbook card
  const dreamEntries = useMemo(
    () => sortedEntriesByTime.filter((e) => isDreamEntry(e)),
    [sortedEntriesByTime]
  );

  const hasSleepOrDreamData = Boolean(
    dayLog.sleepHours != null ||
      dayLog.sleepQuality ||
      dayLog.wakeFeeling ||
      (dayLog.dreamTags && dayLog.dreamTags.length > 0) ||
      dreamEntries.length > 0
  );

  const hasMoodData = Boolean(
    moodMeta || dayLog.moodReason || dayLog.bedtimeStory || loggedActivities.length > 0
  );

  // Avoid showing duplicate plain-text dream notes when Sleep & Dream card is already displaying them
  const visibleNoteEntries = useMemo(() => {
    if (included.sleep && hasSleepOrDreamData) {
      return sortedEntriesByTime.filter(
        (e) => !isDreamEntry(e) || (e.images && e.images.length > 0)
      );
    }
    return sortedEntriesByTime;
  }, [sortedEntriesByTime, included.sleep, hasSleepOrDreamData]);

  const groupedEntriesByStory = useMemo(() => {
    const map = new Map<
      string,
      { key: string; emoji: string; label: string; items: BuJoEntry[] }
    >();
    visibleNoteEntries.forEach((entry) => {
      const meta = getStoryGroupMeta(entry, isEn);
      const existing = map.get(meta.key);
      if (existing) {
        existing.items.push(entry);
      } else {
        map.set(meta.key, { ...meta, items: [entry] });
      }
    });
    return Array.from(map.values());
  }, [visibleNoteEntries, isEn]);

  const dayPhotos = useMemo(() => {
    const list: {
      entryId: string;
      imgIdx: number;
      src: string;
      caption: string;
      size: PhotoSize;
      existingWidths?: Record<number, PhotoSize>;
    }[] = [];
    sortedEntriesByTime.forEach((entry) => {
      (entry.images || []).forEach((src, imgIdx) => {
        list.push({
          entryId: entry.id,
          imgIdx,
          src,
          caption: entry.content,
          size: entry.imageWidths?.[imgIdx] || 'md',
          existingWidths: entry.imageWidths,
        });
      });
    });
    return list;
  }, [sortedEntriesByTime]);

  const dayFinance = useMemo(() => {
    let income = 0;
    let expense = 0;
    let saving = 0;
    transactions.forEach((tx) => {
      if (tx.date !== selectedDate) return;
      if (tx.type === 'income') income += tx.amount;
      else if (tx.type === 'expense') expense += tx.amount;
      else if (tx.type === 'saving') saving += tx.amount;
    });
    return {
      income,
      expense,
      saving,
      hasAny: income > 0 || expense > 0 || saving > 0 || Boolean(dayLog.noSpendingDay),
    };
  }, [transactions, selectedDate, dayLog.noSpendingDay]);

  const dayGoalHighlights = useMemo(() => {
    return goals
      .map((g) => ({
        goal: g,
        logged: dayLog.goalProgress?.[g.id] || 0,
      }))
      .filter((item) => item.logged > 0);
  }, [goals, dayLog.goalProgress]);

  const showSleep = included.sleep && hasSleepOrDreamData;
  const showWeather = included.weather && Boolean(weather);
  const showTarot = included.tarot && Boolean(tarotCard);
  const showMood = included.mood && hasMoodData;
  const showNotes = included.notes && visibleNoteEntries.length > 0;
  const showFallbackPhotos = !showNotes && included.photos && dayPhotos.length > 0;
  const showFinance = included.finance && dayFinance.hasAny;
  const showGoals = included.goals && dayGoalHighlights.length > 0;

  const hasAnyVisibleContent =
    showSleep ||
    showWeather ||
    showTarot ||
    showMood ||
    showNotes ||
    showFallbackPhotos ||
    showFinance ||
    showGoals;

  const handleResizePhoto = (
    entryId: string,
    imgIdx: number,
    nextSize: PhotoSize,
    existingWidths?: Record<number, PhotoSize>
  ) => {
    onUpdateBuJoEntry(entryId, {
      imageWidths: {
        ...(existingWidths || {}),
        [imgIdx]: nextSize,
      },
    });
  };

  const toggleSection = (key: DiarySectionKey) => {
    setIncluded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const sectionToggleOptions: { key: DiarySectionKey; labelTh: string; labelEn: string }[] = [
    { key: 'sleep', labelTh: 'การนอน & ความฝัน', labelEn: 'Sleep & Dream' },
    { key: 'weather', labelTh: 'สภาพอากาศ', labelEn: 'Weather' },
    { key: 'tarot', labelTh: 'ไพ่ประจำวัน', labelEn: 'Tarot' },
    { key: 'mood', labelTh: 'อารมณ์ & กิจกรรม', labelEn: 'Mood' },
    { key: 'notes', labelTh: 'บันทึก & งาน', labelEn: 'Notes' },
    { key: 'photos', labelTh: 'รูปภาพ', labelEn: 'Photos' },
    { key: 'finance', labelTh: 'สรุปการเงิน', labelEn: 'Finance' },
    { key: 'goals', labelTh: 'เป้าหมายวันนี้', labelEn: 'Goals' },
  ];

  const fmtMoney = (n: number) =>
    hideFinancialAmounts ? '••••' : `฿${n.toLocaleString(numLocale)}`;

  /* ==========================================================================
   * Layout-Aware High-Resolution Scrapbook Collage PNG Export (Canvas 2D)
   * Faithfully draws the active Scrapbook Template, Plaid Washi Tape,
   * Paperclips, Torn Edges, Pastel Post-Its, Doodles & Peeking Cat!
   * ======================================================================== */
  const renderDiaryPngBlob = async (): Promise<Blob | null> => {
    const width = 1080;
    const isRuledBook = layoutId === 'ruled_notebook';
    const padLeft = isRuledBook ? 106 : 74;
    const padRight = 74;
    const innerW = width - padLeft - padRight;
    const colGap = 24;
    const halfW = Math.floor((innerW - colGap) / 2);

    const loadedPhotos =
      included.photos && dayPhotos.length > 0
        ? await Promise.all(
            dayPhotos.map(async (p) => ({
              ...p,
              img: await loadImageElement(p.src),
            }))
          )
        : [];
    const validPhotos = loadedPhotos.filter((p) => p.img !== null);
    const photoLookup = new Map<string, { img: HTMLImageElement; size: PhotoSize }>();
    validPhotos.forEach((p) => {
      if (p.img) {
        photoLookup.set(`${p.entryId}::${p.imgIdx}`, { img: p.img, size: p.size });
      }
    });

    const computePhotoDrawRect = (
      img: HTMLImageElement | null,
      size: PhotoSize,
      containerW = innerW
    ): { drawW: number; drawH: number } => {
      const maxW =
        size === 'sm'
          ? Math.round(containerW * 0.46)
          : size === 'lg'
          ? containerW - 44
          : Math.round(containerW * 0.7);
      const maxH = size === 'sm' ? 350 : size === 'lg' ? 660 : 500;
      const natW = Math.max(1, img ? img.naturalWidth || img.width : 4);
      const natH = Math.max(1, img ? img.naturalHeight || img.height : 3);
      const scale = Math.min(maxW / natW, maxH / natH);
      return {
        drawW: Math.max(1, Math.round(natW * scale)),
        drawH: Math.max(1, Math.round(natH * scale)),
      };
    };

    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');
    if (!mCtx) return null;

    type CompactKey = 'weather' | 'tarot' | 'sleep' | 'mood' | 'finance' | 'goals';

    const measureCompactCardHeight = (key: CompactKey, cardW: number): number => {
      const contentW = cardW - 48;
      if (key === 'weather') return 118;
      if (key === 'tarot' && tarotCard) {
        mCtx.font = '400 19px "IBM Plex Sans Thai", sans-serif';
        const lines = splitWrappedLines(
          mCtx,
          isEn ? tarotCard.generalEn : tarotCard.t,
          contentW,
          3
        );
        return Math.max(122, 82 + lines.length * 26);
      }
      if (key === 'sleep') {
        let h = 92;
        if (dayLog.sleepHours != null || dayLog.sleepQuality) h += 30;
        const dreamSummary = dreamEntries.map((d) => d.content).join(' · ');
        if (dreamSummary) {
          mCtx.font = '400 19px "IBM Plex Sans Thai", sans-serif';
          const lines = splitWrappedLines(mCtx, dreamSummary, contentW, 3);
          h += lines.length * 26 + 10;
        }
        return Math.max(124, h);
      }
      if (key === 'mood') {
        let h = 88;
        const text = dayLog.moodReason || dayLog.bedtimeStory || '';
        if (text) {
          mCtx.font = '400 20px "IBM Plex Sans Thai", sans-serif';
          const lines = splitWrappedLines(mCtx, `“${text}”`, contentW, 3);
          h += lines.length * 28 + 10;
        }
        if (loggedActivities.length > 0) h += 34;
        return Math.max(124, h);
      }
      if (key === 'finance') {
        let rows = 0;
        if (dayFinance.income > 0) rows++;
        if (dayFinance.expense > 0) rows++;
        if (dayFinance.saving > 0) rows++;
        if (dayLog.noSpendingDay && rows === 0) rows = 1;
        return Math.max(122, 74 + Math.max(1, rows) * 30);
      }
      if (key === 'goals') {
        return Math.max(122, 72 + Math.min(4, dayGoalHighlights.length) * 32);
      }
      return 120;
    };

    const measureEntryHeight = (entry: BuJoEntry, containerW: number): number => {
      mCtx.font = '400 22px "IBM Plex Sans Thai", sans-serif';
      const timeLabel = sortMode === 'time' ? getEntryTimeLabel(entry) : '';
      const textMaxW = containerW - (timeLabel ? 160 : 88);
      const lines = splitWrappedLines(mCtx, entry.content, textMaxW, 4);
      let blockH = Math.max(46, lines.length * 30 + 20);
      if (included.photos && entry.images && entry.images.length > 0) {
        entry.images.forEach((_, imgIdx) => {
          const loaded = photoLookup.get(`${entry.id}::${imgIdx}`);
          if (loaded) {
            const { drawH } = computePhotoDrawRect(loaded.img, loaded.size, containerW - 44);
            blockH += drawH + 38;
          }
        });
      }
      return blockH;
    };

    const topCompacts: CompactKey[] = [];
    if (showWeather) topCompacts.push('weather');
    if (showTarot) topCompacts.push('tarot');
    if (showSleep) topCompacts.push('sleep');
    if (showMood) topCompacts.push('mood');

    const bottomCompacts: CompactKey[] = [];
    if (showFinance) bottomCompacts.push('finance');
    if (showGoals) bottomCompacts.push('goals');

    const isZigZag = layoutId === 'torn_zigzag';

    const buildRows = (items: CompactKey[]) => {
      const rows: { items: CompactKey[]; cardW: number; rowH: number }[] = [];
      if (isZigZag) {
        const zigW = Math.round(innerW * 0.88);
        items.forEach((key) => {
          rows.push({
            items: [key],
            cardW: zigW,
            rowH: measureCompactCardHeight(key, zigW),
          });
        });
        return rows;
      }
      for (let i = 0; i < items.length; i += 2) {
        if (i + 1 < items.length) {
          const left = items[i];
          const right = items[i + 1];
          const h = Math.max(
            measureCompactCardHeight(left, halfW),
            measureCompactCardHeight(right, halfW)
          );
          rows.push({ items: [left, right], cardW: halfW, rowH: h });
        } else {
          const single = items[i];
          rows.push({
            items: [single],
            cardW: innerW,
            rowH: measureCompactCardHeight(single, innerW),
          });
        }
      }
      return rows;
    };

    const topRows = buildRows(topCompacts);
    const bottomRows = buildRows(bottomCompacts);

    // Measure total height
    let calcY = 248;
    topRows.forEach((r) => {
      calcY += r.rowH + 34;
    });

    let notesCardH = 0;
    if (showNotes) {
      notesCardH = 82;
      if (sortMode === 'story') {
        groupedEntriesByStory.forEach((group) => {
          notesCardH += 42;
          group.items.slice(0, 12).forEach((entry) => {
            notesCardH += measureEntryHeight(entry, innerW - 44) + 14;
          });
          notesCardH += 10;
        });
      } else {
        visibleNoteEntries.slice(0, 18).forEach((entry) => {
          notesCardH += measureEntryHeight(entry, innerW - 44) + 14;
        });
      }
      notesCardH += 22;
      calcY += notesCardH + 38;
    } else if (showFallbackPhotos) {
      let ph = 80;
      validPhotos.forEach((p) => {
        const { drawH } = computePhotoDrawRect(p.img, p.size, innerW - 44);
        ph += drawH + 54;
      });
      notesCardH = ph;
      calcY += notesCardH + 36;
    }

    bottomRows.forEach((r) => {
      calcY += r.rowH + 34;
    });
    // Reserve space for the Mood-Synced Corner Healing Note card + Footer Signature
    calcY += 256;

    const totalHeight = Math.max(1060, Math.min(5900, calcY));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = totalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // 1. Outer desk / paper mat background
    ctx.fillStyle = activePaperTheme.outerCanvasBg;
    ctx.fillRect(0, 0, width, totalHeight);

    // 2. Main Bullet Journal Sheet
    ctx.save();
    ctx.shadowColor = 'rgba(42, 34, 24, 0.1)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = activePaperTheme.sheetCanvasBg;
    ctx.strokeStyle = activePaperTheme.borderHex;
    ctx.lineWidth = activePaperTheme.dashedFrame ? 3 : 2.2;
    if (activePaperTheme.dashedFrame) ctx.setLineDash([12, 8]);
    drawRoundedRect(ctx, 36, 44, width - 72, totalHeight - 88, 34);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.stroke();
    ctx.restore();

    // Clip inner paper texture to sheet
    ctx.save();
    drawRoundedRect(ctx, 38, 46, width - 76, totalHeight - 92, 32);
    ctx.clip();

    const effectivePattern =
      layoutId === 'ruled_notebook' ? 'lines' : activePaperTheme.patternType;

    if (effectivePattern === 'dots') {
      ctx.fillStyle = activePaperTheme.patternRgba;
      for (let gx = 64; gx < width - 50; gx += 28) {
        for (let gy = 74; gy < totalHeight - 54; gy += 28) {
          ctx.beginPath();
          ctx.arc(gx, gy, 1.45, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (effectivePattern === 'grid') {
      ctx.strokeStyle = activePaperTheme.patternRgba;
      ctx.lineWidth = 1;
      for (let gx = 54; gx < width - 44; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 46);
        ctx.lineTo(gx, totalHeight - 46);
        ctx.stroke();
      }
      for (let gy = 54; gy < totalHeight - 44; gy += 32) {
        ctx.beginPath();
        ctx.moveTo(38, gy);
        ctx.lineTo(width - 38, gy);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = activePaperTheme.patternRgba;
      ctx.lineWidth = 1.2;
      for (let gy = 96; gy < totalHeight - 56; gy += 36) {
        ctx.beginPath();
        ctx.moveTo(46, gy);
        ctx.lineTo(width - 46, gy);
        ctx.stroke();
      }
    }

    // Notebook vertical margin & binder punch holes for ruled_notebook
    if (isRuledBook) {
      ctx.strokeStyle = 'rgba(217, 118, 134, 0.32)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(92, 46);
      ctx.lineTo(92, totalHeight - 46);
      ctx.stroke();

      const holeCount = Math.max(8, Math.floor((totalHeight - 160) / 96));
      for (let i = 0; i < holeCount; i++) {
        const hy = 96 + (i * (totalHeight - 192)) / Math.max(1, holeCount - 1);
        ctx.fillStyle = activePaperTheme.outerCanvasBg;
        ctx.strokeStyle = 'rgba(62, 54, 42, 0.22)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(64, hy, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();

    // Top Center Translucent Plaid Washi Tape + Mood-Synced Header Doodles & Cat Postage Stamp
    drawPlaidWashiTapeOnCanvas(ctx, width / 2, 46, 210, 38, -0.03, activePaperTheme.washiColor);
    if (resolvedMoodThemeId === 'mood_sunny') {
      drawDoodleSunOnCanvas(ctx, padLeft + 34, 126, 1.05, '#E7A23A');
      drawDoodleStarOnCanvas(ctx, padLeft + 84, 102, 9, '#E7A23A');
      if (decorPack !== 'minimal_stationery') {
        drawCatStampOnCanvas(ctx, width - padRight - 42, 124, activeMoodMeta.stampColor, activeMoodMeta.stampLabel);
      } else {
        drawDoodleFlowerOnCanvas(ctx, width - padRight - 30, 126, 1, '#EE9B7A');
      }
    } else if (resolvedMoodThemeId === 'mood_calm') {
      drawDoodleCoffeeOnCanvas(ctx, padLeft + 34, 128, 1.05, '#8C6239');
      drawDoodleLeafOnCanvas(ctx, padLeft + 82, 106, 0.9, '#5E916F');
      if (decorPack !== 'minimal_stationery') {
        drawCatStampOnCanvas(ctx, width - padRight - 42, 124, activeMoodMeta.stampColor, activeMoodMeta.stampLabel);
      } else {
        drawDoodleCloudOnCanvas(ctx, width - padRight - 36, 124, 1.05, '#8CA894');
      }
    } else if (resolvedMoodThemeId === 'mood_night_rest') {
      drawDoodleMoonOnCanvas(ctx, padLeft + 34, 126, 1.05, '#846BB3');
      drawDoodleStarOnCanvas(ctx, padLeft + 84, 104, 9, '#C9A43B');
      if (decorPack !== 'minimal_stationery') {
        drawCatStampOnCanvas(ctx, width - padRight - 42, 124, activeMoodMeta.stampColor, activeMoodMeta.stampLabel);
      } else {
        drawDoodleBlanketOnCanvas(ctx, width - padRight - 36, 128, 1.05, '#8C74BC');
      }
    } else {
      // mood_rainy_hug
      drawDoodleRainCloudOnCanvas(ctx, padLeft + 36, 126, 1.05, '#5D92BD');
      if (decorPack !== 'minimal_stationery') {
        drawCatStampOnCanvas(ctx, width - padRight - 42, 124, activeMoodMeta.stampColor, activeMoodMeta.stampLabel);
      } else {
        drawDoodleUmbrellaOnCanvas(ctx, width - padRight - 34, 126, 1.05, '#E7A8BC', '#9B5870');
      }
    }

    // Diary Title & Date Header
    let y = 122;
    ctx.fillStyle = activePaperTheme.isMoodTheme ? activeMoodMeta.accentHex : accentMeta.hex;
    ctx.font = '600 20px "IBM Plex Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      isEn ? 'Daily Scrapbook' : 'สมุดไดอารี่ประจำวัน',
      width / 2,
      y
    );

    y += 46;
    ctx.fillStyle = '#1A2620';
    ctx.font = '700 34px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(fullDateLabel, width / 2, y);

    // Subtle hand-dashed underline
    y += 26;
    ctx.save();
    ctx.strokeStyle = 'rgba(26, 38, 32, 0.14)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(padLeft + 40, y);
    ctx.lineTo(width - padRight - 40, y);
    ctx.stroke();
    ctx.restore();
    y += 38;

    // Style dictionary for each compact scrapbook piece
    const compactStyleMap: Record<
      CompactKey,
      {
        bg: string;
        border: string;
        titleColor: string;
        washi: WashiColor;
        deco: 'tape-top' | 'tape-corner' | 'clip';
      }
    > = {
      weather: {
        bg: '#EEF7FE',
        border: '#B9D9F4',
        titleColor: '#23527A',
        washi: 'sky',
        deco: 'tape-corner',
      },
      tarot: {
        bg: '#F8F2FE',
        border: '#D7C0F0',
        titleColor: '#5D3583',
        washi: 'lavender',
        deco: 'clip',
      },
      sleep: {
        bg: '#F3F1FE',
        border: '#C9C0F0',
        titleColor: '#483D8B',
        washi: 'lavender',
        deco: 'tape-top',
      },
      mood: {
        bg: '#FFF4F7',
        border: '#F0C4D4',
        titleColor: '#9C3B5E',
        washi: 'pink',
        deco: 'tape-top',
      },
      finance: {
        bg: '#EFFAF3',
        border: '#B4DFC5',
        titleColor: '#22583D',
        washi: 'mint',
        deco: 'tape-corner',
      },
      goals: {
        bg: '#FFFBE8',
        border: '#EBDA9A',
        titleColor: '#875C0C',
        washi: 'honey',
        deco: 'clip',
      },
    };

    const drawScrapbookCardFrame = (
      x: number,
      topY: number,
      w: number,
      h: number,
      style: { bg: string; border: string; washi: WashiColor; deco: 'tape-top' | 'tape-corner' | 'clip' },
      angleRad: number,
      indexSeed: number
    ) => {
      ctx.save();
      ctx.translate(x + w / 2, topY + h / 2);
      ctx.rotate(angleRad);
      ctx.translate(-(x + w / 2), -(topY + h / 2));

      // Soft handmade lifted shadow
      ctx.shadowColor = 'rgba(42, 34, 24, 0.11)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 5;

      ctx.fillStyle = style.bg;
      ctx.strokeStyle = style.border;
      ctx.lineWidth = layoutId === 'pastel_cloud' ? 2.5 : 1.8;

      if (layoutId === 'torn_zigzag') {
        drawTornCardPathOnCanvas(ctx, x, topY, w, h, true, true);
      } else if (layoutId === 'sticky_scrapbook') {
        drawRoundedRect(ctx, x, topY, w, h, 8);
      } else if (layoutId === 'pastel_cloud') {
        ctx.setLineDash([7, 6]);
        drawRoundedRect(ctx, x, topY, w, h, 30);
      } else {
        drawRoundedRect(ctx, x, topY, w, h, 20);
      }
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle ruled lines inside card for ruled_notebook
      if (layoutId === 'ruled_notebook') {
        ctx.strokeStyle = 'rgba(138, 121, 93, 0.14)';
        ctx.lineWidth = 1;
        for (let ly = topY + 42; ly < topY + h - 14; ly += 28) {
          ctx.beginPath();
          ctx.moveTo(x + 16, ly);
          ctx.lineTo(x + w - 16, ly);
          ctx.stroke();
        }
      }

      // Corner Fastener Decoration: Cat Paperclip, Mini Binder Clip, Pushpin, or Diagonal Washi Tape
      if (layoutId === 'sticky_scrapbook') {
        const pinColor =
          style.washi === 'pink'
            ? '#E98CA8'
            : style.washi === 'sky'
            ? '#79B6E8'
            : style.washi === 'mint'
            ? '#6FC093'
            : '#E8B85C';
        drawPushPinOnCanvas(ctx, x + w / 2, topY + 6, pinColor, style.border);
        if (decorPack === 'handmade_full') {
          drawPlaidWashiTapeOnCanvas(ctx, x + w - 28, topY + h - 4, 72, 18, -0.52, style.washi);
        }
      } else if (layoutId === 'ruled_notebook') {
        if (indexSeed % 2 === 0) {
          drawCatPaperClipOnCanvas(ctx, x + w - 34, topY + 4, 0.14, '#B8892A');
        } else {
          drawMiniBinderClipOnCanvas(ctx, x + 42, topY - 4, -0.06, '#E3A2B6', '#C47B93');
        }
      } else if (style.deco === 'clip') {
        if (decorPack === 'minimal_stationery') {
          drawPaperClipOnCanvas(ctx, x + w - 34, topY + 4, 0.16, '#8B7B6B');
        } else {
          drawCatPaperClipOnCanvas(
            ctx,
            x + w - 34,
            topY + 4,
            0.14,
            style.washi === 'lavender' ? '#7C5BA6' : '#C48B3B'
          );
        }
      } else if (style.deco === 'tape-corner' || layoutId === 'torn_zigzag') {
        const leftCorner = indexSeed % 2 === 0;
        drawPlaidWashiTapeOnCanvas(
          ctx,
          leftCorner ? x + 36 : x + w - 36,
          topY + 4,
          104,
          26,
          leftCorner ? -0.45 : 0.45,
          style.washi
        );
        if (decorPack === 'handmade_full') {
          drawPlaidWashiTapeOnCanvas(
            ctx,
            leftCorner ? x + w - 30 : x + 30,
            topY + h - 4,
            72,
            18,
            leftCorner ? -0.48 : 0.48,
            style.washi
          );
        }
      } else {
        drawPlaidWashiTapeOnCanvas(
          ctx,
          x + w / 2,
          topY - 2,
          116,
          26,
          indexSeed % 2 === 0 ? -0.04 : 0.04,
          style.washi
        );
      }
    };

    const drawCompactCardContent = (
      key: CompactKey,
      x: number,
      topY: number,
      w: number,
      h: number,
      angleRad: number,
      indexSeed: number
    ) => {
      const style = compactStyleMap[key];
      drawScrapbookCardFrame(x, topY, w, h, style, angleRad, indexSeed);

      ctx.textAlign = 'left';
      const innerX = x + 24;
      const contentW = w - 48;

      if (key === 'weather' && weather) {
        ctx.fillStyle = style.titleColor;
        ctx.font = '700 20px "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(isEn ? '☁️ Weather Note' : '☁️ สภาพอากาศวันนี้', innerX, topY + 42);
        ctx.fillStyle = '#1A2620';
        ctx.font = '700 24px "JetBrains Mono", "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(`${weather.temperatureC}°C · ${weather.conditionTh}`, innerX, topY + 76);
        ctx.fillStyle = '#5E6B63';
        ctx.font = '400 18px "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(weather.locationLabel, innerX, topY + 104);
      } else if (key === 'tarot' && tarotCard) {
        ctx.fillStyle = style.titleColor;
        ctx.font = '700 20px "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(
          isEn ? `✨ Tarot: ${tarotCard.n}` : `✨ ไพ่ประจำวัน: ${tarotCard.n}`,
          innerX,
          topY + 42
        );
        ctx.fillStyle = '#3B2D4B';
        ctx.font = '400 19px "IBM Plex Sans Thai", sans-serif';
        const lines = splitWrappedLines(
          ctx,
          isEn ? tarotCard.generalEn : tarotCard.t,
          contentW,
          3
        );
        lines.forEach((ln, idx) => ctx.fillText(ln, innerX, topY + 74 + idx * 26));
      } else if (key === 'sleep') {
        ctx.fillStyle = style.titleColor;
        ctx.font = '700 20px "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(isEn ? '🌙 Sleep & Dream' : '🌙 การนอนหลับ & ความฝัน', innerX, topY + 42);
        let sy = topY + 74;
        if (dayLog.sleepHours != null || dayLog.sleepQuality) {
          ctx.fillStyle = '#252142';
          ctx.font = '600 20px "IBM Plex Sans Thai", sans-serif';
          const bits: string[] = [];
          if (dayLog.sleepHours != null) {
            bits.push(isEn ? `${dayLog.sleepHours} hrs` : `${dayLog.sleepHours} ชม.`);
          }
          if (dayLog.sleepQuality) bits.push(dayLog.sleepQuality);
          const wake = getWakeFeelingLabel(dayLog.wakeFeeling, isEn);
          if (wake) bits.push(wake);
          ctx.fillText(bits.join(' · '), innerX, sy);
          sy += 30;
        }
        const dreamSummary = dreamEntries.map((d) => d.content).join(' · ');
        if (dreamSummary) {
          ctx.fillStyle = '#4B446A';
          ctx.font = '400 19px "IBM Plex Sans Thai", sans-serif';
          const lines = splitWrappedLines(ctx, dreamSummary, contentW, 3);
          lines.forEach((ln, idx) => ctx.fillText(ln, innerX, sy + idx * 26));
        }
      } else if (key === 'mood') {
        ctx.fillStyle = style.titleColor;
        ctx.font = '700 20px "IBM Plex Sans Thai", sans-serif';
        const moodHeading = moodMeta
          ? `${moodMeta.emoji} ${isEn ? moodMeta.labelEn : moodMeta.labelTh}`
          : isEn
          ? '💭 Mood & Feelings'
          : '💭 ความรู้สึกวันนี้';
        ctx.fillText(moodHeading, innerX, topY + 42);
        let my = topY + 74;
        const reflection = dayLog.moodReason || dayLog.bedtimeStory || '';
        if (reflection) {
          ctx.fillStyle = '#2B3630';
          ctx.font = '400 20px "IBM Plex Sans Thai", sans-serif';
          const lines = splitWrappedLines(ctx, `“${reflection}”`, contentW, 3);
          lines.forEach((ln) => {
            ctx.fillText(ln, innerX, my);
            my += 28;
          });
        }
        if (loggedActivities.length > 0) {
          ctx.fillStyle = '#6A5660';
          ctx.font = '500 17px "IBM Plex Sans Thai", sans-serif';
          const actLine = loggedActivities
            .slice(0, 4)
            .map((a) => `${a.emoji} ${isEn ? a.labelEn || a.labelTh : a.labelTh}`)
            .join('  ');
          ctx.fillText(actLine, innerX, my + 8);
        }
      } else if (key === 'finance') {
        ctx.fillStyle = style.titleColor;
        ctx.font = '700 20px "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(isEn ? '💰 Finance Note' : '💰 สรุปการเงินวันนี้', innerX, topY + 42);
        let fy = topY + 74;
        ctx.font = '600 19px "JetBrains Mono", "IBM Plex Sans Thai", monospace';
        if (dayFinance.income > 0) {
          ctx.fillStyle = '#2F6B4F';
          ctx.fillText(
            `${isEn ? 'Income' : 'รายรับ'} +${fmtMoney(dayFinance.income)}`,
            innerX,
            fy
          );
          fy += 29;
        }
        if (dayFinance.expense > 0) {
          ctx.fillStyle = '#8B3A71';
          ctx.fillText(
            `${isEn ? 'Expense' : 'รายจ่าย'} -${fmtMoney(dayFinance.expense)}`,
            innerX,
            fy
          );
          fy += 29;
        }
        if (dayFinance.saving > 0) {
          ctx.fillStyle = '#8C5E0B';
          ctx.fillText(
            `${isEn ? 'Saved' : 'ออมเงิน'} ${fmtMoney(dayFinance.saving)}`,
            innerX,
            fy
          );
          fy += 29;
        }
        if (dayLog.noSpendingDay && dayFinance.expense === 0) {
          ctx.fillStyle = '#2F6B4F';
          ctx.fillText(isEn ? '✨ No-Spend Day!' : '✨ วันนี้ไม่ใช้จ่ายเลย!', innerX, fy);
        }
      } else if (key === 'goals') {
        ctx.fillStyle = style.titleColor;
        ctx.font = '700 20px "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(isEn ? '🎯 Goals Progressed' : '🎯 เป้าหมายที่เดินหน้า', innerX, topY + 42);
        ctx.fillStyle = '#2B3630';
        ctx.font = '400 19px "IBM Plex Sans Thai", sans-serif';
        dayGoalHighlights.slice(0, 4).forEach((item, idx) => {
          const line = `• ${item.goal.title} (+${item.logged.toLocaleString(numLocale)} ${item.goal.unit})`;
          const clipped = splitWrappedLines(ctx, line, contentW, 1)[0] || line;
          ctx.fillText(clipped, innerX, topY + 74 + idx * 30);
        });
      }

      // Bottom-right hand-drawn Cat & Botanical Corner Doodles on PNG
      if (decorPack !== 'minimal_stationery') {
        if (key === 'sleep') {
          drawSleepingCatDoodleOnCanvas(ctx, x + w - 42, topY + h - 24, 0.92, '#6A5B9E');
        } else if (key === 'weather') {
          drawCatFaceDoodleOnCanvas(ctx, x + w - 30, topY + h - 24, 0.85, '#3E73A3');
        } else if (key === 'mood') {
          drawDoodleFlowerOnCanvas(ctx, x + w - 28, topY + h - 24, 0.78, '#E087A6');
        } else if (key === 'goals') {
          drawCatPawPrintsOnCanvas(ctx, x + w - 50, topY + h - 20, '#B8892A');
        } else if (key === 'finance') {
          drawCatFaceDoodleOnCanvas(ctx, x + w - 30, topY + h - 24, 0.82, '#3C7A59');
        } else if (key === 'tarot') {
          drawDoodleStarOnCanvas(ctx, x + w - 26, topY + h - 22, 11, '#8C62BA');
        }
      }

      ctx.restore();
    };

    // Draw Top Compact Collage Rows
    let cardCounter = 0;
    const renderCompactRows = (rows: { items: CompactKey[]; cardW: number; rowH: number }[]) => {
      rows.forEach((row) => {
        if (row.items.length === 2) {
          const tiltA = layoutId === 'ruled_notebook' ? -0.008 : -0.018;
          const tiltB = layoutId === 'ruled_notebook' ? 0.008 : 0.02;
          drawCompactCardContent(row.items[0], padLeft, y, row.cardW, row.rowH, tiltA, cardCounter++);
          drawCompactCardContent(
            row.items[1],
            padLeft + row.cardW + colGap,
            y,
            row.cardW,
            row.rowH,
            tiltB,
            cardCounter++
          );
        } else {
          const isRightZig = isZigZag && cardCounter % 2 === 1;
          const x = isZigZag ? (isRightZig ? width - padRight - row.cardW : padLeft) : padLeft;
          const tilt = isZigZag
            ? isRightZig
              ? 0.022
              : -0.022
            : layoutId === 'ruled_notebook'
            ? 0
            : cardCounter % 2 === 0
            ? -0.01
            : 0.01;
          drawCompactCardContent(row.items[0], x, y, row.cardW, row.rowH, tilt, cardCounter++);
        }
        y += row.rowH + 34;
      });
    };

    renderCompactRows(topRows);

    // Draw Centerpiece Notes & Polaroid Photos Scrapbook Card
    if (showNotes) {
      const cardX = padLeft;
      const cardW = innerW;
      const cardTop = y;

      // Cute peeking cat sitting right on top right of the Notes sheet!
      drawPeekingCatOnCanvas(
        ctx,
        cardX + cardW - 96,
        cardTop - 10,
        1.05,
        layoutId === 'torn_zigzag' ? 'calico' : 'ginger'
      );

      ctx.save();
      ctx.shadowColor = 'rgba(42, 34, 24, 0.1)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = 'rgba(138, 121, 93, 0.28)';
      ctx.lineWidth = 2;
      if (layoutId === 'torn_zigzag') {
        drawTornCardPathOnCanvas(ctx, cardX, cardTop, cardW, notesCardH, true, true);
      } else {
        drawRoundedRect(ctx, cardX, cardTop, cardW, notesCardH, layoutId === 'pastel_cloud' ? 30 : 22);
      }
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.stroke();
      ctx.restore();

      // Subtle notebook lines inside the notes card
      ctx.save();
      ctx.strokeStyle = 'rgba(138, 121, 93, 0.11)';
      ctx.lineWidth = 1;
      for (let ly = cardTop + 68; ly < cardTop + notesCardH - 18; ly += 32) {
        ctx.beginPath();
        ctx.moveTo(cardX + 22, ly);
        ctx.lineTo(cardX + cardW - 22, ly);
        ctx.stroke();
      }
      ctx.restore();

      drawPlaidWashiTapeOnCanvas(
        ctx,
        cardX + 96,
        cardTop - 2,
        134,
        28,
        -0.06,
        activeMoodMeta.washiSecondary
      );
      if (decorPack !== 'minimal_stationery') {
        drawCatPawPrintsOnCanvas(ctx, cardX + cardW - 62, cardTop + notesCardH - 22, '#B07B3C');
      }

      let ny = cardTop + 46;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1A2620';
      ctx.font = '700 22px "IBM Plex Sans Thai", sans-serif';
      ctx.fillText(
        sortMode === 'story'
          ? isEn
            ? '📖 Daily Stories & Completed Tasks'
            : '📖 บันทึกและเรื่องราววันนี้ (ตามเรื่องราว)'
          : isEn
          ? '📝 Daily Journal & Tasks'
          : '📝 บันทึกและงานที่ทำสำเร็จวันนี้',
        cardX + 26,
        ny
      );
      ny += 28;

      const drawCanvasEntry = (entry: BuJoEntry) => {
        const icon =
          entry.status === 'done'
            ? '☑'
            : entry.type === 'meal'
            ? '🍲'
            : entry.type === 'dream'
            ? '🌙'
            : entry.type === 'idea'
            ? '💡'
            : entry.type === 'priority'
            ? '★'
            : '•';
        const timeLabel = sortMode === 'time' ? getEntryTimeLabel(entry) : '';
        const textStartX = cardX + (timeLabel ? 142 : 66);
        const textMaxW = cardW - (timeLabel ? 174 : 98);

        ctx.font = '400 22px "IBM Plex Sans Thai", sans-serif';
        const lines = splitWrappedLines(ctx, entry.content, textMaxW, 4);
        const textBlockH = Math.max(44, lines.length * 30 + 18);

        if (timeLabel) {
          ctx.fillStyle = '#6D7A72';
          ctx.font = '600 17px "JetBrains Mono", monospace';
          ctx.fillText(timeLabel, cardX + 26, ny + 26);
        }

        ctx.fillStyle = entry.status === 'done' ? '#2F6B4F' : accentMeta.hex;
        ctx.font = '700 21px "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(icon, cardX + (timeLabel ? 104 : 28), ny + 26);

        ctx.fillStyle = entry.status === 'done' ? '#6D7A72' : '#1A2620';
        ctx.font = '400 22px "IBM Plex Sans Thai", sans-serif';
        lines.forEach((ln, idx) => {
          ctx.fillText(ln, textStartX, ny + 26 + idx * 30);
        });

        ny += textBlockH;

        // Draw Polaroid-framed inline photos preserving natural aspect ratio
        if (included.photos && entry.images && entry.images.length > 0) {
          entry.images.forEach((_, imgIdx) => {
            const loaded = photoLookup.get(`${entry.id}::${imgIdx}`);
            if (!loaded) return;
            const rect = computePhotoDrawRect(loaded.img, loaded.size, cardW - 64);
            const drawX = cardX + Math.round((cardW - rect.drawW) / 2);
            const drawY = ny + 12;

            ctx.save();
            ctx.shadowColor = 'rgba(42, 34, 24, 0.14)';
            ctx.shadowBlur = 12;
            ctx.shadowOffsetY = 4;
            ctx.fillStyle = '#FFFFFF';
            ctx.strokeStyle = 'rgba(26, 38, 32, 0.12)';
            ctx.lineWidth = 1.5;
            drawRoundedRect(ctx, drawX - 10, drawY - 10, rect.drawW + 20, rect.drawH + 28, 12);
            ctx.fill();
            ctx.shadowColor = 'transparent';
            ctx.stroke();

            ctx.save();
            drawRoundedRect(ctx, drawX, drawY, rect.drawW, rect.drawH, 8);
            ctx.clip();
            ctx.drawImage(loaded.img, drawX, drawY, rect.drawW, rect.drawH);
            ctx.restore();

            drawPlaidWashiTapeOnCanvas(ctx, drawX + rect.drawW / 2, drawY - 8, 86, 20, -0.04, 'pink');
            ctx.restore();

            ny += rect.drawH + 40;
          });
        }
        ny += 12;
      };

      if (sortMode === 'story') {
        groupedEntriesByStory.forEach((group) => {
          ctx.fillStyle = accentMeta.hex;
          ctx.font = '700 20px "IBM Plex Sans Thai", sans-serif';
          ctx.fillText(`${group.emoji} ${group.label}`, cardX + 26, ny + 22);
          ny += 36;
          group.items.slice(0, 12).forEach(drawCanvasEntry);
          ny += 8;
        });
      } else {
        visibleNoteEntries.slice(0, 18).forEach(drawCanvasEntry);
      }

      y += notesCardH + 38;
    } else if (showFallbackPhotos) {
      const cardX = padLeft;
      const cardW = innerW;
      let py = y + 44;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1A2620';
      ctx.font = '700 22px "IBM Plex Sans Thai", sans-serif';
      ctx.fillText(isEn ? '📸 Photo Memories' : '📸 ภาพความทรงจำวันนี้', cardX + 12, py);
      py += 26;

      for (const p of validPhotos) {
        if (!p.img) continue;
        const rect = computePhotoDrawRect(p.img, p.size, cardW - 44);
        const drawX = cardX + Math.round((cardW - rect.drawW) / 2);

        ctx.save();
        ctx.shadowColor = 'rgba(42, 34, 24, 0.14)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 5;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = 'rgba(26, 38, 32, 0.12)';
        ctx.lineWidth = 1.8;
        drawRoundedRect(ctx, drawX - 12, py - 10, rect.drawW + 24, rect.drawH + 32, 14);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.stroke();

        ctx.save();
        drawRoundedRect(ctx, drawX, py, rect.drawW, rect.drawH, 10);
        ctx.clip();
        ctx.drawImage(p.img, drawX, py, rect.drawW, rect.drawH);
        ctx.restore();
        drawPlaidWashiTapeOnCanvas(ctx, drawX + rect.drawW / 2, py - 8, 92, 22, 0.04, 'honey');
        ctx.restore();

        py += rect.drawH + 46;
      }
      y = py + 12;
    }

    // Draw Bottom Compact Collage Rows (Finance & Goals)
    renderCompactRows(bottomRows);

    // Draw Mood-Synced Corner Healing Note Strip + Companion Cat & Mood Doodle
    const healH = 122;
    const healY = Math.min(y + 6, totalHeight - 104 - healH);
    const healX = padLeft;
    const healW = innerW;
    ctx.save();
    ctx.shadowColor = 'rgba(42, 34, 24, 0.08)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = activeMoodMeta.healingCardBg;
    ctx.strokeStyle = activeMoodMeta.healingCardBorder;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    drawRoundedRect(ctx, healX, healY, healW, healH, 24);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Diagonal Washi Tape at top-left of healing note
    drawPlaidWashiTapeOnCanvas(
      ctx,
      healX + 46,
      healY + 2,
      86,
      20,
      -0.36,
      activeMoodMeta.washiSecondary
    );

    // Mood-specific secondary doodle on left + companion cat on right
    if (resolvedMoodThemeId === 'mood_sunny') {
      drawDoodleFlowerOnCanvas(ctx, healX + 48, healY + healH / 2 + 6, 0.95, '#EE9B7A');
      drawCheerfulCatDoodleOnCanvas(ctx, healX + healW - 56, healY + healH / 2 + 4, 1.15, '#B56B2A');
    } else if (resolvedMoodThemeId === 'mood_calm') {
      drawDoodleCloudOnCanvas(ctx, healX + 50, healY + healH / 2 + 6, 0.95, '#8CA894');
      drawSleepingCatDoodleOnCanvas(ctx, healX + healW - 60, healY + healH / 2 + 8, 1.05, '#8C6239');
    } else if (resolvedMoodThemeId === 'mood_night_rest') {
      drawDoodleBlanketOnCanvas(ctx, healX + 50, healY + healH / 2 + 6, 1, '#8C74BC');
      drawSleepingCatDoodleOnCanvas(ctx, healX + healW - 60, healY + healH / 2 + 8, 1.05, '#6E53A3');
    } else {
      drawDoodleSproutOnCanvas(ctx, healX + 48, healY + healH / 2 + 6, 1.05, '#4F8F6B');
      drawComfortCatDoodleOnCanvas(ctx, healX + healW - 56, healY + healH / 2 + 6, 1.15, '#567899', '#D985A2');
    }

    // Healing Note Text (clean natural message without header badge or quotation marks)
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = activeMoodMeta.healingTextColor;
    ctx.font = '600 22px "IBM Plex Sans Thai", sans-serif';
    const quoteText = isEn ? activeMoodMeta.healingQuoteEn : activeMoodMeta.healingQuoteTh;
    const quoteLines = splitWrappedLines(ctx, quoteText, healW - 210, 2);
    const startTextY = quoteLines.length === 1 ? healY + healH / 2 + 8 : healY + healH / 2 - 7;
    quoteLines.forEach((ln, idx) => {
      ctx.fillText(ln, healX + healW / 2, startTextY + idx * 32);
    });
    ctx.restore();

    // Footer Signature
    ctx.fillStyle = '#6D7A72';
    ctx.font = '500 19px "IBM Plex Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `🐾 Cattery Journal - Daily Trackers · ${selectedDate}`,
      width / 2,
      totalHeight - 66
    );

    return await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/png')
    );
  };

  const handleDownloadDiaryImage = async () => {
    setExportBusy(true);
    try {
      const blob = await renderDiaryPngBlob();
      if (!blob) {
        onActionToast?.(
          isEn ? 'Could not generate diary image' : 'ไม่สามารถสร้างภาพไดอารี่ได้ในขณะนี้'
        );
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cattery-scrapbook-${selectedDate}.png`;
      a.click();
      URL.revokeObjectURL(url);
      onActionToast?.(
        isEn ? 'Scrapbook image saved!' : 'บันทึกรูปภาพไดอารี่เรียบร้อยแล้ว!',
        `cattery-scrapbook-${selectedDate}.png`
      );
    } finally {
      setExportBusy(false);
    }
  };

  const handleShareDiaryImage = async () => {
    setExportBusy(true);
    try {
      const blob = await renderDiaryPngBlob();
      if (!blob) return;
      const file = new File([blob], `cattery-scrapbook-${selectedDate}.png`, {
        type: 'image/png',
      });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: isEn ? `Scrapbook Diary · ${selectedDate}` : `ไดอารี่ประจำวัน · ${selectedDate}`,
          text: isEn
            ? `My daily scrapbook from Cattery Journal (${selectedDate})`
            : `หน้าไดอารี่ประจำวันจาก Cattery Journal (${selectedDate})`,
          files: [file],
        });
        onActionToast?.(isEn ? 'Scrapbook shared!' : 'แชร์ภาพไดอารี่เรียบร้อยแล้ว');
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cattery-scrapbook-${selectedDate}.png`;
      a.click();
      URL.revokeObjectURL(url);
      onActionToast?.(
        isEn ? 'Saved PNG (ready to share!)' : 'บันทึกเป็นไฟล์ PNG แล้ว (พร้อมส่งแชร์ต่อได้ทันที)',
        `cattery-scrapbook-${selectedDate}.png`
      );
    } catch {
      // User cancelled share sheet
    } finally {
      setExportBusy(false);
    }
  };

  /* ==========================================================================
   * Scrapbook Card Wrapper Helpers (adapts dynamically to the 5 templates!)
   * ======================================================================== */
  const isZigZag = layoutId === 'torn_zigzag';
  const isCloud = layoutId === 'pastel_cloud';
  const isRuledBook = layoutId === 'ruled_notebook';
  const isSticky = layoutId === 'sticky_scrapbook';

  interface ScrapbookPieceConfig {
    bgClass: string;
    borderClass: string;
    tornFillClass: string;
    tornStrokeClass: string;
    washiColor: WashiColor;
    washiVariant: WashiVariant;
    clipColor: string;
    pinColor: string;
    pinRim: string;
    binderColor: string;
    binderAccent: string;
    cornerMode: 'cat-clip' | 'binder-clip' | 'corner-tape' | 'top-tape';
  }

  const PIECE_STYLES: Record<
    'weather' | 'tarot' | 'sleep' | 'mood' | 'finance' | 'goals',
    ScrapbookPieceConfig
  > = {
    weather: {
      bgClass: 'bg-[#EEF7FE] dark:bg-[#15222E]',
      borderClass: 'border-[#B9D9F4] dark:border-sky-400/25',
      tornFillClass: 'fill-[#EEF7FE] dark:fill-[#15222E]',
      tornStrokeClass: 'stroke-[#B9D9F4] dark:stroke-sky-400/25',
      washiColor: 'sky',
      washiVariant: 'checkered',
      clipColor: '#4E82B5',
      pinColor: '#82BBE8',
      pinRim: '#4E82B5',
      binderColor: '#B9D9F4',
      binderAccent: '#78ACD9',
      cornerMode: 'corner-tape',
    },
    tarot: {
      bgClass: 'bg-[#F8F2FE] dark:bg-[#21182C]',
      borderClass: 'border-[#D7C0F0] dark:border-purple-400/25',
      tornFillClass: 'fill-[#F8F2FE] dark:fill-[#21182C]',
      tornStrokeClass: 'stroke-[#D7C0F0] dark:stroke-purple-400/25',
      washiColor: 'lavender',
      washiVariant: 'dots',
      clipColor: '#7C5BA6',
      pinColor: '#C2A3EB',
      pinRim: '#8462B5',
      binderColor: '#D6C2F0',
      binderAccent: '#9B7AC9',
      cornerMode: 'cat-clip',
    },
    sleep: {
      bgClass: 'bg-[#F3F1FE] dark:bg-[#1A182D]',
      borderClass: 'border-[#C9C0F0] dark:border-indigo-400/25',
      tornFillClass: 'fill-[#F3F1FE] dark:fill-[#1A182D]',
      tornStrokeClass: 'stroke-[#C9C0F0] dark:stroke-indigo-400/25',
      washiColor: 'lavender',
      washiVariant: 'pawprint',
      clipColor: '#695CA8',
      pinColor: '#A89EE8',
      pinRim: '#6A5EA8',
      binderColor: '#C9C0F0',
      binderAccent: '#8678C9',
      cornerMode: 'corner-tape',
    },
    mood: {
      bgClass: 'bg-[#FFF4F7] dark:bg-[#271820]',
      borderClass: 'border-[#F0C4D4] dark:border-pink-400/25',
      tornFillClass: 'fill-[#FFF4F7] dark:fill-[#271820]',
      tornStrokeClass: 'stroke-[#F0C4D4] dark:stroke-pink-400/25',
      washiColor: 'pink',
      washiVariant: 'hearts',
      clipColor: '#C26183',
      pinColor: '#F09BB7',
      pinRim: '#C45B7B',
      binderColor: '#F2B8CB',
      binderAccent: '#D17D9A',
      cornerMode: 'top-tape',
    },
    finance: {
      bgClass: 'bg-[#EFFAF3] dark:bg-[#13231B]',
      borderClass: 'border-[#B4DFC5] dark:border-emerald-400/25',
      tornFillClass: 'fill-[#EFFAF3] dark:fill-[#13231B]',
      tornStrokeClass: 'stroke-[#B4DFC5] dark:stroke-emerald-400/25',
      washiColor: 'mint',
      washiVariant: 'stripes',
      clipColor: '#3E7A58',
      pinColor: '#86CCA2',
      pinRim: '#448A62',
      binderColor: '#B5DFC6',
      binderAccent: '#69AD86',
      cornerMode: 'binder-clip',
    },
    goals: {
      bgClass: 'bg-[#FFFBE8] dark:bg-[#241E12]',
      borderClass: 'border-[#EBDA9A] dark:border-amber-400/25',
      tornFillClass: 'fill-[#FFFBE8] dark:fill-[#241E12]',
      tornStrokeClass: 'stroke-[#EBDA9A] dark:stroke-amber-400/25',
      washiColor: 'honey',
      washiVariant: 'pawprint',
      clipColor: '#C48B3B',
      pinColor: '#F2CB74',
      pinRim: '#C48B3B',
      binderColor: '#F2DC96',
      binderAccent: '#C99F42',
      cornerMode: 'cat-clip',
    },
  };

  const showCatDoodles = decorPack !== 'minimal_stationery';
  const showSecondaryCornerTape = decorPack === 'handmade_full';

  const renderScrapbookPiece = (
    key: 'weather' | 'tarot' | 'sleep' | 'mood' | 'finance' | 'goals',
    index: number,
    spanFull: boolean,
    children: React.ReactNode
  ) => {
    const cfg = PIECE_STYLES[key];
    const isEven = index % 2 === 0;

    // Gentle authentic cut-and-paste rotation per layout
    const tiltClass = isRuledBook
      ? isEven
        ? '-rotate-[0.4deg]'
        : 'rotate-[0.5deg]'
      : isZigZag
      ? isEven
        ? '-rotate-[1.4deg] sm:w-[88%] sm:mr-auto'
        : 'rotate-[1.4deg] sm:w-[88%] sm:ml-auto'
      : isSticky
      ? isEven
        ? '-rotate-[1.3deg]'
        : 'rotate-[1.4deg]'
      : isCloud
      ? isEven
        ? '-rotate-[0.8deg]'
        : 'rotate-[0.9deg]'
      : isEven
      ? '-rotate-[1deg]'
      : 'rotate-[1.1deg]';

    const shapeClass = isZigZag
      ? 'border-x'
      : isSticky
      ? 'rounded-sm rounded-br-2xl border scrapbook-postit-shadow'
      : isCloud
      ? 'rounded-[28px] border-2 border-dashed shadow-xs'
      : isRuledBook
      ? 'rounded-xl border scrapbook-ruled-card shadow-xs'
      : 'rounded-2xl border scrapbook-postit-shadow';

    const renderTopCornerFastener = () => {
      // Sticky-note board: Matte Pushpin at top center/corner
      if (isSticky) {
        return (
          <ScrapbookPinSvg
            color={cfg.pinColor}
            rimColor={cfg.pinRim}
            size={24}
            className="absolute -top-0.5 left-1/2 -translate-x-1/2 z-20"
          />
        );
      }

      // Ruled notebook: alternate between Cat Paperclip & Mini Binder Clip
      if (isRuledBook) {
        if (isEven) {
          return showCatDoodles ? (
            <CatPaperClipSvg
              color={cfg.clipColor}
              size={34}
              className="absolute -top-2.5 right-3.5 z-20 rotate-12"
            />
          ) : (
            <PaperClipSvg
              color={cfg.clipColor}
              size={30}
              className="absolute -top-2 right-4 z-20 rotate-12"
            />
          );
        }
        return (
          <MiniBinderClipSvg
            color={cfg.binderColor}
            accentColor={cfg.binderAccent}
            size={30}
            className="absolute -top-2.5 left-4 z-20 -rotate-6"
          />
        );
      }

      // Zig-zag torn paper: diagonal corner Washi Tape + optional Cat Paperclip on opposite corner
      if (isZigZag) {
        return (
          <>
            <CornerWashiTape
              corner={isEven ? 'top-left' : 'top-right'}
              color={cfg.washiColor}
              variant={cfg.washiVariant}
              width={72}
              height={19}
            />
            {showCatDoodles && cfg.cornerMode === 'cat-clip' && (
              <CatPaperClipSvg
                color={cfg.clipColor}
                size={32}
                className={`absolute -top-2 z-20 ${
                  isEven ? 'right-3 rotate-12' : 'left-3 -rotate-12'
                }`}
              />
            )}
          </>
        );
      }

      // Collage Grid & Pastel Cloud: diverse per-card handmade fasteners
      if (cfg.cornerMode === 'cat-clip') {
        return (
          <>
            {showCatDoodles ? (
              <CatPaperClipSvg
                color={cfg.clipColor}
                size={34}
                className="absolute -top-2.5 right-3.5 z-20 rotate-[10deg]"
              />
            ) : (
              <PaperClipSvg
                color={cfg.clipColor}
                size={30}
                className="absolute -top-2 right-4 z-20 rotate-12"
              />
            )}
            {showSecondaryCornerTape && (
              <CornerWashiTape
                corner="top-left"
                color={cfg.washiColor}
                variant={cfg.washiVariant}
                width={56}
                height={15}
              />
            )}
          </>
        );
      }

      if (cfg.cornerMode === 'binder-clip') {
        return (
          <MiniBinderClipSvg
            color={cfg.binderColor}
            accentColor={cfg.binderAccent}
            size={31}
            className={`absolute -top-2.5 z-20 ${
              isEven ? 'left-4 -rotate-6' : 'right-4 rotate-6'
            }`}
          />
        );
      }

      if (cfg.cornerMode === 'corner-tape') {
        return (
          <CornerWashiTape
            corner={isEven ? 'top-left' : 'top-right'}
            color={cfg.washiColor}
            variant={cfg.washiVariant}
            width={68}
            height={18}
          />
        );
      }

      return (
        <WashiTape
          color={cfg.washiColor}
          variant={cfg.washiVariant}
          width={86}
          height={21}
          className={`absolute -top-0.5 left-1/2 -translate-x-1/2 z-20 ${
            isEven ? '-rotate-2' : 'rotate-2'
          }`}
        />
      );
    };

    return (
      <div
        key={key}
        className={`relative pt-2.5 transition-transform duration-200 hover:rotate-0 ${
          spanFull && !isZigZag ? 'sm:col-span-2' : ''
        } ${tiltClass}`}
      >
        {/* Top Handmade Corner Fastener (Washi Tape, Cat Paperclip, Mini Binder Clip, or Pushpin) */}
        {renderTopCornerFastener()}

        {/* Torn Top Edge (for Torn Zig-Zag layout) */}
        {isZigZag && (
          <TornEdgeSvg
            position="top"
            fillClassName={cfg.tornFillClass}
            strokeClassName={cfg.tornStrokeClass}
          />
        )}

        {/* Main Card Body */}
        <div
          className={`relative p-4 ${cfg.bgClass} ${cfg.borderClass} ${shapeClass} ${
            isZigZag ? 'shadow-sm' : ''
          }`}
        >
          {children}

          {/* Subtle opposite bottom-corner Washi Tape tab in Full Handmade mode */}
          {showSecondaryCornerTape && !isZigZag && (key === 'weather' || key === 'mood') && (
            <CornerWashiTape
              corner={key === 'weather' ? 'bottom-left' : 'bottom-right'}
              color={cfg.washiColor}
              variant={key === 'weather' ? 'plaid' : 'dots'}
              width={46}
              height={13}
              className="opacity-85"
            />
          )}
        </div>

        {/* Torn Bottom Edge (for Torn Zig-Zag layout) */}
        {isZigZag && (
          <TornEdgeSvg
            position="bottom"
            fillClassName={cfg.tornFillClass}
            strokeClassName={cfg.tornStrokeClass}
          />
        )}
      </div>
    );
  };

  // Build ordered active compact sections (auto-hides empty ones, zero blank slots!)
  const topCompactSections = useMemo(() => {
    const list: ('weather' | 'tarot' | 'sleep' | 'mood')[] = [];
    if (showWeather) list.push('weather');
    if (showTarot) list.push('tarot');
    if (showSleep) list.push('sleep');
    if (showMood) list.push('mood');
    return list;
  }, [showWeather, showTarot, showSleep, showMood]);

  const bottomCompactSections = useMemo(() => {
    const list: ('finance' | 'goals')[] = [];
    if (showFinance) list.push('finance');
    if (showGoals) list.push('goals');
    return list;
  }, [showFinance, showGoals]);

  const renderCompactContent = (
    key: 'weather' | 'tarot' | 'sleep' | 'mood' | 'finance' | 'goals'
  ) => {
    if (key === 'weather' && weather) {
      return (
        <div className="flex items-start justify-between gap-2 pr-8">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/75 dark:bg-white/8 flex items-center justify-center shrink-0">
              <CloudSun className="w-5 h-5 text-sky-600 dark:text-sky-300" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-sky-800/80 dark:text-sky-300/85">
                {isEn ? 'Weather Today' : 'สภาพอากาศวันนี้'}
              </div>
              <div className="text-sm font-bold text-sky-950 dark:text-sky-100 font-mono-num">
                {weather.temperatureC}°C · {weather.conditionTh}
              </div>
              <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate">
                {weather.locationLabel}
              </div>
            </div>
          </div>
          {showCatDoodles ? (
            <DoodleCatFaceSketch
              size={36}
              inkColor="#4C82B3"
              className="absolute bottom-1 right-1.5 opacity-75 dark:opacity-65"
            />
          ) : (
            isCloud && <DoodleStars className="w-7 h-7 shrink-0 opacity-75" color="#6BA9DF" />
          )}
        </div>
      );
    }

    if (key === 'tarot' && tarotCard) {
      return (
        <div className="space-y-1.5 pr-7 pb-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#5E3682] dark:text-[#DEC2FA]">
            <Sparkles className="w-3.5 h-3.5 text-[#7B4FA3] dark:text-[#CFA8F5] shrink-0" />
            <span className="truncate">{tarotCard.n}</span>
          </div>
          <p className="text-xs text-[#4C3D5C] dark:text-[#CFC4DC] leading-relaxed line-clamp-3">
            {isEn ? tarotCard.generalEn : tarotCard.t}
          </p>
          <DoodleStars
            className="absolute bottom-1.5 right-2 w-7 h-7 opacity-70"
            color="#9B72C7"
          />
        </div>
      );
    }

    if (key === 'sleep') {
      const wakeLabel = getWakeFeelingLabel(dayLog.wakeFeeling, isEn);
      return (
        <div className="space-y-2 pb-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#483D8B] dark:text-[#C9C1FF]">
              <MoonStar className="w-4 h-4 shrink-0" />
              <span>{isEn ? 'Sleep & Dream' : 'การนอนหลับ & ความฝัน'}</span>
            </div>
            {dayLog.sleepHours != null && (
              <span className="text-xs font-bold font-mono-num text-[#483D8B] dark:text-[#D9D3FF]">
                {dayLog.sleepHours} {isEn ? 'hrs' : 'ชม.'}
              </span>
            )}
          </div>

          {(dayLog.sleepQuality || wakeLabel) && (
            <div className="text-xs text-[#544E78] dark:text-[#B9B3DF] flex flex-wrap items-center gap-1.5">
              {dayLog.sleepQuality && <span>{dayLog.sleepQuality}</span>}
              {dayLog.sleepQuality && wakeLabel && <span aria-hidden="true">·</span>}
              {wakeLabel && <span>{wakeLabel}</span>}
            </div>
          )}

          {dayLog.dreamTags && dayLog.dreamTags.length > 0 && (
            <div className="text-[11px] text-[#6B5FA6] dark:text-[#BEB4F2] pr-12">
              {dayLog.dreamTags.map((t) => `#${t}`).join('  ')}
            </div>
          )}

          {dreamEntries.length > 0 && (
            <div className="space-y-1 pt-1 border-t border-dashed border-[#C9C0F0]/70 dark:border-indigo-400/20 pr-12">
              {dreamEntries.slice(0, 2).map((d) => (
                <p
                  key={d.id}
                  className="text-xs leading-relaxed text-[#342F54] dark:text-[#DDD9F5] line-clamp-3 whitespace-pre-wrap"
                >
                  “{d.content}”
                </p>
              ))}
            </div>
          )}

          {showCatDoodles ? (
            <DoodleSleepingCat
              size={54}
              inkColor="#6E62B0"
              className="absolute bottom-1 right-1.5 opacity-80 dark:opacity-70"
            />
          ) : (
            <DoodleStars
              className="absolute bottom-1.5 right-2 w-6 h-6 opacity-60"
              color="#7B6FC4"
            />
          )}
        </div>
      );
    }

    if (key === 'mood') {
      return (
        <div className="space-y-2 pr-10 pb-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#9C3B5E] dark:text-[#F4ADC6]">
            <Smile className="w-4 h-4 shrink-0" />
            <span>
              {moodMeta
                ? `${moodMeta.emoji} ${isEn ? moodMeta.labelEn : moodMeta.labelTh}`
                : isEn
                ? 'Mood & Reflection'
                : 'อารมณ์และความรู้สึก'}
            </span>
          </div>

          {(dayLog.moodReason || dayLog.bedtimeStory) && (
            <p className="text-xs sm:text-sm leading-relaxed text-[#3A2830] dark:text-[#F0DFE6] whitespace-pre-wrap">
              “{dayLog.moodReason || dayLog.bedtimeStory}”
            </p>
          )}

          {loggedActivities.length > 0 && (
            <div className="flex flex-wrap gap-x-2.5 gap-y-1 pt-0.5 text-[11px] text-[#6B505B] dark:text-[#D2B8C2]">
              {loggedActivities.map((act) => (
                <span key={act.id} className="inline-flex items-center gap-1">
                  <span>{act.emoji}</span>
                  <span>{isEn ? act.labelEn || act.labelTh : act.labelTh}</span>
                </span>
              ))}
            </div>
          )}

          {showCatDoodles ? (
            <DoodleCatWithYarn
              size={52}
              inkColor="#9E4B6A"
              yarnColor="#E488A8"
              className="absolute bottom-1 right-1.5 opacity-80 dark:opacity-70"
            />
          ) : (
            <DoodleFlower
              className="absolute bottom-1.5 right-1.5 w-7 h-7 opacity-75"
              petalColor="#E087A6"
            />
          )}
        </div>
      );
    }

    if (key === 'finance') {
      return (
        <div className="space-y-1.5 pr-9 pb-1">
          <div className="text-xs font-bold text-[#22583D] dark:text-[#86CFA4] flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Finance Snapshot' : 'สรุปการเงินวันนี้'}</span>
          </div>
          <div className="text-xs font-mono-num space-y-1">
            {dayFinance.income > 0 && (
              <div className="text-[#2F6B4F] dark:text-[#7AC49D]">
                {isEn ? 'Income:' : 'รายรับ:'} +{fmtMoney(dayFinance.income)}
              </div>
            )}
            {dayFinance.expense > 0 && (
              <div className="text-[#8B3A71] dark:text-[#E7A3D3]">
                {isEn ? 'Expense:' : 'รายจ่าย:'} -{fmtMoney(dayFinance.expense)}
              </div>
            )}
            {dayFinance.saving > 0 && (
              <div className="text-[#8C5E0B] dark:text-[#EDCA72]">
                {isEn ? 'Saved:' : 'เงินออม:'} {fmtMoney(dayFinance.saving)}
              </div>
            )}
            {dayLog.noSpendingDay && dayFinance.expense === 0 && (
              <div className="text-[#2F6B4F] dark:text-[#7AC49D] font-sans font-medium">
                {isEn ? 'No-Spend Day achieved' : 'วันนี้ไม่ใช้จ่ายเลย (No-Spend Day)'}
              </div>
            )}
          </div>
          {decorPack === 'cat_doodles' ? (
            <DoodleCatFaceSketch
              size={34}
              inkColor="#3F7E5B"
              className="absolute bottom-1 right-1.5 opacity-75 dark:opacity-65"
            />
          ) : (
            <DoodleLeaf
              className="absolute bottom-1.5 right-1.5 w-7 h-7 opacity-70"
              color="#4E8C69"
            />
          )}
        </div>
      );
    }

    if (key === 'goals') {
      return (
        <div className="space-y-1.5 pr-10 pb-2">
          <div className="text-xs font-bold text-[#875C0C] dark:text-[#F0CE74] flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Goals Progressed' : 'เป้าหมายที่เดินหน้าวันนี้'}</span>
          </div>
          <ul className="space-y-1 text-xs text-[#3A321F] dark:text-[#EAE3D0]">
            {dayGoalHighlights.slice(0, 5).map(({ goal, logged }) => (
              <li key={goal.id} className="truncate">
                • {goal.title}{' '}
                <span className="font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                  (+{logged.toLocaleString(numLocale)} {goal.unit})
                </span>
              </li>
            ))}
          </ul>
          {showCatDoodles ? (
            <DoodleCatPawPrints
              size={50}
              color="#C48B3B"
              className="absolute bottom-1 right-1.5 opacity-75"
            />
          ) : (
            <DoodleStars
              className="absolute bottom-1 right-1.5 w-6 h-6 opacity-70"
              color="#D99B38"
            />
          )}
        </div>
      );
    }

    return null;
  };

  // Sheet background pattern CSS (ruled_notebook overrides with horizontal notebook lines)
  const sheetPatternStyle = useMemo(() => {
    if (isRuledBook) {
      return {
        backgroundImage:
          'repeating-linear-gradient(to bottom, transparent 0px, transparent 29px, rgba(138, 121, 93, 0.14) 29px, rgba(138, 121, 93, 0.14) 30px)',
      };
    }
    if (activePaperTheme.patternType === 'grid') {
      return {
        backgroundImage:
          'linear-gradient(to right, rgba(47,107,79,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(47,107,79,0.06) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
      };
    }
    if (activePaperTheme.patternType === 'lines') {
      return {
        backgroundImage: `linear-gradient(to bottom, transparent 27px, ${activePaperTheme.patternRgba} 28px)`,
        backgroundSize: '100% 28px',
      };
    }
    return undefined;
  }, [isRuledBook, activePaperTheme]);

  return (
    <div className="space-y-4">
      {/* Top Action Toolbar (Shuffle Layout + Paper Theme + Sections + Save PNG + Share) */}
      <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-2xl p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <BookHeart className="w-4 h-4 text-[#C4557A] dark:text-[#F095B4] shrink-0" />
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
              <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">
                {isEn ? 'Scrapbook Diary' : 'หน้าไดอารี่ Scrapbook'}
              </span>
              <span className="text-xs text-[#5E6B63] dark:text-[#98A69D] truncate">
                · {isEn ? activeLayout.labelEn : activeLayout.labelTh}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
          {/* Primary Shuffle Layout Button */}
          <button
            type="button"
            onClick={handleShuffleLayout}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#FDF2F6] dark:bg-[#2B1B22] border border-[#E6B2C4] dark:border-[#C4557A]/45 text-[#9C3B5E] dark:text-[#F4A6C1] hover:bg-[#FCE6EE] dark:hover:bg-[#352029] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 active:scale-[0.98]"
          >
            <Shuffle className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? '✨ Shuffle Layout' : '✨ สุ่มรูปแบบใหม่'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowPaperPicker((v) => !v);
              setShowSectionPicker(false);
            }}
            className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              showPaperPicker
                ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D]'
                : 'border-black/12 dark:border-white/15 hover:border-[#2F6B4F]'
            }`}
          >
            <Palette className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Paper & Layout' : 'เลือกธีมกระดาษ'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowSectionPicker((v) => !v);
              setShowPaperPicker(false);
            }}
            className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              showSectionPicker
                ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D]'
                : 'border-black/12 dark:border-white/15 hover:border-[#2F6B4F]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Sections' : 'เลือกข้อมูล'}</span>
          </button>

          <button
            type="button"
            disabled={exportBusy}
            onClick={handleDownloadDiaryImage}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#25573F] inline-flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Save PNG' : 'บันทึกรูปภาพ'}</span>
          </button>

          <button
            type="button"
            disabled={exportBusy}
            onClick={handleShareDiaryImage}
            className="min-h-[40px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-semibold hover:border-[#2F6B4F] inline-flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Share2 className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
            <span>{isEn ? 'Share' : 'แชร์ภาพ'}</span>
          </button>
          </div>
        </div>
      </div>

      {/* Collapsible Paper Theme + Direct Scrapbook Template Picker */}
      {showPaperPicker && (
        <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-2xl p-4 space-y-4">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
              {isEn
                ? 'Choose Scrapbook Layout (saved per date):'
                : 'เลือกรูปแบบการจัดวางหน้าสมุด (บันทึกแยกตามวัน):'}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {SCRAPBOOK_LAYOUTS.map((tpl) => {
                const active = tpl.id === layoutId;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectLayout(tpl.id, false)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-[#C4557A] bg-[#FDF2F6] dark:bg-[#2B1B22] text-[#9C3B5E] dark:text-[#F4A6C1] ring-1 ring-[#C4557A]/30'
                        : 'border-black/10 dark:border-white/12 hover:border-[#C4557A]/50'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">
                      {isEn ? tpl.labelEn : tpl.labelTh}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5 pt-3 border-t border-black/6 dark:border-white/8">
            <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
              {isEn
                ? 'Choose mood-synced or custom paper theme (applies to exported PNG too):'
                : 'เลือกธีมกระดาษ (ปรับอัตโนมัติตามอารมณ์ หรือเลือกเปลี่ยนเองได้ มีผลกับรูปที่บันทึกด้วย):'}
            </div>

            {/* Auto Mood-Synced Option */}
            <button
              type="button"
              onClick={() => handleSelectPaperTheme('auto_mood')}
              className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 transition-all ${
                paperThemeSelection === 'auto_mood'
                  ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] ring-1 ring-[#2F6B4F]/30'
                  : 'border-black/10 dark:border-white/12 hover:border-[#2F6B4F]/50'
              }`}
            >
              <span className="truncate">
                {paperThemeSelection === 'auto_mood' ? '✓ ' : ''}
                {isEn
                  ? `✨ Auto Mood-Synced (${MOOD_THEME_META[detectedMoodThemeId].emoji} ${MOOD_THEME_META[detectedMoodThemeId].labelEn})`
                  : `✨ อัตโนมัติตามอารมณ์วันนี้ (${MOOD_THEME_META[detectedMoodThemeId].emoji} ${MOOD_THEME_META[detectedMoodThemeId].labelTh})`}
              </span>
              <span className="text-[11px] font-normal opacity-80 whitespace-nowrap shrink-0">
                {isEn ? 'Recommended' : 'แนะนำ'}
              </span>
            </button>

            {/* 4 Mood-Synced Themes + Classic Paper Styles */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {DIARY_PAPER_THEMES.map((theme) => {
                const active = paperThemeSelection === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => handleSelectPaperTheme(theme.id)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium flex items-center gap-2 transition-all ${
                      active
                        ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] ring-1 ring-[#2F6B4F]/30'
                        : 'border-black/10 dark:border-white/12 hover:border-[#2F6B4F]/50'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-md shrink-0 border ${
                        theme.dashedFrame ? 'border-dashed' : ''
                      }`}
                      style={{
                        backgroundColor: theme.swatchHex,
                        borderColor: theme.borderHex,
                      }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{isEn ? theme.labelEn : theme.labelTh}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-2 pt-3 border-t border-black/6 dark:border-white/8">
            <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
              {isEn
                ? 'Choose handmade SVG corner stickers (Washi Tape, Clips & Cat Doodles):'
                : 'เลือกเซตของตกแต่งแฮนด์เมดตามมุมการ์ด (เทป Washi, คลิปหนีบ & น้องแมว Doodle):'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {SCRAPBOOK_DECOR_PACKS.map((pack) => {
                const active = pack.id === decorPack;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => handleSelectDecorPack(pack.id)}
                    className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-medium text-left transition-all ${
                      active
                        ? 'border-[#C4557A] bg-[#FDF2F6] dark:bg-[#2B1B22] text-[#9C3B5E] dark:text-[#F4A6C1] ring-1 ring-[#C4557A]/30'
                        : 'border-black/10 dark:border-white/12 hover:border-[#C4557A]/50'
                    }`}
                  >
                    <span className="truncate block">
                      {active ? '✓ ' : ''}
                      {isEn ? pack.labelEn : pack.labelTh}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Section Selector + Content Sort Mode */}
      {showSectionPicker && (
        <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-2xl p-3.5 space-y-3">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
              {isEn
                ? 'Select which daily details to include in your diary & exported image:'
                : 'ติ๊กเลือกข้อมูลที่อยากให้แสดงในหน้าไดอารี่และตอนบันทึกรูปภาพ:'}
            </div>
            <div className="flex flex-wrap gap-2">
              {sectionToggleOptions.map((opt) => {
                const active = included[opt.key];
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => toggleSection(opt.key)}
                    className={`min-h-[38px] px-3 rounded-xl border text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#2F6B4F] bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D]'
                        : 'border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#98A69D] opacity-65'
                    }`}
                  >
                    {active ? '✓ ' : ''}
                    {isEn ? opt.labelEn : opt.labelTh}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2.5 border-t border-black/6 dark:border-white/8 space-y-1.5">
            <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
              {isEn
                ? 'Content Layout & Sorting (applies to Diary & PNG export):'
                : 'รูปแบบการจัดเรียงเนื้อหาในไดอารี่ (มีผลทั้งหน้าไดอารี่และรูปที่บันทึก):'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSelectSortMode('time')}
                className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  sortMode === 'time'
                    ? 'border-[#2F6B4F] bg-[#2F6B4F] text-white'
                    : 'border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#C5D1CA] hover:border-[#2F6B4F]/50'
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'By Time (Timeline)' : 'เรียงตามเวลา'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectSortMode('story')}
                className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
                  sortMode === 'story'
                    ? 'border-[#2F6B4F] bg-[#2F6B4F] text-white'
                    : 'border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#C5D1CA] hover:border-[#2F6B4F]/50'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'By Story / Topic' : 'เรียงตามเรื่องราว'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* HANDMADE BULLET JOURNAL / SCRAPBOOK COLLAGE SPREAD                   */}
      {/* =================================================================== */}
      <article
        key={`${layoutId}-${shuffleTick}`}
        className={`scrapbook-shuffle-settle relative mx-auto max-w-3xl rounded-[32px] shadow-sm p-5 sm:p-8 ${
          isRuledBook ? 'sm:pl-14' : ''
        } space-y-6 overflow-hidden transition-colors ${activePaperTheme.cardBgClass} ${
          activePaperTheme.cardBorderClass
        }`}
        style={sheetPatternStyle}
      >
        {/* Subtle BuJo Dot-Grid Overlay for Mood Gradient Paper Themes */}
        {!isRuledBook && activePaperTheme.isMoodTheme && activePaperTheme.patternType === 'dots' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `radial-gradient(${activePaperTheme.patternRgba} 1.35px, transparent 1.35px)`,
              backgroundSize: '20px 20px',
            }}
          />
        )}

        {/* Loose-Leaf Binder Holes & Rose Margin Line for Ruled Notebook Template */}
        {isRuledBook && (
          <>
            <BinderHolesStrip count={10} />
            <div
              aria-hidden="true"
              className="hidden sm:block absolute left-10 top-0 bottom-0 w-[1.5px] bg-[#E38B9E]/35 dark:bg-[#E38B9E]/20 pointer-events-none"
            />
          </>
        )}

        {/* Top Center Translucent Plaid Washi Tape */}
        <div className="flex justify-center -mt-3 sm:-mt-5">
          <WashiTape
            color={activePaperTheme.washiColor}
            variant="plaid"
            width={136}
            height={28}
            className="-rotate-1"
          />
        </div>

        {/* Handmade Scrapbook Header with Mood-Synced SVG Doodles & Cat Ink Stamp */}
        <header className="relative text-center space-y-1.5 pb-4 border-b border-dashed border-black/12 dark:border-white/12">
          {/* Left Header Mood Doodle */}
          {resolvedMoodThemeId === 'mood_sunny' && (
            <div className="hidden sm:flex items-center gap-1 absolute left-0 -top-1 opacity-90">
              <DoodleSun size={42} color="#E7A23A" />
              <DoodleStars className="w-6 h-6 -mt-4 opacity-80" color="#E7A23A" />
            </div>
          )}
          {resolvedMoodThemeId === 'mood_calm' && (
            <div className="hidden sm:flex items-center gap-1 absolute left-0 -top-1 opacity-90">
              <DoodleWarmCoffee size={42} inkColor="#8C6239" />
              <DoodleLeaf className="w-7 h-7 -mt-3 opacity-80" color="#5E916F" />
            </div>
          )}
          {resolvedMoodThemeId === 'mood_night_rest' && (
            <div className="hidden sm:flex items-center gap-1 absolute left-0 -top-1 opacity-90">
              <DoodleCrescentMoon size={42} color="#846BB3" />
              <DoodleStars className="w-6 h-6 -mt-4 opacity-80" color="#C9A43B" />
            </div>
          )}
          {resolvedMoodThemeId === 'mood_rainy_hug' && (
            <div className="hidden sm:flex items-center gap-1 absolute left-0 -top-1 opacity-90">
              <DoodleRainCloud size={46} color="#5D92BD" />
            </div>
          )}

          {/* Right Header Stamp / Mood Doodle */}
          {showCatDoodles ? (
            <DoodleCatStickerStamp
              size={54}
              color={activeMoodMeta.stampColor}
              label={activeMoodMeta.stampLabel}
              className="hidden sm:block absolute right-1 -top-2 rotate-[10deg] opacity-85 dark:opacity-75"
            />
          ) : resolvedMoodThemeId === 'mood_sunny' ? (
            <DoodleFlower
              className="hidden sm:block absolute right-1 top-0 opacity-85"
              petalColor="#EE9B7A"
            />
          ) : resolvedMoodThemeId === 'mood_calm' ? (
            <DoodleSoftCloud
              size={46}
              color="#8CA894"
              className="hidden sm:block absolute right-1 top-0 opacity-85"
            />
          ) : resolvedMoodThemeId === 'mood_night_rest' ? (
            <DoodleCozyBlanket
              size={44}
              color="#8C74BC"
              className="hidden sm:block absolute right-1 top-0 opacity-85"
            />
          ) : (
            <DoodleUmbrella
              size={42}
              canopyColor="#E7A8BC"
              inkColor="#9B5870"
              className="hidden sm:block absolute right-1 top-0 opacity-85"
            />
          )}

          <div
            className="text-xs font-semibold tracking-wide"
            style={{
              color: activePaperTheme.isMoodTheme ? activeMoodMeta.accentHex : accentMeta.hex,
            }}
          >
            {isEn ? 'Daily Scrapbook' : 'สมุดไดอารี่ประจำวัน'}
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#1A2620] dark:text-[#F1F5F2] text-balance">
            {fullDateLabel}
          </h2>
        </header>

        {/* Smart Empty State if the user has logged zero items for this date */}
        {!hasAnyVisibleContent && (
          <div className="relative mx-auto max-w-md pt-6 pb-4">
            <PeekingCatDoodle
              variant="calico"
              size={68}
              className="mx-auto -mb-2.5 relative z-10"
            />
            <div className="relative rounded-2xl bg-white/90 dark:bg-[#1B241F]/90 border border-dashed border-[#D6C8AE] dark:border-white/15 p-6 text-center space-y-2 scrapbook-postit-shadow">
              <WashiTape
                color="honey"
                variant="plaid"
                width={82}
                height={20}
                className="absolute -top-2.5 left-4 -rotate-12"
              />
              <div className="text-sm font-semibold text-[#1A2620] dark:text-white">
                {isEn ? 'A fresh blank scrapbook page' : 'หน้ากระดาษไดอารี่วันนี้ยังว่างอยู่เลย'}
              </div>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                {isEn
                  ? 'Log your sleep, mood, daily tarot, notes, goals, or spending and your handmade collage will assemble itself automatically.'
                  : 'ลองบันทึกการนอน ความรู้สึก ไพ่ประจำวัน โน้ต เป้าหมาย หรือรายรับ-รายจ่ายของวันนี้ แล้วชิ้นส่วนกระดาษคอลลาจจะถูกจัดวางให้เองอัตโนมัติ'}
              </p>
            </div>
          </div>
        )}

        {/* TOP COLLAGE CLUSTER: Weather, Tarot, Sleep & Dream, Mood (Auto-packed 2-Column or Zig-Zag) */}
        {topCompactSections.length > 0 && (
          <section
            className={
              isZigZag
                ? 'space-y-5'
                : 'grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 items-start'
            }
          >
            {topCompactSections.map((key, idx) => {
              const isLastOdd =
                topCompactSections.length % 2 === 1 && idx === topCompactSections.length - 1;
              return renderScrapbookPiece(key, idx, isLastOdd, renderCompactContent(key));
            })}
          </section>
        )}

        {/* CENTERPIECE JOURNAL & COMPLETED TASKS SHEET (with Peeking Cat & Polaroid Photos) */}
        {showNotes && (() => {
          const renderDiaryEntryCard = (entry: BuJoEntry, showTimelineTime: boolean) => {
            const icon =
              entry.status === 'done'
                ? '☑'
                : entry.type === 'meal'
                ? '🍲'
                : entry.type === 'dream'
                ? '🌙'
                : entry.type === 'idea'
                ? '💡'
                : entry.type === 'priority'
                ? '★'
                : '•';
            const timeStr = getEntryTimeLabel(entry);
            const entryImages = included.photos ? entry.images || [] : [];

            return (
              <div
                key={entry.id}
                className={`rounded-xl px-3 py-2.5 space-y-2.5 border transition-colors ${
                  entry.type === 'dream'
                    ? 'bg-[#F8F4FD]/85 dark:bg-[#201829]/80 border-[#DEC9F2]/75 dark:border-purple-400/20'
                    : 'bg-white/75 dark:bg-white/[0.04] border-black/6 dark:border-white/8'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className="text-sm shrink-0 mt-0.5 font-semibold"
                    style={{
                      color:
                        entry.status === 'done'
                          ? '#2F6B4F'
                          : entry.type === 'dream'
                          ? '#7B4FA3'
                          : accentMeta.hex,
                    }}
                  >
                    {icon}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    {(showTimelineTime && (timeStr || (entry.topic && entry.type !== 'dream'))) ||
                    entry.type === 'dream' ? (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        {showTimelineTime && timeStr && (
                          <span className="font-mono-num font-semibold">{timeStr}</span>
                        )}
                        {showTimelineTime && timeStr && (entry.topic || entry.type === 'dream') && (
                          <span aria-hidden="true">·</span>
                        )}
                        {entry.type === 'dream' && (
                          <span className="font-medium text-[#6A3E91] dark:text-[#DEC2FA]">
                            {isEn ? 'Dream' : 'ความฝัน'}
                          </span>
                        )}
                        {showTimelineTime && entry.topic && entry.type !== 'dream' && (
                          <span>{entry.topic}</span>
                        )}
                      </div>
                    ) : null}
                    <p
                      className={`text-sm leading-relaxed break-words whitespace-pre-wrap ${
                        entry.status === 'done'
                          ? 'line-through text-[#6D7A72] dark:text-[#8E9B93]'
                          : 'text-[#1A2620] dark:text-[#EDF2EE]'
                      }`}
                    >
                      {entry.content}
                    </p>
                  </div>
                </div>

                {/* Inline Polaroid-Framed Photos with Mini Washi Tape & S/M/L Resize */}
                {entryImages.length > 0 && (
                  <div className="space-y-3 pt-1">
                    {entryImages.map((src, imgIdx) => {
                      const size: PhotoSize = entry.imageWidths?.[imgIdx] || 'md';
                      const widthClass =
                        size === 'sm'
                          ? 'w-1/2 sm:w-2/5 mx-auto'
                          : size === 'lg'
                          ? 'w-full'
                          : 'w-4/5 sm:w-3/4 mx-auto';
                      return (
                        <figure
                          key={`${entry.id}-img-${imgIdx}`}
                          className={`relative ${widthClass} pt-2 transition-all duration-200 ${
                            imgIdx % 2 === 0 ? '-rotate-[0.6deg]' : 'rotate-[0.7deg]'
                          } hover:rotate-0`}
                        >
                          <WashiTape
                            color={imgIdx % 2 === 0 ? 'pink' : 'honey'}
                            variant={imgIdx % 2 === 0 ? 'hearts' : 'pawprint'}
                            width={68}
                            height={17}
                            className="absolute top-0 left-1/2 -translate-x-1/2 z-10 -rotate-2"
                          />
                          {showSecondaryCornerTape && (
                            <CornerWashiTape
                              corner="bottom-right"
                              color={imgIdx % 2 === 0 ? 'mint' : 'lavender'}
                              variant="plaid"
                              width={44}
                              height={12}
                              className="opacity-85"
                            />
                          )}
                          <div className="rounded-xl bg-white dark:bg-[#19231E] border border-black/10 dark:border-white/12 p-2 pb-2.5 scrapbook-postit-shadow space-y-2">
                            <div className="relative group overflow-hidden rounded-lg bg-[#FAF8F4] dark:bg-[#111915]">
                              <img
                                src={src}
                                alt={entry.content || 'Diary photo'}
                                onClick={() => onPreviewImage?.(src)}
                                className="w-auto max-w-full h-auto max-h-[420px] mx-auto object-contain rounded-lg cursor-pointer"
                              />
                              {onPreviewImage && (
                                <button
                                  type="button"
                                  onClick={() => onPreviewImage(src)}
                                  aria-label={isEn ? 'View full image' : 'ดูภาพขนาดเต็ม'}
                                  className="absolute top-2 right-2 w-8 h-8 rounded-lg bg-black/55 text-white flex items-center justify-center opacity-85 hover:opacity-100"
                                >
                                  <Maximize2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            <div className="flex items-center justify-end px-0.5">
                              <div className="inline-flex items-center gap-1 bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 rounded-lg p-0.5">
                                {(
                                  [
                                    { id: 'sm' as PhotoSize, label: isEn ? 'S' : 'เล็ก' },
                                    { id: 'md' as PhotoSize, label: isEn ? 'M' : 'กลาง' },
                                    { id: 'lg' as PhotoSize, label: isEn ? 'L' : 'ใหญ่' },
                                  ] as const
                                ).map((sz) => (
                                  <button
                                    key={sz.id}
                                    type="button"
                                    onClick={() =>
                                      handleResizePhoto(entry.id, imgIdx, sz.id, entry.imageWidths)
                                    }
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors ${
                                      size === sz.id
                                        ? 'bg-[#2F6B4F] text-white'
                                        : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                                    }`}
                                  >
                                    {sz.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        </figure>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          };

          return (
            <section className="relative pt-5">
              {/* Cute Cartoon Cat Peeking over the top right edge of the Journal Sheet */}
              {showCatDoodles ? (
                <PeekingCatDoodle
                  variant={isZigZag ? 'calico' : isCloud ? 'tuxedo' : 'ginger'}
                  size={64}
                  className="absolute top-0 right-5 sm:right-8 z-20"
                />
              ) : (
                <PaperClipSvg
                  color="#7E7266"
                  size={34}
                  className="absolute top-0.5 right-6 sm:right-8 z-20 rotate-12"
                />
              )}

              {/* Top Left Corner Washi Tape or Mini Binder Clip */}
              {isRuledBook ? (
                <MiniBinderClipSvg
                  color="#B8E0C8"
                  accentColor="#6CA885"
                  size={32}
                  className="absolute top-1 left-5 sm:left-7 z-20 -rotate-6"
                />
              ) : (
                <WashiTape
                  color={activeMoodMeta.washiSecondary}
                  variant={showCatDoodles ? 'pawprint' : 'plaid'}
                  width={98}
                  height={23}
                  className="absolute top-2.5 left-4 sm:left-6 z-20 -rotate-3"
                />
              )}

              {isZigZag && (
                <TornEdgeSvg
                  position="top"
                  fillClassName="fill-white dark:fill-[#1A241F]"
                  strokeClassName="stroke-[#DFD3BE] dark:stroke-white/12"
                />
              )}

              <div
                className={`relative p-4 sm:p-5 space-y-3.5 bg-white/94 dark:bg-[#1A241F]/95 border-[#DFD3BE] dark:border-white/12 scrapbook-ruled-card ${
                  isZigZag
                    ? 'border-x shadow-sm'
                    : isCloud
                    ? 'rounded-[28px] border-2 border-dashed shadow-xs'
                    : isSticky
                    ? 'rounded-sm rounded-br-2xl border scrapbook-postit-shadow'
                    : 'rounded-2xl border scrapbook-postit-shadow'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pr-14 sm:pr-16">
                  <h3 className="text-xs sm:text-sm font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                    {sortMode === 'story'
                      ? isEn
                        ? 'Daily Stories & Tasks'
                        : 'บันทึกและงานที่ทำสำเร็จ (ตามเรื่องราว)'
                      : isEn
                      ? 'Daily Journal & Tasks'
                      : 'บันทึกและงานที่ทำสำเร็จวันนี้'}
                  </h3>

                  <div className="inline-flex items-center p-0.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/8 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => handleSelectSortMode('time')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                        sortMode === 'time'
                          ? 'bg-white dark:bg-[#17211C] text-[#2F6B4F] dark:text-[#7AC49D] shadow-xs'
                          : 'text-[#5E6B63] dark:text-[#98A69D]'
                      }`}
                    >
                      <Clock className="w-3 h-3" />
                      <span>{isEn ? 'Time' : 'ตามเวลา'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectSortMode('story')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${
                        sortMode === 'story'
                          ? 'bg-white dark:bg-[#17211C] text-[#2F6B4F] dark:text-[#7AC49D] shadow-xs'
                          : 'text-[#5E6B63] dark:text-[#98A69D]'
                      }`}
                    >
                      <Layers className="w-3 h-3" />
                      <span>{isEn ? 'Story' : 'ตามเรื่องราว'}</span>
                    </button>
                  </div>
                </div>

                {sortMode === 'story' ? (
                  <div className="space-y-4">
                    {groupedEntriesByStory.map((group) => (
                      <div key={group.key} className="space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] px-0.5">
                          <span aria-hidden="true">{group.emoji}</span>
                          <span>{group.label}</span>
                          <span className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                            ({group.items.length})
                          </span>
                        </div>
                        <div className="space-y-2">
                          {group.items.map((entry) => renderDiaryEntryCard(entry, false))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="relative pl-4 border-l-2 border-dashed border-black/12 dark:border-white/15 space-y-2.5">
                    {visibleNoteEntries.map((entry) => (
                      <div key={entry.id} className="relative">
                        <span
                          className="absolute -left-[22px] top-4 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-[#1A241F]"
                          style={{ backgroundColor: accentMeta.hex }}
                          aria-hidden="true"
                        />
                        {renderDiaryEntryCard(entry, true)}
                      </div>
                    ))}
                  </div>
                )}

                {/* Hand-sketched Cat Paw Prints Trail at the bottom-right corner of the Journal Sheet */}
                {showCatDoodles && (
                  <div className="flex justify-end pt-1">
                    <DoodleCatPawPrints size={56} color="#B07B3C" className="opacity-70" />
                  </div>
                )}
              </div>

              {isZigZag && (
                <TornEdgeSvg
                  position="bottom"
                  fillClassName="fill-white dark:fill-[#1A241F]"
                  strokeClassName="stroke-[#DFD3BE] dark:stroke-white/12"
                />
              )}
            </section>
          );
        })()}

        {/* Fallback Standalone Polaroid Photo Scrapbook when Notes is toggled OFF */}
        {showFallbackPhotos && (
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{isEn ? 'Photo Scrapbook' : 'อัลบั้มภาพความทรงจำวันนี้'}</span>
            </h3>
            <div className="space-y-4">
              {dayPhotos.map((photo, idx) => {
                const widthClass =
                  photo.size === 'sm'
                    ? 'w-1/2 sm:w-2/5 mx-auto'
                    : photo.size === 'lg'
                    ? 'w-full'
                    : 'w-4/5 sm:w-3/4 mx-auto';
                return (
                  <figure
                    key={`${photo.entryId}-${photo.imgIdx}`}
                    className={`relative ${widthClass} pt-2 transition-all duration-200 ${
                      idx % 2 === 0 ? '-rotate-[0.9deg]' : 'rotate-[1deg]'
                    } hover:rotate-0`}
                  >
                    <WashiTape
                      color={idx % 2 === 0 ? 'honey' : 'pink'}
                      variant={idx % 2 === 0 ? 'pawprint' : 'hearts'}
                      width={78}
                      height={19}
                      className="absolute top-0 left-1/2 -translate-x-1/2 z-10"
                    />
                    {showCatDoodles && idx % 2 === 1 && (
                      <CatPaperClipSvg
                        color="#C48B3B"
                        size={30}
                        className="absolute -top-1 right-3 z-20 rotate-12"
                      />
                    )}
                    <div className="rounded-xl bg-white dark:bg-[#1B2520] border border-black/10 dark:border-white/12 p-2.5 scrapbook-postit-shadow space-y-2">
                      <div className="relative overflow-hidden rounded-lg bg-[#FAF8F4] dark:bg-[#111915]">
                        <img
                          src={photo.src}
                          alt={photo.caption || 'Diary photo'}
                          onClick={() => onPreviewImage?.(photo.src)}
                          className="w-auto max-w-full h-auto max-h-[420px] mx-auto object-contain rounded-lg cursor-pointer"
                        />
                        {onPreviewImage && (
                          <button
                            type="button"
                            onClick={() => onPreviewImage(photo.src)}
                            aria-label={isEn ? 'View full image' : 'ดูภาพขนาดเต็ม'}
                            className="absolute top-2 right-2 w-8 h-8 rounded-lg bg-black/55 text-white flex items-center justify-center opacity-85 hover:opacity-100"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                        <figcaption className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate max-w-[65%]">
                          {photo.caption}
                        </figcaption>
                        <div className="inline-flex items-center gap-1 bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 rounded-lg p-0.5">
                          {(
                            [
                              { id: 'sm' as PhotoSize, label: isEn ? 'S' : 'เล็ก' },
                              { id: 'md' as PhotoSize, label: isEn ? 'M' : 'กลาง' },
                              { id: 'lg' as PhotoSize, label: isEn ? 'L' : 'ใหญ่' },
                            ] as const
                          ).map((sz) => (
                            <button
                              key={sz.id}
                              type="button"
                              onClick={() =>
                                handleResizePhoto(
                                  photo.entryId,
                                  photo.imgIdx,
                                  sz.id,
                                  photo.existingWidths
                                )
                              }
                              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition-colors ${
                                photo.size === sz.id
                                  ? 'bg-[#2F6B4F] text-white'
                                  : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                              }`}
                            >
                              {sz.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </figure>
                );
              })}
            </div>
          </section>
        )}

        {/* BOTTOM COLLAGE CLUSTER: Finance & Goals (Auto-packed 2-Column or Zig-Zag) */}
        {bottomCompactSections.length > 0 && (
          <section
            className={
              isZigZag
                ? 'space-y-5'
                : 'grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 items-start pt-1'
            }
          >
            {bottomCompactSections.map((key, idx) => {
              const isSingle = bottomCompactSections.length === 1;
              return renderScrapbookPiece(
                key,
                idx + topCompactSections.length,
                isSingle,
                renderCompactContent(key)
              );
            })}
          </section>
        )}

        {/* Mood-Synced Corner Healing Note Strip (with Taped Corner + Mood & Cat SVG Doodles) */}
        <section className="relative pt-2">
          <CornerWashiTape
            corner="top-left"
            color={activeMoodMeta.washiSecondary}
            variant="plaid"
            width={60}
            height={16}
          />
          <div
            className={`relative rounded-2xl border border-dashed px-4 py-3.5 sm:px-5 sm:py-4 flex items-center justify-between gap-3 shadow-xs ${activeMoodMeta.healingCardClass}`}
          >
            {/* Left mood-specific botanical / weather SVG doodle */}
            <div className="flex items-center shrink-0 opacity-90 scale-90 sm:scale-100">
              {resolvedMoodThemeId === 'mood_sunny' && (
                <DoodleFlower petalColor="#EE9B7A" centerColor="#F5CA59" className="w-9 h-9" />
              )}
              {resolvedMoodThemeId === 'mood_calm' && (
                <DoodleSoftCloud size={44} color="#8CA894" />
              )}
              {resolvedMoodThemeId === 'mood_night_rest' && (
                <DoodleCozyBlanket size={44} color="#8C74BC" />
              )}
              {resolvedMoodThemeId === 'mood_rainy_hug' && (
                <DoodleSprout size={40} color="#4F8F6B" />
              )}
            </div>

            {/* Center Healing Message (clean, warm, zero labels or quotation marks) */}
            <div className="flex-1 min-w-0 text-center">
              <p className="text-xs sm:text-sm font-semibold leading-relaxed break-words">
                {isEn ? activeMoodMeta.healingQuoteEn : activeMoodMeta.healingQuoteTh}
              </p>
            </div>

            {/* Right mood-specific companion cat doodle */}
            <div className="shrink-0 opacity-90">
              {resolvedMoodThemeId === 'mood_sunny' && (
                <DoodleCheerfulCat size={52} inkColor="#B56B2A" accentColor="#F3A871" />
              )}
              {resolvedMoodThemeId === 'mood_calm' && (
                <DoodleSleepingCat size={54} inkColor="#8C6239" />
              )}
              {resolvedMoodThemeId === 'mood_night_rest' && (
                <DoodleSleepingCat size={54} inkColor="#6E53A3" />
              )}
              {resolvedMoodThemeId === 'mood_rainy_hug' && (
                <DoodleComfortCat size={52} inkColor="#567899" heartColor="#D985A2" />
              )}
            </div>
          </div>
        </section>

        {/* Handmade Scrapbook Footer */}
        <footer className="flex items-center justify-center gap-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D] pt-1">
          <span>🐾</span>
          <span>Cattery Journal - Daily Trackers</span>
        </footer>
      </article>
    </div>
  );
};
