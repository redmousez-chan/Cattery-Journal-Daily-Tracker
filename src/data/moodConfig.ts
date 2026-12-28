import type { AppLanguage } from '../types/journal';

export type MoodScore = 1 | 2 | 3 | 4 | 5;

export interface MoodConfigItem {
  score: MoodScore;
  emoji: string;
  label: string;
  labelTh: string;
  labelEn: string;
  shortTh: string;
  shortEn: string;
  colorHex: string;
  bgTintHex: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
}

/**
 * Single source of truth for all 5 Mood Tracker levels across Cattery Journal.
 * Always ordered consistently: 5 (เบิกบาน) → 4 (สบายใจ) → 3 (เฉยๆ) → 2 (เหนื่อย) → 1 (เครียด).
 * Underlying state / localStorage / Backup JSON continues storing numeric 1–5 for full compatibility.
 */
export const MOOD_LEVELS: readonly MoodConfigItem[] = [
  {
    score: 5,
    emoji: '😄',
    label: 'เบิกบาน',
    labelTh: 'เบิกบาน',
    labelEn: 'Joyful',
    shortTh: 'เบิกบาน',
    shortEn: 'Joyful',
    colorHex: '#2F6B4F',
    bgTintHex: '#2F6B4F20',
    bgClass: 'bg-[#E9F5EE] dark:bg-[#193024]',
    borderClass: 'border-[#2F6B4F] dark:border-[#6CC496]',
    textClass: 'text-[#1F533B] dark:text-[#98DFB9]',
  },
  {
    score: 4,
    emoji: '😊',
    label: 'สบายใจ',
    labelTh: 'สบายใจ',
    labelEn: 'Calm',
    shortTh: 'สบายใจ',
    shortEn: 'Calm',
    colorHex: '#5FA380',
    bgTintHex: '#5FA38020',
    bgClass: 'bg-[#EEF7F2] dark:bg-[#1B3127]',
    borderClass: 'border-[#5FA380] dark:border-[#7CC29E]',
    textClass: 'text-[#2C684B] dark:text-[#A4DEC0]',
  },
  {
    score: 3,
    emoji: '😌',
    label: 'เฉยๆ',
    labelTh: 'เฉยๆ',
    labelEn: 'Okay',
    shortTh: 'เฉยๆ',
    shortEn: 'Okay',
    colorHex: '#DFB44E',
    bgTintHex: '#DFB44E22',
    bgClass: 'bg-[#FDF7E7] dark:bg-[#312915]',
    borderClass: 'border-[#DFB44E] dark:border-[#E5C169]',
    textClass: 'text-[#8C6413] dark:text-[#F4D98E]',
  },
  {
    score: 2,
    emoji: '😔',
    label: 'เหนื่อย',
    labelTh: 'เหนื่อย',
    labelEn: 'Tired',
    shortTh: 'เหนื่อย',
    shortEn: 'Tired',
    colorHex: '#DF8447',
    bgTintHex: '#DF844722',
    bgClass: 'bg-[#FDF1E8] dark:bg-[#332216]',
    borderClass: 'border-[#DF8447] dark:border-[#EA9B66]',
    textClass: 'text-[#9E4E1B] dark:text-[#F6BA90]',
  },
  {
    score: 1,
    emoji: '😣',
    label: 'เครียด',
    labelTh: 'เครียด',
    labelEn: 'Stressed',
    shortTh: 'เครียด',
    shortEn: 'Stressed',
    colorHex: '#C95867',
    bgTintHex: '#C9586722',
    bgClass: 'bg-[#FCECEF] dark:bg-[#341A20]',
    borderClass: 'border-[#C95867] dark:border-[#E07A88]',
    textClass: 'text-[#9A2F3E] dark:text-[#F2A0AB]',
  },
] as const;

export const MOOD_SCORE_ORDER: readonly MoodScore[] = [5, 4, 3, 2, 1] as const;

export const MOOD_CONFIG_MAP: Record<MoodScore, MoodConfigItem> = {
  5: MOOD_LEVELS[0],
  4: MOOD_LEVELS[1],
  3: MOOD_LEVELS[2],
  2: MOOD_LEVELS[3],
  1: MOOD_LEVELS[4],
};

export function getMoodConfig(score: number | null | undefined): MoodConfigItem | null {
  if (score === 1 || score === 2 || score === 3 || score === 4 || score === 5) {
    return MOOD_CONFIG_MAP[score];
  }
  return null;
}

export function getMoodLabel(
  score: number | null | undefined,
  language: AppLanguage = 'th'
): string {
  const item = getMoodConfig(score);
  if (!item) return '-';
  return language === 'en' ? item.labelEn : item.labelTh;
}

export function formatMoodDisplay(
  score: number | null | undefined,
  language: AppLanguage = 'th'
): string {
  const item = getMoodConfig(score);
  if (!item) return '-';
  return `${item.emoji} ${language === 'en' ? item.labelEn : item.labelTh}`;
}
