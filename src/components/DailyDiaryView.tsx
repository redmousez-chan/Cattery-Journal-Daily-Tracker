import React, { useEffect, useMemo, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import {
  Activity,
  BookHeart,
  CalendarDays,
  CalendarRange,
  Check,
  Clock,
  CloudSun,
  Download,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  Lock,
  Maximize2,
  MoonStar,
  Palette,
  PenLine,
  RefreshCw,
  Share2,
  Shuffle,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import {
  ACCENT_THEMES,
  MOOD_META,
  formatSleepQualityLabel,
  formatSubEmotionLabel,
  getAllActivityItems,
  getThaiFullDate,
} from '../data/dimensions';
import { getLogicalTodayKey } from '../utils/logicalDate';
import {
  getDailyJournalNotes,
  getEffectiveDailyHealthMetrics,
} from '../utils/journalMetrics';
import {
  getArticleDisplaySummary,
  getEntryPreviewImages,
} from '../utils/richTextHtml';
import { ArticleReaderModal } from './ArticleReaderModal';
import { SATURDAY_SISTER_CARDS } from '../data/tarotDeckData';
import {
  HEALTH_DIARY_NOTE_TAG,
  fetchLiveWeather,
  formatSleepDuration,
  formatWeatherConditionDisplay,
  formatWeatherLocationDisplay,
  isWeatherSnapshotFresh,
  resolveSleepMinutes,
} from '../services/weatherAndHealth';
import type { ProPaywallReason } from '../services/proEntitlement';
import {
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
  HealthConnectData,
  HealthDailyRecord,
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
  | 'classic_collage'
  | 'bento_grid'
  | 'polaroid_torn'
  | 'japanese_magazine'
  | 'layered_sticky';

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
    id: 'classic_collage',
    labelTh: '1. คลาสสิกสแครปบุ๊ค',
    labelEn: '1. Classic Collage',
    descTh: 'การ์ดเยื้องซ้าย-ขวาเอียงน่ารัก แปะเทป Washi ตามมุมบนพื้นจุด',
    descEn: 'Staggered tilted cards with corner Washi tape on dotted paper',
  },
  {
    id: 'bento_grid',
    labelTh: '2. เบนโตะ 2 คอลัมน์',
    labelEn: '2. Cozy Bento Grid',
    descTh: 'จัดคู่การ์ดข้อมูลย่อแบบ 2 คอลัมน์เป็นระเบียบ โน้ตและเป้าหมายเต็มความกว้างด้านล่าง',
    descEn: 'Compact 2-column Bento grid with full-width journal & goals below',
  },
  {
    id: 'polaroid_torn',
    labelTh: '3. โพลารอยด์ & กระดาษฉีก',
    labelEn: '3. Polaroid & Torn',
    descTh: 'กรอบภาพโพลารอยด์สลับกระดาษฉีกขอบหยัก ยึดด้วยคลิปหนีบและหมุดปักบอร์ด',
    descEn: 'Polaroid frames & torn paper notes held with paperclips & pushpins',
  },
  {
    id: 'japanese_magazine',
    labelTh: '4. นิตยสารญี่ปุ่น',
    labelEn: '4. Japanese Magazine',
    descTh: 'หัวหน้าปกนิตยสาร แบ่งคอลัมน์ซ้าย-ขวาด้วยเส้นบางๆ และกรอบคำคมสองชั้น',
    descEn: 'Editorial masthead, hairline split columns & double-framed closing quote',
  },
  {
    id: 'layered_sticky',
    labelTh: '5. โพสต์อิทซ้อนกัน',
    labelEn: '5. Layered Sticky Notes',
    descTh: 'กระดาษมีเส้น กราฟ และโพสต์อิทซ้อนเหลื่อมกันพร้อมสติกเกอร์น้องแมวรอบมุม',
    descEn: 'Lined, grid & Post-It notes layered with scattered cat stickers',
  },
];

const LEGACY_LAYOUT_MAP: Record<string, ScrapbookLayoutId> = {
  collage_grid: 'classic_collage',
  torn_zigzag: 'polaroid_torn',
  pastel_cloud: 'bento_grid',
  ruled_notebook: 'japanese_magazine',
  sticky_scrapbook: 'layered_sticky',
};

function normalizeLayoutId(raw?: string | null): ScrapbookLayoutId {
  if (!raw) return 'classic_collage';
  if (SCRAPBOOK_LAYOUTS.some((l) => l.id === raw)) return raw as ScrapbookLayoutId;
  return LEGACY_LAYOUT_MAP[raw] || 'classic_collage';
}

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

interface DiaryQuoteItem {
  th: string;
  en: string;
}

const DIARY_HEALING_QUOTES: Record<MoodScrapbookThemeId, DiaryQuoteItem[]> = {
  mood_sunny: [
    {
      th: 'เก็บความสดใสของวันนี้ไว้เป็นพลังใจนะ ✨',
      en: 'Keep today’s bright warmth tucked in your heart ✨',
    },
    {
      th: 'ทุกเรื่องเล็กๆ ที่ทำให้คุณยิ้มได้วันนี้ ล้วนมีค่าควรแก่การฉลองทั้งนั้น ☀️',
      en: 'Every little thing that made you smile today deserves to be celebrated ☀️',
    },
    {
      th: 'พลังงานดีๆ ในตัวคุณวันนี้ ส่องสว่างและอบอุ่นเหมือนแดดยามเช้าเลย 🌻',
      en: 'Your bright energy today shines as warmly as gentle morning sunlight 🌻',
    },
    {
      th: 'ขอบคุณตัวเองที่พาหัวใจมาเจอเรื่องดีๆ และเปิดรับความสุขของวันนี้นะ 🌼',
      en: 'Thank yourself for welcoming today’s joy and noticing the good around you 🌼',
    },
    {
      th: 'ชัยชนะเล็กๆ ในวันนี้ คือก้าวสำคัญที่ค่อยๆ สร้างเรื่องมหัศจรรย์ในวันหน้า 🌟',
      en: 'Today’s tiny wins are the stepping stones to tomorrow’s bright wonders 🌟',
    },
    {
      th: 'ขอให้ความเบิกบานของวันนี้ติดตัวคุณไปเหมือนกลิ่นหอมอ่อนๆ ตลอดสัปดาห์ 🍊',
      en: 'May today’s cheerful spark linger around you all week long 🍊',
    },
    {
      th: 'วันดีๆ แบบนี้บันทึกไว้ให้ชัดเลยนะ เผื่อวันไหนเหนื่อยจะได้กลับมาอ่านแล้วยิ้มตาม 📖',
      en: 'Save this bright page close — it will make you smile again whenever you need it 📖',
    },
    {
      th: 'โลกดูน่ารักขึ้นตั้งเยอะ เวลาที่คุณได้ทำสิ่งที่รักด้วยใจที่เป็นอิสระ 🎨',
      en: 'The world looks so much brighter when your heart feels light and free 🎨',
    },
    {
      th: 'ความสุขไม่จำเป็นต้องรอวันพิเศษ เพราะวันนี้ที่คุณยิ้มได้ก็พิเศษมากแล้ว 💛',
      en: 'Joy never waits for a special occasion — your smile already made today special 💛',
    },
    {
      th: 'เก่งมากเลยนะ! ขอปรบมือดังๆ ให้กับทุกความตั้งใจดีๆ ของคุณในวันนี้ 👏',
      en: 'Well done today! Giving a warm round of applause for every effort you made 👏',
    },
    {
      th: 'เก็บประกายตาสดใสของวันนี้ไว้เป็นของขวัญให้ตัวเองในวันพรุ่งนี้นะ ✨',
      en: 'Wrap up today’s bright sparkle as a little gift for tomorrow’s you ✨',
    },
    {
      th: 'จังหวะชีวิตที่ลงตัวและเต็มไปด้วยรอยยิ้ม ช่างเหมาะกับคุณที่สุดเลย 🐱',
      en: 'A bright rhythm filled with easy smiles suits you so wonderfully 🐱',
    },
    {
      th: 'ทุกก้าวเล็กๆ ที่เดินไปด้วยความสุข กำลังพาคุณไปสู่เรื่องราวที่งดงามกว่าเดิม 🌈',
      en: 'Every joyful little step is carrying you toward an even lovelier story 🌈',
    },
    {
      th: 'ความเบิกบานในใจวันนี้ คือหลักฐานว่าเรื่องดีๆ กำลังเดินทางมาหาคุณเสมอ 🎈',
      en: 'The brightness in your heart today proves good things are always finding you 🎈',
    },
    {
      th: 'ยิ้มให้ตัวเองในกระจกหนึ่งที วันนี้คุณเปล่งประกายและน่ารักมากจริงๆ 🌷',
      en: 'Give yourself a warm smile — you truly shone with kindness and joy today 🌷',
    },
    {
      th: 'เติมหัวใจให้เต็มด้วยความภูมิใจเล็กๆ แล้วพกความสดใสนี้เดินต่อไปด้วยกันนะ 🐾',
      en: 'Fill your heart with quiet pride and carry this sunny glow forward 🐾',
    },
  ],
  mood_calm: [
    {
      th: 'ความเรียบง่ายที่สงบสุข คือของขวัญที่ดีที่สุดของวันธรรมดา 🍃',
      en: 'Peaceful simplicity is the sweetest gift of an ordinary day 🍃',
    },
    {
      th: 'วันธรรมดาที่ไม่มีเรื่องวุ่นวาย ก็เป็นวันดีๆ ที่น่าเก็บไว้ในความทรงจำ 🍵',
      en: 'An ordinary day without rush is already a memory worth keeping 🍵',
    },
    {
      th: 'ค่อยๆ เดินไปตามจังหวะของตัวเอง ไม่ต้องเร่งรีบแข่งกับใครนะ 🌿',
      en: 'Move gently at your own pace — there is no race you need to win 🌿',
    },
    {
      th: 'ความสุขเล็กๆ มักซ่อนอยู่ในช่วงเวลาเงียบๆ ที่เราได้อยู่กับตัวเอง 🐾',
      en: 'Small joys love hiding in quiet moments spent simply with yourself 🐾',
    },
    {
      th: 'หายใจเข้าลึกๆ ปล่อยใจให้เบาเหมือนก้อนเมฆลอยช้าๆ บนท้องฟ้า ☁️',
      en: 'Take a slow breath and let your mind drift lightly like a soft cloud ☁️',
    },
    {
      th: 'การได้ใช้เวลาหนึ่งวันอย่างอ่อนโยนกับตัวเอง ก็นับเป็นความสำเร็จแล้ว 🤍',
      en: 'Spending a single day gently with yourself is already a quiet triumph 🤍',
    },
    {
      th: 'ไม่ต้องมีเรื่องยิ่งใหญ่ทุกวัน แค่ใจสงบและอุ่นสบายก็เพียงพอแล้ว 🌾',
      en: 'Not every day needs to be grand — a calm, cozy heart is plenty 🌾',
    },
    {
      th: 'ปล่อยวางเรื่องที่ยังไม่มาถึง แล้วซึมซับความสงบของตอนนี้ให้เต็มที่นะ 🫖',
      en: 'Let tomorrow wait while you soak in the stillness of right now 🫖',
    },
    {
      th: 'วันที่เดินช้าลงหนึ่งก้าว มักทำให้เราเห็นเรื่องน่ารักรอบตัวชัดขึ้น 🌱',
      en: 'Slowing down by just one step helps you notice the tender things nearby 🌱',
    },
    {
      th: 'ความสบายใจไม่ต้องซื้อหา แค่ให้พื้นที่ตัวเองได้พักหายใจก็พอแล้ว 🍃',
      en: 'Peace of mind costs nothing — just give yourself room to breathe 🍃',
    },
    {
      th: 'ขอบคุณตัวเองในวันนี้ที่ดูแลใจได้อย่างเรียบง่ายและมั่นคงนะ 🏡',
      en: 'Thank yourself today for tending your heart with steady, quiet care 🏡',
    },
    {
      th: 'เหมือนแมวที่นอนรับแดดอุ่นๆ ชีวิตไม่จำเป็นต้องยุ่งตลอดเวลาก็ได้ 🐱',
      en: 'Like a cat curled in a sunbeam, life does not need to stay busy all day 🐱',
    },
    {
      th: 'ทุกจังหวะที่เงียบสงบ กำลังเติมพลังให้วันข้างหน้าอย่างอ่อนโยน ✨',
      en: 'Every quiet pause is softly refilling your energy for the days ahead ✨',
    },
    {
      th: 'วันเบาๆ แบบนี้ ขอให้รอยยิ้มจางๆ อยู่เป็นเพื่อนคุณไปจนถึงค่ำนะ 🌤️',
      en: 'On a gentle day like this, may a soft smile stay with you until dusk 🌤️',
    },
    {
      th: 'ใจที่สงบเหมือนผิวน้ำใส สะท้อนเรื่องดีๆ รอบตัวได้ชัดเจนเสมอ 💧',
      en: 'A calm heart is like clear water, reflecting every small kindness around it 💧',
    },
    {
      th: 'เก็บความนิ่งสบายของวันนี้ใส่กระเป๋าใจ เอาไว้หยิบใช้ยามเหนื่อยนะ 📓',
      en: 'Tuck today’s quiet ease into your pocket for whenever life feels loud 📓',
    },
  ],
  mood_night_rest: [
    {
      th: 'วันนี้เก่งมากแล้วที่ผ่านมันมาได้ วางทุกอย่างลงแล้วพักผ่อนให้เต็มที่นะ 🌙',
      en: 'You did wonderfully getting through today — set everything down and rest deeply 🌙',
    },
    {
      th: 'ร่างกายและหัวใจทำงานหนักมาทั้งวันแล้ว อนุญาตให้ตัวเองพักได้เต็มที่เลย 🛏️',
      en: 'Your mind and body worked hard today — give yourself full permission to rest 🛏️',
    },
    {
      th: 'เรื่องที่ยังทำไม่เสร็จ ปล่อยไว้ให้พรุ่งนี้ค่อยดูแลก็ได้ คืนนี้ขอนอนอุ่นๆ นะ 🌌',
      en: 'Unfinished tasks can wait for tomorrow — tonight is just for warm rest 🌌',
    },
    {
      th: 'ความเหนื่อยล้าไม่ใช่ความอ่อนแอ แต่มันบอกให้รู้ว่าคุณพยายามมามากแค่ไหน 🤍',
      en: 'Feeling tired is not weakness; it is proof of how much you carried today 🤍',
    },
    {
      th: 'ไม่ต้องเข้มแข็งตลอดเวลาก็ได้ แค่ห่มผ้านุ่มๆ แล้วปล่อยใจให้ได้หลับสบาย 🧸',
      en: 'You don’t have to stay strong every hour — wrap up cozy and drift off 🧸',
    },
    {
      th: 'แค่ประคองตัวเองผ่านมาจนจบวันได้ คุณก็ยอดเยี่ยมมากแล้วนะ 🌟',
      en: 'Simply making it to the end of a heavy day is already something to be proud of 🌟',
    },
    {
      th: 'ปิดสวิตช์ความกังวลชั่วคราว แล้วให้ค่ำคืนนี้อุ้มชูหัวใจคุณไว้นะ 💤',
      en: 'Switch off your worries for tonight and let the quiet evening hold you 💤',
    },
    {
      th: 'พักผ่อนให้พอ ไม่ใช่การเสียเวลา แต่คือการดูแลคนสำคัญที่สุดอย่างตัวคุณเอง 🫖',
      en: 'Getting real rest is never wasted time — it is caring for someone who matters 🫖',
    },
    {
      th: 'วันนี้อาจหนักไปหน่อย แต่พรุ่งนี้เช้าดวงอาทิตย์จะมาพร้อมพลังใหม่เสมอ 🌅',
      en: 'Today may have felt heavy, yet tomorrow morning always brings fresh light 🌅',
    },
    {
      th: 'ปล่อยไหล่ที่เกร็งให้ตกลง หายใจออกยาวๆ แล้วบอกว่า “พอแล้วสำหรับวันนี้” 🍃',
      en: 'Drop your shoulders, breathe out slowly, and whisper, “That is enough for today” 🍃',
    },
    {
      th: 'แมวตัวน้อยยังต้องงีบชาร์จพลัง คุณเองก็สมควรได้รับการพักผ่อนดีๆ เหมือนกัน 🐾',
      en: 'Even little cats need long naps to recharge — you deserve gentle rest too 🐾',
    },
    {
      th: 'ไม่เป็นไรเลยถ้าวันนี้ทำได้แค่น้อยนิด บางวันแค่ดูแลตัวเองให้ไหวก็เก่งมากแล้ว 💜',
      en: 'It’s okay if you did less today — some days just taking care of yourself is plenty 💜',
    },
    {
      th: 'ฝากเรื่องวุ่นวายไว้ข้างเตียงก่อนนะ คืนนี้ขอให้ฝันดีและหลับสนิทตลอดคืน 🌙',
      en: 'Leave the noise beside the bed tonight — wishing you soft, uninterrupted sleep 🌙',
    },
    {
      th: 'ความอ่อนโยนที่คุณมีให้คนอื่น อย่าลืมแบ่งมาโอบกอดตัวเองก่อนนอนด้วยนะ ☁️',
      en: 'Remember to save a piece of your kindness for yourself before you sleep ☁️',
    },
    {
      th: 'ทุกอย่างไม่ต้องสมบูรณ์แบบในวันนี้ พรุ่งนี้ค่อยเริ่มต้นใหม่ด้วยใจที่สดชื่นกว่าเดิม ✨',
      en: 'Nothing has to be perfected tonight — tomorrow is a brand-new, softer start ✨',
    },
    {
      th: 'ขอให้ค่ำคืนนี้เงียบสงบ อบอุ่น และค่อยๆ ซ่อมแซมทุกความเหนื่อยล้าให้หายดี 🕯️',
      en: 'May this quiet night wrap you in warmth and gently mend every tired piece 🕯️',
    },
  ],
  mood_rainy_hug: [
    {
      th: 'ทุกวันที่ฝนตกกำลังรดน้ำให้หัวใจคุณเติบโต ฟ้าหลังฝนสวยงามเสมอ 🌧️🌱',
      en: 'Every rainy day gently waters your heart to grow — clear skies always follow 🌧️🌱',
    },
    {
      th: 'ส่งกอดอุ่นๆ ให้ตรงนี้นะ ไม่ต้องรีบหายเศร้า แค่ค่อยๆ อยู่กับมันอย่างอ่อนโยน 🤍',
      en: 'Sending you a warm hug right here — no rush to feel okay, just be gentle 🤍',
    },
    {
      th: 'ความรู้สึกหนักๆ ในวันนี้ไม่ได้อยู่ตลอดไป มันเป็นแค่เมฆฝนที่พัดผ่านมาแล้วก็ผ่านไป 🌦️',
      en: 'Heavy feelings never stay forever — they are passing rainclouds drifting through 🌦️',
    },
    {
      th: 'ร้องไห้ได้ เหนื่อยได้ อ่อนแอได้ เพราะทุกอารมณ์ของคุณล้วนมีความหมายเสมอ 💧',
      en: 'It is okay to cry, pause, or feel fragile — every emotion you carry is valid 💧',
    },
    {
      th: 'ในวันที่ใจไม่ไหว อย่าเพิ่งตำหนิตัวเองเลยนะ แค่ประคองใจให้ผ่านชั่วโมงนี้ไปก่อน 🧸',
      en: 'On hard days, please be kind to yourself — just take things one gentle hour at a time 🧸',
    },
    {
      th: 'แม้ท้องฟ้าวันนี้จะหม่นไปหน่อย แต่คุณไม่ได้เดินผ่านมันไปคนเดียวนะ ☔',
      en: 'Even when the sky feels gray, remember you don’t have to walk through it alone ☔',
    },
    {
      th: 'ความเครียดอาจทำให้โลกดูแคบลง ลองพักสายตา จิบน้ำอุ่นๆ แล้วค่อยว่ากันใหม่นะ 🍵',
      en: 'Stress makes the world feel tight — sip something warm and give your heart space 🍵',
    },
    {
      th: 'หัวใจที่เปราะบางไม่ได้แปลว่าพัง แค่กำลังขอเวลาพักและรับการดูแลเป็นพิเศษ 🌸',
      en: 'A tender heart isn’t broken — it is simply asking for extra warmth and care 🌸',
    },
    {
      th: 'คุณผ่านวันยากๆ มาได้ตั้งหลายครั้งแล้ว วันนี้เองก็จะค่อยๆ คลี่คลายไปเช่นกัน 🌈',
      en: 'You have weathered difficult days before, and this one will gently soften too 🌈',
    },
    {
      th: 'ปล่อยให้ตัวเองได้รู้สึกอย่างเต็มที่ แล้ววางความกดดันลงข้างๆ ตัวสักพักนะ 🍃',
      en: 'Let yourself feel what you feel, and set the heavy pressure down for a while 🍃',
    },
    {
      th: 'บางวันไม่ต้องหาคำตอบให้ทุกเรื่อง แค่กอดตัวเองไว้แน่นๆ ก็พอแล้ว 🐾',
      en: 'Some days don’t need answers — holding yourself with kindness is enough 🐾',
    },
    {
      th: 'รอยร้าวเล็กๆ บนหัวใจ มักเป็นช่องทางให้แสงอุ่นๆ ส่องเข้ามาได้เสมอ 🌤️',
      en: 'Even small cracks in a tired heart let soft, healing light find its way in 🌤️',
    },
    {
      th: 'ขอบคุณที่ยังอดทนและอยู่ตรงนี้ แม้ในวันที่หัวใจรู้สึกหนักกว่าปกตินะ 💜',
      en: 'Thank you for staying here and hanging on, even when your heart feels heavy 💜',
    },
    {
      th: 'ขอให้เสียงฝนในใจค่อยๆ เบาลง และแทนที่ด้วยความอุ่นสบายในเร็ววันนะ 🕯️',
      en: 'May the storm inside soften soon and give way to quiet, steady warmth 🕯️',
    },
    {
      th: 'ไม่ต้องรีบยิ้มให้ใครเห็น แค่ดูแลหัวใจตัวเองให้ปลอดภัยและอุ่นใจก็พอ 🏡',
      en: 'No need to force a smile for anyone — just keep your own heart safe and warm 🏡',
    },
    {
      th: 'หลังพายุสงบ ดอกไม้เล็กๆ มักผลิบานเสมอ เชื่อในจังหวะเวลาของตัวเองนะ 🌱',
      en: 'After every storm, little blossoms still find their way — trust your gentle pace 🌱',
    },
  ],
};

const MOOD_QUOTE_THEME_OFFSET: Record<MoodScrapbookThemeId, number> = {
  mood_sunny: 0,
  mood_calm: 4,
  mood_night_rest: 9,
  mood_rainy_hug: 13,
};

function computeGcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const temp = y;
    y = x % y;
    x = temp;
  }
  return x || 1;
}

