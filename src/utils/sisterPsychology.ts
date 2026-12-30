import type { AppLanguage, DailyTrackerLog, OnboardingLifestyleProfile } from '../types/journal';
import { resolveSleepMinutes } from '../services/weatherAndHealth';
import {
  buildDynamicSisterMessage,
  type SisterUserContext,
} from './sisterMessageEngine';
import { readOnboardingLifestyleProfile } from './onboardingProfile';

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

export type SisterMindfulCategory =
  | 'affirmation'
  | 'inspiration'
  | 'healing'
  | 'gratitude'
  | 'reflect'
  | 'motivation';

export interface MindfulCategoryMeta {
  id: SisterMindfulCategory;
  emoji: string;
  labelTh: string;
  labelEn: string;
  badgeClass: string;
}

export const MINDFUL_CATEGORY_META: Record<SisterMindfulCategory, MindfulCategoryMeta> = {
  affirmation: {
    id: 'affirmation',
    emoji: '✨',
    labelTh: 'Affirmation',
    labelEn: 'Affirmation',
    badgeClass:
      'bg-amber-500/12 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200 border-amber-500/25',
  },
  inspiration: {
    id: 'inspiration',
    emoji: '💡',
    labelTh: 'Inspiration',
    labelEn: 'Inspiration',
    badgeClass:
      'bg-sky-500/12 text-sky-800 dark:bg-sky-400/15 dark:text-sky-200 border-sky-500/25',
  },
  healing: {
    id: 'healing',
    emoji: '💗',
    labelTh: 'Healing',
    labelEn: 'Healing',
    badgeClass:
      'bg-rose-500/12 text-rose-800 dark:bg-rose-400/15 dark:text-rose-200 border-rose-500/25',
  },
  gratitude: {
    id: 'gratitude',
    emoji: '🙏',
    labelTh: 'Gratitude',
    labelEn: 'Gratitude',
    badgeClass:
      'bg-emerald-500/12 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200 border-emerald-500/25',
  },
  reflect: {
    id: 'reflect',
    emoji: '🪞',
    labelTh: 'Reflect',
    labelEn: 'Reflect',
    badgeClass:
      'bg-violet-500/12 text-violet-800 dark:bg-violet-400/15 dark:text-violet-200 border-violet-500/25',
  },
  motivation: {
    id: 'motivation',
    emoji: '🔥',
    labelTh: 'Motivation',
    labelEn: 'Motivation',
    badgeClass:
      'bg-orange-500/12 text-orange-800 dark:bg-orange-400/15 dark:text-orange-200 border-orange-500/25',
  },
};

