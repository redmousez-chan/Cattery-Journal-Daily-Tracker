import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Bell,
  BellOff,
  BookOpen,
  Briefcase,
  Check,
  Clock,
  Fish,
  Gift,
  Heart,
  HeartHandshake,
  HelpCircle,
  Leaf,
  Lock,
  Monitor,
  Moon,
  NotebookPen,
  Plus,
  Smartphone,
  Sparkles,
  Sun,
  Target,
  Wallet,
  Watch,
} from 'lucide-react';
import {
  ACCENT_THEMES,
  DIMENSION_MAP,
  SECRET_CAT_MAP,
  formatLocalDateKey,
  getCatCoatMeta,
  pickDiverseCatCoat,
  pickUniqueCatName,
} from '../data/dimensions';
import { getCatSpriteUrl, getSisterAvatarUrl } from '../data/githubAssets';
import {
  checkPhoneNotificationPermission,
  requestPhoneNotificationPermission,
} from '../services/nativeNotifications';
import { getLogicalTodayDate } from '../utils/logicalDate';
import { getRecommendedDimensionsForSupportAreas } from '../utils/onboardingProfile';
import { CatSvg } from './CatSvg';
import type { CloudUserProfile } from '../services/firebaseCloudSync';
import type {
  AccentTheme,
  AppFontSize,
  AppLanguage,
  AppState,
  CatCoat,
  CustomDayStartSettings,
  Goal,
  GoalFrequency,
  LifeDimension,
  OnboardingBedtimeSlot,
  OnboardingGender,
  OnboardingHealthTrackingMode,
  OnboardingLifestyleProfile,
  OnboardingStartPace,
  OnboardingSupportArea,
  PeriodTrackerSettings,
  SecretCatId,
} from '../types/journal';

export type OnboardingStartStage = 'language' | 'font' | 'tour' | 'goal';
export type OnboardingSessionMode = 'first_time' | 'replay';
export type OnboardingPreviewTab = 'dashboard' | 'goals' | 'planner' | 'garden';

const TOTAL_STEPS = 13;
type OnboardingStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

interface PaceGoalSpec {
  titleTh: string;
  titleEn: string;
  actionTh: string;
  actionEn: string;
  frequency: GoalFrequency;
  dailyTarget: number;
  weeklyTarget?: number;
  daysPerWeek?: number;
  unitTh: string;
  unitEn: string;
  miniTh: string;
  miniEn: string;
}

interface StarterGoalPreset {
  id: string;
  dimension: LifeDimension;
  reminderTime: string;
  gentle: PaceGoalSpec;
  steady: PaceGoalSpec;
  isCustom?: boolean;
}

interface ResolvedStarterGoal {
  id: string;
  dimension: LifeDimension;
  reminderTime: string;
  titleTh: string;
  titleEn: string;
  actionTh: string;
  actionEn: string;
  frequency: GoalFrequency;
  dailyTarget: number;
  weeklyTarget?: number;
  daysPerWeek?: number;
  unitTh: string;
  unitEn: string;
  miniTh: string;
  miniEn: string;
  isCustom?: boolean;
}

interface SupportAreaOption {
  id: OnboardingSupportArea;
  labelTh: string;
  labelEn: string;
  descTh: string;
  descEn: string;
  Icon: React.ComponentType<{ className?: string }>;
}

interface StartPaceOption {
  id: OnboardingStartPace;
  labelTh: string;
  labelEn: string;
  subTh: string;
  subEn: string;
  Icon: React.ComponentType<{ className?: string }>;
}

interface DimensionChoice {
  id: LifeDimension;
  labelTh: string;
  labelEn: string;
  shortLabelTh: string;
  shortLabelEn: string;
  descTh: string;
  descEn: string;
  Icon: React.ComponentType<{ className?: string }>;
}

interface UnboxingBoxItem {
  id: string;
  kind: 'goal' | 'crystal';
  goalPreset?: ResolvedStarterGoal;
  goalTitleTh: string;
  goalTitleEn: string;
  targetSummaryTh: string;
  targetSummaryEn: string;
  dimension: LifeDimension;
  coat: CatCoat;
  secretId?: SecretCatId;
  catName: string;
}

const SUPPORT_AREA_OPTIONS: SupportAreaOption[] = [
  {
    id: 'rest_heart',
    labelTh: 'พักใจ / คลายเหนื่อย',
    labelEn: 'Rest & Unwind',
    descTh: 'หายใจช้าๆ ใจดีกับตัวเอง',
    descEn: 'Slow down & breathe easy',
    Icon: Leaf,
  },
  {
    id: 'sleep_health',
    labelTh: 'นอนหลับ / สุขภาพดี',
    labelEn: 'Sleep & Health',
    descTh: 'ดื่มน้ำ ยืดเหยียด นอนอิ่ม',
    descEn: 'Hydrate, stretch & rest',
    Icon: Moon,
  },
  {
    id: 'light_work_money',
    labelTh: 'งาน / การเงินเบาๆ',
    labelEn: 'Work & Money',
    descTh: 'จดรายจ่าย ออม และโฟกัส',
    descEn: 'Track, save & focus softly',
    Icon: Wallet,
  },
  {
    id: 'journal_reflect',
    labelTh: 'จดบันทึก / ทบทวนใจ',
    labelEn: 'Journal & Reflect',
    descTh: 'เก็บความคิดและเรื่องราว',
    descEn: 'Capture thoughts daily',
    Icon: NotebookPen,
  },
];

const START_PACE_OPTIONS: StartPaceOption[] = [
  {
    id: 'gentle',
    labelTh: 'ค่อยเป็นค่อยไป',
    labelEn: 'Gentle Start',
    subTh: 'เบาๆ ไม่กดดัน ค่อยๆ ขยับทีละนิด',
    subEn: 'Easy, pressure-free steps',
    Icon: Leaf,
  },
  {
    id: 'steady',
    labelTh: 'ตั้งเป้าสม่ำเสมอ',
    labelEn: 'Steady Track',
    subTh: 'ตั้งเป้าระยะยาว ติดตามจริงได้ทันที',
    subEn: 'Clear targets ready to track',
    Icon: Target,
  },
];

const DIMENSION_CHOICES: DimensionChoice[] = [
  {
    id: 'mental',
    labelTh: 'พักใจและลดความเครียด',
    labelEn: 'Mind & Calm',
    shortLabelTh: 'พักใจ',
    shortLabelEn: 'Mind & Calm',
    descTh: 'ทำสมาธิ เช็กอารมณ์ ใจดีกับตัวเอง',
    descEn: 'Meditate & check in gently',
    Icon: Leaf,
  },
  {
    id: 'physical',
    labelTh: 'สุขภาพกายและการนอน',
    labelEn: 'Body & Sleep',
    shortLabelTh: 'สุขภาพกายและการนอน',
    shortLabelEn: 'Health & Sleep',
    descTh: 'ดื่มน้ำ ยืดเหยียด พักผ่อนให้พอ',
    descEn: 'Hydrate, stretch & sleep well',
    Icon: Heart,
  },
  {
    id: 'finance',
    labelTh: 'การเงินและออมเงิน',
    labelEn: 'Finance & Saving',
    shortLabelTh: 'การเงินและการออม',
    shortLabelEn: 'Finance & Saving',
    descTh: 'จดรายจ่าย ออมเงินอย่างสบายใจ',
    descEn: 'Track spending & save steadily',
    Icon: Wallet,
  },
  {
    id: 'work',
    labelTh: 'งานและการจัดการ',
    labelEn: 'Work & Focus',
    shortLabelTh: 'งานและการจัดการ',
    shortLabelEn: 'Work & Focus',
    descTh: 'จัดลำดับงาน โฟกัสทีละอย่าง',
    descEn: 'Prioritize one calm step at a time',
    Icon: Briefcase,
  },
  {
    id: 'growth',
    labelTh: 'พัฒนาตัวเอง',
    labelEn: 'Personal Growth',
    shortLabelTh: 'พัฒนาตัวเอง',
    shortLabelEn: 'Personal Growth',
    descTh: 'อ่านหนังสือ จดบันทึกทบทวนใจ',
    descEn: 'Read daily & reflect softly',
    Icon: BookOpen,
  },
  {
    id: 'relationships',
    labelTh: 'ความสัมพันธ์',
    labelEn: 'Relationships',
    shortLabelTh: 'ความสัมพันธ์',
    shortLabelEn: 'Relationships',
    descTh: 'ทักทายคนสำคัญ เติมความอบอุ่น',
    descEn: 'Stay warmly connected',
    Icon: HeartHandshake,
  },
];

const BEDTIME_OPTIONS: Array<{
  id: OnboardingBedtimeSlot;
  titleTh: string;
  titleEn: string;
  subTh: string;
  subEn: string;
  cutoffLabelTh: string;
  cutoffLabelEn: string;
  dayStart: CustomDayStartSettings;
}> = [
  {
    id: 'before_midnight',
    titleTh: 'ก่อนเที่ยงคืน',
    titleEn: 'Before midnight',
    subTh: 'ประมาณ 21:00 – 23:59 น.',
    subEn: 'Around 9:00 – 11:59 PM',
    cutoffLabelTh: 'ตัดวัน 00:00 น.',
    cutoffLabelEn: 'New day at 12:00 AM',
    dayStart: { mode: 'midnight', cutoffHour: 4 },
  },
  {
    id: 'late_00_02',
    titleTh: 'นอนดึกนิดหน่อย',
    titleEn: 'A little late',
    subTh: 'ประมาณ 00:00 – 02:00 น.',
    subEn: 'Around 12:00 – 2:00 AM',
    cutoffLabelTh: 'ตัดวัน 03:00 น.',
    cutoffLabelEn: 'New day at 3:00 AM',
    dayStart: { mode: 'custom_hour', cutoffHour: 3 },
  },
  {
    id: 'late_02_04',
    titleTh: 'นอนดึกมาก',
    titleEn: 'Night owl',
    subTh: 'ประมาณ 02:00 – 04:00 น.',
    subEn: 'Around 2:00 – 4:00 AM',
    cutoffLabelTh: 'ตัดวัน 05:00 น.',
    cutoffLabelEn: 'New day at 5:00 AM',
    dayStart: { mode: 'custom_hour', cutoffHour: 5 },
  },
  {
    id: 'flexible',
    titleTh: 'เวลาไม่แน่นอน',
    titleEn: 'Flexible schedule',
    subTh: 'อยากกดเริ่มวันใหม่เองเมื่อตื่น',
    subEn: 'Start a new day when I wake',
    cutoffLabelTh: 'เริ่มวันใหม่เมื่อตื่น',
    cutoffLabelEn: 'Manual morning start',
    dayStart: { mode: 'manual_morning', cutoffHour: 4 },
  },
];

