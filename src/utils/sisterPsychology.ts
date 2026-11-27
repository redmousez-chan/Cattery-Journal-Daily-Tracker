import type { AppLanguage, DailyTrackerLog } from '../types/journal';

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
  const sleepHours = todayLog?.sleepHours;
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
  const isLowSleep = typeof sleepHours === 'number' && sleepHours > 0 && sleepHours < 6;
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

  // Priority 2: Low mood (1-2) or stressed/exhausted mood tags -> Self-Compassion
  if ((typeof moodScore === 'number' && moodScore <= 2) || hasLowEnergyTag) {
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

  // Priority 3: Short sleep (< 6h) or groggy wake without high mood -> Self-Compassion
  if (isLowSleep || (isGroggyWake && (!moodScore || moodScore <= 3))) {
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

  // Priority 4: High mood (4-5), upbeat tags, or strong completion momentum -> Momentum & Growth
  const strongMomentum =
    totalActiveGoals > 0 &&
    completedGoalsToday > 0 &&
    (completedGoalsToday / totalActiveGoals >= 0.5 || completedGoalsToday >= 2);

  if (
    (typeof moodScore === 'number' && moodScore >= 4) ||
    (hasHighEnergyTag && moodScore !== 3) ||
    strongMomentum
  ) {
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
          headline:
            'เช้านี้ถ้าพลังมีน้อยก็ไม่เป็นไรเลยนะ แค่ตื่นมาหายใจลึกๆ แล้วใจดีกับตัวเองก็ถือว่าเริ่มต้นได้ดีมากแล้ว',
          subtext:
            'วันไหนที่พลังเหลือแค่ 20% แล้วคุณใช้มันจนหมด นั่นแปลว่าคุณทำเต็มที่ 100% ของวันนั้นแล้วนะ ไม่ต้องกดดันตัวเองเลย',
        },
        en: {
          headline:
            'If your battery feels low this morning, that is completely okay — breathing gently and being kind to yourself is already a worthy start.',
          subtext:
            'When you only have 20% energy and give what you can, you have already given 100% for today. Zero pressure.',
        },
      },
      {
        th: {
          headline:
            'อรุณสวัสดิ์นะคนเก่ง เช้านี้ไม่ต้องรีบเป็นคนเก่งที่สุดก็ได้ แค่ค่อยๆ ขยับในจังหวะที่ร่างกายไหวก็พอแล้ว',
          subtext:
            'ดื่มน้ำอุ่นสักแก้ว ยืดไหล่เบาๆ แล้วเลือกดูแลแค่เรื่องที่สบายใจที่สุดก็เพียงพอสำหรับเช้านี้ค่ะ',
        },
        en: {
          headline:
            'Good morning. You do not have to be at peak performance today — moving at the pace your body allows is more than enough.',
          subtext:
            'Take a sip of water, drop your shoulders, and choose only what feels gentle this morning.',
        },
      },
    ],
    gentle: [
      {
        th: {
          headline:
            'อรุณสวัสดิ์นะ วันธรรมดาที่เรียบง่ายแบบนี้แหละคือพื้นที่ที่ดีที่สุดในการดูแลตัวเองทีละก้าวเล็กๆ',
          subtext:
            'ลองเริ่มจากก้าวที่ง่ายที่สุดสัก 1 อย่างดูก่อนนะ ความสม่ำเสมอที่ไม่หวือหวานี่แหละที่พาเราไปไกลได้จริง',
        },
        en: {
          headline:
            'Good morning! An ordinary, unhurried day is the best canvas for taking care of yourself one tiny step at a time.',
          subtext:
            'Quiet consistency on normal days carries you further than rare bursts of perfection. Start with the easiest 2-minute step.',
        },
      },
      {
        th: {
          headline:
            'สวัสดีตอนเช้านะคนเก่ง วันนี้ไม่ต้องทำทุกอย่างให้สมบูรณ์แบบ แค่เริ่มจากสิ่งเล็กๆ ที่อยากดูแลใจตัวเองก็พอ',
          subtext:
            'เช็กการนอน บันทึกความรู้สึกเบาๆ แล้วเลือกโฟกัสแค่ 1–2 เรื่องสำคัญสำหรับวันนี้กันนะ',
        },
        en: {
          headline:
            'Good morning! Today does not need to be flawless — one thoughtful micro-step is enough to set a calm rhythm.',
          subtext:
            'Check in with your rest, jot down what is on your mind, and pick one gentle anchor for today.',
        },
      },
    ],
    momentum: [
      {
        th: {
          headline:
            'อรุณสวัสดิ์! เช้านี้พลังใจของคุณสดใสมากเลย ใช้จังหวะที่โฟกัสได้ดีแบบนี้ดูแลเป้าหมายสำคัญให้เต็มที่นะ',
          subtext:
            'พอจัดการเรื่องหลักเสร็จแล้ว อย่าลืมชื่นชมตัวเองและให้รางวัลเล็กๆ ที่คุณชอบด้วยนะคนเก่ง',
        },
        en: {
          headline:
            'Good morning! Your energy feels bright today — ride this clear focus on what matters most to you.',
          subtext:
            'Remember to celebrate your effort along the way and save a small reward for yourself later.',
        },
      },
      {
        th: {
          headline:
            'เช้านี้พร้อมเปล่งประกายแล้วนะ! ความตั้งใจที่คุณสะสมมาทุกวันกำลังพาคุณขยับเข้าใกล้ตัวตนที่อยากเป็นขึ้นอีกก้าว',
          subtext:
            'เลือกเป้าหมายชิ้นสำคัญสัก 1 อย่างมาลุยตอนหัวโล่งๆ แล้วค่อยๆ เติมความภูมิใจให้ตัวเองตลอดวันเลย',
        },
        en: {
          headline:
            'You are glowing with steady momentum today! Every small promise you keep is quietly shaping the person you want to become.',
          subtext:
            'Channel this clear morning energy into one meaningful goal, then enjoy the rest of your day.',
        },
      },
    ],
  },
  midday: {
    compassion: [
      {
        th: {
          headline:
            'ผ่านมาครึ่งวันแล้ว เก่งมากเลยนะที่ยังดูแลตัวเองมาถึงตรงนี้ ถ้าเริ่มล้า ลองวางมือพักสายตาสัก 3 นาทีนะ',
          subtext:
            'ไม่จำเป็นต้องเก่งตลอดทั้งวัน แค่ใจดีกับตัวเองในชั่วโมงที่เหนื่อยก็เป็นความเข้มแข็งที่น่ารักมากแล้ว',
        },
        en: {
          headline:
            'You made it halfway through the day, and that already counts. If you feel drained, give yourself a 3-minute breather.',
          subtext:
            'You do not have to be strong every single hour — kindness toward a tired self is its own quiet strength.',
        },
      },
      {
        th: {
          headline:
            'ช่วงบ่ายถ้าหัวตื้อหรือใจหนักๆ แวะหายใจเข้าลึกๆ แล้วดื่มน้ำสักอึกนะ เรื่องไหนรอได้ก็ปล่อยให้มันรอไปก่อนได้เลย',
          subtext:
            'ถ้ามีเรื่องกวนใจหรือไอเดียที่ไม่อยากแบกไว้ในหัว ฝากพี่สาวช่วยจดเก็บไว้ตรงนี้แทนได้เสมอนะ',
        },
        en: {
          headline:
            'If your mind feels heavy this afternoon, pause for a slow breath and a sip of water — anything non-urgent can wait.',
          subtext:
            'Offload any lingering thoughts or quick notes here so your mind does not have to carry them alone.',
        },
      },
    ],
    gentle: [
      {
        th: {
          headline:
            'ช่วงกลางวันเป็นยังไงบ้าง? แวะพักสายตา ยืดเส้นยืดสายสักนิด แล้วค่อยไปต่อในจังหวะที่สบายใจนะ',
          subtext:
            'ความสม่ำเสมอในวันธรรมดาที่ไม่หวือหวา คือพลังวิเศษที่พาเราไปถึงเป้าหมายใหญ่ได้จริง ลองขยับก้าวเล็กๆ สัก 1 อย่างดูนะ',
        },
        en: {
          headline:
            'How is your midday flowing? Take a quick stretch and sip some water before easing into your next small step.',
          subtext:
            'Drop any quick ideas, meals, expenses, or tiny wins here to keep your mind clear and uncluttered.',
        },
      },
      {
        th: {
          headline:
            'แวะมาอยู่เป็นเพื่อนช่วงบ่ายนะ ถ้ามีอะไรผุดขึ้นมาในหัว ฝากจดไว้ตรงนี้ได้ทันทีจะได้ไม่ต้องคอยจำให้เหนื่อย',
          subtext:
            'ทีละนิดแต่ต่อเนื่องคือสูตรลับของใจที่ไม่หมดไฟนะคนเก่ง',
        },
        en: {
          headline:
            'Stopping by to keep you company this afternoon — jot down anything on your mind here so you stay light and focused.',
          subtext:
            'Steady, sustainable steps beat rushing every time.',
        },
      },
    ],
    momentum: [
      {
        th: {
          headline:
            'พลังใจของคุณวันนี้ยอดเยี่ยมมาก! ช่วงบ่ายกำลังไหลลื่นเลย แต่แวะดื่มน้ำเติมความสดชื่นสักนิดด้วยนะ',
          subtext:
            'ใช้จังหวะที่โฟกัสได้ดีแบบนี้จัดการเป้าหมายสำคัญให้สำเร็จ แล้วอย่าลืมให้รางวัลตัวเองด้วยนะ',
        },
        en: {
          headline:
            'Your momentum today is wonderful! Keep riding this smooth focus, and remember a quick water break to stay refreshed.',
          subtext:
            'You are building real trust with yourself today — leave room to savor your progress.',
        },
      },
      {
        th: {
          headline:
            'ครึ่งวันแรกทำได้ดีมากเลยนะคนเก่ง! มาเก็บจังหวะดีๆ ช่วงบ่ายต่อแบบสบายใจ ไม่ต้องเร่งรีบกันเถอะ',
          subtext:
            'ความสำเร็จเล็กๆ ที่คุณเก็บไว้ระหว่างวันนี่แหละคือเชื้อเพลิงที่ดีที่สุดของความมั่นใจ',
        },
        en: {
          headline:
            'You have had such a strong first half! Keep this smooth rhythm going without rushing.',
          subtext:
            'Every small win you log today is quietly building lasting self-trust.',
        },
      },
    ],
  },
  evening: {
    compassion: [
      {
        th: {
          headline:
            'วันนี้เหนื่อยหน่อยใช่ไหม? ขอบคุณที่อดทนและพาตัวเองผ่านวันนี้มาได้นะ ตอนนี้ถึงเวลาวางความกังวลลงได้แล้ว',
          subtext:
            'งานไหนที่ยังทำไม่ทันวันนี้ ไม่ใช่ความผิดพลาดเลย แค่เลื่อนไปวันพรุ่งนี้แบบใจเย็นๆ แล้วกลับไปพักกายพักใจกันนะ',
        },
        en: {
          headline:
            'Today asked a lot of you, did it not? Thank you for carrying yourself through — it is safe to put the weight down now.',
          subtext:
            'Unfinished tasks are not failures; they are simply tomorrow’s turn. Reschedule them gently and let yourself unwind.',
        },
      },
      {
        th: {
          headline:
            'วันไหนที่พลังเหลือแค่ 20% แล้วคุณประคองตัวเองมาได้จนถึงตอนเย็น นั่นคือคุณทำเต็มที่ 100% ของวันนี้แล้วนะ',
          subtext:
            'ปล่อยวางรายการที่ค้างไว้ให้พรุ่งนี้ดูแลต่อได้เลย เย็นนี้ขอให้เป็นเวลาของการพักผ่อนอย่างแท้จริงค่ะ',
        },
        en: {
          headline:
            'If you only had 20% in the tank and still made it to evening, you gave 100% today.',
          subtext:
            'Hand any leftover items over to tomorrow with zero guilt and claim a peaceful evening.',
        },
      },
    ],
    gentle: [
      {
        th: {
          headline:
            'เก่งมากที่ผ่านวันนี้มาได้นะ มาค่อยๆ ปิดโหมดทำงาน เคลียร์เรื่องที่ค้างไว้แบบเบาใจ แล้วเตรียมพักผ่อนกัน',
          subtext:
            'เลือกเลื่อนงานที่ยังไม่เสร็จไปพรุ่งนี้หรือวันจันทร์หน้าได้เลย สมองจะได้วางใจว่าไม่มีอะไรตกหล่น',
        },
        en: {
          headline:
            'Well done getting through today! Let us gently close out your work loop so your mind can truly switch off.',
          subtext:
            'Move any leftover tasks to tomorrow or next Monday — knowing they are safely parked lets you rest easier.',
        },
      },
      {
        th: {
          headline:
            'เย็นนี้ค่อยๆ ผ่อนจังหวะลงนะ อะไรที่ทำเสร็จแล้วก็ชื่นชมตัวเอง ส่วนอะไรที่ยังค้างก็ฝากไว้กับพรุ่งนี้ได้เลย',
          subtext:
            'การรู้ว่าควรหยุดพักเมื่อไหร่ ก็เป็นทักษะสำคัญของการเติบโตอย่างยั่งยืนนะ',
        },
        en: {
          headline:
            'Ease down into evening. Appreciate what you completed, and kindly hand the rest to tomorrow.',
          subtext:
            'Knowing when to close the day is one of the healthiest habits you can practice.',
        },
      },
    ],
    momentum: [
      {
        th: {
          headline:
            'วันนี้คุณทำได้ยอดเยี่ยมมากเลย! ภูมิใจในความตั้งใจของตัวเองได้เลยนะ แล้วอย่าลืมให้รางวัลเล็กๆ กับตัวเองเย็นนี้ด้วย',
          subtext:
            'เก็บงานส่วนที่เหลือเข้าที่ให้เรียบร้อย แล้วอนุญาตให้ตัวเองพักผ่อนอย่างเต็มที่สมกับความทุ่มเทวันนี้เลย',
        },
        en: {
          headline:
            'You showed up wonderfully today! Take a moment to feel genuinely proud, and treat yourself kindly this evening.',
          subtext:
            'Tidy up any remaining notes and enjoy a well-earned rest.',
        },
      },
      {
        th: {
          headline:
            'ปิดวันได้อย่างสวยงามเลยนะคนเก่ง ทุกก้าวที่คุณทำวันนี้กำลังต่อยอดให้พรุ่งนี้เบาและสดใสขึ้น',
          subtext:
            'ใช้เวลาช่วงเย็นทำสิ่งที่เติมความสุขให้หัวใจ เช่น ทานของอร่อย หรือแวะเล่นกับน้องแมวในบ้านแมวนะ',
        },
        en: {
          headline:
            'What a fulfilling close to the day! Every intentional step you took today makes tomorrow lighter.',
          subtext:
            'Spend tonight doing something nourishing — a good meal, a warm shower, or cuddling your cats.',
        },
      },
    ],
  },
  night: {
    compassion: [
      {
        th: {
          headline:
            'ก่อนนอนคืนนี้ ไม่ต้องตัดสินตัวเองเลยนะ ไม่ว่าวันนี้จะหนักแค่ไหน คุณสมควรได้รับค่ำคืนที่สงบและอ่อนโยนที่สุด',
          subtext:
            'ฝากเรื่องที่ยังวนอยู่ในใจไว้ในสมุดนี้ได้เลยนะ แล้วหายใจออกช้าๆ ปล่อยให้ร่างกายได้ซ่อมแซมตัวเองขณะหลับ',
        },
        en: {
          headline:
            'Tonight, leave all self-judgment at the door. No matter how heavy today felt, you deserve a soft, peaceful rest.',
          subtext:
            'Set any lingering thoughts down on this page, exhale slowly, and let sleep restore you.',
        },
      },
      {
        th: {
          headline:
            'กอดปลอบใจก่อนนอนนะคนเก่ง วันที่เหนื่อยล้ากำลังจบลงแล้ว พรุ่งนี้เราค่อยเริ่มต้นใหม่ด้วยหัวใจที่เบากว่าเดิมนะ',
          subtext:
            'แค่คุณดูแลตัวเองให้ได้นอนหลับพักผ่อนคืนนี้ ก็เป็นของขวัญที่ดีที่สุดที่มอบให้ตัวเองได้แล้วค่ะ',
        },
        en: {
          headline:
            'Sending a gentle goodnight hug. Today’s tiredness is ending here, and tomorrow arrives fresh.',
          subtext:
            'Letting yourself sleep deeply tonight is the kindest gift you can offer yourself.',
        },
      },
    ],
    gentle: [
      {
        th: {
          headline:
            'ก่อนนอนคืนนี้รู้สึกยังไงบ้าง? แวะวางเรื่องราวของวันนี้ไว้ตรงนี้ แล้วเตรียมตัวพักผ่อนให้เต็มอิ่มนะ',
          subtext:
            'ลองนึกถึงเรื่องเล็กๆ สักอย่างที่ทำให้ยิ้มได้วันนี้ดูนะ ใจจะได้อุ่นๆ แล้วหลับสบายขึ้น',
        },
        en: {
          headline:
            'How does your heart feel tonight? Lay down the day’s stories here and drift toward restful sleep.',
          subtext:
            'Think of even one tiny moment that felt nice today — it helps your heart settle softly before sleep.',
        },
      },
      {
        th: {
          headline:
            'คืนนี้วางทุกอย่างไว้ก่อนนะ อะไรที่ทำไปแล้วคือดีที่สุดในจังหวะนั้นแล้ว ตอนนี้ถึงเวลาดูแลการนอนของตัวเองแล้วค่ะ',
          subtext:
            'จดความรู้สึกสั้นๆ ก่อนนอนให้ใจโล่ง แล้วหลับฝันดีนะคนเก่ง',
        },
        en: {
          headline:
            'Set everything down for tonight — you did what you could with the energy you had, and now it is time to rest.',
          subtext:
            'Capture a brief reflection to clear your mind, then sleep peacefully.',
        },
      },
    ],
    momentum: [
      {
        th: {
          headline:
            'วันนี้เป็นวันที่น่าภูมิใจมากเลยนะ! ก่อนเข้านอน ลองซึมซับความรู้สึกดีๆ ของวันนี้ไว้เป็นพลังใจให้คืนนี้หลับฝันดี',
          subtext:
            'การพักผ่อนให้เต็มอิ่มคืนนี้คือเคล็ดลับที่ทำให้พลังบวกและสมาธิของคุณต่อเนื่องไปถึงวันพรุ่งนี้นะ',
        },
        en: {
          headline:
            'What a meaningful day to look back on! Savor one bright moment from today as you wind down.',
          subtext:
            'Deep rest tonight is what turns today’s great momentum into tomorrow’s calm energy.',
        },
      },
      {
        th: {
          headline:
            'เก่งมากเลยสำหรับวันนี้! ฝากบันทึกเรื่องราวดีๆ ไว้ในความทรงจำ แล้วมอบการนอนหลับที่แสนสบายเป็นรางวัลให้ตัวเองนะ',
          subtext:
            'หลับให้เต็มอิ่มนะคนเก่ง พรุ่งนี้พี่สาวกับน้องแมวจะรอต้อนรับคุณเหมือนเดิมเลย',
        },
        en: {
          headline:
            'You did so well today! Save a favorite highlight in your journal and reward yourself with restorative sleep.',
          subtext:
            'Sleep deeply — Daily Sister and your cats will be right here tomorrow.',
        },
      },
    ],
  },
  weekend: {
    compassion: [
      {
        th: {
          headline:
            'สุขสันต์วันหยุดนะ วันนี้อนุญาตให้ตัวเองไม่ต้องทำอะไรที่มีประโยชน์เลยก็ได้ แค่ได้พักใจจริงๆ ก็คุ้มค่าที่สุดแล้ว',
          subtext:
            'การพักผ่อนไม่ใช่การเสียเวลา แต่มันคือการเติมน้ำกลับเข้าสู่แก้วที่พร่องไปตลอดทั้งสัปดาห์นะ',
        },
        en: {
          headline:
            'Happy weekend! You have full permission to be completely unproductive today — genuine rest is deeply valuable.',
          subtext:
            'Resting is never wasted time; it refills the cup you poured from all week.',
        },
      },
    ],
    gentle: [
      {
        th: {
          headline:
            'สุขสันต์วันหยุดนะคนเก่ง เติมพลังให้ใจสบายๆ ในจังหวะของตัวเองได้เลย จะพักผ่อนหรือค่อยๆ จัดระเบียบชีวิตนิดหน่อยก็ดีทั้งนั้น',
          subtext:
            'เลือกแค่กิจกรรมที่ทำให้ใจรู้สึกโล่งและสดชื่นสำหรับสัปดาห์ใหม่ก็พอค่ะ',
        },
        en: {
          headline:
            'Happy weekend! Enjoy an unhurried rhythm today — whether you rest deeply or gently reset for the week ahead.',
          subtext:
            'Pick only the light routines that leave your space and mind feeling refreshed.',
        },
      },
    ],
    momentum: [
      {
        th: {
          headline:
            'สุขสันต์วันหยุด! พลังใจสดใสแบบนี้เหมาะกับการเติมความสุขให้ตัวเองและออกแบบสัปดาห์ใหม่ที่เบาสบายมากเลย',
          subtext:
            'ให้รางวัลตัวเองจากสัปดาห์ที่ผ่านมาด้วยกิจกรรมที่รัก แล้วค่อยเตรียมแผนสนุกๆ สำหรับอาทิตย์หน้านะ',
        },
        en: {
          headline:
            'Happy weekend! Your bright energy is wonderful for savoring hobbies you love and designing a joyful week ahead.',
          subtext:
            'Celebrate what you accomplished this week and save plenty of room for play.',
        },
      },
    ],
  },
};

