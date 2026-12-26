import type { AppLanguage, DailyTrackerLog } from '../types/journal';
import { resolveSleepMinutes } from '../services/weatherAndHealth';
import {
  buildDynamicSisterMessage,
  type SisterUserContext,
} from './sisterMessageEngine';

export type { SisterUserContext };

export type EmotionalTone = 'compassion' | 'gentle' | 'momentum';
export type SisterPeriod = 'morning' | 'midday' | 'evening' | 'night' | 'weekend';

export interface AdaptiveToneResult {
  tone: EmotionalTone;
  reason: 'rest-day' | 'low-mood' | 'low-sleep' | 'high-energy' | 'steady';
  labelTh: string;
  labelEn: string;
  accentTextClass: string;
  surfaceClass: string;
}

export interface MindfulNote {
  id: string;
  tone: EmotionalTone;
  pillarTh: string;
  pillarEn: string;
  quoteTh: string;
  quoteEn: string;
  tipTh: string;
  tipEn: string;
}

export interface AdaptiveGreetingPair {
  headline: string;
  subtext: string;
}

const LOW_ENERGY_TAG_PATTERN =
  /เหนื่อย|เครียด|เศร้า|กดดัน|ท้อ|กังวล|หมดไฟ|เพลีย|ง่วง|ปวด|อ่อม|ไม่ไหว|นอยด์|เบื่อ|ร้องไห้|tired|stress|sad|anxious|burnout|overwhelm|exhaust|drain|down|lonely|pain|sick|low/i;

const HIGH_ENERGY_TAG_PATTERN =
  /สดใส|มีความสุข|ภูมิใจ|ตื่นเต้น|มีไฟ|โฟกัส|สบายใจ|ดีใจ|ปัง|อิ่มใจ|happy|proud|excited|focus|energ|great|joy|grateful|calm|good/i;

/**
 * Computes the 1-based Day of Year (1..366) from a YYYY-MM-DD date key
 * so Daily Sister's messages rotate deterministically day-by-day without repeating.
 */
export function getDayOfYear(dateKey: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateKey);
  if (!match) {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    return Math.max(1, Math.floor((now.getTime() - start.getTime()) / 86400000));
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);
  const start = new Date(year, 0, 0);
  const diff = date.getTime() - start.getTime();
  return Math.max(1, Math.floor(diff / 86400000));
}

const PERIOD_ROTATION_OFFSET: Record<SisterPeriod, number> = {
  morning: 0,
  midday: 3,
  evening: 5,
  night: 2,
  weekend: 7,
};

/**
 * Simple deterministic hash from a YYYY-MM-DD key so copy rotates gently day-by-day
 * without flickering across re-renders during the same day.
 */