const STARTER_GOALS_BY_DIMENSION: Record<LifeDimension, StarterGoalPreset[]> = {
  physical: [
    {
      id: 'starter-physical-water',
      dimension: 'physical',
      reminderTime: '10:00',
      gentle: {
        titleTh: 'ดื่มน้ำสะอาด',
        titleEn: 'Drink water',
        actionTh: 'ดื่มน้ำสะอาดให้ครบวันละ 4 แก้ว',
        actionEn: 'Drink 4 glasses of clean water daily',
        frequency: 'daily',
        dailyTarget: 4,
        unitTh: 'แก้ว',
        unitEn: 'glasses',
        miniTh: 'ดื่มน้ำสะอาดสัก 1 แก้ว',
        miniEn: 'Drink 1 glass of water',
      },
      steady: {
        titleTh: 'ดื่มน้ำสะอาด',
        titleEn: 'Drink water',
        actionTh: 'ดื่มน้ำสะอาดให้ครบวันละ 8 แก้ว',
        actionEn: 'Drink 8 glasses of clean water daily',
        frequency: 'daily',
        dailyTarget: 8,
        unitTh: 'แก้ว',
        unitEn: 'glasses',
        miniTh: 'ดื่มน้ำสะอาดอย่างน้อย 2 แก้ว',
        miniEn: 'Drink at least 2 glasses',
      },
    },
    {
      id: 'starter-physical-sleep',
      dimension: 'physical',
      reminderTime: '22:45',
      gentle: {
        titleTh: 'นอนก่อนเที่ยงคืน',
        titleEn: 'Sleep before midnight',
        actionTh: 'วางมือถือและเข้านอนก่อนเที่ยงคืน',
        actionEn: 'Put the phone away and sleep before midnight',
        frequency: 'custom_weekly',
        dailyTarget: 1,
        weeklyTarget: 4,
        daysPerWeek: 4,
        unitTh: 'ครั้ง',
        unitEn: 'nights',
        miniTh: 'วางมือถือให้ห่างตัว 15 นาทีก่อนนอน',
        miniEn: 'Screen-free 15 mins before bed',
      },
      steady: {
        titleTh: 'นอนครบ 7 ชม.',
        titleEn: 'Sleep 7+ hours',
        actionTh: 'จัดเวลาพักผ่อนให้นอนครบ 7 ชั่วโมงขึ้นไป',
        actionEn: 'Get a full 7+ hours of restful sleep',
        frequency: 'custom_weekly',
        dailyTarget: 1,
        weeklyTarget: 5,
        daysPerWeek: 5,
        unitTh: 'ครั้ง',
        unitEn: 'nights',
        miniTh: 'เตรียมตัวเข้านอนให้เร็วขึ้น 20 นาที',
        miniEn: 'Wind down 20 mins earlier',
      },
    },
    {
      id: 'starter-physical-stretch',
      dimension: 'physical',
      reminderTime: '18:30',
      gentle: {
        titleTh: 'ยืดเหยียด 5 นาที',
        titleEn: '5-minute stretch',
        actionTh: 'ยืดไหล่ คอ และหลังเบาๆ 5 นาทีคลายเมื่อย',
        actionEn: 'Stretch shoulders, neck, and back gently for 5 mins',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'หมุนไหล่คลายเมื่อย 1 นาที',
        miniEn: '1-minute shoulder roll',
      },
      steady: {
        titleTh: 'ยืดเหยียด 15 นาที',
        titleEn: '15-minute stretch',
        actionTh: 'ยืดเหยียดร่างกายครบชุด 15 นาทีเพิ่มความยืดหยุ่น',
        actionEn: 'Complete a 15-minute full-body stretch routine',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'ยืดเส้นเบาๆ 5 นาที',
        miniEn: 'Light 5-minute stretch',
      },
    },
  ],
  mental: [
    {
      id: 'starter-mental-meditate',
      dimension: 'mental',
      reminderTime: '14:00',
      gentle: {
        titleTh: 'พักใจ หายใจลึกๆ',
        titleEn: 'Mindful pause',
        actionTh: 'หยุดพัก หายใจลึกๆ และอยู่กับตัวเองอย่างสงบ',
        actionEn: 'Pause, breathe deeply, and calm your mind',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'หายใจออกยาวๆ 3 ครั้ง',
        miniEn: '3 slow calming exhales',
      },
      steady: {
        titleTh: 'ทำสมาธิ/พักใจ 5 นาที',
        titleEn: 'Meditate 5 mins',
        actionTh: 'นั่งสมาธิหรือพักใจอยู่กับลมหายใจ 5 นาที',
        actionEn: 'Spend 5 calm minutes meditating or breathing',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'หายใจเข้า-ออกอย่างมีสติ 1 นาที',
        miniEn: '1 mindful breathing minute',
      },
    },
    {
      id: 'starter-mental-mood',
      dimension: 'mental',
      reminderTime: '21:00',
      gentle: {
        titleTh: 'เช็กอินอารมณ์ก่อนนอน',
        titleEn: 'Evening mood check-in',
        actionTh: 'แวะรับรู้ความรู้สึกของตัวเองก่อนพักผ่อน',
        actionEn: 'Notice how my heart feels tonight',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'เลือกอิโมจิอารมณ์วันนี้ 1 อัน',
        miniEn: 'Tap 1 mood emoji',
      },
      steady: {
        titleTh: 'เช็กอารมณ์และจดสั้นๆ',
        titleEn: 'Mood & brief reflection',
        actionTh: 'เช็กอารมณ์พร้อมจดสั้นๆ ว่าอะไรส่งผลกับใจวันนี้',
        actionEn: 'Log my mood and note what influenced it today',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'เลือกอิโมจิอารมณ์ของวันนี้',
        miniEn: 'Log today’s mood emoji',
      },
    },
    {
      id: 'starter-mental-gratitude',
      dimension: 'mental',
      reminderTime: '21:30',
      gentle: {
        titleTh: 'ขอบคุณตัวเอง 1 เรื่อง',
        titleEn: '1 self-gratitude note',
        actionTh: 'ชื่นชมเรื่องเล็กๆ ที่ตัวเองทำได้ดีวันนี้',
        actionEn: 'Appreciate one small thing I did well today',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'ยิ้มและขอบคุณตัวเองในใจ 1 ครั้ง',
        miniEn: 'One kind thought to myself',
      },
      steady: {
        titleTh: 'เขียน 3 เรื่องดีๆ วันนี้',
        titleEn: '3 good things today',
        actionTh: 'บันทึก 3 เรื่องดีๆ หรือเรื่องที่ภูมิใจในวันนี้',
        actionEn: 'Capture 3 bright moments or wins from today',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'จดเรื่องดีๆ สัก 1 เรื่อง',
        miniEn: 'Jot down 1 good thing',
      },
    },
  ],
  growth: [
    {
      id: 'starter-growth-read',
      dimension: 'growth',
      reminderTime: '20:30',
      gentle: {
        titleTh: 'อ่านหนังสือเพลินๆ',
        titleEn: 'Read a book',
        actionTh: 'หยิบหนังสือที่ชอบมาอ่านเพลินๆ วันละ 5 หน้า',
        actionEn: 'Read 5 pages of a book you enjoy',
        frequency: 'daily',
        dailyTarget: 5,
        unitTh: 'หน้า',
        unitEn: 'pages',
        miniTh: 'อ่านแค่ 1 หน้าก็เก่งแล้ว',
        miniEn: 'Read just 1 page',
      },
      steady: {
        titleTh: 'อ่านหนังสือ',
        titleEn: 'Read a book',
        actionTh: 'อ่านหนังสือสะสมความรู้อย่างต่อเนื่องวันละ 15 หน้า',
        actionEn: 'Read 15 pages steadily each day',
        frequency: 'daily',
        dailyTarget: 15,
        unitTh: 'หน้า',
        unitEn: 'pages',
        miniTh: 'อ่านอย่างน้อย 3 หน้า',
        miniEn: 'Read at least 3 pages',
      },
    },
    {
      id: 'starter-growth-journal',
      dimension: 'growth',
      reminderTime: '21:15',
      gentle: {
        titleTh: 'จดทบทวนวันละ 1 บรรทัด',
        titleEn: '1 daily reflection line',
        actionTh: 'บันทึกความคิดหรือสิ่งที่ได้เรียนรู้วันนี้สั้นๆ',
        actionEn: 'Capture one thought or takeaway from today',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'จดคีย์เวิร์ดสั้นๆ 1 คำ',
        miniEn: 'Write 1 keyword',
      },
      steady: {
        titleTh: 'จดบันทึกทบทวนตัวเอง',
        titleEn: 'Daily self-reflection',
        actionTh: 'ทบทวนสิ่งที่ทำได้ดีและสิ่งที่อยากปรับปรุงวันนี้',
        actionEn: 'Reflect on today’s highlights and tomorrow’s focus',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'จดสรุปสั้นๆ 1 บรรทัด',
        miniEn: 'Write 1 summary line',
      },
    },
    {
      id: 'starter-growth-learn',
      dimension: 'growth',
      reminderTime: '19:00',
      gentle: {
        titleTh: 'เรียนรู้เรื่องใหม่ 10 นาที',
        titleEn: 'Learn something new',
        actionTh: 'ฟังพอดแคสต์หรือฝึกทักษะใหม่เบาๆ 10 นาที',
        actionEn: 'Listen to a lesson or practice a skill for 10 mins',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'จำความรู้ใหม่ 1 ข้อ',
        miniEn: 'Note 1 new takeaway',
      },
      steady: {
        titleTh: 'ฝึกทักษะใหม่ 20 นาที',
        titleEn: 'Practice a skill (20 mins)',
        actionTh: 'ฝึกฝนทักษะหรือเรียนออนไลน์ต่อเนื่อง 20 นาที',
        actionEn: 'Dedicate 20 focused minutes to a core skill',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'ทบทวนบทเรียนสั้นๆ 5 นาที',
        miniEn: 'Quick 5-min review',
      },
    },
  ],
  finance: [
    {
      id: 'starter-finance-expense',
      dimension: 'finance',
      reminderTime: '20:30',
      gentle: {
        titleTh: 'จดรายจ่ายประจำวัน',
        titleEn: 'Log daily expenses',
        actionTh: 'บันทึกรายจ่ายหลักๆ ของวันนี้ให้เห็นภาพชัดเจน',
        actionEn: 'Record today’s main expenses clearly',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'จดรายจ่าย 1 รายการ',
        miniEn: 'Log 1 expense item',
      },
      steady: {
        titleTh: 'จดรายรับ–รายจ่ายครบ',
        titleEn: 'Log income & expenses',
        actionTh: 'บันทึกรายรับ-รายจ่ายครบทุกยอดของวันนี้',
        actionEn: 'Log all income & expenses accurately today',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'จดรายจ่ายหลักๆ ของวันนี้',
        miniEn: 'Log main expenses today',
      },
    },
    {
      id: 'starter-finance-save',
      dimension: 'finance',
      reminderTime: '19:30',
      gentle: {
        titleTh: 'ออมเงินเบาๆ ประจำวัน',
        titleEn: 'Daily savings',
        actionTh: 'หยอดกระปุกหรือโอนเก็บเบาๆ วันละ 20 บาท',
        actionEn: 'Set aside a gentle 20 THB today',
        frequency: 'daily',
        dailyTarget: 20,
        unitTh: 'บาท',
        unitEn: 'THB',
        miniTh: 'ออมเหรียญติดกระเป๋า 5 บาท',
        miniEn: 'Save 5 THB',
      },
      steady: {
        titleTh: 'ออมเงินประจำวัน',
        titleEn: 'Daily savings',
        actionTh: 'แบ่งเงินออมอย่างมีวินัยวันละ 50 บาท',
        actionEn: 'Set aside 50 THB steadily today',
        frequency: 'daily',
        dailyTarget: 50,
        unitTh: 'บาท',
        unitEn: 'THB',
        miniTh: 'ออมอย่างน้อย 10 บาท',
        miniEn: 'Save at least 10 THB',
      },
    },
    {
      id: 'starter-finance-review',
      dimension: 'finance',
      reminderTime: '20:00',
      gentle: {
        titleTh: 'ทบทวนงบสัปดาห์ละครั้ง',
        titleEn: 'Weekly budget check-in',
        actionTh: 'แวะดูภาพรวมรายจ่ายและยอดออมสัปดาห์นี้',
        actionEn: 'Take a calm look at this week’s spending & savings',
        frequency: 'weekly_once',
        dailyTarget: 1,
        weeklyTarget: 1,
        daysPerWeek: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'เปิดดูยอดคงเหลือ 1 นาที',
        miniEn: '1-minute balance check',
      },
      steady: {
        titleTh: 'ทบทวนงบและยอดออม',
        titleEn: 'Budget & savings review',
        actionTh: 'เช็กงบประมาณและวางแผนการใช้เงินสัปดาห์ละ 2 ครั้ง',
        actionEn: 'Review budget & savings twice a week',
        frequency: 'custom_weekly',
        dailyTarget: 1,
        weeklyTarget: 2,
        daysPerWeek: 2,
        unitTh: 'ครั้ง',
        unitEn: 'times',
        miniTh: 'เช็กยอดรายจ่ายหลักของสัปดาห์',
        miniEn: 'Check main weekly totals',
      },
    },
  ],
  work: [
    {
      id: 'starter-work-priority',
      dimension: 'work',
      reminderTime: '09:30',
      gentle: {
        titleTh: 'เลือกงานสำคัญ 1 อย่าง',
        titleEn: 'Pick 1 top priority',
        actionTh: 'เลือกงานสำคัญที่สุด 1 อย่างที่อยากทำวันนี้',
        actionEn: 'Choose the single most important task today',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'จดชื่องานสำคัญ 1 บรรทัด',
        miniEn: 'Write 1 priority line',
      },
      steady: {
        titleTh: 'วางแผนงานสำคัญ 3 อย่าง',
        titleEn: 'Plan top 3 priorities',
        actionTh: 'เรียงลำดับงานสำคัญ 3 อย่างก่อนเริ่มทำงาน',
        actionEn: 'Outline your top 3 priorities before starting',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'เลือกงานสำคัญอันดับ 1 ของวัน',
        miniEn: 'Pick #1 task of the day',
      },
    },
    {
      id: 'starter-work-focus',
      dimension: 'work',
      reminderTime: '10:30',
      gentle: {
        titleTh: 'โฟกัสงาน 15 นาที',
        titleEn: '15-min calm focus',
        actionTh: 'ตั้งใจทำงานตรงหน้าแบบไม่วอกแวก 15 นาที',
        actionEn: 'Spend 15 calm, distraction-free minutes on key work',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'เปิดงานขึ้นมาทำ 3 นาที',
        miniEn: 'Start for 3 minutes',
      },
      steady: {
        titleTh: 'โฟกัสงาน 25 นาที',
        titleEn: '25-min Pomodoro focus',
        actionTh: 'ทำรอบโฟกัสเต็มที่ 25 นาทีโดยไม่สลับหน้าจอ',
        actionEn: 'Complete one focused 25-minute deep work session',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'โฟกัสสั้นๆ 10 นาที',
        miniEn: 'Short 10-min focus',
      },
    },
    {
      id: 'starter-work-tidy',
      dimension: 'work',
      reminderTime: '08:30',
      gentle: {
        titleTh: 'เก็บโต๊ะ / ที่นอนให้โล่ง',
        titleEn: 'Tidy bed or desk',
        actionTh: 'จัดพื้นที่รอบตัวให้โล่งสบายตารับวันใหม่',
        actionEn: 'Tidy your bed or workspace to start fresh',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'เก็บของบนโต๊ะ 2 ชิ้น',
        miniEn: 'Put away 2 items',
      },
      steady: {
        titleTh: 'เคลียร์โต๊ะปิดจบงาน',
        titleEn: 'Daily workspace reset',
        actionTh: 'เคลียร์พื้นที่และสรุปงานค้างก่อนจบวัน',
        actionEn: 'Clear your workspace and wrap up daily tasks',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'เก็บโต๊ะให้เรียบร้อย',
        miniEn: 'Clear workspace',
      },
    },
  ],
  relationships: [
    {
      id: 'starter-rel-message',
      dimension: 'relationships',
      reminderTime: '18:00',
      gentle: {
        titleTh: 'ส่งข้อความทักคนที่รัก',
        titleEn: 'Message a loved one',
        actionTh: 'ส่งข้อความหรือสติกเกอร์น่ารักๆ ทักทายคนสำคัญ',
        actionEn: 'Send a kind text or sticker to someone dear',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'ส่งสติกเกอร์ทักทาย 1 ตัว',
        miniEn: 'Send 1 warm sticker',
      },
      steady: {
        titleTh: 'ถามไถ่คนสำคัญทุกวัน',
        titleEn: 'Check in with someone dear',
        actionTh: 'ทักทายถามไถ่และใส่ใจคนใกล้ตัวทุกวัน',
        actionEn: 'Reach out and check in warmly every day',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'ส่งข้อความสั้นๆ 1 ประโยค',
        miniEn: 'Send 1 short message',
      },
    },
    {
      id: 'starter-rel-chat',
      dimension: 'relationships',
      reminderTime: '19:30',
      gentle: {
        titleTh: 'คุยกับครอบครัวหรือเพื่อน',
        titleEn: 'Chat with family or a friend',
        actionTh: 'แวะคุยถามไถ่สารทุกข์สุกดิบกับคนใกล้ตัว',
        actionEn: 'Catch up warmly with family or a close friend',
        frequency: 'custom_weekly',
        dailyTarget: 1,
        weeklyTarget: 3,
        daysPerWeek: 3,
        unitTh: 'ครั้ง',
        unitEn: 'times',
        miniTh: 'ถามว่า “วันนี้เป็นไงบ้าง” 1 ประโยค',
        miniEn: 'Ask how their day went',
      },
      steady: {
        titleTh: 'ใช้เวลาคุณภาพกับคนรัก',
        titleEn: 'Quality time together',
        actionTh: 'คุยหรือใช้เวลาคุณภาพร่วมกับคนใกล้ตัวสัปดาห์ละ 5 ครั้ง',
        actionEn: 'Share quality conversation 5 times a week',
        frequency: 'custom_weekly',
        dailyTarget: 1,
        weeklyTarget: 5,
        daysPerWeek: 5,
        unitTh: 'ครั้ง',
        unitEn: 'times',
        miniTh: 'โทรหรือส่งข้อความคุยสั้นๆ',
        miniEn: 'Quick call or chat',
      },
    },
    {
      id: 'starter-rel-thanks',
      dimension: 'relationships',
      reminderTime: '17:00',
      gentle: {
        titleTh: 'ขอบคุณคนรอบตัว 1 ครั้ง',
        titleEn: 'Thank someone today',
        actionTh: 'พูดคำขอบคุณด้วยความจริงใจกับใครสักคนวันนี้',
        actionEn: 'Say a sincere thank-you to someone today',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'ส่งยิ้มขอบคุณให้ใครสักคน',
        miniEn: 'Share a grateful smile',
      },
      steady: {
        titleTh: 'ขอบคุณและชื่นชมทุกวัน',
        titleEn: 'Express gratitude daily',
        actionTh: 'กล่าวขอบคุณหรือชมเชยคนรอบตัวอย่างจริงใจทุกวัน',
        actionEn: 'Express genuine appreciation to someone each day',
        frequency: 'daily',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'พูดคำขอบคุณ 1 ครั้ง',
        miniEn: 'Say thank you once',
      },
    },
  ],
};

