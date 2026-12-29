import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Check,
  Gift,
  Heart,
  HeartHandshake,
  Leaf,
  Moon,
  NotebookPen,
  Plus,
  Sparkles,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import {
  DIMENSION_MAP,
  SECRET_CAT_MAP,
  formatLocalDateKey,
  getCatCoatMeta,
  pickDiverseCatCoat,
  pickUniqueCatName,
} from '../data/dimensions';
import { getSisterAvatarUrl } from '../data/githubAssets';
import { getLogicalTodayDate } from '../utils/logicalDate';
import { getRecommendedDimensionsForSupportAreas } from '../utils/onboardingProfile';
import { CatSvg } from './CatSvg';
import type { CloudUserProfile } from '../services/firebaseCloudSync';
import type {
  AppFontSize,
  AppLanguage,
  CatCoat,
  Goal,
  GoalFrequency,
  LifeDimension,
  OnboardingLifestyleProfile,
  OnboardingStartPace,
  OnboardingSupportArea,
  SecretCatId,
} from '../types/journal';

export type OnboardingStartStage = 'language' | 'font' | 'tour' | 'goal';
export type OnboardingSessionMode = 'first_time' | 'replay';
export type OnboardingPreviewTab = 'dashboard' | 'goals' | 'planner' | 'garden';

type OnboardingStep = 1 | 2 | 3 | 4;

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
  badgeTh: string;
  badgeEn: string;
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
    descTh: 'หายใจช้าๆ ลดความล้า และใจดีกับตัวเอง',
    descEn: 'Slow breaths, release tension, and be kind to yourself',
    Icon: Leaf,
  },
  {
    id: 'sleep_health',
    labelTh: 'นอนหลับ / สุขภาพดี',
    labelEn: 'Sleep & Health',
    descTh: 'ดื่มน้ำ ยืดเหยียด และเข้านอนให้เป็นเวลา',
    descEn: 'Hydrate, stretch, and build restful sleep habits',
    Icon: Moon,
  },
  {
    id: 'light_work_money',
    labelTh: 'จัดการงาน / เงินแบบเบาๆ',
    labelEn: 'Light Work & Money',
    descTh: 'จดรายจ่าย ออมเงิน และโฟกัสงานทีละอย่าง',
    descEn: 'Track spending, save steadily, and focus calmly',
    Icon: Wallet,
  },
  {
    id: 'journal_reflect',
    labelTh: 'จดบันทึก / ทบทวนตัวเอง',
    labelEn: 'Journal & Reflect',
    descTh: 'อ่านหนังสือ เก็บความคิด และทบทวนใจทุกวัน',
    descEn: 'Read daily, capture thoughts, and reflect softly',
    Icon: NotebookPen,
  },
];

const START_PACE_OPTIONS: StartPaceOption[] = [
  {
    id: 'gentle',
    labelTh: 'ค่อยเป็นค่อยไป (Gentle Start)',
    labelEn: 'Gentle Start',
    subTh: 'เน้นง่าย ไม่กดดัน ค่อยๆ ขยับทีละนิด',
    subEn: 'Easy, pressure-free targets to build momentum softly',
    badgeTh: 'เบาๆ สบายใจ',
    badgeEn: 'Low pressure',
    Icon: Leaf,
  },
  {
    id: 'steady',
    labelTh: 'ตั้งเป้าแบบจริงจัง (Steady Track)',
    labelEn: 'Steady Track',
    subTh: 'ตั้งเป้าระยะยาวที่ติดตามจริงได้ทันที',
    subEn: 'Structured long-term targets ready to track right away',
    badgeTh: 'ติดตามจริงจัง',
    badgeEn: 'Consistent track',
    Icon: Target,
  },
];

const DIMENSION_CHOICES: DimensionChoice[] = [
  {
    id: 'mental',
    labelTh: 'พักใจและลดความเครียด',
    labelEn: 'Mind & Stress Relief',
    shortLabelTh: 'พักใจ',
    shortLabelEn: 'Mind & Calm',
    descTh: 'ทำสมาธิ เช็กอารมณ์ และใจดีกับตัวเอง',
    descEn: 'Meditate, check in gently, calm your mind',
    Icon: Leaf,
  },
  {
    id: 'physical',
    labelTh: 'สุขภาพกายและการนอน',
    labelEn: 'Body & Sleep',
    shortLabelTh: 'สุขภาพกายและการนอน',
    shortLabelEn: 'Health & Sleep',
    descTh: 'ดื่มน้ำ ยืดเหยียด และนอนพักผ่อนให้เพียงพอ',
    descEn: 'Hydrate, stretch, and rest consistently',
    Icon: Heart,
  },
  {
    id: 'finance',
    labelTh: 'การเงินและออมเงิน',
    labelEn: 'Finance & Saving',
    shortLabelTh: 'การเงินและการออม',
    shortLabelEn: 'Finance & Saving',
    descTh: 'จดรายจ่าย ออมเงิน และทบทวนงบอย่างสบายใจ',
    descEn: 'Track spending & build steady savings',
    Icon: Wallet,
  },
  {
    id: 'work',
    labelTh: 'งานและการจัดการ',
    labelEn: 'Work & Organization',
    shortLabelTh: 'งานและการจัดการ',
    shortLabelEn: 'Work & Focus',
    descTh: 'จัดลำดับงาน โฟกัสทีละอย่างอย่างมีระบบ',
    descEn: 'Prioritize clearly and focus one task at a time',
    Icon: Briefcase,
  },
  {
    id: 'growth',
    labelTh: 'พัฒนาตัวเอง',
    labelEn: 'Personal Growth',
    shortLabelTh: 'พัฒนาตัวเอง',
    shortLabelEn: 'Personal Growth',
    descTh: 'อ่านหนังสือ จดบันทึกทบทวน และเรียนรู้ทุกวัน',
    descEn: 'Read daily, reflect, and grow steadily',
    Icon: BookOpen,
  },
  {
    id: 'relationships',
    labelTh: 'ความสัมพันธ์',
    labelEn: 'Relationships',
    shortLabelTh: 'ความสัมพันธ์',
    shortLabelEn: 'Relationships',
    descTh: 'ส่งข้อความและคุยกับคนสำคัญ เติมความอบอุ่นใจ',
    descEn: 'Stay warmly connected with loved ones',
    Icon: HeartHandshake,
  },
];