/**
 * Converts a YYYY-MM-DD dateKey into a monotonic day index (UTC days since epoch)
 * so consecutive calendar days always step deterministically without colliding.
 */
function getDateSeedDayIndex(dateKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)) {
      return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
    }
  }
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/**
 * Deterministic date-seeded healing quote selector.
 * Uses a coprime stride over UTC day index so any consecutive window of N days
 * (e.g. a full 7-day week or 16-day stretch) visits every quote without repeats,
 * while always returning the exact same quote for a given (dateKey, moodThemeId).
 */
function getDiaryHealingQuote(
  moodThemeId: MoodScrapbookThemeId,
  dateKey: string,
  language: 'th' | 'en'
): string {
  const pool = DIARY_HEALING_QUOTES[moodThemeId] || DIARY_HEALING_QUOTES.mood_calm;
  const len = pool.length;
  if (len === 0) {
    const fallback = MOOD_THEME_META[moodThemeId] || MOOD_THEME_META.mood_calm;
    return language === 'en' ? fallback.healingQuoteEn : fallback.healingQuoteTh;
  }
  const dayIndex = getDateSeedDayIndex(dateKey);
  const strideCandidates = [7, 11, 5, 13, 3, 1];
  const stride = strideCandidates.find((c) => c < len && computeGcd(c, len) === 1) ?? 1;
  const themeOffset = MOOD_QUOTE_THEME_OFFSET[moodThemeId] ?? 0;
  const quoteIdx = (((dayIndex * stride + themeOffset) % len) + len) % len;
  const picked = pool[quoteIdx];
  return language === 'en' ? picked.en : picked.th;
}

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

  const tagBlob = [...(dayLog.moodTags || []), ...(dayLog.subEmotions || [])].join(' ');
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
  const resolvedDaySleepMins = resolveSleepMinutes(dayLog);
  if (dayLog.moodScore === 3) {
    if (
      (resolvedDaySleepMins !== null && resolvedDaySleepMins < 360) ||
      dayLog.wakeFeeling === 'groggy'
    ) {
      return 'mood_night_rest';
    }
    return 'mood_calm';
  }

  // 4. Fallback signals when no moodScore is recorded yet
  if (hasSunnyTag) return 'mood_sunny';
  if (
    (resolvedDaySleepMins !== null && resolvedDaySleepMins < 360) ||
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
    const parsed = JSON.parse(raw) as Record<string, string>;
    if (!parsed || typeof parsed !== 'object') return {};
    const normalized: Record<string, ScrapbookLayoutId> = {};
    Object.entries(parsed).forEach(([k, v]) => {
      normalized[k] = normalizeLayoutId(v);
    });
    return normalized;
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
  allEntries?: BuJoEntry[];
  allDailyLogs?: Record<string, DailyTrackerLog>;
  healthData?: HealthConnectData;
  healthRecord?: HealthDailyRecord | null;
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
  onSaveWeatherSnapshot?: (dateKey: string, snap: WeatherSnapshot) => void;
  onSaveHealthToDiary?: (dateKey: string) => {
    saved: boolean;
    updated: boolean;
    summaryText?: string;
  };
  onOpenQuickNote?: (dateKey: string) => void;
  onEditEntry?: (entry: BuJoEntry) => void;
  onPreviewImage?: (src: string) => void;
  onActionToast?: (title: string, detail?: string) => void;
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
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

type DiaryExportMode = 'png' | 'weekly_pdf' | 'monthly_pdf';

function formatYmdFromDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getWeekDateKeys(anchorDateKey: string): string[] {
  const base = new Date(`${anchorDateKey}T00:00:00`);
  const day = base.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  base.setDate(base.getDate() + diffToMon);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    return formatYmdFromDate(d);
  });
}

function getMonthDateKeys(anchorDateKey: string): string[] {
  const base = new Date(`${anchorDateKey}T00:00:00`);
  const year = base.getFullYear();
  const month = base.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: daysInMonth }, (_, i) => {
    const d = new Date(year, month, i + 1);
    return formatYmdFromDate(d);
  });
}

function formatShortRangeLabel(
  startKey: string,
  endKey: string,
  language: AppLanguage
): string {
  const s = new Date(`${startKey}T00:00:00`);
  const e = new Date(`${endKey}T00:00:00`);
  if (language === 'en') {
    const startStr = s.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const endStr = e.toLocaleDateString('en-US', {
      month: s.getMonth() === e.getMonth() ? undefined : 'short',
      day: 'numeric',
      year: 'numeric',
    });
    return `${startStr} – ${endStr}`;
  }
  const monthsTh = [
    'ม.ค.',
    'ก.พ.',
    'มี.ค.',
    'เม.ย.',
    'พ.ค.',
    'มิ.ย.',
    'ก.ค.',
    'ส.ค.',
    'ก.ย.',
    'ต.ค.',
    'พ.ย.',
    'ธ.ค.',
  ];
  const sameMonth = s.getMonth() === e.getMonth() && s.getFullYear() === e.getFullYear();
  const endYearTh = e.getFullYear() + 543;
  if (sameMonth) {
    return `${s.getDate()}–${e.getDate()} ${monthsTh[e.getMonth()]} ${endYearTh}`;
  }
  return `${s.getDate()} ${monthsTh[s.getMonth()]} – ${e.getDate()} ${monthsTh[e.getMonth()]} ${endYearTh}`;
}

function formatMonthYearLabel(anchorDateKey: string, language: AppLanguage): string {
  const d = new Date(`${anchorDateKey}T00:00:00`);
  if (language === 'en') {
    return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }
  const monthsFullTh = [
    'มกราคม',
    'กุมภาพันธ์',
    'มีนาคม',
    'เมษายน',
    'พฤษภาคม',
    'มิถุนายน',
    'กรกฎาคม',
    'สิงหาคม',
    'กันยายน',
    'ตุลาคม',
    'พฤศจิกายน',
    'ธันวาคม',
  ];
  return `${monthsFullTh[d.getMonth()]} ${d.getFullYear() + 543}`;
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return [r, g, b];
  }
  return [246, 241, 232];
}

