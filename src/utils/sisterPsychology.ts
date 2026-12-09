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
            'เช้านี้พลังน้อยก็ไม่เป็นไรนะ แค่หายใจลึกๆ และใจดีกับตัวเองก็เก่งแล้ว',
          subtext:
            'วันไหนที่พลังเหลือแค่ 20% แล้วคุณใช้มันจนหมด นั่นแปลว่าคุณทำเต็มที่ 100% ของวันนั้นแล้วนะ ไม่ต้องกดดันตัวเองเลย',
        },
        en: {
          headline:
            'Low battery this morning? Take a gentle breath — kindness counts.',
          subtext:
            'When you only have 20% energy and give what you can, you have already given 100% for today. Zero pressure.',
        },
      },
      {
        th: {
          headline:
            'อรุณสวัสดิ์นะคนเก่ง เช้านี้ค่อยๆ ขยับในจังหวะที่ร่างกายไหวก็พอแล้ว',
          subtext:
            'ดื่มน้ำอุ่นสักแก้ว ยืดไหล่เบาๆ แล้วเลือกดูแลแค่เรื่องที่สบายใจที่สุดก็เพียงพอสำหรับเช้านี้ค่ะ',
        },
        en: {
          headline:
            'Good morning. Move softly at the pace your body allows today.',
          subtext:
            'Take a sip of water, drop your shoulders, and choose only what feels gentle this morning.',
        },
      },
    ],
    gentle: [
      {
        th: {
          headline:
            'อรุณสวัสดิ์นะ วันธรรมดาแบบนี้แหละเหมาะดูแลตัวเองทีละก้าวเล็กๆ',
          subtext:
            'ลองเริ่มจากก้าวที่ง่ายที่สุดสัก 1 อย่างดูก่อนนะ ความสม่ำเสมอที่ไม่หวือหวานี่แหละที่พาเราไปไกลได้จริง',
        },
        en: {
          headline:
            'Good morning! Take care of yourself one tiny step at a time today.',
          subtext:
            'Quiet consistency on normal days carries you further than rare bursts of perfection. Start with the easiest 2-minute step.',
        },
      },
      {
        th: {
          headline:
            'สวัสดีตอนเช้านะ วันนี้ไม่ต้องเป๊ะทุกอย่าง แค่เริ่มจากสิ่งเล็กๆ ก็พอ',
          subtext:
            'เช็กการนอน บันทึกความรู้สึกเบาๆ แล้วเลือกโฟกัสแค่ 1–2 เรื่องสำคัญสำหรับวันนี้กันนะ',
        },
        en: {
          headline:
            'Good morning! One thoughtful micro-step sets a calm rhythm today.',
          subtext:
            'Check in with your rest, jot down what is on your mind, and pick one gentle anchor for today.',
        },
      },
    ],
    momentum: [
      {
        th: {
          headline:
            'อรุณสวัสดิ์! เช้านี้พลังใจสดใสมาก ใช้จังหวะนี้ดูแลเป้าหมายสำคัญนะ',
          subtext:
            'พอจัดการเรื่องหลักเสร็จแล้ว อย่าลืมชื่นชมตัวเองและให้รางวัลเล็กๆ ที่คุณชอบด้วยนะคนเก่ง',
        },
        en: {
          headline:
            'Good morning! Ride this bright focus on what matters most today.',
          subtext:
            'Remember to celebrate your effort along the way and save a small reward for yourself later.',
        },
      },
      {
        th: {
          headline:
            'เช้านี้พร้อมเปล่งประกายแล้วนะ ทุกก้าวเล็กๆ พาเธอใกล้เป้าหมายขึ้นอีกขั้น',
          subtext:
            'เลือกเป้าหมายชิ้นสำคัญสัก 1 อย่างมาลุยตอนหัวโล่งๆ แล้วค่อยๆ เติมความภูมิใจให้ตัวเองตลอดวันเลย',
        },
        en: {
          headline:
            'Glowing with steady momentum today! Every small step truly adds up.',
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
            'ผ่านมาครึ่งวันแล้ว เก่งมากนะ ถ้าเริ่มล้า แวะพักสายตาสัก 3 นาทีก่อนนะ',
          subtext:
            'ไม่จำเป็นต้องเก่งตลอดทั้งวัน แค่ใจดีกับตัวเองในชั่วโมงที่เหนื่อยก็เป็นความเข้มแข็งที่น่ารักมากแล้ว',
        },
        en: {
          headline:
            'Halfway through the day — great job. Take a 3-minute breather if tired.',
          subtext:
            'You do not have to be strong every single hour — kindness toward a tired self is its own quiet strength.',
        },
      },
      {
        th: {
          headline:
            'ช่วงบ่ายถ้าหัวตื้อ แวะหายใจลึกๆ ดื่มน้ำสักอึกนะ เรื่องไม่ด่วนรอได้',
          subtext:
            'ถ้ามีเรื่องกวนใจหรือไอเดียที่ไม่อยากแบกไว้ในหัว ฝากพี่สาวช่วยจดเก็บไว้ตรงนี้แทนได้เสมอนะ',
        },
        en: {
          headline:
            'Mind feeling heavy? Pause for a slow breath and a sip of water.',
          subtext:
            'Offload any lingering thoughts or quick notes here so your mind does not have to carry them alone.',
        },
      },
    ],
    gentle: [
      {
        th: {
          headline:
            'กลางวันเป็นยังไงบ้าง? แวะยืดเส้น ดื่มน้ำ แล้วค่อยไปต่อแบบสบายใจนะ',
          subtext:
            'ความสม่ำเสมอในวันธรรมดาที่ไม่หวือหวา คือพลังวิเศษที่พาเราไปถึงเป้าหมายใหญ่ได้จริง ลองขยับก้าวเล็กๆ สัก 1 อย่างดูนะ',
        },
        en: {
          headline:
            'How is midday flowing? Stretch, sip water, and take one easy step.',
          subtext:
            'Drop any quick ideas, meals, expenses, or tiny wins here to keep your mind clear and uncluttered.',
        },
      },
      {
        th: {
          headline:
            'แวะมาอยู่เป็นเพื่อนช่วงบ่ายนะ มีอะไรในหัวฝากจดไว้ตรงนี้ได้เลย',
          subtext:
            'ทีละนิดแต่ต่อเนื่องคือสูตรลับของใจที่ไม่หมดไฟนะคนเก่ง',
        },
        en: {
          headline:
            'Keeping you company this afternoon — jot any quick thoughts here.',
          subtext:
            'Steady, sustainable steps beat rushing every time.',
        },
      },
    ],
    momentum: [
      {
        th: {
          headline:
            'พลังใจวันนี้ยอดเยี่ยมมาก! ช่วงบ่ายกำลังลื่นไหล แวะดื่มน้ำด้วยนะ',
          subtext:
            'ใช้จังหวะที่โฟกัสได้ดีแบบนี้จัดการเป้าหมายสำคัญให้สำเร็จ แล้วอย่าลืมให้รางวัลตัวเองด้วยนะ',
        },
        en: {
          headline:
            'Wonderful momentum today! Enjoy this flow and take a quick water break.',
          subtext:
            'You are building real trust with yourself today — leave room to savor your progress.',
        },
      },
      {
        th: {
          headline:
            'ครึ่งวันแรกทำได้ดีมากเลยคนเก่ง มาเก็บจังหวะดีๆ ช่วงบ่ายต่อแบบสบายใจนะ',
          subtext:
            'ความสำเร็จเล็กๆ ที่คุณเก็บไว้ระหว่างวันนี่แหละคือเชื้อเพลิงที่ดีที่สุดของความมั่นใจ',
        },
        en: {
          headline:
            'Strong first half! Keep this smooth, unhurried rhythm this afternoon.',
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
            'วันนี้เหนื่อยหน่อยใช่ไหม? ขอบคุณที่อดทนนะ ตอนนี้วางความกังวลลงได้แล้ว',
          subtext:
            'งานไหนที่ยังทำไม่ทันวันนี้ ไม่ใช่ความผิดพลาดเลย แค่เลื่อนไปวันพรุ่งนี้แบบใจเย็นๆ แล้วกลับไปพักกายพักใจกันนะ',
        },
        en: {
          headline:
            'Today asked a lot of you. Thank you for showing up — set it down now.',
          subtext:
            'Unfinished tasks are not failures; they are simply tomorrow’s turn. Reschedule them gently and let yourself unwind.',
        },
      },
      {
        th: {
          headline:
            'พลังเหลือ 20% แล้วประคองมาถึงเย็น นั่นคือทำเต็มที่ 100% แล้วนะคนเก่ง',
          subtext:
            'ปล่อยวางรายการที่ค้างไว้ให้พรุ่งนี้ดูแลต่อได้เลย เย็นนี้ขอให้เป็นเวลาของการพักผ่อนอย่างแท้จริงค่ะ',
        },
        en: {
          headline:
            'Giving your 20% on a tired day still counts as giving 100% today.',
          subtext:
            'Hand any leftover items over to tomorrow with zero guilt and claim a peaceful evening.',
        },
      },
    ],
    gentle: [
      {
        th: {
          headline:
            'เก่งมากที่ผ่านวันนี้มาได้นะ มาปิดโหมดทำงานแล้วเตรียมพักผ่อนกัน',
          subtext:
            'เลือกเลื่อนงานที่ยังไม่เสร็จไปพรุ่งนี้หรือวันจันทร์หน้าได้เลย สมองจะได้วางใจว่าไม่มีอะไรตกหล่น',
        },
        en: {
          headline:
            'Well done getting through today! Let us gently close out your work.',
          subtext:
            'Move any leftover tasks to tomorrow or next Monday — knowing they are safely parked lets you rest easier.',
        },
      },
      {
        th: {
          headline:
            'เย็นนี้ค่อยๆ ผ่อนจังหวะลงนะ อะไรที่ยังค้างฝากไว้กับพรุ่งนี้ได้เลย',
          subtext:
            'การรู้ว่าควรหยุดพักเมื่อไหร่ ก็เป็นทักษะสำคัญของการเติบโตอย่างยั่งยืนนะ',
        },
        en: {
          headline:
            'Ease into evening. Celebrate what you did and hand the rest to tomorrow.',
          subtext:
            'Knowing when to close the day is one of the healthiest habits you can practice.',
        },
      },
    ],
    momentum: [
      {
        th: {
          headline:
            'วันนี้ทำได้ยอดเยี่ยมมาก! ภูมิใจในตัวเองแล้วให้รางวัลเล็กๆ เย็นนี้ด้วยนะ',
          subtext:
            'เก็บงานส่วนที่เหลือเข้าที่ให้เรียบร้อย แล้วอนุญาตให้ตัวเองพักผ่อนอย่างเต็มที่สมกับความทุ่มเทวันนี้เลย',
        },
        en: {
          headline:
            'You showed up wonderfully today! Feel proud and treat yourself tonight.',
          subtext:
            'Tidy up any remaining notes and enjoy a well-earned rest.',
        },
      },
      {
        th: {
          headline:
            'ปิดวันได้สวยงามเลยคนเก่ง ทุกก้าววันนี้ทำให้พรุ่งนี้เบาและสดใสขึ้น',
          subtext:
            'ใช้เวลาช่วงเย็นทำสิ่งที่เติมความสุขให้หัวใจ เช่น ทานของอร่อย หรือแวะเล่นกับน้องแมวในบ้านแมวนะ',
        },
        en: {
          headline:
            'A fulfilling close to today! Every step makes tomorrow lighter.',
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
            'คืนนี้ไม่ต้องตัดสินตัวเองนะ ไม่ว่าวันนี้จะหนักแค่ไหน ขอให้หลับสบายที่สุด',
          subtext:
            'ฝากเรื่องที่ยังวนอยู่ในใจไว้ในสมุดนี้ได้เลยนะ แล้วหายใจออกช้าๆ ปล่อยให้ร่างกายได้ซ่อมแซมตัวเองขณะหลับ',
        },
        en: {
          headline:
            'Leave self-judgment at the door tonight. You deserve a peaceful rest.',
          subtext:
            'Set any lingering thoughts down on this page, exhale slowly, and let sleep restore you.',
        },
      },
      {
        th: {
          headline:
            'กอดปลอบใจก่อนนอนนะคนเก่ง วันที่ล้าจบลงแล้ว พรุ่งนี้ค่อยเริ่มใหม่เบาๆ',
          subtext:
            'แค่คุณดูแลตัวเองให้ได้นอนหลับพักผ่อนคืนนี้ ก็เป็นของขวัญที่ดีที่สุดที่มอบให้ตัวเองได้แล้วค่ะ',
        },
        en: {
          headline:
            'Sending a goodnight hug. Today’s tiredness ends here — rest deeply.',
          subtext:
            'Letting yourself sleep deeply tonight is the kindest gift you can offer yourself.',
        },
      },
    ],
    gentle: [
      {
        th: {
          headline:
            'ก่อนนอนคืนนี้รู้สึกยังไงบ้าง? แวะวางเรื่องวันนี้แล้วพักให้เต็มอิ่มนะ',
          subtext:
            'ลองนึกถึงเรื่องเล็กๆ สักอย่างที่ทำให้ยิ้มได้วันนี้ดูนะ ใจจะได้อุ่นๆ แล้วหลับสบายขึ้น',
        },
        en: {
          headline:
            'How is your heart tonight? Lay down today’s stories and rest well.',
          subtext:
            'Think of even one tiny moment that felt nice today — it helps your heart settle softly before sleep.',
        },
      },
      {
        th: {
          headline:
            'คืนนี้วางทุกอย่างไว้ก่อนนะ วันนี้ดีที่สุดแล้ว ถึงเวลาดูแลการนอนแล้วค่ะ',
          subtext:
            'จดความรู้สึกสั้นๆ ก่อนนอนให้ใจโล่ง แล้วหลับฝันดีนะคนเก่ง',
        },
        en: {
          headline:
            'Set everything down for tonight — you did enough, now time to rest.',
          subtext:
            'Capture a brief reflection to clear your mind, then sleep peacefully.',
        },
      },
    ],
    momentum: [
      {
        th: {
          headline:
            'วันนี้น่าภูมิใจมากเลยนะ! ซึมซับความรู้สึกดีๆ แล้วหลับฝันดีนะคนเก่ง',
          subtext:
            'การพักผ่อนให้เต็มอิ่มคืนนี้คือเคล็ดลับที่ทำให้พลังบวกและสมาธิของคุณต่อเนื่องไปถึงวันพรุ่งนี้นะ',
        },
        en: {
          headline:
            'What a meaningful day! Savor one bright moment as you wind down.',
          subtext:
            'Deep rest tonight is what turns today’s great momentum into tomorrow’s calm energy.',
        },
      },
      {
        th: {
          headline:
            'เก่งมากสำหรับวันนี้! เก็บเรื่องดีๆ ไว้ในใจแล้วมอบการหลับสบายให้ตัวเองนะ',
          subtext:
            'หลับให้เต็มอิ่มนะคนเก่ง พรุ่งนี้พี่สาวกับน้องแมวจะรอต้อนรับคุณเหมือนเดิมเลย',
        },
        en: {
          headline:
            'You did so well today! Reward yourself with deep, restorative sleep.',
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
            'สุขสันต์วันหยุดนะ วันนี้ไม่ต้องทำอะไรก็ได้ แค่ได้พักใจจริงๆ ก็คุ้มแล้ว',
          subtext:
            'การพักผ่อนไม่ใช่การเสียเวลา แต่มันคือการเติมน้ำกลับเข้าสู่แก้วที่พร่องไปตลอดทั้งสัปดาห์นะ',
        },
        en: {
          headline:
            'Happy weekend! Full permission to rest deeply and do nothing today.',
          subtext:
            'Resting is never wasted time; it refills the cup you poured from all week.',
        },
      },
    ],
    gentle: [
      {
        th: {
          headline:
            'สุขสันต์วันหยุดนะคนเก่ง เติมพลังให้ใจสบายๆ ในจังหวะของตัวเองได้เลย',
          subtext:
            'เลือกแค่กิจกรรมที่ทำให้ใจรู้สึกโล่งและสดชื่นสำหรับสัปดาห์ใหม่ก็พอค่ะ',
        },
        en: {
          headline:
            'Happy weekend! Enjoy an unhurried rhythm and gently recharge today.',
          subtext:
            'Pick only the light routines that leave your space and mind feeling refreshed.',
        },
      },
    ],
    momentum: [
      {
        th: {
          headline:
            'สุขสันต์วันหยุด! พลังสดใสแบบนี้เหมาะเติมความสุขให้ตัวเองมากเลย',
          subtext:
            'ให้รางวัลตัวเองจากสัปดาห์ที่ผ่านมาด้วยกิจกรรมที่รัก แล้วค่อยเตรียมแผนสนุกๆ สำหรับอาทิตย์หน้านะ',
        },
        en: {
          headline:
            'Happy weekend! Enjoy hobbies you love and design a joyful week ahead.',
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

  // Morning with explicitly logged short sleep (< 6h) gets warm sleep-specific compassion
  if (period === 'morning' && typeof sleepHours === 'number' && sleepHours > 0 && sleepHours < 6) {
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

  // Subtle sub-emotion aware empathy (never announces labels or system tags)
  if (subEmotions.length > 0) {
    const joined = subEmotions.join(' ');
    if (/หมดไฟ|ล้าทางใจ|อ่อนแรง|อยากพักเงียบๆ/.test(joined)) {
      return isEn
        ? {
            headline:
              'No need to push through exhaustion — unplug and recharge gently 🕯️',
            subtext:
              'Setting heavy expectations down for a while is the bravest way to care for yourself today.',
          }
        : {
            headline:
              'ใจล้าก็ไม่ต้องฝืนนะ อนุญาตให้ตัวเองพักเงียบๆ แบบไม่ต้องรีบเก่งก็ได้ 🕯️',
            subtext:
              'วางภาระหนักๆ ลงก่อนสักพัก ดื่มน้ำอุ่นๆ แล้วค่อยๆ ชาร์จพลังกลับมาทีละนิด พี่อยู่เป็นเพื่อนตรงนี้นะ',
          };
    }
    if (/กดดัน|กังวล|หวั่นใจ|อึดอัด|สับสนนิดหน่อย/.test(joined)) {
      return isEn
        ? {
            headline:
              'Take a slow exhale — handle just one tiny piece at a time today 🌿',
            subtext:
              'Write down whatever is crowding your mind so it feels lighter and clearer.',
          }
        : {
            headline:
              'ค่อยๆ ผ่อนลมหายใจยาวๆ นะ ไม่ต้องแก้ทุกเรื่องพร้อมกัน ดูแลทีละก้าวพอ 🌿',
            subtext:
              'ถ้าในหัวมีเรื่องตีกันเยอะ ลองระบายออกมาเป็นข้อสั้นๆ ดูนะ ใจจะโล่งขึ้นเยอะเลย',
          };
    }
    if (/โดดเดี่ยว|น้อยใจ|เสียใจ|หม่นหมอง/.test(joined)) {
      return isEn
        ? {
            headline:
              'Sending a warm hug — whatever hurts today, you are not alone 🤍',
            subtext:
              'Be extra gentle with your heart tonight. Even small comforts count.',
          }
        : {
            headline:
              'ขอกอดแน่นๆ ผ่านหน้าจอนะ ไม่ว่าเรื่องอะไร เธอไม่ได้อยู่คนเดียวหรอก 🤍',
            subtext:
              'คืนนี้ใจดีกับตัวเองให้มากๆ นะ พี่สาวกับแก๊งน้องแมวคอยอยู่ข้างๆ เสมอเลย',
          };
    }
    if (/โกรธ|รำคาญ/.test(joined)) {
      return isEn
        ? {
            headline:
              'It is okay to feel frustrated — step back and protect your peace 🍃',
            subtext:
              'Step away from what drained your patience and protect your own peace first.',
          }
        : {
            headline:
              'หงุดหงิดเรื่องไม่น่ารักได้นะ ถอยมาพักหายใจดูแลใจตัวเองก่อนดีกว่า 🍃',
            subtext:
              'ปล่อยเรื่องที่กวนใจไว้ข้างหลัง แล้วกลับมาอยู่กับมุมสงบของตัวเองดีกว่านะ',
          };
    }
    if (/ภูมิใจ|เบิกบาน|ตื่นเต้น|มีพลัง|อบอุ่นใจ/.test(joined)) {
      return isEn
        ? {
            headline:
              'Lovely spark today — savor this warm feeling and celebrate your wins ✨',
            subtext:
              'Jot down a quick line about what made today shine so future-you can smile back at it.',
          }
        : {
            headline:
              'วันนี้ใจฟูสดใสมากเลยนะ เก็บโมเมนต์ดีๆ นี้ไว้แล้วชื่นชมตัวเองเยอะๆ ✨',
            subtext:
              'ลองจดเรื่องเล็กๆ ที่ทำให้ยิ้มได้วันนี้เก็บไว้ในไดอารี่นะ เวลากลับมาอ่านจะได้ใจฟูอีกครั้ง',
          };
    }
    if (/โล่งใจ|ผ่อนคลาย|สันติสุข|ปลอดภัย|พึงพอใจ/.test(joined)) {
      return isEn
        ? {
            headline:
              'Peaceful steadiness looks lovely on you — enjoy today’s calm pace 🍵',
            subtext:
              'A calm, grounded day is a quiet gift worth cherishing.',
          }
        : {
            headline:
              'ความสบายใจของวันนี้ช่างน่ารักจัง ซึมซับจังหวะช้าๆ ที่อบอุ่นนี้ไว้นะ 🍵',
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
              'Today is our gentle Rest Day 🌿 I am taking care of your cats and keeping your daily streak safe — no need to worry about goals, just rest easy.',
            secondary:
              'Take a slow breath, sip warm water, and feel free to check in, jot a light note, or pet your cats whenever you like.',
          }
        : {
            primary:
              'วันนี้เป็นวันพักของเรานะ 🌿 พี่ดูแลน้องแมวและรักษาวันต่อเนื่องให้เรียบร้อยแล้ว ไม่ต้องกังวลเรื่องเป้าหมาย พักให้สบายใจได้เลย',
            secondary:
              'ดื่มน้ำอุ่นๆ หายใจช้าๆ แค่เช็กอินความรู้สึก เขียนโน้ตเบาๆ หรือแวะลูบหัวน้องแมวเล่นก็เก่งมากแล้วค่ะ',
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