export function getAdaptiveSisterGreeting(params: {
  period: SisterPeriod;
  tone: EmotionalTone;
  isLateNight?: boolean;
  sleepHours?: number;
  subEmotions?: string[];
  dateKey: string;
  language: AppLanguage;
}): AdaptiveGreetingPair {
  const { period, tone, isLateNight, sleepHours, subEmotions = [], dateKey, language } = params;
  const isEn = language === 'en';

  // Late night past-midnight carryover always takes affectionate, zero-pressure care tone
  if (isLateNight && (period === 'night' || period === 'evening')) {
    return isEn
      ? {
          headline:
            'It is past midnight now — still awake? Whatever is unfinished can safely wait until tomorrow, let yourself rest tonight 🌙',
          subtext:
            'Your mind and body have worked hard enough for today. Drop one quick thought if you need to, then tuck in for deep sleep.',
        }
      : {
          headline:
            'เลยเที่ยงคืนแล้วนะคนเก่ง อะไรที่ยังไม่เสร็จวางไว้ก่อนได้เลย พรุ่งนี้ค่อยว่ากัน ตอนนี้ให้ร่างกายได้พักผ่อนก่อนนะ 🌙',
          subtext:
            'วันนี้คุณทำเต็มที่พอแล้วนะ ฝากเรื่องที่ค้างในใจไว้ตรงนี้ แล้ววางมือถือหลับให้สบายนะ',
        };
  }

  // Morning with explicitly logged short sleep (< 6h) gets warm sleep-specific compassion
  if (period === 'morning' && typeof sleepHours === 'number' && sleepHours > 0 && sleepHours < 6) {
    return isEn
      ? {
          headline:
            'You slept under 6 hours last night — move gently today, take short eye breaks, and skip heavy self-pressure 💛',
          subtext:
            'On low-sleep days, showing up with kindness and small micro-steps is already a big win.',
        }
      : {
          headline:
            'เมื่อคืนนอนน้อยกว่า 6 ชั่วโมงเลยนะ วันนี้ค่อยๆ ไปในจังหวะที่ไหว พักสายตาระหว่างวัน และไม่ต้องกดดันตัวเองเลยนะ 💛',
          subtext:
            'ในวันที่พักผ่อนน้อย แค่ดูแลตัวเองให้ผ่านวันไปอย่างอ่อนโยนก็เก่งมากๆ แล้วค่ะ',
        };
  }

  // Subtle sub-emotion aware empathy (never announces labels or system tags)
  if (subEmotions.length > 0) {
    const joined = subEmotions.join(' ');
    if (/หมดไฟ|ล้าทางใจ|อ่อนแรง|อยากพักเงียบๆ/.test(joined)) {
      return isEn
        ? {
            headline:
              'You do not have to push through exhaustion — let your mind unplug quietly and recharge at your own gentle pace 🕯️',
            subtext:
              'Setting heavy expectations down for a while is the bravest way to care for yourself today.',
          }
        : {
            headline:
              'วันไหนที่ใจมันล้าจนไม่อยากฝืน อนุญาตให้ตัวเองพักเงียบๆ แบบไม่ต้องรีบเก่งก็ได้นะ 🕯️',
            subtext:
              'วางภาระหนักๆ ลงก่อนสักพัก ดื่มน้ำอุ่นๆ แล้วค่อยๆ ชาร์จพลังกลับมาทีละนิด พี่อยู่เป็นเพื่อนตรงนี้นะ',
          };
    }
    if (/กดดัน|กังวล|หวั่นใจ|อึดอัด|สับสนนิดหน่อย/.test(joined)) {
      return isEn
        ? {
            headline:
              'Take one slow, steady exhale — you only need to handle one tiny piece at a time, not everything at once 🌿',
            subtext:
              'Write down whatever is crowding your mind so it feels lighter and clearer.',
          }
        : {
            headline:
              'ค่อยๆ ผ่อนลมหายใจออกยาวๆ นะ ไม่ต้องรีบแก้ทุกเรื่องพร้อมกัน แค่ค่อยๆ ดูแลทีละก้าวเล็กๆ ก็พอแล้ว 🌿',
            subtext:
              'ถ้าในหัวมีเรื่องตีกันเยอะ ลองระบายออกมาเป็นข้อสั้นๆ ดูนะ ใจจะโล่งขึ้นเยอะเลย',
          };
    }
    if (/โดดเดี่ยว|น้อยใจ|เสียใจ|หม่นหมอง/.test(joined)) {
      return isEn
        ? {
            headline:
              'Sending you a quiet, warm hug right here — whatever hurts today, you do not have to carry it alone 🤍',
            subtext:
              'Be extra gentle with your heart tonight. Even small comforts count.',
          }
        : {
            headline:
              'ขอกอดแน่นๆ ผ่านหน้าจอเลยนะ ไม่ว่าเรื่องอะไรที่ทำให้ใจบางวันนี้ เธอไม่ได้อยู่คนเดียวหรอกนะ 🤍',
            subtext:
              'คืนนี้ใจดีกับตัวเองให้มากๆ นะ พี่สาวกับแก๊งน้องแมวคอยอยู่ข้างๆ เสมอเลย',
          };
    }
    if (/โกรธ|รำคาญ/.test(joined)) {
      return isEn
        ? {
            headline:
              'It makes total sense to feel frustrated when things cross your boundaries — let yourself vent safely and cool down 🍃',
            subtext:
              'Step away from what drained your patience and protect your own peace first.',
          }
        : {
            headline:
              'ไม่แปลกเลยที่จะหงุดหงิดเมื่อเจอเรื่องที่ไม่น่ารัก ลองถอยออกมาพักหายใจแล้วดูแลความสบายใจของตัวเองก่อนนะ 🍃',
            subtext:
              'ปล่อยเรื่องที่กวนใจไว้ข้างหลัง แล้วกลับมาอยู่กับมุมสงบของตัวเองดีกว่านะ',
          };
    }
    if (/ภูมิใจ|เบิกบาน|ตื่นเต้น|มีพลัง|อบอุ่นใจ/.test(joined)) {
      return isEn
        ? {
            headline:
              'What a lovely spark you are carrying today — savor this warm feeling and celebrate your wins ✨',
            subtext:
              'Jot down a quick line about what made today shine so future-you can smile back at it.',
          }
        : {
            headline:
              'วันนี้ใจฟูและมีประกายสดใสมากเลยนะ เก็บโมเมนต์ดีๆ นี้ไว้ให้เต็มที่แล้วชื่นชมตัวเองเยอะๆ เลย ✨',
            subtext:
              'ลองจดเรื่องเล็กๆ ที่ทำให้ยิ้มได้วันนี้เก็บไว้ในไดอารี่นะ เวลากลับมาอ่านจะได้ใจฟูอีกครั้ง',
          };
    }
    if (/โล่งใจ|ผ่อนคลาย|สันติสุข|ปลอดภัย|พึงพอใจ/.test(joined)) {
      return isEn
        ? {
            headline:
              'This peaceful steadiness looks wonderful on you — enjoy the unhurried rhythm of today 🍵',
            subtext:
              'A calm, grounded day is a quiet gift worth cherishing.',
          }
        : {
            headline:
              'ความสบายใจและสงบเงียบของวันนี้ช่างน่ารักจัง ค่อยๆ ซึมซับจังหวะช้าๆ ที่อบอุ่นนี้ไว้นะ 🍵',
            subtext:
              'วันธรรมดาที่ใจโล่งและปลอดภัย คือวันที่มีค่ามากที่สุดวันหนึ่งเลยค่ะ',
          };
    }
  }

  const pool = ADAPTIVE_GREETINGS[period][tone];
  const idx = hashDateKey(dateKey, period.length * 13 + tone.length * 7) % pool.length;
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
    quoteTh:
      'วันไหนที่พลังเหลือแค่ 20% แล้วคุณใช้มันจนหมด นั่นแปลว่าคุณทำเต็มที่ 100% ของวันนั้นแล้วนะ',
    quoteEn:
      'If you only have 20% energy today and you give that 20%, you have already given 100% of what you had.',
    tipTh: 'ลองเปลี่ยนคำถามจาก “ทำไมวันนี้ทำได้น้อยจัง” เป็น “วันนี้ฉันดูแลตัวเองดีที่สุดเท่าที่ไหวแล้ว”',
    tipEn: 'Shift from “Why did I do so little?” to “I honored my energy and did what I could today.”',
  },
  {
    id: 'sc-kind-when-tired',
    tone: 'compassion',
    pillarTh: 'โอบกอดความเหนื่อยล้า',
    pillarEn: 'Emotional Validation',
    quoteTh: 'ไม่จำเป็นต้องเก่งทุกวัน แค่ใจดีกับตัวเองในวันที่เหนื่อยก็เพียงพอแล้ว',
    quoteEn: 'You do not have to be impressive every day — simply being kind to yourself on tired days is enough.',
    tipTh: 'วางมือบนอกเบาๆ แล้วหายใจออกให้ยาวกว่าหายใจเข้า 3 รอบ ร่างกายจะรับรู้ว่าตอนนี้ปลอดภัยแล้ว',
    tipEn: 'Rest a hand over your chest and exhale longer than you inhale 3 times to signal safety to your nervous system.',
  },
  {
    id: 'sc-best-friend-rule',
    tone: 'compassion',
    pillarTh: 'กฎเพื่อนสนิท',
    pillarEn: 'Inner Voice Check',
    quoteTh: 'ลองพูดกับตัวเองด้วยน้ำเสียงเดียวกับที่คุณใช้ปลอบเพื่อนสนิทในวันที่เขาท้อใจดูนะ',
    quoteEn: 'Speak to yourself today with the exact same warmth you would offer a dear friend who is struggling.',
    tipTh: 'เวลาเราอ่อนโยนกับตัวเอง ใจจะหายเหนื่อยและกลับมามีกำลังใจได้เร็วกว่าการมานั่งดุตัวเองตั้งเยอะเลยนะ',
    tipEn: 'Being gentle with yourself always helps your heart recover faster than being hard on yourself.',
  },
  {
    id: 'sc-rest-is-productive',
    tone: 'compassion',
    pillarTh: 'ศิลปะแห่งการพัก',
    pillarEn: 'Mindful Rest',
    quoteTh: 'การหยุดพักไม่ใช่การยอมแพ้นะ แต่มันคือการให้ต้นไม้ในใจได้รดน้ำก่อนจะผลิใบใหม่',
    quoteEn: 'Pausing is never quitting — it is just giving your roots time to drink water before growing new leaves.',
    tipTh: 'ลองอนุญาตให้ตัวเองพักสัก 10 นาทีแบบไม่ต้องรู้สึกผิดดูสิ พอใจเบาลง เดี๋ยวไอเดียดีๆ ก็ค่อยๆ ไหลกลับมาเอง',
    tipEn: 'Give yourself 10 guilt-free minutes to just breathe — ideas flow much more easily when your shoulders drop.',
  },
  {
    id: 'sc-feelings-like-weather',
    tone: 'compassion',
    pillarTh: 'ปล่อยใจให้ผ่านไป',
    pillarEn: 'Mindful Awareness',
    quoteTh: 'ความรู้สึกหนักใจก็เหมือนเมฆฝนบนท้องฟ้านะ เดี๋ยวมันผ่านมาแล้วก็จะผ่านไป เธอคือท้องฟ้า ไม่ใช่พายุลูกนั้นหรอก',
    quoteEn: 'Heavy emotions are like passing rain clouds — you are the sky, never the storm.',
    tipTh: 'แค่บอกกับตัวเองเบาๆ ว่าตอนนี้ฉันกำลังเหนื่อยอยู่เฉยๆ นะ ไม่ได้แปลว่าฉันไม่เก่ง แค่นี้ใจก็เบาลงได้มากแล้ว',
    tipEn: 'Remind yourself gently: I am simply feeling tired right now, and that says nothing bad about who I am.',
  },
  {
    id: 'sc-enough-as-you-are',
    tone: 'compassion',
    pillarTh: 'คุณค่าที่ไม่ต้องพิสูจน์',
    pillarEn: 'Unconditional Worth',
    quoteTh: 'คุณค่าของเธอไม่ได้วัดจากจำนวนช่องที่ติ๊กถูกในวันนี้นะ แค่ตื่นมาใช้ชีวิตในวันนี้เธอก็น่ารักและมีคุณค่ามากแล้ว',
    quoteEn: 'Your worth is never measured by how many boxes you checked today — you are already enough simply by being here.',
    tipTh: 'วันนี้ลองชมตัวเองเรื่องเล็กๆ สักอย่างที่ไม่เกี่ยวกับงานดูนะ อย่างเช่นขอบคุณตัวเองที่ยังคอยดื่มน้ำและไม่ฝืนเกินไป',
    tipEn: 'Give yourself credit for one small act of care today, like drinking water or pausing when you needed to.',
  },
  {
    id: 'sc-slow-breath',
    tone: 'compassion',
    pillarTh: 'พักใจใน 1 นาที',
    pillarEn: 'Nervous System Reset',
    quoteTh: 'เวลาที่รอบตัวดูเร่งรีบไปหมด สิ่งที่ช่วยใจเราได้ดีที่สุดคือการค่อยๆ ผ่อนลมหายใจให้ช้าลงสักนิด',
    quoteEn: 'When everything around you feels rushed, slowing your breath for a moment is the kindest reset.',
    tipTh: 'ลองหายใจเข้าลึกๆ สัก 4 วินาที กลั้นไว้นิดนึงแล้วค่อยๆ เป่าออกยาวๆ สัก 2 รอบนะ ไหล่จะคลายลงเลย',
    tipEn: 'Try breathing in softly for 4 seconds, pausing gently, and letting out a long slow exhale twice.',
  },

  // --- GENTLE NUDGE & MICRO-HABITS ---
  {
    id: 'gn-ordinary-consistency',
    tone: 'gentle',
    pillarTh: 'พลังของวันธรรมดา',
    pillarEn: 'Quiet Consistency',
    quoteTh:
      'ความสม่ำเสมอในวันธรรมดาที่ไม่หวือหวานี่แหละ ที่ค่อยๆ พาเราไปถึงสิ่งที่ตั้งใจไว้ได้จริง',
    quoteEn:
      'Quiet consistency on ordinary, unhurried days is what gently carries us to big dreams.',
    tipTh: 'ลองเริ่มจากก้าวที่ง่ายที่สุดสักอย่างที่ใช้เวลาแค่ 2 นาทีดูนะ แค่ได้เริ่มขยับนิดเดียวก็ถือว่าชนะใจตัวเองแล้ว',
    tipEn: 'Start with a tiny 2-minute step — simply getting started is already half the journey.',
  },
  {
    id: 'gn-two-minute-rule',
    tone: 'gentle',
    pillarTh: 'กฎ 2 นาที',
    pillarEn: 'The 2-Minute Rule',
    quoteTh: 'นิสัยที่ดีไม่ต้องเริ่มให้ยิ่งใหญ่ตั้งแต่วันแรกหรอก แค่เล็กพอให้เรายังหยิบมาทำไหวแม้ในวันที่แอบขี้เกียจก็พอแล้ว',
    quoteEn: 'A good habit does not need to feel huge — just small enough that you can still do it on a low-energy day.',
    tipTh: 'ลองย่อก้าวแรกให้เบาลงจนแทบไม่เหนื่อยดูสิ เช่น อ่านหนังสือแค่ 1 หน้า หรือยืดเส้นสักนาทีเดียวก็เก่งแล้วนะ',
    tipEn: 'Shrink the first step until it feels light — even one page read or one minute stretched truly counts.',
  },
  {
    id: 'gn-progress-over-perfection',
    tone: 'gentle',
    pillarTh: 'ค่อยๆ ดีขึ้นทีละนิด',
    pillarEn: 'Progress Over Perfection',
    quoteTh: 'ทำได้นิดหน่อยแต่ทำด้วยความสบายใจ ดีกว่าตั้งใจจะทำให้เป๊ะทุกอย่างจนเหนื่อยตั้งแต่ยังไม่เริ่มนะ',
    quoteEn: 'A relaxed, imperfect step forward always beats waiting for the perfect moment that never arrives.',
    tipTh: 'ค่อยๆ แตะเป้าหมายทีละนิดแบบไม่กดดันตัวเอง สำคัญกว่าการฝืนทำให้ได้เยอะๆ แค่วันเดียวตั้งเยอะเลย',
    tipEn: 'Showing up gently at a comfortable pace matters far more than pushing yourself too hard in one day.',
  },
  {
    id: 'gn-one-thing',
    tone: 'gentle',
    pillarTh: 'โฟกัสทีละก้าว',
    pillarEn: 'Single-Step Clarity',
    quoteTh: 'เราไม่ต้องมองเห็นบันไดครบทุกขั้นตั้งแต่วันนี้ก็ได้นะ แค่ดูแลก้าวเล็กๆ ตรงหน้าให้สบายใจก็พอแล้ว',
    quoteEn: 'You do not need to see the entire staircase today — just take care of the single step right in front of you.',
    tipTh: 'ลองเลือกแค่เรื่องเดียวที่ถ้าทำเสร็จแล้วจะรู้สึกโล่งใจที่สุด แล้วค่อยๆ อยู่กับมันสัก 5 นาทีดูนะ',
    tipEn: 'Pick just the one small thing that would bring the most relief, and spend 5 calm minutes with it.',
  },
  {
    id: 'gn-gentle-restart',
    tone: 'gentle',
    pillarTh: 'เริ่มใหม่ได้เสมอ',
    pillarEn: 'Fresh Start Effect',
    quoteTh: 'ถ้าเมื่อวานพลาดไปก็ไม่เป็นไรเลยนะ ทุกเช้าวันใหม่คือหน้ากระดาษสะอาดที่พร้อมต้อนรับเธอเสมอ',
    quoteEn: 'If yesterday slipped by, let it go — every morning hands you a clean page with zero blame.',
    tipTh: 'ไม่ต้องรีบทำชดเชยของเมื่อวานหรอกนะ แค่กลับมาแตะเป้าหมายเบาๆ สักนิดเดียววันนี้ ใจเราก็กลับมาเดินต่อได้แล้ว',
    tipEn: 'No need to make up for yesterday — one tiny gentle action today is all it takes to get back in your rhythm.',
  },
  {
    id: 'gn-gratitude-micro',
    tone: 'gentle',
    pillarTh: 'เก็บความสุขเล็กๆ',
    pillarEn: 'Savoring the Small',
    quoteTh: 'ความสุขไม่ได้รออยู่แค่ตอนทำเป้าหมายใหญ่สำเร็จนะ บางทีมันก็ซ่อนอยู่ในน้ำเย็นๆ แสงแดดอ่อนๆ หรือช่วงเวลาเงียบๆ ของวันนี้แหละ',
    quoteEn: 'Joy is not waiting only at the finish line — it lives in warm drinks, gentle light, and quiet moments today.',
    tipTh: 'ลองมองหารอบตัวตอนนี้ดูสิว่ามีเรื่องน่ารักเล็กๆ อะไรบ้าง แล้วเก็บไว้ยิ้มให้ตัวเองสักนิดนะ',
    tipEn: 'Spot one tiny pleasant detail around you right now and pause a few seconds to really enjoy it.',
  },
  {
    id: 'gn-friction-free',
    tone: 'gentle',
    pillarTh: 'ออกแบบให้ง่าย',
    pillarEn: 'Kind Environment',
    quoteTh: 'วันที่ทำไม่ได้ตามแผน ไม่ได้แปลว่าเธอขาดวินัยเลยนะ บางทีเราแค่ยังไม่ได้จัดอะไรรอบตัวให้ง่ายและใจดีกับตัวเองพอ',
    quoteEn: 'Struggling to stick to a habit rarely means weak willpower — often our surroundings just need a kinder setup.',
    tipTh: 'ลองวางสิ่งที่อยากทำไว้ใกล้มือดูสิ อย่างแก้วน้ำหรือสมุดโน้ต จะได้หยิบมาดูแลตัวเองได้ง่ายขึ้นแบบไม่ต้องฝืน',
    tipEn: 'Place a gentle cue right where you can see it — like a water glass or notebook — to make starting effortless.',
  },

  // --- MOMENTUM & GROWTH MINDSET ---
  {
    id: 'mm-ride-the-wave',
    tone: 'momentum',
    pillarTh: 'ต่อยอดพลังบวก',
    pillarEn: 'Positive Momentum',
    quoteTh:
      'วันนี้พลังใจของเธอดูสดใสมากเลยนะ ใช้จังหวะที่หัวโล่งๆ แบบนี้ดูแลเรื่องสำคัญ แล้วอย่าลืมให้รางวัลตัวเองด้วยล่ะ',
    quoteEn:
      'Your energy is shining today — enjoy this clear focus on what matters most, and remember to treat yourself kindly too.',
    tipTh: 'พอทำเรื่องที่ตั้งใจไว้เสร็จแล้ว ลองหยุดยิ้มให้ตัวเองสักแป๊บนะ จะได้จำความรู้สึกภูมิใจน่ารักๆ นี้ไว้ในใจ',
    tipEn: 'When you finish a goal, pause a few seconds to genuinely smile at yourself and savor that quiet pride.',
  },
  {
    id: 'mm-identity-votes',
    tone: 'momentum',
    pillarTh: 'สร้างตัวตนที่ภูมิใจ',
    pillarEn: 'Identity-Based Growth',
    quoteTh: 'ทุกครั้งที่เธอทำตามสัญญาเล็กๆ ที่ให้ไว้กับตัวเอง มันเหมือนค่อยๆ บอกหัวใจว่าเราพึ่งพาตัวเองได้จริงๆ นะ',
    quoteEn: 'Every small promise you keep to yourself quietly reminds your heart that you can trust yourself.',
    tipTh: 'ลองแวะจดความภูมิใจเล็กๆ ของวันนี้เก็บไว้ในสมุดสิ วันไหนที่เหนื่อยจะได้เปิดกลับมาอ่านให้หายล้า',
    tipEn: 'Jot down one small moment of pride today — future-you will love rereading it on a slower day.',
  },
  {
    id: 'mm-growth-curiosity',
    tone: 'momentum',
    pillarTh: 'กรอบคิดเติบโต',
    pillarEn: 'Growth Mindset',
    quoteTh: 'เรื่องยากๆ ที่เข้ามาไม่ได้มีไว้ตัดสินว่าเราเก่งหรือยังนะ แต่มันแค่ชวนให้เราค่อยๆ เรียนรู้และเก่งขึ้นในแบบของตัวเอง',
    quoteEn: 'Challenges are never tests of your worth — they are simply invitations to grow into a steadier version of you.',
    tipTh: 'ถ้าอะไรยังทำไม่คล่อง ลองเติมคำว่า “ตอนนี้ยัง” เข้าไปเบาๆ ดูนะ เดี๋ยวฝึกไปเรื่อยๆ เราก็จะค่อยๆ ถนัดขึ้นเอง',
    tipEn: 'Whenever something still feels tricky, just add the word “yet” — you are still growing into it.',
  },
  {
    id: 'mm-sustainable-pace',
    tone: 'momentum',
    pillarTh: 'เติบโตอย่างยั่งยืน',
    pillarEn: 'Sustainable Rhythm',
    quoteTh: 'วันที่กำลังมีไฟแบบนี้ ยิ่งเหมาะกับการดูแลจังหวะพักให้พอดีนะ พลังดีๆ จะได้อยู่กับเราไปนานๆ',
    quoteEn: 'High-energy days are the best time to keep a comfortable pace so your spark lasts without burning out.',
    tipTh: 'แวะพักดื่มน้ำ ยืดไหล่สั้นๆ ระหว่างทำ และอย่าลืมเก็บเวลาไว้ทำอะไรที่ชอบตอนจบวันด้วยนะคนเก่ง',
    tipEn: 'Weave short water and stretch breaks into your focus, and save something fun to enjoy tonight.',
  },
  {
    id: 'mm-ripple-effect',
    tone: 'momentum',
    pillarTh: 'พลังสะสมทบต้น',
    pillarEn: 'Compound Kindness',
    quoteTh: 'ความตั้งใจเล็กๆ ที่เธอรดน้ำไว้ทุกวัน ถึงจะยังดูไม่เห็นผลทันที แต่มันกำลังค่อยๆ เติบโตอยู่ข้างในแล้วนะ',
    quoteEn: 'The small efforts you water today may not bloom overnight, yet their roots are already growing strong.',
    tipTh: 'ลองมองย้อนกลับไปดูตัวเองเมื่อเดือนก่อนสิ เธอเดินมาไกลและดูแลตัวเองได้ดีขึ้นกว่าที่คิดตั้งเยอะเลยนะ',
    tipEn: 'Look back at yourself just a month ago — you have grown so much further than you realize.',
  },
  {
    id: 'mm-self-celebration',
    tone: 'momentum',
    pillarTh: 'ชื่นชมตัวเองอย่างจริงใจ',
    pillarEn: 'Savoring Success',
    quoteTh: 'อย่าเพิ่งรีบวิ่งไปเป้าหมายถัดไปจนลืมกอดตัวเองแล้วบอกว่า วันนี้เธอทำได้ดีมากเลยนะ',
    quoteEn: 'Do not rush straight to the next goal without pausing to tell yourself, I really showed up today.',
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
  sleepHours?: number;
  subEmotions?: string[];
  isRestDay?: boolean;
  dateKey: string;
  language: AppLanguage;
  chatOffset?: number;
}): SisterConversationMessage {
  const {
    period,
    tone,
    isLateNight,
    sleepHours,
    subEmotions,
    isRestDay,
    dateKey,
    language,
    chatOffset = 0,
  } = params;
  const isEn = language === 'en';

  if (chatOffset === 0) {
    if (isRestDay) {
      return isEn
        ? {
            primary:
              'I gently tucked your tasks and goals away for today. Your cats are cozy and your streak is safe.',
            secondary:
              'Take a slow breath, sip some warm water, and rest as much as you need today.',
          }
        : {
            primary:
              'พี่สาวซ่อนรายการงานและเป้าหมายทั้งหมดให้ชั่วคราวแล้วนะ แช่แข็งความอิ่มของน้องแมวทุกตัวและรักษาสถิติให้เรียบร้อยแล้ว',
            secondary:
              'วันนี้พักผ่อนให้สบายใจ ดื่มน้ำอุ่นๆ แล้วแวะลูบหัวน้องแมวเล่นก็เก่งมากแล้วค่ะ',
          };
    }

    const pair = getAdaptiveSisterGreeting({
      period,
      tone,
      isLateNight,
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

  const note = getDailyMindfulNote(dateKey, tone, chatOffset - 1);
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

  if (tone === 'compassion') {
    if (isEn) {
      return isEveningOrNight
        ? `Just checking in softly — if you have 2 spare minutes for “${actionLabel}”, wonderful; if you are tired tonight, resting comes first.`
        : `Gentle nudge: whenever you feel up to it, a tiny 2-minute step on “${actionLabel}” is plenty — and skipping to rest is always okay too.`;
    }
    return isEveningOrNight
      ? `แวะมาสะกิดเบาๆ ถ้าคืนนี้พอมีแรงสัก 2 นาที ลองขยับ “${actionLabel}” นิดเดียวก็ได้นะ แต่ถ้าวันนี้เหนื่อยแล้ว พักผ่อนก่อนได้เลย ไม่ต้องฝืนเลยนะ`
      : `แวะมาทักเบาๆ นะ ถ้าวันนี้พอมีเวลาสัก 2 นาที ลองขยับ “${actionLabel}” ดูไหม แต่ถ้าวันนี้เหนื่อยแล้ว พักก่อนได้เลยนะ`;
  }

  if (tone === 'momentum') {
    if (isEn) {
      return isEveningOrNight
        ? `You had great energy today! Want to close the loop with a quick 2-minute touch on “${actionLabel}” before unwinding?`
        : `Your focus feels bright today — want to ride this nice rhythm with a light step on “${actionLabel}”?`;
    }
    return isEveningOrNight
      ? `วันนี้พลังใจดีมากเลย อยากแวะเก็บ “${actionLabel}” อีกนิดสัก 2 นาทีก่อนพักผ่อนให้สบายใจไหม?`
      : `จังหวะวันนี้กำลังดีเลย แวะมาชวนขยับ “${actionLabel}” เบาๆ สักนิดเพื่อต่อยอดพลังบวกกันนะ`;
  }

  // Gentle / default tone
  if (isEn) {
    return isEveningOrNight
      ? `Gentle evening hello — if you have 2 calm minutes for “${actionLabel}”, give it a light try; if today was heavy, resting is completely fine.`
      : `A gentle nudge: if you have 2 spare minutes, want to take a tiny step on “${actionLabel}”? And if you need a breather today, that is okay too.`;
  }
  return isEveningOrNight
    ? `แวะมาสะกิดเบาๆ ถ้าเย็นนี้พอมีเวลาสัก 2 นาที ลองขยับ “${actionLabel}” นิดเดียวดูไหม แต่ถ้าวันนี้เหนื่อยแล้ว พักก่อนได้เลยนะ`
    : `แวะมาสะกิดเบาๆ ถ้าวันนี้พอมีเวลาสัก 2 นาที ลองขยับ “${actionLabel}” ดูไหม แต่ถ้าวันนี้เหนื่อยแล้ว พักก่อนได้เลยนะ`;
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
