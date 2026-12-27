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
  Plus,
  Sparkles,
  Sun,
  Coffee,
  Wallet,
  X,
} from 'lucide-react';
import { DIMENSION_MAP, formatLocalDateKey, pickDiverseCatCoat } from '../data/dimensions';
import { getSisterAvatarUrl } from '../data/githubAssets';
import { getLogicalTodayDate } from '../utils/logicalDate';
import type { CloudUserProfile } from '../services/firebaseCloudSync';
import type {
  AppFontSize,
  AppLanguage,
  AverageSleepBand,
  CatCoat,
  Goal,
  LifeDimension,
  MorningRhythm,
  OnboardingLifestyleProfile,
} from '../types/journal';

export type OnboardingStartStage = 'language' | 'font' | 'tour' | 'goal';
export type OnboardingSessionMode = 'first_time' | 'replay';
export type OnboardingPreviewTab = 'dashboard' | 'goals' | 'planner' | 'garden';

type OnboardingStep = 1 | 2 | 3 | 4;

interface EasyGoalPreset {
  id: string;
  dimension: LifeDimension;
  titleTh: string;
  titleEn: string;
  actionTh: string;
  actionEn: string;
  dailyTarget: number;
  unitTh: string;
  unitEn: string;
  miniTh: string;
  miniEn: string;
  reminderTime: string;
  isCustom?: boolean;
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

const DIMENSION_CHOICES: DimensionChoice[] = [
  {
    id: 'mental',
    labelTh: 'พักใจและลดความเครียด',
    labelEn: 'Mind & Stress Relief',
    shortLabelTh: 'พักใจ',
    shortLabelEn: 'Mind & Calm',
    descTh: 'หายใจช้าๆ เช็กอารมณ์ ใจดีกับตัวเอง',
    descEn: 'Breathe, check in gently, calm your mind',
    Icon: Leaf,
  },
  {
    id: 'physical',
    labelTh: 'สุขภาพกายและการนอน',
    labelEn: 'Body & Sleep',
    shortLabelTh: 'สุขภาพกายและการนอน',
    shortLabelEn: 'Health & Sleep',
    descTh: 'ดื่มน้ำ ยืดเหยียด และพักผ่อนให้พอดี',
    descEn: 'Hydrate, stretch, and rest well',
    Icon: Heart,
  },
  {
    id: 'finance',
    labelTh: 'การเงินและออมเงิน',
    labelEn: 'Finance & Saving',
    shortLabelTh: 'การเงินและการออม',
    shortLabelEn: 'Finance & Saving',
    descTh: 'จดรายจ่าย ออมเบาๆ แบบไม่กดดัน',
    descEn: 'Track spending & gentle daily savings',
    Icon: Wallet,
  },
  {
    id: 'work',
    labelTh: 'งานและการจัดการ',
    labelEn: 'Work & Organization',
    shortLabelTh: 'งานและการจัดการ',
    shortLabelEn: 'Work & Focus',
    descTh: 'จัดลำดับงาน โฟกัสทีละอย่างแบบสบายๆ',
    descEn: 'Prioritize calmly, focus one step at a time',
    Icon: Briefcase,
  },
  {
    id: 'growth',
    labelTh: 'พัฒนาตัวเอง',
    labelEn: 'Personal Growth',
    shortLabelTh: 'พัฒนาตัวเอง',
    shortLabelEn: 'Personal Growth',
    descTh: 'อ่านหนังสือ เก็บไอเดีย เรียนรู้วันละนิด',
    descEn: 'Read a few pages & learn a little daily',
    Icon: BookOpen,
  },
  {
    id: 'relationships',
    labelTh: 'ความสัมพันธ์',
    labelEn: 'Relationships',
    shortLabelTh: 'ความสัมพันธ์',
    shortLabelEn: 'Relationships',
    descTh: 'ส่งข้อความหาคนสำคัญ เติมความอบอุ่นใจ',
    descEn: 'Stay warmly connected with loved ones',
    Icon: HeartHandshake,
  },
];

const EASY_GOALS_BY_DIMENSION: Record<LifeDimension, EasyGoalPreset[]> = {
  mental: [
    {
      id: 'easy-mental-breathe',
      dimension: 'mental',
      titleTh: 'หายใจลึกๆ 3 ครั้ง',
      titleEn: 'Take 3 deep breaths',
      actionTh: 'หยุดพักแล้วหายใจเข้า-ออกช้าๆ 3 รอบ',
      actionEn: 'Pause for 3 slow, calming breaths',
      dailyTarget: 1,
      unitTh: 'ครั้ง',
      unitEn: 'time',
      miniTh: 'หายใจออกยาวๆ 1 ครั้ง',
      miniEn: '1 slow exhale',
      reminderTime: '14:00',
    },
    {
      id: 'easy-mental-mood',
      dimension: 'mental',
      titleTh: 'เช็กอินอารมณ์ก่อนนอน',
      titleEn: 'Check in with my mood before bed',
      actionTh: 'แวะรับรู้ความรู้สึกของตัวเองก่อนนอน',
      actionEn: 'Notice how my heart feels tonight',
      dailyTarget: 1,
      unitTh: 'ครั้ง',
      unitEn: 'time',
      miniTh: 'เลือกอิโมจิอารมณ์ 1 อัน',
      miniEn: 'Tap 1 mood emoji',
      reminderTime: '21:00',
    },
    {
      id: 'easy-mental-gratitude',
      dimension: 'mental',
      titleTh: 'เขียนขอบคุณตัวเอง 1 เรื่อง',
      titleEn: 'Write 1 self-gratitude note',
      actionTh: 'ชื่นชมเรื่องเล็กๆ ที่ตัวเองทำได้ดีวันนี้',
      actionEn: 'Appreciate one small thing I did today',
      dailyTarget: 1,
      unitTh: 'เรื่อง',
      unitEn: 'note',
      miniTh: 'ยิ้มให้ตัวเองในใจ 1 ครั้ง',
      miniEn: 'Kind thought to myself',
      reminderTime: '21:30',
    },
  ],
  physical: [
    {
      id: 'easy-physical-water',
      dimension: 'physical',
      titleTh: 'ดื่มน้ำ 1 แก้วหลังตื่นนอน',
      titleEn: 'Drink 1 glass of water after waking',
      actionTh: 'ดื่มน้ำอุ่นหรือน้ำสะอาดหลังตื่นนอน',
      actionEn: 'Drink a glass of fresh water in the morning',
      dailyTarget: 1,
      unitTh: 'แก้ว',
      unitEn: 'glass',
      miniTh: 'จิบน้ำสะอาดสักครึ่งแก้ว',
      miniEn: 'Sip half a glass of water',
      reminderTime: '08:00',
    },
    {
      id: 'easy-physical-stretch',
      dimension: 'physical',
      titleTh: 'ยืดเหยียด 5 นาที',
      titleEn: 'Stretch gently for 5 minutes',
      actionTh: 'ยืดไหล่ คอ และหลังเบาๆ คลายความล้า',
      actionEn: 'Loosen shoulders, neck, and back',
      dailyTarget: 5,
      unitTh: 'นาที',
      unitEn: 'mins',
      miniTh: 'หมุนไหล่คลายเมื่อย 1 นาที',
      miniEn: '1-minute shoulder stretch',
      reminderTime: '18:30',
    },
    {
      id: 'easy-physical-sleep',
      dimension: 'physical',
      titleTh: 'เข้านอนก่อนเที่ยงคืน',
      titleEn: 'Go to bed before midnight',
      actionTh: 'วางมือถือและเตรียมตัวพักผ่อนก่อนเที่ยงคืน',
      actionEn: 'Put the phone down and rest before midnight',
      dailyTarget: 1,
      unitTh: 'ครั้ง',
      unitEn: 'night',
      miniTh: 'วางมือถือให้ห่างตัว 15 นาทีก่อนนอน',
      miniEn: 'Screen-free 15 mins before bed',
      reminderTime: '23:00',
    },
  ],
  finance: [
    {
      id: 'easy-finance-expense',
      dimension: 'finance',
      titleTh: 'จดรายจ่ายวันนี้',
      titleEn: "Log today's spending",
      actionTh: 'บันทึกรายจ่ายหลักๆ ของวันนี้ให้เห็นภาพ',
      actionEn: 'Jot down my main expenses today',
      dailyTarget: 1,
      unitTh: 'ครั้ง',
      unitEn: 'time',
      miniTh: 'จดรายจ่าย 1 รายการ',
      miniEn: 'Log 1 expense',
      reminderTime: '20:30',
    },
    {
      id: 'easy-finance-check-saving',
      dimension: 'finance',
      titleTh: 'เช็กยอดออมก่อนนอน',
      titleEn: 'Check my savings before bed',
      actionTh: 'แวะดูยอดเงินออมหรือแผนการเงินเบาๆ',
      actionEn: 'Take a calm peek at my savings balance',
      dailyTarget: 1,
      unitTh: 'ครั้ง',
      unitEn: 'time',
      miniTh: 'เปิดดูยอดคงเหลือ 10 วินาที',
      miniEn: '10-second balance check',
      reminderTime: '21:00',
    },
    {
      id: 'easy-finance-save20',
      dimension: 'finance',
      titleTh: 'ออมเงินเบาๆ วันละ 20 บาท',
      titleEn: 'Save a light 20 THB today',
      actionTh: 'หยอดกระปุกหรือโอนเก็บเล็กๆ วันละ 20 บาท',
      actionEn: 'Set aside a small easy amount today',
      dailyTarget: 20,
      unitTh: 'บาท',
      unitEn: 'THB',
      miniTh: 'ออมเหรียญติดกระเป๋า 5 บาท',
      miniEn: 'Save 5 THB',
      reminderTime: '19:30',
    },
  ],
  work: [
    {
      id: 'easy-work-bed',
      dimension: 'work',
      titleTh: 'เก็บที่นอนหลังตื่น',
      titleEn: 'Make my bed after waking up',
      actionTh: 'จัดผ้าห่มและหมอนให้เรียบร้อยรับวันใหม่',
      actionEn: 'Tidy the blanket and pillows to start fresh',
      dailyTarget: 1,
      unitTh: 'ครั้ง',
      unitEn: 'time',
      miniTh: 'พับผ้าห่มครึ่งหนึ่งก็โอเค',
      miniEn: 'Smooth the blanket',
      reminderTime: '08:30',
    },
    {
      id: 'easy-work-priority',
      dimension: 'work',
      titleTh: 'จัดลำดับงาน 1 อย่างของวันนี้',
      titleEn: "Pick 1 main priority for today",
      actionTh: 'เลือกงานสำคัญที่สุด 1 อย่างที่อยากทำวันนี้',
      actionEn: 'Choose the one task that matters most today',
      dailyTarget: 1,
      unitTh: 'อย่าง',
      unitEn: 'task',
      miniTh: 'จดชื่องานสำคัญที่สุด 1 บรรทัด',
      miniEn: 'Write 1 top task',
      reminderTime: '09:30',
    },
    {
      id: 'easy-work-focus15',
      dimension: 'work',
      titleTh: 'โฟกัสงานสำคัญ 15 นาที',
      titleEn: 'Focus on key work for 15 mins',
      actionTh: 'ตั้งใจทำงานตรงหน้าแบบไม่วอกแวก 15 นาที',
      actionEn: 'Spend 15 calm, distraction-free minutes',
      dailyTarget: 15,
      unitTh: 'นาที',
      unitEn: 'mins',
      miniTh: 'เริ่มเปิดไฟล์แล้วทำ 3 นาที',
      miniEn: 'Start for 3 mins',
      reminderTime: '10:30',
    },
  ],
  growth: [
    {
      id: 'easy-growth-read',
      dimension: 'growth',
      titleTh: 'อ่านหนังสือ 5 หน้า',
      titleEn: 'Read 5 pages of a book',
      actionTh: 'หยิบหนังสือที่ชอบมาอ่านเพลินๆ 5 หน้า',
      actionEn: 'Read 5 pages of something enjoyable',
      dailyTarget: 5,
      unitTh: 'หน้า',
      unitEn: 'pages',
      miniTh: 'อ่านแค่ 1 หน้าก็เก่งแล้ว',
      miniEn: 'Read just 1 page',
      reminderTime: '20:30',
    },
    {
      id: 'easy-growth-learn5',
      dimension: 'growth',
      titleTh: 'เรียนรู้เรื่องใหม่ 5 นาที',
      titleEn: 'Learn something new for 5 mins',
      actionTh: 'ฟังพอดแคสต์หรือฝึกทักษะเล็กๆ วันละ 5 นาที',
      actionEn: 'Listen to a clip or practice a tiny skill',
      dailyTarget: 5,
      unitTh: 'นาที',
      unitEn: 'mins',
      miniTh: 'จำคำศัพท์หรือความรู้ใหม่ 1 อย่าง',
      miniEn: 'Note 1 new takeaway',
      reminderTime: '19:00',
    },
    {
      id: 'easy-growth-idea',
      dimension: 'growth',
      titleTh: 'จดไอเดียสั้นๆ 1 ข้อ',
      titleEn: 'Jot down 1 quick idea',
      actionTh: 'บันทึกความคิดหรือแรงบันดาลใจเล็กๆ ของวันนี้',
      actionEn: 'Capture one thought or spark from today',
      dailyTarget: 1,
      unitTh: 'ข้อ',
      unitEn: 'idea',
      miniTh: 'จดคีย์เวิร์ดสั้นๆ 1 คำ',
      miniEn: 'Write 1 keyword',
      reminderTime: '21:00',
    },
  ],
  relationships: [
    {
      id: 'easy-rel-message',
      dimension: 'relationships',
      titleTh: 'ส่งข้อความทักทายคนที่รัก',
      titleEn: 'Send a warm message to a loved one',
      actionTh: 'ส่งข้อความหรือสติกเกอร์น่ารักๆ ทักทายคนสำคัญ',
      actionEn: 'Send a kind text or sticker to someone dear',
      dailyTarget: 1,
      unitTh: 'ครั้ง',
      unitEn: 'time',
      miniTh: 'ส่งสติกเกอร์ทักทาย 1 ตัว',
      miniEn: 'Send 1 warm sticker',
      reminderTime: '18:00',
    },
    {
      id: 'easy-rel-call',
      dimension: 'relationships',
      titleTh: 'คุยกับครอบครัวหรือเพื่อน 5 นาที',
      titleEn: 'Chat with family or a friend for 5 mins',
      actionTh: 'แวะถามไถ่สารทุกข์สุกดิบกับคนใกล้ตัว',
      actionEn: 'Check in warmly with someone close',
      dailyTarget: 5,
      unitTh: 'นาที',
      unitEn: 'mins',
      miniTh: 'ถามว่า “วันนี้เป็นไงบ้าง” 1 ประโยค',
      miniEn: 'Ask how their day went',
      reminderTime: '19:30',
    },
    {
      id: 'easy-rel-thanks',
      dimension: 'relationships',
      titleTh: 'ขอบคุณคนรอบตัว 1 ครั้ง',
      titleEn: 'Thank someone around me once',
      actionTh: 'พูดคำขอบคุณด้วยความจริงใจกับใครสักคนวันนี้',
      actionEn: 'Say a sincere thank-you to someone today',
      dailyTarget: 1,
      unitTh: 'ครั้ง',
      unitEn: 'time',
      miniTh: 'ส่งยิ้มขอบคุณให้ใครสักคน',
      miniEn: 'Share a warm grateful smile',
      reminderTime: '17:00',
    },
  ],
};

const MORNING_RHYTHM_OPTIONS: Array<{
  id: MorningRhythm;
  labelTh: string;
  labelEn: string;
  subTh: string;
  subEn: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'early_bird',
    labelTh: 'ตื่นเช้าพร้อมลุย',
    labelEn: 'Early bird & ready',
    subTh: 'มีไฟตั้งแต่เช้า ชอบเริ่มต้นไว',
    subEn: 'Bright morning energy',
    Icon: Sun,
  },
  {
    id: 'gentle_coffee',
    labelTh: 'ค่อยๆ ตื่นจิบกาแฟ',
    labelEn: 'Slow wake-up & coffee',
    subTh: 'ขอเวลาวอร์มใจช้าๆ ก่อนเริ่มวัน',
    subEn: 'Need a calm warm-up',
    Icon: Coffee,
  },
  {
    id: 'relaxed',
    labelTh: 'สบายๆ ตามใจ',
    labelEn: 'Relaxed, at my own pace',
    subTh: 'ไม่รีบเร่ง ไปตามจังหวะของตัวเอง',
    subEn: 'Unhurried & flexible flow',
    Icon: Leaf,
  },
];