function resolvePresetForPace(
  preset: StarterGoalPreset,
  pace: OnboardingStartPace
): ResolvedStarterGoal {
  const spec = pace === 'steady' ? preset.steady : preset.gentle;
  return {
    id: preset.id,
    dimension: preset.dimension,
    reminderTime: preset.reminderTime,
    isCustom: preset.isCustom,
    ...spec,
  };
}

function formatStarterGoalTargetLabel(goal: ResolvedStarterGoal, isEn: boolean): string {
  const isWeekly = goal.frequency === 'custom_weekly' || goal.frequency === 'weekly_once';
  if (isWeekly) {
    const count = goal.weeklyTarget ?? goal.daysPerWeek ?? 1;
    return isEn ? `${count} ${goal.unitEn}/wk` : `${count} ${goal.unitTh}/สัปดาห์`;
  }
  return isEn ? `${goal.dailyTarget} ${goal.unitEn}/day` : `${goal.dailyTarget} ${goal.unitTh}/วัน`;
}

function inferBedtimeFromDayStart(dayStart?: CustomDayStartSettings): OnboardingBedtimeSlot {
  if (!dayStart || dayStart.mode === 'midnight') return 'before_midnight';
  if (dayStart.mode === 'manual_morning') return 'flexible';
  if ((dayStart.cutoffHour ?? 4) <= 3) return 'late_00_02';
  return 'late_02_04';
}

const SisterPortrait: React.FC<{
  pose: 'happy' | 'idle' | 'comfort';
  alt: string;
  sizeClass?: string;
}> = ({ pose, alt, sizeClass = 'max-h-24 sm:max-h-28' }) => {
  const localSrc = `/Sister/sister-${pose}.png`;
  const [src, setSrc] = useState(localSrc);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setSrc(`/Sister/sister-${pose}.png`);
    setFailed(false);
  }, [pose]);

  if (failed) {
    return (
      <div className="w-20 h-20 rounded-full bg-[var(--accent-soft)] flex items-center justify-center mx-auto text-[var(--accent)]">
        <Sparkles className="w-8 h-8" />
      </div>
    );
  }

  return (
    <div className="relative mx-auto flex items-center justify-center">
      <div
        aria-hidden="true"
        className="absolute w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[var(--accent-soft)] blur-md opacity-75"
      />
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => {
          const remote = getSisterAvatarUrl({ pose });
          if (src !== remote) {
            setSrc(remote);
          } else {
            setFailed(true);
          }
        }}
        className={`relative z-10 w-auto ${sizeClass} object-contain drop-shadow-sm select-none pointer-events-none`}
      />
    </div>
  );
};

export interface OnboardingStarterGoalItem {
  goal: Omit<Goal, 'id' | 'createdAt' | 'currentProgress'>;
  catName?: string;
}

export interface OnboardingSavePayload {
  goals: OnboardingStarterGoalItem[];
  onboardingProfile: OnboardingLifestyleProfile;
  welcomeFishAmount: number;
  triggerFirstCatReveal: boolean;
  includeCrystalWelcomeCat?: boolean;
}

interface FirstTimeOnboardingModalProps {
  isOpen: boolean;
  language: AppLanguage;
  fontSize?: AppFontSize;
  themeMode?: AppState['theme'];
  accentTheme?: AccentTheme;
  customDayStart?: CustomDayStartSettings;
  periodEnabled?: boolean;
  healthTrackingInitial?: OnboardingHealthTrackingMode;
  notificationsEnabled?: boolean;
  initialStage?: OnboardingStartStage;
  sessionMode?: OnboardingSessionMode;
  hasExistingGoals?: boolean;
  initialUserName?: string;
  initialOnboardingProfile?: OnboardingLifestyleProfile;
  existingCatNames?: string[];
  cloudUser?: CloudUserProfile | null;
  cloudSyncBusy?: boolean;
  isPro?: boolean;
  onSignInCloud?: () => void;
  onSelectLanguage: (lang: AppLanguage) => void;
  onSetTheme?: (theme: AppState['theme']) => void;
  onSetAccentTheme?: (accent: AccentTheme) => void;
  onUpdateUserName?: (name: string) => void;
  onUpdatePeriodSettings?: (patch: Partial<PeriodTrackerSettings>) => void;
  onUpdateCustomDayStart?: (patch: Partial<CustomDayStartSettings>) => void;
  onConfigureHealthTracking?: (mode: OnboardingHealthTrackingMode) => void;
  onSetNotificationsEnabled?: (enabled: boolean) => void;
  onSaveOnboardingProfile?: (profile: OnboardingLifestyleProfile) => void;
  onSelectFontSize?: (size: AppFontSize) => void;
  onConfirmFontSize?: (size: AppFontSize) => void;
  onSaveStarterGoals: (payload: OnboardingSavePayload) => void;
  onPreviewTab?: (tab: OnboardingPreviewTab) => void;
  onFinishAll: (info?: { wasDryRunDemo?: boolean; createdGoalsCount?: number }) => void;
  onSkip?: () => void;
}

