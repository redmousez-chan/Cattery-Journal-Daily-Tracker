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

  if (chatOffset > 0 && chatOffset % 2 === 1 && !isRestDay) {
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