const SLEEP_BAND_OPTIONS: Array<{
  id: AverageSleepBand;
  labelTh: string;
  labelEn: string;
  emoji: string;
}> = [
  { id: 'under_6', labelTh: 'น้อยกว่า 6 ชม.', labelEn: 'Under 6 hrs', emoji: '🌙' },
  { id: '6_to_8', labelTh: '6–8 ชม.', labelEn: '6–8 hrs', emoji: '😴' },
  { id: 'over_8', labelTh: '8 ชม. ขึ้นไป', labelEn: '8+ hrs', emoji: '✨' },
];

export interface OnboardingStarterGoalItem {
  goal: Omit<Goal, 'id' | 'createdAt' | 'currentProgress'>;
  catName?: string;
}

export interface OnboardingSavePayload {
  goals: OnboardingStarterGoalItem[];
  onboardingProfile: OnboardingLifestyleProfile;
  welcomeFishAmount: number;
  triggerFirstCatReveal: boolean;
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
  cloudUser = null,
  cloudSyncBusy = false,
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

  const [step, setStep] = useState<OnboardingStep>(1);
  const [nickname, setNickname] = useState(initialUserName);
  const [morningRhythm, setMorningRhythm] = useState<MorningRhythm>(
    initialOnboardingProfile?.morningRhythm || 'gentle_coffee'
  );
  const [sleepBand, setSleepBand] = useState<AverageSleepBand>(
    initialOnboardingProfile?.sleepBand || '6_to_8'
  );
  const [selectedDimensions, setSelectedDimensions] = useState<LifeDimension[]>(
    initialOnboardingProfile?.focusDimensions?.length
      ? initialOnboardingProfile.focusDimensions.slice(0, 2)
      : ['mental']
  );
  const [selectedGoalIds, setSelectedGoalIds] = useState<string[]>([
    EASY_GOALS_BY_DIMENSION.mental[0].id,
  ]);
  const [customGoals, setCustomGoals] = useState<EasyGoalPreset[]>([]);
  const [customGoalInput, setCustomGoalInput] = useState('');
  const [goalLimitHint, setGoalLimitHint] = useState(false);

  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const wasOpenRef = useRef(false);