export interface MindfulNote {
  id: string;
  tone: EmotionalTone;
  category: SisterMindfulCategory;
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
  moodScoreOverride?: 1 | 2 | 3 | 4 | 5;
  sleepMinutes?: number | null;
  completedGoalsToday?: number;
  totalActiveGoals?: number;
  onboardingProfile?: OnboardingLifestyleProfile | null;
}): AdaptiveToneResult {
  const {
    todayLog,
    moodScoreOverride,
    completedGoalsToday = 0,
    totalActiveGoals = 0,
    onboardingProfile: onboardingProfileParam,
  } = params;

  const isRestDay = Boolean(todayLog?.restDay);
  const moodScore = moodScoreOverride ?? todayLog?.moodScore;
  const sleepMinutes =
    params.sleepMinutes !== undefined ? params.sleepMinutes : resolveSleepMinutes(todayLog);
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

  // Priority 4b: When today's sleep isn't logged yet, respect user's onboarding profile
  const onboardingProfile = onboardingProfileParam || readOnboardingLifestyleProfile();
  if (sleepMinutes === null && onboardingProfile?.sleepBand === 'under_6') {
    return {
      tone: 'compassion',
      reason: 'low-sleep',
      labelTh: 'โทนดูแลพลังงาน · ช่วงนี้นอนน้อย ค่อยๆ ไปนะ',
      labelEn: 'Low-Sleep Care · Extra Gentle Pace',
      accentTextClass: 'text-[#8A5A2B] dark:text-[#EBB986]',
      surfaceClass:
        'bg-[#FCF7EE] dark:bg-[#221D16] border-[#E8D8BE] dark:border-[#6A563B]/45',
    };
  }
  if (
    onboardingProfile?.startPace === 'gentle' &&
    onboardingProfile?.supportAreas?.includes('rest_heart')
  ) {
    return {
      tone: 'compassion',
      reason: 'steady',
      labelTh: 'โทนอบอุ่นเบาสบาย · พักใจค่อยเป็นค่อยไป',
      labelEn: 'Gentle Start · Rest & Unwind',
      accentTextClass: 'text-[#8E5346] dark:text-[#F0B4A6]',
      surfaceClass:
        'bg-[#FDF6F2] dark:bg-[#231B19] border-[#E7CFC4] dark:border-[#6A4A42]/45',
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

// General period/tone greetings are composed dynamically by `buildDynamicSisterMessage`
// in `src/utils/sisterMessageEngine.ts`. `getAdaptiveSisterGreeting` below is retained
// for the two dedicated care overrides (late-night past midnight and morning short sleep < 6h).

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

  // Onboarding personalization (Q1 supportAreas & Q2 startPace, plus legacy rhythm/sleep fallback)
  const lifestyle = readOnboardingLifestyleProfile();
  if (variantOffset === 0 && lifestyle) {
    const primarySupport = lifestyle.supportAreas?.[0];
    const startPace = lifestyle.startPace;
    if (primarySupport || startPace) {
      const isSteady = startPace === 'steady';
      if (primarySupport === 'rest_heart') {
        return isEn
          ? isSteady
            ? {
                headline: 'Let us keep your calm, steady rhythm going today 🌿',
                subtext:
                  'Checking in on your mind regularly builds real inner steadiness — take a breath and track your calm habit at your own pace.',
              }
            : {
                headline: 'Hello! Today we are focusing gently on rest & unwinding 🌿',
                subtext:
                  'Zero rush and zero pressure. Drop your shoulders, breathe softly, and do just what feels light today.',
              }
          : isSteady
          ? {
              headline: 'วันนี้มาดูแลใจให้สงบและสม่ำเสมอไปด้วยกันนะ 🌿',
              subtext:
                'การให้เวลากับการพักใจอย่างต่อเนื่องช่วยให้ใจแข็งแรงขึ้นจริง ค่อยๆ เก็บเป้าหมายพักใจของวันนี้กันค่ะ',
            }
          : {
              headline: 'สวัสดีค่ะ ช่วงนี้เรามาเน้นพักใจและคลายเหนื่อยแบบค่อยเป็นค่อยไปนะ 🌿',
              subtext:
                'ไม่ต้องรีบ ไม่ต้องกดดันตัวเองเลย แค่หายใจช้าๆ และดูแลใจเท่าที่ไหววันนี้ก็เก่งมากแล้วค่ะ',
            };
      }
      if (primarySupport === 'sleep_health') {
        return isEn
          ? isSteady
            ? {
                headline: 'Ready for a steady day of sleep & health care? 💧',
                subtext:
                  'Consistent hydration, stretching, and restful nights add up fast. Let us track today’s goals together!',
              }
            : {
                headline: 'Gentle care for your body and rest today 💧',
                subtext:
                  'Start lightly — a glass of water, a short stretch, or turning in a little earlier tonight is already a wonderful win.',
              }
          : isSteady
          ? {
              headline: 'วันนี้มาเก็บเป้าหมายสุขภาพและการนอนให้ต่อเนื่องกันนะ 💧',
              subtext:
                'ดื่มน้ำ ยืดเหยียด และเข้านอนให้ได้ตามจังหวะที่ตั้งใจไว้ พี่สาวคอยเชียร์และช่วยติดตามอยู่ตรงนี้ค่ะ',
            }
          : {
              headline: 'วันนี้มาดูแลร่างกายกับเวลานอนแบบสบายๆ ไม่ฝืนกันนะ 💧',
              subtext:
                'เริ่มจากเรื่องง่ายๆ อย่างจิบน้ำ ยืดเส้นเบาๆ หรือพักสายตาก่อนนอน แค่นี้ร่างกายก็ขอบคุณคุณมากแล้วค่ะ',
            };
      }
      if (primarySupport === 'light_work_money') {
        return isEn
          ? isSteady
            ? {
                headline: 'Clear focus for your work & money track today ✨',
                subtext:
                  'Let us keep your priorities sharp and your spending logged steadily — small daily discipline makes a big difference.',
              }
            : {
                headline: 'Let us handle work & money lightly, one small step at a time ✨',
                subtext:
                  'No need to fix everything today. Pick one priority or jot down today’s spending calmly and let the rest breathe.',
              }
          : isSteady
          ? {
              headline: 'วันนี้มาโฟกัสงานสำคัญและติดตามการเงินให้เป็นระบบกันนะ ✨',
              subtext:
                'จัดลำดับสิ่งที่ต้องทำและจดรายจ่ายให้สม่ำเสมอ พี่สาวจะช่วยเป็นเพื่อนคู่คิดให้คุณเดินตามเป้าได้จริงค่ะ',
            }
          : {
              headline: 'วันนี้มาจัดการงานกับเงินแบบเบาๆ ทีละเรื่องกันนะ ✨',
              subtext:
                'ไม่ต้องเร่งให้เป๊ะทุกอย่าง แค่เลือกงานสำคัญ 1 อย่างหรือจดรายจ่ายวันนี้แบบไม่กดดันก็เยี่ยมมากแล้วค่ะ',
            };
      }
      if (primarySupport === 'journal_reflect') {
        return isEn
          ? isSteady
            ? {
                headline: 'A steady space to read, jot, and reflect today 📖',
                subtext:
                  'Showing up regularly for reading and self-reflection sharpens your clarity over time. Ready to log today’s progress?',
              }
            : {
                headline: 'Welcome back — let us reflect gently at your own pace 📖',
                subtext:
                  'Even a few pages or a single quiet sentence about your day is enough to keep your inner compass clear.',
              }
          : isSteady
          ? {
              headline: 'วันนี้มาเติมอาหารใจด้วยการอ่านและทบทวนตัวเองให้ต่อเนื่องกันนะ 📖',
              subtext:
                'การอ่านและบันทึกอย่างสม่ำเสมอช่วยให้เราเข้าใจตัวเองชัดขึ้นทุกวัน แวะเก็บเป้าหมายวันนี้กันค่ะ',
            }
          : {
              headline: 'วันนี้มาจดบันทึกและทบทวนตัวเองแบบสบายๆ กันนะ 📖',
              subtext:
                'ไม่ต้องเขียนยาวหรืออ่านเยอะเลย แค่แวะอ่านไม่กี่หน้าหรือจดความรู้สึกสั้นๆ ก็มีความหมายมากแล้วค่ะ',
            };
      }
    }

    if (period === 'morning' && resolvedSleepMins === null) {
      if (lifestyle.sleepBand === 'under_6') {
        return isEn
          ? {
              headline:
                'You have been getting under 6 hours of sleep lately — let us take this morning extra gently 💛',
              subtext:
                'Sip some water, drop your shoulders, and pick just one gentle step today. No rushing needed.',
            }
          : {
              headline:
                'ช่วงนี้นอนน้อยกว่า 6 ชม. เช้านี้ค่อยๆ ไปแบบไม่กดดันตัวเองนะ 💛',
              subtext:
                'จิบน้ำอุ่นๆ ผ่อนไหล่ลงเบาๆ แล้วเลือกทำแค่ก้าวเล็กๆ ที่ไหวก็เก่งมากๆ แล้วค่ะ',
            };
      }

      if (tone === 'gentle' && lifestyle.morningRhythm) {
        if (lifestyle.morningRhythm === 'early_bird') {
          return isEn
            ? {
                headline: 'Fresh morning energy! Let us start smoothly one small step at a time ☀️',
                subtext:
                  'Great rhythm this morning — pick one light goal to warm up and remember to pace your rests too.',
              }
            : {
                headline: 'อรุณสวัสดิ์ค่ะคนเก่ง เช้านี้สดใสพร้อมลุยแบบสบายๆ กันทีละก้าวนะ ☀️',
                subtext:
                  'จังหวะดีเลย ลองเลือกเป้าหมายเริ่มต้นสักข้อมาวอร์มอัพเช้านี้ แล้วอย่าลืมเผื่อเวลาพักระหว่างวันด้วยนะ',
              };
        }
        if (lifestyle.morningRhythm === 'gentle_coffee') {
          return isEn
            ? {
                headline: 'Slow morning hello — enjoy your coffee and warm up at your own pace ☕',
                subtext:
                  'No need to rush right out of bed. Take a calm breath and check in whenever you feel ready.',
              }
            : {
                headline: 'อรุณสวัสดิ์ค่ะ ค่อยๆ ตื่นจิบกาแฟหรือน้ำอุ่นให้สบายใจก่อนนะ ☕',
                subtext:
                  'ไม่ต้องรีบเร่งตั้งแต่เช้า หายใจลึกๆ สักครู่แล้วค่อยๆ เริ่มก้าวแรกในจังหวะที่พอดีกับใจค่ะ',
              };
        }
        if (lifestyle.morningRhythm === 'relaxed') {
          return isEn
            ? {
                headline: 'Easy, unhurried morning — go at whatever rhythm feels kind today 🌿',
                subtext:
                  'Your day belongs to you. Start with whichever light thing feels easiest right now.',
              }
            : {
                headline: 'สวัสดีเช้าวันสบายๆ ค่ะ วันนี้ปล่อยจังหวะไปตามใจแบบไม่ต้องฝืนนะ 🌿',
                subtext:
                  'เลือกทำแค่เรื่องเล็กๆ ที่รู้สึกเบาสบายใจที่สุดก่อน พี่สาวจะอยู่เป็นเพื่อนตรงนี้เสมอค่ะ',
              };
        }
      }
    }
  }

  // Fallback to the active 3-part dynamic engine for any non-override invocation
  const fallback = buildDynamicSisterMessage({
    period,
    tone,
    dateKey,
    language,
    chatOffset: Math.max(0, variantOffset),
  });
  return {
    headline: fallback.primary,
    subtext: fallback.secondary,
  };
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
    category: 'healing',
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
    category: 'healing',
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
    category: 'healing',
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
    category: 'healing',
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
    category: 'healing',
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
    category: 'healing',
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
    category: 'healing',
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
    category: 'motivation',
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
    category: 'motivation',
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
    category: 'reflect',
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
    category: 'reflect',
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
    category: 'reflect',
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
    category: 'gratitude',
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
    category: 'reflect',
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
    category: 'motivation',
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
    category: 'motivation',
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
    category: 'motivation',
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
    category: 'reflect',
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
    category: 'motivation',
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
    category: 'gratitude',
    pillarTh: 'ชื่นชมตัวเองอย่างจริงใจ',
    pillarEn: 'Savoring Success',
    quoteTh: 'อย่าเพิ่งรีบไปเป้าหมายถัดไปจนลืมกอดตัวเองแล้วบอกว่า วันนี้เก่งมากนะ',
    quoteEn: 'Pause before the next goal and tell yourself: I really showed up today.',
    tipTh: 'ความสำเร็จเล็กๆ ที่เราตั้งใจชื่นชมตัวเองนี่แหละ คือกำลังใจที่อบอุ่นและอยู่กับเราได้นานที่สุดเลย',
    tipEn: 'Pausing to celebrate small wins is the warmest kind of encouragement you can give yourself.',
  },
];

/* ========================================================================== *
 * NEW LIBRARY 1: DAILY_AFFIRMATIONS (Morning — 8 per tone × 3 tones = 24)
 * ========================================================================== */
export const DAILY_AFFIRMATIONS: MindfulNote[] = [
  // --- COMPASSION (เหนื่อย / เครียด / นอนน้อย) ---
  {
    id: 'af-comp-1',
    tone: 'compassion',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“วันนี้ฉันอนุญาตให้ตัวเองพัก และใจดีกับตัวเองก่อนสิ่งอื่น”',
    quoteEn: '“Today I give myself permission to rest and be kind to myself first.”',
    tipTh: 'ลองอ่านประโยคนี้ช้าๆ ในใจพร้อมผ่อนไหล่ลง เช้านี้ไม่ต้องเร่งพิสูจน์อะไรกับใครเลยนะ',
    tipEn: 'Read this slowly while dropping your shoulders — nothing needs to be proven this morning.',
  },
  {
    id: 'af-comp-2',
    tone: 'compassion',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“ฉันทำดีที่สุดเท่าที่พลังวันนี้มี และแค่นั้นก็เพียงพอแล้ว”',
    quoteEn: '“I do my best with the energy I have today, and that is truly enough.”',
    tipTh: 'วันไหนแรงน้อย แค่ผ่านวันไปได้อย่างอ่อนโยนก็เก่งมากๆ แล้วค่ะ',
    tipEn: 'On lower-energy days, moving through the hours gently is already a real win.',
  },
  {
    id: 'af-comp-3',
    tone: 'compassion',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“ฉันปลอดภัยที่จะเดินช้าลง และไม่จำเป็นต้องแบกทุกเรื่องไว้คนเดียว”',
    quoteEn: '“I am safe to slow down, and I do not have to carry everything alone.”',
    tipTh: 'เรื่องไหนหนักเกินไปสำหรับเช้านี้ วางพักไว้ข้างตัวก่อนได้เสมอนะ',
    tipEn: 'Anything too heavy for this morning can wait calmly on the shelf.',
  },
  {
    id: 'af-comp-4',
    tone: 'compassion',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“ความเหนื่อยไม่ได้ลดคุณค่าของฉัน มันแค่เตือนให้ฉันดูแลหัวใจตัวเอง”',
    quoteEn: '“Being tired never lowers my worth; it simply reminds me to care for my heart.”',
    tipTh: 'ลองจิบน้ำอุ่นๆ สักแก้วแล้วบอกขอบคุณร่างกายที่ยังอยู่ข้างกันนะ',
    tipEn: 'Take a warm sip of water and thank your body for staying with you.',
  },
  {
    id: 'af-comp-5',
    tone: 'compassion',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“วันนี้ฉันเลือกวางความกังวลที่ยังมาไม่ถึง แล้วอยู่กับลมหายใจตรงหน้า”',
    quoteEn: '“Today I set down worries that have not arrived and stay with this breath.”',
    tipTh: 'หายใจเข้าเบาๆ แล้วเป่าออกยาวๆ ให้ใจกลับมามีพื้นที่โล่งอีกครั้งนะ',
    tipEn: 'Take one soft inhale and a longer exhale to give your mind room to breathe.',
  },
  {
    id: 'af-comp-6',
    tone: 'compassion',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“ฉันสมควรได้รับความอ่อนโยนจากตัวเอง เหมือนที่ฉันมอบให้คนที่รัก”',
    quoteEn: '“I deserve the same gentleness from myself that I give to the people I love.”',
    tipTh: 'ถ้าวันนี้เผลอดุตัวเอง ให้รีบเปลี่ยนน้ำเสียงเป็นคำปลอบนุ่มๆ ทันทีเลยนะ',
    tipEn: 'Whenever your inner voice turns harsh, soften it right away as if speaking to a friend.',
  },
  {
    id: 'af-comp-7',
    tone: 'compassion',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“แม้ก้าววันนี้จะเล็กแค่ไหน ฉันก็ยังภูมิใจที่ตัวเองยังค่อยๆ เดินอยู่”',
    quoteEn: '“No matter how small my step is today, I am proud that I am still gently moving.”',
    tipTh: 'เลือกทำเรื่องเบาๆ แค่ 1 อย่างก็ถือว่าดูแลวันนี้อย่างดีที่สุดแล้วค่ะ',
    tipEn: 'One tiny gentle action is more than enough to honor today.',
  },
  {
    id: 'af-comp-8',
    tone: 'compassion',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“ฉันให้อภัยตัวเองกับเรื่องเมื่อวาน และต้อนรับเช้านี้ด้วยใจที่เบาลง”',
    quoteEn: '“I forgive myself for yesterday and greet this morning with a lighter heart.”',
    tipTh: 'ทุกเช้าคือโอกาสเริ่มต้นใหม่แบบไม่ติดค้างอะไรจากเมื่อวานเลยนะ',
    tipEn: 'Every morning is a fresh chapter with zero leftover debt from yesterday.',
  },

  // --- GENTLE (เฉยๆ / ปกติ) ---
  {
    id: 'af-gen-1',
    tone: 'gentle',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“ฉันก้าวไปข้างหน้าในจังหวะของตัวเองได้อย่างมั่นคงเสมอ”',
    quoteEn: '“I move forward steadily at my own comfortable pace.”',
    tipTh: 'ไม่ต้องเทียบความเร็วกับใคร แค่รักษาจังหวะที่สบายใจของตัวเองก็ไปได้ไกลแล้วค่ะ',
    tipEn: 'No need to match anyone else’s speed — your natural rhythm carries you far.',
  },
  {
    id: 'af-gen-2',
    tone: 'gentle',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“ฉันจัดการเรื่องตรงหน้าได้ทีละอย่าง ด้วยใจที่นิ่งและชัดเจน”',
    quoteEn: '“I handle what is in front of me one step at a time, with calm clarity.”',
    tipTh: 'เลือกเรื่องแรกที่อยากเริ่มเช้านี้เพียง 1 เรื่อง แล้วค่อยๆ ทำไปแบบไม่ต้องรีบนะ',
    tipEn: 'Pick just one starting point this morning and let the rest line up calmly.',
  },
  {
    id: 'af-gen-3',
    tone: 'gentle',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“วันธรรมดาของฉันมีคุณค่า และเต็มไปด้วยโอกาสดีๆ เล็กๆ ให้ค้นพบ”',
    quoteEn: '“My ordinary days hold quiet value and small good moments waiting to be noticed.”',
    tipTh: 'ลองสังเกตเรื่องเล็กๆ ที่ทำให้ยิ้มได้ระหว่างวันดูนะ ใจจะอิ่มขึ้นเยอะเลย',
    tipEn: 'Keep an eye out for one tiny pleasant detail today to savor.',
  },
  {
    id: 'af-gen-4',
    tone: 'gentle',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“ทุกนิสัยเล็กๆ ที่ฉันดูแลวันนี้ กำลังสร้างชีวิตที่ฉันสบายใจในวันข้างหน้า”',
    quoteEn: '“Every small habit I tend today quietly shapes a calmer tomorrow.”',
    tipTh: 'แค่ดื่มน้ำ จดบันทึก หรือขยับเป้าหมายทีละนิด ก็คือการลงทุนให้ตัวเองแล้วค่ะ',
    tipEn: 'A glass of water, a short note, or a 2-minute habit all compound gently.',
  },
  {
    id: 'af-gen-5',
    tone: 'gentle',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“ฉันรับฟังความต้องการของร่างกายและหัวใจตัวเองได้ดีขึ้นทุกวัน”',
    quoteEn: '“I listen more kindly to what my body and heart need each day.”',
    tipTh: 'ถ้ารู้สึกตึงหรือเริ่มล้าเมื่อไหร่ อนุญาตให้ตัวเองแวะพักสั้นๆ ได้เสมอนะ',
    tipEn: 'Whenever tension creeps in, let yourself take a brief mindful pause.',
  },
  {
    id: 'af-gen-6',
    tone: 'gentle',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“ฉันเปิดใจรับวันใหม่ด้วยความสงบ พร้อมเรียนรู้และยืดหยุ่นไปกับทุกจังหวะ”',
    quoteEn: '“I welcome today with calm openness, ready to adapt with ease.”',
    tipTh: 'ต่อให้แผนมีปรับเปลี่ยนบ้างระหว่างวัน เธอก็รับมือได้อย่างนุ่มนวลแน่นอนค่ะ',
    tipEn: 'Even if plans shift slightly, you can pivot smoothly without stress.',
  },
  {
    id: 'af-gen-7',
    tone: 'gentle',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“ฉันเชื่อมั่นในการตัดสินใจเล็กๆ ของตัวเองในวันนี้”',
    quoteEn: '“I trust my steady judgment in every small choice I make today.”',
    tipTh: 'ไม่ต้องสมบูรณ์แบบทุกคำตอบ แค่เลือกสิ่งที่พอดีกับใจในตอนนั้นก็ดีมากแล้ว',
    tipEn: 'Choices do not need to be perfect — choosing what feels grounded is plenty.',
  },
  {
    id: 'af-gen-8',
    tone: 'gentle',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“พื้นที่ในใจฉันกว้างพอสำหรับทั้งความตั้งใจและความผ่อนคลาย”',
    quoteEn: '“My heart has plenty of room for both steady purpose and gentle ease.”',
    tipTh: 'ทำงานหรือดูแลหน้าที่เสร็จแล้ว อย่าลืมเผื่อมุมสบายๆ ให้ตัวเองด้วยนะ',
    tipEn: 'Balance getting things done with small pockets of real enjoyment today.',
  },

  // --- MOMENTUM (สบายใจ / เบิกบาน) ---
  {
    id: 'af-mom-1',
    tone: 'momentum',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“พลังใจดีๆ ของฉันวันนี้ พร้อมสร้างเรื่องน่ารักให้ตัวเองและคนรอบข้าง”',
    quoteEn: '“My bright energy today is ready to create lovely moments for myself and others.”',
    tipTh: 'ใช้ความสดใสเช้านี้หยิบงานหรือเป้าหมายที่ตั้งใจไว้ขึ้นมาต่อยอดให้เต็มที่เลยนะ',
    tipEn: 'Channel this warm morning spark into one priority that truly excites you.',
  },
  {
    id: 'af-mom-2',
    tone: 'momentum',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“ฉันมีความสามารถและพลังมากพอที่จะพาเป้าหมายวันนี้ไปถึงฝั่งอย่างสบายใจ”',
    quoteEn: '“I have the clarity and energy to carry today’s priorities across the finish line.”',
    tipTh: 'เริ่มจากเรื่องที่สำคัญที่สุดก่อนเลย ตอนนี้สมองและหัวใจกำลังพร้อมสุดๆ ค่ะ',
    tipEn: 'Tackle your most meaningful step first while your focus feels crisp.',
  },
  {
    id: 'af-mom-3',
    tone: 'momentum',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“ทุกความพยายามที่ฉันลงมือทำ กำลังดึงดูดจังหวะดีๆ เข้ามาในชีวิต”',
    quoteEn: '“Every thoughtful effort I make invites good momentum into my day.”',
    tipTh: 'รักษาความสม่ำเสมอที่น่ารักนี้ไว้ แล้วอย่าลืมยิ้มภูมิใจให้ตัวเองด้วยนะ',
    tipEn: 'Keep this lovely rhythm flowing and remember to celebrate each milestone.',
  },
  {
    id: 'af-mom-4',
    tone: 'momentum',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“ฉันเติบโตและเก่งขึ้นในแบบของตัวเองทุกวัน และฉันภูมิใจในเส้นทางนี้”',
    quoteEn: '“I grow stronger and wiser in my own way every day, and I am proud of my path.”',
    tipTh: 'ลองนึกถึงหนึ่งอย่างที่วันนี้ทำได้ดีกว่าเมื่อก่อน จะยิ่งมีพลังใจพุ่งเลยค่ะ',
    tipEn: 'Think of one thing you handle more smoothly now than a few months ago.',
  },
  {
    id: 'af-mom-5',
    tone: 'momentum',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“ความเบิกบานของฉันคือพลังบวกที่ช่วยเปิดทางให้ทุกอย่างราบรื่นขึ้น”',
    quoteEn: '“My joyful spirit opens space for things to flow smoothly today.”',
    tipTh: 'พกรอยยิ้มดีๆ นี้ไปด้วยทั้งวัน และแบ่งเวลาพักดื่มน้ำให้พลังอยู่ยาวๆ นะ',
    tipEn: 'Carry this lightness with you and pace your breaks so the spark lasts.',
  },
  {
    id: 'af-mom-6',
    tone: 'momentum',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“ฉันกล้าลองสิ่งใหม่และสนุกกับการเรียนรู้ในวันนี้ได้อย่างมั่นใจ”',
    quoteEn: '“I welcome new ideas and enjoy learning with warm confidence today.”',
    tipTh: 'ถ้ามีไอเดียดีๆ แวบเข้ามาวันนี้ อย่าลืมรีบจดเก็บไว้ในสมุดบันทึกนะ',
    tipEn: 'If a fresh idea sparks today, capture it right away in your journal.',
  },
  {
    id: 'af-mom-7',
    tone: 'momentum',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“ฉันดูแลทั้งความฝันและความสุขปัจจุบันไปพร้อมกันได้อย่างลงตัว”',
    quoteEn: '“I nourish both my long-term dreams and my present joy in harmony.”',
    tipTh: 'ลุยเป้าหมายเสร็จแล้ว อย่าลืมจัดรางวัลเล็กๆ ให้ตัวเองตอนเย็นด้วยนะคะ',
    tipEn: 'After your focused session, save a cozy reward for yourself this evening.',
  },
  {
    id: 'af-mom-8',
    tone: 'momentum',
    category: 'affirmation',
    pillarTh: 'Affirmation เช้านี้',
    pillarEn: 'Morning Affirmation',
    quoteTh: '“วันนี้จะเป็นอีกหนึ่งวันที่เต็มไปด้วยเรื่องราวดีๆ ที่ฉันสร้างขึ้นเอง”',
    quoteEn: '“Today will be another bright chapter shaped by my own kind choices.”',
    tipTh: 'เริ่มก้าวแรกด้วยใจที่สนุกและสบายๆ พี่สาวกับน้องแมวคอยเชียร์อยู่ตรงนี้ค่ะ',
    tipEn: 'Step into the day with joy — Sister and your cats are cheering right beside you.',
  },
];

/* ========================================================================== *
 * NEW LIBRARY 2: DAILY_INSPIRATIONS (Midday & Weekend — 8 per tone = 24)
 * ========================================================================== */
export const DAILY_INSPIRATIONS: MindfulNote[] = [
  // --- COMPASSION ---
  {
    id: 'in-comp-1',
    tone: 'compassion',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Gentle Inspiration',
    quoteTh: 'แม้แต่ต้นไม้ที่แข็งแรงที่สุด ก็มีฤดูที่ต้องผลัดใบเพื่อพักเก็บแรงเหมือนกันนะ',
    quoteEn: 'Even the strongest trees have a quiet season to rest and gather strength.',
    tipTh: 'ช่วงที่รู้สึกช้าลงไม่ได้แปลว่าหยุดโต แต่อาจเป็นช่วงที่รากกำลังแข็งแรงขึ้นอยู่ข้างใต้ก็ได้ค่ะ',
    tipEn: 'Slower seasons are never wasted — roots often grow deepest when things look quiet.',
  },
  {
    id: 'in-comp-2',
    tone: 'compassion',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Gentle Inspiration',
    quoteTh: 'สายน้ำไม่เคยรีบร้อนพุ่งชนหิน แต่ค่อยๆ ไหลโอบล้อมจนผ่านไปได้เสมอ',
    quoteEn: 'Water never forces its way through stone; it flows gently around and still reaches the sea.',
    tipTh: 'ถ้าเรื่องตรงหน้าดูตึงเกินไป ลองถอยมามองอีกมุมแบบนุ่มนวลลงสักนิดดูนะ',
    tipEn: 'When something feels stuck, stepping back for a softer angle often unlocks it.',
  },
  {
    id: 'in-comp-3',
    tone: 'compassion',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Gentle Inspiration',
    quoteTh: 'เพลงที่ไพเราะที่สุดไม่ได้มีแค่ตัวโน้ต แต่มี “จังหวะเงียบ” คั่นไว้ให้หายใจด้วย',
    quoteEn: 'The loveliest music needs quiet rests between notes to sound harmonious.',
    tipTh: 'การเว้นวรรคพักกลางวันหรือวันหยุด คือจังหวะเงียบที่ทำให้ชีวิตทั้งเพลงฟังสบายขึ้นค่ะ',
    tipEn: 'Your midday or weekend pause is the rest that keeps the whole melody sweet.',
  },
  {
    id: 'in-comp-4',
    tone: 'compassion',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Gentle Inspiration',
    quoteTh: 'แสงแดดอ่อนๆ หลังฝนตกมักดูสวยกว่าเดิม เพราะเราเพิ่งผ่านท้องฟ้าครึ้มมา',
    quoteEn: 'Soft sunlight after rain feels warmer because we just walked through grey clouds.',
    tipTh: 'วันที่หนักหนาจะผ่านไปเสมอ และเธอจะได้เห็นความเข้มแข็งน่ารักๆ ของตัวเองชัดขึ้นนะ',
    tipEn: 'Heavy stretches always clear, revealing quiet resilience you did not notice before.',
  },
  {
    id: 'in-comp-5',
    tone: 'compassion',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Gentle Inspiration',
    quoteTh: 'น้องแมวไม่เคยรู้สึกผิดเวลานอนกลางวัน เพราะมันรู้ว่าการพักคือส่วนหนึ่งของการมีชีวิต',
    quoteEn: 'Cats never feel guilty about napping — they know rest is part of living well.',
    tipTh: 'ลองเลียนแบบปรัชญาแมวสัก 10 นาที วางมือถือแล้วเหยียดตัวพักสายตาให้เต็มที่ดูสิ',
    tipEn: 'Borrow a page from your cats for 10 minutes: stretch out and rest guilt-free.',
  },
  {
    id: 'in-comp-6',
    tone: 'compassion',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Gentle Inspiration',
    quoteTh: 'การค่อยๆ ซ่อมใจตัวเองทีละนิด สวยงามเหมือนงานคินสึงิที่เติมทองลงรอยร้าว',
    quoteEn: 'Mending yourself slowly is like kintsugi — gentle care turns tired cracks into gold.',
    tipTh: 'ทุกครั้งที่เธอเลือกดูแลตัวเองแทนที่จะฝืน เธอกำลังทำให้ใจแข็งแรงขึ้นอย่างอ่อนโยนเลยนะ',
    tipEn: 'Each time you choose care over pushing through, your inner strength deepens.',
  },
  {
    id: 'in-comp-7',
    tone: 'compassion',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Gentle Inspiration',
    quoteTh: 'ไม่ต้องสว่างไสวเหมือนพระอาทิตย์ทุกวัน เป็นโคมไฟอุ่นๆ ให้ตัวเองก็พอแล้ว',
    quoteEn: 'You do not have to blaze like the sun every day — being a warm bedside lamp is enough.',
    tipTh: 'ใช้แสงที่มีวันนี้ดูแลแค่พื้นที่เล็กๆ รอบตัวให้สบายใจก็ยอดเยี่ยมแล้วค่ะ',
    tipEn: 'Let today’s gentle glow simply light the cozy space right around you.',
  },
  {
    id: 'in-comp-8',
    tone: 'compassion',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Gentle Inspiration',
    quoteTh: 'การเปลี่ยนจังหวะจาก “เร่งให้เสร็จ” เป็น “ดูแลให้ไหว” คือภูมิปัญญาของคนรักตัวเอง',
    quoteEn: 'Shifting from “rush to finish” to “pace what is sustainable” is deep self-wisdom.',
    tipTh: 'ช่วงที่เหลือของวันนี้ ลองเลือกทำแค่สิ่งจำเป็นแล้วให้รางวัลตัวเองด้วยการพักนะ',
    tipEn: 'Focus only on what truly matters for the rest of today, then unwind kindly.',
  },

  // --- GENTLE ---
  {
    id: 'in-gen-1',
    tone: 'gentle',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Gentle Inspiration',
    quoteTh: 'ความสงสัยใคร่รู้เล็กๆ หนึ่งอย่าง มักเปลี่ยนวันธรรมดาให้สนุกขึ้นได้อย่างไม่น่าเชื่อ',
    quoteEn: 'One tiny spark of curiosity can turn an ordinary afternoon surprisingly bright.',
    tipTh: 'ลองสังเกตสิ่งใหม่ๆ รอบตัวสัก 1 อย่างวันนี้ เช่น เมนูใหม่ เพลงใหม่ หรือมุมมองใหม่ดูนะ',
    tipEn: 'Try noticing one small new thing today — a fresh song, flavor, or detail outside.',
  },
  {
    id: 'in-gen-2',
    tone: 'gentle',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Gentle Inspiration',
    quoteTh: 'ไอเดียดีๆ มักไม่ได้มาตอนเรานั่งจ้องจอ แต่ชอบโผล่มาตอนเราลุกไปเดินหรือชงน้ำดื่ม',
    quoteEn: 'Good ideas rarely arrive while staring hard at a screen — they visit during small walks.',
    tipTh: 'ถ้าคิดอะไรไม่ออก ลองลุกเปลี่ยนอิริยาบถสัก 3 นาที ให้สมองได้หายใจกว้างๆ ดูสิ',
    tipEn: 'If your thoughts feel foggy, stand up for 3 minutes and let your mind wander freely.',
  },
  {
    id: 'in-gen-3',
    tone: 'gentle',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Gentle Inspiration',
    quoteTh: 'ชีวิตที่สมดุลไม่ได้แปลว่าทุกวันต้องเท่ากันเป๊ะ แต่คือการรู้ว่าตอนไหนควรขยับและตอนไหนควรผ่อน',
    quoteEn: 'Balance is not rigid perfection — it is knowing when to lean in and when to soften.',
    tipTh: 'ลองฟังสัญญาณร่างกายตอนนี้ดูสิ ว่าช่วงบ่ายหรือวันหยุดนี้อยากเติมพลังแบบไหนที่สุด',
    tipEn: 'Check in with your body right now: does it crave quiet rest or light movement?',
  },
  {
    id: 'in-gen-4',
    tone: 'gentle',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Gentle Inspiration',
    quoteTh: 'การจัดมุมเล็กๆ ให้เป็นระเบียบเพียง 5 นาที ช่วยให้ความคิดในหัวโล่งตามไปด้วยทันที',
    quoteEn: 'Tidying one small corner for 5 minutes often clears surprising space in your mind.',
    tipTh: 'ลองเก็บแก้วน้ำ กระดาษ หรือจัดโต๊ะตรงหน้าสักนิด จะรู้สึกสดชื่นขึ้นเหมือนรีเซ็ตวันใหม่เลย',
    tipEn: 'Clear just one small surface near you and feel the instant mental refresh.',
  },
  {
    id: 'in-gen-5',
    tone: 'gentle',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Gentle Inspiration',
    quoteTh: 'เรื่องใหญ่แทบทั้งหมดบนโลก ล้วนถูกประกอบขึ้นจากเรื่องเล็กๆ ที่คนลงมือทำอย่างใจเย็น',
    quoteEn: 'Almost everything meaningful is built from small pieces placed calmly over time.',
    tipTh: 'ไม่ต้องมองภาพใหญ่จนท้อ แค่วาง “อิฐก้อนเล็ก” ของวันนี้ให้เรียบร้อยก็พอแล้วค่ะ',
    tipEn: 'You only need to place today’s single small brick — the rest builds naturally.',
  },
  {
    id: 'in-gen-6',
    tone: 'gentle',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Gentle Inspiration',
    quoteTh: 'การเปลี่ยนคำว่า “ต้องทำ” เป็น “ฉันเลือกทำเพื่อตัวเอง” ทำให้ภาระกลายเป็นของขวัญได้ทันที',
    quoteEn: 'Changing “I have to” into “I choose this for myself” turns chores into care.',
    tipTh: 'ลองมองเป้าหมายหรือกิจวัตรวันนี้ว่าเป็นของขวัญที่เธอทำให้ตัวเองในอนาคตดูนะ',
    tipEn: 'See one routine today as a quiet gift you are handing to future-you.',
  },
  {
    id: 'in-gen-7',
    tone: 'gentle',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Gentle Inspiration',
    quoteTh: 'บางครั้งคำตอบที่เราตามหา ไม่ได้อยู่ไกลเลย แค่รอให้เราเงียบพอที่จะได้ยินใจตัวเอง',
    quoteEn: 'Sometimes the answer we search for simply waits for a quiet enough moment to be heard.',
    tipTh: 'ลองให้เวลาเงียบๆ กับตัวเองสัก 2 นาทีโดยไม่ไถฟีดดูสิ ใจจะชัดขึ้นเยอะเลยค่ะ',
    tipEn: 'Give yourself two screen-free minutes of quiet and notice what surfaces.',
  },
  {
    id: 'in-gen-8',
    tone: 'gentle',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Gentle Inspiration',
    quoteTh: 'ทุกครั้งที่ลองมองสิ่งเดิมด้วยสายตาของนักเดินทาง วันธรรมดาก็กลายเป็นทริปเล็กๆ ได้เสมอ',
    quoteEn: 'Looking at familiar places with a traveler’s eyes turns an ordinary day into a mini journey.',
    tipTh: 'ลองสังเกตแสงแดด ก้อนเมฆ หรือสีใบไม้ข้างนอกตอนนี้ดูนะ น่ารักกว่าที่คิดเลยค่ะ',
    tipEn: 'Glance at the sky, clouds, or light outside for ten seconds and soak it in.',
  },

  // --- MOMENTUM ---
  {
    id: 'in-mom-1',
    tone: 'momentum',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Bright Inspiration',
    quoteTh: 'ความกระตือรือร้นเล็กๆ ที่ลงมือทำทันที มีพลังมากกว่าแผนสมบูรณ์แบบที่เก็บไว้ในลิ้นชักเสมอ',
    quoteEn: 'A small spark acted on today shines brighter than a perfect plan left waiting.',
    tipTh: 'มีเรื่องไหนที่คิดอยากลองมานานไหม? วันนี้จังหวะดี ลองเริ่มเวอร์ชันเล็กๆ ดูเลยสิ!',
    tipEn: 'Is there something you have wanted to try? Today is a great day for a playful first version.',
  },
  {
    id: 'in-mom-2',
    tone: 'momentum',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Bright Inspiration',
    quoteTh: 'พลังบวกเป็นสิ่งเดียวที่ยิ่งแบ่งปันให้คนอื่น ก็ยิ่งกลับมาเติมเต็มใจเรามากขึ้น',
    quoteEn: 'Kindness and bright energy are the rare gifts that grow larger when shared.',
    tipTh: 'ลองส่งข้อความชมเพื่อน ทักทายคนที่รัก หรือยิ้มให้คนรอบตัวสักนิดวันนี้ดูนะ',
    tipEn: 'Send a warm compliment or a friendly hello to someone today and watch the ripple.',
  },
  {
    id: 'in-mom-3',
    tone: 'momentum',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Bright Inspiration',
    quoteTh: 'ความสุขที่สร้างสรรค์ที่สุด เกิดขึ้นตอนเราได้ทำสิ่งที่ชอบโดยไม่ต้องกังวลว่าจะเก่งแค่ไหน',
    quoteEn: 'The purest creative joy happens when we play and explore without judging the result.',
    tipTh: 'ถ้ามีเวลาว่าง ลองให้พื้นที่กับงานอดิเรกหรือโปรเจกต์สนุกๆ ที่ใจอยากทำดูนะคะ',
    tipEn: 'Carve out a little time for a hobby or playful idea just for the joy of it.',
  },
  {
    id: 'in-mom-4',
    tone: 'momentum',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Bright Inspiration',
    quoteTh: 'อนาคตที่เราฝันถึงไม่ได้อยู่อีกหลายปีข้างหน้า แต่มันเริ่มก่อตัวจากสิ่งที่เราเลือกทำวันนี้เลย',
    quoteEn: 'The future we dream of is not years away — it is quietly taking shape in today’s choices.',
    tipTh: 'จดไอเดียหรือก้าวต่อไปของเป้าหมายที่ตื่นเต้นไว้ในสมุด จะได้เก็บไฟดีๆ นี้ไว้ต่อยอดนะ',
    tipEn: 'Jot down one exciting next step while your clarity and inspiration feel high.',
  },
  {
    id: 'in-mom-5',
    tone: 'momentum',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Bright Inspiration',
    quoteTh: 'คนเราไม่ได้รอให้มั่นใจก่อนแล้วค่อยลงมือ แต่ความมั่นใจต่างหากที่งอกเงยจากการลงมือทำ',
    quoteEn: 'Confidence rarely arrives before action — it blooms right after we take the first step.',
    tipTh: 'ลองขยับเรื่องที่แอบท้าทายนิดหนึ่งสัก 10 นาทีวันนี้ เธอจะแปลกใจว่าตัวเองทำได้ดีแค่ไหน!',
    tipEn: 'Spend 10 upbeat minutes on one slightly stretchy task and feel your confidence lift.',
  },
  {
    id: 'in-mom-6',
    tone: 'momentum',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Bright Inspiration',
    quoteTh: 'การเรียนรู้เรื่องใหม่วันละ 1% ทำให้ชีวิตไม่เคยหยุดสดชื่นและมีสีสันอยู่เสมอ',
    quoteEn: 'Learning just 1% something new keeps life fresh, curious, and alive.',
    tipTh: 'ลองเปิดอ่านบทความสั้นๆ ฟังพอดแคสต์ดีๆ หรือเก็บความรู้ใหม่สักเรื่องใส่คลังไอเดียดูสิ',
    tipEn: 'Read a short article or listen to a quick insight and save one favorite takeaway.',
  },
  {
    id: 'in-mom-7',
    tone: 'momentum',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Bright Inspiration',
    quoteTh: 'ความสม่ำเสมอที่มีความสุข คือสูตรลับที่พาคนธรรมดาไปถึงจุดหมายที่งดงามที่สุด',
    quoteEn: 'Joyful consistency is the quiet secret behind the most rewarding journeys.',
    tipTh: 'ออกแบบจังหวะของสัปดาห์ให้มีทั้งช่วงโฟกัสและช่วงพักสนุกๆ พลังจะได้หมุนต่อเนื่องค่ะ',
    tipEn: 'Weave both focused bursts and joyful breaks into your week to keep momentum glowing.',
  },
  {
    id: 'in-mom-8',
    tone: 'momentum',
    category: 'inspiration',
    pillarTh: 'มุมมองจุดประกายเบาๆ',
    pillarEn: 'Bright Inspiration',
    quoteTh: 'ความสำเร็จที่หอมหวานที่สุด คือการหันหลังกลับไปมองแล้วเห็นว่าเรายังรักตัวเองอยู่ครบถ้วน',
    quoteEn: 'The sweetest success is looking back and seeing that you stayed kind to yourself all along.',
    tipTh: 'วันนี้เก่งมากแล้ว อย่าลืมแวะชมตัวเองและเก็บความทรงจำดีๆ ไว้ในไดอารี่ด้วยนะคะ',
    tipEn: 'Take a proud moment to appreciate how well you are balancing growth and kindness.',
  },
];

/* ========================================================================== *
 * NEW LIBRARY 3: DAILY_GRATITUDE_PROMPTS (Night — 8 per tone × 3 tones = 24)
 * ========================================================================== */
export const DAILY_GRATITUDE_PROMPTS: MindfulNote[] = [
  // --- COMPASSION ---
  {
    id: 'gr-comp-1',
    tone: 'compassion',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'วันนี้แม้จะเหนื่อย แต่มีสิ่งเล็กๆ สัก 1 อย่างที่ช่วยให้ใจเธออุ่นขึ้นบ้างไหมคะ?',
    quoteEn: 'Even on a tiring day, was there one small thing that brought a bit of warmth?',
    tipTh: 'อาจเป็นแค่หมอนนุ่มๆ น้ำอุ่นสักแก้ว หรือการที่ได้กลับถึงห้องอย่างปลอดภัย กดจดเก็บไว้ได้เลยนะ',
    tipEn: 'Even a soft pillow, warm water, or getting home safely counts — tap below to save it.',
  },
  {
    id: 'gr-comp-2',
    tone: 'compassion',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'คืนนี้อยากขอบคุณตัวเองเรื่องไหนมากที่สุด ที่อดทนและประคองใจผ่านมาจนถึงตอนนี้?',
    quoteEn: 'What is one thing you want to thank yourself for carrying gently through today?',
    tipTh: 'การขอบคุณตัวเองในวันที่ล้า คืออ้อมกอดที่อ่อนโยนที่สุดก่อนหลับเลยค่ะ',
    tipEn: 'Thanking yourself on a tired night is the warmest hug before sleep.',
  },
  {
    id: 'gr-comp-3',
    tone: 'compassion',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'วันนี้มีช่วงเวลาสั้นๆ กี่นาทีก็ได้ ที่เธอได้พักหายใจแล้วรู้สึกสบายตัวขึ้นบ้างไหม?',
    quoteEn: 'Was there a brief moment today — even just a minute — where your body felt relieved?',
    tipTh: 'เก็บช่วงเวลาสบายๆ เล็กน้อยนั้นไว้เป็นข้อความสั้นๆ ก่อนปิดไฟนอนกันนะ',
    tipEn: 'Capture that small pocket of relief in a quick line before turning in.',
  },
  {
    id: 'gr-comp-4',
    tone: 'compassion',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'วันนี้ร่างกายส่วนไหนทำงานหนักเพื่อเธอมากที่สุด อยากส่งคำขอบคุณให้มันยังไงดีคะ?',
    quoteEn: 'Which part of your body worked hardest for you today, and how would you thank it?',
    tipTh: 'เช่น ขอบคุณดวงตา ขอบคุณขาที่พาเดิน หรือขอบคุณหัวใจที่ยังเต้นอย่างเข้มแข็งค่ะ',
    tipEn: 'Maybe your tired eyes, your feet, or your heart for carrying you all day.',
  },
  {
    id: 'gr-comp-5',
    tone: 'compassion',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'มีใครหรือสิ่งรอบตัวอะไรไหม ที่ทำให้วันที่หนักหนานี้เบาลงได้แม้แต่นิดเดียว?',
    quoteEn: 'Did anyone — or anything around you — make a heavy day even slightly lighter?',
    tipTh: 'อาจเป็นข้อความสั้นๆ เพลงโปรด หรือน้องแมวที่นอนอยู่ข้างๆ ก็ได้นะ',
    tipEn: 'A kind text, a comforting song, or a pet nearby all belong in your gratitude jar.',
  },
  {
    id: 'gr-comp-6',
    tone: 'compassion',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'มื้ออาหารหรือเครื่องดื่มแก้วไหนของวันนี้ ที่ช่วยเยียวยาความเหนื่อยให้เธอได้บ้าง?',
    quoteEn: 'Which meal, snack, or drink comforted you even a little bit today?',
    tipTh: 'การจำรสชาติอุ่นๆ ที่ช่วยเติมแรงให้เรา ทำให้ใจสงบลงก่อนนอนได้เร็วขึ้นค่ะ',
    tipEn: 'Recalling one nourishing bite or sip helps your nervous system settle.',
  },
  {
    id: 'gr-comp-7',
    tone: 'compassion',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'วันนี้มีเรื่องหนักใจอะไรที่จบลงแล้ว และเธออยากขอบคุณที่มันผ่านพ้นไปเสียทีไหมคะ?',
    quoteEn: 'Is there a hard moment from today that is finally over, and you are glad it passed?',
    tipTh: 'วางเรื่องนั้นลงข้างเตียง ขอบคุณที่มันจบไปแล้ว แล้วให้คืนนี้เป็นพื้นที่พักผ่อนนะ',
    tipEn: 'Leave it at the edge of the day, feel grateful it is behind you, and rest deeply.',
  },
  {
    id: 'gr-comp-8',
    tone: 'compassion',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'รอบตัวในห้องตอนนี้ มีสิ่งสบายๆ อะไรบ้างที่เธอรู้สึกขอบคุณที่มีอยู่คืนนี้?',
    quoteEn: 'Looking around your room tonight, what simple comfort are you grateful to have?',
    tipTh: 'ผ้าห่มอุ่นๆ พัดลมหรือแอร์เย็นๆ และพื้นที่ปลอดภัยของตัวเอง ล้วนน่าขอบคุณมากเลยค่ะ',
    tipEn: 'A warm blanket, cool air, and a safe corner to sleep are quiet blessings.',
  },

  // --- GENTLE ---
  {
    id: 'gr-gen-1',
    tone: 'gentle',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'วันนี้มีเรื่องน่ารักเล็กๆ อะไรบ้าง ที่ทำให้เธอเผลอยิ้มออกมาแม้เพียงเสี้ยววินาที?',
    quoteEn: 'What tiny pleasant detail made you smile — even for half a second — today?',
    tipTh: 'จดเก็บไว้สั้นๆ สัก 1 บรรทัด เอาไว้ย้อนอ่านในสรุปสัปดาห์วันหยุดกันนะคะ',
    tipEn: 'Jot a single line so it shines back at you in this weekend’s summary.',
  },
  {
    id: 'gr-gen-2',
    tone: 'gentle',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'วันนี้มีใครสักคนที่ทำเรื่องดีๆ เล็กน้อยให้เธอ หรือพูดจาน่ารักด้วยไหมคะ?',
    quoteEn: 'Did someone offer a small kindness or a warm word to you today?',
    tipTh: 'การบันทึกน้ำใจเล็กๆ ที่ได้รับ ช่วยให้หัวใจอุ่นขึ้นก่อนหลับมากเลยค่ะ',
    tipEn: 'Remembering small kindnesses fills the evening with quiet warmth.',
  },
  {
    id: 'gr-gen-3',
    tone: 'gentle',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'เรื่องธรรมดาอะไรของวันนี้ ที่ดำเนินไปอย่างราบรื่นจนเธอลืมสังเกตว่ามันดีแค่ไหน?',
    quoteEn: 'What ordinary part of today went so smoothly you almost forgot to appreciate it?',
    tipTh: 'บางทีวันที่ไม่มีเรื่องวุ่นวายนี่แหละ คือของขวัญที่แสนสบายใจที่สุดแล้วค่ะ',
    tipEn: 'An uneventful, smooth stretch of hours is often a hidden gift.',
  },
  {
    id: 'gr-gen-4',
    tone: 'gentle',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'วันนี้มีของอร่อย เพลงเพราะ หรือภาพสบายตาอะไรที่อยากขอบคุณที่ได้เจอไหมคะ?',
    quoteEn: 'Was there a tasty dish, a lovely song, or a peaceful sight you are glad you met today?',
    tipTh: 'บันทึกความสุขผ่านประสาทสัมผัสทั้ง 5 เก็บไว้เป็นความทรงจำอุ่นๆ ของวันนี้นะ',
    tipEn: 'Saving a tiny sensory joy makes ordinary days feel rich and memorable.',
  },
  {
    id: 'gr-gen-5',
    tone: 'gentle',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'นิสัยหรือการตัดสินใจเล็กๆ ข้อไหนของตัวเองวันนี้ ที่เธอรู้สึกขอบคุณที่เลือกทำ?',
    quoteEn: 'Which small choice or habit you made today are you quietly thankful for?',
    tipTh: 'เช่น การดื่มน้ำ การพักสายตา หรือการเลือกไม่เครียดกับเรื่องเล็กน้อยค่ะ',
    tipEn: 'Drinking water, taking a pause, or choosing peace over worry all count.',
  },
  {
    id: 'gr-gen-6',
    tone: 'gentle',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'วันนี้เธอได้เรียนรู้อะไรใหม่ๆ หรือเข้าใจตัวเองมากขึ้นเรื่องไหนที่อยากขอบคุณไหมคะ?',
    quoteEn: 'Did you learn a small lesson or understand yourself a little better today?',
    tipTh: 'ทุกความเข้าใจเล็กๆ ที่เพิ่มขึ้น กำลังช่วยให้ชีวิตวันหน้าเบาสบายขึ้นค่ะ',
    tipEn: 'Every gentle insight makes tomorrow a little clearer and lighter.',
  },
  {
    id: 'gr-gen-7',
    tone: 'gentle',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'สิ่งอำนวยความสะดวกเล็กๆ ชิ้นไหนวันนี้ ที่ช่วยประหยัดแรงหรือทำให้ชีวิตเธอง่ายขึ้น?',
    quoteEn: 'What everyday tool or small convenience made your day noticeably easier?',
    tipTh: 'การขอบคุณเรื่องใกล้ตัวทำให้เรามองเห็นความอุดมสมบูรณ์ที่มีอยู่แล้วรอบตัวค่ะ',
    tipEn: 'Noticing everyday helpers reminds us how much support already surrounds us.',
  },
  {
    id: 'gr-gen-8',
    tone: 'gentle',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'ก่อนหลับคืนนี้ ถ้าส่งการ์ดขอบคุณสั้นๆ 1 ใบให้วันนี้ เธออยากเขียนคำว่าอะไรดีคะ?',
    quoteEn: 'If you sent today a one-line thank-you postcard before sleep, what would it say?',
    tipTh: 'พิมพ์แค่ประโยคเดียวสั้นๆ เก็บไว้พร้อมแท็ก #ขอบคุณ ได้เลยค่ะ',
    tipEn: 'Write just one short sentence and tuck it safely into your #Gratitude log.',
  },

  // --- MOMENTUM ---
  {
    id: 'gr-mom-1',
    tone: 'momentum',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'ชัยชนะเล็กๆ หรือเรื่องน่าภูมิใจเรื่องไหนของวันนี้ ที่เธออยากขอบคุณตัวเองมากที่สุด?',
    quoteEn: 'Which win or proud moment from today are you most grateful to yourself for?',
    tipTh: 'จดความภูมิใจนี้ไว้พร้อม #ขอบคุณ วันไหนหมดไฟเปิดมาอ่านจะยิ้มกว้างเลยค่ะ',
    tipEn: 'Save this win with #Gratitude — future-you will beam reading it back.',
  },
  {
    id: 'gr-mom-2',
    tone: 'momentum',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'วันนี้มีช่วงเวลาไหนที่เธอรู้สึกอิ่มใจ สนุก หรือมีพลังล้นเหลือจนอยากเก็บใส่กล่องความทรงจำ?',
    quoteEn: 'Which joyful or energized moment from today do you want to keep in your memory jar?',
    tipTh: 'การทบทวนช่วงเวลาที่ใจฟูช่วยต่อยอดความสุขไปถึงเช้าพรุ่งนี้เลยนะ',
    tipEn: 'Reliving a bright moment right before sleep carries warmth into tomorrow morning.',
  },
  {
    id: 'gr-mom-3',
    tone: 'momentum',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'มีใครบ้างไหมวันนี้ที่ช่วยเติมรอยยิ้มหรือร่วมสร้างจังหวะดีๆ ให้กับเธอ?',
    quoteEn: 'Who added a smile or shared a wonderful moment with you today?',
    tipTh: 'จดชื่อหรือเรื่องราวดีๆ ของเขาเก็บไว้ขอบคุณในใจก่อนนอนกันนะคะ',
    tipEn: 'Capture their kindness in a quick line to celebrate the connection.',
  },
  {
    id: 'gr-mom-4',
    tone: 'momentum',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'โอกาสดีๆ หรือความบังเอิญน่ารักอะไรของวันนี้ ที่ทำให้เธอรู้สึกโชคดีจัง?',
    quoteEn: 'What happy coincidence or good opportunity made you feel lucky today?',
    tipTh: 'ยิ่งเราสังเกตและขอบคุณโชคดีเล็กๆ ใจเราก็ยิ่งดึงดูดเรื่องดีๆ เข้ามาได้ง่ายขึ้นค่ะ',
    tipEn: 'Noticing small strokes of luck trains your eyes to spot even more of them.',
  },
  {
    id: 'gr-mom-5',
    tone: 'momentum',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'ทักษะหรือความตั้งใจข้อไหนของตัวเองวันนี้ ที่ช่วยให้ทุกอย่างผ่านไปได้อย่างงดงาม?',
    quoteEn: 'Which strength or effort of yours helped today unfold so smoothly?',
    tipTh: 'ขอบคุณความเก่งและความใส่ใจของตัวเองอย่างเต็มภาคภูมิได้เลยนะคนเก่ง',
    tipEn: 'Give yourself sincere credit for the care and skill you brought today.',
  },
  {
    id: 'gr-mom-6',
    tone: 'momentum',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'วันนี้มีเรื่องดีๆ อะไรที่เกินความคาดหมาย จนทำให้หัวใจเธอฟูขึ้นมาบ้างคะ?',
    quoteEn: 'What sweet surprise turned out even better than you expected today?',
    tipTh: 'บันทึกเรื่องเซอร์ไพรส์ดีๆ นี้ไว้เป็นไฮไลต์ของสัปดาห์กันเลยค่ะ',
    tipEn: 'Save that pleasant surprise so it becomes a bright highlight of your week.',
  },
  {
    id: 'gr-mom-7',
    tone: 'momentum',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'วันนี้เธอได้ส่งต่อรอยยิ้มหรือทำเรื่องดีๆ ให้ใครบ้างไหม ที่พอนึกถึงแล้วอิ่มใจ?',
    quoteEn: 'Is there a kind thing you did for someone else today that still warms your heart?',
    tipTh: 'ความสุขจากการเป็นผู้ให้เป็นพลังใจที่อบอุ่นและอยู่กับเรานานมากเลยนะ',
    tipEn: 'Appreciating the warmth you gave out is just as nourishing as receiving it.',
  },
  {
    id: 'gr-mom-8',
    tone: 'momentum',
    category: 'gratitude',
    pillarTh: 'ชวนขอบคุณก่อนนอน',
    pillarEn: 'Bedtime Gratitude',
    quoteTh: 'คืนนี้มีเรื่องอะไรที่ทำให้เธอตื่นเต้นและอยากขอบคุณล่วงหน้าสำหรับวันพรุ่งนี้บ้างคะ?',
    quoteEn: 'What is one lovely thing about tomorrow you are already looking forward to?',
    tipTh: 'เข้านอนพร้อมความหวังดีๆ เล็กน้อย จะช่วยให้ตื่นพรุ่งนี้มาอย่างสดใสเลยค่ะ',
    tipEn: 'Drifting off with gentle anticipation helps you wake up refreshed.',
  },
];

/**
 * Picks a deterministic note from a dedicated pillar library matched to the current emotional tone.
 */
function pickFromPillarLibrary(
  library: MindfulNote[],
  dateKey: string,
  tone: EmotionalTone,
  offsetIndex: number,
  salt: number
): MindfulNote {
  const toneMatched = library.filter((n) => n.tone === tone);
  const others = library.filter((n) => n.tone !== tone);
  const orderedPool = [...toneMatched, ...others];
  const baseIdx = hashDateKey(dateKey, tone.length * 37 + salt) % Math.max(1, toneMatched.length);
  const finalIdx = (baseIdx + Math.max(0, offsetIndex)) % orderedPool.length;
  return orderedPool[finalIdx];
}

export function getDailyAffirmation(
  dateKey: string,
  tone: EmotionalTone,
  offsetIndex = 0
): MindfulNote {
  return pickFromPillarLibrary(DAILY_AFFIRMATIONS, dateKey, tone, offsetIndex, 101);
}

export function getDailyInspiration(
  dateKey: string,
  tone: EmotionalTone,
  offsetIndex = 0
): MindfulNote {
  return pickFromPillarLibrary(DAILY_INSPIRATIONS, dateKey, tone, offsetIndex, 211);
}

export function getDailyGratitudePrompt(
  dateKey: string,
  tone: EmotionalTone,
  offsetIndex = 0
): MindfulNote {
  return pickFromPillarLibrary(DAILY_GRATITUDE_PROMPTS, dateKey, tone, offsetIndex, 307);
}

export function getNextWeekAffirmation(
  dateKey: string,
  tone: EmotionalTone
): MindfulNote {
  return pickFromPillarLibrary(DAILY_AFFIRMATIONS, dateKey, tone, 1, 419);
}

/**
 * Picks today's mindful note aligned with the current emotional tone (and optional time period)
 * across all 6 pillars (Healing, Affirmation, Reflect, Inspiration, Motivation, Gratitude):
 * - compassion (stressed/tired/low-sleep): Healing + Affirmation prioritized
 * - gentle (neutral/steady): Reflect + Inspiration prioritized
 * - momentum (calm/joyful): Motivation + Gratitude prioritized
 */
export function getDailyMindfulNote(
  dateKey: string,
  tone: EmotionalTone,
  offsetIndex = 0,
  period?: SisterPeriod
): MindfulNote {
  const allNotes: MindfulNote[] = [
    ...DAILY_MINDFUL_NOTES,
    ...DAILY_AFFIRMATIONS,
    ...DAILY_INSPIRATIONS,
    ...DAILY_GRATITUDE_PROMPTS,
  ];

  // Primary 2 categories per emotional tone (matches user emotional-tone mapping)
  const primaryCatsByTone: Record<EmotionalTone, [SisterMindfulCategory, SisterMindfulCategory]> = {
    compassion: ['healing', 'affirmation'],
    gentle: ['reflect', 'inspiration'],
    momentum: ['motivation', 'gratitude'],
  };

  // Optional period bonus category so morning favors Affirmation, midday/weekend Inspiration, night Gratitude
  const periodBoostCat: SisterMindfulCategory | null =
    period === 'morning'
      ? 'affirmation'
      : period === 'midday' || period === 'weekend'
      ? 'inspiration'
      : period === 'night'
      ? 'gratitude'
      : null;

  const [catA, catB] = primaryCatsByTone[tone];
  const toneMatched = allNotes.filter((n) => n.tone === tone);

  const poolA = toneMatched.filter((n) => n.category === catA);
  const poolB = toneMatched.filter((n) => n.category === catB);
  const poolPeriod =
    periodBoostCat && periodBoostCat !== catA && periodBoostCat !== catB
      ? toneMatched.filter((n) => n.category === periodBoostCat)
      : [];

  // Interleave primary tone categories (+ period-boosted category if distinct) for balanced variety
  const prioritized: MindfulNote[] = [];
  const seenIds = new Set<string>();
  const pushUnique = (item?: MindfulNote) => {
    if (item && !seenIds.has(item.id)) {
      seenIds.add(item.id);
      prioritized.push(item);
    }
  };

  const maxLen = Math.max(poolA.length, poolB.length, poolPeriod.length);
  for (let i = 0; i < maxLen; i += 1) {
    // When period matches one of the primary categories, lead with it
    if (periodBoostCat === catB) {
      pushUnique(poolB[i]);
      pushUnique(poolA[i]);
    } else {
      pushUnique(poolA[i]);
      pushUnique(poolB[i]);
    }
    if (poolPeriod.length > 0) {
      pushUnique(poolPeriod[i]);
    }
  }

  for (const n of toneMatched) pushUnique(n);
  for (const n of allNotes) pushUnique(n);

  const baseSpan = Math.max(1, Math.min(prioritized.length, poolA.length + poolB.length + poolPeriod.length));
  const baseIdx =
    hashDateKey(dateKey, tone.length * 31 + (period ? period.length * 13 : 0) + 17) % baseSpan;
  const finalIdx = (baseIdx + Math.max(0, offsetIndex)) % prioritized.length;
  return prioritized[finalIdx];
}

export interface SisterConversationMessage {
  primary: string;
  secondary?: string;
  category?: SisterMindfulCategory;
  pillarLabelTh?: string;
  pillarLabelEn?: string;
  isGratitudePrompt?: boolean;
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

    const todayMoodScore =
      userContext?.todayLog?.moodByPeriod?.[period]?.score ??
      userContext?.moodScore ??
      userContext?.todayLog?.moodScore;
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

      // Priority 3c: Onboarding profile greeting when today's mood hasn't been logged yet
      const onboardingLifestyle =
        userContext?.onboardingProfile || readOnboardingLifestyleProfile();
      if (
        onboardingLifestyle &&
        (Boolean(onboardingLifestyle.supportAreas?.length) ||
          Boolean(onboardingLifestyle.startPace) ||
          (period === 'morning' &&
            resolvedSleepMins === null &&
            (onboardingLifestyle.sleepBand === 'under_6' ||
              (tone === 'gentle' && Boolean(onboardingLifestyle.morningRhythm)))))
      ) {
        const pair = getAdaptiveSisterGreeting({
          period,
          tone,
          isLateNight: false,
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
      isRestDay,
      userContext,
    });
    return {
      primary: dynamic.primary,
      secondary: dynamic.secondary,
    };
  }

  if (chatOffset > 0 && chatOffset % 2 === 0 && !isRestDay) {
    const dynamic = buildDynamicSisterMessage({
      period,
      tone,
      dateKey,
      language,
      chatOffset,
      isRestDay,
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
    isRestDay ? chatOffset - 1 : Math.floor((chatOffset - 1) / 2),
    period
  );
  return {
    primary: isEn ? note.quoteEn : note.quoteTh,
    secondary: isEn ? note.tipEn : note.tipTh,
    category: note.category,
    pillarLabelTh: note.pillarTh,
    pillarLabelEn: note.pillarEn,
    isGratitudePrompt: note.category === 'gratitude',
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
  const fullLabel = actionLabel.trim();
  const periodTh =
    hour >= 5 && hour < 12
      ? 'เช้านี้'
      : hour >= 12 && hour < 17
      ? 'บ่ายนี้'
      : hour >= 17 && hour < 21
      ? 'เย็นนี้'
      : 'คืนนี้';
  const periodEn =
    hour >= 5 && hour < 12
      ? 'this morning'
      : hour >= 12 && hour < 17
      ? 'this afternoon'
      : hour >= 17 && hour < 21
      ? 'this evening'
      : 'tonight';

  if (tone === 'compassion') {
    if (isEn) {
      return `${periodEn.charAt(0).toUpperCase() + periodEn.slice(1)}, if you have the energy, try starting “${fullLabel}” little by little — or rest anytime.`;
    }
    return `${periodTh}ถ้าพอมีแรง ลองเริ่ม “${fullLabel}” ทีละนิดก็ได้นะ ถ้าล้าพักได้เลย`;
  }

  if (tone === 'momentum') {
    if (isEn) {
      return `Great energy ${periodEn} — ready for a light step on “${fullLabel}”?`;
    }
    return `จังหวะดีเลย ${periodTh}แวะขยับ “${fullLabel}” สักหน่อยต่อยอดพลังบวกกันไหม?`;
  }

  // Gentle / default tone
  if (isEn) {
    return `Gentle nudge: try a small step on “${fullLabel}” ${periodEn}? Resting is okay too.`;
  }
  return `สะกิดเบาๆ ${periodTh}ลองขยับ “${fullLabel}” สักหน่อยไหม ล้าก็พักได้นะ`;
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