function hashDateKey(dateKey: string, salt = 0): number {
  let hash = 2166136261 ^ salt;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

/**
 * Detects Daily Sister's emotional tone based on today's Mood Check-in, Mood Tags,
 * Sleep Hours, Rest Day mode, and daily goal momentum.
 */
export function detectAdaptiveEmotionalTone(params: {
  todayLog?: Partial<DailyTrackerLog> | null;
  completedGoalsToday?: number;
  totalActiveGoals?: number;
}): AdaptiveToneResult {
  const { todayLog, completedGoalsToday = 0, totalActiveGoals = 0 } = params;

  const isRestDay = Boolean(todayLog?.restDay);
  const moodScore = todayLog?.moodScore;
  const sleepMinutes = resolveSleepMinutes(todayLog);
  const moodTags = [
    ...(todayLog?.moodTags || []),
    ...(todayLog?.subEmotions || []),
  ];
  const wakeFeeling = todayLog?.wakeFeeling;

  const hasLowEnergyTag = moodTags.some((tag) =>
    /หมดไฟ|กดดัน|รำคาญ|หวั่นใจ|ล้าทางใจ|อ่อนแรง|อยากพักเงียบๆ|หม่นหมอง|เสียใจ|กังวล|โกรธ|อึดอัด|น้อยใจ|โดดเดี่ยว/i.test(
      tag
    ) || LOW_ENERGY_TAG_PATTERN.test(tag)
  );
  const hasHighEnergyTag = moodTags.some((tag) =>
    /เบิกบาน|ภูมิใจ|ตื่นเต้น|มีพลัง|อบอุ่นใจ|มองในแง่ดี|สันติสุข|ผ่อนคลาย|โล่งใจ|เชื่อมั่น|พึงพอใจ/i.test(
      tag
    ) || HIGH_ENERGY_TAG_PATTERN.test(tag)
  );
  const isLowSleep = sleepMinutes !== null && sleepMinutes > 0 && sleepMinutes < 360;
  const isGroggyWake = wakeFeeling === 'groggy';

  // Priority 1: Rest Day -> Self-Compassion & Zero Pressure
  if (isRestDay) {
    return {
      tone: 'compassion',
      reason: 'rest-day',
      labelTh: 'โหมดโอบกอดใจ · วันพักผ่อน',
      labelEn: 'Self-Compassion · Rest Day',
      accentTextClass: 'text-[#2F6B4F] dark:text-[#86CEA6]',
      surfaceClass:
        'bg-[#F2F8F4] dark:bg-[#16241C] border-[#2F6B4F]/25 dark:border-[#7AC49D]/25',
    };
  }

  // Priority 2: User's explicitly selected today's moodScore takes precedence over low-sleep & stale moodTags
  if (typeof moodScore === 'number') {
    if (moodScore <= 2) {
      return {
        tone: 'compassion',
        reason: 'low-mood',
        labelTh: 'โทนโอบกอดใจ · พักให้เบาลงหน่อยนะ',
        labelEn: 'Self-Compassion · Gentle Care',
        accentTextClass: 'text-[#8E5346] dark:text-[#F0B4A6]',
        surfaceClass:
          'bg-[#FDF6F2] dark:bg-[#231B19] border-[#E7CFC4] dark:border-[#6A4A42]/45',
      };
    }
    if (moodScore >= 4) {
      return {
        tone: 'momentum',
        reason: 'high-energy',
        labelTh: 'โทนเสริมพลัง · วันนี้จังหวะดีมาก',
        labelEn: 'Growth Momentum · Bright Energy',
        accentTextClass: 'text-[#2F6B4F] dark:text-[#86CEA6]',
        surfaceClass:
          'bg-[#F2F8F3] dark:bg-[#15241C] border-[#CBE0D2] dark:border-[#2F6B4F]/40',
      };
    }
    // moodScore === 3 (เฉยๆ / Neutral)
    return {
      tone: 'gentle',
      reason: 'steady',
      labelTh: 'โทนเพื่อนข้างกาย · ก้าวเล็กๆ ก็มีความหมาย',
      labelEn: 'Gentle Companion · Small Steps',
      accentTextClass: 'text-[#2F6B4F] dark:text-[#7AC49D]',
      surfaceClass:
        'bg-[#FBF7F0] dark:bg-[#19221D] border-[#E6DDC8] dark:border-white/10',
    };
  }

  // Priority 3 (when today's moodScore is not selected yet): low-energy tags -> Self-Compassion
  if (hasLowEnergyTag) {
    return {
      tone: 'compassion',
      reason: 'low-mood',
      labelTh: 'โทนโอบกอดใจ · พักให้เบาลงหน่อยนะ',
      labelEn: 'Self-Compassion · Gentle Care',
      accentTextClass: 'text-[#8E5346] dark:text-[#F0B4A6]',
      surfaceClass:
        'bg-[#FDF6F2] dark:bg-[#231B19] border-[#E7CFC4] dark:border-[#6A4A42]/45',
    };
  }

  // Priority 4 (when today's moodScore is not selected yet): short sleep (< 6h) or groggy wake -> Self-Compassion
  if (isLowSleep || isGroggyWake) {
    return {
      tone: 'compassion',
      reason: 'low-sleep',
      labelTh: 'โทนดูแลพลังงาน · วันนี้นอนน้อย ค่อยๆ ไปนะ',
      labelEn: 'Low-Sleep Care · Easy Pace',
      accentTextClass: 'text-[#8A5A2B] dark:text-[#EBB986]',
      surfaceClass:
        'bg-[#FCF7EE] dark:bg-[#221D16] border-[#E8D8BE] dark:border-[#6A563B]/45',
    };
  }

  // Priority 5: Upbeat tags or strong completion momentum -> Momentum & Growth
  const strongMomentum =
    totalActiveGoals > 0 &&
    completedGoalsToday > 0 &&
    (completedGoalsToday / totalActiveGoals >= 0.5 || completedGoalsToday >= 2);

  if (hasHighEnergyTag || strongMomentum) {
    return {
      tone: 'momentum',
      reason: 'high-energy',
      labelTh: 'โทนเสริมพลัง · วันนี้จังหวะดีมาก',
      labelEn: 'Growth Momentum · Bright Energy',
      accentTextClass: 'text-[#2F6B4F] dark:text-[#86CEA6]',
      surfaceClass:
        'bg-[#F2F8F3] dark:bg-[#15241C] border-[#CBE0D2] dark:border-[#2F6B4F]/40',
    };
  }

  // Default: Steady / Neutral day -> Gentle Nudge & Micro-Habits
  return {
    tone: 'gentle',
    reason: 'steady',
    labelTh: 'โทนเพื่อนข้างกาย · ก้าวเล็กๆ ก็มีความหมาย',
    labelEn: 'Gentle Companion · Small Steps',
    accentTextClass: 'text-[#2F6B4F] dark:text-[#7AC49D]',
    surfaceClass:
      'bg-[#FBF7F0] dark:bg-[#19221D] border-[#E6DDC8] dark:border-white/10',
  };
}

const ADAPTIVE_GREETINGS: Record<
  SisterPeriod,
  Record<EmotionalTone, Array<{ th: AdaptiveGreetingPair; en: AdaptiveGreetingPair }>>
> = {
  morning: {
    compassion: [
      {
        th: {
          headline: 'เช้านี้พลังน้อยก็ไม่เป็นไรนะ แค่หายใจลึกๆ แล้วใจดีกับตัวเองก็เก่งมากแล้ว',
          subtext: 'วันไหนแบตเหลือแค่ 20% แล้วใช้มันอย่างอ่อนโยน นั่นคือเธอทำเต็มที่ 100% ของวันนั้นแล้วนะ ไม่ต้องกดดันเลย',
        },
        en: {
          headline: 'Low battery this morning? Take a gentle breath — kindness counts.',
          subtext: 'When you only have 20% energy and move gently, you have already given 100% for today. Zero pressure.',
        },
      },
      {
        th: {
          headline: 'อรุณสวัสดิ์นะคนเก่ง เช้านี้ค่อยๆ ขยับในจังหวะที่ร่างกายไหวก็พอแล้ว',
          subtext: 'จิบน้ำอุ่นสักแก้ว ยืดไหล่เบาๆ แล้วเลือกดูแลแค่เรื่องที่สบายใจที่สุดก็เพียงพอสำหรับเช้านี้ค่ะ',
        },
        en: {
          headline: 'Good morning. Move softly at the pace your body allows today.',
          subtext: 'Take a sip of warm water, drop your shoulders, and choose only what feels gentle this morning.',
        },
      },
      {
        th: {
          headline: 'ตื่นมาแล้วยังรู้สึกหนักใจอยู่ไหม? พี่อยู่ตรงนี้ ไม่ต้องรีบเก่งตั้งแต่เช้านะ',
          subtext: 'ลดรายการวันนี้ให้เหลือแค่สิ่งที่จำเป็นจริงๆ ก็พอ เรื่องไหนรอได้ฝากไว้ก่อนได้เลยค่ะ',
        },
        en: {
          headline: 'Woke up feeling heavy? I am right here — no need to rush into high gear.',
          subtext: 'Trim today down to only what truly matters; anything else can patiently wait.',
        },
      },
      {
        th: {
          headline: 'เช้านี้กอดตัวเองเบาๆ หนึ่งทีนะ แค่ลุกขึ้นมาต้อนรับวันใหม่ได้ก็เก่งที่สุดแล้ว',
          subtext: 'ถ้าหัวใจยังล้า ลองพักเงียบๆ สัก 5 นาทีกับเครื่องดื่มอุ่นๆ ก่อนเริ่มวันดูนะ',
        },
        en: {
          headline: 'Give yourself a gentle morning hug — simply getting up today already counts.',
          subtext: 'If your heart still feels tired, take 5 quiet minutes with a warm drink before starting.',
        },
      },
      {
        th: {
          headline: 'วันไหนที่ตื่นมาแล้วเหนื่อยล้า อนุญาตให้ตัวเองเดินช้าลงครึ่งจังหวะได้เลยนะ',
          subtext: 'ไม่ต้องวิ่งแข่งกับใครเลย วันนี้ขอแค่ดูแลหัวใจและร่างกายให้ผ่านไปอย่างอ่อนโยนก็พอ',
        },
        en: {
          headline: 'On tired mornings, give yourself permission to move at half speed today.',
          subtext: 'You are not racing anyone — gently caring for your body and heart is enough.',
        },
      },
      {
        th: {
          headline: 'สวัสดีตอนเช้านะ ถ้าวันนี้รู้สึกเครียด ลองวางความคาดหวังหนักๆ ลงสักครึ่งหนึ่งนะ',
          subtext: 'ค่อยๆ หายใจเข้าลึกๆ เป่าออกช้าๆ แล้วเลือกทำแค่เรื่องเดียวที่ง่ายที่สุดก่อนค่ะ',
        },
        en: {
          headline: 'Good morning. If stress is visiting, set half of your expectations down today.',
          subtext: 'Take a slow breath out and pick just the easiest tiny thing to begin with.',
        },
      },
      {
        th: {
          headline: 'เช้านี้ท้องฟ้าไม่เร่งเธอ พี่สาวก็ไม่เร่งเธอนะ ค่อยๆ ตื่นทีละนิดได้เลย',
          subtext: 'ถ้ารู้สึกไม่ไหวจริงๆ เปิดโหมดวันนี้ขอพักใจได้เสมอนะ น้องแมวเข้าใจและรออยู่ข้างๆ',
        },
        en: {
          headline: 'Neither the sky nor I are rushing you this morning — wake up at your own rhythm.',
          subtext: 'If today feels too heavy, Rest Day mode is always open — your cats will happily nap beside you.',
        },
      },
      {
        th: {
          headline: 'ถึงเมื่อคืนจะพักไม่เต็มอิ่ม แต่เช้านี้เธอมีสิทธิ์เลือกความสบายใจให้ตัวเองนะ',
          subtext: 'จิบน้ำเยอะๆ พักสายตาเป็นระยะ และอย่าลืมชมตัวเองในทุกเรื่องเล็กๆ ที่ผ่านไปได้ค่ะ',
        },
        en: {
          headline: 'Even after a short night, you still deserve a calm, pressure-free morning.',
          subtext: 'Stay hydrated, rest your eyes often, and give yourself credit for every small moment.',
        },
      },
    ],
    gentle: [
      {
        th: {
          headline: 'อรุณสวัสดิ์นะ วันธรรมดาแบบนี้แหละเหมาะดูแลตัวเองทีละก้าวเล็กๆ',
          subtext: 'เริ่มจากก้าวที่ง่ายที่สุดสัก 1 อย่างดูก่อนนะ ความสม่ำเสมอที่ไม่หวือหวานี่แหละที่พาเราไปไกลได้จริง',
        },
        en: {
          headline: 'Good morning! Take care of yourself one tiny step at a time today.',
          subtext: 'Quiet consistency on ordinary days carries you further than bursts of perfection. Start with one easy step.',
        },
      },
      {
        th: {
          headline: 'สวัสดีตอนเช้านะ วันนี้ไม่ต้องเป๊ะทุกอย่าง แค่เริ่มจากสิ่งเล็กๆ ที่สบายใจก็พอ',
          subtext: 'เช็กสภาพอากาศกับตารางวันนี้เบาๆ แล้วเลือกโฟกัสแค่ 1–2 เรื่องสำคัญกันนะ',
        },
        en: {
          headline: 'Good morning! One thoughtful micro-step sets a calm rhythm for today.',
          subtext: 'Glance at today’s weather and schedule, then pick just 1–2 gentle priorities.',
        },
      },
      {
        th: {
          headline: 'เช้าวันใหม่มาถึงแล้ว ลองเปิดหน้าต่างรับอากาศแล้วจิบน้ำอุ่นสักแก้วนะ',
          subtext: 'แวะเปิดไพ่ทาโรต์หรือดูสีมงคลเติมความอุ่นใจเล็กๆ ก่อนออกไปลุยงานก็ได้เลยค่ะ',
        },
        en: {
          headline: 'A fresh morning is here — let in some light and start with a glass of water.',
          subtext: 'Draw a quick tarot card or peek at today’s lucky color for a cozy morning spark.',
        },
      },
      {
        th: {
          headline: 'ตื่นเช้ามาเจอกันอีกวันแล้วนะ วันนี้พี่สาวเตรียมสรุปเรื่องสำคัญไว้ให้เรียบร้อยแล้ว',
          subtext: 'ลองดูนัดหมายและงานหลักสั้นๆ ตรงนี้ จะได้เริ่มวันด้วยหัวที่โล่งและไม่ตกหล่นค่ะ',
        },
        en: {
          headline: 'Lovely to see you this morning! I gathered a quick glance of your day below.',
          subtext: 'Check your key events and priorities here so you can begin with a clear head.',
        },
      },
      {
        th: {
          headline: 'สวัสดีตอนเช้าคนเก่ง ขอให้วันนี้เป็นวันสบายๆ ที่มีจังหวะพอดีกับใจเธอนะ',
          subtext: 'ค่อยๆ วางแผนเบาๆ ไม่ต้องอัดแน่นจนเกินไป เหลือพื้นที่ไว้ให้ตัวเองได้หายใจด้วยนะ',
        },
        en: {
          headline: 'Good morning! Wishing you a steady day that flows at a comfortable pace.',
          subtext: 'Keep your plan light and leave generous breathing room between tasks.',
        },
      },
      {
        th: {
          headline: 'เช้านี้ลองตั้งใจดีๆ ให้ตัวเองสัก 1 เรื่องสิ แล้วค่อยๆ ประคองมันไปด้วยกันนะ',
          subtext: 'ไม่ต้องเห็นปลายทางครบทุกขั้น แค่รู้ว่าเช้านี้จะเริ่มจากอะไรก็ยอดเยี่ยมแล้วค่ะ',
        },
        en: {
          headline: 'Pick one gentle intention for yourself this morning, and let us walk it together.',
          subtext: 'You never need the whole staircase — just the one calm step in front of you.',
        },
      },
      {
        th: {
          headline: 'แสงเช้าอ่อนๆ มาทักทายแล้ว วันนี้ขอให้มีเรื่องน่ารักเล็กๆ เกิดขึ้นกับเธอนะ',
          subtext: 'ก่อนเริ่มงาน ลองเช็กการนอนและบันทึกความรู้สึกตอนตื่นไว้สักนิด พี่สาวจะได้ดูแลได้ตรงใจขึ้น',
        },
        en: {
          headline: 'Soft morning light is here — hoping tiny pleasant surprises find you today.',
          subtext: 'Log how you woke up so I can keep the rest of your day feeling just right.',
        },
      },
      {
        th: {
          headline: 'พร้อมเริ่มวันใหม่แบบไม่เร่งรีบหรือยัง? พี่สาวกับน้องแมวส่งกำลังใจให้แต่เช้าเลย',
          subtext: 'จิบกาแฟหรือชาที่ชอบ เช็กนัดสำคัญวันนี้ แล้วค่อยๆ ก้าวไปทีละเรื่องอย่างมั่นคงนะ',
        },
        en: {
          headline: 'Ready for an unhurried start? Your cats and I are cheering for you this morning.',
          subtext: 'Enjoy your favorite drink, peek at your agenda, and take today one calm step at a time.',
        },
      },
    ],
    momentum: [
      {
        th: {
          headline: 'อรุณสวัสดิ์! เช้านี้พลังใจสดใสมาก ใช้จังหวะนี้ดูแลเป้าหมายสำคัญนะ',
          subtext: 'พอจัดการเรื่องหลักเสร็จแล้ว อย่าลืมชื่นชมตัวเองและให้รางวัลเล็กๆ ที่เธอชอบด้วยนะคนเก่ง',
        },
        en: {
          headline: 'Good morning! Ride this bright focus on what matters most today.',
          subtext: 'Celebrate your effort along the way and save a small reward for yourself later.',
        },
      },
      {
        th: {
          headline: 'เช้านี้พร้อมเปล่งประกายแล้วนะ ทุกก้าวเล็กๆ พาเธอใกล้เป้าหมายขึ้นอีกขั้น',
          subtext: 'เลือกงานชิ้นสำคัญที่สุดมาจัดการตอนหัวโล่งๆ แล้วช่วงบ่ายจะเบาขึ้นเยอะเลยค่ะ',
        },
        en: {
          headline: 'Glowing with bright momentum today! Every small step truly adds up.',
          subtext: 'Channel this clear morning mind into your top priority so your afternoon feels breezy.',
        },
      },
      {
        th: {
          headline: 'พลังบวกมาเต็มแต่เช้าเลย! ขอให้วันนี้ไหลลื่นและสนุกกับสิ่งที่ทำนะ',
          subtext: 'แวะเปิดไพ่หรือเช็กสีมงคลเพิ่มความปังอีกนิด แล้วลุยเรื่องที่ตั้งใจไว้ได้เลย',
        },
        en: {
          headline: 'Such radiant morning energy! Wishing you smooth flow and joyful focus today.',
          subtext: 'Pull a quick morning card or check your lucky colors, then dive right in.',
        },
      },
      {
        th: {
          headline: 'ใจฟูตั้งแต่เช้าแบบนี้ น่ารักมากเลยคนเก่ง มาต่อยอดความรู้สึกดีๆ กันเถอะ',
          subtext: 'จัดลำดับเรื่องสำคัญ 1–2 อย่างในสรุปเช้านี้ แล้วเก็บชัยชนะแรกของวันแบบสบายๆ นะ',
        },
        en: {
          headline: 'Love seeing your heart this bright early on — let us build on this spark!',
          subtext: 'Pick 1–2 top wins from your morning summary and claim your first victory smoothly.',
        },
      },
      {
        th: {
          headline: 'สวัสดีตอนเช้านะ อารมณ์ดีๆ แบบนี้คือเชื้อเพลิงชั้นเยี่ยมของทั้งวันเลย',
          subtext: 'ระหว่างที่ไฟกำลังดี อย่าลืมจิบน้ำและพักหายใจเป็นระยะ พลังดีๆ จะได้อยู่ถึงเย็นนะ',
        },
        en: {
          headline: 'Good morning! A happy heart is the finest fuel for a meaningful day.',
          subtext: 'Weave in quick water breaks while your focus is high so this energy lasts till evening.',
        },
      },
      {
        th: {
          headline: 'เช้านี้ท้องฟ้าเป็นใจ แววตาเธอก็สดใสมาก พร้อมสร้างเรื่องดีๆ แล้วใช่ไหม?',
          subtext: 'ทำสิ่งที่สำคัญกับตัวเองก่อนเลย แล้วอย่าลืมแบ่งความสดใสให้น้องแมวในบ้านด้วยนะ',
        },
        en: {
          headline: 'Clear skies and bright spirits — ready to make something lovely out of today?',
          subtext: 'Tackle what matters most first, and share a little cheer with your cats too.',
        },
      },
      {
        th: {
          headline: 'จังหวะชีวิตช่วงนี้กำลังสวยเลยนะคนเก่ง เช้านี้เริ่มแบบมั่นใจแต่ไม่กดดันกัน',
          subtext: 'ทุกคำสัญญาเล็กๆ ที่เธอทำให้ตัวเองกำลังสร้างความภูมิใจที่อบอุ่นมากเลยค่ะ',
        },
        en: {
          headline: 'Your rhythm is looking wonderful lately — start today confident and unhurried.',
          subtext: 'Every small promise you keep is building warm, lasting pride from within.',
        },
      },
      {
        th: {
          headline: 'อรุณสวัสดิ์คนเก่ง! วันนี้ใจสบายและพร้อมมาก ลองตั้งเป้าเล็กๆ ที่ทำแล้วจะยิ้มกว้างดูนะ',
          subtext: 'เปิดดูตารางเช้านี้แล้วเริ่มจากก้าวแรกที่สนุกที่สุดได้เลย พี่สาวเอาใจช่วยเต็มที่ค่ะ',
        },
        en: {
          headline: 'Good morning! With a calm, upbeat heart, pick one goal that will make you smile.',
          subtext: 'Check your morning wrap-up and jump into the step you are most excited about.',
        },
      },
    ],
  },
  midday: {
    compassion: [
      {
        th: {
          headline: 'ผ่านมาครึ่งวันแล้ว เก่งมากนะ ถ้าเริ่มล้า แวะพักสายตาสัก 3 นาทีก่อนนะ',
          subtext: 'ไม่จำเป็นต้องเก่งตลอดทุกชั่วโมง แค่ใจดีกับตัวเองตอนที่เหนื่อยก็เป็นความเข้มแข็งที่น่ารักมากแล้ว',
        },
        en: {
          headline: 'Halfway through the day — great job. Take a 3-minute breather if tired.',
          subtext: 'You do not have to be strong every hour — kindness toward a tired self is quiet strength.',
        },
      },
      {
        th: {
          headline: 'ช่วงบ่ายถ้าหัวตื้อ แวะหายใจลึกๆ ดื่มน้ำสักอึกนะ เรื่องไม่ด่วนรอได้',
          subtext: 'ถ้ามีเรื่องกวนใจหรือรายจ่ายที่ไม่อยากจำไว้ในหัว ฝากพี่สาวช่วยจดเก็บตรงนี้แทนได้เลยนะ',
        },
        en: {
          headline: 'Mind feeling foggy? Pause for a slow breath and a cool sip of water.',
          subtext: 'Offload any thoughts, meals, or quick expenses here so your mind does not have to hold them.',
        },
      },
      {
        th: {
          headline: 'พักเที่ยงแล้ว อย่าลืมกินข้าวให้อิ่มนะคนเก่ง งานหนักแค่ไหนท้องก็ต้องอุ่นก่อน',
          subtext: 'วางหน้าจอลงสักครู่ ปล่อยให้สมองได้พักจริงๆ แล้วช่วงบ่ายค่อยประคองไปทีละนิดนะ',
        },
        en: {
          headline: 'Midday check-in: please feed yourself well — work can wait while you eat.',
          subtext: 'Step away from screens for a bit so your mind can truly exhale before the afternoon.',
        },
      },
      {
        th: {
          headline: 'ครึ่งวันแรกอาจจะมีเรื่องให้หนักใจบ้าง ไม่เป็นไรนะ เธอรับมือได้ดีที่สุดเท่าที่ไหวแล้ว',
          subtext: 'ช่วงบ่ายลดสปีดลงหน่อย เลือกทำเฉพาะเรื่องที่จำเป็นจริงๆ แล้วที่เหลือค่อยว่ากันค่ะ',
        },
        en: {
          headline: 'If the morning felt rough, take heart — you handled it as best as you could.',
          subtext: 'Lower the afternoon speed to essentials only and give yourself grace.',
        },
      },
      {
        th: {
          headline: 'ไหล่ตึงอยู่หรือเปล่า? ลองปล่อยไหล่ลง ขยับคอเบาๆ แล้วดื่มน้ำเย็นสักแก้วนะ',
          subtext: 'พักสั้นๆ 5 นาทีไม่ทำให้เสียเวลา แต่มันช่วยคืนความอ่อนโยนให้หัวใจได้เยอะเลยนะ',
        },
        en: {
          headline: 'Shoulders creeping up? Drop them, roll your neck gently, and sip some water.',
          subtext: 'A 5-minute pause never wastes time — it brings softness right back to your afternoon.',
        },
      },
      {
        th: {
          headline: 'ตอนบ่ายพลังมักจะตกเป็นธรรมดานะ ไม่ใช่ความผิดเธอเลยที่เริ่มง่วงหรือล้า',
          subtext: 'ถ้าวันนี้เหนื่อยเกินไปจริงๆ กดพักใจได้เลยนะ พี่สาวคอยดูแลทุกอย่างแทนให้เอง',
        },
        en: {
          headline: 'An afternoon energy dip is completely natural — never blame yourself for feeling tired.',
          subtext: 'If today is too draining, you can turn on Rest Day anytime and let me hold the rest.',
        },
      },
      {
        th: {
          headline: 'แวะมาส่งกอดกลางวันนะ เธอผ่านมาได้ครึ่งทางแล้ว อีกครึ่งเดียวก็จะได้พักแล้วค่ะ',
          subtext: 'เช็กนัดช่วงบ่ายสั้นๆ แล้วค่อยๆ เดินทีละขั้นแบบไม่ต้องแบกทุกอย่างไว้พร้อมกันนะ',
        },
        en: {
          headline: 'Sending a midday hug — you are already halfway there, and evening rest is ahead.',
          subtext: 'Glance at any afternoon appointments and take them one calm step at a time.',
        },
      },
      {
        th: {
          headline: 'ถ้ากลางวันนี้เครียดจนใจเต้นเร็ว ลองหลับตาแล้วหายใจออกยาวๆ 3 ครั้งพร้อมพี่นะ',
          subtext: 'มีเรื่องอะไรติดค้างในหัวจดลงโน้ตสั้นๆ ตรงนี้ได้เลย พอเทลงกระดาษแล้วใจจะเบาขึ้นมาก',
        },
        en: {
          headline: 'If midday stress speeds your pulse, close your eyes for 3 slow exhales with me.',
          subtext: 'Drop whatever is swirling in your head into a quick note here to lighten the load.',
        },
      },
    ],
    gentle: [
      {
        th: {
          headline: 'กลางวันเป็นยังไงบ้าง? แวะยืดเส้น ดื่มน้ำ แล้วค่อยไปต่อแบบสบายใจนะ',
          subtext: 'มีรายจ่าย มื้ออร่อย หรือไอเดียแวบเข้ามา ฝากจดไว้ตรงนี้ได้ทันที จะได้ไม่ลืมตอนเย็นค่ะ',
        },
        en: {
          headline: 'How is midday flowing? Stretch, sip water, and take one easy step.',
          subtext: 'Drop any quick expenses, meals, or stray ideas here so your mind stays uncluttered.',
        },
      },
      {
        th: {
          headline: 'แวะมาอยู่เป็นเพื่อนช่วงบ่ายนะ มีอะไรในหัวฝากจดไว้ตรงนี้ได้เลย',
          subtext: 'ทีละนิดแต่ต่อเนื่องคือสูตรลับของใจที่ไม่หมดไฟนะคนเก่ง เช็กนัดช่วงบ่ายสักนิดก่อนลุยต่อนะ',
        },
        en: {
          headline: 'Keeping you company this afternoon — jot any quick thoughts right here.',
          subtext: 'Steady, sustainable steps beat rushing every time. Peek at your afternoon schedule below.',
        },
      },
      {
        th: {
          headline: 'เที่ยงนี้ทานอะไรอร่อยๆ แล้วหรือยัง? เติมพลังให้ท้องแล้วค่อยไปต่อนะ',
          subtext: 'บันทึกมื้ออาหารหรือค่าใช้จ่ายกลางวันไว้สัก 10 วิ จะได้ไม่ต้องมานั่งนึกย้อนตอนดึกค่ะ',
        },
        en: {
          headline: 'Had something tasty for lunch yet? Refuel first before jumping back in.',
          subtext: 'Taking 10 seconds to log your meal or lunch spend now saves you thinking tonight.',
        },
      },
      {
        th: {
          headline: 'ครึ่งวันแรกผ่านไปไวจัง ลองเช็กดูว่าช่วงบ่ายมีนัดหรือเรื่องไหนที่ต้องเตรียมตัวไหมนะ',
          subtext: 'ทำไปทีละเรื่องอย่างใจเย็น ไม่ต้องรีบกวาดทุกอย่างให้เสร็จในชั่วโมงเดียวค่ะ',
        },
        en: {
          headline: 'The morning flew by! Check if any afternoon appointments need a quick prep.',
          subtext: 'Take one item at a time — no need to squeeze everything into a single hour.',
        },
      },
      {
        th: {
          headline: 'พักสายตาจากจอสักครู่แล้วมองออกไปไกลๆ นะ ดวงตาจะได้ไม่ล้าช่วงบ่าย',
          subtext: 'ถ้ามีงานหรือไอเดียใหม่ผุดขึ้นมากลางวัน กดปุ่มจดด่วนด้านล่างเก็บไว้ได้เลยค่ะ',
        },
        en: {
          headline: 'Look away from your screen for 20 seconds to give your eyes an afternoon break.',
          subtext: 'Whenever a new thought or errand pops up, tap a quick-log button below to park it safely.',
        },
      },
      {
        th: {
          headline: 'สวัสดีตอนกลางวันนะ วันนี้จังหวะกำลังโอเคเลย ค่อยๆ ประคองไปถึงเย็นกัน',
          subtext: 'อย่าลืมดื่มน้ำเพิ่มอีกสักแก้วนะ สมองสดชื่นขึ้นเยอะเลยเวลาไม่ขาดน้ำ',
        },
        en: {
          headline: 'Happy midday! Your pace looks calm and steady — let us glide into the afternoon.',
          subtext: 'Grab another glass of water; staying hydrated keeps your afternoon focus effortless.',
        },
      },
      {
        th: {
          headline: 'แวะเช็กอินกลางวันกับพี่สาวหน่อย เช้านี้ผ่านไปราบรื่นดีไหมคะ?',
          subtext: 'ไม่ว่าจะทำเสร็จไปกี่อย่าง แค่เธอค่อยๆ ดูแลวันนี้ด้วยความตั้งใจก็ดีมากแล้วค่ะ',
        },
        en: {
          headline: 'Quick midday check-in with me — how did your morning treat you?',
          subtext: 'Regardless of how many boxes got ticked, showing up steadily is already plenty.',
        },
      },
      {
        th: {
          headline: 'ช่วงบ่ายเหมาะเก็บงานเล็กๆ ทีละชิ้นนะ จะได้รู้สึกเบาและไหลลื่นขึ้น',
          subtext: 'จดมื้ออาหาร รายจ่าย หรือโน้ตสั้นๆ ตรงนี้ได้เลย พี่สาวจัดระเบียบเก็บให้เรียบร้อย',
        },
        en: {
          headline: 'Afternoons are great for clearing light items one by one to keep momentum smooth.',
          subtext: 'Log meals, expenses, or quick notes below and I will keep everything neatly tucked away.',
        },
      },
    ],
    momentum: [
      {
        th: {
          headline: 'พลังใจวันนี้ยอดเยี่ยมมาก! ช่วงบ่ายกำลังลื่นไหล อย่าลืมแวะดื่มน้ำด้วยนะ',
          subtext: 'ใช้จังหวะที่โฟกัสดีแบบนี้จัดการเรื่องสำคัญให้เสร็จ แล้วตอนเย็นจะได้พักแบบสบายใจสุดๆ',
        },
        en: {
          headline: 'Wonderful momentum today! Enjoy this flow and take a quick water break.',
          subtext: 'Ride this clear focus through your afternoon so you can unwind completely tonight.',
        },
      },
      {
        th: {
          headline: 'ครึ่งวันแรกทำได้ดีมากเลยคนเก่ง มาเก็บจังหวะดีๆ ช่วงบ่ายต่อแบบสบายใจนะ',
          subtext: 'ความสำเร็จเล็กๆ ที่เธอเก็บไว้ระหว่างวันนี่แหละคือเชื้อเพลิงที่ดีที่สุดของความมั่นใจ',
        },
        en: {
          headline: 'Strong first half! Keep this smooth, unhurried rhythm going this afternoon.',
          subtext: 'Every small win you collect today quietly builds lasting confidence in yourself.',
        },
      },
      {
        th: {
          headline: 'วันนี้ไฟกำลังสวยเลยนะ! แวะเติมมื้ออร่อยให้ร่างกายแล้วค่อยลุยช่วงบ่ายต่อกัน',
          subtext: 'ถ้ามีไอเดียดีๆ แวบเข้ามาระหว่างที่หัวแล่น รีบจดเก็บไว้ตรงนี้เลยนะคนเก่ง',
        },
        en: {
          headline: 'Your spark is shining bright today! Fuel up with a good lunch before diving back in.',
          subtext: 'If a bright idea strikes while you are in flow, capture it with one tap below.',
        },
      },
      {
        th: {
          headline: 'อารมณ์สดใสแบบนี้ ช่วงบ่ายต้องสนุกและราบรื่นแน่ๆ พี่สาวแอบปลื้มแทนเลย',
          subtext: 'เช็กนัดหมายช่วงบ่ายไว้ให้พร้อม แล้วปล่อยให้พลังดีๆ พาเธอผ่านไปอย่างเบาสบายนะ',
        },
        en: {
          headline: 'With spirits this bright, your afternoon is bound to flow smoothly!',
          subtext: 'Glance at any upcoming appointments and cruise through them with ease.',
        },
      },
      {
        th: {
          headline: 'สวัสดีตอนบ่ายคนเก่ง! เห็นเธอมีพลังใจดีแบบนี้พี่สาวก็ใจฟูไปด้วยเลย',
          subtext: 'เก็บงานหลักเสร็จเมื่อไหร่ อย่าลืมให้รางวัลตัวเองด้วยเครื่องดื่มแก้วโปรดสักแก้วนะ',
        },
        en: {
          headline: 'Good afternoon! Seeing your upbeat energy makes my day brighter too.',
          subtext: 'Once you wrap your key afternoon task, treat yourself to your favorite drink.',
        },
      },
      {
        th: {
          headline: 'จังหวะกำลังเป๊ะมาก! ระหว่างที่โฟกัสเพลินๆ อย่าลืมยืดไหล่คลายเส้นสักนาทีนะ',
          subtext: 'ดูแลร่างกายควบคู่ไปกับงาน จะได้รักษาพลังบวกดีๆ แบบนี้ไว้ได้ยาวๆ เลยค่ะ',
        },
        en: {
          headline: 'You are in a wonderful groove! Slip in a 1-minute stretch while you ride the wave.',
          subtext: 'Pairing brief breaks with strong focus keeps your joyful energy steady all day.',
        },
      },
      {
        th: {
          headline: 'ครึ่งวันหลังมาต่อยอดความปังกันเถอะ! แวะจดมื้อกลางวันกับรายจ่ายให้ครบไวๆ นะ',
          subtext: 'พอทุกอย่างเป็นระเบียบตั้งแต่บ่าย เย็นนี้เธอจะมีเวลาว่างทำสิ่งที่รักเพิ่มขึ้นอีกเยอะเลย',
        },
        en: {
          headline: 'Let us carry this great energy into the second half! Quick-log lunch or spending below.',
          subtext: 'Keeping things tidy at midday frees up more joyful, guilt-free time tonight.',
        },
      },
      {
        th: {
          headline: 'ยิ้มให้ตัวเองกลางวันสักทีนะ เธอกำลังดูแลวันนี้ได้อย่างน่ารักและมั่นคงมากเลย',
          subtext: 'ลุยต่ออีกนิดแบบสบายใจ แล้วเจอกันตอนเย็นพร้อมความภูมิใจเต็มกระเป๋านะคะ',
        },
        en: {
          headline: 'Give yourself a proud midday smile — you are tending to today with lovely grace.',
          subtext: 'Keep cruising gently and meet me this evening with a pocket full of wins.',
        },
      },
    ],
  },
  evening: {
    compassion: [
      {
        th: {
          headline: 'วันนี้เหนื่อยหน่อยใช่ไหม? ขอบคุณที่อดทนนะ ตอนนี้วางความกังวลลงได้แล้ว',
          subtext: 'งานไหนที่ยังทำไม่ทันวันนี้ไม่ใช่ความผิดเลย แค่เลื่อนไปพรุ่งนี้เบาๆ แล้วกลับไปพักกายพักใจกันนะ',
        },
        en: {
          headline: 'Today asked a lot of you. Thank you for showing up — set it down now.',
          subtext: 'Unfinished tasks are not failures; they are simply tomorrow’s turn. Park them gently and unwind.',
        },
      },
      {
        th: {
          headline: 'พลังเหลือ 20% แล้วประคองมาถึงเย็น นั่นคือทำเต็มที่ 100% แล้วนะคนเก่ง',
          subtext: 'ปล่อยวางเรื่องงานไว้ตรงนี้ได้เลย เย็นนี้ขอให้เป็นเวลาของการพักผ่อนอย่างแท้จริงค่ะ',
        },
        en: {
          headline: 'Carrying yourself to evening on 20% energy still counts as giving 100% today.',
          subtext: 'Hand leftover items over to tomorrow with zero guilt and claim a peaceful evening.',
        },
      },
      {
        th: {
          headline: 'เลิกงานแล้ว วางทุกเรื่องหนักๆ ไว้หน้าประตูนะ เย็นนี้กลับมากอดตัวเองให้อุ่นใจดีกว่า',
          subtext: 'อาบน้ำอุ่นๆ กินของอร่อยที่ชอบ และอย่าลืมชมตัวเองที่ผ่านวันเหนื่อยๆ นี้มาได้นะ',
        },
        en: {
          headline: 'Leave heavy worries at the door — tonight is for warming up your own heart.',
          subtext: 'Take a warm shower, eat something comforting, and thank yourself for making it through.',
        },
      },
      {
        th: {
          headline: 'วันนี้ใจล้ามากเลยใช่ไหมคนเก่ง ไม่ต้องรีบสะสางทุกอย่างให้หมดคืนนี้นะ',
          subtext: 'ถ้ามีของต้องซื้อหรืองานพรุ่งนี้ ฝากจดไว้สั้นๆ ด้านล่าง แล้วรีบไปพักให้สบายเลยค่ะ',
        },
        en: {
          headline: 'Feeling drained tonight? There is zero need to solve everything before bedtime.',
          subtext: 'Jot tomorrow’s task or a quick shopping item below so your brain can finally clock out.',
        },
      },
      {
        th: {
          headline: 'เย็นนี้ให้รางวัลตัวเองด้วยการไม่ต้องทำอะไรเร่งรีบเลยนะ แค่นั่งเฉยๆ ก็โอเคมาก',
          subtext: 'หายใจออกช้าๆ ปล่อยความตึงเครียดของทั้งวันให้ละลายไปกับแสงเย็นนะคนเก่ง',
        },
        en: {
          headline: 'Reward yourself with an unhurried evening — doing nothing at all is completely fine.',
          subtext: 'Exhale slowly and let the day’s tension melt away with the sunset.',
        },
      },
      {
        th: {
          headline: 'กอดปลอบใจตอนเย็นนะ ไม่ว่าวันนี้จะเจอเรื่องไม่น่ารักอะไรมา มันจบลงตรงนี้แล้ว',
          subtext: 'ดูแลมื้อเย็นเบาๆ ดื่มน้ำอุ่น แล้วปล่อยให้ช่วงค่ำเป็นพื้นที่ปลอดภัยของเธอนะคะ',
        },
        en: {
          headline: 'Sending an evening hug — whatever felt rough today ends right here.',
          subtext: 'Nourish yourself with a gentle dinner and let tonight be your quiet sanctuary.',
        },
      },
      {
        th: {
          headline: 'ขอบคุณร่างกายและหัวใจที่สู้มาด้วยกันจนถึงเย็นนี้นะ ถึงเวลาพักแล้วค่ะ',
          subtext: 'งานค้างฝากไว้กับพรุ่งนี้ได้เลย พี่สาวเก็บให้เรียบร้อยไม่มีทางหล่นหายแน่นอน',
        },
        en: {
          headline: 'Thank your body and heart for carrying you all the way to evening — time to rest.',
          subtext: 'Tomorrow can hold any leftover tasks safely while you recharge tonight.',
        },
      },
      {
        th: {
          headline: 'เหนื่อยมากก็พักได้เลยนะ ถ้าอยากให้พรุ่งนี้เบาขึ้น แค่จดไว้ 1 บรรทัดแล้วปิดโหมดงานเลย',
          subtext: 'ไม่ต้องคิดวนซ้ำแล้วนะ เธอทำดีที่สุดสำหรับวันนี้แล้วจริงๆ ค่ะ',
        },
        en: {
          headline: 'If you are exhausted, drop one line for tomorrow and switch off completely.',
          subtext: 'Stop replaying the day — you truly did your best today.',
        },
      },
    ],
    gentle: [
      {
        th: {
          headline: 'เก่งมากที่ผ่านวันนี้มาได้นะ มาปิดโหมดทำงานแล้วเตรียมพักผ่อนกัน',
          subtext: 'จดงานพรุ่งนี้หรือของที่ต้องซื้อเก็บไว้สั้นๆ สมองจะได้วางใจว่าไม่มีอะไรตกหล่นค่ะ',
        },
        en: {
          headline: 'Well done getting through today! Let us gently close out your work mode.',
          subtext: 'Park tomorrow’s tasks or shopping items below so your mind can relax completely.',
        },
      },
      {
        th: {
          headline: 'เย็นนี้ค่อยๆ ผ่อนจังหวะลงนะ อะไรที่ยังค้างฝากไว้กับพรุ่งนี้ได้เลย',
          subtext: 'การรู้ว่าควรหยุดพักเมื่อไหร่ ก็เป็นทักษะสำคัญของการดูแลตัวเองอย่างยั่งยืนนะ',
        },
        en: {
          headline: 'Ease into evening. Celebrate what you did and hand the rest to tomorrow.',
          subtext: 'Knowing when to close the day is one of the kindest habits you can practice.',
        },
      },
      {
        th: {
          headline: 'ท้องฟ้าเริ่มเปลี่ยนสีแล้ว ถึงเวลาเปลี่ยนโหมดจากทำเพื่อคนอื่น มาดูแลตัวเองบ้างนะ',
          subtext: 'แวะเช็กของเข้าบ้านที่ต้องซื้อ หรือวางแผนเบาๆ สำหรับพรุ่งนี้ แล้วไปพักทานมื้อเย็นอร่อยๆ กัน',
        },
        en: {
          headline: 'Sunset is here — time to shift from doing for others to caring for yourself.',
          subtext: 'Add anything needed to your shopping list or tomorrow’s plan, then enjoy a cozy dinner.',
        },
      },
      {
        th: {
          headline: 'สวัสดีตอนเย็นนะคนเก่ง วันนี้ทำได้ดีมากแล้ว อย่าลืมยืดเส้นคลายเมื่อยด้วยนะ',
          subtext: 'ถ้ามีงานค้างอยู่ กดเลื่อนไปวันพรุ่งนี้ได้เลย จะได้ไม่ต้องแบกความกังวลเข้าห้องนอนค่ะ',
        },
        en: {
          headline: 'Good evening! You did well today — remember to stretch out any lingering stiffness.',
          subtext: 'Move any pending tasks to tomorrow so no worries follow you into bedtime.',
        },
      },
      {
        th: {
          headline: 'หมดเวลาวิ่งวุ่นของวันนี้แล้ว มาหาอะไรอุ่นๆ ทานแล้วพักสายตากันเถอะ',
          subtext: 'นึกออกว่าพรุ่งนี้ต้องทำอะไรหรือต้องซื้ออะไร แปะไว้ด้านล่างทีเดียวจบเลยค่ะ',
        },
        en: {
          headline: 'The busy part of the day is done — enjoy something warm and rest your eyes.',
          subtext: 'Tap below to capture any quick shopping item or tomorrow’s reminder in seconds.',
        },
      },
      {
        th: {
          headline: 'แวะมาต้อนรับกลับบ้านนะ เย็นนี้ขอให้เป็นช่วงเวลาที่เงียบสงบและสบายใจที่สุด',
          subtext: 'ค่อยๆ เคลียร์หัวให้โล่ง ล้างหน้า อาบน้ำอุ่น แล้วปล่อยใจให้ผ่อนคลายเต็มที่เลย',
        },
        en: {
          headline: 'Welcome back to your calm evening — wishing you a peaceful, cozy wind-down.',
          subtext: 'Clear your head, enjoy a warm shower, and let yourself fully exhale.',
        },
      },
      {
        th: {
          headline: 'วันนี้มีเรื่องเล็กๆ อะไรที่ทำให้ยิ้มได้บ้างไหม? เก็บไว้เติมใจตอนเย็นกันนะ',
          subtext: 'ก่อนปิดวัน แวะเคลียร์งานค้างกับรายการซื้อของสั้นๆ ตรงนี้ได้เลยค่ะ',
        },
        en: {
          headline: 'Did any tiny moment make you smile today? Hold onto that warmth this evening.',
          subtext: 'Tidy up tomorrow’s reminder or shopping list below, then enjoy your night.',
        },
      },
      {
        th: {
          headline: 'เย็นแล้วนะ พักวางเรื่องงานไว้ก่อน แล้วหันมาเติมความสุขเล็กๆ ให้ตัวเองบ้าง',
          subtext: 'ทำอาหารง่ายๆ ฟังเพลงเบาๆ หรือแวะเล่นกับน้องแมวในบ้านแมวก็ช่วยฮีลใจได้ดีเลยค่ะ',
        },
        en: {
          headline: 'Evening is here — set work aside and make room for simple personal joys.',
          subtext: 'Put on gentle music, enjoy dinner, or visit your cats for a cozy mood lift.',
        },
      },
    ],
    momentum: [
      {
        th: {
          headline: 'วันนี้ทำได้ยอดเยี่ยมมาก! ภูมิใจในตัวเองแล้วให้รางวัลเล็กๆ เย็นนี้ด้วยนะ',
          subtext: 'จดงานพรุ่งนี้หรือรายการซื้อของเก็บไว้ให้เรียบร้อย แล้วพักผ่อนให้สมกับความเก่งวันนี้เลย',
        },
        en: {
          headline: 'You showed up wonderfully today! Feel proud and treat yourself tonight.',
          subtext: 'Jot tomorrow’s plan or shopping items below, then savor a well-earned evening.',
        },
      },
      {
        th: {
          headline: 'ปิดวันได้สวยงามเลยคนเก่ง ทุกก้าววันนี้ทำให้พรุ่งนี้เบาและสดใสขึ้นเยอะเลย',
          subtext: 'ใช้เวลาช่วงเย็นทำสิ่งที่เติมความสุขให้หัวใจ เช่น ทานของอร่อย หรือแวะเล่นกับน้องแมวนะ',
        },
        en: {
          headline: 'A fulfilling close to today! Every step makes tomorrow lighter and brighter.',
          subtext: 'Spend tonight on something nourishing — a favorite meal, music, or cuddling your cats.',
        },
      },
      {
        th: {
          headline: 'พลังงานดีๆ ของวันนี้ส่งมาถึงตอนเย็นเลย! ยิ้มให้ตัวเองกว้างๆ สักทีนะ',
          subtext: 'เตรียมรายการสำหรับพรุ่งนี้ไว้เบาๆ 1–2 ข้อ จะได้ส่งต่อจังหวะดีๆ แบบนี้ไปวันถัดไปเลยค่ะ',
        },
        en: {
          headline: 'Today’s bright energy carried all the way into evening — give yourself a big smile!',
          subtext: 'Set 1–2 light notes for tomorrow to keep this wonderful rhythm rolling.',
        },
      },
      {
        th: {
          headline: 'เก่งมากเลยวันนี้! อารมณ์ดีแถมยังดูแลตัวเองได้น่ารักสุดๆ พี่สาวภูมิใจมาก',
          subtext: 'แวะเช็กของที่อยากซื้อเข้าบ้านหรือให้รางวัลตัวเองเย็นนี้ได้เลยนะคนเก่ง',
        },
        en: {
          headline: 'Bravo today! Upbeat spirits and lovely self-care — I am so proud of you.',
          subtext: 'Add any little treat to your shopping list and enjoy a relaxing evening.',
        },
      },
      {
        th: {
          headline: 'เย็นนี้อากาศดี ใจเธอก็สดใสมาก เป็นการปิดวันที่อบอุ่นหัวใจจังเลย',
          subtext: 'เคลียร์โน้ตส่งต่อให้พรุ่งนี้ไวๆ แล้วปล่อยเวลาที่เหลือให้เป็นของความสุขล้วนๆ นะ',
        },
        en: {
          headline: 'Warm evening vibes and a glowing heart — what a lovely way to close the day.',
          subtext: 'Drop quick prep notes for tomorrow and let the rest of tonight be pure enjoyment.',
        },
      },
      {
        th: {
          headline: 'วันนี้เธอทำตามคำสัญญาเล็กๆ ให้ตัวเองได้สวยมากเลย เย็นนี้พักแบบเต็มอิ่มนะ',
          subtext: 'ความสุขที่เกิดจากความภูมิใจในตัวเองนี่แหละที่อิ่มใจที่สุดเลยค่ะ',
        },
        en: {
          headline: 'You honored your promises to yourself beautifully today — now unwind fully.',
          subtext: 'Nothing feels cozier than resting with quiet pride in your heart.',
        },
      },
      {
        th: {
          headline: 'สวัสดีตอนเย็นคนเก่ง! มาฉลองวันดีๆ ด้วยมื้ออร่อยและการพักผ่อนสบายๆ กันเถอะ',
          subtext: 'ถ้ามีของต้องซื้อหรือเรื่องต้องตามต่อพรุ่งนี้ ฝากจดไว้ด้านล่างได้เลยค่ะ',
        },
        en: {
          headline: 'Good evening! Celebrate a bright day with good food and an easy, happy rest.',
          subtext: 'Park any shopping items or tomorrow’s follow-ups below before you relax.',
        },
      },
      {
        th: {
          headline: 'วันนี้เดินมาได้ไกลและสวยมากเลยนะ อย่าลืมกอดตัวเองเบาๆ ก่อนเริ่มช่วงค่ำค่ะ',
          subtext: 'เตรียมของหรือแผนพรุ่งนี้ไว้สักนิด แล้วใช้เวลาเย็นนี้เติมพลังบวกให้เต็มกระเป๋าเลย',
        },
        en: {
          headline: 'You covered lovely ground today — give yourself a warm pat on the back tonight.',
          subtext: 'Set tomorrow up lightly, then soak in a joyful, unhurried evening.',
        },
      },
    ],
  },
  night: {
    compassion: [
      {
        th: {
          headline: 'คืนนี้ไม่ต้องตัดสินตัวเองนะ ไม่ว่าวันนี้จะหนักแค่ไหน ขอให้หลับสบายที่สุด',
          subtext: 'ฝากเรื่องที่ยังวนอยู่ในใจไว้ในไดอารี่นี้ได้เลย แล้วหายใจออกช้าๆ ปล่อยให้ร่างกายได้ซ่อมแซมตัวเองนะ',
        },
        en: {
          headline: 'Leave self-judgment at the door tonight. You deserve peaceful, deep rest.',
          subtext: 'Set lingering thoughts down in your bedtime diary, exhale slowly, and let sleep restore you.',
        },
      },
      {
        th: {
          headline: 'กอดปลอบใจก่อนนอนนะคนเก่ง วันที่ล้าจบลงแล้ว พรุ่งนี้ค่อยเริ่มใหม่เบาๆ',
          subtext: 'แค่ดูแลตัวเองให้ได้นอนหลับพักผ่อนคืนนี้ ก็เป็นของขวัญที่ดีที่สุดที่มอบให้ตัวเองได้แล้วค่ะ',
        },
        en: {
          headline: 'Sending a goodnight hug. Today’s tiredness ends here — rest deeply.',
          subtext: 'Giving yourself gentle, uninterrupted sleep is the kindest gift tonight.',
        },
      },
      {
        th: {
          headline: 'ถ้าคืนนี้ใจยังว้าวุ่น ลองระบายออกมาสัก 2 บรรทัดในไดอารี่ก่อนนอนดูนะ',
          subtext: 'ไม่ต้องเขียนให้สวยเลย แค่เทความหนักใจออกมาวางไว้ข้างนอก เตียงนอนจะได้อุ่นและเบาขึ้น',
        },
        en: {
          headline: 'Mind still racing tonight? Pour two unpolished lines into your bedtime diary.',
          subtext: 'Putting heavy thoughts onto the page lets your pillow feel lighter.',
        },
      },
      {
        th: {
          headline: 'ขอบคุณที่อดทนผ่านวันเหนื่อยๆ นี้มาได้จนถึงเวลานอนนะ เธอเก่งมากแล้วจริงๆ',
          subtext: 'เช็กอินอารมณ์สั้นๆ ปิดไฟเบาๆ แล้วปล่อยให้คืนนี้โอบกอดเธออย่างอ่อนโยนค่ะ',
        },
        en: {
          headline: 'Thank you for making it through a heavy day all the way to bedtime — you did enough.',
          subtext: 'Log a gentle mood check-in, dim the lights, and let tonight hold you softly.',
        },
      },
      {
        th: {
          headline: 'เรื่องที่แก้ไม่ทันวันนี้ ให้ความมืดและเวลานอนช่วยพักมันไว้ก่อนนะ',
          subtext: 'พรุ่งนี้ตอนตื่นพร้อมพลังใหม่ ทุกอย่างจะดูเบาและหาทางออกได้ง่ายกว่าตอนดึกเสมอค่ะ',
        },
        en: {
          headline: 'Let tonight’s quiet hold anything left unsolved today.',
          subtext: 'Everything feels gentler and clearer after real rest — no late-night overthinking.',
        },
      },
      {
        th: {
          headline: 'ห่มผ้าให้อุ่นๆ นะคนเก่ง คืนนี้ไม่ต้องเป็นคนเก่งของใคร แค่เป็นคนที่ได้พักก็พอ',
          subtext: 'วางโทรศัพท์ห่างมือสักนิด หายใจเข้าลึกๆ เป่าออกยาวๆ แล้วหลับฝันดีนะ',
        },
        en: {
          headline: 'Tuck yourself in warmly — tonight you do not need to be strong for anyone, just rested.',
          subtext: 'Set your phone aside after logging, exhale softly, and drift into sweet sleep.',
        },
      },
      {
        th: {
          headline: 'คืนนี้ถ้าใจยังล้า พี่สาวกับน้องแมวขออยู่เฝ้าข้างๆ จนกว่าเธอจะหลับสบายนะ',
          subtext: 'บันทึกความรู้สึกก่อนนอนไว้สักนิด แล้วปล่อยวางทุกความกังวลลงได้เลยค่ะ',
        },
        en: {
          headline: 'Your cats and I will quietly keep watch until you drift off tonight.',
          subtext: 'Check in with your feelings, then let every worry rest until morning.',
        },
      },
      {
        th: {
          headline: 'วันหนักๆ ผ่านไปแล้วนะคนเก่ง ขอให้คืนนี้เป็นคืนที่หลับสนิทและใจเบาที่สุด',
          subtext: 'ร่างกายของเธอทำงานหนักมาทั้งวัน ถึงเวลาปล่อยให้การนอนช่วยเยียวยาแล้วค่ะ',
        },
        en: {
          headline: 'The heavy day is officially over — wishing you your deepest, lightest sleep tonight.',
          subtext: 'Your body carried you faithfully all day; let sleep mend and recharge you now.',
        },
      },
    ],
    gentle: [
      {
        th: {
          headline: 'ก่อนนอนคืนนี้รู้สึกยังไงบ้าง? แวะวางเรื่องวันนี้แล้วพักให้เต็มอิ่มนะ',
          subtext: 'ลองนึกถึงเรื่องเล็กๆ สักอย่างที่ทำให้ยิ้มได้วันนี้ดูนะ ใจจะได้อุ่นๆ แล้วหลับสบายขึ้น',
        },
        en: {
          headline: 'How is your heart tonight? Lay down today’s stories and rest well.',
          subtext: 'Recall even one tiny pleasant moment from today so your heart settles softly before sleep.',
        },
      },
      {
        th: {
          headline: 'คืนนี้วางทุกอย่างไว้ก่อนนะ วันนี้ดีที่สุดแล้ว ถึงเวลาดูแลการนอนแล้วค่ะ',
          subtext: 'เช็กอินอารมณ์หรือเขียนไดอารี่สั้นๆ ก่อนนอนให้หัวโล่ง แล้วหลับฝันดีนะคนเก่ง',
        },
        en: {
          headline: 'Set everything down for tonight — you did enough, now it is time to rest.',
          subtext: 'Capture a brief mood check-in or bedtime note to clear your mind, then sleep well.',
        },
      },
      {
        th: {
          headline: 'ถึงเวลาปิดไฟพักผ่อนแล้ว ลองมองย้อนดูสรุปวันนี้เบาๆ ก่อนเข้านอนกันนะ',
          subtext: 'ไม่ว่าวันนี้จะเป็นวันธรรมดาแค่ไหน แค่เธอได้ดูแลตัวเองก็ถือว่าคุ้มค่าแล้วค่ะ',
        },
        en: {
          headline: 'Time to dim the lights — take a calm glance at today’s wrap-up before sleep.',
          subtext: 'Even the simplest ordinary day is precious when you cared for yourself along the way.',
        },
      },
      {
        th: {
          headline: 'ราตรีสวัสดิ์ล่วงหน้านะ มาส่งท้ายวันนี้ด้วยการบันทึกความรู้สึกสั้นๆ กันเถอะ',
          subtext: 'พอเขียนเรื่องในใจลงสมุดแล้ว สมองจะรู้ว่าถึงเวลาพักและหลับง่ายขึ้นเยอะเลยนะ',
        },
        en: {
          headline: 'An early goodnight to you — close today with a short reflection or mood check-in.',
          subtext: 'Writing down a line or two signals your brain that it is safe to rest deeply.',
        },
      },
      {
        th: {
          headline: 'ดึกแล้วนะคนเก่ง แวะดูยอดก้าวเดินกับเรื่องที่ทำสำเร็จวันนี้แล้วเตรียมเข้านอนกัน',
          subtext: 'ดื่มน้ำนิดเดียวพอ ห่มผ้าสบายๆ และขอให้ตื่นมาสดชื่นในวันพรุ่งนี้นะคะ',
        },
        en: {
          headline: 'Getting late! Peek at today’s steps and wins, then tuck yourself in nicely.',
          subtext: 'Get cozy under the blankets and wake up refreshed tomorrow morning.',
        },
      },
      {
        th: {
          headline: 'คืนนี้เงียบสงบดีจัง ลองขอบคุณตัวเองเรื่องเล็กๆ สัก 1 อย่างก่อนหลับตานะ',
          subtext: 'ความอ่อนโยนก่อนนอนคือของขวัญที่ทำให้เช้าวันพรุ่งนี้อบอุ่นขึ้นตั้งแต่ยังไม่ลืมตา',
        },
        en: {
          headline: 'Such a quiet night — thank yourself for one small thing before closing your eyes.',
          subtext: 'Kindness at bedtime makes tomorrow morning feel warmer before it even begins.',
        },
      },
      {
        th: {
          headline: 'จบไปอีกหนึ่งวันอย่างน่ารักแล้วนะ พี่สาวเก็บสรุปวันนี้ไว้ให้เรียบร้อยเลย',
          subtext: 'บันทึกอารมณ์หรือไดอารี่ก่อนนอนสักหน่อย แล้ววางมือถือพักสายตาได้เลยค่ะ',
        },
        en: {
          headline: 'Another day gently wrapped up! I gathered your little reflection summary below.',
          subtext: 'Save a quick mood or diary note, then put screens down and drift off peacefully.',
        },
      },
      {
        th: {
          headline: 'เตรียมเข้านอนกันเถอะ เธอผ่านวันนี้มาได้ดีในแบบของตัวเองแล้วนะ',
          subtext: 'ปล่อยลมหายใจช้าๆ ให้ร่างกายค่อยๆ ผ่อนคลาย แล้วหลับฝันดีทั้งคืนนะคะ',
        },
        en: {
          headline: 'Time to wind down — you navigated today beautifully in your very own way.',
          subtext: 'Let your breath slow down, relax every muscle, and enjoy a sweet night’s rest.',
        },
      },
    ],
    momentum: [
      {
        th: {
          headline: 'วันนี้น่าภูมิใจมากเลยนะ! ซึมซับความรู้สึกดีๆ แล้วหลับฝันดีนะคนเก่ง',
          subtext: 'การพักผ่อนให้เต็มอิ่มคืนนี้คือเคล็ดลับที่ทำให้พลังบวกและสมาธิต่อเนื่องไปถึงวันพรุ่งนี้ค่ะ',
        },
        en: {
          headline: 'What a meaningful day! Savor one bright moment as you wind down.',
          subtext: 'Deep rest tonight turns today’s bright momentum into tomorrow’s calm energy.',
        },
      },
      {
        th: {
          headline: 'เก่งมากสำหรับวันนี้! เก็บเรื่องดีๆ ไว้ในใจแล้วมอบการหลับสบายให้ตัวเองนะ',
          subtext: 'ลองจดความประทับใจของวันนี้ไว้ในไดอารี่ก่อนนอน วันไหนเหนื่อยกลับมาอ่านจะได้ยิ้มออกเลย',
        },
        en: {
          headline: 'You did so well today! Reward yourself with deep, restorative sleep.',
          subtext: 'Save one happy highlight in your bedtime diary so future-you can smile back at it.',
        },
      },
      {
        th: {
          headline: 'ใจฟูก่อนนอนแบบนี้ หลับฝันดีแน่นอน! ขอบคุณที่ดูแลตัวเองอย่างน่ารักทั้งวันนะ',
          subtext: 'ดูสรุปความสำเร็จวันนี้แล้วนอนยิ้มได้เลย พรุ่งนี้พี่สาวกับน้องแมวจะรอต้อนรับเหมือนเดิมค่ะ',
        },
        en: {
          headline: 'Going to bed with a happy heart guarantees sweet dreams! Lovely self-care today.',
          subtext: 'Smile at your daily wrap-up below — your cats and I will greet you again tomorrow.',
        },
      },
      {
        th: {
          headline: 'วันนี้เป็นอีกวันที่สดใสและมีความหมายมากเลยนะคนเก่ง ถึงเวลาชาร์จแบตแล้ว',
          subtext: 'บันทึกอารมณ์ดีๆ ของคืนนี้ไว้เป็นความทรงจำ แล้วปล่อยให้ร่างกายหลับลึกเต็มที่เลย',
        },
        en: {
          headline: 'What a bright, meaningful day you created — now let us recharge deeply.',
          subtext: 'Log tonight’s happy mood as a keepsake and enjoy a rich, restful sleep.',
        },
      },
      {
        th: {
          headline: 'ก่อนนอนคืนนี้ขอกอดชื่นชมเธอหน่อยนะ วันนี้ทั้งอารมณ์ดีและตั้งใจสุดๆ เลย',
          subtext: 'นอนหลับให้เต็มอิ่มนะ จะได้ตื่นมารับความสดใสต่อในเช้าวันใหม่ค่ะ',
        },
        en: {
          headline: 'Sending a proud goodnight hug — you brought such warmth and intention today!',
          subtext: 'Sleep deeply so you wake up ready to carry this lovely glow into tomorrow.',
        },
      },
      {
        th: {
          headline: 'ปิดท้ายวันดีๆ ด้วยรอยยิ้มกว้างๆ นะ เธอสร้างเรื่องราวดีๆ ให้ตัวเองอีกวันแล้ว',
          subtext: 'เขียนไดอารี่สั้นๆ เก็บความภูมิใจไว้สัก 2 บรรทัด แล้วหลับตาพักผ่อนให้สบายเลย',
        },
        en: {
          headline: 'Close this wonderful day with a big smile — you made today truly shine.',
          subtext: 'Jot two happy lines in your bedtime diary, then drift off peacefully.',
        },
      },
      {
        th: {
          headline: 'วันนี้พลังบวกอบอุ่นมากเลยนะ ถึงเวลามอบค่ำคืนที่แสนสบายให้ร่างกายแล้วค่ะ',
          subtext: 'เช็กยอดก้าวเดินและเป้าหมายที่ทำได้วันนี้สักนิด แล้วพักผ่อนให้เต็มที่เลยนะคนเก่ง',
        },
        en: {
          headline: 'Such warm positive energy today — time to gift your body a cozy, deep sleep.',
          subtext: 'Glance over your steps and wins below, then tuck in for a wonderful rest.',
        },
      },
      {
        th: {
          headline: 'ราตรีสวัสดิ์นะคนเก่ง วันนี้เธอทำได้สวยมากจริงๆ ขอให้ฝันถึงเรื่องที่ทำให้ยิ้มนะ',
          subtext: 'หลับสบายๆ พักใจให้อิ่ม พรุ่งนี้ยังมีเรื่องน่ารักๆ รอเธออยู่อีกเพียบเลยค่ะ',
        },
        en: {
          headline: 'Goodnight! You showed up brilliantly today — may your dreams be full of smiles.',
          subtext: 'Rest deeply tonight; plenty of bright moments are waiting for you tomorrow.',
        },
      },
    ],
  },
  weekend: {
    compassion: [
      {
        th: {
          headline: 'สุขสันต์วันหยุดนะ วันนี้ไม่ต้องทำอะไรก็ได้ แค่ได้พักใจจริงๆ ก็คุ้มแล้ว',
          subtext: 'การพักผ่อนไม่ใช่การเสียเวลา แต่มันคือการเติมน้ำกลับเข้าสู่แก้วที่พร่องไปตลอดทั้งสัปดาห์นะ',
        },
        en: {
          headline: 'Happy weekend! Full permission to rest deeply and do nothing today.',
          subtext: 'Resting is never wasted time; it refills the cup you poured from all week.',
        },
      },
      {
        th: {
          headline: 'สัปดาห์ที่ผ่านมาเหนื่อยมากเลยใช่ไหม? วันหยุดนี้พี่สาวอนุญาตให้นอนตื่นสายเต็มที่เลย',
          subtext: 'ไม่ต้องรีบจัดบ้านหรือวางแผนแน่นๆ ก็ได้นะ แค่จิบเครื่องดื่มอุ่นๆ แล้วพักให้หายล้าก็พอ',
        },
        en: {
          headline: 'Carried a lot this week? You have full permission to sleep in and slow way down.',
          subtext: 'Skip heavy chores if you need — warm drinks and real rest come first this weekend.',
        },
      },
      {
        th: {
          headline: 'วันหยุดนี้ปล่อยให้เวลาเดินช้าลงนะ เธอทำงานหนักมาทั้งอาทิตย์แล้วจริงๆ',
          subtext: 'ลองแวะดูสรุปสัปดาห์ด้านล่างเบาๆ เพื่อชื่นชมตัวเองที่ผ่านทุกวันมาได้นะคนเก่ง',
        },
        en: {
          headline: 'Let time move slowly this weekend — you worked hard all week long.',
          subtext: 'Peek at your weekly wrap-up below just to appreciate how steadily you carried yourself.',
        },
      },
      {
        th: {
          headline: 'เสาร์-อาทิตย์นี้ขอให้เป็นวันชาร์จพลังแบบไม่รู้สึกผิดเลยนะ พักให้เต็มอิ่มค่ะ',
          subtext: 'ทำแค่สิ่งที่ทำให้ใจรู้สึกปลอดภัยและผ่อนคลาย เรื่องหนักๆ ค่อยปล่อยไว้วันจันทร์นะ',
        },
        en: {
          headline: 'Make this a 100% guilt-free recharge weekend — rest as deeply as you need.',
          subtext: 'Stick strictly to comforting, easy moments and leave heavy errands for Monday.',
        },
      },
      {
        th: {
          headline: 'กอดเบาๆ ในวันหยุดนะ ถ้ายังล้าอยู่ ลองเปิดโหมดวันพักใจแล้วงีบกับน้องแมวสักตื่นสิ',
          subtext: 'การดูแลร่างกายตอนที่มันส่งสัญญาณว่าเหนื่อย คือความใจดีที่สำคัญที่สุดเลยค่ะ',
        },
        en: {
          headline: 'Sending a gentle weekend hug — if you still feel tired, nap right beside your cats.',
          subtext: 'Listening when your body asks for quiet recovery is the smartest care there is.',
        },
      },
      {
        th: {
          headline: 'วันหยุดนี้ไม่ต้องเก่ง ไม่ต้องเร่งรีบ แค่ใช้ชีวิตช้าๆ ให้หายใจโล่งก็พอแล้ว',
          subtext: 'กินของอร่อย ดูหนังสบายๆ หรือแค่ฟังเสียงฝนเงียบๆ ก็เป็นการเติมใจที่วิเศษมากค่ะ',
        },
        en: {
          headline: 'No need to be productive this weekend — slow living and easy breathing are enough.',
          subtext: 'Good food, a cozy movie, or quiet stillness will gently restore your spark.',
        },
      },
      {
        th: {
          headline: 'ผ่านอีกสัปดาห์มาได้แล้วนะคนเก่ง พี่สาวภูมิใจในความอดทนของเธอมากเลย',
          subtext: 'วันหยุดนี้ใจดีกับตัวเองเป็นพิเศษนะ ยกเว้นความคาดหวังทุกอย่างไปก่อนได้เลย',
        },
        en: {
          headline: 'You made it through another week — I am genuinely proud of your quiet resilience.',
          subtext: 'Be extra gentle with yourself today and put every expectation on pause.',
        },
      },
      {
        th: {
          headline: 'สุขสันต์วันหยุดนะ เอาเวลาคืนให้หัวใจตัวเองบ้าง ให้ร่างกายได้พักฟื้นเต็มที่ค่ะ',
          subtext: 'ค่อยๆ อ่านสรุปสัปดาห์แบบสบายใจ แล้วเลือกทำแค่กิจกรรมเบาๆ ที่เธออยากทำจริงๆ นะ',
        },
        en: {
          headline: 'Happy weekend! Give time back to your own heart and let your body truly recover.',
          subtext: 'Browse your weekly summary lightly and choose only what genuinely feels restorative.',
        },
      },
    ],
    gentle: [
      {
        th: {
          headline: 'สุขสันต์วันหยุดนะคนเก่ง เติมพลังให้ใจสบายๆ ในจังหวะของตัวเองได้เลย',
          subtext: 'แวะดูสรุปภาพรวมประจำสัปดาห์ด้านล่าง แล้วเลือกกิจกรรมรีเซ็ตบ้านหรือพักผ่อนเบาๆ กันนะ',
        },
        en: {
          headline: 'Happy weekend! Enjoy an unhurried rhythm and gently recharge today.',
          subtext: 'Browse your weekly wrap-up below and pick only the light routines that refresh you.',
        },
      },
      {
        th: {
          headline: 'วันหยุดมาถึงแล้ว! มาทบทวนสัปดาห์ที่ผ่านมาแบบใจดีแล้วเตรียมรับสัปดาห์ใหม่กันเถอะ',
          subtext: 'ไม่ต้องทำทุกอย่างให้เสร็จในวันเดียว แค่จัดมุมโปรดให้น่านั่งก็ใจโล่งขึ้นเยอะเลยค่ะ',
        },
        en: {
          headline: 'The weekend is here! Review your week kindly and ease into next week’s plan.',
          subtext: 'No need to do everything at once — even tidying one cozy corner feels wonderfully fresh.',
        },
      },
      {
        th: {
          headline: 'สวัสดีวันหยุดนะ เช้านี้ไม่ต้องรีบตื่นตามนาฬิกาปลุก สบายใจจังเลย',
          subtext: 'จิบเครื่องดื่มแก้วโปรด ดูสรุปเป้าหมายกับอารมณ์ตลอดสัปดาห์ที่พี่สาวรวมไว้ให้ตรงนี้นะ',
        },
        en: {
          headline: 'Happy slow weekend! No alarm clocks rushing you today — how lovely.',
          subtext: 'Sip your favorite drink while peeking at your weekly goals and mood summary below.',
        },
      },
      {
        th: {
          headline: 'เสาร์-อาทิตย์นี้ขอให้เป็นเวลาคุณภาพของเธอกับคนที่รักและน้องแมวนะคะ',
          subtext: 'ลองเลือกกิจวัตรวันหยุดเบาๆ สัก 1–2 อย่าง จะได้เริ่มต้นวันจันทร์แบบสดชื่นไม่วุ่นวายค่ะ',
        },
        en: {
          headline: 'Wishing you warm quality time with loved ones and your cats this weekend.',
          subtext: 'Pick 1–2 gentle weekend reset habits so Monday greets you feeling calm and clear.',
        },
      },
      {
        th: {
          headline: 'วันหยุดแบบนี้เหมาะออกไปเดินรับลมหรือหามุมเงียบๆ อ่านหนังสือมากเลยนะ',
          subtext: 'เติมความสุขให้ตัวเองก่อน แล้วค่อยแวะมาวางแผนสัปดาห์หน้าแบบเบาสบายไปด้วยกันค่ะ',
        },
        en: {
          headline: 'What a lovely weekend for a breezy walk or a quiet corner with a good book.',
          subtext: 'Fill your own cup first, then sketch a light plan for next week whenever you feel ready.',
        },
      },
      {
        th: {
          headline: 'ขอบคุณตัวเองที่เดินผ่านสัปดาห์นี้มาได้อย่างมั่นคงนะ วันหยุดนี้พักให้สบายเลย',
          subtext: 'ลองดูสรุปประจำสัปดาห์ด้านล่างสิ เธอทำเรื่องดีๆ ไว้เยอะกว่าที่คิดเลยนะ',
        },
        en: {
          headline: 'Thank yourself for walking steadily through this week — now enjoy your breather.',
          subtext: 'Check your weekly wrap-up below; you accomplished more quiet wins than you realize.',
        },
      },
      {
        th: {
          headline: 'สุขสันต์วันหยุดค่ะ มาเก็บความน่ารักของสัปดาห์นี้ใส่กระเป๋าใจกันนะ',
          subtext: 'จัดโต๊ะ ล้างแก้ว หรือเติมของเข้าตู้เย็นเบาๆ แล้วปล่อยเวลาที่เหลือไว้พักผ่อนเต็มที่เลย',
        },
        en: {
          headline: 'Happy weekend! Let us tuck this week’s sweet moments safely into memory.',
          subtext: 'Handle one light home reset if you like, and save the rest of the day for pure rest.',
        },
      },
      {
        th: {
          headline: 'วันหยุดนี้ให้ใจได้หายใจกว้างๆ นะ ไม่ต้องรีบคิดเรื่องงานจนลืมดื่มด่ำปัจจุบันค่ะ',
          subtext: 'แวะเช็กภาพรวมสัปดาห์แล้วให้รางวัลเล็กๆ กับตัวเองสักอย่างวันนี้ด้วยนะคนเก่ง',
        },
        en: {
          headline: 'Let your heart breathe wide this weekend — savor the present before thinking of Monday.',
          subtext: 'Glance at your weekly summary and treat yourself to one small pleasure today.',
        },
      },
    ],
    momentum: [
      {
        th: {
          headline: 'สุขสันต์วันหยุด! พลังสดใสแบบนี้เหมาะเติมความสุขให้ตัวเองมากเลย',
          subtext: 'ฉลองความสำเร็จของสัปดาห์ที่ผ่านมาด้วยกิจกรรมที่รัก แล้วค่อยเตรียมแผนสนุกๆ สำหรับอาทิตย์หน้านะ',
        },
        en: {
          headline: 'Happy weekend! Bright energy like this is perfect for hobbies you love.',
          subtext: 'Celebrate what you accomplished this week and design a joyful week ahead.',
        },
      },
      {
        th: {
          headline: 'สัปดาห์นี้เธอสุดยอดมาก! วันหยุดนี้ขอให้สนุกและได้พักแบบอิ่มใจเต็มร้อยเลยนะ',
          subtext: 'เปิดดูสรุปประจำสัปดาห์ด้านล่างสิ เห็นความสม่ำเสมอของเธอแล้วพี่สาวยิ้มไม่หุบเลยค่ะ',
        },
        en: {
          headline: 'What a stellar week you had! Wishing you a joyful, deeply refreshing weekend.',
          subtext: 'Peek at your weekly wrap-up below — your consistency makes me grin ear to ear.',
        },
      },
      {
        th: {
          headline: 'วันหยุดอารมณ์ดีแบบนี้ ไปทำเรื่องสนุกๆ ที่เล็งไว้นานแล้วกันเถอะ!',
          subtext: 'จะออกไปคาเฟ่ ทำอาหารเมนูใหม่ หรือจัดบ้านให้สดชื่น ก็เข้ากับพลังบวกวันนี้สุดๆ เลย',
        },
        en: {
          headline: 'With spirits this high, go enjoy that fun weekend idea you have been eyeing!',
          subtext: 'A cozy café, a new recipe, or a cheerful home refresh fits today’s vibe beautifully.',
        },
      },
      {
        th: {
          headline: 'ใจฟูข้ามสัปดาห์เลยนะคนเก่ง! มาเก็บความภูมิใจแล้วชาร์จไฟให้เต็มถังกัน',
          subtext: 'เช็กสรุปเป้าหมายกับอารมณ์เด่นของสัปดาห์นี้ แล้วตั้งความตั้งใจน่ารักๆ ให้สัปดาห์หน้าได้เลย',
        },
        en: {
          headline: 'Carrying such a happy glow into the weekend — let us celebrate and recharge!',
          subtext: 'Review your completed goals and top mood below, then pick a joyful focus for next week.',
        },
      },
      {
        th: {
          headline: 'สุขสันต์วันหยุดนะ! ความสดใสของเธอทำให้บ้านแมวทั้งหลังดูมีชีวิตชีวาขึ้นเยอะเลย',
          subtext: 'ใช้เวลาวันนี้ให้รางวัลตัวเองแบบไม่ต้องกั๊ก เธอคู่ควรกับวันหยุดที่แสนวิเศษนี้มากค่ะ',
        },
        en: {
          headline: 'Happy weekend! Your bright mood lights up the entire cattery today.',
          subtext: 'Treat yourself generously today — you truly earned a wonderful, happy break.',
        },
      },
      {
        th: {
          headline: 'วันหยุดนี้บรรยากาศเป็นใจมาก มาทำกิจวัตรรีเซ็ตเบาๆ แล้วออกไปหาความสุขกันเถอะ',
          subtext: 'พอวางแผนสัปดาห์หน้าเสร็จไวๆ เวลาที่เหลือก็เป็นของความสนุกและการพักผ่อนเต็มตัวเลย',
        },
        en: {
          headline: 'Everything feels bright today — breeze through a quick reset and go enjoy yourself!',
          subtext: 'Sketching next week lightly leaves the whole weekend free for joy and play.',
        },
      },
      {
        th: {
          headline: 'ภูมิใจในตัวเธอตลอดสัปดาห์นี้จริงๆ นะ ขอให้เสาร์-อาทิตย์นี้มีแต่เสียงหัวเราะค่ะ',
          subtext: 'แวะดูไฮไลต์สัปดาห์นี้ด้านล่าง แล้วส่งต่อพลังดีๆ ให้ตัวเองในสัปดาห์ใหม่กันนะ',
        },
        en: {
          headline: 'So proud of how you showed up all week — wishing you a weekend full of laughter!',
          subtext: 'Enjoy your weekly highlights below and carry this warm sparkle forward.',
        },
      },
      {
        th: {
          headline: 'สวัสดีวันหยุดคนเก่ง! พร้อมพักผ่อนแบบมีคุณภาพและเก็บความทรงจำน่ารักๆ หรือยัง?',
          subtext: 'ทำสิ่งที่หัวใจเรียกร้องวันนี้เลยนะ แล้วอย่าลืมแวะมาลูบหัวน้องแมวด้วยล่ะ',
        },
        en: {
          headline: 'Happy weekend! Ready for quality rest and a handful of sweet new memories?',
          subtext: 'Follow whatever brings your heart joy today — and give your cats a cozy pat too.',
        },
      },
    ],
  },
};

export function getAdaptiveSisterGreeting(params: {
  period: SisterPeriod;
  tone: EmotionalTone;
  isLateNight?: boolean;
  sleepMinutes?: number;
  sleepHours?: number;
  subEmotions?: string[];
  dateKey: string;
  language: AppLanguage;
  variantOffset?: number;
}): AdaptiveGreetingPair {
  const {
    period,
    tone,
    isLateNight,
    sleepMinutes,
    sleepHours,
    dateKey,
    language,
    variantOffset = 0,
  } = params;
  const isEn = language === 'en';

  // Late night past-midnight carryover on the first message takes affectionate, zero-pressure care tone
  if (variantOffset === 0 && isLateNight && (period === 'night' || period === 'evening')) {
    return isEn
      ? {
          headline:
            'Past midnight already — let unfinished tasks wait and rest tonight 🌙',
          subtext:
            'Your mind and body have worked hard enough for today. Drop one quick thought if you need to, then tuck in for deep sleep.',
        }
      : {
          headline:
            'เลยเที่ยงคืนแล้วนะคนเก่ง อะไรไม่เสร็จวางไว้ก่อน พรุ่งนี้ค่อยว่ากันนะ 🌙',
          subtext:
            'วันนี้คุณทำเต็มที่พอแล้วนะ ฝากเรื่องที่ค้างในใจไว้ตรงนี้ แล้ววางมือถือหลับให้สบายนะ',
        };
  }

  // Morning with explicitly logged short sleep (< 6h) on the first message gets warm sleep-specific compassion
  const resolvedSleepMins = resolveSleepMinutes({ sleepMinutes, sleepHours });
  if (
    variantOffset === 0 &&
    period === 'morning' &&
    resolvedSleepMins !== null &&
    resolvedSleepMins > 0 &&
    resolvedSleepMins < 360
  ) {
    return isEn
      ? {
          headline:
            'Slept under 6 hours — move gently today and skip heavy pressure 💛',
          subtext:
            'On low-sleep days, showing up with kindness and small micro-steps is already a big win.',
        }
      : {
          headline:
            'เมื่อคืนนอนน้อยกว่า 6 ชม. วันนี้ค่อยๆ ไป พักสายตา ไม่ต้องกดดันนะ 💛',
          subtext:
            'ในวันที่พักผ่อนน้อย แค่ดูแลตัวเองให้ผ่านวันไปอย่างอ่อนโยนก็เก่งมากๆ แล้วค่ะ',
        };
  }

  // Rotate deterministically by Day of Year + period offset + user chat offset
  // so every day brings a fresh period-specific message tailored to today's emotional tone
  const pool = ADAPTIVE_GREETINGS[period][tone];
  const dayOfYear = getDayOfYear(dateKey);
  const idx = (dayOfYear + PERIOD_ROTATION_OFFSET[period] + Math.max(0, variantOffset)) % pool.length;
  return isEn ? pool[idx].en : pool[idx].th;
}

/**
 * Curated Positive Psychology, Self-Compassion, CBT Reframing & Micro-Habits library.
 * Used for "ข้อความฮีลใจ & เคล็ดลับจิตวิทยาประจำวัน" and the "ขอกำลังใจเพิ่ม ✨" button.
 */
export const DAILY_MINDFUL_NOTES: MindfulNote[] = [
  // --- SELF-COMPASSION & EMOTIONAL VALIDATION ---
  {
    id: 'sc-20-percent',
    tone: 'compassion',
    pillarTh: 'ความเมตตาต่อตนเอง',
    pillarEn: 'Self-Compassion',
    quoteTh: 'วันไหนมีพลังแค่ 20% แล้วใช้เต็มที่ นั่นคือเธอทำเต็ม 100% แล้วนะ',
    quoteEn: 'Giving all 20% on a low-energy day is still giving 100% today.',
    tipTh: 'ลองเปลี่ยนคำถามจาก “ทำไมวันนี้ทำได้น้อยจัง” เป็น “วันนี้ฉันดูแลตัวเองดีที่สุดเท่าที่ไหวแล้ว”',
    tipEn: 'Shift from “Why did I do so little?” to “I honored my energy and did what I could today.”',
  },
  {
    id: 'sc-kind-when-tired',
    tone: 'compassion',
    pillarTh: 'โอบกอดความเหนื่อยล้า',
    pillarEn: 'Emotional Validation',
    quoteTh: 'ไม่จำเป็นต้องเก่งทุกวัน แค่ใจดีกับตัวเองในวันที่เหนื่อยก็พอแล้ว',
    quoteEn: 'You do not have to be impressive daily — kindness on tired days is enough.',
    tipTh: 'วางมือบนอกเบาๆ แล้วหายใจออกให้ยาวกว่าหายใจเข้า 3 รอบ ร่างกายจะรับรู้ว่าตอนนี้ปลอดภัยแล้ว',
    tipEn: 'Rest a hand over your chest and exhale longer than you inhale 3 times to signal safety to your nervous system.',
  },
  {
    id: 'sc-best-friend-rule',
    tone: 'compassion',
    pillarTh: 'กฎเพื่อนสนิท',
    pillarEn: 'Inner Voice Check',
    quoteTh: 'ลองพูดกับตัวเองด้วยน้ำเสียงเดียวกับที่ใช้ปลอบเพื่อนสนิทดูนะ',
    quoteEn: 'Speak to yourself with the same warmth you offer a dear friend.',
    tipTh: 'เวลาเราอ่อนโยนกับตัวเอง ใจจะหายเหนื่อยและกลับมามีกำลังใจได้เร็วกว่าการมานั่งดุตัวเองตั้งเยอะเลยนะ',
    tipEn: 'Being gentle with yourself always helps your heart recover faster than being hard on yourself.',
  },
  {
    id: 'sc-rest-is-productive',
    tone: 'compassion',
    pillarTh: 'ศิลปะแห่งการพัก',
    pillarEn: 'Mindful Rest',
    quoteTh: 'การหยุดพักไม่ใช่การยอมแพ้ แต่คือการรดน้ำให้ใจก่อนผลิใบใหม่นะ',
    quoteEn: 'Pausing is never quitting — it waters your roots before new leaves grow.',
    tipTh: 'ลองอนุญาตให้ตัวเองพักสัก 10 นาทีแบบไม่ต้องรู้สึกผิดดูสิ พอใจเบาลง เดี๋ยวไอเดียดีๆ ก็ค่อยๆ ไหลกลับมาเอง',
    tipEn: 'Give yourself 10 guilt-free minutes to just breathe — ideas flow much more easily when your shoulders drop.',
  },
  {
    id: 'sc-feelings-like-weather',
    tone: 'compassion',
    pillarTh: 'ปล่อยใจให้ผ่านไป',
    pillarEn: 'Mindful Awareness',
    quoteTh: 'ความหนักใจก็เหมือนเมฆฝน เดี๋ยวก็ผ่านไป เธอคือท้องฟ้า ไม่ใช่พายุนะ',
    quoteEn: 'Heavy feelings are passing rain clouds — you are the sky, not the storm.',
    tipTh: 'แค่บอกกับตัวเองเบาๆ ว่าตอนนี้ฉันกำลังเหนื่อยอยู่เฉยๆ นะ ไม่ได้แปลว่าฉันไม่เก่ง แค่นี้ใจก็เบาลงได้มากแล้ว',
    tipEn: 'Remind yourself gently: I am simply feeling tired right now, and that says nothing bad about who I am.',
  },
  {
    id: 'sc-enough-as-you-are',
    tone: 'compassion',
    pillarTh: 'คุณค่าที่ไม่ต้องพิสูจน์',
    pillarEn: 'Unconditional Worth',
    quoteTh: 'คุณค่าไม่ได้วัดจากช่องที่ติ๊กถูก แค่ตื่นมาวันนี้เธอก็มีค่ามากแล้ว',
    quoteEn: 'Your worth is never measured by checkboxes — simply being here is enough.',
    tipTh: 'วันนี้ลองชมตัวเองเรื่องเล็กๆ สักอย่างที่ไม่เกี่ยวกับงานดูนะ อย่างเช่นขอบคุณตัวเองที่ยังคอยดื่มน้ำและไม่ฝืนเกินไป',
    tipEn: 'Give yourself credit for one small act of care today, like drinking water or pausing when you needed to.',
  },
  {
    id: 'sc-slow-breath',
    tone: 'compassion',
    pillarTh: 'พักใจใน 1 นาที',
    pillarEn: 'Nervous System Reset',
    quoteTh: 'เวลาทุกอย่างดูเร่งรีบ สิ่งที่ช่วยใจได้ดีที่สุดคือผ่อนลมหายใจให้ช้าลง',
    quoteEn: 'When life feels rushed, slowing your breath is the kindest reset.',
    tipTh: 'ลองหายใจเข้าลึกๆ สัก 4 วินาที กลั้นไว้นิดนึงแล้วค่อยๆ เป่าออกยาวๆ สัก 2 รอบนะ ไหล่จะคลายลงเลย',
    tipEn: 'Try breathing in softly for 4 seconds, pausing gently, and letting out a long slow exhale twice.',
  },

  // --- GENTLE NUDGE & MICRO-HABITS ---
  {
    id: 'gn-ordinary-consistency',
    tone: 'gentle',
    pillarTh: 'พลังของวันธรรมดา',
    pillarEn: 'Quiet Consistency',
    quoteTh: 'ความสม่ำเสมอในวันธรรมดานี่แหละ ที่พาเราไปถึงสิ่งที่ตั้งใจได้จริง',
    quoteEn: 'Quiet consistency on ordinary days gently carries us to big dreams.',
    tipTh: 'ลองเริ่มจากก้าวที่ง่ายที่สุดสักอย่างที่ใช้เวลาแค่ 2 นาทีดูนะ แค่ได้เริ่มขยับนิดเดียวก็ถือว่าชนะใจตัวเองแล้ว',
    tipEn: 'Start with a tiny 2-minute step — simply getting started is already half the journey.',
  },
  {
    id: 'gn-two-minute-rule',
    tone: 'gentle',
    pillarTh: 'กฎ 2 นาที',
    pillarEn: 'The 2-Minute Rule',
    quoteTh: 'นิสัยดีๆ ไม่ต้องเริ่มยิ่งใหญ่ แค่เล็กพอให้ทำไหวในวันที่ล้าก็พอแล้ว',
    quoteEn: 'Start habits small enough to still do gently on a low-energy day.',
    tipTh: 'ลองย่อก้าวแรกให้เบาลงจนแทบไม่เหนื่อยดูสิ เช่น อ่านหนังสือแค่ 1 หน้า หรือยืดเส้นสักนาทีเดียวก็เก่งแล้วนะ',
    tipEn: 'Shrink the first step until it feels light — even one page read or one minute stretched truly counts.',
  },
  {
    id: 'gn-progress-over-perfection',
    tone: 'gentle',
    pillarTh: 'ค่อยๆ ดีขึ้นทีละนิด',
    pillarEn: 'Progress Over Perfection',
    quoteTh: 'ทำนิดหน่อยอย่างสบายใจ ดีกว่าตั้งใจให้เป๊ะจนเหนื่อยตั้งแต่ยังไม่เริ่ม',
    quoteEn: 'A relaxed, imperfect step always beats waiting for perfection.',
    tipTh: 'ค่อยๆ แตะเป้าหมายทีละนิดแบบไม่กดดันตัวเอง สำคัญกว่าการฝืนทำให้ได้เยอะๆ แค่วันเดียวตั้งเยอะเลย',
    tipEn: 'Showing up gently at a comfortable pace matters far more than pushing yourself too hard in one day.',
  },
  {
    id: 'gn-one-thing',
    tone: 'gentle',
    pillarTh: 'โฟกัสทีละก้าว',
    pillarEn: 'Single-Step Clarity',
    quoteTh: 'ไม่ต้องเห็นบันไดครบทุกขั้น แค่ดูแลก้าวเล็กๆ ตรงหน้าให้สบายใจก็พอ',
    quoteEn: 'No need to see the whole staircase — just take the one step ahead.',
    tipTh: 'ลองเลือกแค่เรื่องเดียวที่ถ้าทำเสร็จแล้วจะรู้สึกโล่งใจที่สุด แล้วค่อยๆ อยู่กับมันสัก 5 นาทีดูนะ',
    tipEn: 'Pick just the one small thing that would bring the most relief, and spend 5 calm minutes with it.',
  },
  {
    id: 'gn-gentle-restart',
    tone: 'gentle',
    pillarTh: 'เริ่มใหม่ได้เสมอ',
    pillarEn: 'Fresh Start Effect',
    quoteTh: 'เมื่อวานพลาดไปก็ไม่เป็นไรนะ ทุกเช้าวันใหม่คือหน้ากระดาษสะอาดเสมอ',
    quoteEn: 'If yesterday slipped by, let it go — every morning is a clean page.',
    tipTh: 'ไม่ต้องรีบทำชดเชยของเมื่อวานหรอกนะ แค่กลับมาแตะเป้าหมายเบาๆ สักนิดเดียววันนี้ ใจเราก็กลับมาเดินต่อได้แล้ว',
    tipEn: 'No need to make up for yesterday — one tiny gentle action today is all it takes to get back in your rhythm.',
  },
  {
    id: 'gn-gratitude-micro',
    tone: 'gentle',
    pillarTh: 'เก็บความสุขเล็กๆ',
    pillarEn: 'Savoring the Small',
    quoteTh: 'ความสุขไม่ได้รอแค่ตอนสำเร็จ แต่มันซ่อนอยู่ในช่วงเวลาเงียบๆ วันนี้ด้วย',
    quoteEn: 'Joy lives not only at finish lines, but in today’s quiet moments too.',
    tipTh: 'ลองมองหารอบตัวตอนนี้ดูสิว่ามีเรื่องน่ารักเล็กๆ อะไรบ้าง แล้วเก็บไว้ยิ้มให้ตัวเองสักนิดนะ',
    tipEn: 'Spot one tiny pleasant detail around you right now and pause a few seconds to really enjoy it.',
  },
  {
    id: 'gn-friction-free',
    tone: 'gentle',
    pillarTh: 'ออกแบบให้ง่าย',
    pillarEn: 'Kind Environment',
    quoteTh: 'ทำไม่ได้ตามแผนไม่ได้แปลว่าไร้วินัย แค่จัดรอบตัวให้ง่ายขึ้นอีกนิดก็พอ',
    quoteEn: 'Struggling rarely means weak willpower — try making the first step easier.',
    tipTh: 'ลองวางสิ่งที่อยากทำไว้ใกล้มือดูสิ อย่างแก้วน้ำหรือสมุดโน้ต จะได้หยิบมาดูแลตัวเองได้ง่ายขึ้นแบบไม่ต้องฝืน',
    tipEn: 'Place a gentle cue right where you can see it — like a water glass or notebook — to make starting effortless.',
  },

  // --- MOMENTUM & GROWTH MINDSET ---
  {
    id: 'mm-ride-the-wave',
    tone: 'momentum',
    pillarTh: 'ต่อยอดพลังบวก',
    pillarEn: 'Positive Momentum',
    quoteTh: 'วันนี้พลังใจสดใสมาก ใช้จังหวะนี้ดูแลเรื่องสำคัญแล้วให้รางวัลตัวเองนะ',
    quoteEn: 'Bright energy today — focus on what matters and treat yourself too.',
    tipTh: 'พอทำเรื่องที่ตั้งใจไว้เสร็จแล้ว ลองหยุดยิ้มให้ตัวเองสักแป๊บนะ จะได้จำความรู้สึกภูมิใจน่ารักๆ นี้ไว้ในใจ',
    tipEn: 'When you finish a goal, pause a few seconds to genuinely smile at yourself and savor that quiet pride.',
  },
  {
    id: 'mm-identity-votes',
    tone: 'momentum',
    pillarTh: 'สร้างตัวตนที่ภูมิใจ',
    pillarEn: 'Identity-Based Growth',
    quoteTh: 'ทุกสัญญาเล็กๆ ที่ทำเพื่อตัวเอง กำลังบอกว่าเธอพึ่งพาตัวเองได้จริงนะ',
    quoteEn: 'Every small promise kept reminds your heart that you can trust yourself.',
    tipTh: 'ลองแวะจดความภูมิใจเล็กๆ ของวันนี้เก็บไว้ในสมุดสิ วันไหนที่เหนื่อยจะได้เปิดกลับมาอ่านให้หายล้า',
    tipEn: 'Jot down one small moment of pride today — future-you will love rereading it on a slower day.',
  },
  {
    id: 'mm-growth-curiosity',
    tone: 'momentum',
    pillarTh: 'กรอบคิดเติบโต',
    pillarEn: 'Growth Mindset',
    quoteTh: 'เรื่องยากไม่ได้มีไว้ตัดสิน แต่ชวนให้เราค่อยๆ เรียนรู้ในแบบของตัวเอง',
    quoteEn: 'Challenges are never tests of worth — just invitations to grow steadily.',
    tipTh: 'ถ้าอะไรยังทำไม่คล่อง ลองเติมคำว่า “ตอนนี้ยัง” เข้าไปเบาๆ ดูนะ เดี๋ยวฝึกไปเรื่อยๆ เราก็จะค่อยๆ ถนัดขึ้นเอง',
    tipEn: 'Whenever something still feels tricky, just add the word “yet” — you are still growing into it.',
  },
  {
    id: 'mm-sustainable-pace',
    tone: 'momentum',
    pillarTh: 'เติบโตอย่างยั่งยืน',
    pillarEn: 'Sustainable Rhythm',
    quoteTh: 'วันที่มีไฟแบบนี้ ยิ่งควรดูแลจังหวะพักให้พอดี พลังดีๆ จะได้อยู่นานๆ',
    quoteEn: 'On high-energy days, pace your rests so your spark lasts longer.',
    tipTh: 'แวะพักดื่มน้ำ ยืดไหล่สั้นๆ ระหว่างทำ และอย่าลืมเก็บเวลาไว้ทำอะไรที่ชอบตอนจบวันด้วยนะคนเก่ง',
    tipEn: 'Weave short water and stretch breaks into your focus, and save something fun to enjoy tonight.',
  },
  {
    id: 'mm-ripple-effect',
    tone: 'momentum',
    pillarTh: 'พลังสะสมทบต้น',
    pillarEn: 'Compound Kindness',
    quoteTh: 'ความตั้งใจเล็กๆ ที่รดน้ำทุกวัน กำลังค่อยๆ เติบโตแข็งแรงอยู่ข้างในนะ',
    quoteEn: 'Small efforts watered daily are already growing strong beneath the surface.',
    tipTh: 'ลองมองย้อนกลับไปดูตัวเองเมื่อเดือนก่อนสิ เธอเดินมาไกลและดูแลตัวเองได้ดีขึ้นกว่าที่คิดตั้งเยอะเลยนะ',
    tipEn: 'Look back at yourself just a month ago — you have grown so much further than you realize.',
  },
  {
    id: 'mm-self-celebration',
    tone: 'momentum',
    pillarTh: 'ชื่นชมตัวเองอย่างจริงใจ',
    pillarEn: 'Savoring Success',
    quoteTh: 'อย่าเพิ่งรีบไปเป้าหมายถัดไปจนลืมกอดตัวเองแล้วบอกว่า วันนี้เก่งมากนะ',
    quoteEn: 'Pause before the next goal and tell yourself: I really showed up today.',
    tipTh: 'ความสำเร็จเล็กๆ ที่เราตั้งใจชื่นชมตัวเองนี่แหละ คือกำลังใจที่อบอุ่นและอยู่กับเราได้นานที่สุดเลย',
    tipEn: 'Pausing to celebrate small wins is the warmest kind of encouragement you can give yourself.',
  },
];

/**
 * Picks today's mindful note aligned with the current emotional tone.
 * When offsetIndex === 0, returns the deterministic daily note for (dateKey, tone).
 * When offsetIndex > 0, rotates cleanly through tone-aligned notes
 * and then the wider library without repeating immediately.
 */
export function getDailyMindfulNote(
  dateKey: string,
  tone: EmotionalTone,
  offsetIndex = 0
): MindfulNote {
  const toneMatched = DAILY_MINDFUL_NOTES.filter((n) => n.tone === tone);
  const others = DAILY_MINDFUL_NOTES.filter((n) => n.tone !== tone);
  const orderedPool = [...toneMatched, ...others];

  const baseIdx = hashDateKey(dateKey, tone.length * 31 + 17) % toneMatched.length;
  const finalIdx = (baseIdx + Math.max(0, offsetIndex)) % orderedPool.length;
  return orderedPool[finalIdx];
}

export interface SisterConversationMessage {
  primary: string;
  secondary?: string;
}

/**
 * Unified single-box conversational voice for Daily Sister.
 * Silently uses time-of-day, mood, sleep hours, and Rest Day behind the scenes
 * with zero mode tags or academic headers.
 * chatOffset === 0 -> warm time-of-day greeting; chatOffset > 0 -> gentle ongoing chat.
 */
export function getSisterConversation(params: {
  period: SisterPeriod;
  tone: EmotionalTone;
  isLateNight?: boolean;
  sleepMinutes?: number;
  sleepHours?: number;
  subEmotions?: string[];
  isRestDay?: boolean;
  dateKey: string;
  language: AppLanguage;
  chatOffset?: number;
  userContext?: SisterUserContext;
}): SisterConversationMessage {
  const {
    period,
    tone,
    isLateNight,
    sleepMinutes,
    sleepHours,
    subEmotions,
    isRestDay,
    dateKey,
    language,
    chatOffset = 0,
    userContext,
  } = params;
  const isEn = language === 'en';

  if (chatOffset === 0) {
    // Priority 1: Rest Day -> warm Rest Day greeting from the primary engine
    if (isRestDay) {
      return isEn
        ? {
            primary:
              'Rest fully today — everything else can wait 🌿 Your Self-Care Days are safely protected and your cats are fed and resting beside you.',
            secondary:
              'Take a slow breath, sip warm water, and feel free to check in, jot a light note, or pet your cats whenever you like.',
          }
        : {
            primary:
              'วันนี้พักผ่อนให้เต็มที่นะ เรื่องอื่นเอาไว้ก่อนได้เลย 🌿 พี่ช่วยรักษาวันดูแลตัวเองต่อเนื่องและดูแลความอิ่มให้น้องแมวเรียบร้อยแล้ว',
            secondary:
              'ดื่มน้ำอุ่นๆ หายใจช้าๆ แค่เช็กอินความรู้สึก เขียนโน้ตเบาๆ หรือแวะลูบหัวน้องแมวเล่นก็เก่งมากแล้วค่ะ',
          };
    }

    const todayMoodScore = userContext?.moodScore ?? userContext?.todayLog?.moodScore;
    const hasTodayMood = typeof todayMoodScore === 'number';

    // Priority 2: If user explicitly logged today's mood, skip late-night, short-sleep, & milestone overrides
    // and go straight to the 3-part dynamic engine tailored to today's mood (1..5).
    if (!hasTodayMood) {
      // Priority 3: Past-midnight late-night care (only when today's mood hasn't been logged/changed yet)
      if (isLateNight && (period === 'night' || period === 'evening')) {
        const pair = getAdaptiveSisterGreeting({
          period,
          tone,
          isLateNight,
          sleepMinutes,
          sleepHours,
          subEmotions,
          dateKey,
          language,
        });
        return {
          primary: pair.headline,
          secondary: pair.subtext,
        };
      }

      // Priority 3b: Morning short-sleep (< 6h) care when today's mood hasn't been logged yet
      const resolvedSleepMins =
        resolveSleepMinutes({ sleepMinutes, sleepHours }) ??
        resolveSleepMinutes(userContext?.todayLog);
      if (
        period === 'morning' &&
        resolvedSleepMins !== null &&
        resolvedSleepMins > 0 &&
        resolvedSleepMins < 360
      ) {
        const pair = getAdaptiveSisterGreeting({
          period,
          tone,
          isLateNight: false,
          sleepMinutes: resolvedSleepMins,
          subEmotions,
          dateKey,
          language,
        });
        return {
          primary: pair.headline,
          secondary: pair.subtext,
        };
      }
    }

    // Priority 4 & 5: One-time Milestones (only when !hasTodayMood) -> 3-Part Dynamic Engine
    const dynamic = buildDynamicSisterMessage({
      period,
      tone,
      dateKey,
      language,
      chatOffset: 0,
      userContext,
    });
    return {
      primary: dynamic.primary,
      secondary: dynamic.secondary,
    };
  }

  if (chatOffset > 0 && chatOffset % 2 === 1 && !isRestDay) {
    const dynamic = buildDynamicSisterMessage({
      period,
      tone,
      dateKey,
      language,
      chatOffset,
      userContext,
    });
    return {
      primary: dynamic.primary,
      secondary: dynamic.secondary,
    };
  }

  const note = getDailyMindfulNote(
    dateKey,
    tone,
    isRestDay ? chatOffset - 1 : Math.floor((chatOffset - 1) / 2)
  );
  return {
    primary: isEn ? note.quoteEn : note.quoteTh,
    secondary: isEn ? note.tipEn : note.tipTh,
  };
}

/**
 * Friendly, non-judgmental goal reminder micro-copy.
 * Replaces task-commanding phrasing with warm, pressure-free invitations.
 */
export function getNonJudgmentalGoalNudge(
  actionLabel: string,
  hour: number,
  tone: EmotionalTone = 'gentle',
  language: AppLanguage = 'th'
): string {
  const isEn = language === 'en';
  const isEveningOrNight = hour >= 18 || hour < 5;
  const trimmed = actionLabel.trim();
  const shortLabel = trimmed.length > 26 ? `${trimmed.slice(0, 25)}…` : trimmed;

  if (tone === 'compassion') {
    if (isEn) {
      return isEveningOrNight
        ? `Soft check-in: 2 mins on “${shortLabel}” is great, or rest tonight.`
        : `Gentle nudge: a tiny step on “${shortLabel}” is plenty, or rest anytime.`;
    }
    return isEveningOrNight
      ? `สะกิดเบาๆ ถ้าไหวลองขยับ “${shortLabel}” สัก 2 นาทีนะ ถ้าล้าพักได้เลย`
      : `แวะทักเบาๆ ลองขยับ “${shortLabel}” สัก 2 นาทีไหม เหนื่อยก็พักได้นะ`;
  }

  if (tone === 'momentum') {
    if (isEn) {
      return isEveningOrNight
        ? `Great energy today! Quick 2-min touch on “${shortLabel}” before rest?`
        : `Bright focus today — ready for a light step on “${shortLabel}”?`;
    }
    return isEveningOrNight
      ? `วันนี้พลังดีมาก แวะเก็บ “${shortLabel}” อีกนิดก่อนพักผ่อนไหม?`
      : `จังหวะดีเลย แวะขยับ “${shortLabel}” เบาๆ ต่อยอดพลังบวกกันนะ`;
  }

  // Gentle / default tone
  if (isEn) {
    return isEveningOrNight
      ? `Evening hello — 2 calm mins for “${shortLabel}”, or rest tonight.`
      : `Gentle nudge: 2 spare mins for “${shortLabel}”? Resting is okay too.`;
  }
  return isEveningOrNight
    ? `สะกิดเบาๆ เย็นนี้ลองขยับ “${shortLabel}” สัก 2 นาทีไหม ล้าก็พักได้นะ`
    : `สะกิดเบาๆ พอมี 2 นาทีขยับ “${shortLabel}” ไหม เหนื่อยก็พักก่อนได้นะ`;
}

/**
 * Warm Positive Psychology & Self-Compassion affirmations upon checking in a goal.
 */
export function getWarmCheckinFeedback(
  isMiniHabit: boolean,
  language: AppLanguage = 'th'
): string {
  const isEn = language === 'en';
  if (isMiniHabit) {
    const miniPool = isEn
      ? [
          'Even on a low-energy day, you still showed up gently — thank you for being kind to yourself.',
          'A tiny 2-minute step still keeps your promise alive. Be proud of showing up today!',
          'Small steps count just as much as big ones — you honored your energy beautifully.',
        ]
      : [
          'ถึงวันนี้จะเหนื่อย แต่ก็ยังแวะมาดูแลตัวเองด้วยก้าวเล็กๆ ขอบคุณที่ใจดีกับตัวเองนะ',
          'ก้าวเล็กๆ แค่ไม่กี่นาทีก็รักษาความสม่ำเสมอไว้ได้แล้ว เก่งมากเลยนะคนเก่ง',
          'ไม่จำเป็นต้องทำเยอะทุกวัน แค่ไม่ทิ้งตัวเองในวันที่ล้าก็น่าภูมิใจที่สุดแล้ว',
        ];
    return miniPool[Math.floor(Date.now() / 1000) % miniPool.length];
  }

  const fullPool = isEn
    ? [
        'Well done! Every small promise you keep builds quiet confidence from within.',
        'You showed up for yourself today — take a breath and let yourself feel proud.',
        'Steady steps like this are how big dreams quietly come true. Treat yourself kindly today!',
      ]
    : [
        'เก่งมากเลย! ทุกครั้งที่ทำตามสัญญาเล็กๆ ให้ตัวเอง คุณกำลังสร้างความเชื่อมั่นให้หัวใจนะ',
        'ทำสำเร็จไปอีกหนึ่งก้าวแล้ว แวะยิ้มแล้วชื่นชมตัวเองสัก 5 วินาทีนะคนเก่ง',
        'ความสม่ำเสมอที่อ่อนโยนแบบนี้แหละที่พาเราไปถึงเป้าหมายใหญ่ได้จริง อย่าลืมให้รางวัลตัวเองด้วยนะ',
      ];
  return fullPool[Math.floor(Date.now() / 1000) % fullPool.length];
}