const STARTER_GOALS_BY_DIMENSION: Record<LifeDimension, StarterGoalPreset[]> = {
  physical: [
    {
      id: 'starter-physical-water',
      dimension: 'physical',
      reminderTime: '10:00',
      gentle: {
        titleTh: 'ดื่มน้ำ',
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
        titleTh: 'ดื่มน้ำ',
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
        titleTh: 'ทำสมาธิ/พักใจ',
        titleEn: 'Meditate / Mindful pause',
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
        titleTh: 'ทำสมาธิ/พักใจ 3–5 นาที',
        titleEn: 'Meditate / Unwind 3–5 mins',
        actionTh: 'นั่งสมาธิหรือพักใจอยู่กับลมหายใจ 3–5 นาที',
        actionEn: 'Spend 3–5 calm minutes meditating or breathing',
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
        titleEn: 'Check in with my mood before bed',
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
        titleTh: 'เช็กอินอารมณ์และจดสาเหตุสั้นๆ',
        titleEn: 'Mood check-in & brief reflection',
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
        titleTh: 'เขียนขอบคุณตัวเอง 1 เรื่อง',
        titleEn: 'Write 1 self-gratitude note',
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
        titleTh: 'เขียนขอบคุณ 3 เรื่องดีๆ วันนี้',
        titleEn: 'Write 3 good things today',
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
        titleTh: 'อ่านหนังสือ',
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
        titleTh: 'จดบันทึกทบทวนวันละ 1 บรรทัด',
        titleEn: 'Write 1 daily reflection line',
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
        titleTh: 'จดบันทึกทบทวนตัวเองทุกวัน',
        titleEn: 'Daily self-reflection journal',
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
        titleEn: 'Learn something new (10 mins)',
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
        titleTh: 'เรียนรู้ทักษะใหม่ 20 นาที',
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
        titleTh: 'จดรายจ่าย',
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
        titleTh: 'จดรายจ่าย',
        titleEn: 'Log daily expenses',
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
        titleTh: 'ออมเงินประจำวัน',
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
        titleTh: 'ทบทวนงบประจำสัปดาห์',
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
        titleTh: 'จัดลำดับงานสำคัญ 1 อย่าง',
        titleEn: 'Pick 1 top priority today',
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
        titleEn: 'Plan top 3 priorities today',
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
        titleTh: 'โฟกัสงานสำคัญ 15 นาที',
        titleEn: '15-min deep focus block',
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
        titleTh: 'โฟกัสงานสำคัญ 25 นาที',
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
        titleTh: 'เก็บที่นอน / โต๊ะทำงาน',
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
        titleTh: 'เคลียร์โต๊ะและปิดจบงานประจำวัน',
        titleEn: 'Daily desk & work shutdown',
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
        titleTh: 'ส่งข้อความทักทายคนที่รัก',
        titleEn: 'Send a warm message to a loved one',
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
        titleTh: 'ส่งข้อความถามไถ่คนสำคัญ',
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
        titleTh: 'ใช้เวลาคุณภาพกับครอบครัวหรือเพื่อน',
        titleEn: 'Quality time with family or friends',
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
        titleEn: 'Thank someone around me',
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
        titleTh: 'ขอบคุณและชื่นชมคนรอบตัว',
        titleEn: 'Express gratitude to someone daily',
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

function formatStarterGoalTargetBadge(goal: ResolvedStarterGoal, isEn: boolean): string {
  const isWeekly = goal.frequency === 'custom_weekly' || goal.frequency === 'weekly_once';
  if (isWeekly) {
    const count = goal.weeklyTarget ?? goal.daysPerWeek ?? 1;
    return isEn ? `${count} ${goal.unitEn}/wk` : `${count} ${goal.unitTh}/สัปดาห์`;
  }
  return isEn ? `${goal.dailyTarget} ${goal.unitEn}/day` : `${goal.dailyTarget} ${goal.unitTh}/วัน`;
}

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
  onUpdateUserName?: (name: string) => void;
  onSaveOnboardingProfile?: (profile: OnboardingLifestyleProfile) => void;
  onSelectFontSize?: (size: AppFontSize) => void;
  onConfirmFontSize?: (size: AppFontSize) => void;
  onSaveStarterGoals: (payload: OnboardingSavePayload) => void;
  onPreviewTab?: (tab: OnboardingPreviewTab) => void;
  onFinishAll: (info?: { wasDryRunDemo?: boolean; createdGoalsCount?: number }) => void;
  onSkip: () => void;
}

export const FirstTimeOnboardingModal: React.FC<FirstTimeOnboardingModalProps> = ({
  isOpen,
  language,
  sessionMode = 'first_time',
  hasExistingGoals = false,
  initialUserName = '',
  initialOnboardingProfile,
  existingCatNames = [],
  cloudUser = null,
  cloudSyncBusy = false,
  isPro = true,
  onSignInCloud,
  onSelectLanguage,
  onUpdateUserName,
  onSaveOnboardingProfile,
  onSaveStarterGoals,
  onFinishAll,
  onSkip,
}) => {
  const isEn = language === 'en';
  const isDryRunReplay = sessionMode === 'replay' && hasExistingGoals;
  const hasCrystalGift = Boolean(isPro);

  const [step, setStep] = useState<OnboardingStep>(1);
  const [nickname, setNickname] = useState(initialUserName);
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
  const [goalLimitHint, setGoalLimitHint] = useState(false);

  // Step 4 sequential unboxing state
  const [step4Phase, setStep4Phase] = useState<'summary' | 'unboxing'>('summary');
  const [unboxingBoxes, setUnboxingBoxes] = useState<UnboxingBoxItem[]>([]);
  const [activeBoxIndex, setActiveBoxIndex] = useState(0);
  const [openedBoxIds, setOpenedBoxIds] = useState<string[]>([]);

  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const wasOpenRef = useRef(false);
  const hasSubmittedRef = useRef(false);

  // Reset modal cleanly when newly opened
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      hasSubmittedRef.current = false;
      setStep(1);
      setStep4Phase('summary');
      setUnboxingBoxes([]);
      setActiveBoxIndex(0);
      setOpenedBoxIds([]);
      setNickname(initialUserName || '');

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
      setGoalLimitHint(false);

      const firstGoal = STARTER_GOALS_BY_DIMENSION[initDims[0]]?.[0];
      const secondGoal = initDims[1] ? STARTER_GOALS_BY_DIMENSION[initDims[1]]?.[0] : undefined;
      setSelectedGoalIds([firstGoal?.id, secondGoal?.id].filter((id): id is string => Boolean(id)));
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, initialUserName, initialOnboardingProfile]);

  // Scroll card body back to top when switching steps or unboxing stage
  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [step, step4Phase, activeBoxIndex]);

  // Priority-ordered dimensions based on Step 1's Q1 (supportAreas)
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

  // Order the selected dimensions in Step 3 according to Step 1 Q1 priority
  const orderedSelectedDimensions = useMemo(() => {
    const dims = selectedDimensions.length > 0 ? selectedDimensions : (['mental'] as LifeDimension[]);
    const rank = new Map<LifeDimension, number>();
    orderedDimensionIds.forEach((d, idx) => rank.set(d, idx));
    return [...dims].sort((a, b) => (rank.get(a) ?? 99) - (rank.get(b) ?? 99));
  }, [selectedDimensions, orderedDimensionIds]);

  const availableStarterGoals = useMemo<ResolvedStarterGoal[]>(() => {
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
    availableStarterGoals.forEach((g) => map.set(g.id, g));
    return selectedGoalIds
      .map((id) => map.get(id))
      .filter((g): g is ResolvedStarterGoal => Boolean(g));
  }, [availableStarterGoals, selectedGoalIds]);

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

  const supportAreaSummary = useMemo(() => {
    const labels = supportAreas.map((areaId) => {
      const found = SUPPORT_AREA_OPTIONS.find((a) => a.id === areaId);
      if (!found) return areaId;
      return isEn ? found.labelEn : found.labelTh;
    });
    if (labels.length === 0) {
      return isEn ? 'taking care of yourself' : 'ดูแลตัวเอง';
    }
    if (labels.length === 1) return labels[0];
    return isEn ? `${labels[0]} & ${labels[1]}` : `${labels[0]} และ ${labels[1]}`;
  }, [supportAreas, isEn]);

  if (!isOpen) return null;

  const sisterAvatarSrc = getSisterAvatarUrl({ isCelebrating: true });
  const displayName = nickname.trim();

  const chosenGoalCount = Math.max(1, selectedGoalObjects.length);
  const totalWelcomeBoxes = chosenGoalCount + (hasCrystalGift ? 1 : 0);

  const handleToggleSupportArea = (areaId: OnboardingSupportArea) => {
    setSupportAreas((prev) => {
      if (prev.includes(areaId)) {
        if (prev.length === 1) return prev; // Keep at least 1 selected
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
        if (prev.length === 1) return prev; // Keep at least 1 selected
        return prev.filter((d) => d !== dimId);
      }
      if (prev.length >= 2) {
        return [prev[1], dimId];
      }
      return [...prev, dimId];
    });
  };

  const syncSelectedGoalsToDimensions = (dims: LifeDimension[]) => {
    const allowedIds = new Set<string>([
      ...dims.flatMap((d) => (STARTER_GOALS_BY_DIMENSION[d] || []).map((g) => g.id)),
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
      miniTh: `เริ่มทำ "${trimmed}" สักเล็กน้อยก็เก่งแล้ว`,
      miniEn: `Spend a quick moment on "${trimmed}"`,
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
    setGoalLimitHint(false);
    setSelectedGoalIds((prev) => {
      if (prev.length >= 3) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const buildCurrentProfile = (dimsOverride?: LifeDimension[]): OnboardingLifestyleProfile => ({
    supportAreas: supportAreas.slice(0, 2),
    startPace,
    focusDimensions: (dimsOverride || selectedDimensions).slice(0, 2),
  });

  const handleNext = () => {
    if (step === 1) {
      if (onUpdateUserName && nickname.trim() !== (initialUserName || '').trim()) {
        onUpdateUserName(nickname.trim());
      }
      const nextDims = hasUserEditedDimensions
        ? selectedDimensions
        : getRecommendedDimensionsForSupportAreas(supportAreas).slice(0, 2);
      if (!hasUserEditedDimensions) {
        setSelectedDimensions(nextDims);
      }
      onSaveOnboardingProfile?.(buildCurrentProfile(nextDims));
      setStep(2);
      return;
    }
    if (step === 2) {
      const dims = selectedDimensions.length > 0 ? selectedDimensions : (['mental'] as LifeDimension[]);
      syncSelectedGoalsToDimensions(dims);
      onSaveOnboardingProfile?.(buildCurrentProfile(dims));
      setStep(3);
      return;
    }
    if (step === 3) {
      setStep4Phase('summary');
      setUnboxingBoxes([]);
      setActiveBoxIndex(0);
      setOpenedBoxIds([]);
      setStep(4);
    }
  };

  const handleBack = () => {
    setGoalLimitHint(false);
    if (step === 4 && step4Phase === 'unboxing') {
      setStep4Phase('summary');
      return;
    }
    if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
    else if (step === 4) setStep(3);
  };

  const handleSkipPress = () => {
    if (onUpdateUserName && nickname.trim() && nickname.trim() !== (initialUserName || '').trim()) {
      onUpdateUserName(nickname.trim());
    }
    onSaveOnboardingProfile?.(buildCurrentProfile());
    onSkip();
  };

  // Start step-by-step unboxing on Step 4/4 — pre-rolls exact cats so summary, boxes, and Cat House match 100%
  const handleStartUnboxing = () => {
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
        targetSummaryTh: formatStarterGoalTargetBadge(item, false),
        targetSummaryEn: formatStarterGoalTargetBadge(item, true),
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
    setStep4Phase('unboxing');
  };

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

  const handleEnterCatHouse = () => {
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

    const starterGoals: OnboardingStarterGoalItem[] = goalBoxes.map((box) => {
      const item = box.goalPreset;
      const isWeekly = item.frequency === 'custom_weekly' || item.frequency === 'weekly_once';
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
    });

    onSaveStarterGoals({
      goals: starterGoals,
      onboardingProfile: profile,
      welcomeFishAmount: 10,
      triggerFirstCatReveal: false, // Every box was already unboxed cleanly inside Step 4/4!
      includeCrystalWelcomeCat: hasCrystalGift,
    });
    onFinishAll({ wasDryRunDemo: false, createdGoalsCount: starterGoals.length });
  };

  // Tailored Step 4 Daily Sister note reflecting Q1 (supportAreas) + Q2 (startPace) + Step 2 dimensions
  const sisterStep4Note = (() => {
    if (startPace === 'steady') {
      return isEn
        ? `“Got it! You want a Steady Track focusing on ${selectedDimensionSummary} (${supportAreaSummary}). I have set clear, realistic targets you can follow right away — I will help track your progress and cheer you on every step.”`
        : `“รับทราบค่ะ! ช่วงนี้เรามาตั้งเป้าแบบจริงจังด้าน${selectedDimensionSummary} (${supportAreaSummary}) พี่สาวจัดค่าเริ่มต้นที่ติดตามจริงได้ระยะยาวให้เรียบร้อยแล้ว เราจะเดินไปตามแผนนี้ด้วยกันอย่างสม่ำเสมอนะคะ”`;
    }
    return isEn
      ? `“Got it! Right now we will take a Gentle Start on ${selectedDimensionSummary} (${supportAreaSummary}). No rushing, no pressure — just easy steps at your own pace, and I will always be right here cheering for you.”`
      : `“เข้าใจแล้วค่ะ ช่วงนี้เราเริ่มแบบค่อยเป็นค่อยไปในด้าน${selectedDimensionSummary} (${supportAreaSummary}) เน้นง่าย ไม่กดดัน ค่อยๆ ขยับทีละนิดในจังหวะที่สบายใจ พี่สาวจะอยู่เป็นเพื่อนตรงนี้เสมอค่ะ”`;
  })();

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-sm overflow-y-auto">
      <div
        className="relative my-auto w-full max-w-[468px] max-h-[90dvh] flex flex-col rounded-[28px] bg-[#FAF8F4] dark:bg-[#171F1B] border border-[#E6E2D8] dark:border-white/10 shadow-2xl overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-label={isEn ? 'Welcome to Cattery Journal' : 'ต้อนรับสู่ Cattery Journal'}
      >
        {/* Compact 1-Line Sticky Top Header + Flush Progress Bar */}
        <div className="shrink-0 bg-[#FAF8F4]/95 dark:bg-[#171F1B]/95 border-b border-[#ECE7DC] dark:border-white/10">
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 whitespace-nowrap">
            <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#E7F2EC] dark:bg-[#1D2D24] px-2.5 py-1 text-[11px] font-bold text-[#2F6B4F] dark:text-[#86CEA6] whitespace-nowrap">
              <Sparkles className="w-3 h-3 shrink-0" />
              <span>{isEn ? `Step ${step}/4` : `หน้า ${step}/4`}</span>
            </span>

            <div className="shrink-0 inline-flex items-center rounded-full bg-white dark:bg-[#111714] border border-[#E6E2D8] dark:border-white/10 p-0.5 text-[11px] font-semibold whitespace-nowrap">
              <button
                type="button"
                onClick={() => onSelectLanguage('th')}
                className={`px-2 py-0.5 rounded-full transition-colors whitespace-nowrap ${
                  !isEn
                    ? 'bg-[#2F6B4F] text-white'
                    : 'text-[#6B7268] dark:text-[#A3B0A8] hover:text-[#1F2A24]'
                }`}
              >
                ไทย
              </button>
              <button
                type="button"
                onClick={() => onSelectLanguage('en')}
                className={`px-2 py-0.5 rounded-full transition-colors whitespace-nowrap ${
                  isEn
                    ? 'bg-[#2F6B4F] text-white'
                    : 'text-[#6B7268] dark:text-[#A3B0A8] hover:text-[#1F2A24]'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={handleSkipPress}
              className="shrink-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-[#66726A] dark:text-[#A4B2AA] hover:text-[#1F2A24] dark:hover:text-white hover:bg-[#EDE9DF] dark:hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <span>{isEn ? 'Skip' : 'ข้าม'}</span>
              <X className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>

          {/* Flush thin 4-segment progress bar at bottom of Header */}
          <div className="grid grid-cols-4 gap-1 px-0" aria-hidden="true">
            {([1, 2, 3, 4] as OnboardingStep[]).map((idx) => (
              <div
                key={idx}
                className={`h-1.5 transition-all duration-300 ${
                  idx <= step
                    ? 'bg-[#2F6B4F] dark:bg-[#7AC49D]'
                    : 'bg-[#E5E0D5] dark:bg-white/10'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Expanded Scrollable Middle Content */}
        <div
          ref={scrollBodyRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3 space-y-3"
        >
          {/* STEP 1: ทักทายและถามความต้องการ + จังหวะเริ่มต้น */}
          {step === 1 && (
            <div className="space-y-3">
              {/* Warm Daily Sister Greeting */}
              <div className="rounded-2xl bg-white dark:bg-[#1E2823] border border-[#E6E2D8] dark:border-white/10 p-3 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="relative shrink-0">
                    <img
                      src={sisterAvatarSrc}
                      alt={isEn ? 'Daily Sister' : 'พี่สาวประจำวัน'}
                      className="w-12 h-12 rounded-2xl object-cover border-2 border-[#D7E8DD] dark:border-[#2F6B4F]/60 bg-[#F3EFE6]"
                    />
                    <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#2F6B4F] text-white text-[10px] flex items-center justify-center shadow">
                      🐾
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-[#2F6B4F] dark:text-[#86CEA6]">
                      {isEn ? 'Daily Sister' : 'พี่สาวประจำวัน'}
                    </p>
                    <h2 className="text-[15px] font-bold text-[#1F2A24] dark:text-[#F4F6F3] leading-snug mt-0.5">
                      {isEn
                        ? 'Hi! Welcome to Cattery Journal 🌿'
                        : 'สวัสดีค่ะ! ยินดีต้อนรับสู่บ้านแมว Cattery Journal 🌿'}
                    </h2>
                    <p className="text-xs text-[#5E6B63] dark:text-[#B5C1BA] leading-snug mt-0.5">
                      {isEn
                        ? 'Tell me how I can support you so I can tailor your daily tone and starter goals.'
                        : 'บอกพี่สาวสั้นๆ 2 ข้อนะคะ พี่จะได้ปรับโทนทักทายและแนะนำเป้าหมายเริ่มต้นให้พอดีกับคุณค่ะ'}
                    </p>
                  </div>
                </div>

                {/* Compact optional nickname */}
                <div className="mt-2.5 pt-2.5 border-t border-[#F0ECE3] dark:border-white/10">
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    maxLength={24}
                    aria-label={isEn ? 'Nickname (optional)' : 'ชื่อเล่น (ไม่ใส่ก็ได้)'}
                    placeholder={
                      isEn
                        ? 'Nickname for Daily Sister to call you (optional)...'
                        : 'ให้พี่สาวเรียกว่าอะไรดีคะ? (ไม่ใส่ก็ได้)...'
                    }
                    className="w-full rounded-xl bg-[#FAF8F4] dark:bg-[#141B17] border border-[#E4DFD4] dark:border-white/15 px-3 py-1.5 text-xs sm:text-sm text-[#1F2A24] dark:text-white placeholder:text-[#9AA59D] focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/40"
                  />
                </div>
              </div>

              {/* Question 1: Support areas (pick 1–2) */}
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs sm:text-sm font-bold text-[#1F2A24] dark:text-[#F4F6F3] leading-snug">
                    {isEn
                      ? '1. How would you like Daily Sister to support you lately?'
                      : '1. ช่วงนี้อยากให้พี่สาวช่วยดูแลหรือเป็นเพื่อนด้านไหนดี?'}
                  </p>
                  <span className="shrink-0 inline-flex items-center rounded-full bg-[#E7F2EC] dark:bg-[#1D2D24] px-2 py-0.5 text-[10px] font-bold text-[#2F6B4F] dark:text-[#86CEA6] whitespace-nowrap">
                    {isEn ? `${supportAreas.length}/2` : `เลือกได้ 1–2 ด้าน (${supportAreas.length}/2)`}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {SUPPORT_AREA_OPTIONS.map((opt) => {
                    const active = supportAreas.includes(opt.id);
                    const Icon = opt.Icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleToggleSupportArea(opt.id)}
                        className={`relative flex items-start gap-2.5 rounded-2xl border p-2.5 text-left transition-all ${
                          active
                            ? 'bg-[#EAF4EE] dark:bg-[#1C2F24] border-[#2F6B4F] dark:border-[#7AC49D] shadow-sm'
                            : 'bg-white dark:bg-[#1C2420] border-[#E6E2D8] dark:border-white/10 hover:border-[#2F6B4F]/40'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                            active
                              ? 'bg-[#2F6B4F] text-white'
                              : 'bg-[#F3EFE6] dark:bg-[#141B17] text-[#2F6B4F] dark:text-[#86CEA6]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1 pr-5">
                          <p className="text-xs font-bold text-[#1F2A24] dark:text-[#F4F6F3] leading-tight">
                            {isEn ? opt.labelEn : opt.labelTh}
                          </p>
                          <p className="text-[11px] text-[#647068] dark:text-[#A4B2AA] leading-snug mt-0.5">
                            {isEn ? opt.descEn : opt.descTh}
                          </p>
                        </div>
                        <span
                          className={`absolute top-2.5 right-2.5 w-4 h-4 rounded-full border flex items-center justify-center ${
                            active
                              ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white'
                              : 'border-[#CFC9BC] dark:border-white/25'
                          }`}
                        >
                          {active && <Check className="w-2.5 h-2.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Question 2: Starting pace (Gentle Start vs Steady Track) */}
              <div className="space-y-1.5">
                <p className="text-xs sm:text-sm font-bold text-[#1F2A24] dark:text-[#F4F6F3] leading-snug">
                  {isEn
                    ? '2. What pace feels best to start with?'
                    : '2. อยากเริ่มต้นในจังหวะแบบไหนดี?'}
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {START_PACE_OPTIONS.map((opt) => {
                    const active = startPace === opt.id;
                    const Icon = opt.Icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setStartPace(opt.id)}
                        className={`w-full flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-all ${
                          active
                            ? 'bg-[#EAF4EE] dark:bg-[#1C2F24] border-[#2F6B4F] dark:border-[#7AC49D] shadow-sm'
                            : 'bg-white dark:bg-[#1C2420] border-[#E6E2D8] dark:border-white/10 hover:border-[#2F6B4F]/40'
                        }`}
                      >
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-[#2F6B4F] text-white'
                              : 'bg-[#F3EFE6] dark:bg-[#141B17] text-[#2F6B4F] dark:text-[#86CEA6]'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-xs sm:text-sm font-bold text-[#1F2A24] dark:text-[#F4F6F3] leading-tight">
                              {isEn ? opt.labelEn : opt.labelTh}
                            </p>
                          </div>
                          <p className="text-[11px] text-[#647068] dark:text-[#A4B2AA] leading-snug mt-0.5">
                            {isEn ? opt.subEn : opt.subTh}
                          </p>
                        </div>
                        <div
                          className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white'
                              : 'border-[#CFC9BC] dark:border-white/25'
                          }`}
                        >
                          {active && <Check className="w-3 h-3" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Subtle Google restore option for returning users */}
              {!cloudUser && onSignInCloud && !isDryRunReplay && (
                <div className="pt-0.5 text-center">
                  <button
                    type="button"
                    disabled={cloudSyncBusy}
                    onClick={onSignInCloud}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#2F6B4F] dark:text-[#86CEA6] hover:underline disabled:opacity-50"
                  >
                    <span>
                      {cloudSyncBusy
                        ? isEn
                          ? 'Connecting to Google...'
                          : 'กำลังเชื่อมต่อบัญชี Google...'
                        : isEn
                        ? 'Already have a backup? Sign in with Google'
                        : 'เคยมีข้อมูลเดิมอยู่แล้ว? เชื่อมต่อ Google เพื่อดึงข้อมูลกลับ'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: เลือก “มิติชีวิต” ที่อยากโฟกัสตอนนี้ (1–2 มิติ เรียงตามคำตอบหน้า 1) */}
          {step === 2 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 rounded-2xl bg-white dark:bg-[#1E2823] border border-[#E6E2D8] dark:border-white/10 p-3">
                <img
                  src={sisterAvatarSrc}
                  alt={isEn ? 'Daily Sister' : 'พี่สาวประจำวัน'}
                  className="w-10 h-10 rounded-xl object-cover border border-[#D7E8DD] dark:border-[#2F6B4F]/60 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-bold text-[#1F2A24] dark:text-[#F4F6F3] leading-snug">
                    {isEn
                      ? 'Pick 1–2 focus areas for your starter goals'
                      : 'เลือกมิติชีวิตที่อยากโฟกัสตอนนี้ (เรียงแนะนำให้แล้วค่ะ)'}
                  </h2>
                  <div className="flex flex-wrap items-center justify-between gap-1 mt-1">
                    <p className="text-[11px] text-[#626F67] dark:text-[#A8B6AE]">
                      {isEn ? 'Pick 1–2 areas (editable anytime)' : 'เลือกได้ 1–2 มิติ (ปรับทีหลังได้ตลอด)'}
                    </p>
                    <span className="inline-flex items-center rounded-full bg-[#E7F2EC] dark:bg-[#1D2D24] px-2 py-0.5 text-[11px] font-bold text-[#2F6B4F] dark:text-[#86CEA6] whitespace-nowrap">
                      {isEn
                        ? `${selectedDimensions.length}/2`
                        : `เลือกแล้ว ${selectedDimensions.length}/2`}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                      className={`relative flex items-center gap-2.5 rounded-2xl border p-3 text-left transition-all ${
                        active
                          ? 'bg-[#EAF4EE] dark:bg-[#1C2F24] border-[#2F6B4F] dark:border-[#7AC49D] shadow-sm ring-1 ring-[#2F6B4F]/20'
                          : 'bg-white dark:bg-[#1C2420] border-[#E6E2D8] dark:border-white/10 hover:border-[#2F6B4F]/40'
                      }`}
                    >
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: active
                            ? '#2F6B4F'
                            : `${dimMeta?.accentHex || '#2F6B4F'}18`,
                          color: active ? '#FFFFFF' : dimMeta?.accentHex || '#2F6B4F',
                        }}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1 pr-5">
                        <div className="flex flex-wrap items-center gap-1">
                          <p className="text-xs sm:text-sm font-bold text-[#1F2A24] dark:text-[#F4F6F3] leading-tight">
                            {isEn ? dim.labelEn : dim.labelTh}
                          </p>
                          {isRecommended && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#2F6B4F]/12 dark:bg-[#7AC49D]/18 text-[10px] font-bold text-[#2F6B4F] dark:text-[#86CEA6]">
                              {isEn ? 'Suggested' : 'แนะนำ'}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#647068] dark:text-[#A4B2AA] leading-snug mt-0.5">
                          {isEn ? dim.descEn : dim.descTh}
                        </p>
                      </div>
                      <span
                        className={`absolute top-2.5 right-2.5 w-5 h-5 rounded-full border flex items-center justify-center ${
                          active
                            ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white'
                            : 'border-[#D0C9BC] dark:border-white/25'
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

          {/* STEP 3: เลือกเป้าหมายเริ่มต้นที่ติดตามจริงได้ระยะยาว (1–3 ข้อ) */}
          {step === 3 && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-white dark:bg-[#1E2823] border border-[#E6E2D8] dark:border-white/10 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[#1F2A24] dark:text-[#F4F6F3] leading-snug">
                      {isEn
                        ? 'Pick 1–3 starter goals'
                        : 'เลือกเป้าหมายเริ่มต้น 1–3 ข้อ'}
                    </h2>
                    <p className="text-[11px] text-[#626F67] dark:text-[#A8B6AE] mt-0.5 leading-snug">
                      {isEn
                        ? `Adjusted for ${startPace === 'steady' ? 'Steady Track' : 'Gentle Start'} · 1 goal = 1 companion cat 🐾`
                        : `ปรับค่าเริ่มต้นตามจังหวะ "${startPace === 'steady' ? 'ตั้งเป้าแบบจริงจัง' : 'ค่อยเป็นค่อยไป'}" · 1 เป้าหมาย = 1 น้องแมวคู่ใจ 🐾`}
                    </p>
                  </div>
                  <span className="shrink-0 inline-flex items-center rounded-full bg-[#E7F2EC] dark:bg-[#1D2D24] px-2 py-0.5 text-[11px] font-bold text-[#2F6B4F] dark:text-[#86CEA6] whitespace-nowrap">
                    {isEn
                      ? `${selectedGoalObjects.length}/3`
                      : `${selectedGoalObjects.length}/3 ข้อ`}
                  </span>
                </div>
              </div>

              {goalLimitHint && (
                <div className="rounded-xl bg-[#FCF6EA] dark:bg-[#241E16] border border-[#EBD8B7] dark:border-[#6A563B]/45 px-3 py-1.5 text-[11px] font-medium text-[#8A5A2B] dark:text-[#EBB986]">
                  {isEn
                    ? 'Start with up to 3 goals first! Tap a selected card to swap.'
                    : 'เลือกเริ่มต้นได้สูงสุด 3 ข้อก่อนนะ กดยกเลิกข้อที่เลือกไว้เพื่อสลับได้เลยค่ะ'}
                </div>
              )}

              {/* Dimension-grouped Starter Goal cards (ordered by Step 1 Q1 priority) */}
              <div className="space-y-2.5">
                {orderedSelectedDimensions.map((dimId) => {
                  const dimChoice = DIMENSION_CHOICES.find((d) => d.id === dimId);
                  const dimMeta = DIMENSION_MAP[dimId];
                  const presets = (STARTER_GOALS_BY_DIMENSION[dimId] || []).map((p) =>
                    resolvePresetForPace(p, startPace)
                  );
                  return (
                    <div key={dimId} className="space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: dimMeta?.accentHex || '#2F6B4F' }}
                        />
                        <p className="text-[11px] font-bold text-[#4B5850] dark:text-[#B9C6BE]">
                          {isEn ? dimChoice?.labelEn : dimChoice?.labelTh}
                        </p>
                      </div>
                      <div className="space-y-1.5">
                        {presets.map((goal) => {
                          const isSelected = selectedGoalIds.includes(goal.id);
                          const targetBadge = formatStarterGoalTargetBadge(goal, isEn);
                          return (
                            <button
                              key={goal.id}
                              type="button"
                              onClick={() => handleToggleGoal(goal.id)}
                              className={`w-full flex items-center justify-between gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-all ${
                                isSelected
                                  ? 'bg-[#EAF4EE] dark:bg-[#1C2F24] border-[#2F6B4F] dark:border-[#7AC49D] shadow-sm'
                                  : 'bg-white dark:bg-[#1C2420] border-[#E6E2D8] dark:border-white/10 hover:border-[#2F6B4F]/40'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-xs sm:text-sm font-bold text-[#1F2A24] dark:text-[#F4F6F3] leading-snug">
                                  {isEn ? goal.titleEn : goal.titleTh}
                                </p>
                                <p className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#86CEA6] mt-0.5">
                                  {targetBadge}
                                </p>
                              </div>
                              <span
                                className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                                  isSelected
                                    ? 'bg-[#2F6B4F] text-white'
                                    : 'bg-[#F3EFE6] dark:bg-[#141B17] text-[#2F6B4F] dark:text-[#86CEA6]'
                                }`}
                              >
                                {isSelected ? (
                                  <Check className="w-3.5 h-3.5" />
                                ) : (
                                  <Plus className="w-3.5 h-3.5" />
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {/* User-added custom starter goals */}
                {customGoals.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-[#4B5850] dark:text-[#B9C6BE]">
                      {isEn ? 'Your custom goal' : 'เป้าหมายที่คุณเพิ่มเอง'}
                    </p>
                    {customGoals.map((preset) => {
                      const goal = resolvePresetForPace(preset, startPace);
                      const isSelected = selectedGoalIds.includes(goal.id);
                      return (
                        <button
                          key={goal.id}
                          type="button"
                          onClick={() => handleToggleGoal(goal.id)}
                          className={`w-full flex items-center justify-between gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-all ${
                            isSelected
                              ? 'bg-[#EAF4EE] dark:bg-[#1C2F24] border-[#2F6B4F] dark:border-[#7AC49D] shadow-sm'
                              : 'bg-white dark:bg-[#1C2420] border-[#E6E2D8] dark:border-white/10'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs sm:text-sm font-bold text-[#1F2A24] dark:text-[#F4F6F3] truncate">
                              {goal.titleTh}
                            </p>
                            <p className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#86CEA6]">
                              {formatStarterGoalTargetBadge(goal, isEn)}
                            </p>
                          </div>
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-[#2F6B4F] text-white'
                                : 'bg-[#F3EFE6] dark:bg-[#141B17] text-[#2F6B4F]'
                            }`}
                          >
                            {isSelected ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Plus className="w-3.5 h-3.5" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Optional compact custom starter goal input */}
              <div className="rounded-2xl bg-[#F4F1EA] dark:bg-[#141B17] border border-[#E6E2D8] dark:border-white/10 p-2.5">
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
                    maxLength={48}
                    placeholder={
                      isEn ? 'Add your own goal...' : 'พิมพ์เป้าหมายเพิ่มเอง...'
                    }
                    className="flex-1 min-w-0 rounded-xl bg-white dark:bg-[#1C2420] border border-[#E0DBD0] dark:border-white/15 px-3 py-1.5 text-xs sm:text-sm text-[#1F2A24] dark:text-white placeholder:text-[#9AA59D] focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]/40"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomGoal}
                    disabled={!customGoalInput.trim()}
                    className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-[#2F6B4F] hover:bg-[#265A42] disabled:opacity-40 text-white px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Add' : 'เพิ่ม'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4A: การ์ดสรุปสไตล์พี่สาว + สรุปจำนวนและที่มาน้องแมวก่อนเปิดกล่อง */}
          {step === 4 && step4Phase === 'summary' && (
            <div className="space-y-3">
              {/* Warm Daily Sister Summary Card */}
              <div className="rounded-2xl bg-gradient-to-br from-[#F2F8F4] via-[#FAF8F4] to-[#F7F1E5] dark:from-[#1A2A22] dark:via-[#171F1B] dark:to-[#221E18] border border-[#D4E6DA] dark:border-[#2F6B4F]/40 p-3 shadow-sm">
                <div className="flex items-center gap-2.5 mb-2.5">
                  <img
                    src={sisterAvatarSrc}
                    alt={isEn ? 'Daily Sister' : 'พี่สาวประจำวัน'}
                    className="w-11 h-11 rounded-xl object-cover border-2 border-white dark:border-[#2F6B4F]/60 shadow-sm shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-[#2F6B4F] dark:text-[#86CEA6]">
                      {isEn ? 'Note from Daily Sister 💌' : 'โน้ตอุ่นใจจากพี่สาวประจำวัน 💌'}
                    </p>
                    <h2 className="text-sm font-bold text-[#1F2A24] dark:text-[#F4F6F3] leading-snug">
                      {displayName
                        ? isEn
                          ? `Ready whenever you are, ${displayName}!`
                          : `พร้อมเดินไปด้วยกันแล้วนะ คุณ${displayName}!`
                        : isEn
                        ? 'Your cozy sanctuary is ready!'
                        : 'บ้านแมวพร้อมต้อนรับคุณแล้วค่ะ!'}
                    </h2>
                  </div>
                </div>

                <div className="rounded-xl bg-white/90 dark:bg-[#141B17]/90 border border-[#E5E2D8] dark:border-white/10 p-3">
                  <p className="text-xs sm:text-sm text-[#26342D] dark:text-[#E8EFEA] leading-relaxed font-medium">
                    {sisterStep4Note}
                  </p>
                </div>
              </div>

              {/* Chosen Starter Goals Summary */}
              <div className="rounded-2xl bg-white dark:bg-[#1C2420] border border-[#E6E2D8] dark:border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#4B5850] dark:text-[#B9C6BE]">
                    {isEn
                      ? `Starter Goals (${selectedGoalObjects.length})`
                      : `เป้าหมายเริ่มต้น (${selectedGoalObjects.length} ข้อ)`}
                  </p>
                  <span className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#86CEA6] whitespace-nowrap">
                    {isEn ? '1 goal = 1 companion cat' : '1 เป้าหมาย = 1 น้องแมวคู่ใจ'}
                  </span>
                </div>
                <div className="space-y-1.5">
                  {selectedGoalObjects.map((goal) => {
                    const dimMeta = DIMENSION_MAP[goal.dimension];
                    return (
                      <div
                        key={goal.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF8F4] dark:bg-[#141B17] border border-[#ECE8DF] dark:border-white/10 px-2.5 py-1.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: dimMeta?.accentHex || '#2F6B4F' }}
                          />
                          <span className="text-xs font-semibold text-[#1F2A24] dark:text-[#F4F6F3] truncate">
                            {isEn ? goal.titleEn : goal.titleTh}
                          </span>
                        </div>
                        <span className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#86CEA6] shrink-0 whitespace-nowrap">
                          {formatStarterGoalTargetBadge(goal, isEn)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Transparent Cat Count & Origin Breakdown Before Opening Boxes */}
              <div className="rounded-2xl bg-[#EAF4EE] dark:bg-[#1B2D23] border border-[#C6DFD0] dark:border-[#2F6B4F]/50 p-3 space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[#2F6B4F] text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Gift className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-bold text-[#1E4734] dark:text-[#C5EBD4] leading-snug">
                      {isEn
                        ? `You have ${totalWelcomeBoxes} welcome cat ${totalWelcomeBoxes === 1 ? 'box' : 'boxes'} waiting!`
                        : `คุณมีกล่องน้องแมวต้อนรับทั้งหมด ${totalWelcomeBoxes} กล่อง`}
                    </p>
                    <p className="text-[11px] text-[#3C6652] dark:text-[#9CC8B0] mt-0.5 leading-snug">
                      {isEn
                        ? 'Open each box one by one — your Cat House will welcome the exact cats you unbox, plus +10 welcome fish 🐟'
                        : 'เปิดทีละกล่องจนครบ แล้วพาน้องแมวทุกตัวเข้าบ้านตรงตามจำนวนเป๊ะๆ พร้อมรับปลาต้อนรับ +10 ตัว 🐟'}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 pt-1 border-t border-[#2F6B4F]/15 dark:border-white/10">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#1E4734] dark:text-[#D5F0DF]">
                    <span className="min-w-0 leading-snug">
                      🐾{' '}
                      {isEn
                        ? 'Goal companion cats (1 per selected goal)'
                        : 'น้องแมวคู่ใจประจำเป้าหมาย (ตามที่เลือก)'}
                    </span>
                    <span className="shrink-0 font-bold whitespace-nowrap">
                      {isEn ? `${chosenGoalCount} ${chosenGoalCount === 1 ? 'box' : 'boxes'}` : `${chosenGoalCount} กล่อง`}
                    </span>
                  </div>
                  {hasCrystalGift && (
                    <div className="flex items-center justify-between gap-2 text-xs text-[#1E4734] dark:text-[#D5F0DF]">
                      <span className="min-w-0 leading-snug">
                        ✨{' '}
                        {isEn
                          ? 'Crystal Cat (Welcome special gift cat)'
                          : 'น้องคริสตัล (แมวพิเศษต้อนรับสมาชิกใหม่)'}
                      </span>
                      <span className="shrink-0 font-bold whitespace-nowrap">
                        {isEn ? '1 box' : '1 กล่อง'}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {isDryRunReplay && (
                <p className="text-[11px] text-center text-[#78857D] dark:text-[#98A69E]">
                  {isEn
                    ? 'Preview mode — no duplicate goals or cats will be added.'
                    : 'โหมดดูตัวอย่าง — จะไม่สร้างเป้าหมายหรือน้องแมวซ้ำในบัญชีจริงค่ะ'}
                </p>
              )}
            </div>
          )}

          {/* STEP 4B: เปิดกล่องน้องแมวทีละกล่องจนครบ */}
          {step === 4 && step4Phase === 'unboxing' && activeBox && (
            <div className="space-y-3">
              {/* Box Progress Counter + Dots */}
              <div className="flex items-center justify-between gap-2 rounded-2xl bg-white dark:bg-[#1E2823] border border-[#E6E2D8] dark:border-white/10 px-3 py-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2F6B4F] dark:text-[#86CEA6]">
                  <Gift className="w-4 h-4 shrink-0" />
                  <span>
                    {isEn
                      ? `Box ${activeBoxIndex + 1}/${unboxingBoxes.length}`
                      : `กล่องที่ ${activeBoxIndex + 1}/${unboxingBoxes.length}`}
                  </span>
                  {activeBox.kind === 'crystal' && (
                    <span className="px-1.5 py-0.5 rounded-md bg-sky-500/15 text-sky-700 dark:text-sky-300 text-[10px] font-bold">
                      {isEn ? 'Special ✨' : 'แมวพิเศษ ✨'}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {unboxingBoxes.map((b, idx) => {
                    const done = openedBoxIds.includes(b.id);
                    const current = idx === activeBoxIndex;
                    return (
                      <span
                        key={b.id}
                        className={`h-2 rounded-full transition-all ${
                          current
                            ? 'w-5 bg-[#2F6B4F] dark:bg-[#7AC49D]'
                            : done
                            ? 'w-2 bg-[#7AC49D]'
                            : 'w-2 bg-[#DDD7CA] dark:bg-white/20'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Source Goal / Crystal Header */}
              <div className="text-center space-y-1 px-1">
                <div className="flex justify-center">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      activeBox.kind === 'crystal'
                        ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300'
                        : 'bg-[#2F6B4F]/10 dark:bg-[#7AC49D]/15 text-[#23593E] dark:text-[#8CD4AE]'
                    }`}
                  >
                    <span aria-hidden="true">{activeBox.kind === 'crystal' ? '✨' : '🎯'}</span>
                    <span>
                      {activeBox.kind === 'crystal'
                        ? isEn
                          ? 'Special Welcome Companion'
                          : 'แมวพิเศษต้อนรับสมาชิกใหม่'
                        : isEn
                        ? 'Unlocked from goal'
                        : 'ปลดล็อกจากเป้าหมาย'}
                    </span>
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-[#1A2620] dark:text-white leading-snug break-words">
                  {activeBox.kind === 'crystal'
                    ? isEn
                      ? 'Crystal Cat (Welcome Gift)'
                      : 'น้องคริสตัล (ของขวัญต้อนรับ)'
                    : isEn
                    ? activeBox.goalTitleEn
                    : activeBox.goalTitleTh}
                </h3>
                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                  {activeBox.kind === 'crystal'
                    ? isEn
                      ? activeBox.targetSummaryEn
                      : activeBox.targetSummaryTh
                    : isEn
                    ? `${DIMENSION_MAP[activeBox.dimension].labelEn} · ${activeBox.targetSummaryEn}`
                    : `มิติ${DIMENSION_MAP[activeBox.dimension].labelTh} · ${activeBox.targetSummaryTh}`}
                </p>
              </div>

              {/* Interactive Unboxing Stage */}
              <div className="relative rounded-2xl overflow-hidden bujo-dots bg-[#FAF6EC] dark:bg-[#111A15] border border-black/8 dark:border-white/10 min-h-[172px] flex flex-col items-center justify-center p-4">
                {!isCurrentBoxOpened ? (
                  <button
                    type="button"
                    onClick={handleOpenCurrentBox}
                    className="group flex flex-col items-center justify-center gap-2 focus:outline-none cursor-pointer"
                    aria-label={isEn ? 'Tap to open gift box' : 'แตะที่กล่องเพื่อเปิด'}
                  >
                    <div className="mystery-box-wiggle relative flex items-center justify-center">
                      <svg
                        width="108"
                        height="100"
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
                    <span className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                      {isEn ? 'Tap the box to open!' : 'แตะที่กล่องเพื่อเปิดเลย!'}
                    </span>
                  </button>
                ) : (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute w-28 h-28 rounded-full border-2 border-amber-400/70 reveal-ring-pulse"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-3 left-5 text-base sparkle-burst"
                    >
                      ✨
                    </span>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-3.5 right-6 text-sm sparkle-burst"
                      style={{ animationDelay: '0.12s' }}
                    >
                      🎉
                    </span>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-3.5 left-8 text-xs sparkle-burst"
                      style={{ animationDelay: '0.2s' }}
                    >
                      💛
                    </span>

                    <div className="cat-reveal-pop relative z-10 overflow-visible">
                      <CatSvg
                        coat={activeBox.coat}
                        secretId={activeBox.secretId}
                        stage={1}
                        progressPercent={0}
                        animState="happy"
                        variantSeed={activeBox.id}
                        size={120}
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Revealed Cat Info */}
              {isCurrentBoxOpened && (() => {
                const coatMeta = getCatCoatMeta(activeBox.coat);
                const secretMeta = activeBox.secretId
                  ? SECRET_CAT_MAP[activeBox.secretId]
                  : undefined;
                return (
                  <div className="rounded-2xl bg-white dark:bg-[#1C2420] border border-[#E6E2D8] dark:border-white/10 p-3 text-center space-y-1.5 cat-reveal-pop">
                    <h4 className="text-base font-bold text-[#1A2620] dark:text-white">
                      {isEn
                        ? `Welcome ${activeBox.catName}!`
                        : `ยินดีต้อนรับ “${activeBox.catName}”!`}
                    </h4>
                    <p className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                      {secretMeta
                        ? isEn
                          ? `✨ Special · ${secretMeta.breedEn}`
                          : `✨ สายพันธุ์พิเศษ · ${secretMeta.breedTh}`
                        : isEn
                        ? `${coatMeta.breedEn} · ${DIMENSION_MAP[activeBox.dimension].labelEn}`
                        : `${coatMeta.breedTh} · มิติ${DIMENSION_MAP[activeBox.dimension].labelTh}`}
                    </p>
                    <p className="text-xs text-[#4B5850] dark:text-[#C5D1CA] leading-relaxed">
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

              {/* Final Complete Roster Strip once ALL boxes are opened */}
              {allBoxesOpened && (
                <div className="rounded-2xl bg-[#EAF4EE] dark:bg-[#1B2D23] border border-[#C6DFD0] dark:border-[#2F6B4F]/50 p-3 space-y-2 cat-reveal-pop">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#1E4734] dark:text-[#C5EBD4]">
                      {isEn
                        ? `All ${unboxingBoxes.length} cats ready to move in!`
                        : `เปิดครบแล้วทั้ง ${unboxingBoxes.length} ตัว พร้อมเข้าบ้านแมว!`}
                    </p>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-[11px] font-bold text-[#9A5212] dark:text-[#F4C47C] whitespace-nowrap">
                      🐟 +10 {isEn ? 'fish' : 'ปลา'}
                    </span>
                  </div>
                  <div
                    className={`grid gap-2 ${
                      unboxingBoxes.length === 1
                        ? 'grid-cols-1 max-w-[160px] mx-auto'
                        : unboxingBoxes.length === 3
                        ? 'grid-cols-3'
                        : 'grid-cols-2'
                    }`}
                  >
                    {unboxingBoxes.map((b) => (
                      <div
                        key={b.id}
                        className="flex flex-col items-center justify-center gap-0.5 rounded-xl bg-white/85 dark:bg-[#141B17]/85 border border-[#D4E6DA] dark:border-white/10 px-2.5 py-2 min-w-0"
                      >
                        <CatSvg
                          coat={b.coat}
                          secretId={b.secretId}
                          stage={1}
                          animState="happy"
                          variantSeed={b.id}
                          size={44}
                        />
                        <span className="text-[11px] font-bold text-[#1F2A24] dark:text-[#F4F6F3] leading-tight text-center truncate max-w-full">
                          {b.catName}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Compact Single-Row Horizontal Sticky Bottom Footer */}
        <div className="shrink-0 px-4 py-3 pb-safe border-t border-[#ECE7DC] dark:border-white/10 bg-[#FAF8F4]/95 dark:bg-[#171F1B]/95">
          <div className="flex items-center gap-2">
            {step > 1 && !(step === 4 && step4Phase === 'unboxing' && allBoxesOpened) && (
              <button
                type="button"
                onClick={handleBack}
                className="shrink-0 inline-flex items-center justify-center gap-1 rounded-2xl border border-[#DFDBD0] dark:border-white/15 bg-white dark:bg-[#1C2420] px-3 py-2.5 text-xs sm:text-sm font-bold text-[#49564E] dark:text-[#D5DFD9] hover:bg-[#F3EFE6] dark:hover:bg-white/10 transition-colors whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Back' : 'ย้อนกลับ'}</span>
              </button>
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={handleNext}
                disabled={
                  (step === 1 && supportAreas.length === 0) ||
                  (step === 2 && selectedDimensions.length === 0) ||
                  (step === 3 && selectedGoalObjects.length === 0)
                }
                className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#2F6B4F] hover:bg-[#255840] disabled:opacity-45 text-white px-4 py-2.5 text-xs sm:text-sm font-bold shadow-sm transition-colors whitespace-nowrap"
              >
                <span>
                  {step === 3
                    ? isEn
                      ? 'Summary'
                      : 'ดูสรุป'
                    : isEn
                    ? 'Next'
                    : 'ถัดไป'}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            ) : step4Phase === 'summary' ? (
              <button
                type="button"
                onClick={handleStartUnboxing}
                className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#2F6B4F] hover:bg-[#255840] text-white px-3.5 py-2.5 text-xs sm:text-sm font-bold shadow-md transition-colors whitespace-nowrap"
              >
                <Gift className="w-4 h-4 shrink-0" />
                <span>
                  {isEn
                    ? `Open ${totalWelcomeBoxes} ${totalWelcomeBoxes === 1 ? 'Box' : 'Boxes'}`
                    : `เปิดกล่อง (${totalWelcomeBoxes} กล่อง)`}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            ) : !isCurrentBoxOpened ? (
              <button
                type="button"
                onClick={handleOpenCurrentBox}
                className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#2F6B4F] hover:bg-[#255840] text-white px-4 py-2.5 text-xs sm:text-sm font-bold shadow-md transition-colors whitespace-nowrap"
              >
                <Gift className="w-4 h-4 shrink-0" />
                <span>
                  {isEn
                    ? `Open Box ${activeBoxIndex + 1}/${unboxingBoxes.length}`
                    : `เปิดกล่องที่ ${activeBoxIndex + 1}/${unboxingBoxes.length}`}
                </span>
              </button>
            ) : activeBoxIndex < unboxingBoxes.length - 1 ? (
              <button
                type="button"
                onClick={handleAdvanceNextBox}
                className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#2F6B4F] hover:bg-[#255840] text-white px-4 py-2.5 text-xs sm:text-sm font-bold shadow-md transition-colors whitespace-nowrap"
              >
                <span>
                  {isEn
                    ? `Next Box (${activeBoxIndex + 2}/${unboxingBoxes.length})`
                    : `เปิดกล่องถัดไป (${activeBoxIndex + 2}/${unboxingBoxes.length})`}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleEnterCatHouse}
                className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#2F6B4F] hover:bg-[#255840] text-white px-4 py-2.5 text-xs sm:text-sm font-bold shadow-md transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  {isDryRunReplay
                    ? isEn
                      ? 'Finish Preview'
                      : 'จบการดูตัวอย่าง'
                    : isEn
                    ? 'Enter Cat House'
                    : 'เข้าบ้านแมว'}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