export const DailyDiaryView: React.FC<DailyDiaryViewProps> = ({
  selectedDate,
  entries,
  dayLog,
  allEntries,
  allDailyLogs,
  healthData,
  healthRecord = null,
  transactions,
  goals,
  customActivities,
  hideFinancialAmounts,
  language,
  accentTheme,
  onUpdateBuJoEntry,
  onSaveWeatherSnapshot,
  onSaveHealthToDiary,
  onOpenQuickNote,
  onEditEntry,
  onPreviewImage,
  onActionToast,
  isPro = false,
  onRequestPro,
}) => {
  const isEn = language === 'en';
  const numLocale = isEn ? 'en-US' : 'th-TH';

  const [showSectionPicker, setShowSectionPicker] = useState(false);
  const [showPaperPicker, setShowPaperPicker] = useState(false);
  const [shuffleTick, setShuffleTick] = useState(0);

  const [layoutId, setLayoutId] = useState<ScrapbookLayoutId>(() => {
    if (!isPro) return 'classic_collage';
    const savedMap = loadSavedLayoutsByDate();
    return normalizeLayoutId(savedMap[selectedDate]);
  });

  // Sync per-date saved layout whenever selectedDate or Pro status changes
  useEffect(() => {
    if (!isPro) {
      setLayoutId('classic_collage');
      return;
    }
    const savedMap = loadSavedLayoutsByDate();
    setLayoutId(normalizeLayoutId(savedMap[selectedDate]));
  }, [selectedDate, isPro]);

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
  const [readingArticle, setReadingArticle] = useState<BuJoEntry | null>(null);

  // Unified Save & PDF Export Modal state
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [exportMode, setExportMode] = useState<DiaryExportMode>('png');
  const [skipEmptyDays, setSkipEmptyDays] = useState(true);
  const [pdfPasswordEnabled, setPdfPasswordEnabled] = useState(false);
  const [pdfPassword, setPdfPassword] = useState('');
  const [pdfPasswordConfirm, setPdfPasswordConfirm] = useState('');
  const [showPdfPassword, setShowPdfPassword] = useState(false);
  const [showPdfPasswordConfirm, setShowPdfPasswordConfirm] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<{
    current: number;
    total: number;
    phase: 'rendering' | 'saving';
  } | null>(null);

  // Close Save/Export modal cleanly on Android hardware back button (block dismissal while exporting)
  useEffect(() => {
    if (!showSaveModal) {
      setPdfPassword('');
      setPdfPasswordConfirm('');
      setShowPdfPassword(false);
      setShowPdfPasswordConfirm(false);
      return;
    }
    const handleCloseTopmost = (e: Event) => {
      if (e.defaultPrevented) return;
      e.preventDefault();
      if (!exportBusy) {
        setShowSaveModal(false);
      }
    };
    window.addEventListener('cattery:close-topmost-modal', handleCloseTopmost);
    return () => window.removeEventListener('cattery:close-topmost-modal', handleCloseTopmost);
  }, [showSaveModal, exportBusy]);

  const activeLayout = useMemo(
    () => SCRAPBOOK_LAYOUTS.find((l) => l.id === layoutId) || SCRAPBOOK_LAYOUTS[0],
    [layoutId]
  );

  // Auto-detect today's mood theme from daily check-in, mood tags, sleep, or Rest Day mode
  const detectedMoodThemeId = useMemo(() => detectMoodScrapbookTheme(dayLog), [dayLog]);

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
    if (!isPro && nextId !== 'classic_collage') {
      onRequestPro?.('diary');
      return;
    }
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
    if (!isPro) {
      onRequestPro?.('diary');
      return;
    }
    const currentIndex = SCRAPBOOK_LAYOUTS.findIndex((l) => l.id === layoutId);
    const nextIndex = (currentIndex + 1 + SCRAPBOOK_LAYOUTS.length) % SCRAPBOOK_LAYOUTS.length;
    handleSelectLayout(SCRAPBOOK_LAYOUTS[nextIndex].id, true);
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

  const isTodayDate = selectedDate === getLogicalTodayKey();

  const [weatherRefreshing, setWeatherRefreshing] = useState(false);

  const handleRefreshTodayWeather = async (force = true) => {
    if (!isTodayDate) return;
    setWeatherRefreshing(true);
    try {
      const snap = await fetchLiveWeather({ force, requestPermission: true, language });
      setWeather(snap);
      onSaveWeatherSnapshot?.(selectedDate, snap);
    } catch {
      // Optional weather snapshot — never substitute fake weather values
    } finally {
      setWeatherRefreshing(false);
    }
  };

  useEffect(() => {
    // Never leak today's live current weather into past or future diary pages
    if (!isTodayDate) {
      setWeather(dayLog.weatherSnapshot || null);
      return;
    }
    // Today's diary page: use saved snapshot only while fresh (< 15 min), otherwise refresh live
    const cachedHasThaiLoc =
      !dayLog.weatherSnapshot?.isFallbackLocation &&
      /[ก-๙]/.test(dayLog.weatherSnapshot?.locationLabel || '');
    if (isWeatherSnapshotFresh(dayLog.weatherSnapshot) && !(isEn && cachedHasThaiLoc)) {
      setWeather(dayLog.weatherSnapshot || null);
      return;
    }
    let active = true;
    setWeatherRefreshing(true);
    fetchLiveWeather({ force: false, requestPermission: true, language })
      .then((snap) => {
        if (!active) return;
        setWeather(snap);
        onSaveWeatherSnapshot?.(selectedDate, snap);
      })
      .catch(() => {
        // Optional weather snapshot
      })
      .finally(() => {
        if (active) setWeatherRefreshing(false);
      });
    return () => {
      active = false;
    };
  }, [selectedDate, isTodayDate, dayLog.weatherSnapshot]);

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
      [...getDailyJournalNotes(entries, selectedDate)].sort((a, b) =>
        getEntryChronoKey(a).localeCompare(getEntryChronoKey(b))
      ),
    [entries, selectedDate]
  );

  // Extract dream entries for the Sleep & Dream scrapbook card
  const dreamEntries = useMemo(
    () => sortedEntriesByTime.filter((e) => isDreamEntry(e)),
    [sortedEntriesByTime]
  );

  // Single Source of Truth for health metrics (consistent with DashboardView & HistoryInsightsModal)
  const resolvedDailyLogsMap = useMemo<Record<string, DailyTrackerLog>>(
    () => ({
      ...(allDailyLogs || {}),
      [selectedDate]: dayLog,
    }),
    [allDailyLogs, selectedDate, dayLog]
  );

  const resolvedHealthData = useMemo<HealthConnectData | undefined>(() => {
    if (healthData) return healthData;
    if (!healthRecord) return undefined;
    return {
      enabled: true,
      autoSyncGoals: false,
      primarySource: healthRecord.source || 'Health Connect',
      recordsByDate: { [selectedDate]: healthRecord },
    };
  }, [healthData, healthRecord, selectedDate]);

  const effectiveSelectedHealth = useMemo(
    () =>
      getEffectiveDailyHealthMetrics(
        selectedDate,
        resolvedDailyLogsMap,
        resolvedHealthData,
        goals
      ),
    [selectedDate, resolvedDailyLogsMap, resolvedHealthData, goals]
  );

  const hasSleepOrDreamData = Boolean(
    effectiveSelectedHealth.sleepMinutes !== null ||
      dayLog.sleepQuality ||
      dayLog.wakeFeeling ||
      effectiveSelectedHealth.stepsOrZero > 0 ||
      (dayLog.dreamTags && dayLog.dreamTags.length > 0) ||
      dreamEntries.length > 0
  );

  const hasMoodData = Boolean(
    moodMeta ||
      (dayLog.subEmotions && dayLog.subEmotions.length > 0) ||
      dayLog.moodReason ||
      dayLog.bedtimeStory ||
      loggedActivities.length > 0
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
      getEntryPreviewImages(entry).forEach((src, imgIdx) => {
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
   * Per-Date Scrapbook Data Resolver (enables single-day PNG & multi-day PDF)
   * ======================================================================== */
  const buildDiaryDaySnapshot = (targetDate: string) => {
    const isTargetSelected = targetDate === selectedDate;
    const isTargetToday = targetDate === getLogicalTodayKey();
    const targetDateObj = new Date(`${targetDate}T00:00:00`);
    const targetFullDateLabel = getThaiFullDate(targetDateObj, language);

    const targetDayLog: DailyTrackerLog = isTargetSelected
      ? dayLog
      : allDailyLogs?.[targetDate] || {
          date: targetDate,
          moodTags: [],
          focusDimensions: [],
          goalProgress: {},
        };

    const targetEntries: BuJoEntry[] = isTargetSelected
      ? getDailyJournalNotes(entries, targetDate)
      : allEntries
      ? getDailyJournalNotes(allEntries, targetDate)
      : [];

    const targetWeather: WeatherSnapshot | null = isTargetSelected
      ? weather
      : targetDayLog.weatherSnapshot || null;

    const savedLayouts = isPro ? loadSavedLayoutsByDate() : {};
    const targetLayoutId: ScrapbookLayoutId = !isPro
      ? 'classic_collage'
      : isTargetSelected
      ? layoutId
      : normalizeLayoutId(savedLayouts[targetDate]);

    const targetDetectedMoodThemeId = detectMoodScrapbookTheme(targetDayLog);
    const targetResolvedMoodThemeId: MoodScrapbookThemeId =
      paperThemeSelection === 'mood_sunny' ||
      paperThemeSelection === 'mood_calm' ||
      paperThemeSelection === 'mood_night_rest' ||
      paperThemeSelection === 'mood_rainy_hug'
        ? paperThemeSelection
        : targetDetectedMoodThemeId;
    const targetMoodMetaTheme = MOOD_THEME_META[targetResolvedMoodThemeId];
    const effectivePaperId: DiaryPaperThemeId =
      paperThemeSelection === 'auto_mood' ? targetDetectedMoodThemeId : paperThemeSelection;
    const targetPaperTheme =
      DIARY_PAPER_THEMES.find((t) => t.id === effectivePaperId) || MOOD_PAPER_THEMES[1];

    const targetTarotCard = targetDayLog.tarotDraw
      ? SATURDAY_SISTER_CARDS[targetDayLog.tarotDraw.cardId] || null
      : null;
    const targetMoodMeta = targetDayLog.moodScore ? MOOD_META[targetDayLog.moodScore] : null;
    const targetLoggedActivities = (targetDayLog.activities || [])
      .map((id) => allActivities.find((a) => a.id === id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));

    const targetSortedEntriesByTime = [...targetEntries].sort((a, b) =>
      getEntryChronoKey(a).localeCompare(getEntryChronoKey(b))
    );
    const targetDreamEntries = targetSortedEntriesByTime.filter((e) => isDreamEntry(e));

    const targetHealth = isTargetSelected
      ? effectiveSelectedHealth
      : getEffectiveDailyHealthMetrics(
          targetDate,
          resolvedDailyLogsMap,
          resolvedHealthData,
          goals
        );

    const targetHasSleepOrDreamData = Boolean(
      targetHealth.sleepMinutes !== null ||
        targetDayLog.sleepQuality ||
        targetDayLog.wakeFeeling ||
        targetHealth.stepsOrZero > 0 ||
        (targetDayLog.dreamTags && targetDayLog.dreamTags.length > 0) ||
        targetDreamEntries.length > 0
    );

    const targetHasMoodData = Boolean(
      targetMoodMeta ||
        (targetDayLog.subEmotions && targetDayLog.subEmotions.length > 0) ||
        targetDayLog.moodReason ||
        targetDayLog.bedtimeStory ||
        targetLoggedActivities.length > 0
    );

    const targetVisibleNoteEntries =
      included.sleep && targetHasSleepOrDreamData
        ? targetSortedEntriesByTime.filter(
            (e) => !isDreamEntry(e) || (e.images && e.images.length > 0)
          )
        : targetSortedEntriesByTime;

    const storyMap = new Map<
      string,
      { key: string; emoji: string; label: string; items: BuJoEntry[] }
    >();
    targetVisibleNoteEntries.forEach((entry) => {
      const meta = getStoryGroupMeta(entry, isEn);
      const existing = storyMap.get(meta.key);
      if (existing) {
        existing.items.push(entry);
      } else {
        storyMap.set(meta.key, { ...meta, items: [entry] });
      }
    });
    const targetGroupedEntriesByStory = Array.from(storyMap.values());

    const targetDayPhotos: {
      entryId: string;
      imgIdx: number;
      src: string;
      caption: string;
      size: PhotoSize;
      existingWidths?: Record<number, PhotoSize>;
    }[] = [];
    targetSortedEntriesByTime.forEach((entry) => {
      getEntryPreviewImages(entry).forEach((src, imgIdx) => {
        targetDayPhotos.push({
          entryId: entry.id,
          imgIdx,
          src,
          caption: entry.content,
          size: entry.imageWidths?.[imgIdx] || 'md',
          existingWidths: entry.imageWidths,
        });
      });
    });

    let income = 0;
    let expense = 0;
    let saving = 0;
    transactions.forEach((tx) => {
      if (tx.date !== targetDate) return;
      if (tx.type === 'income') income += tx.amount;
      else if (tx.type === 'expense') expense += tx.amount;
      else if (tx.type === 'saving') saving += tx.amount;
    });
    const targetDayFinance = {
      income,
      expense,
      saving,
      hasAny: income > 0 || expense > 0 || saving > 0 || Boolean(targetDayLog.noSpendingDay),
    };

    const targetDayGoalHighlights = goals
      .map((g) => ({
        goal: g,
        logged: targetDayLog.goalProgress?.[g.id] || 0,
      }))
      .filter((item) => item.logged > 0);

    const targetShowSleep = included.sleep && targetHasSleepOrDreamData;
    const targetShowWeather = included.weather && Boolean(targetWeather);
    const targetShowTarot = included.tarot && Boolean(targetTarotCard);
    const targetShowMood = included.mood && targetHasMoodData;
    const targetShowNotes = included.notes && targetVisibleNoteEntries.length > 0;
    const targetShowFallbackPhotos =
      !targetShowNotes && included.photos && targetDayPhotos.length > 0;
    const targetShowFinance = included.finance && targetDayFinance.hasAny;
    const targetShowGoals = included.goals && targetDayGoalHighlights.length > 0;

    // For skip-empty check, ignore auto-fetched weather alone when no personal entry was logged
    const hasMeaningfulContent =
      targetShowSleep ||
      targetShowTarot ||
      targetShowMood ||
      targetShowNotes ||
      targetShowFallbackPhotos ||
      targetShowFinance ||
      targetShowGoals;

    return {
      targetDate,
      isTargetToday,
      targetFullDateLabel,
      targetDayLog,
      targetHealth,
      targetWeather,
      targetLayoutId,
      targetResolvedMoodThemeId,
      targetMoodMetaTheme,
      targetPaperTheme,
      targetTarotCard,
      targetMoodMeta,
      targetLoggedActivities,
      targetDreamEntries,
      targetVisibleNoteEntries,
      targetGroupedEntriesByStory,
      targetDayPhotos,
      targetDayFinance,
      targetDayGoalHighlights,
      targetShowSleep,
      targetShowWeather,
      targetShowTarot,
      targetShowMood,
      targetShowNotes,
      targetShowFallbackPhotos,
      targetShowFinance,
      targetShowGoals,
      hasMeaningfulContent,
    };
  };

  /* ==========================================================================
   * Layout-Aware High-Resolution Scrapbook Collage Canvas Renderer (Canvas 2D)
   * Faithfully draws any date's Scrapbook Template, Plaid Washi Tape,
   * Paperclips, Torn Edges, Pastel Post-Its, Doodles & Peeking Cat!
   * ======================================================================== */
  const renderDiaryCanvasForDate = async (
    targetDate: string
  ): Promise<{ canvas: HTMLCanvasElement; outerBg: string } | null> => {
    const snap = buildDiaryDaySnapshot(targetDate);
    const {
      isTargetToday,
      targetFullDateLabel,
      targetDayLog,
      targetHealth,
      targetWeather,
      targetLayoutId,
      targetResolvedMoodThemeId,
      targetMoodMetaTheme,
      targetPaperTheme,
      targetTarotCard,
      targetMoodMeta,
      targetLoggedActivities,
      targetDreamEntries,
      targetVisibleNoteEntries,
      targetGroupedEntriesByStory,
      targetDayPhotos,
      targetDayFinance,
      targetDayGoalHighlights,
      targetShowSleep,
      targetShowWeather,
      targetShowTarot,
      targetShowMood,
      targetShowNotes,
      targetShowFallbackPhotos,
      targetShowFinance,
      targetShowGoals,
    } = snap;

    const width = 1080;
    const isClassic = targetLayoutId === 'classic_collage';
    const isBento = targetLayoutId === 'bento_grid';
    const isPolaroidTorn = targetLayoutId === 'polaroid_torn';
    const isMagazine = targetLayoutId === 'japanese_magazine';
    const isLayeredSticky = targetLayoutId === 'layered_sticky';
    const padLeft = 74;
    const padRight = 74;
    const innerW = width - padLeft - padRight;
    const colGap = 24;
    const halfW = Math.floor((innerW - colGap) / 2);

    const loadedPhotos =
      included.photos && targetDayPhotos.length > 0
        ? await Promise.all(
            targetDayPhotos.map(async (p) => ({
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
      if (key === 'tarot' && targetTarotCard) {
        mCtx.font = '400 19px "IBM Plex Sans Thai", sans-serif';
        const lines = splitWrappedLines(
          mCtx,
          isEn ? targetTarotCard.generalEn : targetTarotCard.generalTh,
          contentW,
          4
        );
        return Math.max(122, 82 + lines.length * 26);
      }
      if (key === 'sleep') {
        let h = 92;
        if (
          targetHealth.sleepMinutes !== null ||
          targetHealth.stepsOrZero > 0 ||
          targetDayLog.sleepQuality
        ) {
          h += 30;
        }
        const dreamSummary = targetDreamEntries.map((d) => d.content).join(' · ');
        if (dreamSummary) {
          mCtx.font = '400 19px "IBM Plex Sans Thai", sans-serif';
          const lines = splitWrappedLines(mCtx, dreamSummary, contentW, 3);
          h += lines.length * 26 + 10;
        }
        return Math.max(124, h);
      }
      if (key === 'mood') {
        let h = 88;
        const text = targetDayLog.moodReason || targetDayLog.bedtimeStory || '';
        if (text) {
          mCtx.font = '400 20px "IBM Plex Sans Thai", sans-serif';
          const lines = splitWrappedLines(mCtx, `“${text}”`, contentW, 3);
          h += lines.length * 28 + 10;
        }
        if (targetLoggedActivities.length > 0) h += 34;
        return Math.max(124, h);
      }
      if (key === 'finance') {
        let rows = 0;
        if (targetDayFinance.income > 0) rows++;
        if (targetDayFinance.expense > 0) rows++;
        if (targetDayFinance.saving > 0) rows++;
        if (targetDayLog.noSpendingDay && rows === 0) rows = 1;
        return Math.max(122, 74 + Math.max(1, rows) * 30);
      }
      if (key === 'goals') {
        return Math.max(122, 72 + Math.min(4, targetDayGoalHighlights.length) * 32);
      }
      return 120;
    };

    const measureEntryHeight = (entry: BuJoEntry, containerW: number): number => {
      mCtx.font = '400 22px "IBM Plex Sans Thai", sans-serif';
      const timeLabel = sortMode === 'time' ? getEntryTimeLabel(entry) : '';
      const textMaxW = containerW - (timeLabel ? 160 : 88);
      const lines = splitWrappedLines(mCtx, entry.content, textMaxW, 4);
      let blockH = Math.max(46, lines.length * 30 + 20);
      const previewImgs = included.photos ? getEntryPreviewImages(entry) : [];
      if (previewImgs.length > 0) {
        previewImgs.forEach((_, imgIdx) => {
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
    if (targetShowWeather) topCompacts.push('weather');
    if (targetShowTarot) topCompacts.push('tarot');
    if (targetShowSleep) topCompacts.push('sleep');
    if (targetShowMood) topCompacts.push('mood');
    if (isBento && targetShowFinance) topCompacts.push('finance');

    const bottomCompacts: CompactKey[] = [];
    if (!isBento && targetShowFinance) bottomCompacts.push('finance');
    if (targetShowGoals) bottomCompacts.push('goals');

    const allCompactsForMag: CompactKey[] = [];
    if (targetShowWeather) allCompactsForMag.push('weather');
    if (targetShowSleep) allCompactsForMag.push('sleep');
    if (targetShowMood) allCompactsForMag.push('mood');
    if (targetShowTarot) allCompactsForMag.push('tarot');
    if (targetShowFinance) allCompactsForMag.push('finance');
    if (targetShowGoals) allCompactsForMag.push('goals');

    const isDayEmptyOnCanvas =
      allCompactsForMag.length === 0 && !targetShowNotes && !targetShowFallbackPhotos;

    const isPolaroidCard = (key: CompactKey) =>
      isPolaroidTorn && (key === 'weather' || key === 'mood' || key === 'finance');

    const buildRows = (items: CompactKey[]) => {
      const rows: { items: CompactKey[]; cardW: number; rowH: number }[] = [];
      if (isClassic) {
        const stagW = Math.round(innerW * 0.86);
        items.forEach((key) => {
          rows.push({
            items: [key],
            cardW: stagW,
            rowH: measureCompactCardHeight(key, stagW),
          });
        });
        return rows;
      }
      for (let i = 0; i < items.length; i += 2) {
        if (i + 1 < items.length) {
          const left = items[i];
          const right = items[i + 1];
          const extraL = isPolaroidCard(left) ? 38 : 0;
          const extraR = isPolaroidCard(right) ? 38 : 0;
          const h = Math.max(
            measureCompactCardHeight(left, halfW) + extraL,
            measureCompactCardHeight(right, halfW) + extraR
          );
          rows.push({ items: [left, right], cardW: halfW, rowH: h });
        } else {
          const single = items[i];
          const extra = isPolaroidCard(single) ? 38 : 0;
          rows.push({
            items: [single],
            cardW: innerW,
            rowH: measureCompactCardHeight(single, innerW) + extra,
          });
        }
      }
      return rows;
    };

    const topRows = buildRows(topCompacts);
    const bottomRows = buildRows(bottomCompacts);
    const magLeftW = Math.round(innerW * 0.39);
    const magGap = 28;
    const magRightW = innerW - magLeftW - magGap;

    const measureNotesHeightForWidth = (containerW: number): number => {
      let h = 82;
      if (sortMode === 'story') {
        targetGroupedEntriesByStory.forEach((group) => {
          h += 42;
          group.items.slice(0, 12).forEach((entry) => {
            h += measureEntryHeight(entry, containerW - 36) + 14;
          });
          h += 10;
        });
      } else {
        targetVisibleNoteEntries.slice(0, 18).forEach((entry) => {
          h += measureEntryHeight(entry, containerW - 36) + 14;
        });
      }
      return h + 24;
    };

    // Measure total height
    let calcY = isMagazine ? 276 : 248;
    let notesCardH = 0;

    if (isDayEmptyOnCanvas) {
      calcY += 260;
    } else if (isMagazine) {
      let leftH = 0;
      allCompactsForMag.forEach((key) => {
        leftH += measureCompactCardHeight(key, magLeftW) + 24;
      });
      let rightH = 0;
      if (targetShowNotes) {
        notesCardH = measureNotesHeightForWidth(magRightW);
        rightH = notesCardH;
      } else if (targetShowFallbackPhotos) {
        let ph = 80;
        validPhotos.forEach((p) => {
          const { drawH } = computePhotoDrawRect(p.img, p.size, magRightW - 24);
          ph += drawH + 54;
        });
        notesCardH = ph;
        rightH = ph;
      }
      calcY += Math.max(leftH, rightH, 240) + 34;
    } else {
      const rowStepGap = isLayeredSticky ? 22 : isBento ? 24 : 34;
      topRows.forEach((r) => {
        calcY += r.rowH + rowStepGap;
      });

      if (targetShowNotes) {
        notesCardH = measureNotesHeightForWidth(innerW);
        calcY += notesCardH + (isLayeredSticky ? 26 : 38);
      } else if (targetShowFallbackPhotos) {
        let ph = 80;
        validPhotos.forEach((p) => {
          const { drawH } = computePhotoDrawRect(p.img, p.size, innerW - 44);
          ph += drawH + 54;
        });
        notesCardH = ph;
        calcY += notesCardH + 36;
      }

      bottomRows.forEach((r) => {
        calcY += r.rowH + rowStepGap;
      });
    }
    // Reserve space for the Mood-Synced Corner Healing Note card + Footer Signature
    calcY += 264;

    const totalHeight = Math.max(1060, Math.min(5900, calcY));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = totalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // 1. Outer desk / paper mat background
    ctx.fillStyle = targetPaperTheme.outerCanvasBg;
    ctx.fillRect(0, 0, width, totalHeight);

    // 2. Main Bullet Journal Sheet
    ctx.save();
    ctx.shadowColor = 'rgba(42, 34, 24, 0.1)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = targetPaperTheme.sheetCanvasBg;
    ctx.strokeStyle = targetPaperTheme.borderHex;
    ctx.lineWidth = targetPaperTheme.dashedFrame ? 3 : 2.2;
    if (targetPaperTheme.dashedFrame) ctx.setLineDash([12, 8]);
    drawRoundedRect(ctx, 36, 44, width - 72, totalHeight - 88, 34);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.stroke();
    ctx.restore();

    // Clip inner paper texture to sheet
    ctx.save();
    drawRoundedRect(ctx, 38, 46, width - 76, totalHeight - 92, 32);
    ctx.clip();

    const effectivePattern = isClassic
      ? 'dots'
      : isMagazine
      ? 'none'
      : isLayeredSticky
      ? 'grid'
      : targetPaperTheme.patternType;

    if (effectivePattern === 'dots') {
      ctx.fillStyle = targetPaperTheme.patternRgba;
      for (let gx = 64; gx < width - 50; gx += 28) {
        for (let gy = 74; gy < totalHeight - 54; gy += 28) {
          ctx.beginPath();
          ctx.arc(gx, gy, 1.45, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (effectivePattern === 'grid') {
      ctx.strokeStyle = targetPaperTheme.patternRgba;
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
    } else if (effectivePattern === 'lines') {
      ctx.strokeStyle = targetPaperTheme.patternRgba;
      ctx.lineWidth = 1.2;
      for (let gy = 96; gy < totalHeight - 56; gy += 36) {
        ctx.beginPath();
        ctx.moveTo(46, gy);
        ctx.lineTo(width - 46, gy);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Header Ornamentation tailored to each of the 5 Layout Presets
    let y = 122;
    if (isMagazine) {
      // Layout 4: Japanese Editorial Magazine Masthead
      ctx.save();
      ctx.strokeStyle = 'rgba(26, 38, 32, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(padLeft, 90);
      ctx.lineTo(width - padRight, 90);
      ctx.stroke();

      ctx.fillStyle = targetPaperTheme.isMoodTheme ? targetMoodMetaTheme.accentHex : accentMeta.hex;
      ctx.font = '600 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`CATTERY EDITORIAL · NO. ${targetDate.replace(/-/g, '.')}`, padLeft, 114);
      ctx.textAlign = 'right';
      ctx.fillText(isEn ? 'DAILY ISSUE' : 'บันทึกประจำวัน', width - padRight, 114);

      ctx.fillStyle = '#1A2620';
      ctx.font = '700 40px "Fraunces", "IBM Plex Sans Thai", serif';
      ctx.textAlign = 'center';
      ctx.fillText(targetFullDateLabel, width / 2, 178);

      ctx.strokeStyle = 'rgba(26, 38, 32, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(padLeft, 206);
      ctx.lineTo(width - padRight, 206);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, 212);
      ctx.lineTo(width - padRight, 212);
      ctx.stroke();
      ctx.restore();
      y = 246;
    } else {
      // Top Fastener: Pushpins for Polaroid & Torn (zero tape!), Washi Tape for Classic/Bento/Sticky
      if (isPolaroidTorn) {
        drawPushPinOnCanvas(ctx, width / 2 - 120, 56, '#E98CA8', '#C45B7B');
        drawPushPinOnCanvas(ctx, width / 2 + 120, 56, '#79B6E8', '#4E82B5');
      } else {
        drawPlaidWashiTapeOnCanvas(ctx, width / 2, 46, 210, 38, -0.03, targetPaperTheme.washiColor);
      }

      if (targetResolvedMoodThemeId === 'mood_sunny') {
        drawDoodleSunOnCanvas(ctx, padLeft + 34, 126, 1.05, '#E7A23A');
        drawDoodleStarOnCanvas(ctx, padLeft + 84, 102, 9, '#E7A23A');
        if (decorPack !== 'minimal_stationery') {
          drawCatStampOnCanvas(ctx, width - padRight - 42, 124, targetMoodMetaTheme.stampColor, targetMoodMetaTheme.stampLabel);
        } else {
          drawDoodleFlowerOnCanvas(ctx, width - padRight - 30, 126, 1, '#EE9B7A');
        }
      } else if (targetResolvedMoodThemeId === 'mood_calm') {
        drawDoodleCoffeeOnCanvas(ctx, padLeft + 34, 128, 1.05, '#8C6239');
        drawDoodleLeafOnCanvas(ctx, padLeft + 82, 106, 0.9, '#5E916F');
        if (decorPack !== 'minimal_stationery') {
          drawCatStampOnCanvas(ctx, width - padRight - 42, 124, targetMoodMetaTheme.stampColor, targetMoodMetaTheme.stampLabel);
        } else {
          drawDoodleCloudOnCanvas(ctx, width - padRight - 36, 124, 1.05, '#8CA894');
        }
      } else if (targetResolvedMoodThemeId === 'mood_night_rest') {
        drawDoodleMoonOnCanvas(ctx, padLeft + 34, 126, 1.05, '#846BB3');
        drawDoodleStarOnCanvas(ctx, padLeft + 84, 104, 9, '#C9A43B');
        if (decorPack !== 'minimal_stationery') {
          drawCatStampOnCanvas(ctx, width - padRight - 42, 124, targetMoodMetaTheme.stampColor, targetMoodMetaTheme.stampLabel);
        } else {
          drawDoodleBlanketOnCanvas(ctx, width - padRight - 36, 128, 1.05, '#8C74BC');
        }
      } else {
        drawDoodleRainCloudOnCanvas(ctx, padLeft + 36, 126, 1.05, '#5D92BD');
        if (decorPack !== 'minimal_stationery') {
          drawCatStampOnCanvas(ctx, width - padRight - 42, 124, targetMoodMetaTheme.stampColor, targetMoodMetaTheme.stampLabel);
        } else {
          drawDoodleUmbrellaOnCanvas(ctx, width - padRight - 34, 126, 1.05, '#E7A8BC', '#9B5870');
        }
      }

      if (isLayeredSticky) {
        drawCatPawPrintsOnCanvas(ctx, padLeft + 118, 148, '#C48B3B');
        drawCatFaceDoodleOnCanvas(ctx, width - padRight - 108, 134, 0.85, '#9C3B5E');
      }

      ctx.fillStyle = targetPaperTheme.isMoodTheme ? targetMoodMetaTheme.accentHex : accentMeta.hex;
      ctx.font = '600 20px "IBM Plex Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isEn ? 'Daily Scrapbook' : 'สมุดไดอารี่ประจำวัน', width / 2, y);

      y += 46;
      ctx.fillStyle = '#1A2620';
      ctx.font = '700 34px "IBM Plex Sans Thai", sans-serif';
      ctx.fillText(targetFullDateLabel, width / 2, y);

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
    }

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
      key: CompactKey,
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

      if (isMagazine) {
        ctx.strokeStyle = 'rgba(26, 38, 32, 0.2)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x, topY + h);
        ctx.lineTo(x + w, topY + h);
        ctx.stroke();
        return;
      }

      if (isPolaroidTorn) {
        ctx.shadowColor = 'rgba(42, 34, 24, 0.13)';
        ctx.shadowBlur = 16;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 5;

        if (isPolaroidCard(key)) {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = 'rgba(42, 34, 24, 0.14)';
          ctx.lineWidth = 1.6;
          drawRoundedRect(ctx, x, topY, w, h, 6);
          ctx.fill();
          ctx.shadowColor = 'transparent';
          ctx.stroke();

          ctx.fillStyle = style.bg;
          drawRoundedRect(ctx, x + 12, topY + 12, w - 24, h - 54, 4);
          ctx.fill();

          ctx.fillStyle = '#6D7A72';
          ctx.font = '600 13px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`# ${key.toUpperCase()} · ${targetDate}`, x + w / 2, topY + h - 16);

          const pinColor =
            style.washi === 'pink'
              ? '#E98CA8'
              : style.washi === 'sky'
              ? '#79B6E8'
              : '#6FC093';
          drawPushPinOnCanvas(ctx, x + w / 2, topY + 6, pinColor, style.border);
        } else {
          ctx.fillStyle = style.bg;
          ctx.strokeStyle = style.border;
          ctx.lineWidth = 1.8;
          drawTornCardPathOnCanvas(ctx, x, topY, w, h, true, true);
          ctx.fill();
          ctx.shadowColor = 'transparent';
          ctx.stroke();

          if (indexSeed % 2 === 0) {
            drawCatPaperClipOnCanvas(ctx, x + w - 34, topY + 4, 0.14, '#8A6B3E');
          } else {
            drawPaperClipOnCanvas(ctx, x + 36, topY + 4, -0.14, '#7E7266');
          }
        }
        return;
      }

      if (isBento) {
        ctx.shadowColor = 'rgba(42, 34, 24, 0.06)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 3;
        ctx.fillStyle = style.bg;
        ctx.strokeStyle = style.border;
        ctx.lineWidth = 1.8;
        drawRoundedRect(ctx, x, topY, w, h, 22);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.stroke();
        return;
      }

      if (isLayeredSticky) {
        ctx.shadowColor = 'rgba(42, 34, 24, 0.14)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetX = 3;
        ctx.shadowOffsetY = 6;
        const noteVariant = indexSeed % 3;
        ctx.fillStyle = style.bg;
        ctx.strokeStyle = style.border;
        ctx.lineWidth = 1.6;
        drawRoundedRect(ctx, x, topY, w, h, noteVariant === 0 ? 4 : 10);
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.stroke();

        if (noteVariant === 1) {
          ctx.strokeStyle = 'rgba(138, 121, 93, 0.16)';
          ctx.lineWidth = 1;
          for (let ly = topY + 40; ly < topY + h - 12; ly += 26) {
            ctx.beginPath();
            ctx.moveTo(x + 14, ly);
            ctx.lineTo(x + w - 14, ly);
            ctx.stroke();
          }
        } else if (noteVariant === 2) {
          ctx.strokeStyle = 'rgba(138, 121, 93, 0.14)';
          ctx.lineWidth = 1;
          for (let gx = x + 22; gx < x + w - 10; gx += 24) {
            ctx.beginPath();
            ctx.moveTo(gx, topY + 8);
            ctx.lineTo(gx, topY + h - 8);
            ctx.stroke();
          }
          for (let gy = topY + 22; gy < topY + h - 10; gy += 24) {
            ctx.beginPath();
            ctx.moveTo(x + 8, gy);
            ctx.lineTo(x + w - 8, gy);
            ctx.stroke();
          }
        } else {
          ctx.fillStyle = 'rgba(42, 34, 24, 0.08)';
          ctx.beginPath();
          ctx.moveTo(x + w - 24, topY + h);
          ctx.lineTo(x + w, topY + h - 24);
          ctx.lineTo(x + w - 24, topY + h - 24);
          ctx.closePath();
          ctx.fill();
        }
        drawPlaidWashiTapeOnCanvas(ctx, x + w / 2, topY - 2, 92, 20, indexSeed % 2 === 0 ? -0.05 : 0.05, style.washi);
        return;
      }

      ctx.shadowColor = 'rgba(42, 34, 24, 0.11)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = style.bg;
      ctx.strokeStyle = style.border;
      ctx.lineWidth = 1.8;
      drawRoundedRect(ctx, x, topY, w, h, 20);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.stroke();

      const leftCorner = indexSeed % 2 === 0;
      drawPlaidWashiTapeOnCanvas(
        ctx,
        leftCorner ? x + 36 : x + w - 36,
        topY + 4,
        104,
        24,
        leftCorner ? -0.45 : 0.45,
        style.washi
      );
      if (decorPack === 'handmade_full') {
        drawPlaidWashiTapeOnCanvas(
          ctx,
          leftCorner ? x + w - 30 : x + 30,
          topY + h - 4,
          72,
          17,
          leftCorner ? -0.48 : 0.48,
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
      drawScrapbookCardFrame(key, x, topY, w, h, style, angleRad, indexSeed);

      ctx.textAlign = 'left';
      const innerX = isMagazine ? x + 4 : isPolaroidCard(key) ? x + 26 : x + 24;
      const contentW = isMagazine ? w - 12 : w - 48;

      if (key === 'weather' && targetWeather) {
        ctx.fillStyle = style.titleColor;
        ctx.font = '700 20px "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(
          isTargetToday
            ? isEn
              ? '☁️ Weather Today'
              : '☁️ สภาพอากาศวันนี้'
            : isEn
            ? '☁️ Weather That Day'
            : '☁️ สภาพอากาศวันนั้น',
          innerX,
          topY + 42
        );
        ctx.fillStyle = '#1A2620';
        ctx.font = '700 24px "JetBrains Mono", "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(
          `${targetWeather.temperatureC}°C · ${formatWeatherConditionDisplay(targetWeather, isEn)}`,
          innerX,
          topY + 76
        );
        ctx.fillStyle = '#5E6B63';
        ctx.font = '400 18px "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(formatWeatherLocationDisplay(targetWeather, isEn), innerX, topY + 104);
      } else if (key === 'tarot' && targetTarotCard) {
        ctx.fillStyle = style.titleColor;
        ctx.font = '700 20px "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(
          isEn ? `✨ Tarot: ${targetTarotCard.n}` : `✨ ไพ่ประจำวัน: ${targetTarotCard.n}`,
          innerX,
          topY + 42
        );
        ctx.fillStyle = '#3B2D4B';
        ctx.font = '400 19px "IBM Plex Sans Thai", sans-serif';
        const lines = splitWrappedLines(
          ctx,
          isEn ? targetTarotCard.generalEn : targetTarotCard.generalTh,
          contentW,
          4
        );
        lines.forEach((ln, idx) => ctx.fillText(ln, innerX, topY + 74 + idx * 26));
      } else if (key === 'sleep') {
        ctx.fillStyle = style.titleColor;
        ctx.font = '700 20px "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(isEn ? '🌙 Sleep & Dream' : '🌙 การนอนหลับ & ความฝัน', innerX, topY + 42);
        let sy = topY + 74;
        const targetSleepMins = targetHealth.sleepMinutes;
        const targetSteps = targetHealth.stepsOrZero;
        if (
          targetSleepMins !== null ||
          targetDayLog.sleepQuality ||
          targetSteps > 0
        ) {
          ctx.fillStyle = '#252142';
          ctx.font = '600 20px "IBM Plex Sans Thai", sans-serif';
          const bits: string[] = [];
          if (targetSleepMins !== null) {
            bits.push(formatSleepDuration(targetSleepMins, isEn));
          }
          if (targetSteps > 0) {
            bits.push(
              isEn
                ? `${targetSteps.toLocaleString(numLocale)} steps`
                : `${targetSteps.toLocaleString(numLocale)} ก้าว`
            );
          }
          if (targetDayLog.sleepQuality) {
            bits.push(formatSleepQualityLabel(targetDayLog.sleepQuality, language));
          }
          const wake = getWakeFeelingLabel(targetDayLog.wakeFeeling, isEn);
          if (wake) bits.push(wake);
          ctx.fillText(bits.join(' · '), innerX, sy);
          sy += 30;
        }
        const dreamSummary = targetDreamEntries.map((d) => d.content).join(' · ');
        if (dreamSummary) {
          ctx.fillStyle = '#4B446A';
          ctx.font = '400 19px "IBM Plex Sans Thai", sans-serif';
          const lines = splitWrappedLines(ctx, dreamSummary, contentW, 3);
          lines.forEach((ln, idx) => ctx.fillText(ln, innerX, sy + idx * 26));
        }
      } else if (key === 'mood') {
        ctx.fillStyle = style.titleColor;
        ctx.font = '700 20px "IBM Plex Sans Thai", sans-serif';
        const moodHeading = targetMoodMeta
          ? `${targetMoodMeta.emoji} ${isEn ? targetMoodMeta.labelEn : targetMoodMeta.labelTh}`
          : isEn
          ? '💭 Mood & Feelings'
          : '💭 ความรู้สึกวันนี้';
        ctx.fillText(moodHeading, innerX, topY + 42);
        let my = topY + 74;
        if (targetDayLog.subEmotions && targetDayLog.subEmotions.length > 0) {
          ctx.fillStyle = style.titleColor;
          ctx.font = '600 17px "IBM Plex Sans Thai", sans-serif';
          const subLine = targetDayLog.subEmotions
            .map((id) => formatSubEmotionLabel(id, language))
            .join(' · ');
          ctx.fillText(`• ${subLine}`, innerX, my);
          my += 26;
        }
        const reflection = targetDayLog.moodReason || targetDayLog.bedtimeStory || '';
        if (reflection) {
          ctx.fillStyle = '#2B3630';
          ctx.font = '400 20px "IBM Plex Sans Thai", sans-serif';
          const lines = splitWrappedLines(ctx, `“${reflection}”`, contentW, 3);
          lines.forEach((ln) => {
            ctx.fillText(ln, innerX, my);
            my += 28;
          });
        }
        if (targetLoggedActivities.length > 0) {
          ctx.fillStyle = '#6A5660';
          ctx.font = '500 17px "IBM Plex Sans Thai", sans-serif';
          const actLine = targetLoggedActivities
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
        if (targetDayFinance.income > 0) {
          ctx.fillStyle = '#2F6B4F';
          ctx.fillText(
            `${isEn ? 'Income' : 'รายรับ'} +${fmtMoney(targetDayFinance.income)}`,
            innerX,
            fy
          );
          fy += 29;
        }
        if (targetDayFinance.expense > 0) {
          ctx.fillStyle = '#8B3A71';
          ctx.fillText(
            `${isEn ? 'Expense' : 'รายจ่าย'} -${fmtMoney(targetDayFinance.expense)}`,
            innerX,
            fy
          );
          fy += 29;
        }
        if (targetDayFinance.saving > 0) {
          ctx.fillStyle = '#8C5E0B';
          ctx.fillText(
            `${isEn ? 'Saved' : 'ออมเงิน'} ${fmtMoney(targetDayFinance.saving)}`,
            innerX,
            fy
          );
          fy += 29;
        }
        if (targetDayLog.noSpendingDay && targetDayFinance.expense === 0) {
          ctx.fillStyle = '#2F6B4F';
          ctx.fillText(isEn ? '✨ No-Spend Day!' : '✨ วันนี้ไม่ใช้จ่ายเลย!', innerX, fy);
        }
      } else if (key === 'goals') {
        ctx.fillStyle = style.titleColor;
        ctx.font = '700 20px "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(isEn ? '🎯 Goals Progressed' : '🎯 เป้าหมายที่เดินหน้า', innerX, topY + 42);
        ctx.fillStyle = '#2B3630';
        ctx.font = '400 19px "IBM Plex Sans Thai", sans-serif';
        targetDayGoalHighlights.slice(0, 4).forEach((item, idx) => {
          const line = `• ${item.goal.title} (+${item.logged.toLocaleString(numLocale)} ${item.goal.unit})`;
          const clipped = splitWrappedLines(ctx, line, contentW, 1)[0] || line;
          ctx.fillText(clipped, innerX, topY + 74 + idx * 30);
        });
      }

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

    let cardCounter = 0;
    const renderCompactRows = (rows: { items: CompactKey[]; cardW: number; rowH: number }[]) => {
      const rowStepGap = isLayeredSticky ? 20 : isBento ? 24 : 34;
      rows.forEach((row) => {
        if (row.items.length === 2) {
          const tiltA = isBento ? 0 : isLayeredSticky ? -0.028 : -0.015;
          const tiltB = isBento ? 0 : isLayeredSticky ? 0.028 : 0.015;
          drawCompactCardContent(row.items[0], padLeft, y, row.cardW, row.rowH, tiltA, cardCounter++);
          drawCompactCardContent(
            row.items[1],
            padLeft + row.cardW + colGap,
            isLayeredSticky ? y + 10 : y,
            row.cardW,
            row.rowH,
            tiltB,
            cardCounter++
          );
        } else {
          const isRightStag = isClassic && cardCounter % 2 === 1;
          const x = isClassic ? (isRightStag ? width - padRight - row.cardW : padLeft) : padLeft;
          const tilt = isClassic
            ? isRightStag
              ? 0.026
              : -0.026
            : isBento
            ? 0
            : cardCounter % 2 === 0
            ? -0.016
            : 0.016;
          drawCompactCardContent(row.items[0], x, y, row.cardW, row.rowH, tilt, cardCounter++);
        }
        y += row.rowH + rowStepGap;
      });
    };

    const drawNotesBlockOnCanvas = (cardX: number, cardTop: number, cardW: number, blockH: number) => {
      if (!isMagazine) {
        if (isPolaroidTorn) {
          drawCatPaperClipOnCanvas(ctx, cardX + cardW - 44, cardTop + 4, 0.12, '#8A6B3E');
        } else {
          drawPeekingCatOnCanvas(
            ctx,
            cardX + cardW - 96,
            cardTop - 10,
            1.05,
            isClassic ? 'calico' : 'ginger'
          );
        }

        ctx.save();
        ctx.shadowColor = 'rgba(42, 34, 24, 0.1)';
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 6;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = 'rgba(138, 121, 93, 0.28)';
        ctx.lineWidth = 2;
        if (isPolaroidTorn) {
          drawTornCardPathOnCanvas(ctx, cardX, cardTop, cardW, blockH, true, true);
        } else if (isLayeredSticky) {
          drawRoundedRect(ctx, cardX, cardTop, cardW, blockH, 8);
        } else {
          drawRoundedRect(ctx, cardX, cardTop, cardW, blockH, 22);
        }
        ctx.fill();
        ctx.shadowColor = 'transparent';
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = 'rgba(138, 121, 93, 0.11)';
        ctx.lineWidth = 1;
        for (let ly = cardTop + 68; ly < cardTop + blockH - 18; ly += 32) {
          ctx.beginPath();
          ctx.moveTo(cardX + 22, ly);
          ctx.lineTo(cardX + cardW - 22, ly);
          ctx.stroke();
        }
        ctx.restore();

        if (isPolaroidTorn) {
          drawPaperClipOnCanvas(ctx, cardX + 46, cardTop + 2, -0.14, '#7E7266');
        } else {
          drawPlaidWashiTapeOnCanvas(
            ctx,
            cardX + 96,
            cardTop - 2,
            134,
            28,
            -0.06,
            targetMoodMetaTheme.washiSecondary
          );
        }
        if (decorPack !== 'minimal_stationery') {
          drawCatPawPrintsOnCanvas(ctx, cardX + cardW - 62, cardTop + blockH - 22, '#B07B3C');
        }
      }

      let ny = cardTop + (isMagazine ? 28 : 46);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1A2620';
      ctx.font = isMagazine
        ? '700 24px "Fraunces", "IBM Plex Sans Thai", serif'
        : '700 22px "IBM Plex Sans Thai", sans-serif';
      ctx.fillText(
        sortMode === 'story'
          ? isEn
            ? '📖 Daily Stories & Completed Tasks'
            : '📖 บันทึกและเรื่องราววันนี้ (ตามเรื่องราว)'
          : isEn
          ? '📝 Daily Journal & Tasks'
          : '📝 บันทึกและงานที่ทำสำเร็จวันนี้',
        cardX + (isMagazine ? 8 : 26),
        ny
      );
      if (isMagazine) {
        ctx.save();
        ctx.strokeStyle = 'rgba(26, 38, 32, 0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cardX + 8, ny + 12);
        ctx.lineTo(cardX + cardW - 8, ny + 12);
        ctx.stroke();
        ctx.restore();
      }
      ny += 28;

      const drawCanvasEntry = (entry: BuJoEntry) => {
        const summary = getArticleDisplaySummary(entry);
        const icon =
          entry.status === 'done'
            ? '☑'
            : summary.isArticle
            ? '📖'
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
        const leftPad = isMagazine ? 8 : 26;
        const textStartX = cardX + (timeLabel ? leftPad + 112 : leftPad + 36);
        const textMaxW = cardW - (timeLabel ? leftPad + 136 : leftPad + 64);

        ctx.font = '400 21px "IBM Plex Sans Thai", sans-serif';
        const lines = splitWrappedLines(ctx, summary.plainFullText || entry.content, textMaxW, 4);
        const textBlockH = Math.max(44, lines.length * 30 + 18);

        if (timeLabel) {
          ctx.fillStyle = '#6D7A72';
          ctx.font = '600 16px "JetBrains Mono", monospace';
          ctx.fillText(timeLabel, cardX + leftPad, ny + 26);
        }

        ctx.fillStyle = entry.status === 'done' ? '#2F6B4F' : accentMeta.hex;
        ctx.font = '700 20px "IBM Plex Sans Thai", sans-serif';
        ctx.fillText(icon, cardX + (timeLabel ? leftPad + 76 : leftPad + 2), ny + 26);

        ctx.fillStyle = entry.status === 'done' ? '#6D7A72' : '#1A2620';
        ctx.font = '400 21px "IBM Plex Sans Thai", sans-serif';
        lines.forEach((ln, idx) => {
          ctx.fillText(ln, textStartX, ny + 26 + idx * 30);
        });

        ny += textBlockH;

        const canvasPreviewImgs = included.photos ? getEntryPreviewImages(entry) : [];
        if (canvasPreviewImgs.length > 0) {
          canvasPreviewImgs.forEach((_, imgIdx) => {
            const loaded = photoLookup.get(`${entry.id}::${imgIdx}`);
            if (!loaded) return;
            const rect = computePhotoDrawRect(loaded.img, loaded.size, cardW - 54);
            const drawX = cardX + Math.round((cardW - rect.drawW) / 2);
            const drawY = ny + 12;

            ctx.save();
            ctx.shadowColor = 'rgba(42, 34, 24, 0.14)';
            ctx.shadowBlur = 12;
            ctx.shadowOffsetY = 4;
            ctx.fillStyle = '#FFFFFF';
            ctx.strokeStyle = 'rgba(26, 38, 32, 0.12)';
            ctx.lineWidth = 1.5;
            const bottomChin = isPolaroidTorn ? 40 : 28;
            drawRoundedRect(ctx, drawX - 10, drawY - 10, rect.drawW + 20, rect.drawH + bottomChin, isPolaroidTorn ? 4 : 12);
            ctx.fill();
            ctx.shadowColor = 'transparent';
            ctx.stroke();

            ctx.save();
            drawRoundedRect(ctx, drawX, drawY, rect.drawW, rect.drawH, isPolaroidTorn ? 2 : 8);
            ctx.clip();
            ctx.drawImage(loaded.img, drawX, drawY, rect.drawW, rect.drawH);
            ctx.restore();

            if (isPolaroidTorn) {
              drawPushPinOnCanvas(ctx, drawX + rect.drawW / 2, drawY - 4, '#E98CA8', '#C45B7B');
            } else if (!isMagazine) {
              drawPlaidWashiTapeOnCanvas(ctx, drawX + rect.drawW / 2, drawY - 8, 86, 20, -0.04, 'pink');
            }
            ctx.restore();

            ny += rect.drawH + (isPolaroidTorn ? 52 : 40);
          });
        }
        ny += 12;
      };

      if (sortMode === 'story') {
        targetGroupedEntriesByStory.forEach((group) => {
          ctx.fillStyle = accentMeta.hex;
          ctx.font = '700 20px "IBM Plex Sans Thai", sans-serif';
          ctx.fillText(`${group.emoji} ${group.label}`, cardX + (isMagazine ? 8 : 26), ny + 22);
          ny += 36;
          group.items.slice(0, 12).forEach(drawCanvasEntry);
          ny += 8;
        });
      } else {
        targetVisibleNoteEntries.slice(0, 18).forEach(drawCanvasEntry);
      }
    };

    if (isDayEmptyOnCanvas) {
      // Gentle crafted placeholder card when user chooses to include empty days in PDF
      const emptyH = 210;
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.76)';
      ctx.strokeStyle = 'rgba(138, 121, 93, 0.28)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      drawRoundedRect(ctx, padLeft, y + 10, innerW, emptyH, 24);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#5E6B63';
      ctx.font = '600 24px "IBM Plex Sans Thai", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        isEn ? 'A quiet day with no journal entries recorded' : 'วันสบายๆ ที่ยังไม่มีบันทึกประจำวัน',
        width / 2,
        y + 105
      );
      ctx.font = '400 18px "IBM Plex Sans Thai", sans-serif';
      ctx.fillStyle = '#7D8B83';
      ctx.fillText(
        isEn ? 'Rest well and be gentle with yourself 🐾' : 'พักผ่อนให้เต็มที่และใจดีกับตัวเองนะ 🐾',
        width / 2,
        y + 148
      );
      ctx.restore();
      y += emptyH + 40;
    } else if (isMagazine) {
      const splitStartY = y;
      let leftY = splitStartY;
      allCompactsForMag.forEach((key) => {
        const ch = measureCompactCardHeight(key, magLeftW);
        drawCompactCardContent(key, padLeft, leftY, magLeftW, ch, 0, cardCounter++);
        leftY += ch + 22;
      });

      const rightX = padLeft + magLeftW + magGap;
      let rightEndY = splitStartY;
      if (targetShowNotes) {
        drawNotesBlockOnCanvas(rightX, splitStartY, magRightW, notesCardH);
        rightEndY = splitStartY + notesCardH;
      } else if (targetShowFallbackPhotos) {
        let py = splitStartY + 34;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#1A2620';
        ctx.font = '700 22px "Fraunces", "IBM Plex Sans Thai", serif';
        ctx.fillText(isEn ? '📸 Photo Memories' : '📸 ภาพความทรงจำวันนี้', rightX + 8, py);
        py += 26;
        for (const p of validPhotos) {
          if (!p.img) continue;
          const rect = computePhotoDrawRect(p.img, p.size, magRightW - 24);
          const drawX = rightX + Math.round((magRightW - rect.drawW) / 2);
          ctx.drawImage(p.img, drawX, py, rect.drawW, rect.drawH);
          py += rect.drawH + 34;
        }
        rightEndY = py;
      }

      const splitEndY = Math.max(leftY, rightEndY);
      ctx.save();
      ctx.strokeStyle = 'rgba(26, 38, 32, 0.2)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(padLeft + magLeftW + magGap / 2, splitStartY);
      ctx.lineTo(padLeft + magLeftW + magGap / 2, splitEndY - 8);
      ctx.stroke();
      ctx.restore();
      y = splitEndY + 24;
    } else {
      renderCompactRows(topRows);

      if (targetShowNotes) {
        drawNotesBlockOnCanvas(padLeft, y, innerW, notesCardH);
        y += notesCardH + (isLayeredSticky ? 26 : 38);
      } else if (targetShowFallbackPhotos) {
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
          drawRoundedRect(ctx, drawX - 12, py - 10, rect.drawW + 24, rect.drawH + (isPolaroidTorn ? 48 : 32), isPolaroidTorn ? 4 : 14);
          ctx.fill();
          ctx.shadowColor = 'transparent';
          ctx.stroke();

          ctx.save();
          drawRoundedRect(ctx, drawX, py, rect.drawW, rect.drawH, isPolaroidTorn ? 2 : 10);
          ctx.clip();
          ctx.drawImage(p.img, drawX, py, rect.drawW, rect.drawH);
          ctx.restore();
          if (isPolaroidTorn) {
            drawPushPinOnCanvas(ctx, drawX + rect.drawW / 2, py - 6, '#E98CA8', '#C45B7B');
          } else {
            drawPlaidWashiTapeOnCanvas(ctx, drawX + rect.drawW / 2, py - 8, 92, 22, 0.04, 'honey');
          }
          ctx.restore();

          py += rect.drawH + (isPolaroidTorn ? 60 : 46);
        }
        y = py + 12;
      }

      renderCompactRows(bottomRows);
    }

    // Draw Mood-Synced Corner Healing Note Strip (Double-Line Frame for Japanese Magazine!)
    const healH = 122;
    const healY = Math.min(y + 6, totalHeight - 104 - healH);
    const healX = padLeft;
    const healW = innerW;
    ctx.save();
    if (isMagazine) {
      ctx.fillStyle = targetMoodMetaTheme.healingCardBg;
      ctx.strokeStyle = targetMoodMetaTheme.healingTextColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(healX, healY, healW, healH);
      ctx.lineWidth = 1;
      ctx.strokeRect(healX + 7, healY + 7, healW - 14, healH - 14);
    } else {
      ctx.shadowColor = 'rgba(42, 34, 24, 0.08)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = targetMoodMetaTheme.healingCardBg;
      ctx.strokeStyle = targetMoodMetaTheme.healingCardBorder;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      drawRoundedRect(ctx, healX, healY, healW, healH, 24);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    if (isPolaroidTorn) {
      drawPushPinOnCanvas(ctx, healX + healW / 2, healY + 4, '#79B6E8', '#4E82B5');
    } else if (!isMagazine) {
      drawPlaidWashiTapeOnCanvas(
        ctx,
        healX + 46,
        healY + 2,
        86,
        20,
        -0.36,
        targetMoodMetaTheme.washiSecondary
      );
    }

    if (targetResolvedMoodThemeId === 'mood_sunny') {
      drawDoodleFlowerOnCanvas(ctx, healX + 48, healY + healH / 2 + 6, 0.95, '#EE9B7A');
      drawCheerfulCatDoodleOnCanvas(ctx, healX + healW - 56, healY + healH / 2 + 4, 1.15, '#B56B2A');
    } else if (targetResolvedMoodThemeId === 'mood_calm') {
      drawDoodleCloudOnCanvas(ctx, healX + 50, healY + healH / 2 + 6, 0.95, '#8CA894');
      drawSleepingCatDoodleOnCanvas(ctx, healX + healW - 60, healY + healH / 2 + 8, 1.05, '#8C6239');
    } else if (targetResolvedMoodThemeId === 'mood_night_rest') {
      drawDoodleBlanketOnCanvas(ctx, healX + 50, healY + healH / 2 + 6, 1, '#8C74BC');
      drawSleepingCatDoodleOnCanvas(ctx, healX + healW - 60, healY + healH / 2 + 8, 1.05, '#6E53A3');
    } else {
      drawDoodleSproutOnCanvas(ctx, healX + 48, healY + healH / 2 + 6, 1.05, '#4F8F6B');
      drawComfortCatDoodleOnCanvas(ctx, healX + healW - 56, healY + healH / 2 + 6, 1.15, '#567899', '#D985A2');
    }

    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = targetMoodMetaTheme.healingTextColor;
    ctx.font = isMagazine
      ? '600 22px "Fraunces", "IBM Plex Sans Thai", serif'
      : '600 22px "IBM Plex Sans Thai", sans-serif';
    const quoteText = getDiaryHealingQuote(targetResolvedMoodThemeId, targetDate, language);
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
      `🐾 Cattery Journal - Daily Trackers · ${targetDate}`,
      width / 2,
      totalHeight - 66
    );

    return { canvas, outerBg: targetPaperTheme.outerCanvasBg };
  };

  const renderDiaryPngBlob = async (): Promise<Blob | null> => {
    const rendered = await renderDiaryCanvasForDate(selectedDate);
    if (!rendered) return null;
    const { canvas } = rendered;
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    canvas.width = 0;
    canvas.height = 0;
    return blob;
  };

  const blobToBase64Data = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const commaIdx = result.indexOf(',');
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = () => reject(reader.error || new Error('Failed to read file blob'));
      reader.readAsDataURL(blob);
    });

  // Precompute weekly & monthly ranges & non-empty counts for the Save/Export modal
  const weeklyDateKeys = useMemo(() => getWeekDateKeys(selectedDate), [selectedDate]);
  const monthlyDateKeys = useMemo(() => getMonthDateKeys(selectedDate), [selectedDate]);

  const weeklyNonEmptyKeys = useMemo(
    () => weeklyDateKeys.filter((dk) => buildDiaryDaySnapshot(dk).hasMeaningfulContent),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [weeklyDateKeys, selectedDate, entries, dayLog, allEntries, allDailyLogs, transactions, goals, included, language]
  );

  const monthlyNonEmptyKeys = useMemo(
    () => monthlyDateKeys.filter((dk) => buildDiaryDaySnapshot(dk).hasMeaningfulContent),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [monthlyDateKeys, selectedDate, entries, dayLog, allEntries, allDailyLogs, transactions, goals, included, language]
  );

  const weeklyRangeLabel = useMemo(
    () => formatShortRangeLabel(weeklyDateKeys[0], weeklyDateKeys[weeklyDateKeys.length - 1], language),
    [weeklyDateKeys, language]
  );
  const monthlyRangeLabel = useMemo(
    () => formatMonthYearLabel(selectedDate, language),
    [selectedDate, language]
  );

  const activePdfTargetDates = useMemo(() => {
    if (exportMode === 'weekly_pdf') {
      return skipEmptyDays ? weeklyNonEmptyKeys : weeklyDateKeys;
    }
    if (exportMode === 'monthly_pdf') {
      return skipEmptyDays ? monthlyNonEmptyKeys : monthlyDateKeys;
    }
    return [selectedDate];
  }, [
    exportMode,
    skipEmptyDays,
    weeklyNonEmptyKeys,
    weeklyDateKeys,
    monthlyNonEmptyKeys,
    monthlyDateKeys,
    selectedDate,
  ]);

  const handleDownloadDiaryImage = async (): Promise<boolean> => {
    setExportBusy(true);
    try {
      const blob = await renderDiaryPngBlob();
      if (!blob) {
        onActionToast?.(
          isEn ? 'Could not generate journal image' : 'ไม่สามารถสร้างภาพไดอารี่ได้ในขณะนี้'
        );
        return false;
      }

      const fileName = `cattery-scrapbook-${selectedDate}.png`;

      if (Capacitor.isNativePlatform()) {
        const base64Data = await blobToBase64Data(blob);
        let savedPath = '';

        try {
          try {
            await Filesystem.requestPermissions();
          } catch {
            // Android 13+ scoped storage may not require legacy storage permission
          }
          await Filesystem.writeFile({
            path: `Pictures/CatteryJournal/${fileName}`,
            data: base64Data,
            directory: Directory.ExternalStorage,
            recursive: true,
          });
          savedPath = `Pictures/CatteryJournal/${fileName}`;
        } catch {
          await Filesystem.writeFile({
            path: `CatteryJournal/${fileName}`,
            data: base64Data,
            directory: Directory.Documents,
            recursive: true,
          });
          savedPath = `Documents/CatteryJournal/${fileName}`;
        }

        onActionToast?.(
          isEn ? 'Journal image saved!' : 'บันทึกรูปภาพไดอารี่เรียบร้อยแล้ว!',
          isEn
            ? `Saved to Pictures / Downloads (${savedPath})`
            : 'บันทึกรูปภาพไว้ที่โฟลเดอร์ Pictures / Downloads ของเครื่องแล้ว'
        );
        return true;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
      onActionToast?.(
        isEn ? 'Journal image saved!' : 'บันทึกรูปภาพไดอารี่เรียบร้อยแล้ว!',
        isEn
          ? 'Saved to your device Pictures / Downloads folder'
          : 'บันทึกรูปภาพไว้ที่โฟลเดอร์ Pictures / Downloads ของเครื่องแล้ว'
      );
      return true;
    } catch {
      onActionToast?.(
        isEn ? 'Could not save image' : 'ไม่สามารถบันทึกรูปภาพได้ในขณะนี้',
        isEn
          ? 'Please check storage permission and try again.'
          : 'กรุณาตรวจสอบสิทธิ์การจัดเก็บข้อมูลแล้วลองใหม่อีกครั้ง'
      );
      return false;
    } finally {
      setExportBusy(false);
    }
  };

  const handleExportDiaryPdf = async (): Promise<boolean> => {
    const datesToExport = activePdfTargetDates;
    if (datesToExport.length === 0) {
      onActionToast?.(
        isEn ? 'No journal pages to export' : 'ไม่มีหน้าไดอารี่สำหรับส่งออก',
        isEn
          ? 'Turn off "Skip days without entries" to include blank days.'
          : 'ลองปิดสวิตช์ "ข้ามวันที่ไม่มีบันทึก" หากต้องการรวมวันที่ไม่มีบันทึกด้วย'
      );
      return false;
    }

    const normalizedPdfPassword = pdfPassword.trim();
    const normalizedPdfPasswordConfirm = pdfPasswordConfirm.trim();
    if (pdfPasswordEnabled) {
      if (
        !normalizedPdfPassword ||
        normalizedPdfPassword !== normalizedPdfPasswordConfirm ||
        /[^\x20-\x7E]/.test(normalizedPdfPassword) ||
        normalizedPdfPassword.length > 32
      ) {
        return false;
      }
    }

    setExportBusy(true);
    setPdfProgress({ current: 1, total: datesToExport.length, phase: 'rendering' });

    try {
      if (typeof document !== 'undefined' && document.fonts?.ready) {
        try {
          await document.fonts.ready;
        } catch {
          // Ignore font ready rejection
        }
      }

      const { jsPDF } = await import('jspdf');
      type JsPdfInstance = InstanceType<typeof jsPDF>;

      const pageW = 210; // A4 width in mm
      const margin = 6;
      const contentW = pageW - margin * 2;

      const encryptionConfig =
        pdfPasswordEnabled && normalizedPdfPassword
          ? {
              userPassword: normalizedPdfPassword,
              ownerPassword: normalizedPdfPassword,
              userPermissions: ['print' as const],
            }
          : undefined;

      let doc: JsPdfInstance | null = null;
      let renderedCount = 0;
      const isLargeMonthlyExport = exportMode === 'monthly_pdf' && datesToExport.length > 10;
      const jpegQuality = isLargeMonthlyExport ? 0.8 : 0.92;
      const maxPdfCanvasWidth = isLargeMonthlyExport ? 860 : 1080;

      for (let i = 0; i < datesToExport.length; i++) {
        const dk = datesToExport[i];
        setPdfProgress({ current: i + 1, total: datesToExport.length, phase: 'rendering' });
        // Yield a frame so the progress indicator updates smoothly
        await new Promise((r) => window.setTimeout(r, 16));

        const rendered = await renderDiaryCanvasForDate(dk);
        if (!rendered) continue;

        const { canvas, outerBg } = rendered;
        const imgH = (canvas.height / canvas.width) * contentW;
        const pageH = Math.max(297, Math.ceil(imgH + margin * 2));
        const offsetY = imgH + margin * 2 < pageH ? (pageH - imgH) / 2 : margin;

        if (!doc) {
          doc = new jsPDF({
            orientation: 'p',
            unit: 'mm',
            format: [pageW, pageH],
            compress: true,
            ...(encryptionConfig ? { encryption: encryptionConfig } : {}),
          });
        } else {
          doc.addPage([pageW, pageH], 'p');
        }

        const [bgR, bgG, bgB] = hexToRgbTuple(outerBg);
        doc.setFillColor(bgR, bgG, bgB);
        doc.rect(0, 0, pageW, pageH, 'F');

        let exportCanvas = canvas;
        let scaledCanvas: HTMLCanvasElement | null = null;
        if (canvas.width > maxPdfCanvasWidth) {
          const ratio = maxPdfCanvasWidth / canvas.width;
          scaledCanvas = document.createElement('canvas');
          scaledCanvas.width = maxPdfCanvasWidth;
          scaledCanvas.height = Math.max(1, Math.round(canvas.height * ratio));
          const sctx = scaledCanvas.getContext('2d');
          if (sctx) {
            sctx.imageSmoothingEnabled = true;
            sctx.imageSmoothingQuality = 'high';
            sctx.drawImage(canvas, 0, 0, scaledCanvas.width, scaledCanvas.height);
            exportCanvas = scaledCanvas;
          }
        }

        const imgData = exportCanvas.toDataURL('image/jpeg', jpegQuality);
        doc.addImage(imgData, 'JPEG', margin, offsetY, contentW, imgH, undefined, 'FAST');

        // Free canvas backing buffers immediately for low-RAM mobile devices
        canvas.width = 0;
        canvas.height = 0;
        if (scaledCanvas) {
          scaledCanvas.width = 0;
          scaledCanvas.height = 0;
        }
        renderedCount++;
      }

      if (!doc || renderedCount === 0) {
        onActionToast?.(
          isEn ? 'Could not generate PDF' : 'ไม่สามารถสร้างไฟล์ PDF ได้ในขณะนี้'
        );
        return false;
      }

      setPdfProgress({ current: datesToExport.length, total: datesToExport.length, phase: 'saving' });
      await new Promise((r) => window.setTimeout(r, 16));

      const pdfBlob = doc.output('blob');
      const fileName =
        exportMode === 'weekly_pdf'
          ? `cattery-diary-week-${weeklyDateKeys[0]}_to_${weeklyDateKeys[weeklyDateKeys.length - 1]}.pdf`
          : `cattery-diary-${selectedDate.slice(0, 7)}.pdf`;

      const lockedSuffixTh = pdfPasswordEnabled ? ' (ตั้งรหัสผ่านป้องกันแล้ว)' : '';
      const lockedSuffixEn = pdfPasswordEnabled ? ' (Password-protected)' : '';

      if (Capacitor.isNativePlatform()) {
        const base64Data = await blobToBase64Data(pdfBlob);

        // 1. Try saving persistently to Documents/CatteryJournal
        const documentsPath = `Documents/CatteryJournal/${fileName}`;
        let savedToDocuments = false;
        try {
          try {
            await Filesystem.requestPermissions();
          } catch {
            // Android 13+ scoped storage
          }
          await Filesystem.writeFile({
            path: `CatteryJournal/${fileName}`,
            data: base64Data,
            directory: Directory.Documents,
            recursive: true,
          });
          savedToDocuments = true;
        } catch {
          savedToDocuments = false;
        }

        // 2. Write to Cache and invoke native Android Share sheet so user can open/save/share immediately
        let sharedViaSheet = false;
        let shareCancelled = false;
        try {
          const cachePath = `share/${fileName}`;
          const writeRes = await Filesystem.writeFile({
            path: cachePath,
            data: base64Data,
            directory: Directory.Cache,
            recursive: true,
          });
          let fileUri = writeRes.uri;
          try {
            const uriRes = await Filesystem.getUri({
              path: cachePath,
              directory: Directory.Cache,
            });
            if (uriRes?.uri) fileUri = uriRes.uri;
          } catch {
            // fall back to writeRes.uri
          }
          await Share.share({
            title:
              exportMode === 'weekly_pdf'
                ? isEn
                  ? `Weekly Journal PDF (${weeklyRangeLabel})`
                  : `สมุดไดอารี่รายสัปดาห์ (${weeklyRangeLabel})`
                : isEn
                ? `Monthly Journal PDF (${monthlyRangeLabel})`
                : `สมุดไดอารี่รายเดือน (${monthlyRangeLabel})`,
            text: isEn
              ? `Cattery Journal PDF · ${renderedCount} pages${lockedSuffixEn}`
              : `สมุดไดอารี่ Cattery Journal · ${renderedCount} หน้า${lockedSuffixTh}`,
            files: [fileUri],
            dialogTitle: isEn ? 'Save or Share Journal PDF' : 'บันทึกหรือแชร์ไฟล์ PDF ไดอารี่',
          });
          sharedViaSheet = true;
        } catch (shareErr) {
          const msg = shareErr instanceof Error ? shareErr.message.toLowerCase() : '';
          if (msg.includes('cancel') || msg.includes('dismiss') || msg.includes('abort')) {
            shareCancelled = true;
          }
        }

        if (!savedToDocuments && !sharedViaSheet) {
          if (shareCancelled) {
            onActionToast?.(
              isEn ? 'PDF export cancelled' : 'ยกเลิกการแชร์ไฟล์ PDF แล้ว',
              isEn
                ? 'Choose an app from the share sheet to save your PDF.'
                : 'หากต้องการเก็บไฟล์ กรุณาเลือกแอปบันทึกไฟล์หรือแชร์จากหน้าต่างแชร์ครับ'
            );
            return false;
          }
          throw new Error('Could not save or share PDF file on device');
        }

        onActionToast?.(
          isEn
            ? `Exported ${renderedCount}-page PDF!`
            : `ส่งออกไฟล์ PDF (${renderedCount} หน้า) เรียบร้อยแล้ว!`,
          savedToDocuments
            ? isEn
              ? `Saved to ${documentsPath}${lockedSuffixEn}`
              : `บันทึกไว้ที่ ${documentsPath}${lockedSuffixTh}`
            : isEn
            ? `Shared ${fileName}${lockedSuffixEn}`
            : `ส่งออกและแชร์ ${fileName} เรียบร้อยแล้ว${lockedSuffixTh}`
        );
        return true;
      }

      // Web download
      const url = URL.createObjectURL(pdfBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);

      onActionToast?.(
        isEn
          ? `Exported ${renderedCount}-page PDF!`
          : `ส่งออกไฟล์ PDF (${renderedCount} หน้า) เรียบร้อยแล้ว!`,
        isEn
          ? `${fileName}${lockedSuffixEn}`
          : `ดาวน์โหลด ${fileName} เรียบร้อยแล้ว${lockedSuffixTh}`
      );
      return true;
    } catch {
      onActionToast?.(
        isEn ? 'Could not export PDF' : 'ไม่สามารถสร้างไฟล์ PDF ได้ในขณะนี้',
        isEn
          ? 'Please try again in a moment.'
          : 'กรุณาลองใหม่อีกครั้งในอีกสักครู่'
      );
      return false;
    } finally {
      setPdfProgress(null);
      setExportBusy(false);
    }
  };

  const handleConfirmSaveModal = async () => {
    if (exportMode === 'png') {
      const ok = await handleDownloadDiaryImage();
      if (ok) setShowSaveModal(false);
      return;
    }
    if (!isPro) {
      onRequestPro?.('export');
      return;
    }
    const ok = await handleExportDiaryPdf();
    if (ok) {
      setShowSaveModal(false);
      setPdfPassword('');
      setPdfPasswordConfirm('');
      setShowPdfPassword(false);
      setShowPdfPasswordConfirm(false);
    }
  };

  const handleShareDiaryImage = async () => {
    setExportBusy(true);
    try {
      const blob = await renderDiaryPngBlob();
      if (!blob) {
        onActionToast?.(
          isEn ? 'Could not generate journal image' : 'ไม่สามารถสร้างภาพไดอารี่ได้ในขณะนี้'
        );
        return;
      }

      const fileName = `cattery-scrapbook-${selectedDate}.png`;
      const shareTitle = isEn
        ? `Scrapbook Journal · ${selectedDate}`
        : `ไดอารี่ประจำวัน · ${selectedDate}`;
      const shareText = isEn
        ? `My daily scrapbook from Cattery Journal (${selectedDate})`
        : `หน้าไดอารี่ประจำวันจาก Cattery Journal (${selectedDate})`;

      if (Capacitor.isNativePlatform()) {
        const base64Data = await blobToBase64Data(blob);
        const cachePath = `share/${fileName}`;
        const writeRes = await Filesystem.writeFile({
          path: cachePath,
          data: base64Data,
          directory: Directory.Cache,
          recursive: true,
        });
        let fileUri = writeRes.uri;
        try {
          const uriRes = await Filesystem.getUri({
            path: cachePath,
            directory: Directory.Cache,
          });
          if (uriRes?.uri) fileUri = uriRes.uri;
        } catch {
          // fall back to writeRes.uri
        }

        await Share.share({
          title: shareTitle,
          text: shareText,
          files: [fileUri],
          dialogTitle: isEn ? 'Share Journal Image' : 'แชร์ภาพไดอารี่',
        });
        onActionToast?.(isEn ? 'Scrapbook shared!' : 'แชร์ภาพไดอารี่เรียบร้อยแล้ว');
        return;
      }

      const file = new File([blob], fileName, {
        type: 'image/png',
      });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          files: [file],
        });
        onActionToast?.(isEn ? 'Scrapbook shared!' : 'แชร์ภาพไดอารี่เรียบร้อยแล้ว');
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
      onActionToast?.(
        isEn ? 'Saved PNG (ready to share!)' : 'บันทึกเป็นไฟล์ PNG แล้ว (พร้อมส่งแชร์ต่อได้ทันที)',
        isEn
          ? 'Saved to your device Pictures / Downloads folder'
          : 'บันทึกรูปภาพไว้ที่โฟลเดอร์ Pictures / Downloads ของเครื่องแล้ว'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (!msg.includes('cancel') && !msg.includes('dismiss') && !msg.includes('abort')) {
        onActionToast?.(
          isEn ? 'Could not open share menu' : 'ไม่สามารถเปิดหน้าต่างแชร์ภาพได้ในขณะนี้'
        );
      }
    } finally {
      setExportBusy(false);
    }
  };

  /* ==========================================================================
   * Scrapbook Card Wrapper Helpers (adapts dynamically to the 5 distinct layouts!)
   * ======================================================================== */
  const isClassic = layoutId === 'classic_collage';
  const isBento = layoutId === 'bento_grid';
  const isPolaroidTorn = layoutId === 'polaroid_torn';
  const isMagazine = layoutId === 'japanese_magazine';
  const isLayeredSticky = layoutId === 'layered_sticky';

  interface ScrapbookPieceConfig {
    bgClass: string;
    borderClass: string;
    bentoAccentBar: string;
    tornFillClass: string;
    tornStrokeClass: string;
    washiColor: WashiColor;
    washiVariant: WashiVariant;
    clipColor: string;
    pinColor: string;
    pinRim: string;
    polaroidTagEn: string;
    polaroidTagTh: string;
  }

  const PIECE_STYLES: Record<
    'weather' | 'tarot' | 'sleep' | 'mood' | 'finance' | 'goals',
    ScrapbookPieceConfig
  > = {
    weather: {
      bgClass: 'bg-[#EEF7FE] dark:bg-[#15222E]',
      borderClass: 'border-[#B9D9F4] dark:border-sky-400/25',
      bentoAccentBar: 'bg-sky-300/75 dark:bg-sky-400/40',
      tornFillClass: 'fill-[#EEF7FE] dark:fill-[#15222E]',
      tornStrokeClass: 'stroke-[#B9D9F4] dark:stroke-sky-400/25',
      washiColor: 'sky',
      washiVariant: 'checkered',
      clipColor: '#4E82B5',
      pinColor: '#82BBE8',
      pinRim: '#4E82B5',
      polaroidTagEn: 'WEATHER',
      polaroidTagTh: 'สภาพอากาศ',
    },
    tarot: {
      bgClass: 'bg-[#F8F2FE] dark:bg-[#21182C]',
      borderClass: 'border-[#D7C0F0] dark:border-purple-400/25',
      bentoAccentBar: 'bg-purple-300/75 dark:bg-purple-400/40',
      tornFillClass: 'fill-[#F8F2FE] dark:fill-[#21182C]',
      tornStrokeClass: 'stroke-[#D7C0F0] dark:stroke-purple-400/25',
      washiColor: 'lavender',
      washiVariant: 'dots',
      clipColor: '#7C5BA6',
      pinColor: '#C2A3EB',
      pinRim: '#8462B5',
      polaroidTagEn: 'DAILY CARD',
      polaroidTagTh: 'ไพ่ประจำวัน',
    },
    sleep: {
      bgClass: 'bg-[#F3F1FE] dark:bg-[#1A182D]',
      borderClass: 'border-[#C9C0F0] dark:border-indigo-400/25',
      bentoAccentBar: 'bg-indigo-300/75 dark:bg-indigo-400/40',
      tornFillClass: 'fill-[#F3F1FE] dark:fill-[#1A182D]',
      tornStrokeClass: 'stroke-[#C9C0F0] dark:stroke-indigo-400/25',
      washiColor: 'lavender',
      washiVariant: 'pawprint',
      clipColor: '#695CA8',
      pinColor: '#A89EE8',
      pinRim: '#6A5EA8',
      polaroidTagEn: 'SLEEP & STEPS',
      polaroidTagTh: 'การนอน & ก้าวเดิน',
    },
    mood: {
      bgClass: 'bg-[#FFF4F7] dark:bg-[#271820]',
      borderClass: 'border-[#F0C4D4] dark:border-pink-400/25',
      bentoAccentBar: 'bg-pink-300/75 dark:bg-pink-400/40',
      tornFillClass: 'fill-[#FFF4F7] dark:fill-[#271820]',
      tornStrokeClass: 'stroke-[#F0C4D4] dark:stroke-pink-400/25',
      washiColor: 'pink',
      washiVariant: 'hearts',
      clipColor: '#C26183',
      pinColor: '#F09BB7',
      pinRim: '#C45B7B',
      polaroidTagEn: 'MOOD CHECK',
      polaroidTagTh: 'บันทึกความรู้สึก',
    },
    finance: {
      bgClass: 'bg-[#EFFAF3] dark:bg-[#13231B]',
      borderClass: 'border-[#B4DFC5] dark:border-emerald-400/25',
      bentoAccentBar: 'bg-emerald-300/75 dark:bg-emerald-400/40',
      tornFillClass: 'fill-[#EFFAF3] dark:fill-[#13231B]',
      tornStrokeClass: 'stroke-[#B4DFC5] dark:stroke-emerald-400/25',
      washiColor: 'mint',
      washiVariant: 'stripes',
      clipColor: '#3E7A58',
      pinColor: '#86CCA2',
      pinRim: '#448A62',
      polaroidTagEn: 'FINANCE',
      polaroidTagTh: 'การเงินวันนี้',
    },
    goals: {
      bgClass: 'bg-[#FFFBE8] dark:bg-[#241E12]',
      borderClass: 'border-[#EBDA9A] dark:border-amber-400/25',
      bentoAccentBar: 'bg-amber-300/80 dark:bg-amber-400/40',
      tornFillClass: 'fill-[#FFFBE8] dark:fill-[#241E12]',
      tornStrokeClass: 'stroke-[#EBDA9A] dark:stroke-amber-400/25',
      washiColor: 'honey',
      washiVariant: 'pawprint',
      clipColor: '#C48B3B',
      pinColor: '#F2CB74',
      pinRim: '#C48B3B',
      polaroidTagEn: 'GOALS',
      polaroidTagTh: 'เป้าหมายวันนี้',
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

    // 4. Japanese Editorial Magazine: Clean open blocks separated by thin hairline dividers (zero heavy boxes/shadows/tilt)
    if (isMagazine) {
      return (
        <div
          key={key}
          className="relative pb-4 border-b border-black/15 dark:border-white/15 last:border-b-0 last:pb-0"
        >
          {children}
        </div>
      );
    }

    // 2. Cozy 2-Column Bento Grid: Crisp aligned zero-tilt cards, clean subtle pastel top strip, zero tape clutter
    if (isBento) {
      return (
        <div
          key={key}
          className={`relative h-full ${spanFull ? 'col-span-2' : ''}`}
        >
          <div
            className={`relative h-full overflow-hidden rounded-2xl border p-3.5 sm:p-4 shadow-xs ${cfg.bgClass} ${cfg.borderClass}`}
          >
            <div
              aria-hidden="true"
              className={`absolute top-0 inset-x-0 h-1 ${cfg.bentoAccentBar}`}
            />
            {children}
          </div>
        </div>
      );
    }

    // 3. Polaroid & Torn Note: Zero adhesive tape! Polaroid photo frames (weather/mood/finance) + Jagged torn paper notes (tarot/sleep/goals) with Paperclips & Pushpins
    if (isPolaroidTorn) {
      const isPolaroidCard = key === 'weather' || key === 'mood' || key === 'finance';
      const polaroidTilt = isEven ? '-rotate-[1.2deg]' : 'rotate-[1.3deg]';

      if (isPolaroidCard) {
        return (
          <div
            key={key}
            className={`relative pt-3 transition-transform duration-200 hover:rotate-0 ${
              spanFull ? 'sm:col-span-2' : ''
            } ${polaroidTilt}`}
          >
            <ScrapbookPinSvg
              color={cfg.pinColor}
              rimColor={cfg.pinRim}
              size={25}
              className="absolute top-0 left-1/2 -translate-x-1/2 z-20"
            />
            <div className="bg-white dark:bg-[#1D2621] p-2.5 pb-7 rounded-[4px] border border-black/10 dark:border-white/12 scrapbook-polaroid-frame">
              <div className={`relative rounded-[3px] p-3.5 border ${cfg.bgClass} ${cfg.borderClass}`}>
                {children}
              </div>
              <div className="pt-2.5 px-1 flex items-center justify-between text-[10px] font-mono-num tracking-wider text-[#6D7A72] dark:text-[#98A69D]">
                <span>#{isEn ? cfg.polaroidTagEn : cfg.polaroidTagTh}</span>
                <span>{selectedDate}</span>
              </div>
            </div>
          </div>
        );
      }

      // Torn-Edge Paper Note fastened purely with Paperclip (Cat Paperclip or Classic Paperclip)
      return (
        <div
          key={key}
          className={`relative pt-3 transition-transform duration-200 hover:rotate-0 ${
            spanFull ? 'sm:col-span-2' : ''
          } ${isEven ? 'rotate-[1.1deg]' : '-rotate-[1.1deg]'}`}
        >
          {showCatDoodles ? (
            <CatPaperClipSvg
              color={cfg.clipColor}
              size={34}
              className={`absolute -top-0.5 z-20 ${
                isEven ? 'right-4 rotate-12' : 'left-4 -rotate-12'
              }`}
            />
          ) : (
            <PaperClipSvg
              color={cfg.clipColor}
              size={30}
              className={`absolute top-0 z-20 ${
                isEven ? 'right-5 rotate-12' : 'left-5 -rotate-12'
              }`}
            />
          )}
          <TornEdgeSvg
            position="top"
            fillClassName={cfg.tornFillClass}
            strokeClassName={cfg.tornStrokeClass}
          />
          <div className={`relative p-4 border-x shadow-sm ${cfg.bgClass} ${cfg.borderClass}`}>
            {children}
          </div>
          <TornEdgeSvg
            position="bottom"
            fillClassName={cfg.tornFillClass}
            strokeClassName={cfg.tornStrokeClass}
          />
        </div>
      );
    }

    // 5. Layered Sticky Notes: Cycles 3 tactile stationery paper types (Post-It, Lined Paper, Graph/Grid Paper) with playful tilts & staggered overlap
    if (isLayeredSticky) {
      const paperKind = index % 3; // 0 = Post-It, 1 = Lined Note, 2 = Graph/Grid Note
      const stickyTilt =
        paperKind === 0
          ? '-rotate-[1.9deg]'
          : paperKind === 1
          ? 'rotate-[1.8deg]'
          : '-rotate-[1.2deg]';
      const staggerOffset = !spanFull && !isEven ? 'sm:mt-4' : index >= 2 ? 'sm:-mt-2' : '';

      const paperClass =
        paperKind === 0
          ? 'rounded-none rounded-br-[22px] border scrapbook-postit-shadow'
          : paperKind === 1
          ? 'rounded-sm border scrapbook-ruled-card scrapbook-postit-shadow'
          : 'rounded-md border scrapbook-grid-card scrapbook-postit-shadow';

      return (
        <div
          key={key}
          className={`relative pt-2.5 transition-transform duration-200 hover:rotate-0 hover:z-20 ${
            spanFull ? 'sm:col-span-2' : ''
          } ${stickyTilt} ${staggerOffset}`}
        >
          {paperKind === 0 ? (
            <ScrapbookPinSvg
              color={cfg.pinColor}
              rimColor={cfg.pinRim}
              size={24}
              className="absolute -top-0.5 left-1/2 -translate-x-1/2 z-20"
            />
          ) : paperKind === 1 ? (
            <WashiTape
              color={cfg.washiColor}
              variant={cfg.washiVariant}
              width={86}
              height={20}
              className="absolute -top-0.5 left-1/2 -translate-x-1/2 z-20 -rotate-2"
            />
          ) : showCatDoodles ? (
            <CatPaperClipSvg
              color={cfg.clipColor}
              size={34}
              className="absolute -top-2 right-4 z-20 rotate-12"
            />
          ) : (
            <PaperClipSvg
              color={cfg.clipColor}
              size={30}
              className="absolute -top-1.5 right-4 z-20 rotate-12"
            />
          )}

          <div className={`relative p-4 ${cfg.bgClass} ${cfg.borderClass} ${paperClass}`}>
            {children}
          </div>
        </div>
      );
    }

    // 1. Classic Scrapbook Collage (Default): Staggered left-right tilted cards (-1.5deg / 1.5deg) + Diagonal Corner Washi Tape
    return (
      <div
        key={key}
        className={`relative pt-2.5 transition-transform duration-200 hover:rotate-0 ${
          isEven
            ? '-rotate-[1.5deg] sm:w-[86%] sm:mr-auto'
            : 'rotate-[1.5deg] sm:w-[86%] sm:ml-auto'
        }`}
      >
        <CornerWashiTape
          corner={isEven ? 'top-left' : 'top-right'}
          color={cfg.washiColor}
          variant={cfg.washiVariant}
          width={72}
          height={19}
        />
        <div
          className={`relative p-4 rounded-2xl border scrapbook-postit-shadow ${cfg.bgClass} ${cfg.borderClass}`}
        >
          {children}
          {(showSecondaryCornerTape || isClassic) && (
            <CornerWashiTape
              corner={isEven ? 'bottom-right' : 'bottom-left'}
              color={cfg.washiColor}
              variant={isEven ? 'plaid' : 'dots'}
              width={48}
              height={13}
              className="opacity-85"
            />
          )}
        </div>
      </div>
    );
  };

  // Build ordered active compact sections (auto-hides empty ones, zero blank slots!)
  // Bento Grid includes Finance in the top 2-column grid so short info cards pair neatly!
  const topCompactSections = useMemo(() => {
    const list: ('weather' | 'tarot' | 'sleep' | 'mood' | 'finance')[] = [];
    if (showWeather) list.push('weather');
    if (showTarot) list.push('tarot');
    if (showSleep) list.push('sleep');
    if (showMood) list.push('mood');
    if (isBento && showFinance) list.push('finance');
    return list;
  }, [showWeather, showTarot, showSleep, showMood, isBento, showFinance]);

  const bottomCompactSections = useMemo(() => {
    const list: ('finance' | 'goals')[] = [];
    if (!isBento && showFinance) list.push('finance');
    if (showGoals) list.push('goals');
    return list;
  }, [isBento, showFinance, showGoals]);

  const allCompactSections = useMemo(() => {
    const list: ('weather' | 'tarot' | 'sleep' | 'mood' | 'finance' | 'goals')[] = [];
    if (showWeather) list.push('weather');
    if (showTarot) list.push('tarot');
    if (showSleep) list.push('sleep');
    if (showMood) list.push('mood');
    if (showFinance) list.push('finance');
    if (showGoals) list.push('goals');
    return list;
  }, [showWeather, showTarot, showSleep, showMood, showFinance, showGoals]);

  const renderCompactContent = (
    key: 'weather' | 'tarot' | 'sleep' | 'mood' | 'finance' | 'goals'
  ) => {
    if (key === 'weather' && weather) {
      return (
        <div className="flex items-start justify-between gap-2 pr-6">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/75 dark:bg-white/8 flex items-center justify-center shrink-0">
              <CloudSun className="w-5 h-5 text-sky-600 dark:text-sky-300" />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-semibold text-sky-800/80 dark:text-sky-300/85 leading-snug">
                  {isTodayDate
                    ? isEn
                      ? 'Weather Today'
                      : 'สภาพอากาศวันนี้'
                    : isEn
                    ? 'Weather That Day'
                    : 'สภาพอากาศวันนั้น'}
                </span>
                {isTodayDate && (
                  <button
                    type="button"
                    disabled={weatherRefreshing}
                    onClick={() => void handleRefreshTodayWeather(true)}
                    aria-label={isEn ? 'Refresh weather' : 'รีเฟรชสภาพอากาศ'}
                    title={isEn ? 'Refresh weather' : 'รีเฟรชสภาพอากาศ'}
                    className="p-1 rounded-lg hover:bg-sky-900/10 dark:hover:bg-white/10 text-sky-700 dark:text-sky-300 shrink-0 disabled:opacity-50 transition-colors"
                  >
                    <RefreshCw className={`w-3 h-3 ${weatherRefreshing ? 'animate-spin' : ''}`} />
                  </button>
                )}
              </div>
              <div className="text-xs sm:text-sm font-bold text-sky-950 dark:text-sky-100 font-mono-num flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
                <span className="whitespace-nowrap">{weather.temperatureC}°C</span>
                <span aria-hidden="true">·</span>
                <span className="break-words">{formatWeatherConditionDisplay(weather, isEn)}</span>
              </div>
              <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                ({formatWeatherLocationDisplay(weather, isEn)})
              </div>
            </div>
          </div>
          {!isMagazine && showCatDoodles && (
            <DoodleCatFaceSketch
              size={34}
              inkColor="#4C82B3"
              className="absolute bottom-1 right-1.5 opacity-75 dark:opacity-65"
            />
          )}
        </div>
      );
    }

    if (key === 'tarot' && tarotCard) {
      return (
        <div className="space-y-1.5 pr-6 pb-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#5E3682] dark:text-[#DEC2FA]">
            <Sparkles className="w-3.5 h-3.5 text-[#7B4FA3] dark:text-[#CFA8F5] shrink-0" />
            <span className="truncate">{tarotCard.n}</span>
          </div>
          <p className="text-xs text-[#4C3D5C] dark:text-[#CFC4DC] leading-relaxed line-clamp-4">
            {isEn ? tarotCard.generalEn : tarotCard.generalTh}
          </p>
          {!isMagazine && (
            <DoodleStars
              className="absolute bottom-1.5 right-2 w-7 h-7 opacity-70"
              color="#9B72C7"
            />
          )}
        </div>
      );
    }

    if (key === 'sleep') {
      const wakeLabel = getWakeFeelingLabel(dayLog.wakeFeeling, isEn);
      const cardSleepMins = effectiveSelectedHealth.sleepMinutes;
      const cardSteps = effectiveSelectedHealth.stepsOrZero;
      return (
        <div className="space-y-2 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#483D8B] dark:text-[#C9C1FF]">
              <MoonStar className="w-4 h-4 shrink-0" />
              <span>
                {cardSteps > 0
                  ? isEn
                    ? 'Sleep & Steps'
                    : 'การนอน & ก้าวเดิน'
                  : isEn
                  ? 'Sleep & Dream'
                  : 'การนอนหลับ & ความฝัน'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold font-mono-num text-[#483D8B] dark:text-[#D9D3FF]">
              {cardSleepMins !== null && (
                <span>{formatSleepDuration(cardSleepMins, isEn)}</span>
              )}
              {cardSteps > 0 && (
                <span>
                  👣 {cardSteps.toLocaleString(numLocale)} {isEn ? 'steps' : 'ก้าว'}
                </span>
              )}
            </div>
          </div>

          {(dayLog.sleepQuality || wakeLabel) && (
            <div className="text-xs text-[#544E78] dark:text-[#B9B3DF] flex flex-wrap items-center gap-1.5">
              {dayLog.sleepQuality && (
                <span>{formatSleepQualityLabel(dayLog.sleepQuality, language)}</span>
              )}
              {dayLog.sleepQuality && wakeLabel && <span aria-hidden="true">·</span>}
              {wakeLabel && <span>{wakeLabel}</span>}
            </div>
          )}

          {dayLog.dreamTags && dayLog.dreamTags.length > 0 && (
            <div className="text-[11px] text-[#6B5FA6] dark:text-[#BEB4F2] pr-10">
              {dayLog.dreamTags.map((t) => `#${t}`).join('  ')}
            </div>
          )}

          {dreamEntries.length > 0 && (
            <div className="space-y-1 pt-1 border-t border-dashed border-[#C9C0F0]/70 dark:border-indigo-400/20 pr-10">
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

          {!isMagazine &&
            (showCatDoodles ? (
              <DoodleSleepingCat
                size={50}
                inkColor="#6E62B0"
                className="absolute bottom-1 right-1.5 opacity-80 dark:opacity-70"
              />
            ) : (
              <DoodleStars
                className="absolute bottom-1.5 right-2 w-6 h-6 opacity-60"
                color="#7B6FC4"
              />
            ))}
        </div>
      );
    }

    if (key === 'mood') {
      return (
        <div className="space-y-2 pr-8 pb-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-[#9C3B5E] dark:text-[#F4ADC6]">
            <Smile className="w-4 h-4 shrink-0" />
            <span>
              {moodMeta
                ? `${moodMeta.emoji} ${isEn ? moodMeta.labelEn : moodMeta.labelTh}`
                : isEn
                ? 'Mood & Reflection'
                : 'อารมณ์และความรู้สึก'}
            </span>
            {dayLog.subEmotions && dayLog.subEmotions.length > 0 && (
              <span className="text-[11px] font-medium text-[#7A3550] dark:text-[#EBB8CB]">
                • {dayLog.subEmotions
                  .map((id) => formatSubEmotionLabel(id, language))
                  .join(', ')}
              </span>
            )}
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

          {!isMagazine &&
            (showCatDoodles ? (
              <DoodleCatWithYarn
                size={48}
                inkColor="#9E4B6A"
                yarnColor="#E488A8"
                className="absolute bottom-1 right-1.5 opacity-80 dark:opacity-70"
              />
            ) : (
              <DoodleFlower
                className="absolute bottom-1.5 right-1.5 w-7 h-7 opacity-75"
                petalColor="#E087A6"
              />
            ))}
        </div>
      );
    }

    if (key === 'finance') {
      return (
        <div className="space-y-1.5 pr-8 pb-1">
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
                {isEn ? 'No-Spend Day achieved' : 'วันนี้ไม่ใช้จ่ายเลย'}
              </div>
            )}
          </div>
          {!isMagazine &&
            (decorPack === 'cat_doodles' ? (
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
            ))}
        </div>
      );
    }

    if (key === 'goals') {
      return (
        <div className="space-y-1.5 pr-8 pb-2">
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
          {!isMagazine &&
            (showCatDoodles ? (
              <DoodleCatPawPrints
                size={46}
                color="#C48B3B"
                className="absolute bottom-1 right-1.5 opacity-75"
              />
            ) : (
              <DoodleStars
                className="absolute bottom-1 right-1.5 w-6 h-6 opacity-70"
                color="#D99B38"
              />
            ))}
        </div>
      );
    }

    return null;
  };

  // Sheet background pattern CSS (adapts gently per layout while preserving mood paper atmosphere)
  const sheetPatternStyle = useMemo(() => {
    if (isMagazine) {
      return undefined;
    }
    if (isClassic) {
      return {
        backgroundImage: `radial-gradient(${activePaperTheme.patternRgba} 1.45px, transparent 1.45px)`,
        backgroundSize: '20px 20px',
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
  }, [isMagazine, isClassic, activePaperTheme]);

  // Reusable Journal Notes & Photos Renderer (shared between standard stacked layouts & Japanese Magazine right column)
  const renderJournalNotesBlock = () => {
    if (!showNotes) return null;

    const renderDiaryEntryCard = (entry: BuJoEntry, showTimelineTime: boolean) => {
      const articleSummary = getArticleDisplaySummary(entry);
      const icon =
        entry.status === 'done'
          ? '☑'
          : articleSummary.isArticle
          ? '📖'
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
      const entryImages = included.photos ? getEntryPreviewImages(entry) : [];

      return (
        <div
          key={entry.id}
          onClick={articleSummary.isArticle ? () => setReadingArticle(entry) : undefined}
          className={
            isMagazine
              ? `py-2.5 border-b border-black/10 dark:border-white/10 last:border-b-0 space-y-2.5 ${
                  articleSummary.isArticle ? 'cursor-pointer' : ''
                }`
              : `rounded-xl px-3 py-2.5 space-y-2.5 border transition-colors ${
                  articleSummary.isArticle ? 'cursor-pointer hover:border-[#2F6B4F]/45 ' : ''
                }${
                  entry.type === 'dream'
                    ? 'bg-[#F8F4FD]/85 dark:bg-[#201829]/80 border-[#DEC9F2]/75 dark:border-purple-400/20'
                    : 'bg-white/75 dark:bg-white/[0.04] border-black/6 dark:border-white/8'
                }`
          }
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
              {articleSummary.isArticle ? (
                <div className="space-y-1">
                  {articleSummary.title && (
                    <h4 className="text-[15px] font-bold text-[#1A2620] dark:text-white leading-snug break-words">
                      {articleSummary.title}
                    </h4>
                  )}
                  {articleSummary.previewText && (
                    <p className="text-sm leading-relaxed text-[#4B5850] dark:text-[#C5D1CA] line-clamp-3 break-words whitespace-pre-line">
                      {articleSummary.previewText}
                    </p>
                  )}
                  <span className="inline-block text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                    {isEn ? 'Read full article →' : 'แตะเพื่ออ่านบทความเต็ม →'}
                  </span>
                </div>
              ) : (
                <p
                  className={`text-sm leading-relaxed break-words whitespace-pre-wrap ${
                    entry.status === 'done'
                      ? 'line-through text-[#6D7A72] dark:text-[#8E9B93]'
                      : 'text-[#1A2620] dark:text-[#EDF2EE]'
                  }`}
                >
                  {entry.content}
                </p>
              )}
            </div>
          </div>

          {/* Inline Photos adapted per layout (Polaroid + Pin for polaroid_torn, clean editorial for japanese_magazine, crisp for bento, taped for classic/sticky) */}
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
                const photoTilt =
                  isBento || isMagazine
                    ? ''
                    : imgIdx % 2 === 0
                    ? '-rotate-[0.9deg] hover:rotate-0'
                    : 'rotate-[0.9deg] hover:rotate-0';
                return (
                  <figure
                    key={`${entry.id}-img-${imgIdx}`}
                    className={`relative ${widthClass} ${isMagazine ? 'pt-0.5' : 'pt-2.5'} transition-all duration-200 ${photoTilt}`}
                  >
                    {isPolaroidTorn ? (
                      <ScrapbookPinSvg
                        color={imgIdx % 2 === 0 ? '#F09BB7' : '#82BBE8'}
                        rimColor={imgIdx % 2 === 0 ? '#C45B7B' : '#4E82B5'}
                        size={23}
                        className="absolute top-0 left-1/2 -translate-x-1/2 z-10"
                      />
                    ) : !isMagazine && !isBento ? (
                      <>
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
                      </>
                    ) : null}

                    <div
                      className={
                        isPolaroidTorn
                          ? 'bg-white dark:bg-[#1D2621] border border-black/10 dark:border-white/12 p-2 pb-6 rounded-[4px] scrapbook-polaroid-frame space-y-2'
                          : isMagazine
                          ? 'border border-black/15 dark:border-white/15 p-1.5 bg-white/70 dark:bg-white/[0.03] space-y-1.5'
                          : 'rounded-xl bg-white dark:bg-[#19231E] border border-black/10 dark:border-white/12 p-2 pb-2.5 scrapbook-postit-shadow space-y-2'
                      }
                    >
                      <div
                        className={`relative group overflow-hidden bg-[#FAF8F4] dark:bg-[#111915] ${
                          isPolaroidTorn || isMagazine ? 'rounded-[2px]' : 'rounded-lg'
                        }`}
                      >
                        <img
                          src={src}
                          alt={entry.content || 'Journal photo'}
                          onClick={(e) => {
                            if (onPreviewImage) {
                              e.stopPropagation();
                              e.preventDefault();
                              onPreviewImage(src);
                            }
                          }}
                          className="w-auto max-w-full h-auto max-h-[420px] mx-auto object-contain cursor-pointer"
                        />
                        {onPreviewImage && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              e.preventDefault();
                              onPreviewImage(src);
                            }}
                            aria-label={isEn ? 'View full image' : 'ดูภาพขนาดเต็ม'}
                            className="absolute top-2 right-2 w-8 h-8 rounded-lg bg-black/55 text-white flex items-center justify-center opacity-85 hover:opacity-100"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 px-0.5">
                        {isPolaroidTorn ? (
                          <span className="text-[10px] font-mono-num text-[#6D7A72] dark:text-[#98A69D]">
                            #MEMORY · {selectedDate}
                          </span>
                        ) : (
                          <span />
                        )}
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                          }}
                          className="inline-flex items-center gap-1 bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 rounded-lg p-0.5"
                        >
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
                              onClick={(e) => {
                                e.stopPropagation();
                                e.preventDefault();
                                handleResizePhoto(entry.id, imgIdx, sz.id, entry.imageWidths);
                              }}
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

    const notesHeaderAndBody = (
      <>
        <div
          className={`flex flex-wrap items-center justify-between gap-2 ${
            isMagazine || isBento ? '' : 'pr-14 sm:pr-16'
          }`}
        >
          <h3
            className={
              isMagazine
                ? 'font-display text-sm sm:text-base font-semibold tracking-tight text-[#1A2620] dark:text-[#EDF2EE]'
                : 'text-xs sm:text-sm font-bold text-[#1A2620] dark:text-[#EDF2EE]'
            }
          >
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
        ) : isMagazine ? (
          <div className="divide-y divide-black/10 dark:divide-white/10">
            {visibleNoteEntries.map((entry) => renderDiaryEntryCard(entry, true))}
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
      </>
    );

    if (isMagazine) {
      return <section className="space-y-3">{notesHeaderAndBody}</section>;
    }

    if (isBento) {
      return (
        <section className="relative">
          <div className="relative p-4 sm:p-5 space-y-3.5 rounded-2xl bg-white/94 dark:bg-[#1A241F]/95 border border-[#DFD3BE] dark:border-white/12 shadow-xs">
            {notesHeaderAndBody}
          </div>
        </section>
      );
    }

    return (
      <section className="relative pt-5">
        {/* Top-Right Peeking Cat or Paperclip */}
        {isPolaroidTorn ? (
          showCatDoodles ? (
            <CatPaperClipSvg
              color="#7E7266"
              size={36}
              className="absolute top-1 right-6 sm:right-8 z-20 rotate-12"
            />
          ) : (
            <PaperClipSvg
              color="#7E7266"
              size={34}
              className="absolute top-1 right-6 sm:right-8 z-20 rotate-12"
            />
          )
        ) : showCatDoodles ? (
          <PeekingCatDoodle
            variant={isLayeredSticky ? 'calico' : 'ginger'}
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

        {/* Top-Left Fastener: Paperclip for Polaroid & Torn (zero tape!), Washi Tape for Classic & Layered Sticky */}
        {isPolaroidTorn ? (
          <PaperClipSvg
            color="#4E82B5"
            size={32}
            className="absolute top-1.5 left-5 sm:left-7 z-20 -rotate-12"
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

        {isPolaroidTorn && (
          <TornEdgeSvg
            position="top"
            fillClassName="fill-white dark:fill-[#1A241F]"
            strokeClassName="stroke-[#DFD3BE] dark:stroke-white/12"
          />
        )}

        <div
          className={`relative p-4 sm:p-5 space-y-3.5 bg-white/94 dark:bg-[#1A241F]/95 border-[#DFD3BE] dark:border-white/12 scrapbook-ruled-card ${
            isPolaroidTorn
              ? 'border-x shadow-sm'
              : isLayeredSticky
              ? 'rounded-sm rounded-br-3xl border scrapbook-postit-shadow'
              : 'rounded-2xl border scrapbook-postit-shadow'
          }`}
        >
          {notesHeaderAndBody}

          {showCatDoodles && (
            <div className="flex justify-end pt-1">
              <DoodleCatPawPrints size={56} color="#B07B3C" className="opacity-70" />
            </div>
          )}
        </div>

        {isPolaroidTorn && (
          <TornEdgeSvg
            position="bottom"
            fillClassName="fill-white dark:fill-[#1A241F]"
            strokeClassName="stroke-[#DFD3BE] dark:stroke-white/12"
          />
        )}
      </section>
    );
  };

  // Reusable Fallback Standalone Photo Scrapbook when Notes is toggled OFF
  const renderFallbackPhotosBlock = () => {
    if (!showFallbackPhotos) return null;
    return (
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
            const photoTilt =
              isBento || isMagazine
                ? ''
                : idx % 2 === 0
                ? '-rotate-[0.9deg] hover:rotate-0'
                : 'rotate-[1deg] hover:rotate-0';
            return (
              <figure
                key={`${photo.entryId}-${photo.imgIdx}`}
                className={`relative ${widthClass} ${isMagazine ? 'pt-0.5' : 'pt-2.5'} transition-all duration-200 ${photoTilt}`}
              >
                {isPolaroidTorn ? (
                  <ScrapbookPinSvg
                    color={idx % 2 === 0 ? '#F09BB7' : '#82BBE8'}
                    rimColor={idx % 2 === 0 ? '#C45B7B' : '#4E82B5'}
                    size={24}
                    className="absolute top-0 left-1/2 -translate-x-1/2 z-10"
                  />
                ) : !isMagazine && !isBento ? (
                  <>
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
                  </>
                ) : null}

                <div
                  className={
                    isPolaroidTorn
                      ? 'bg-white dark:bg-[#1B2520] border border-black/10 dark:border-white/12 p-2.5 pb-6 rounded-[4px] scrapbook-polaroid-frame space-y-2'
                      : isMagazine
                      ? 'border border-black/15 dark:border-white/15 p-1.5 bg-white/70 dark:bg-white/[0.03] space-y-2'
                      : 'rounded-xl bg-white dark:bg-[#1B2520] border border-black/10 dark:border-white/12 p-2.5 scrapbook-postit-shadow space-y-2'
                  }
                >
                  <div className="relative overflow-hidden rounded-lg bg-[#FAF8F4] dark:bg-[#111915]">
                    <img
                      src={photo.src}
                      alt={photo.caption || 'Journal photo'}
                      onClick={(e) => {
                        if (onPreviewImage) {
                          e.stopPropagation();
                          e.preventDefault();
                          onPreviewImage(photo.src);
                        }
                      }}
                      className="w-auto max-w-full h-auto max-h-[420px] mx-auto object-contain rounded-lg cursor-pointer"
                    />
                    {onPreviewImage && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          onPreviewImage(photo.src);
                        }}
                        aria-label={isEn ? 'View full image' : 'ดูภาพขนาดเต็ม'}
                        className="absolute top-2 right-2 w-8 h-8 rounded-lg bg-black/55 text-white flex items-center justify-center opacity-85 hover:opacity-100"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <figcaption className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate max-w-[65%]">
                      {photo.caption || (isPolaroidTorn ? `#MEMORY · ${selectedDate}` : '')}
                    </figcaption>
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                      }}
                      className="inline-flex items-center gap-1 bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 rounded-lg p-0.5"
                    >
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
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            handleResizePhoto(
                              photo.entryId,
                              photo.imgIdx,
                              sz.id,
                              photo.existingWidths
                            );
                          }}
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
    );
  };

  return (
    <div className="space-y-4">
      {/* Top Action Toolbar (Shuffle Layout + Paper Theme + Sections + Save PNG + Share) */}
      <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-2xl p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <BookHeart className="w-4 h-4 text-[#C4557A] dark:text-[#F095B4] shrink-0" />
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
              <span className="text-xs sm:text-sm font-semibold">
                {isEn ? 'Scrapbook Journal' : 'หน้าสมุดไดอารี่'}
              </span>
              <span className="text-xs text-[#5E6B63] dark:text-[#98A69D] break-words">
                · {isEn ? activeLayout.labelEn : activeLayout.labelTh}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
          {/* Permanent + Note Quick Action Chip */}
          {onOpenQuickNote && (
            <button
              type="button"
              onClick={() => onOpenQuickNote(selectedDate)}
              className="min-h-[40px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 active:scale-[0.98]"
            >
              <PenLine className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? '+ Note' : '+ โน้ต'}</span>
            </button>
          )}
          {/* Primary Shuffle Layout Button */}
          <button
            type="button"
            onClick={handleShuffleLayout}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#FDF2F6] dark:bg-[#2B1B22] border border-[#E6B2C4] dark:border-[#C4557A]/45 text-[#9C3B5E] dark:text-[#F4A6C1] hover:bg-[#FCE6EE] dark:hover:bg-[#352029] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 active:scale-[0.98]"
          >
            {!isPro ? (
              <Lock className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Shuffle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {!isPro
                ? isEn
                  ? 'Shuffle Layout (Pro)'
                  : 'สุ่มรูปแบบใหม่ (Pro)'
                : isEn
                ? '✨ Shuffle Layout'
                : '✨ สุ่มรูปแบบใหม่'}
            </span>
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
            onClick={() => {
              setExportMode('png');
              setShowSaveModal(true);
            }}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold hover:bg-[#25573F] inline-flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Save' : 'บันทึก'}</span>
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
                const isTemplateLocked = !isPro && tpl.id !== 'classic_collage';
                const active = tpl.id === layoutId && !isTemplateLocked;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectLayout(tpl.id, false)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-left transition-all flex items-center justify-between gap-1.5 ${
                      active
                        ? 'border-[#C4557A] bg-[#FDF2F6] dark:bg-[#2B1B22] text-[#9C3B5E] dark:text-[#F4A6C1] ring-1 ring-[#C4557A]/30'
                        : isTemplateLocked
                        ? 'border-black/10 dark:border-white/12 bg-black/[0.02] dark:bg-white/[0.03] text-[#5E6B63] dark:text-[#98A69D] hover:border-[#D99B38]/60'
                        : 'border-black/10 dark:border-white/12 hover:border-[#C4557A]/50'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">
                      {isEn ? tpl.labelEn : tpl.labelTh}
                    </div>
                    {isTemplateLocked && (
                      <Lock className="w-3.5 h-3.5 shrink-0 text-[#B5721A] dark:text-[#F0B45A]" />
                    )}
                  </button>
                );
              })}
            </div>
            {!isPro && (
              <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? '🔒 Free includes 1 standard template · Upgrade to Cattery Pro to unlock all 5 scrapbook templates.'
                  : '🔒 ผู้ใช้ฟรีใช้ได้ 1 เทมเพลตมาตรฐาน · อัปเกรด Cattery Pro เพื่อปลดล็อกเทมเพลตไดอารี่ครบทุกแบบ'}
              </p>
            )}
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
                ? 'Select which daily details to include in your journal & exported image:'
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
                ? 'Content Layout & Sorting (applies to Journal & PNG export):'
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

      {/* On-Device Health Connect Quick-Save Card (UI only, not part of exported scrapbook PNG) */}
      {(() => {
        const hcSteps = effectiveSelectedHealth.stepsOrZero;
        const hcSleepMins = effectiveSelectedHealth.sleepMinutesOrZero;
        const hcWorkout = effectiveSelectedHealth.workoutMinutesOrZero;
        if ((hcSteps <= 0 && hcSleepMins <= 0 && hcWorkout <= 0) || !onSaveHealthToDiary) {
          return null;
        }
        const alreadySaved = entries.some(
          (e) =>
            e.type === 'note' &&
            (e.tags?.includes(HEALTH_DIARY_NOTE_TAG) ||
              e.content.startsWith('บันทึกสุขภาพ:') ||
              e.content.startsWith('Health Summary:'))
        );
        return (
          <div className="mx-auto max-w-3xl rounded-2xl bg-[#F4FAF6] dark:bg-[#14201A] border border-[#2F6B4F]/20 px-3.5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
              <span className="w-8 h-8 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                <Activity className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] leading-snug break-words">
                  {isEn ? 'Health Connect (On-Device)' : 'ข้อมูล Health Connect วันนี้ (เฉพาะในเครื่อง)'}
                </div>
                <div className="text-xs font-mono-num tabular-nums text-[#1A2620] dark:text-[#EDF2EE] flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  {hcSteps > 0 && (
                    <span className="whitespace-nowrap">
                      👟 <strong>{hcSteps.toLocaleString(numLocale)}</strong> {isEn ? 'steps' : 'ก้าว'}
                    </span>
                  )}
                  {hcSleepMins > 0 && (
                    <span className="whitespace-nowrap">
                      😴 <strong>{formatSleepDuration(hcSleepMins, isEn)}</strong>
                    </span>
                  )}
                  {hcWorkout > 0 && (
                    <span className="whitespace-nowrap">
                      🏃 <strong>{hcWorkout}</strong> {isEn ? 'm' : 'นาที'}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSaveHealthToDiary(selectedDate)}
              className={`w-full sm:w-auto min-h-[38px] sm:min-h-[34px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                alreadySaved
                  ? 'bg-white dark:bg-white/10 text-[#2F6B4F] dark:text-[#7AC49D] border border-[#2F6B4F]/30 hover:bg-[#2F6B4F]/10'
                  : 'bg-[#2F6B4F] hover:bg-[#24543D] text-white'
              }`}
            >
              {alreadySaved ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'Saved · Update Journal' : 'บันทึกแล้ว · อัปเดตไดอารี่'}</span>
                </>
              ) : (
                <>
                  <BookHeart className="w-3.5 h-3.5 shrink-0" />
                  <span>{isEn ? 'Save to Journal' : 'บันทึกลงไดอารี่'}</span>
                </>
              )}
            </button>
          </div>
        );
      })()}

      {/* =================================================================== */}
      {/* HANDMADE BULLET JOURNAL / SCRAPBOOK COLLAGE SPREAD (5 LAYOUTS)       */}
      {/* =================================================================== */}
      <article
        key={`${layoutId}-${shuffleTick}`}
        className={`scrapbook-shuffle-settle relative mx-auto max-w-3xl shadow-sm p-5 sm:p-8 space-y-6 overflow-hidden transition-colors ${
          isMagazine ? 'rounded-2xl' : 'rounded-[32px]'
        } ${activePaperTheme.cardBgClass} ${activePaperTheme.cardBorderClass}`}
        style={sheetPatternStyle}
      >
        {/* Subtle BuJo Dot-Grid Overlay for Mood Gradient Paper Themes (non-magazine) */}
        {!isMagazine && !isClassic && activePaperTheme.isMoodTheme && activePaperTheme.patternType === 'dots' && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `radial-gradient(${activePaperTheme.patternRgba} 1.35px, transparent 1.35px)`,
              backgroundSize: '20px 20px',
            }}
          />
        )}

        {/* Scattered Playful Cat Stickers & Doodles in open corners for Layered Sticky Notes */}
        {isLayeredSticky && (
          <>
            <DoodleCatPawPrints
              size={48}
              color="#B88542"
              className="pointer-events-none hidden sm:block absolute top-14 left-3 opacity-35 -rotate-12"
            />
            <DoodleStars
              className="pointer-events-none hidden sm:block absolute top-28 right-3 w-7 h-7 opacity-45"
              color="#D99B38"
            />
            {showCatDoodles && (
              <DoodleCatFaceSketch
                size={36}
                inkColor="#9C5E74"
                className="pointer-events-none hidden sm:block absolute bottom-20 left-3 opacity-35 rotate-12"
              />
            )}
          </>
        )}

        {/* Top Sheet Fastener: Dual Pushpins (Polaroid & Torn), None (Magazine & Bento), Plaid Washi Tape (Classic & Layered Sticky) */}
        {isPolaroidTorn ? (
          <div className="flex items-center justify-center gap-24 -mt-2 sm:-mt-4">
            <ScrapbookPinSvg color="#F09BB7" rimColor="#C45B7B" size={24} />
            <ScrapbookPinSvg color="#82BBE8" rimColor="#4E82B5" size={24} />
          </div>
        ) : !isMagazine && !isBento ? (
          <div className="flex justify-center -mt-3 sm:-mt-5">
            <WashiTape
              color={activePaperTheme.washiColor}
              variant="plaid"
              width={136}
              height={28}
              className="-rotate-1"
            />
          </div>
        ) : null}

        {/* Layout 4: Japanese Editorial Magazine Cover-Style Date Masthead vs Handmade Scrapbook Header */}
        {isMagazine ? (
          <header className="relative space-y-2.5 pt-1 pb-4 border-t border-black/25 dark:border-white/25">
            <div
              className="flex items-center justify-between gap-2 pt-2 text-[10px] sm:text-[11px] font-mono-num uppercase tracking-[0.14em]"
              style={{
                color: activePaperTheme.isMoodTheme ? activeMoodMeta.accentHex : accentMeta.hex,
              }}
            >
              <span>CATTERY EDITORIAL · NO. {selectedDate.replace(/-/g, '.')}</span>
              <span>{isEn ? 'DAILY ISSUE' : 'บันทึกประจำวัน'}</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-center text-[#1A2620] dark:text-[#F1F5F2] tracking-tight text-balance py-1">
              {fullDateLabel}
            </h2>
            <div className="space-y-[3px]">
              <div className="h-[1.5px] bg-black/30 dark:bg-white/30" />
              <div className="h-[0.75px] bg-black/20 dark:bg-white/20" />
            </div>
          </header>
        ) : (
          <header
            className={`relative text-center space-y-1.5 pb-4 ${
              isBento
                ? 'border-b border-black/10 dark:border-white/10'
                : 'border-b border-dashed border-black/12 dark:border-white/12'
            }`}
          >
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
        )}

        {/* Smart Empty State if the user has logged zero items for this date */}
        {!hasAnyVisibleContent && (
          <div className="relative mx-auto max-w-md pt-6 pb-4">
            <PeekingCatDoodle
              variant="calico"
              size={68}
              className="mx-auto -mb-2.5 relative z-10"
            />
            <div className="relative rounded-2xl bg-white/90 dark:bg-[#1B241F]/90 border border-dashed border-[#D6C8AE] dark:border-white/15 p-6 text-center space-y-2 scrapbook-postit-shadow">
              {!isPolaroidTorn && !isMagazine && (
                <WashiTape
                  color="honey"
                  variant="plaid"
                  width={82}
                  height={20}
                  className="absolute -top-2.5 left-4 -rotate-12"
                />
              )}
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

        {/* MAIN CONTENT AREA: Layout 4 (Japanese Magazine Left-Right Split) vs Stacked Collage / Bento / Polaroid / Sticky */}
        {isMagazine ? (
          hasAnyVisibleContent && (
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
              {allCompactSections.length > 0 && (
                <aside
                  className={`space-y-4 ${
                    showNotes || showFallbackPhotos
                      ? 'sm:col-span-5 sm:border-r sm:border-black/15 dark:sm:border-white/15 sm:pr-5'
                      : 'sm:col-span-12'
                  }`}
                >
                  {allCompactSections.map((key, idx) =>
                    renderScrapbookPiece(key, idx, false, renderCompactContent(key))
                  )}
                </aside>
              )}

              {(showNotes || showFallbackPhotos) && (
                <div
                  className={`space-y-4 ${
                    allCompactSections.length > 0 ? 'sm:col-span-7' : 'sm:col-span-12'
                  }`}
                >
                  {renderJournalNotesBlock()}
                  {renderFallbackPhotosBlock()}
                </div>
              )}
            </div>
          )
        ) : (
          <>
            {/* TOP COMPACT CLUSTER */}
            {topCompactSections.length > 0 && (
              <section
                className={
                  isClassic
                    ? 'space-y-5'
                    : isBento
                    ? 'grid grid-cols-2 gap-3 sm:gap-4 items-stretch'
                    : isLayeredSticky
                    ? 'grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 items-start'
                    : 'grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 items-start'
                }
              >
                {topCompactSections.map((key, idx) => {
                  const isLastOdd =
                    topCompactSections.length % 2 === 1 && idx === topCompactSections.length - 1;
                  return renderScrapbookPiece(
                    key,
                    idx,
                    isLastOdd && !isClassic,
                    renderCompactContent(key)
                  );
                })}
              </section>
            )}

            {/* CENTERPIECE JOURNAL NOTES & PHOTOS */}
            {renderJournalNotesBlock()}
            {renderFallbackPhotosBlock()}

            {/* BOTTOM COMPACT CLUSTER (Finance & Goals; Bento puts Goals full-width cleanly below) */}
            {bottomCompactSections.length > 0 && (
              <section
                className={
                  isClassic
                    ? 'space-y-5'
                    : isBento
                    ? 'grid grid-cols-2 gap-3 sm:gap-4 items-stretch'
                    : 'grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 items-start pt-1'
                }
              >
                {bottomCompactSections.map((key, idx) => {
                  const isSingle = bottomCompactSections.length === 1;
                  return renderScrapbookPiece(
                    key,
                    idx + topCompactSections.length,
                    isSingle && !isClassic,
                    renderCompactContent(key)
                  );
                })}
              </section>
            )}
          </>
        )}

        {/* Mood-Synced Closing Healing Note Strip (Double-Line Frame for Japanese Magazine, Pin for Polaroid, Clean for Bento, Taped for Classic/Sticky) */}
        <section className="relative pt-2">
          {isPolaroidTorn ? (
            <ScrapbookPinSvg
              color="#82BBE8"
              rimColor="#4E82B5"
              size={24}
              className="absolute -top-0.5 left-1/2 -translate-x-1/2 z-20"
            />
          ) : !isMagazine && !isBento ? (
            <CornerWashiTape
              corner="top-left"
              color={activeMoodMeta.washiSecondary}
              variant="plaid"
              width={60}
              height={16}
            />
          ) : null}

          <div
            className={`relative px-4 py-3.5 sm:px-5 sm:py-4 flex items-center justify-between gap-3 ${
              isMagazine
                ? `scrapbook-double-frame ${activeMoodMeta.healingCardClass}`
                : isBento
                ? `rounded-2xl border shadow-xs ${activeMoodMeta.healingCardClass}`
                : `rounded-2xl border border-dashed shadow-xs ${activeMoodMeta.healingCardClass}`
            }`}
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

            {/* Center Healing Message */}
            <div className="flex-1 min-w-0 text-center">
              <p
                className={`text-xs sm:text-sm font-semibold leading-relaxed break-words ${
                  isMagazine ? 'font-display' : ''
                }`}
              >
                {getDiaryHealingQuote(resolvedMoodThemeId, selectedDate, language)}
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

      {/* Unified Save & PDF Export Modal */}
      {showSaveModal && (() => {
        const isPdfMode = exportMode === 'weekly_pdf' || exportMode === 'monthly_pdf';
        const totalInRange =
          exportMode === 'weekly_pdf' ? weeklyDateKeys.length : monthlyDateKeys.length;
        const pdfPageCount = activePdfTargetDates.length;
        const trimmedPw = pdfPassword.trim();
        const trimmedPwConfirm = pdfPasswordConfirm.trim();
        const passwordEmpty = pdfPasswordEnabled && !trimmedPw;
        const passwordNonAscii =
          pdfPasswordEnabled && trimmedPw.length > 0 && /[^\x20-\x7E]/.test(trimmedPw);
        const passwordTooLong = pdfPasswordEnabled && trimmedPw.length > 32;
        const passwordMismatch =
          pdfPasswordEnabled &&
          trimmedPwConfirm.length > 0 &&
          trimmedPw !== trimmedPwConfirm;
        const passwordIncomplete =
          pdfPasswordEnabled &&
          (!trimmedPw ||
            passwordNonAscii ||
            passwordTooLong ||
            trimmedPw !== trimmedPwConfirm);
        const canSubmit =
          !exportBusy &&
          (!isPdfMode || (pdfPageCount > 0 && !passwordIncomplete));
        const progressPct =
          pdfProgress && pdfProgress.total > 0
            ? Math.min(100, Math.round((pdfProgress.current / pdfProgress.total) * 100))
            : 0;

        return (
          <div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="diary-save-export-title"
            onClick={() => {
              if (!exportBusy) setShowSaveModal(false);
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-safe border border-black/10 dark:border-white/10 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto overscroll-contain"
            >
              <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden" />

              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-2xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                    <Download className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3
                      id="diary-save-export-title"
                      className="text-base font-bold text-[#1A2620] dark:text-white leading-snug break-words"
                    >
                      {isEn ? 'Save & Export Journal' : 'บันทึกและส่งออกสมุดไดอารี่'}
                    </h3>
                    <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words mt-0.5">
                      {isEn
                        ? 'Choose a daily PNG image or combine multiple days into a PDF'
                        : 'เลือกรูปแบบที่ต้องการบันทึก ทั้งภาพรายวันหรือรวมเล่มเป็นไฟล์ PDF'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={exportBusy}
                  onClick={() => setShowSaveModal(false)}
                  aria-label={isEn ? 'Close' : 'ปิด'}
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10 shrink-0 disabled:opacity-40"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 1. Format Radio Cards */}
              <div className="space-y-2" role="radiogroup" aria-label={isEn ? 'Export format' : 'รูปแบบการบันทึก'}>
                <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'Save Format' : 'เลือกรูปแบบการบันทึก'}
                </div>

                {/* Option 1: Daily PNG */}
                <button
                  type="button"
                  role="radio"
                  aria-checked={exportMode === 'png'}
                  disabled={exportBusy}
                  onClick={() => setExportMode('png')}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-start gap-3 ${
                    exportMode === 'png'
                      ? 'border-[#2F6B4F] bg-[#EEF7F1] dark:bg-[#172B21] ring-1 ring-[#2F6B4F]/30'
                      : 'border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/[0.03] hover:border-[#2F6B4F]/50'
                  } disabled:opacity-60`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      exportMode === 'png'
                        ? 'bg-[#2F6B4F] text-white'
                        : 'bg-black/5 dark:bg-white/10 text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    <ImageIcon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-sm font-bold text-[#1A2620] dark:text-white leading-snug break-words flex items-center gap-1.5">
                        <span>{isEn ? 'Daily Image (PNG)' : 'รูปภาพรายวัน (PNG)'}</span>
                        {!isPro && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                            {isEn ? 'Free' : 'ฟรี'}
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-lg bg-white/80 dark:bg-black/25 text-[#2F6B4F] dark:text-[#7AC49D]">
                        {fullDateLabel}
                      </span>
                    </div>
                    <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                      {isEn
                        ? 'Save only the currently viewed day as a single scrapbook image.'
                        : 'บันทึกเฉพาะหน้าของวันที่กำลังเปิดดูอยู่เป็นไฟล์ภาพเดียว'}
                    </p>
                  </div>
                </button>

                {/* Option 2: Weekly PDF (Pro) */}
                <button
                  type="button"
                  role="radio"
                  aria-checked={isPro && exportMode === 'weekly_pdf'}
                  disabled={exportBusy}
                  onClick={() => {
                    if (!isPro) {
                      onRequestPro?.('export');
                      return;
                    }
                    setExportMode('weekly_pdf');
                  }}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-start gap-3 ${
                    isPro && exportMode === 'weekly_pdf'
                      ? 'border-[#2F6B4F] bg-[#EEF7F1] dark:bg-[#172B21] ring-1 ring-[#2F6B4F]/30'
                      : !isPro
                      ? 'border-amber-300/60 dark:border-amber-500/30 bg-amber-50/40 dark:bg-amber-950/15 hover:border-amber-400'
                      : 'border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/[0.03] hover:border-[#2F6B4F]/50'
                  } disabled:opacity-60`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isPro && exportMode === 'weekly_pdf'
                        ? 'bg-[#2F6B4F] text-white'
                        : !isPro
                        ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                        : 'bg-black/5 dark:bg-white/10 text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    {!isPro ? <Lock className="w-4 h-4" /> : <CalendarRange className="w-4 h-4" />}
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-sm font-bold text-[#1A2620] dark:text-white leading-snug break-words flex items-center gap-1.5">
                        <span>{isEn ? 'Weekly PDF' : 'PDF รายสัปดาห์'}</span>
                        {!isPro && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500 text-white">
                            PRO
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-lg bg-white/80 dark:bg-black/25 text-[#2F6B4F] dark:text-[#7AC49D]">
                        {weeklyRangeLabel}
                      </span>
                    </div>
                    <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                      {isEn
                        ? `Combine 7 days of this week (${weeklyNonEmptyKeys.length} days with entries).`
                        : `รวมหน้าไดอารี่ 7 วันของสัปดาห์ที่กำลังเปิดดูอยู่ (มีบันทึก ${weeklyNonEmptyKeys.length} วัน)`}
                    </p>
                  </div>
                </button>

                {/* Option 3: Monthly PDF (Pro) */}
                <button
                  type="button"
                  role="radio"
                  aria-checked={isPro && exportMode === 'monthly_pdf'}
                  disabled={exportBusy}
                  onClick={() => {
                    if (!isPro) {
                      onRequestPro?.('export');
                      return;
                    }
                    setExportMode('monthly_pdf');
                  }}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-start gap-3 ${
                    isPro && exportMode === 'monthly_pdf'
                      ? 'border-[#2F6B4F] bg-[#EEF7F1] dark:bg-[#172B21] ring-1 ring-[#2F6B4F]/30'
                      : !isPro
                      ? 'border-amber-300/60 dark:border-amber-500/30 bg-amber-50/40 dark:bg-amber-950/15 hover:border-amber-400'
                      : 'border-black/10 dark:border-white/12 bg-[#FAF8F4] dark:bg-white/[0.03] hover:border-[#2F6B4F]/50'
                  } disabled:opacity-60`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isPro && exportMode === 'monthly_pdf'
                        ? 'bg-[#2F6B4F] text-white'
                        : !isPro
                        ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
                        : 'bg-black/5 dark:bg-white/10 text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    {!isPro ? <Lock className="w-4 h-4" /> : <CalendarDays className="w-4 h-4" />}
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="text-sm font-bold text-[#1A2620] dark:text-white leading-snug break-words flex items-center gap-1.5">
                        <span>{isEn ? 'Monthly PDF' : 'PDF รายเดือน'}</span>
                        {!isPro && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500 text-white">
                            PRO
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-lg bg-white/80 dark:bg-black/25 text-[#2F6B4F] dark:text-[#7AC49D]">
                        {monthlyRangeLabel}
                      </span>
                    </div>
                    <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                      {isEn
                        ? `Combine all ${monthlyDateKeys.length} days of this month (${monthlyNonEmptyKeys.length} days with entries).`
                        : `รวมหน้าไดอารี่ทั้งหมดของเดือนที่กำลังเปิดดูอยู่ (มีบันทึก ${monthlyNonEmptyKeys.length} จาก ${monthlyDateKeys.length} วัน)`}
                    </p>
                  </div>
                </button>
              </div>

              {/* 2. Additional PDF Options (Only visible in Weekly or Monthly PDF mode for Pro) */}
              {isPro && isPdfMode && (
                <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 p-3.5 space-y-3.5">
                  <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                    <span>{isEn ? 'PDF Export Options' : 'ตัวเลือกเพิ่มเติมสำหรับไฟล์ PDF'}</span>
                  </div>

                  {/* Toggle 1: Skip empty days */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-semibold text-[#1A2620] dark:text-white leading-snug break-words">
                        {isEn ? 'Skip days without entries' : 'ข้ามวันที่ไม่มีบันทึก'}
                      </div>
                      <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words mt-0.5">
                        {isEn
                          ? `Avoid blank pages · ${pdfPageCount} of ${totalInRange} pages will be exported`
                          : `ไม่ให้มีหน้าว่างแทรก · จะส่งออก ${pdfPageCount} หน้า (จากทั้งหมด ${totalInRange} วัน)`}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={skipEmptyDays}
                      disabled={exportBusy}
                      onClick={() => setSkipEmptyDays((v) => !v)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        skipEmptyDays
                          ? 'bg-[#2F6B4F]'
                          : 'bg-black/20 dark:bg-white/20'
                      } disabled:opacity-50`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                          skipEmptyDays ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>

                  {pdfPageCount === 0 && (
                    <div className="rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-300/60 dark:border-amber-500/30 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 leading-snug break-words">
                      {isEn
                        ? 'No entries found in this period. Turn off "Skip days without entries" to export anyway.'
                        : 'ยังไม่มีบันทึกในช่วงเวลานี้ หากต้องการส่งออกสามารถปิดสวิตช์ "ข้ามวันที่ไม่มีบันทึก" ได้ครับ'}
                    </div>
                  )}

                  <div className="border-t border-black/8 dark:border-white/10" />

                  {/* Toggle 2: Password protect PDF */}
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-semibold text-[#1A2620] dark:text-white leading-snug break-words flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                          <span>{isEn ? 'Password-protect PDF' : 'ตั้งรหัสผ่านป้องกันไฟล์ PDF'}</span>
                        </div>
                        <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words mt-0.5">
                          {isEn
                            ? 'Require a password whenever someone opens this PDF file.'
                            : 'ต้องกรอกรหัสผ่านทุกครั้งก่อนเปิดอ่านไฟล์ PDF นี้'}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={pdfPasswordEnabled}
                        disabled={exportBusy}
                        onClick={() => {
                          setPdfPasswordEnabled((v) => {
                            const next = !v;
                            if (!next) {
                              setPdfPassword('');
                              setPdfPasswordConfirm('');
                            }
                            return next;
                          });
                        }}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                          pdfPasswordEnabled
                            ? 'bg-[#2F6B4F]'
                            : 'bg-black/20 dark:bg-white/20'
                        } disabled:opacity-50`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                            pdfPasswordEnabled ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>

                    {pdfPasswordEnabled && (
                      <div className="space-y-2.5 pt-0.5">
                        <div>
                          <label
                            htmlFor="diary-pdf-password"
                            className="block text-xs font-medium text-[#324039] dark:text-[#C5D1CA] mb-1"
                          >
                            {isEn ? 'Password' : 'รหัสผ่าน'}
                          </label>
                          <div className="relative">
                            <input
                              id="diary-pdf-password"
                              type={showPdfPassword ? 'text' : 'password'}
                              value={pdfPassword}
                              disabled={exportBusy}
                              onChange={(e) => setPdfPassword(e.target.value)}
                              placeholder={isEn ? 'Enter PDF password' : 'กรอกรหัสผ่านสำหรับเปิดไฟล์ PDF'}
                              autoComplete="new-password"
                              className="w-full min-h-[42px] pl-3.5 pr-11 rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#101714] text-sm text-[#1A2620] dark:text-white focus:outline-none focus:border-[#2F6B4F]"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPdfPassword((v) => !v)}
                              aria-label={
                                showPdfPassword
                                  ? isEn
                                    ? 'Hide password'
                                    : 'ซ่อนรหัสผ่าน'
                                  : isEn
                                  ? 'Show password'
                                  : 'แสดงรหัสผ่าน'
                              }
                              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10"
                            >
                              {showPdfPassword ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="diary-pdf-password-confirm"
                            className="block text-xs font-medium text-[#324039] dark:text-[#C5D1CA] mb-1"
                          >
                            {isEn ? 'Confirm Password' : 'ยืนยันรหัสผ่าน'}
                          </label>
                          <div className="relative">
                            <input
                              id="diary-pdf-password-confirm"
                              type={showPdfPasswordConfirm ? 'text' : 'password'}
                              value={pdfPasswordConfirm}
                              disabled={exportBusy}
                              onChange={(e) => setPdfPasswordConfirm(e.target.value)}
                              placeholder={isEn ? 'Re-enter password' : 'กรอกรหัสผ่านอีกครั้งเพื่อยืนยัน'}
                              autoComplete="new-password"
                              className="w-full min-h-[42px] pl-3.5 pr-11 rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#101714] text-sm text-[#1A2620] dark:text-white focus:outline-none focus:border-[#2F6B4F]"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPdfPasswordConfirm((v) => !v)}
                              aria-label={
                                showPdfPasswordConfirm
                                  ? isEn
                                    ? 'Hide confirm password'
                                    : 'ซ่อนยืนยันรหัสผ่าน'
                                  : isEn
                                  ? 'Show confirm password'
                                  : 'แสดงยืนยันรหัสผ่าน'
                              }
                              className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10"
                            >
                              {showPdfPasswordConfirm ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        {passwordNonAscii ? (
                          <p className="text-xs font-medium text-rose-600 dark:text-rose-400 leading-snug break-words">
                            {isEn
                              ? 'Please use English letters, numbers, or standard symbols only (PDF readers cannot unlock non-ASCII passwords).'
                              : 'กรุณาใช้เฉพาะภาษาอังกฤษ ตัวเลข หรือสัญลักษณ์ทั่วไปเท่านั้น (ตัวอ่าน PDF ไม่รองรับรหัสผ่านภาษาไทย/อีโมจิ)'}
                          </p>
                        ) : passwordTooLong ? (
                          <p className="text-xs font-medium text-rose-600 dark:text-rose-400 leading-snug break-words">
                            {isEn
                              ? 'Password must be 32 characters or fewer.'
                              : 'รหัสผ่านต้องมีความยาวไม่เกิน 32 ตัวอักษร'}
                          </p>
                        ) : passwordMismatch ? (
                          <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                            {isEn ? 'Passwords do not match.' : 'รหัสผ่านทั้งสองช่องไม่ตรงกัน'}
                          </p>
                        ) : passwordEmpty ? (
                          <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                            {isEn
                              ? 'Use English letters, numbers, or symbols (max 32 chars) and confirm below.'
                              : 'ใช้ภาษาอังกฤษ ตัวเลข หรือสัญลักษณ์ (สูงสุด 32 ตัว) และยืนยันให้ตรงกัน'}
                          </p>
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 3. Live PDF Progress Indicator */}
              {pdfProgress && (
                <div className="rounded-2xl bg-[#EEF7F1] dark:bg-[#14261D] border border-[#2F6B4F]/25 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#1F563C] dark:text-[#8CD4AE]">
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span className="leading-snug break-words">
                        {pdfProgress.phase === 'saving'
                          ? isEn
                            ? 'Finalizing PDF file...'
                            : 'กำลังจัดเตรียมไฟล์ PDF...'
                          : isEn
                          ? `Creating page ${pdfProgress.current}/${pdfProgress.total}...`
                          : `กำลังสร้างหน้า ${pdfProgress.current}/${pdfProgress.total}...`}
                      </span>
                    </span>
                    <span className="font-mono-num shrink-0">{progressPct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#2F6B4F] dark:bg-[#7AC49D] transition-all duration-200"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Footer Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={exportBusy}
                  onClick={() => setShowSaveModal(false)}
                  className="min-h-[44px] px-4 rounded-xl border border-black/12 dark:border-white/15 text-xs sm:text-sm font-semibold text-[#5E6B63] dark:text-[#A4B3AA] hover:border-[#2F6B4F] disabled:opacity-50"
                >
                  {isEn ? 'Cancel' : 'ยกเลิก'}
                </button>
                <button
                  type="button"
                  disabled={!canSubmit}
                  onClick={handleConfirmSaveModal}
                  className="flex-1 sm:flex-none min-h-[44px] px-5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 active:scale-[0.99]"
                >
                  {exportBusy ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>
                        {pdfProgress
                          ? isEn
                            ? `Creating ${pdfProgress.current}/${pdfProgress.total}...`
                            : `กำลังสร้าง ${pdfProgress.current}/${pdfProgress.total}...`
                          : isEn
                          ? 'Saving...'
                          : 'กำลังบันทึก...'}
                      </span>
                    </>
                  ) : exportMode === 'png' ? (
                    <>
                      <Download className="w-4 h-4 shrink-0" />
                      <span>{isEn ? 'Save Image (PNG)' : 'บันทึกรูปภาพ (PNG)'}</span>
                    </>
                  ) : (
                    <>
                      <FileText className="w-4 h-4 shrink-0" />
                      <span>
                        {isEn
                          ? `Export PDF (${pdfPageCount} ${pdfPageCount === 1 ? 'page' : 'pages'})`
                          : `ส่งออก PDF (${pdfPageCount} หน้า)`}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
      <ArticleReaderModal
        entry={readingArticle}
        language={language}
        onClose={() => setReadingArticle(null)}
        onEdit={
          onEditEntry
            ? (target) => {
                setReadingArticle(null);
                onEditEntry(target);
              }
            : undefined
        }
        onPreviewImage={onPreviewImage}
      />
    </div>
  );
};