  // Reset modal cleanly when newly opened
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setStep(1);
      setNickname(initialUserName || '');
      setMorningRhythm(initialOnboardingProfile?.morningRhythm || 'gentle_coffee');
      setSleepBand(initialOnboardingProfile?.sleepBand || '6_to_8');
      const initDims: LifeDimension[] = initialOnboardingProfile?.focusDimensions?.length
        ? initialOnboardingProfile.focusDimensions.slice(0, 2)
        : ['mental'];
      setSelectedDimensions(initDims);
      setCustomGoals([]);
      setCustomGoalInput('');
      setGoalLimitHint(false);
      const defaultGoal = EASY_GOALS_BY_DIMENSION[initDims[0]]?.[0];
      setSelectedGoalIds(defaultGoal ? [defaultGoal.id] : []);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, initialUserName, initialOnboardingProfile]);

  // Scroll card body back to top when switching steps
  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [step]);

  const availableEasyGoals = useMemo(() => {
    const dims = selectedDimensions.length > 0 ? selectedDimensions : (['mental'] as LifeDimension[]);
    const presetList = dims.flatMap((dim) => EASY_GOALS_BY_DIMENSION[dim] || []);
    return [...presetList, ...customGoals];
  }, [selectedDimensions, customGoals]);

  const selectedGoalObjects = useMemo(() => {
    const map = new Map<string, EasyGoalPreset>();
    availableEasyGoals.forEach((g) => map.set(g.id, g));
    return selectedGoalIds
      .map((id) => map.get(id))
      .filter((g): g is EasyGoalPreset => Boolean(g));
  }, [availableEasyGoals, selectedGoalIds]);

  const selectedDimensionSummary = useMemo(() => {
    const labels = selectedDimensions.map((dimId) => {
      const found = DIMENSION_CHOICES.find((d) => d.id === dimId);
      if (!found) return dimId;
      return isEn ? found.shortLabelEn : found.shortLabelTh;
    });
    if (labels.length === 0) {
      return isEn ? 'taking gentle care of yourself' : 'ดูแลตัวเองเบาๆ';
    }
    if (labels.length === 1) return labels[0];
    return isEn ? `${labels[0]} & ${labels[1]}` : `${labels[0]} และ ${labels[1]}`;
  }, [selectedDimensions, isEn]);

  if (!isOpen) return null;

  const sisterAvatarSrc = getSisterAvatarUrl({ isCelebrating: true });

  const handleToggleDimension = (dimId: LifeDimension) => {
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
      ...dims.flatMap((d) => (EASY_GOALS_BY_DIMENSION[d] || []).map((g) => g.id)),
      ...customGoals.map((g) => g.id),
    ]);
    setSelectedGoalIds((prev) => {
      const kept = prev.filter((id) => allowedIds.has(id));
      if (kept.length > 0) return kept.slice(0, 3);
      const fallback = EASY_GOALS_BY_DIMENSION[dims[0]]?.[0];
      return fallback ? [fallback.id] : [];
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
    const primaryDim = selectedDimensions[0] || 'mental';
    const id = `easy-custom-${Date.now()}`;
    const customItem: EasyGoalPreset = {
      id,
      dimension: primaryDim,
      titleTh: trimmed,
      titleEn: trimmed,
      actionTh: trimmed,
      actionEn: trimmed,
      dailyTarget: 1,
      unitTh: 'ครั้ง',
      unitEn: 'time',
      miniTh: `เริ่มทำ "${trimmed}" สัก 2 นาที`,
      miniEn: `Spend 2 gentle mins on "${trimmed}"`,
      reminderTime: '19:00',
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

  const buildCurrentProfile = (): OnboardingLifestyleProfile => ({
    morningRhythm,
    sleepBand,
    focusDimensions: selectedDimensions.slice(0, 2),
  });

  const handleNext = () => {
    if (step === 1) {
      if (onUpdateUserName && nickname.trim() !== (initialUserName || '').trim()) {
        onUpdateUserName(nickname.trim());
      }
      onSaveOnboardingProfile?.(buildCurrentProfile());
      setStep(2);
      return;
    }
    if (step === 2) {
      const dims = selectedDimensions.length > 0 ? selectedDimensions : (['mental'] as LifeDimension[]);
      syncSelectedGoalsToDimensions(dims);
      onSaveOnboardingProfile?.({
        morningRhythm,
        sleepBand,
        focusDimensions: dims.slice(0, 2),
      });
      setStep(3);
      return;
    }
    if (step === 3) {
      setStep(4);
    }
  };

  const handleBack = () => {
    setGoalLimitHint(false);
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

  const handleCompleteOnboarding = () => {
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

    const chosenList =
      selectedGoalObjects.length > 0
        ? selectedGoalObjects.slice(0, 3)
        : [EASY_GOALS_BY_DIMENSION[selectedDimensions[0] || 'mental'][0]];

    const usedCoats: CatCoat[] = [];
    const starterGoals: OnboardingStarterGoalItem[] = chosenList.map((item) => {
      const assignedCoat = pickDiverseCatCoat(item.dimension, usedCoats);
      usedCoats.push(assignedCoat);
      const actionText = isEn ? item.actionEn : item.actionTh;
      return {
        goal: {
          title: isEn ? item.titleEn : item.titleTh,
          dimension: item.dimension,
          horizon: 'month',
          actionPlanTitle: actionText,
          actionLabel: actionText,
          dailyTarget: item.dailyTarget,
          totalTarget: Math.max(30, item.dailyTarget * 30),
          unit: isEn ? item.unitEn : item.unitTh,
          miniHabitLabel: isEn ? item.miniEn : item.miniTh,
          reminderTime: item.reminderTime,
          targetDate: targetDateStr,
          frequency: 'daily',
          catCoat: assignedCoat,
          rewardUnitLabel: isEn ? 'fish' : 'ปลา',
        },
      };
    });

    onSaveStarterGoals({
      goals: starterGoals,
      onboardingProfile: profile,
      welcomeFishAmount: 10,
      triggerFirstCatReveal: true,
    });
    onFinishAll({ wasDryRunDemo: false, createdGoalsCount: starterGoals.length });
  };

  const displayName = nickname.trim();

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-5 bg-black/55 backdrop-blur-sm overflow-y-auto">
      <div
        className="relative my-auto w-full max-w-[460px] max-h-[90dvh] flex flex-col rounded-[28px] bg-[#FAF8F4] dark:bg-[#171F1B] border border-[#E6E2D8] dark:border-white/10 shadow-2xl overflow-hidden"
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
          {/* STEP 1: ทักทายและถามจังหวะชีวิต */}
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
                        ? 'Share your daily rhythm so I can cheer you on gently.'
                        : 'บอกจังหวะชีวิตของคุณนิดนึงนะ พี่สาวจะได้ส่งกำลังใจให้พอดีกับวันของคุณค่ะ'}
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

              {/* Question 1: Morning rhythm */}
              <div className="space-y-1.5">
                <p className="text-xs sm:text-sm font-bold text-[#1F2A24] dark:text-[#F4F6F3]">
                  {isEn ? '1. How do you usually start your morning?' : '1. ปกติคุณเริ่มต้นวันแบบไหน?'}
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {MORNING_RHYTHM_OPTIONS.map((opt) => {
                    const active = morningRhythm === opt.id;
                    const Icon = opt.Icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMorningRhythm(opt.id)}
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
                          <p className="text-xs sm:text-sm font-bold text-[#1F2A24] dark:text-[#F4F6F3] leading-tight">
                            {isEn ? opt.labelEn : opt.labelTh}
                          </p>
                          <p className="text-[11px] text-[#647068] dark:text-[#A4B2AA] leading-tight mt-0.5">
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

              {/* Question 2: Average sleep hours */}
              <div className="space-y-1.5">
                <p className="text-xs sm:text-sm font-bold text-[#1F2A24] dark:text-[#F4F6F3] flex items-center gap-1.5">
                  <Moon className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#86CEA6] shrink-0" />
                  <span>
                    {isEn
                      ? '2. Average sleep per night lately?'
                      : '2. ช่วงนี้คุณนอนเฉลี่ยคืนละกี่ชั่วโมง?'}
                  </span>
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {SLEEP_BAND_OPTIONS.map((opt) => {
                    const active = sleepBand === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSleepBand(opt.id)}
                        className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl border px-2 py-2.5 text-center transition-all ${
                          active
                            ? 'bg-[#EAF4EE] dark:bg-[#1C2F24] border-[#2F6B4F] dark:border-[#7AC49D] shadow-sm'
                            : 'bg-white dark:bg-[#1C2420] border-[#E6E2D8] dark:border-white/10 hover:border-[#2F6B4F]/40'
                        }`}
                      >
                        <span className="text-base leading-none">{opt.emoji}</span>
                        <span className="text-[11px] font-bold text-[#1F2A24] dark:text-[#F4F6F3] leading-tight">
                          {isEn ? opt.labelEn : opt.labelTh}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {sleepBand === 'under_6' && (
                  <p className="text-[11px] text-[#8A5A2B] dark:text-[#EBB986] bg-[#FCF6EA] dark:bg-[#241E16] border border-[#EBD8B7] dark:border-[#6A563B]/45 rounded-xl px-3 py-1.5 leading-snug">
                    {isEn
                      ? '💛 Got it! I will keep your daily tone extra soft and gentle whenever you are low on rest.'
                      : '💛 รับทราบค่ะ ช่วงนี้นอนน้อย พี่สาวจะปรับโทนดูแลแบบอ่อนโยน ไม่เร่งรีบให้นะคะ'}
                  </p>
                )}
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

          {/* STEP 2: เลือก “มิติชีวิต” ที่อยากโฟกัสตอนนี้ (1–2 มิติ) */}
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
                      ? 'Which areas would you like to focus on right now?'
                      : 'ช่วงนี้ใจคุณอยากให้พี่สาวช่วยดูแลเรื่องไหนเป็นพิเศษ?'}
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
                {DIMENSION_CHOICES.map((dim) => {
                  const active = selectedDimensions.includes(dim.id);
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
                        <p className="text-xs sm:text-sm font-bold text-[#1F2A24] dark:text-[#F4F6F3] leading-tight">
                          {isEn ? dim.labelEn : dim.labelTh}
                        </p>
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

          {/* STEP 3: เลือก “เป้าหมายจิ๋ว (Easy Goals)” เริ่มต้นทันที (1–3 ข้อ) */}
          {step === 3 && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-white dark:bg-[#1E2823] border border-[#E6E2D8] dark:border-white/10 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[#1F2A24] dark:text-[#F4F6F3] leading-snug">
                      {isEn
                        ? 'Pick 1–3 tiny Easy Goals to start'
                        : 'เลือก “เป้าหมายจิ๋ว” เริ่มต้นง่ายๆ 1–3 ข้อ'}
                    </h2>
                    <p className="text-[11px] text-[#626F67] dark:text-[#A8B6AE] mt-0.5 leading-snug">
                      {isEn
                        ? 'Tap (+) to add — each goal pairs with a companion cat 🐾'
                        : 'กดเลือก (+) ได้เลย เป้าหมายแต่ละข้อจะมีน้องแมวคู่ใจเติบโตไปพร้อมคุณ 🐾'}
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
                    ? 'Start with up to 3 tiny goals! Tap a selected card to swap.'
                    : 'เริ่มเบาๆ สูงสุด 3 ข้อก่อนนะ กดยกเลิกข้อที่เลือกไว้เพื่อสลับได้เลยค่ะ'}
                </div>
              )}

              {/* Dimension-grouped Easy Goal cards */}
              <div className="space-y-2.5">
                {selectedDimensions.map((dimId) => {
                  const dimChoice = DIMENSION_CHOICES.find((d) => d.id === dimId);
                  const dimMeta = DIMENSION_MAP[dimId];
                  const presets = EASY_GOALS_BY_DIMENSION[dimId] || [];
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
                                <p className="text-[11px] text-[#647068] dark:text-[#A4B2AA]">
                                  {isEn
                                    ? `Daily: ${goal.dailyTarget} ${goal.unitEn}`
                                    : `เป้าง่ายๆ วันละ ${goal.dailyTarget} ${goal.unitTh}`}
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

                {/* User-added custom easy goals */}
                {customGoals.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-[#4B5850] dark:text-[#B9C6BE]">
                      {isEn ? 'Your custom easy goal' : 'เป้าหมายที่คุณเพิ่มเอง'}
                    </p>
                    {customGoals.map((goal) => {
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
                          <span className="text-xs sm:text-sm font-bold text-[#1F2A24] dark:text-[#F4F6F3] truncate">
                            {goal.titleTh}
                          </span>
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

              {/* Optional compact custom easy goal input */}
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
                      isEn ? 'Add your own tiny goal (optional)...' : 'พิมพ์เป้าหมายจิ๋วเพิ่มเองได้นะ...'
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

          {/* STEP 4: การ์ดสรุปสไตล์พี่สาวใจดี + ปลดล็อกน้องแมวตัวแรก */}
          {step === 4 && (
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

                <div className="rounded-xl bg-white/90 dark:bg-[#141B17]/90 border border-[#E5E2D8] dark:border-white/10 p-3 space-y-1.5">
                  <p className="text-xs sm:text-sm text-[#26342D] dark:text-[#E8EFEA] leading-relaxed font-medium">
                    {isEn
                      ? `“Got it! Right now we will gently focus on ${selectedDimensionSummary}, one small step at a time. No rushing, no pressure — I will always be right here cheering for you.”`
                      : `“เข้าใจแล้วค่ะ ช่วงนี้เราเน้น ${selectedDimensionSummary} แบบค่อยๆ ไปทีละก้าวนะ ไม่ต้องรีบ ไม่ต้องกดดันตัวเอง พี่สาวจะอยู่คอยเชียร์อยู่ตรงนี้เสมอค่ะ”`}
                  </p>
                  {sleepBand === 'under_6' && (
                    <p className="text-[11px] text-[#8A5A2B] dark:text-[#EBB986] leading-snug pt-1.5 border-t border-[#F0ECE3] dark:border-white/10">
                      {isEn
                        ? '💛 Since you have been getting under 6 hours of sleep lately, I have switched your morning tone to extra-gentle energy care.'
                        : '💛 เห็นว่าช่วงนี้นอนน้อยกว่า 6 ชม. พี่สาวปรับโทนดูแลพลังใจแบบเบาๆ ให้คุณเป็นพิเศษแล้วนะคะ'}
                    </p>
                  )}
                </div>
              </div>

              {/* Chosen Starter Easy Goals Summary */}
              <div className="rounded-2xl bg-white dark:bg-[#1C2420] border border-[#E6E2D8] dark:border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#4B5850] dark:text-[#B9C6BE]">
                    {isEn
                      ? `Starter Easy Goals (${selectedGoalObjects.length})`
                      : `เป้าหมายจิ๋วเริ่มต้น (${selectedGoalObjects.length} ข้อ)`}
                  </p>
                  <span className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#86CEA6] whitespace-nowrap">
                    {isEn ? '1 goal = 1 cat' : '1 เป้าหมาย = 1 แมว'}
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
                        <span className="text-[11px] text-[#66736B] dark:text-[#A4B2AA] shrink-0 whitespace-nowrap">
                          {goal.dailyTarget} {isEn ? goal.unitEn : goal.unitTh}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Mystery First Cat Teaser Box (does not spoil breed!) */}
              <div className="rounded-2xl bg-[#EAF4EE] dark:bg-[#1B2D23] border border-[#C6DFD0] dark:border-[#2F6B4F]/50 p-3 flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#2F6B4F] text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Gift className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs sm:text-sm font-bold text-[#1E4734] dark:text-[#C5EBD4] leading-snug">
                    {isEn
                      ? 'Your first mystery cat is waiting! 🐾'
                      : 'มีกล่องของขวัญน้องแมวตัวแรกรออยู่! 🐾'}
                  </p>
                  <p className="text-[11px] text-[#3C6652] dark:text-[#9CC8B0] mt-0.5 leading-snug">
                    {isEn
                      ? 'Unbox your first cat in the Living Room with +10 welcome fish 🐟'
                      : 'เปิดกล่องเปิดตัวน้องแมวตัวแรกในบ้านแมว พร้อมรับปลาต้อนรับ +10 ตัว 🐟'}
                  </p>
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
        </div>

        {/* Compact Single-Row Horizontal Sticky Bottom Footer */}
        <div className="shrink-0 px-4 py-3 pb-safe border-t border-[#ECE7DC] dark:border-white/10 bg-[#FAF8F4]/95 dark:bg-[#171F1B]/95">
          <div className="flex items-center gap-2">
            {step > 1 && (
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
                  (step === 2 && selectedDimensions.length === 0) ||
                  (step === 3 && selectedGoalObjects.length === 0)
                }
                className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#2F6B4F] hover:bg-[#255840] disabled:opacity-45 text-white px-4 py-2.5 text-xs sm:text-sm font-bold shadow-sm transition-colors whitespace-nowrap"
              >
                <span className="truncate">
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
            ) : (
              <button
                type="button"
                onClick={handleCompleteOnboarding}
                className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[#2F6B4F] hover:bg-[#255840] text-white px-4 py-2.5 text-xs sm:text-sm font-bold shadow-md transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {isDryRunReplay
                    ? isEn
                      ? 'Finish Preview'
                      : 'จบการดูตัวอย่าง'
                    : isEn
                    ? 'Welcome Cat Home!'
                    : 'รับน้องแมวเข้าบ้าน!'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