export const FirstTimeOnboardingModal: React.FC<FirstTimeOnboardingModalProps> = ({
  isOpen,
  language,
  fontSize = 'normal',
  themeMode = 'system',
  accentTheme = 'forest',
  customDayStart,
  periodEnabled = true,
  healthTrackingInitial = 'manual',
  notificationsEnabled = true,
  sessionMode = 'first_time',
  hasExistingGoals = false,
  initialUserName = '',
  initialOnboardingProfile,
  existingCatNames = [],
  cloudUser = null,
  cloudSyncBusy = false,
  isPro = false,
  onSignInCloud,
  onSelectLanguage,
  onSetTheme,
  onSetAccentTheme,
  onUpdateUserName,
  onUpdatePeriodSettings,
  onUpdateCustomDayStart,
  onConfigureHealthTracking,
  onSetNotificationsEnabled,
  onSaveOnboardingProfile,
  onSelectFontSize,
  onSaveStarterGoals,
  onFinishAll,
}) => {
  const isEn = language === 'en';
  const isDryRunReplay = sessionMode === 'replay' && hasExistingGoals;
  const hasCrystalGift = Boolean(isPro);

  const [step, setStep] = useState<OnboardingStep>(1);
  const [nickname, setNickname] = useState(initialUserName);
  const [gender, setGender] = useState<OnboardingGender>(
    initialOnboardingProfile?.gender || (periodEnabled ? 'female' : 'unspecified')
  );
  const [bedtimeSlot, setBedtimeSlot] = useState<OnboardingBedtimeSlot>(
    initialOnboardingProfile?.bedtimeSlot || inferBedtimeFromDayStart(customDayStart)
  );
  const [healthTrackingMode, setHealthTrackingMode] = useState<OnboardingHealthTrackingMode>(() => {
    const initialMode = initialOnboardingProfile?.healthTrackingMode || healthTrackingInitial;
    if (!isPro && initialMode === 'wearable') return 'manual';
    return initialMode;
  });
  const [showWearableProHint, setShowWearableProHint] = useState(false);
  const [notifStatus, setNotifStatus] = useState<'idle' | 'granted' | 'skipped' | 'denied'>(
    notificationsEnabled ? 'idle' : 'skipped'
  );
  const [notifBusy, setNotifBusy] = useState(false);

  const [supportAreas, setSupportAreas] = useState<OnboardingSupportArea[]>(
    initialOnboardingProfile?.supportAreas?.length
      ? initialOnboardingProfile.supportAreas.slice(0, 2)
      : ['rest_heart']
  );
  const [startPace, setStartPace] = useState<OnboardingStartPace>(
    initialOnboardingProfile?.startPace || 'gentle'
  );
  const [selectedDimensions, setSelectedDimensions] = useState<LifeDimension[]>(() => {
    if (initialOnboardingProfile?.focusDimensions?.length) {
      return initialOnboardingProfile.focusDimensions.slice(0, 2);
    }
    return getRecommendedDimensionsForSupportAreas(
      initialOnboardingProfile?.supportAreas || ['rest_heart']
    ).slice(0, 2);
  });
  const [hasUserEditedDimensions, setHasUserEditedDimensions] = useState(false);

  const [selectedGoalIds, setSelectedGoalIds] = useState<string[]>([
    STARTER_GOALS_BY_DIMENSION.mental[0].id,
  ]);
  const [customGoals, setCustomGoals] = useState<StarterGoalPreset[]>([]);
  const [customGoalInput, setCustomGoalInput] = useState('');
  const [showCustomGoalInput, setShowCustomGoalInput] = useState(false);
  const [goalLimitHint, setGoalLimitHint] = useState(false);

  // Slide 12 sequential unboxing state
  const [unboxingBoxes, setUnboxingBoxes] = useState<UnboxingBoxItem[]>([]);
  const [activeBoxIndex, setActiveBoxIndex] = useState(0);
  const [openedBoxIds, setOpenedBoxIds] = useState<string[]>([]);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const wasOpenRef = useRef(false);
  const hasSubmittedRef = useRef(false);

  // Reset modal cleanly when newly opened
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      hasSubmittedRef.current = false;
      setStep(1);
      setUnboxingBoxes([]);
      setActiveBoxIndex(0);
      setOpenedBoxIds([]);
      setNickname(initialUserName || '');
      setGender(
        initialOnboardingProfile?.gender || (periodEnabled ? 'female' : 'unspecified')
      );
      setBedtimeSlot(
        initialOnboardingProfile?.bedtimeSlot || inferBedtimeFromDayStart(customDayStart)
      );
      const nextHealthMode = initialOnboardingProfile?.healthTrackingMode || healthTrackingInitial;
      setHealthTrackingMode(!isPro && nextHealthMode === 'wearable' ? 'manual' : nextHealthMode);
      setShowWearableProHint(false);
      setNotifStatus('idle');
      setNotifBusy(false);

      const initAreas: OnboardingSupportArea[] = initialOnboardingProfile?.supportAreas?.length
        ? initialOnboardingProfile.supportAreas.slice(0, 2)
        : ['rest_heart'];
      const initPace: OnboardingStartPace = initialOnboardingProfile?.startPace || 'gentle';
      const recommendedDims = getRecommendedDimensionsForSupportAreas(initAreas);
      const initDims: LifeDimension[] = initialOnboardingProfile?.focusDimensions?.length
        ? initialOnboardingProfile.focusDimensions.slice(0, 2)
        : recommendedDims.slice(0, 2);

      setSupportAreas(initAreas);
      setStartPace(initPace);
      setSelectedDimensions(initDims);
      setHasUserEditedDimensions(Boolean(initialOnboardingProfile?.focusDimensions?.length));
      setCustomGoals([]);
      setCustomGoalInput('');
      setShowCustomGoalInput(false);
      setGoalLimitHint(false);

      const firstGoal = STARTER_GOALS_BY_DIMENSION[initDims[0]]?.[0];
      const secondGoal = initDims[1] ? STARTER_GOALS_BY_DIMENSION[initDims[1]]?.[0] : undefined;
      setSelectedGoalIds([firstGoal?.id, secondGoal?.id].filter((id): id is string => Boolean(id)));
    }
    wasOpenRef.current = isOpen;
  }, [
    isOpen,
    initialUserName,
    initialOnboardingProfile,
    periodEnabled,
    customDayStart,
    healthTrackingInitial,
    isPro,
  ]);

  // Sync actual OS/browser notification permission status when arriving on Slide 10
  useEffect(() => {
    if (!isOpen || step !== 10) return;
    let active = true;
    void checkPhoneNotificationPermission().then((perm) => {
      if (!active) return;
      if (perm === 'granted' && notificationsEnabled) {
        setNotifStatus((prev) => (prev === 'skipped' ? prev : 'granted'));
      }
    });
    return () => {
      active = false;
    };
  }, [isOpen, step, notificationsEnabled]);

  // Priority-ordered dimensions based on Slide 8 support areas
  const orderedDimensionIds = useMemo(
    () => getRecommendedDimensionsForSupportAreas(supportAreas),
    [supportAreas]
  );

  const orderedDimensionChoices = useMemo(() => {
    const choiceMap = new Map(DIMENSION_CHOICES.map((d) => [d.id, d]));
    return orderedDimensionIds
      .map((id) => choiceMap.get(id))
      .filter((d): d is DimensionChoice => Boolean(d));
  }, [orderedDimensionIds]);

  const topRecommendedDimensionSet = useMemo(
    () => new Set<LifeDimension>(orderedDimensionIds.slice(0, 2)),
    [orderedDimensionIds]
  );

  const orderedSelectedDimensions = useMemo(() => {
    const dims = selectedDimensions.length > 0 ? selectedDimensions : (['mental'] as LifeDimension[]);
    const rank = new Map<LifeDimension, number>();
    orderedDimensionIds.forEach((d, idx) => rank.set(d, idx));
    return [...dims].sort((a, b) => (rank.get(a) ?? 99) - (rank.get(b) ?? 99));
  }, [selectedDimensions, orderedDimensionIds]);

  // Curated compact goal list for Slide 10 (fits cleanly in 100dvh with no scroll)
  const displayedStarterGoals = useMemo<ResolvedStarterGoal[]>(() => {
    const perDimLimit = orderedSelectedDimensions.length === 1 ? 3 : 2;
    const presetList = orderedSelectedDimensions.flatMap((dim) =>
      (STARTER_GOALS_BY_DIMENSION[dim] || [])
        .slice(0, perDimLimit)
        .map((preset) => resolvePresetForPace(preset, startPace))
    );
    const customResolved = customGoals.map((preset) => resolvePresetForPace(preset, startPace));
    return [...presetList, ...customResolved];
  }, [orderedSelectedDimensions, startPace, customGoals]);

  const allAvailableStarterGoals = useMemo<ResolvedStarterGoal[]>(() => {
    const presetList = orderedSelectedDimensions.flatMap((dim) =>
      (STARTER_GOALS_BY_DIMENSION[dim] || []).map((preset) =>
        resolvePresetForPace(preset, startPace)
      )
    );
    const customResolved = customGoals.map((preset) => resolvePresetForPace(preset, startPace));
    return [...presetList, ...customResolved];
  }, [orderedSelectedDimensions, startPace, customGoals]);

  const selectedGoalObjects = useMemo(() => {
    const map = new Map<string, ResolvedStarterGoal>();
    allAvailableStarterGoals.forEach((g) => map.set(g.id, g));
    return selectedGoalIds
      .map((id) => map.get(id))
      .filter((g): g is ResolvedStarterGoal => Boolean(g));
  }, [allAvailableStarterGoals, selectedGoalIds]);

  const selectedDimensionSummary = useMemo(() => {
    const labels = orderedSelectedDimensions.map((dimId) => {
      const found = DIMENSION_CHOICES.find((d) => d.id === dimId);
      if (!found) return dimId;
      return isEn ? found.shortLabelEn : found.shortLabelTh;
    });
    if (labels.length === 0) {
      return isEn ? 'taking gentle care of yourself' : 'ดูแลตัวเองเบาๆ';
    }
    if (labels.length === 1) return labels[0];
    return isEn ? `${labels[0]} & ${labels[1]}` : `${labels[0]} และ ${labels[1]}`;
  }, [orderedSelectedDimensions, isEn]);

  const buildCurrentProfile = useCallback(
    (dimsOverride?: LifeDimension[]): OnboardingLifestyleProfile => ({
      supportAreas: supportAreas.slice(0, 2),
      startPace,
      focusDimensions: (dimsOverride || selectedDimensions).slice(0, 2),
      gender,
      bedtimeSlot,
      healthTrackingMode,
    }),
    [supportAreas, startPace, selectedDimensions, gender, bedtimeSlot, healthTrackingMode]
  );

  const prepareUnboxingBoxes = useCallback(() => {
    const chosenList: ResolvedStarterGoal[] =
      selectedGoalObjects.length > 0
        ? selectedGoalObjects.slice(0, 3)
        : [
            resolvePresetForPace(
              STARTER_GOALS_BY_DIMENSION[orderedSelectedDimensions[0] || 'mental'][0],
              startPace
            ),
          ];

    const usedCoats: CatCoat[] = [];
    const usedNames: string[] = [...existingCatNames];
    const boxes: UnboxingBoxItem[] = chosenList.map((item, idx) => {
      const assignedCoat = pickDiverseCatCoat(item.dimension, usedCoats);
      usedCoats.push(assignedCoat);
      const assignedName = pickUniqueCatName(usedNames, language);
      usedNames.push(assignedName);
      return {
        id: `box-goal-${idx}-${item.id}`,
        kind: 'goal',
        goalPreset: item,
        goalTitleTh: item.titleTh,
        goalTitleEn: item.titleEn,
        targetSummaryTh: formatStarterGoalTargetLabel(item, false),
        targetSummaryEn: formatStarterGoalTargetLabel(item, true),
        dimension: item.dimension,
        coat: assignedCoat,
        catName: assignedName,
      };
    });

    if (hasCrystalGift) {
      const crystalMeta = SECRET_CAT_MAP.secret_crystal;
      boxes.push({
        id: 'box-crystal-welcome',
        kind: 'crystal',
        goalTitleTh: 'แมวพิเศษต้อนรับสมาชิกใหม่',
        goalTitleEn: 'Special Welcome Companion Cat',
        targetSummaryTh: crystalMeta?.buffShortTh || '+10% แต้มความผูกพันทุกตัว',
        targetSummaryEn: crystalMeta?.buffShortEn || '+10% Cat Bond',
        dimension: crystalMeta?.dimension || 'growth',
        coat: crystalMeta?.baseCoat || 'white_cream',
        secretId: 'secret_crystal',
        catName: isEn
          ? crystalMeta?.nameEn || 'Crystal'
          : crystalMeta?.nameTh || 'น้องคริสตัล',
      });
    }

    setUnboxingBoxes(boxes);
    setActiveBoxIndex(0);
    setOpenedBoxIds([]);

    // Eagerly preload every revealed cat sprite so Slide 12 & summary circles render immediately
    if (typeof window !== 'undefined') {
      boxes.forEach((box) => {
        const happyImg = new Image();
        happyImg.src = getCatSpriteUrl({
          coat: box.coat,
          secretId: box.secretId,
          pose: 'happy',
        });
        const idleImg = new Image();
        idleImg.src = getCatSpriteUrl({
          coat: box.coat,
          secretId: box.secretId,
          pose: 'idle',
        });
      });
    }
  }, [
    selectedGoalObjects,
    orderedSelectedDimensions,
    startPace,
    existingCatNames,
    language,
    hasCrystalGift,
    isEn,
  ]);

  // Auto-prepare unboxing boxes whenever landing on Slide 12 if not prepared yet
  useEffect(() => {
    if (isOpen && step === 12 && unboxingBoxes.length === 0) {
      prepareUnboxingBoxes();
    }
  }, [isOpen, step, unboxingBoxes.length, prepareUnboxingBoxes]);

  const syncSelectedGoalsToDimensions = useCallback(
    (dims: LifeDimension[]) => {
      const perDimLimit = dims.length === 1 ? 3 : 2;
      const allowedIds = new Set<string>([
        ...dims.flatMap((d) =>
          (STARTER_GOALS_BY_DIMENSION[d] || []).slice(0, perDimLimit).map((g) => g.id)
        ),
        ...customGoals.map((g) => g.id),
      ]);
      setSelectedGoalIds((prev) => {
        const kept = prev.filter((id) => allowedIds.has(id));
        if (kept.length > 0) return kept.slice(0, 3);
        const defaults = dims
          .map((d) => STARTER_GOALS_BY_DIMENSION[d]?.[0]?.id)
          .filter((id): id is string => Boolean(id));
        return defaults.slice(0, 2);
      });
    },
    [customGoals]
  );

  const activeBox = unboxingBoxes[activeBoxIndex] || null;
  const isCurrentBoxOpened = activeBox ? openedBoxIds.includes(activeBox.id) : false;
  const allBoxesOpened =
    unboxingBoxes.length > 0 && unboxingBoxes.every((b) => openedBoxIds.includes(b.id));

  const handleOpenCurrentBox = () => {
    if (!activeBox) return;
    setOpenedBoxIds((prev) => (prev.includes(activeBox.id) ? prev : [...prev, activeBox.id]));
  };

  const handleAdvanceNextBox = () => {
    if (activeBoxIndex < unboxingBoxes.length - 1) {
      setActiveBoxIndex((prev) => prev + 1);
    }
  };

  const handleEnterCatHouse = useCallback(() => {
    if (hasSubmittedRef.current) return;
    hasSubmittedRef.current = true;

    const profile = buildCurrentProfile();
    if (onUpdateUserName && nickname.trim() !== (initialUserName || '').trim()) {
      onUpdateUserName(nickname.trim());
    }
    onSaveOnboardingProfile?.(profile);

    if (isDryRunReplay) {
      onFinishAll({ wasDryRunDemo: true, createdGoalsCount: 0 });
      return;
    }

    const today = getLogicalTodayDate();
    const targetDateObj = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 30);
    const targetDateStr = formatLocalDateKey(targetDateObj);

    const goalBoxes = unboxingBoxes.filter(
      (b): b is UnboxingBoxItem & { goalPreset: ResolvedStarterGoal } =>
        b.kind === 'goal' && Boolean(b.goalPreset)
    );

    const starterGoals: OnboardingStarterGoalItem[] =
      goalBoxes.length > 0
        ? goalBoxes.map((box) => {
            const item = box.goalPreset;
            const isWeekly =
              item.frequency === 'custom_weekly' || item.frequency === 'weekly_once';
            const weeklyTarget = isWeekly ? item.weeklyTarget ?? item.daysPerWeek ?? 1 : undefined;
            const totalTarget = isWeekly
              ? Math.max(4, (weeklyTarget || 1) * 4)
              : Math.max(30, item.dailyTarget * 30);
            const actionText = isEn ? item.actionEn : item.actionTh;
            return {
              catName: box.catName,
              goal: {
                title: isEn ? item.titleEn : item.titleTh,
                dimension: item.dimension,
                horizon: 'month',
                actionPlanTitle: actionText,
                actionLabel: actionText,
                dailyTarget: item.dailyTarget,
                ...(isWeekly
                  ? {
                      weeklyTarget,
                      daysPerWeek: item.daysPerWeek ?? weeklyTarget,
                    }
                  : {}),
                totalTarget,
                unit: isEn ? item.unitEn : item.unitTh,
                miniHabitLabel: isEn ? item.miniEn : item.miniTh,
                reminderTime: item.reminderTime,
                targetDate: targetDateStr,
                frequency: item.frequency,
                trackingMode: 'periodic',
                catCoat: box.coat,
                rewardUnitLabel: isEn ? 'fish' : 'ปลา',
              },
            };
          })
        : [];

    onSaveStarterGoals({
      goals: starterGoals,
      onboardingProfile: profile,
      welcomeFishAmount: 10,
      triggerFirstCatReveal: false,
      includeCrystalWelcomeCat: hasCrystalGift,
    });
    onFinishAll({ wasDryRunDemo: false, createdGoalsCount: starterGoals.length });
  }, [
    buildCurrentProfile,
    hasCrystalGift,
    initialUserName,
    isDryRunReplay,
    isEn,
    nickname,
    onFinishAll,
    onSaveOnboardingProfile,
    onSaveStarterGoals,
    onUpdateUserName,
    unboxingBoxes,
  ]);

  const handleNext = useCallback(() => {
    setGoalLimitHint(false);

    if (step === 3) {
      if (onUpdateUserName && nickname.trim() !== (initialUserName || '').trim()) {
        onUpdateUserName(nickname.trim());
      }
    }

    if (step === 8) {
      const nextDims = hasUserEditedDimensions
        ? selectedDimensions
        : getRecommendedDimensionsForSupportAreas(supportAreas).slice(0, 2);
      if (!hasUserEditedDimensions) {
        setSelectedDimensions(nextDims);
      }
      onSaveOnboardingProfile?.(buildCurrentProfile(nextDims));
      setStep(9);
      return;
    }

    if (step === 9) {
      const dims =
        selectedDimensions.length > 0 ? selectedDimensions : (['mental'] as LifeDimension[]);
      syncSelectedGoalsToDimensions(dims);
      onSaveOnboardingProfile?.(buildCurrentProfile(dims));
      setStep(10);
      return;
    }

    if (step === 10) {
      if (selectedGoalObjects.length === 0) return;
      onSaveOnboardingProfile?.(buildCurrentProfile());
      setStep(11);
      return;
    }

    if (step === 11) {
      prepareUnboxingBoxes();
      setStep(12);
      return;
    }

    if (step === 12) {
      if (!isCurrentBoxOpened) {
        handleOpenCurrentBox();
        return;
      }
      if (activeBoxIndex < unboxingBoxes.length - 1) {
        handleAdvanceNextBox();
        return;
      }
      setStep(13);
      return;
    }

    if (step === 13) {
      handleEnterCatHouse();
      return;
    }

    setStep((prev) => (prev < TOTAL_STEPS ? ((prev + 1) as OnboardingStep) : prev));
  }, [
    step,
    nickname,
    initialUserName,
    onUpdateUserName,
    hasUserEditedDimensions,
    selectedDimensions,
    supportAreas,
    onSaveOnboardingProfile,
    buildCurrentProfile,
    syncSelectedGoalsToDimensions,
    selectedGoalObjects.length,
    prepareUnboxingBoxes,
    isCurrentBoxOpened,
    activeBoxIndex,
    unboxingBoxes.length,
    handleEnterCatHouse,
  ]);

  const handleBack = useCallback(() => {
    setGoalLimitHint(false);
    // Lock back navigation once unboxing begins (Slides 12 & 13)
    if (step >= 12) return;
    if (step > 1) {
      setStep((prev) => (prev - 1) as OnboardingStep);
    }
  }, [step]);

  // Keyboard arrow support
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowRight') {
        if (step < 12 || (step === 12 && allBoxesOpened)) {
          handleNext();
        }
      } else if (e.key === 'ArrowLeft') {
        if (step > 1 && step < 12) {
          handleBack();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, step, allBoxesOpened, handleNext, handleBack]);

  if (!isOpen) return null;

  const displayName = nickname.trim();
  const chosenGoalCount = Math.max(1, selectedGoalObjects.length);
  const totalWelcomeBoxes = chosenGoalCount + (hasCrystalGift ? 1 : 0);
  const currentBedtimeMeta =
    BEDTIME_OPTIONS.find((b) => b.id === bedtimeSlot) || BEDTIME_OPTIONS[0];
  const progressPercent = (step / TOTAL_STEPS) * 100;

  const handleSelectGenderChoice = (nextGender: OnboardingGender) => {
    setGender(nextGender);
    onUpdatePeriodSettings?.({ enabled: nextGender === 'female' });
  };

  const handleSelectBedtimeChoice = (slot: OnboardingBedtimeSlot) => {
    setBedtimeSlot(slot);
    const meta = BEDTIME_OPTIONS.find((b) => b.id === slot);
    if (meta) {
      onUpdateCustomDayStart?.(meta.dayStart);
    }
  };

  const handleSelectHealthTrackingChoice = (mode: OnboardingHealthTrackingMode) => {
    if (mode === 'wearable' && !isPro) {
      setShowWearableProHint(true);
      setHealthTrackingMode('manual');
      onConfigureHealthTracking?.('manual');
      return;
    }
    setShowWearableProHint(false);
    setHealthTrackingMode(mode);
    onConfigureHealthTracking?.(mode);
  };

  const handleRequestNotifications = async () => {
    if (notifBusy) return;
    setNotifBusy(true);
    try {
      const perm = await requestPhoneNotificationPermission();
      if (perm === 'granted') {
        setNotifStatus('granted');
        onSetNotificationsEnabled?.(true);
      } else if (perm === 'denied') {
        setNotifStatus('denied');
        onSetNotificationsEnabled?.(false);
      } else if (perm === 'prompt') {
        // User dismissed the system prompt without choosing — allow retrying or skipping
        setNotifStatus('idle');
      } else {
        // Unsupported shell (e.g. embedded preview) — enable gentle in-app reminders
        setNotifStatus('granted');
        onSetNotificationsEnabled?.(true);
      }
    } catch {
      setNotifStatus('idle');
    } finally {
      setNotifBusy(false);
    }
  };

  const handleSkipNotifications = () => {
    setNotifStatus('skipped');
    onSetNotificationsEnabled?.(false);
  };

  const handleToggleSupportArea = (areaId: OnboardingSupportArea) => {
    setSupportAreas((prev) => {
      if (prev.includes(areaId)) {
        if (prev.length === 1) return prev;
        return prev.filter((a) => a !== areaId);
      }
      if (prev.length >= 2) {
        return [prev[1], areaId];
      }
      return [...prev, areaId];
    });
  };

  const handleToggleDimension = (dimId: LifeDimension) => {
    setHasUserEditedDimensions(true);
    setSelectedDimensions((prev) => {
      if (prev.includes(dimId)) {
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== dimId);
      }
      if (prev.length >= 2) {
        return [prev[1], dimId];
      }
      return [...prev, dimId];
    });
  };

  const handleToggleGoal = (goalId: string) => {
    setGoalLimitHint(false);
    setSelectedGoalIds((prev) => {
      if (prev.includes(goalId)) {
        return prev.filter((id) => id !== goalId);
      }
      if (prev.length >= 3) {
        setGoalLimitHint(true);
        return prev;
      }
      return [...prev, goalId];
    });
  };

  const handleAddCustomGoal = () => {
    const trimmed = customGoalInput.trim();
    if (!trimmed) return;
    const primaryDim = orderedSelectedDimensions[0] || 'mental';
    const id = `starter-custom-${Date.now()}`;
    const spec: PaceGoalSpec = {
      titleTh: trimmed,
      titleEn: trimmed,
      actionTh: trimmed,
      actionEn: trimmed,
      frequency: 'daily',
      dailyTarget: 1,
      unitTh: 'ครั้ง',
      unitEn: 'time',
      miniTh: `เริ่มทำ "${trimmed}" สักนิดก็เก่งมากแล้ว`,
      miniEn: `Spend a gentle moment on "${trimmed}"`,
    };
    const customItem: StarterGoalPreset = {
      id,
      dimension: primaryDim,
      reminderTime: '19:00',
      gentle: spec,
      steady: spec,
      isCustom: true,
    };
    setCustomGoals((prev) => [...prev, customItem]);
    setCustomGoalInput('');
    setShowCustomGoalInput(false);
    setGoalLimitHint(false);
    setSelectedGoalIds((prev) => (prev.length >= 3 ? [...prev.slice(1), id] : [...prev, id]));
  };

  // Horizontal swipe gesture handlers (left = next, right = back)
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current) return;
    const touch = e.changedTouches[0];
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.2) return;

    if (dx < 0) {
      // Swipe Left -> Next
      if (step === 10 && selectedGoalObjects.length === 0) return;
      if (step === 12 && !allBoxesOpened) return;
      if (step < TOTAL_STEPS) {
        handleNext();
      }
    } else if (dx > 0) {
      // Swipe Right -> Back (disabled on Slides 12 & 13 so unboxing/goals cannot be revisited)
      if (step > 1 && step < 12) {
        handleBack();
      }
    }
  };

  const primaryCtaLabel = (() => {
    if (step === 11) {
      return isEn ? 'Open Cat Boxes' : 'เปิดกล่องรับน้องแมว';
    }
    if (step === 12) {
      if (!isCurrentBoxOpened) {
        return isEn
          ? `Open Box (${activeBoxIndex + 1}/${unboxingBoxes.length})`
          : `เปิดกล่อง (${activeBoxIndex + 1}/${unboxingBoxes.length})`;
      }
      if (activeBoxIndex < unboxingBoxes.length - 1) {
        return isEn
          ? `Next Box (${activeBoxIndex + 2}/${unboxingBoxes.length})`
          : `กล่องถัดไป (${activeBoxIndex + 2}/${unboxingBoxes.length})`;
      }
      return isEn ? 'Cat Care Guide' : 'ดูวิธีดูแลน้องแมว';
    }
    if (step === 13) {
      return isDryRunReplay
        ? isEn
          ? 'Finish Preview'
          : 'จบการดูตัวอย่าง'
        : isEn
        ? 'Enter Cat House'
        : 'เข้าบ้านแมวกันเลยค่ะ';
    }
    return isEn ? 'Continue' : 'ถัดไป';
  })();

  const isPrimaryDisabled =
    (step === 8 && supportAreas.length === 0) ||
    (step === 9 && selectedDimensions.length === 0) ||
    (step === 10 && selectedGoalObjects.length === 0);

  const firstUnboxedCat = unboxingBoxes[0] || null;

  return (
    <div
      className="fixed inset-0 z-[80] h-[100dvh] w-full overflow-hidden flex flex-col bg-[#FAF8F4] dark:bg-[#111815] text-[#1A2620] dark:text-[#EEF3EF]"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Welcome to Cattery Journal' : 'ยินดีต้อนรับสู่ Cattery Journal'}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="w-full max-w-[480px] mx-auto h-full flex flex-col">
        {/* Ultra-clean Top Bar (Step counter + continuous thin progress bar only) */}
        <header className="shrink-0 pt-safe">
          <div className="flex items-center justify-between px-5 h-10">
            <span className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] tabular-nums whitespace-nowrap shrink-0">
              {step} / {TOTAL_STEPS}
            </span>
          </div>

          {/* Continuous thin progress bar */}
          <div className="h-[3px] w-full bg-black/[0.06] dark:bg-white/[0.08]" aria-hidden="true">
            <div
              className="h-full bg-[var(--accent)] transition-all duration-300 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </header>

        {/* Main No-Scroll Stage (1 slide = 1 calm topic, centered cleanly inside 100dvh) */}
        <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-5 py-3 flex flex-col justify-center">
          {/* ==============================================================
              SLIDE 1: ภาษา & ขนาดตัวอักษร (Language & Font Size)
             ============================================================== */}
          {step === 1 && (
            <div className="space-y-5 animate-fade-in">
              <div className="text-center space-y-2">
                <SisterPortrait
                  pose="happy"
                  alt={isEn ? 'Daily Sister welcoming you' : 'พี่สาวประจำวันทักทาย'}
                  sizeClass="max-h-24 sm:max-h-28"
                />
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-balance leading-snug pt-1">
                  {isEn
                    ? "Hi there! I'm so glad you're here"
                    : 'สวัสดีค่ะ พี่สาวดีใจที่ได้เจอกันนะคะ'}
                </h1>
                <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#A3B1A8] leading-relaxed max-w-[34ch] mx-auto">
                  {isEn
                    ? 'Pick the language and text size that feels gentlest on your eyes.'
                    : 'เลือกภาษาและขนาดตัวอักษรที่อ่านสบายตาที่สุดได้เลยนะคะ'}
                </p>
              </div>

              <div className="space-y-3.5">
                {/* Language */}
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Language' : 'ภาษา'}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(
                      [
                        { id: 'th' as AppLanguage, title: 'ภาษาไทย', sub: 'อบอุ่นเป็นกันเอง' },
                        { id: 'en' as AppLanguage, title: 'English', sub: 'Warm & gentle' },
                      ] as const
                    ).map((opt) => {
                      const active = language === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onSelectLanguage(opt.id)}
                          className={`min-h-[56px] rounded-2xl border px-3.5 py-2.5 text-left transition-all ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-black/10 dark:border-white/12 bg-white dark:bg-[#17211C] hover:border-[var(--accent-border)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold">{opt.title}</span>
                            {active && <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />}
                          </div>
                          <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                            {opt.sub}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Font size */}
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Text size' : 'ขนาดตัวอักษร'}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(
                      [
                        {
                          id: 'normal' as AppFontSize,
                          titleTh: 'ปกติ',
                          titleEn: 'Normal',
                          subTh: 'พอดีสายตา อ่านคล่อง',
                          subEn: 'Balanced & crisp',
                          sampleClass: 'text-sm',
                        },
                        {
                          id: 'large' as AppFontSize,
                          titleTh: 'ใหญ่สบายตา',
                          titleEn: 'Large',
                          subTh: 'ตัวโตขึ้น อ่านง่ายขึ้น',
                          subEn: 'Bigger & easier to read',
                          sampleClass: 'text-base',
                        },
                      ] as const
                    ).map((opt) => {
                      const active =
                        opt.id === 'large'
                          ? fontSize === 'large' ||
                            fontSize === 'xlarge' ||
                            fontSize === 'xxlarge' ||
                            fontSize === 'elderly'
                          : fontSize === 'normal' || fontSize === 'small';
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onSelectFontSize?.(opt.id)}
                          className={`min-h-[56px] rounded-2xl border px-3.5 py-2.5 text-left transition-all ${
                            active
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-black/10 dark:border-white/12 bg-white dark:bg-[#17211C] hover:border-[var(--accent-border)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`${opt.sampleClass} font-bold`}>
                              {isEn ? opt.titleEn : opt.titleTh}
                            </span>
                            {active && <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />}
                          </div>
                          <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                            {isEn ? opt.subEn : opt.subTh}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {!cloudUser && onSignInCloud && !isDryRunReplay && (
                <div className="text-center pt-1">
                  <button
                    type="button"
                    disabled={cloudSyncBusy}
                    onClick={onSignInCloud}
                    className="text-xs font-medium text-[var(--accent)] dark:text-[var(--accent-dark-text)] hover:underline disabled:opacity-50"
                  >
                    {cloudSyncBusy
                      ? isEn
                        ? 'Connecting to Google...'
                        : 'กำลังเชื่อมต่อ Google...'
                      : isEn
                      ? 'Already have a backup? Sign in with Google'
                      : 'เคยมีข้อมูลเดิมอยู่แล้ว? เชื่อมต่อ Google'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ==============================================================
              SLIDE 2: สีธีมคลาสสิก & โหมดแสง (Classic Color & Lighting)
             ============================================================== */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="text-center space-y-1.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-balance">
                  {isEn
                    ? 'Dress your journal in calm colors'
                    : 'แต่งสีสมุดโน้ตในแบบที่สบายใจ'}
                </h1>
                <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#A3B1A8] leading-relaxed">
                  {isEn
                    ? 'Choose lighting and a classic accent shade — editable anytime.'
                    : 'เลือกโหมดแสงและสีธีมคลาสสิกที่ชอบ เปลี่ยนทีหลังได้เสมอเลยนะคะ'}
                </p>
              </div>

              {/* Light / Dark / System Mode */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'Appearance' : 'โหมดแสง'}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'light' as const, labelTh: 'สว่าง', labelEn: 'Light', Icon: Sun },
                      { id: 'dark' as const, labelTh: 'มืด', labelEn: 'Dark', Icon: Moon },
                      { id: 'system' as const, labelTh: 'ตามระบบ', labelEn: 'System', Icon: Monitor },
                    ] as const
                  ).map((mode) => {
                    const active = themeMode === mode.id;
                    const Icon = mode.Icon;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => onSetTheme?.(mode.id)}
                        className={`min-h-[60px] rounded-2xl border px-2 py-2.5 flex flex-col items-center justify-center gap-1.5 transition-all ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)]'
                            : 'border-black/10 dark:border-white/12 bg-white dark:bg-[#17211C] text-[#5E6B63] dark:text-[#A3B1A8]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span className="text-xs font-semibold whitespace-nowrap">
                          {isEn ? mode.labelEn : mode.labelTh}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Classic Accent Palette */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'Classic accent color' : 'สีธีมคลาสสิก'}
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {ACCENT_THEMES.map((themeItem) => {
                    const active = accentTheme === themeItem.id;
                    return (
                      <button
                        key={themeItem.id}
                        type="button"
                        onClick={() => onSetAccentTheme?.(themeItem.id)}
                        className={`min-h-[46px] rounded-2xl border px-3.5 py-2 flex items-center justify-between gap-3 transition-all ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-black/10 dark:border-white/12 bg-white dark:bg-[#17211C] hover:border-black/20 dark:hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-5 h-5 rounded-full shrink-0 border border-black/10 dark:border-white/20"
                            style={{ backgroundColor: themeItem.hex }}
                            aria-hidden="true"
                          />
                          <span className="text-sm font-semibold truncate">
                            {isEn ? themeItem.labelEn : themeItem.labelTh}
                          </span>
                        </div>
                        {active && (
                          <Check className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ==============================================================
              SLIDE 3: ทักทาย & ถามชื่อเล่น (Greeting & Nickname)
             ============================================================== */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="text-center space-y-2.5">
                <SisterPortrait
                  pose="idle"
                  alt={isEn ? 'Daily Sister listening warmly' : 'พี่สาวประจำวันยิ้มรับฟัง'}
                  sizeClass="max-h-28 sm:max-h-36"
                />
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-balance pt-1">
                  {isEn ? 'What should I call you?' : 'ให้พี่สาวเรียกว่าอะไรดีคะ?'}
                </h1>
                <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#A3B1A8] leading-relaxed max-w-[34ch] mx-auto">
                  {isEn
                    ? "Share a cozy nickname if you'd like — or leave it blank for now. Start gently at your own pace."
                    : 'ใส่ชื่อเล่นที่ชอบได้เลย หรือเว้นว่างไว้ก่อนก็ได้นะคะ ค่อยๆ เริ่มในจังหวะที่สบายใจได้เลยค่ะ'}
                </p>
              </div>

              <div className="space-y-2 pt-1">
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleNext();
                    }
                  }}
                  maxLength={24}
                  aria-label={isEn ? 'Your nickname (optional)' : 'ชื่อเล่นของคุณ (ไม่ใส่ก็ได้)'}
                  placeholder={isEn ? 'e.g. Mint, Beam, Alex...' : 'เช่น มิ้นท์, บีม, น้ำ...'}
                  className="w-full min-h-[52px] rounded-2xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 px-4 text-center text-base font-medium placeholder:text-[#9AA59D] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40 focus:border-[var(--accent)]"
                />
                <p className="text-[11px] text-center text-[#78857D] dark:text-[#8E9D94]">
                  {displayName
                    ? isEn
                      ? `Nice to meet you, ${displayName} — I'll cheer for you every day.`
                      : `ยินดีที่ได้รู้จักนะคะ ${displayName} พี่สาวจะคอยส่งกำลังใจให้ทุกวันเลยค่ะ`
                    : isEn
                    ? 'Optional · You can always change this later'
                    : 'ไม่ใส่ก็ได้นะคะ · แก้ไขทีหลังได้เสมอค่ะ'}
                </p>
              </div>
            </div>
          )}

          {/* ==============================================================
              SLIDE 4: ข้อมูลเพศ (เปิด/ปิดฟีเจอร์รอบเดือนอัตโนมัติ)
             ============================================================== */}
          {step === 4 && (
            <div className="space-y-5">
              <div className="text-center space-y-1.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-balance">
                  {isEn ? 'One gentle question for you' : 'ขอรู้จักกันอีกนิดนะคะ'}
                </h1>
                <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#A3B1A8] leading-relaxed max-w-[34ch] mx-auto">
                  {isEn
                    ? 'So I can automatically show or hide the cycle tracker for you — editable anytime in Settings.'
                    : 'เพื่อช่วยเปิดหรือซ่อนฟีเจอร์ติดตามรอบเดือนให้พอดีกับคุณ ปรับเปลี่ยนในตั้งค่าได้ทุกเมื่อเลยค่ะ'}
                </p>
              </div>

              <div className="space-y-2.5">
                {(
                  [
                    {
                      id: 'female' as OnboardingGender,
                      titleTh: 'ผู้หญิง',
                      titleEn: 'Female',
                      subTh: 'เปิดใช้งานฟีเจอร์ติดตามรอบเดือนให้พร้อมใช้',
                      subEn: 'Enable the gentle cycle tracker',
                    },
                    {
                      id: 'male' as OnboardingGender,
                      titleTh: 'ผู้ชาย',
                      titleEn: 'Male',
                      subTh: 'ซ่อนฟีเจอร์ติดตามรอบเดือนให้หน้าจอดูโล่งสบายตา',
                      subEn: 'Hide the cycle tracker for a cleaner view',
                    },
                    {
                      id: 'unspecified' as OnboardingGender,
                      titleTh: 'ไม่ระบุ',
                      titleEn: 'Prefer not to say',
                      subTh: 'ซ่อนฟีเจอร์รอบเดือนไว้ก่อน เปิดใช้ทีหลังได้เสมอ',
                      subEn: 'Keep hidden for now — turn on anytime',
                    },
                  ] as const
                ).map((opt) => {
                  const active = gender === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectGenderChoice(opt.id)}
                      className={`w-full min-h-[64px] rounded-2xl border px-4 py-3 text-left flex items-center justify-between gap-3 transition-all ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-black/10 dark:border-white/12 bg-white dark:bg-[#17211C] hover:border-[var(--accent-border)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold">{isEn ? opt.titleEn : opt.titleTh}</p>
                        <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-snug">
                          {isEn ? opt.subEn : opt.subTh}
                        </p>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                          active
                            ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                            : 'border-black/20 dark:border-white/25'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==============================================================
              SLIDE 5: ปกติเข้านอนกี่โมง? (ตั้งค่า Day Cutoff อัตโนมัติ)
             ============================================================== */}
          {step === 5 && (
            <div className="space-y-5">
              <div className="text-center space-y-1.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-balance">
                  {isEn
                    ? 'When do you usually head to bed?'
                    : 'ปกติเข้านอนประมาณกี่โมงคะ?'}
                </h1>
                <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#A3B1A8] leading-relaxed max-w-[35ch] mx-auto">
                  {isEn
                    ? "I'll tune your new-day cutoff so late-night notes still stay gently on today."
                    : 'พี่สาวจะตั้งเวลาตัดวันใหม่ (Day Cutoff) ให้พอดี คนนอนดึกก็จดต่อได้ไม่ต้องกลัวข้ามวันนะคะ'}
                </p>
              </div>

              <div className="space-y-2">
                {BEDTIME_OPTIONS.map((opt) => {
                  const active = bedtimeSlot === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectBedtimeChoice(opt.id)}
                      className={`w-full min-h-[58px] rounded-2xl border px-4 py-2.5 text-left flex items-center justify-between gap-3 transition-all ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-black/10 dark:border-white/12 bg-white dark:bg-[#17211C] hover:border-[var(--accent-border)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold">
                            {isEn ? opt.titleEn : opt.titleTh}
                          </span>
                          <span className="text-[11px] font-medium text-[var(--accent)] dark:text-[var(--accent-dark-text)]">
                            · {isEn ? opt.cutoffLabelEn : opt.cutoffLabelTh}
                          </span>
                        </div>
                        <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                          {isEn ? opt.subEn : opt.subTh}
                        </p>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                          active
                            ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                            : 'border-black/20 dark:border-white/25'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==============================================================
              SLIDE 6: พี่สาวทำอะไรได้บ้าง (3–4 ฟีเจอร์หลักกระชับๆ)
             ============================================================== */}
          {step === 6 && (
            <div className="space-y-4">
              <div className="text-center space-y-2">
                <SisterPortrait
                  pose="comfort"
                  alt={isEn ? 'Daily Sister here to support you' : 'พี่สาวประจำวันพร้อมอยู่ข้างๆ'}
                  sizeClass="max-h-24 sm:max-h-28"
                />
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-balance">
                  {isEn
                    ? "Whenever you're tired, this is your safe space"
                    : 'เหนื่อยเมื่อไหร่ก็แวะมาพักได้เสมอนะคะ'}
                </h1>
                <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#A3B1A8]">
                  {isEn
                    ? 'Four quiet ways we can care for your days together'
                    : '4 เรื่องเบาๆ ที่พี่สาวจะช่วยดูแลข้างๆ คุณในทุกวันค่ะ'}
                </p>
              </div>

              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08] rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 px-4">
                {(
                  [
                    {
                      Icon: NotebookPen,
                      titleTh: 'จดไดอารี่ & เช็กอารมณ์',
                      titleEn: 'Daily Journal & Mood',
                      subTh: 'เก็บทุกความรู้สึกทั้งวันสดใสและวันที่เหนื่อยล้า',
                      subEn: 'A soft place for bright days and heavy ones alike',
                    },
                    {
                      Icon: Target,
                      titleTh: 'เป้าหมายเล็กๆ + น้องแมวคู่ใจ',
                      titleEn: 'Tiny Goals & Companion Cats',
                      subTh: 'ค่อยๆ ทำทีละก้าว สะสมปลาไว้เลี้ยงน้องแมวในบ้าน',
                      subEn: 'Take gentle steps and earn fish to care for your cats',
                    },
                    {
                      Icon: Wallet,
                      titleTh: 'การเงิน & สุขภาพแบบไม่กดดัน',
                      titleEn: 'Calm Finance & Wellness',
                      subTh: 'จดรายรับ–รายจ่าย และดูภาพรวมการพักผ่อนในที่เดียว',
                      subEn: 'Keep spending and rest balanced in one calm spot',
                    },
                    {
                      Icon: Sparkles,
                      titleTh: 'พี่สาวฮีลใจ & ไพ่ประจำวัน',
                      titleEn: 'Daily Sister & Cozy Tarot',
                      subTh: 'รับคำปลอบใจและกำลังใจอุ่นๆ ทุกเช้าและก่อนนอน',
                      subEn: 'Warm encouragement & gentle tarot guidance every day',
                    },
                  ] as const
                ).map((item) => {
                  const Icon = item.Icon;
                  return (
                    <div key={item.titleEn} className="py-2.5 flex items-start gap-3">
                      <span className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-center shrink-0 mt-0.5">
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold leading-snug">
                          {isEn ? item.titleEn : item.titleTh}
                        </p>
                        <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug mt-0.5">
                          {isEn ? item.subEn : item.subTh}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==============================================================
              SLIDE 7: ปกติติดตามสุขภาพอย่างไร? (Health Tracking Mode)
             ============================================================== */}
          {step === 7 && (
            <div className="space-y-4">
              <div className="text-center space-y-1.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-balance">
                  {isEn
                    ? 'How do you usually track your health?'
                    : 'ปกติติดตามสุขภาพแบบไหนคะ?'}
                </h1>
                <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#A3B1A8] leading-relaxed max-w-[34ch] mx-auto">
                  {isEn
                    ? "Pick whatever feels lightest — I'll tidy up your home screen to match."
                    : 'เลือกวิธีที่สบายใจที่สุดได้เลย พี่สาวจะช่วยจัดหน้าหลักให้สะอาดตาไม่รกนะคะ'}
                </p>
              </div>

              <div className="space-y-2.5">
                {(
                  [
                    {
                      id: 'none' as OnboardingHealthTrackingMode,
                      Icon: Leaf,
                      titleTh: 'ไม่ติดตาม',
                      titleEn: "Don't track right now",
                      subTh: 'ซ่อนการ์ดก้าวเดินและการนอนไว้ให้หน้าหลักโล่งสบายตา',
                      subEn: 'Hide steps & sleep cards for a calmer home screen',
                      proOnly: false,
                    },
                    {
                      id: 'manual' as OnboardingHealthTrackingMode,
                      Icon: Smartphone,
                      titleTh: 'กรอกเองในแอป',
                      titleEn: 'Log manually in-app',
                      subTh: 'แวะจดก้าวเดินหรือชั่วโมงนอนเองง่ายๆ วันที่อยากบันทึก (ใช้ได้ฟรี)',
                      subEn: 'Jot down steps or sleep whenever you feel like it (Free)',
                      proOnly: false,
                    },
                    {
                      id: 'wearable' as OnboardingHealthTrackingMode,
                      Icon: Watch,
                      titleTh: 'ใช้อุปกรณ์เสริม / Health Connect',
                      titleEn: 'Wearable / Health Connect',
                      subTh: 'พร้อมเชื่อมสมาร์ตวอตช์หรือ Health Connect เพื่อดึงข้อมูลอัตโนมัติ',
                      subEn: 'Sync automatically with your watch or Health Connect',
                      proOnly: true,
                    },
                  ] as const
                ).map((opt) => {
                  const active = healthTrackingMode === opt.id;
                  const lockedForFree = opt.proOnly && !isPro;
                  const Icon = opt.Icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectHealthTrackingChoice(opt.id)}
                      className={`w-full min-h-[68px] rounded-2xl border px-4 py-3 text-left flex items-center gap-3 transition-all ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : lockedForFree
                          ? 'border-black/10 dark:border-white/12 bg-white/80 dark:bg-[#17211C]/80 hover:border-[#D99B38]/50'
                          : 'border-black/10 dark:border-white/12 bg-white dark:bg-[#17211C] hover:border-[var(--accent-border)]'
                      }`}
                    >
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          active
                            ? 'bg-[var(--accent)] text-white'
                            : 'bg-black/[0.04] dark:bg-white/[0.07] text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-sm font-bold leading-snug">
                            {isEn ? opt.titleEn : opt.titleTh}
                          </p>
                          {opt.proOnly && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/45 text-[#9A6012] dark:text-[#F0B45A] shrink-0">
                              <Lock className="w-2.5 h-2.5" />
                              <span>PRO</span>
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-snug">
                          {isEn ? opt.subEn : opt.subTh}
                        </p>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                          active
                            ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                            : 'border-black/20 dark:border-white/25'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              {showWearableProHint && !isPro && (
                <div className="rounded-2xl border border-[#D99B38]/40 bg-[#FFF8EB] dark:bg-[#262015] px-3.5 py-2.5 text-xs leading-relaxed text-[#7A4D10] dark:text-[#F2C379]">
                  {isEn
                    ? 'Automatic Wearable / Health Connect sync is a Cattery Pro feature. On the Free plan, we recommend “Log manually in-app” — 100% free anytime!'
                    : 'การซิงก์อัตโนมัติจากอุปกรณ์เสริม / Health Connect เป็นฟีเจอร์สำหรับ Cattery Pro นะคะ สำหรับแพ็กเกจฟรีพี่สาวแนะนำเลือก “กรอกเองในแอป” ใช้งานได้ฟรีครบเลยค่ะ'}
                </div>
              )}
            </div>
          )}

          {/* ==============================================================
              SLIDE 8: อยากให้ดูแลด้านไหน & อยากเริ่มต้นแบบไหน
             ============================================================== */}
          {step === 8 && (
            <div className="space-y-4">
              <div className="text-center space-y-1">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-balance">
                  {isEn
                    ? 'How can I care for you lately?'
                    : 'อยากให้พี่สาวดูแลด้านไหนดีคะ?'}
                </h1>
                <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#A3B1A8]">
                  {isEn
                    ? `Pick 1–2 areas (${supportAreas.length}/2) & your favorite starting pace`
                    : `เลือกได้ 1–2 ด้าน (${supportAreas.length}/2) และจังหวะที่สบายใจได้เลยค่ะ`}
                </p>
              </div>

              {/* Support areas 2x2 */}
              <div className="grid grid-cols-2 gap-2">
                {SUPPORT_AREA_OPTIONS.map((opt) => {
                  const active = supportAreas.includes(opt.id);
                  const Icon = opt.Icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleToggleSupportArea(opt.id)}
                      className={`rounded-2xl border p-3 text-left transition-all flex flex-col gap-1.5 ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-black/10 dark:border-white/12 bg-white dark:bg-[#17211C]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                            active
                              ? 'bg-[var(--accent)] text-white'
                              : 'bg-black/[0.04] dark:bg-white/[0.07] text-[var(--accent)] dark:text-[var(--accent-dark-text)]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        {active && (
                          <Check className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent-dark-text)]" />
                        )}
                      </div>
                      <p className="text-xs sm:text-sm font-bold leading-snug">
                        {isEn ? opt.labelEn : opt.labelTh}
                      </p>
                      <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                        {isEn ? opt.descEn : opt.descTh}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Starting pace */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'Starting pace' : 'อยากเริ่มต้นแบบไหน'}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {START_PACE_OPTIONS.map((opt) => {
                    const active = startPace === opt.id;
                    const Icon = opt.Icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setStartPace(opt.id)}
                        className={`relative rounded-2xl border p-3 text-left transition-all ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'border-black/10 dark:border-white/12 bg-white dark:bg-[#17211C]'
                        }`}
                      >
                        {active && (
                          <Check className="w-3.5 h-3.5 text-[var(--accent)] dark:text-[var(--accent-dark-text)] absolute top-2.5 right-2.5" />
                        )}
                        <div className="flex items-center gap-1.5 pr-4">
                          <Icon className="w-3.5 h-3.5 text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0" />
                          <span className="text-xs font-bold leading-snug">
                            {isEn ? opt.labelEn : opt.labelTh}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-1 leading-snug">
                          {isEn ? opt.subEn : opt.subTh}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ==============================================================
              SLIDE 9: มิติชีวิตที่แนะนำ (สรุปจากคำตอบหน้า 8)
             ============================================================== */}
          {step === 9 && (
            <div className="space-y-4">
              <div className="text-center space-y-1">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-balance">
                  {isEn
                    ? 'Life areas matched for you'
                    : 'มิติชีวิตที่พี่สาวแนะนำให้คุณ'}
                </h1>
                <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#A3B1A8]">
                  {isEn
                    ? `Picked from your answers · Tap to adjust (${selectedDimensions.length}/2)`
                    : `สรุปจากคำตอบเมื่อสักครู่ค่ะ แตะปรับได้ 1–2 มิติ (${selectedDimensions.length}/2)`}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {orderedDimensionChoices.map((dim) => {
                  const active = selectedDimensions.includes(dim.id);
                  const isRecommended = topRecommendedDimensionSet.has(dim.id);
                  const Icon = dim.Icon;
                  const dimMeta = DIMENSION_MAP[dim.id];
                  return (
                    <button
                      key={dim.id}
                      type="button"
                      onClick={() => handleToggleDimension(dim.id)}
                      className={`rounded-2xl border p-3 text-left transition-all flex flex-col gap-1.5 ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-black/10 dark:border-white/12 bg-white dark:bg-[#17211C]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: active
                              ? 'var(--accent)'
                              : `${dimMeta?.accentHex || '#2F6B4F'}18`,
                            color: active ? '#FFFFFF' : dimMeta?.accentHex || '#2F6B4F',
                          }}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="text-[10px] font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)]">
                          {isRecommended ? (isEn ? 'Suggested' : 'แนะนำ') : ''}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm font-bold leading-snug">
                        {isEn ? dim.shortLabelEn : dim.shortLabelTh}
                      </p>
                      <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                        {isEn ? dim.descEn : dim.descTh}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==============================================================
              SLIDE 10: เลือกเป้าหมาย & แนะนำเปิด Notification
             ============================================================== */}
          {step === 10 && (
            <div className="space-y-3.5">
              <div className="text-center space-y-1">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-balance">
                  {isEn ? 'Pick 1–3 gentle starter goals' : 'เลือกเป้าหมายเริ่มต้น 1–3 ข้อนะคะ'}
                </h1>
                <p className="text-xs text-[#5E6B63] dark:text-[#A3B1A8]">
                  {isEn
                    ? `${selectedGoalObjects.length}/3 chosen · 1 goal welcomes 1 companion cat`
                    : `เลือกแล้ว ${selectedGoalObjects.length}/3 ข้อ · 1 เป้าหมาย = น้องแมวคู่ใจ 1 ตัว`}
                </p>
              </div>

              {goalLimitHint && (
                <p className="text-[11px] text-center font-medium text-[#8A5A2B] dark:text-[#EBB986]">
                  {isEn
                    ? 'Start with up to 3 gentle goals first — tap a selected one to swap.'
                    : 'เริ่มสบายๆ สูงสุด 3 ข้อก่อนนะคะ แตะข้อที่เลือกไว้เพื่อสลับได้เลยค่ะ'}
                </p>
              )}

              {/* Compact Starter Goal Choices */}
              <div className="space-y-2">
                {displayedStarterGoals.map((goal) => {
                  const isSelected = selectedGoalIds.includes(goal.id);
                  return (
                    <button
                      key={goal.id}
                      type="button"
                      onClick={() => handleToggleGoal(goal.id)}
                      className={`w-full min-h-[50px] rounded-2xl border px-3.5 py-2 text-left flex items-center justify-between gap-3 transition-all ${
                        isSelected
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-black/10 dark:border-white/12 bg-white dark:bg-[#17211C]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold leading-snug truncate">
                          {isEn ? goal.titleEn : goal.titleTh}
                        </p>
                        <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                          {formatStarterGoalTargetLabel(goal, isEn)}
                        </p>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-[var(--accent)] text-white'
                            : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                      >
                        {isSelected ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                  );
                })}

                {/* Compact toggle for adding custom goal */}
                {!showCustomGoalInput ? (
                  <button
                    type="button"
                    onClick={() => setShowCustomGoalInput(true)}
                    className="w-full py-1.5 text-xs font-medium text-[var(--accent)] dark:text-[var(--accent-dark-text)] inline-flex items-center justify-center gap-1 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Add your own goal' : 'พิมพ์เป้าหมายเพิ่มเอง'}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={customGoalInput}
                      onChange={(e) => setCustomGoalInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomGoal();
                        }
                      }}
                      maxLength={40}
                      placeholder={isEn ? 'Type a gentle goal...' : 'พิมพ์เป้าหมายสั้นๆ...'}
                      className="flex-1 min-w-0 min-h-[40px] rounded-xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 px-3 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomGoal}
                      disabled={!customGoalInput.trim()}
                      className="min-h-[40px] px-3 rounded-xl bg-[var(--accent)] text-white text-xs font-bold disabled:opacity-40 whitespace-nowrap"
                    >
                      {isEn ? 'Add' : 'เพิ่ม'}
                    </button>
                  </div>
                )}
              </div>

              {/* Gentle Notification Opt-in Row */}
              <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 px-3.5 py-2.5 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-center shrink-0">
                    {notifStatus === 'skipped' || notifStatus === 'denied' ? (
                      <BellOff className="w-4 h-4" />
                    ) : (
                      <Bell className="w-4 h-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold leading-snug">
                      {isEn ? 'Gentle daily reminders' : 'ให้พี่สาวสะกิดเตือนเบาๆ ไหมคะ?'}
                    </p>
                    <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                      {notifStatus === 'granted'
                        ? isEn
                          ? 'Reminders enabled'
                          : 'เปิดแจ้งเตือนเรียบร้อยแล้วค่ะ'
                        : notifStatus === 'denied'
                        ? isEn
                          ? 'Permission blocked · Enable anytime in device Settings'
                          : 'ระบบปิดสิทธิ์แจ้งเตือนไว้อยู่ค่ะ เปิดเพิ่มในตั้งค่าเครื่องได้เสมอนะคะ'
                        : notifStatus === 'skipped'
                        ? isEn
                          ? 'Skipped · Turn on anytime'
                          : 'ข้ามไว้ก่อน เปิดทีหลังได้เสมอนะคะ'
                        : isEn
                        ? 'Soft nudges, never pushy'
                        : 'เตือนน่ารักๆ ไม่เร่งรีบ ข้ามได้นะคะ'}
                    </p>
                  </div>
                </div>

                {notifStatus === 'granted' ? (
                  <span className="text-xs font-bold text-[var(--accent)] dark:text-[var(--accent-dark-text)] whitespace-nowrap shrink-0">
                    {isEn ? 'Enabled ✓' : 'เปิดแจ้งเตือนแล้ว ✓'}
                  </span>
                ) : (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={notifBusy}
                      onClick={handleRequestNotifications}
                      className="min-h-[34px] px-2.5 rounded-xl bg-[var(--accent)] text-white text-xs font-bold whitespace-nowrap disabled:opacity-50"
                    >
                      {isEn ? 'Allow' : 'เปิดแจ้งเตือน'}
                    </button>
                    {notifStatus !== 'skipped' && (
                      <button
                        type="button"
                        onClick={handleSkipNotifications}
                        className="min-h-[34px] px-2 text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white whitespace-nowrap"
                      >
                        {isEn ? 'Skip' : 'ข้าม'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==============================================================
              SLIDE 11: สรุปบ้านของคุณ (Warm Home Summary)
             ============================================================== */}
          {step === 11 && (
            <div className="space-y-4">
              <div className="text-center space-y-2">
                <SisterPortrait
                  pose="happy"
                  alt={isEn ? 'Daily Sister celebrating with you' : 'พี่สาวประจำวันดีใจกับคุณ'}
                  sizeClass="max-h-24 sm:max-h-28"
                />
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-balance">
                  {displayName
                    ? isEn
                      ? `Your cozy home is ready, ${displayName}`
                      : `บ้านของคุณพร้อมแล้วนะคะ ${displayName}`
                    : isEn
                    ? 'Your cozy sanctuary is ready'
                    : 'บ้านแมวพร้อมต้อนรับแล้วนะคะ'}
                </h1>
                <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#A3B1A8] leading-relaxed max-w-[36ch] mx-auto">
                  {startPace === 'steady'
                    ? isEn
                      ? `We'll grow steadily in ${selectedDimensionSummary} together — one clear step at a time.`
                      : `เรามาค่อยๆ เดินอย่างสม่ำเสมอในด้าน${selectedDimensionSummary} ไปด้วยกันนะคะ พี่สาวอยู่ข้างๆ เสมอค่ะ`
                    : isEn
                    ? `We'll start softly with ${selectedDimensionSummary} — zero rushing, always at your own pace.`
                    : `เริ่มแบบสบายๆ ในด้าน${selectedDimensionSummary} ค่อยๆ ไปในจังหวะที่สบายใจได้เลยนะคะ`}
                </p>
              </div>

              {/* Clean minimalist summary card */}
              <div className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 divide-y divide-black/[0.06] dark:divide-white/[0.08] px-4">
                <div className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'New day cutoff' : 'เวลาตัดวันใหม่'}</span>
                  </span>
                  <span className="font-semibold">
                    {isEn ? currentBedtimeMeta.cutoffLabelEn : currentBedtimeMeta.cutoffLabelTh}
                  </span>
                </div>

                <div className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Health tracking' : 'การติดตามสุขภาพ'}</span>
                  </span>
                  <span className="font-semibold inline-flex items-center gap-1.5">
                    {healthTrackingMode === 'none' ? (
                      isEn ? (
                        'Hidden'
                      ) : (
                        'ซ่อนไว้ให้โล่งๆ'
                      )
                    ) : healthTrackingMode === 'wearable' ? (
                      <>
                        <span>
                          {isEn ? 'Wearable / Health Connect' : 'อุปกรณ์เสริม / Health Connect'}
                        </span>
                        <span className="inline-flex items-center text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/45 text-[#9A6012] dark:text-[#F0B45A] shrink-0">
                          PRO
                        </span>
                      </>
                    ) : isEn ? (
                      'Manual in-app'
                    ) : (
                      'กรอกเองในแอป'
                    )}
                  </span>
                </div>

                <div className="py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn
                        ? `Starter goals (${selectedGoalObjects.length})`
                        : `เป้าหมายเริ่มต้น (${selectedGoalObjects.length} ข้อ)`}
                    </span>
                    <span className="font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)]">
                      {isEn
                        ? `${totalWelcomeBoxes} cat ${totalWelcomeBoxes === 1 ? 'box' : 'boxes'} + 10 fish`
                        : `รับแมว ${totalWelcomeBoxes} กล่อง + ปลา 10 ตัว`}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {selectedGoalObjects.map((g) => (
                      <div
                        key={g.id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-medium truncate">
                          {isEn ? g.titleEn : g.titleTh}
                        </span>
                        <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] shrink-0">
                          {formatStarterGoalTargetLabel(g, isEn)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {isDryRunReplay && (
                <p className="text-[11px] text-center text-[#78857D] dark:text-[#8E9D94]">
                  {isEn
                    ? 'Preview mode — no duplicate goals or cats will be created.'
                    : 'โหมดดูตัวอย่าง — จะไม่สร้างเป้าหมายหรือน้องแมวซ้ำในบัญชีจริงนะคะ'}
                </p>
              )}
            </div>
          )}

          {/* ==============================================================
              SLIDE 12: รับน้องแมว (เปิดกล่องตามจำนวนที่ได้)
             ============================================================== */}
          {step === 12 && activeBox && (
            <div className="space-y-4">
              {/* Quiet box counter & dots */}
              <div className="text-center space-y-1.5">
                <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
                  {unboxingBoxes.map((b, idx) => {
                    const done = openedBoxIds.includes(b.id);
                    const current = idx === activeBoxIndex;
                    return (
                      <span
                        key={b.id}
                        className={`h-1.5 rounded-full transition-all ${
                          current
                            ? 'w-5 bg-[var(--accent)]'
                            : done
                            ? 'w-2 bg-[var(--accent)]/60'
                            : 'w-2 bg-black/15 dark:bg-white/20'
                        }`}
                      />
                    );
                  })}
                </div>
                <p className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] tabular-nums">
                  {isEn
                    ? `Box ${activeBoxIndex + 1} of ${unboxingBoxes.length}`
                    : `กล่องที่ ${activeBoxIndex + 1} จาก ${unboxingBoxes.length}`}
                </p>
                <h1 className="text-lg sm:text-xl font-bold tracking-tight text-balance">
                  {!isCurrentBoxOpened
                    ? isEn
                      ? 'A little friend is waiting inside!'
                      : 'มีน้องแมวแอบรออยู่ข้างในนะคะ'
                    : isEn
                    ? `Welcome home, ${activeBox.catName}!`
                    : `ยินดีต้อนรับ “${activeBox.catName}” เข้าบ้านนะคะ!`}
                </h1>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  {activeBox.kind === 'crystal'
                    ? isEn
                      ? 'Special Welcome Companion'
                      : 'แมวพิเศษต้อนรับสมาชิกใหม่'
                    : isEn
                    ? `${activeBox.goalTitleEn} · ${activeBox.targetSummaryEn}`
                    : `${activeBox.goalTitleTh} · ${activeBox.targetSummaryTh}`}
                </p>
              </div>

              {/* Clean interactive unboxing stage */}
              <div className="relative rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 min-h-[196px] flex flex-col items-center justify-center p-5 overflow-hidden">
                {!isCurrentBoxOpened ? (
                  <button
                    type="button"
                    onClick={handleOpenCurrentBox}
                    className="flex flex-col items-center justify-center gap-2.5 focus:outline-none cursor-pointer"
                    aria-label={isEn ? 'Tap box to open' : 'แตะที่กล่องเพื่อเปิด'}
                  >
                    <div className="mystery-box-wiggle">
                      <svg
                        width="110"
                        height="102"
                        viewBox="0 0 124 118"
                        fill="none"
                        aria-hidden="true"
                      >
                        <ellipse cx="62" cy="108" rx="40" ry="7" fill="rgba(26,38,32,0.14)" />
                        <rect
                          x="22"
                          y="48"
                          width="80"
                          height="56"
                          rx="12"
                          fill={activeBox.kind === 'crystal' ? '#8AC8E6' : '#D9A86C'}
                          stroke={activeBox.kind === 'crystal' ? '#367594' : '#8E5F2D'}
                          strokeWidth="2.5"
                        />
                        <rect
                          x="54"
                          y="48"
                          width="16"
                          height="56"
                          fill={activeBox.kind === 'crystal' ? '#367594' : '#2F6B4F'}
                        />
                        <rect
                          x="16"
                          y="32"
                          width="92"
                          height="22"
                          rx="8"
                          fill={activeBox.kind === 'crystal' ? '#A8DCF4' : '#E5B981'}
                          stroke={activeBox.kind === 'crystal' ? '#367594' : '#8E5F2D'}
                          strokeWidth="2.5"
                        />
                        <rect
                          x="54"
                          y="32"
                          width="16"
                          height="22"
                          fill={activeBox.kind === 'crystal' ? '#498DAD' : '#3B8260'}
                        />
                        <path
                          d="M62 32 C50 18, 34 22, 42 32 Z"
                          fill={activeBox.kind === 'crystal' ? '#367594' : '#2F6B4F'}
                          stroke="#1F4D37"
                          strokeWidth="2"
                        />
                        <path
                          d="M62 32 C74 18, 90 22, 82 32 Z"
                          fill={activeBox.kind === 'crystal' ? '#367594' : '#2F6B4F'}
                          stroke="#1F4D37"
                          strokeWidth="2"
                        />
                        <circle
                          cx="62"
                          cy="31"
                          r="5"
                          fill="#F2C14E"
                          stroke="#8E5F2D"
                          strokeWidth="1.8"
                        />
                        <circle
                          cx="62"
                          cy="76"
                          r="16"
                          fill="#25302B"
                          stroke="#F6E6B4"
                          strokeWidth="2.2"
                        />
                        <text
                          x="62"
                          y="83"
                          textAnchor="middle"
                          fontSize="20"
                          fontWeight="800"
                          fill="#F6E6B4"
                        >
                          {activeBox.kind === 'crystal' ? '✨' : '?'}
                        </text>
                      </svg>
                    </div>
                    <span className="text-xs font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)]">
                      {isEn ? 'Tap the box to open!' : 'แตะที่กล่องเพื่อเปิดได้เลยค่ะ'}
                    </span>
                  </button>
                ) : (
                  <div
                    key={activeBox.id}
                    className="flex flex-col items-center text-center gap-2 cat-reveal-pop"
                  >
                    <div className="relative flex items-center justify-center">
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute w-28 h-28 rounded-full border-2 border-amber-400/60 reveal-ring-pulse"
                      />
                      <CatSvg
                        key={`${activeBox.id}-${activeBox.coat}-${activeBox.secretId || ''}`}
                        coat={activeBox.coat}
                        secretId={activeBox.secretId}
                        stage={1}
                        progressPercent={0}
                        animState="happy"
                        variantSeed={activeBox.id}
                        size={116}
                      />
                    </div>
                    {(() => {
                      const coatMeta = getCatCoatMeta(activeBox.coat);
                      const secretMeta = activeBox.secretId
                        ? SECRET_CAT_MAP[activeBox.secretId]
                        : undefined;
                      return (
                        <div className="space-y-0.5 max-w-[30ch]">
                          <p className="text-xs font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)]">
                            {secretMeta
                              ? isEn
                                ? secretMeta.breedEn
                                : secretMeta.breedTh
                              : isEn
                              ? coatMeta.breedEn
                              : coatMeta.breedTh}
                          </p>
                          <p className="text-xs text-[#5E6B63] dark:text-[#A3B1A8] leading-relaxed">
                            {secretMeta
                              ? isEn
                                ? secretMeta.buffEn
                                : secretMeta.buffTh
                              : isEn
                              ? coatMeta.taglineEn
                              : coatMeta.taglineTh}
                          </p>
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* Compact roster strip once all boxes are opened */}
              {allBoxesOpened && (
                <div className="flex items-center justify-between gap-2 rounded-2xl bg-[var(--accent-soft)] px-3.5 py-2.5 cat-reveal-pop">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex -space-x-2 shrink-0">
                      {unboxingBoxes.map((b) => (
                        <div
                          key={b.id}
                          className="w-8 h-8 rounded-full bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 flex items-center justify-center overflow-hidden"
                        >
                          <CatSvg
                            coat={b.coat}
                            secretId={b.secretId}
                            stage={1}
                            animState="happy"
                            variantSeed={b.id}
                            size={28}
                          />
                        </div>
                      ))}
                    </div>
                    <span className="text-xs font-bold whitespace-nowrap">
                      {isEn
                        ? `All ${unboxingBoxes.length} cats ready!`
                        : `ครบทั้ง ${unboxingBoxes.length} ตัวแล้ว!`}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-[var(--accent)] dark:text-[var(--accent-dark-text)] whitespace-nowrap shrink-0">
                    +10 {isEn ? 'fish 🐟' : 'ปลา 🐟'}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* ==============================================================
              SLIDE 13: วิธีดูแลแมวเบื้องต้น & คู่มือการใช้งาน
             ============================================================== */}
          {step === 13 && (
            <div className="space-y-4">
              <div className="text-center space-y-2">
                <div className="flex items-center justify-center">
                  {firstUnboxedCat ? (
                    <div className="relative flex items-center justify-center">
                      <div
                        aria-hidden="true"
                        className="absolute w-24 h-24 rounded-full bg-[var(--accent-soft)] blur-md opacity-75"
                      />
                      <div className="relative z-10">
                        <CatSvg
                          key={firstUnboxedCat.id}
                          coat={firstUnboxedCat.coat}
                          secretId={firstUnboxedCat.secretId}
                          stage={1}
                          animState="happy"
                          variantSeed={firstUnboxedCat.id}
                          size={96}
                        />
                      </div>
                    </div>
                  ) : (
                    <SisterPortrait
                      pose="happy"
                      alt={isEn ? 'Daily Sister & Cat House guide' : 'วิธีดูแลน้องแมว'}
                      sizeClass="max-h-24 sm:max-h-28"
                    />
                  )}
                </div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-balance">
                  {isEn ? 'How to care for your cats' : 'วิธีดูแลน้องแมว & คู่มือสั้นๆ'}
                </h1>
                <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#A3B1A8] max-w-[34ch] mx-auto">
                  {isEn
                    ? 'Take one gentle step a day — your cats and I are always waiting here.'
                    : 'ค่อยๆ ทำวันละนิดนะคะ น้องแมวกับพี่สาวรอต้อนรับอยู่ในบ้านเสมอค่ะ'}
                </p>
              </div>

              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08] rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 px-4">
                <div className="py-3 flex items-start gap-3">
                  <span className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-center shrink-0 mt-0.5">
                    <Fish className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold leading-snug">
                      {isEn ? 'Check goals to earn fish' : 'เช็กเป้าหมายเพื่อรับปลา'}
                    </p>
                    <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-snug">
                      {isEn
                        ? 'Every tiny step rewards fish to feed your cats and decorate their cozy rooms.'
                        : 'ทำเป้าหมายวันละนิดเพื่อรับปลาไว้ป้อนน้องแมวและแต่งห้องให้น่ารักค่ะ'}
                    </p>
                  </div>
                </div>

                <div className="py-3 flex items-start gap-3">
                  <span className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-center shrink-0 mt-0.5">
                    <Heart className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold leading-snug">
                      {isEn ? 'Pet & feed in your Cat House' : 'แวะมาลูบหัว & ป้อนอาหารได้ทุกวัน'}
                    </p>
                    <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-snug">
                      {isEn
                        ? 'Drop by your Cat House to pet, feed, and watch your cats nap happily.'
                        : 'แตะลูบหัวและป้อนปลาให้น้องแมวในหน้าบ้านแมวเพื่อเพิ่มความผูกพันนะคะ'}
                    </p>
                  </div>
                </div>

                <div className="py-3 flex items-start gap-3">
                  <span className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] flex items-center justify-center shrink-0 mt-0.5">
                    <HelpCircle className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold leading-snug">
                      {isEn ? 'Built-in guide whenever you need' : 'คู่มือการใช้งานดูได้ทุกเมื่อ'}
                    </p>
                    <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-snug">
                      {isEn
                        ? 'Each page shows a quick tip the first time (which you can turn off), and you can revisit anytime in More → App Guide.'
                        : 'แต่ละหน้าจะมีคำแนะนำตอนเปิดครั้งแรก (ปิดไม่ให้แสดงอีกได้) และย้อนดูใหม่ได้เสมอที่ เพิ่มเติม → แนะนำการใช้งานค่ะ'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Clean Thumb-Zone Bottom Navigation Bar */}
        <footer className="shrink-0 px-5 pt-2 pb-4 pb-safe space-y-2">
          <div className="flex items-center gap-2.5">
            {step > 1 && step < 12 && (
              <button
                type="button"
                onClick={handleBack}
                aria-label={isEn ? 'Back' : 'ย้อนกลับ'}
                className="min-h-[48px] min-w-[48px] px-3.5 rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#17211C] text-[#1A2620] dark:text-[#EEF3EF] hover:bg-black/[0.03] dark:hover:bg-white/[0.06] inline-flex items-center justify-center gap-1.5 text-sm font-semibold transition-colors shrink-0 whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">{isEn ? 'Back' : 'ย้อนกลับ'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleNext}
              disabled={isPrimaryDisabled}
              className="w-full flex-1 min-w-0 min-h-[48px] rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-45 text-white px-5 text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all whitespace-nowrap"
            >
              {step === 11 || (step === 12 && !isCurrentBoxOpened) ? (
                <Gift className="w-4 h-4 shrink-0" />
              ) : step === 13 ? (
                <Sparkles className="w-4 h-4 shrink-0" />
              ) : null}
              <span>{primaryCtaLabel}</span>
              {!(step === 12 && !isCurrentBoxOpened) && (
                <ArrowRight className="w-4 h-4 shrink-0" />
              )}
            </button>
          </div>

          {step === 1 && (
            <p className="text-[11px] text-center text-[#78857D] dark:text-[#8E9D94]">
              {isEn ? 'Swipe left or right anytime' : 'ปัดซ้าย–ขวาเพื่อเปลี่ยนหน้าได้เลยนะคะ'}
            </p>
          )}
        </footer>
      </div>
    </div>
  );
};
