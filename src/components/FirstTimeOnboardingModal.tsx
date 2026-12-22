import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Fish,
  Heart,
  HeartHandshake,
  Leaf,
  Pencil,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  CAT_COATS,
  DIMENSION_MAP,
  formatLocalDateKey,
} from '../data/dimensions';
import { getSisterAvatarUrl } from '../data/githubAssets';
import { getLogicalTodayDate } from '../utils/logicalDate';
import { CatSvg } from './CatSvg';
import { normalizeAppFontSize } from './FirstTimeFontSizeModal';
import type { CloudUserProfile } from '../services/firebaseCloudSync';
import type {
  AppFontSize,
  AppLanguage,
  CatCoat,
  Goal,
  LifeDimension,
} from '../types/journal';

export type OnboardingStartStage = 'language' | 'font' | 'tour' | 'goal';
export type OnboardingSessionMode = 'first_time' | 'replay';
export type OnboardingPreviewTab = 'dashboard' | 'goals' | 'planner' | 'garden';

interface QuickGoalChip {
  id: string;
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
}

interface OnboardingDimensionOption {
  id: LifeDimension;
  labelTh: string;
  labelEn: string;
  placeholderTh: string;
  placeholderEn: string;
  Icon: React.ComponentType<{ className?: string }>;
  chips: [QuickGoalChip, QuickGoalChip, QuickGoalChip];
}

const ONBOARDING_DIMENSIONS: OnboardingDimensionOption[] = [
  {
    id: 'physical',
    labelTh: 'สุขภาพกาย',
    labelEn: 'Physical',
    placeholderTh: 'เช่น เดินวันละ 5,000 ก้าว, นอนก่อน 5 ทุ่ม...',
    placeholderEn: 'e.g. Walk 5,000 steps, sleep before 11 PM...',
    Icon: Heart,
    chips: [
      {
        id: 'phy-water',
        titleTh: 'ดื่มน้ำวันละ 8 แก้ว',
        titleEn: 'Drink 8 glasses of water daily',
        actionTh: 'ดื่มน้ำสะอาดระหว่างวัน',
        actionEn: 'Drink clean water through the day',
        dailyTarget: 8,
        unitTh: 'แก้ว',
        unitEn: 'glasses',
        miniTh: 'ดื่มน้ำ 1 แก้ว',
        miniEn: 'Drink 1 glass',
        reminderTime: '10:00',
      },
      {
        id: 'phy-walk',
        titleTh: 'เดินวันละ 5,000 ก้าว',
        titleEn: 'Walk 5,000 steps a day',
        actionTh: 'เดินขยับร่างกายเบาๆ',
        actionEn: 'Go for a gentle walk',
        dailyTarget: 5000,
        unitTh: 'ก้าว',
        unitEn: 'steps',
        miniTh: 'เดินยืดเส้น 5 นาที',
        miniEn: '5-minute walk',
        reminderTime: '17:30',
      },
      {
        id: 'phy-stretch',
        titleTh: 'ยืดเส้นก่อนนอน 10 นาที',
        titleEn: 'Stretch 10 mins before bed',
        actionTh: 'ยืดเหยียดคลายเมื่อยก่อนนอน',
        actionEn: 'Gentle bedtime stretching',
        dailyTarget: 10,
        unitTh: 'นาที',
        unitEn: 'mins',
        miniTh: 'ยืดไหล่เบาๆ 2 นาที',
        miniEn: '2-min shoulder stretch',
        reminderTime: '21:30',
      },
    ],
  },
  {
    id: 'mental',
    labelTh: 'สุขภาพใจ',
    labelEn: 'Mental',
    placeholderTh: 'เช่น พักใจวันละ 5 นาที, เขียนเรื่องดีๆ ก่อนนอน...',
    placeholderEn: 'e.g. 5-min quiet breath, nightly gratitude...',
    Icon: Leaf,
    chips: [
      {
        id: 'men-breathe',
        titleTh: 'พักใจหายใจลึกๆ วันละ 5 นาที',
        titleEn: 'Take 5 mindful minutes daily',
        actionTh: 'นั่งพักหายใจลึกๆ วางเรื่องกังวล',
        actionEn: 'Pause and breathe gently',
        dailyTarget: 5,
        unitTh: 'นาที',
        unitEn: 'mins',
        miniTh: 'หายใจลึกๆ 3 ครั้ง',
        miniEn: '3 deep breaths',
        reminderTime: '20:30',
      },
      {
        id: 'men-gratitude',
        titleTh: 'เขียนเรื่องดีๆ ก่อนนอน 1 อย่าง',
        titleEn: 'Write 1 good thing before bed',
        actionTh: 'จดบันทึกเรื่องเล็กๆ ที่ทำให้ยิ้มได้',
        actionEn: 'Note one small bright moment',
        dailyTarget: 1,
        unitTh: 'เรื่อง',
        unitEn: 'note',
        miniTh: 'นึกถึงเรื่องดีๆ 1 อย่าง',
        miniEn: 'Think of 1 nice thing',
        reminderTime: '21:30',
      },
      {
        id: 'men-unplug',
        titleTh: 'วางมือถือก่อนนอน 30 นาที',
        titleEn: 'Screen-free 30 mins before bed',
        actionTh: 'พักสายตาจากหน้าจอก่อนเข้านอน',
        actionEn: 'Rest eyes away from screens',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'session',
        miniTh: 'วางมือถือ 10 นาทีก่อนหลับ',
        miniEn: '10 mins screen-free',
        reminderTime: '22:00',
      },
    ],
  },
  {
    id: 'finance',
    labelTh: 'การเงิน',
    labelEn: 'Finance',
    placeholderTh: 'เช่น ออมเงินวันละ 50 บาท, จดรายรับ-รายจ่าย...',
    placeholderEn: 'e.g. Save daily, track spending...',
    Icon: Wallet,
    chips: [
      {
        id: 'fin-track',
        titleTh: 'จดรายรับ-รายจ่ายทุกวัน',
        titleEn: 'Log daily income & expenses',
        actionTh: 'บันทึกรายจ่ายสั้นๆ ประจำวัน',
        actionEn: 'Quickly jot down daily spending',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'log',
        miniTh: 'จดรายจ่ายหลัก 1 รายการ',
        miniEn: 'Log 1 main expense',
        reminderTime: '20:00',
      },
      {
        id: 'fin-save',
        titleTh: 'ออมเงินวันละ 50 บาท',
        titleEn: 'Save 50 THB every day',
        actionTh: 'หยอดกระปุกหรือโอนเข้าบัญชีออม',
        actionEn: 'Set aside daily savings',
        dailyTarget: 50,
        unitTh: 'บาท',
        unitEn: 'THB',
        miniTh: 'ออมแบงก์ย่อย 20 บาท',
        miniEn: 'Save a small note',
        reminderTime: '19:30',
      },
      {
        id: 'fin-coffee',
        titleTh: 'ชงเครื่องดื่มเองลดค่าใช้จ่าย',
        titleEn: 'Brew drinks at home to save',
        actionTh: 'ชงกาแฟหรือชาทานเองวันนี้',
        actionEn: 'Make coffee or tea at home',
        dailyTarget: 1,
        unitTh: 'แก้ว',
        unitEn: 'cup',
        miniTh: 'เลือกเมนูประหยัด 1 มื้อ',
        miniEn: 'Choose 1 budget drink',
        reminderTime: '08:30',
      },
    ],
  },
  {
    id: 'work',
    labelTh: 'การงาน',
    labelEn: 'Work',
    placeholderTh: 'เช่น โฟกัสงานสำคัญ 30 นาที, จัดแผนงานเช้า...',
    placeholderEn: 'e.g. 30-min deep focus, plan top tasks...',
    Icon: Briefcase,
    chips: [
      {
        id: 'wrk-focus',
        titleTh: 'โฟกัสงานสำคัญวันละ 30 นาที',
        titleEn: '30 mins deep focus on key work',
        actionTh: 'ปิดการแจ้งเตือนแล้วลุยงานสำคัญ',
        actionEn: 'Silence distractions for key work',
        dailyTarget: 30,
        unitTh: 'นาที',
        unitEn: 'mins',
        miniTh: 'โฟกัสสั้นๆ 10 นาที',
        miniEn: '10-min focus sprint',
        reminderTime: '09:30',
      },
      {
        id: 'wrk-plan',
        titleTh: 'จัดลำดับงาน 3 อย่างก่อนเริ่มวัน',
        titleEn: 'List top 3 priorities each morning',
        actionTh: 'เลือกงานสำคัญที่สุดของวันนี้',
        actionEn: 'Pick today’s top priorities',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'plan',
        miniTh: 'เลือกงานสำคัญ 1 ชิ้น',
        miniEn: 'Pick 1 main task',
        reminderTime: '08:45',
      },
      {
        id: 'wrk-clear',
        titleTh: 'เคลียร์งานค้างให้จบวันละ 1 ชิ้น',
        titleEn: 'Finish 1 pending task a day',
        actionTh: 'สะสางงานที่ค้างอยู่ทีละชิ้น',
        actionEn: 'Close one lingering task',
        dailyTarget: 1,
        unitTh: 'ชิ้น',
        unitEn: 'task',
        miniTh: 'เปิดไฟล์เริ่มทำ 5 นาที',
        miniEn: 'Start for 5 minutes',
        reminderTime: '14:00',
      },
    ],
  },
  {
    id: 'growth',
    labelTh: 'พัฒนาตัวเอง',
    labelEn: 'Self-Growth',
    placeholderTh: 'เช่น อ่านหนังสือวันละ 10 หน้า, ฝึกภาษา 15 นาที...',
    placeholderEn: 'e.g. Read 10 pages, practice language 15 mins...',
    Icon: BookOpen,
    chips: [
      {
        id: 'grw-read',
        titleTh: 'อ่านหนังสือวันละ 10 หน้า',
        titleEn: 'Read 10 pages every day',
        actionTh: 'เปิดหนังสือเล่มโปรดอ่านสบายๆ',
        actionEn: 'Enjoy a quiet reading session',
        dailyTarget: 10,
        unitTh: 'หน้า',
        unitEn: 'pages',
        miniTh: 'อ่านอย่างน้อย 2 หน้า',
        miniEn: 'Read 2 pages',
        reminderTime: '21:00',
      },
      {
        id: 'grw-lang',
        titleTh: 'ฝึกภาษาวันละ 15 นาที',
        titleEn: 'Practice a language 15 mins/day',
        actionTh: 'ท่องศัพท์หรือฟังพอดแคสต์ภาษา',
        actionEn: 'Vocabulary or listening practice',
        dailyTarget: 15,
        unitTh: 'นาที',
        unitEn: 'mins',
        miniTh: 'จำคำศัพท์ใหม่ 3 คำ',
        miniEn: 'Learn 3 new words',
        reminderTime: '19:00',
      },
      {
        id: 'grw-learn',
        titleTh: 'จดสรุปสิ่งที่เรียนรู้วันนี้ 1 ข้อ',
        titleEn: 'Note 1 takeaway learned today',
        actionTh: 'ทบทวนความรู้ใหม่ที่ได้วันนี้',
        actionEn: 'Capture one useful insight',
        dailyTarget: 1,
        unitTh: 'ข้อ',
        unitEn: 'note',
        miniTh: 'จด 1 ประโยคสั้นๆ',
        miniEn: 'Write 1 short line',
        reminderTime: '20:30',
      },
    ],
  },
  {
    id: 'relationships',
    labelTh: 'ความสัมพันธ์',
    labelEn: 'Relationships',
    placeholderTh: 'เช่น ทักทายคนที่รัก, กินข้าวกับครอบครัว...',
    placeholderEn: 'e.g. Message a loved one, quality family time...',
    Icon: HeartHandshake,
    chips: [
      {
        id: 'rel-check',
        titleTh: 'ส่งข้อความทักทายคนที่รัก',
        titleEn: 'Send a warm message to a loved one',
        actionTh: 'ส่งข้อความถามไถ่ด้วยความห่วงใย',
        actionEn: 'Check in with someone you care about',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'message',
        miniTh: 'ส่งสติกเกอร์ทักทาย 1 ครั้ง',
        miniEn: 'Send a quick hello',
        reminderTime: '18:30',
      },
      {
        id: 'rel-family',
        titleTh: 'คุยกับครอบครัวแบบไม่จับมือถือ',
        titleEn: 'Phone-free chat with family',
        actionTh: 'ใช้เวลาพูดคุยกันอย่างตั้งใจ',
        actionEn: 'Enjoy present conversation',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'chat',
        miniTh: 'ถามไถ่สารทุกข์สุกดิบ 5 นาที',
        miniEn: '5-minute catch-up',
        reminderTime: '19:30',
      },
      {
        id: 'rel-thanks',
        titleTh: 'เอ่ยคำขอบคุณคนรอบข้างวันละครั้ง',
        titleEn: 'Thank someone warmly once a day',
        actionTh: 'กล่าวขอบคุณจากใจในเรื่องเล็กๆ',
        actionEn: 'Share genuine appreciation',
        dailyTarget: 1,
        unitTh: 'ครั้ง',
        unitEn: 'time',
        miniTh: 'ยิ้มและพูดขอบคุณ 1 ครั้ง',
        miniEn: 'Say thank you once',
        reminderTime: '18:00',
      },
    ],
  },
];

interface FirstTimeOnboardingModalProps {
  isOpen: boolean;
  language: AppLanguage;
  fontSize?: AppFontSize;
  initialStage?: OnboardingStartStage;
  sessionMode?: OnboardingSessionMode;
  hasExistingGoals?: boolean;
  initialUserName?: string;
  cloudUser?: CloudUserProfile | null;
  cloudSyncBusy?: boolean;
  isPro?: boolean;
  onSignInCloud?: () => Promise<void> | void;
  onSelectLanguage?: (lang: AppLanguage) => void;
  onSelectFontSize?: (size: AppFontSize) => void;
  onConfirmFontSize?: (size: AppFontSize) => void;
  onUpdateUserName?: (name: string) => void;
  onSaveFirstGoal: (payload: {
    goal: Omit<Goal, 'id' | 'createdAt' | 'currentProgress'>;
    catName: string;
    initialAmount: number;
    fedFirstMeal: boolean;
    welcomeFishAmount?: number;
  }) => void;
  onFinishAll: (info?: { wasDryRunDemo?: boolean }) => void;
  onSkip: () => void;
  onPreviewTab?: (tab: OnboardingPreviewTab) => void;
}

export const FirstTimeOnboardingModal: React.FC<FirstTimeOnboardingModalProps> = ({
  isOpen,
  language,
  fontSize = 'normal',
  sessionMode = 'first_time',
  hasExistingGoals = false,
  initialUserName = '',
  cloudUser = null,
  cloudSyncBusy = false,
  onSignInCloud,
  onSelectLanguage,
  onUpdateUserName,
  onSaveFirstGoal,
  onFinishAll,
  onSkip,
}) => {
  const isEn = language === 'en';
  const isSeniorMode = normalizeAppFontSize(fontSize) === 'elderly';
  const isReplayMode = sessionMode === 'replay';
  const isDryRunDemo = isReplayMode && hasExistingGoals;

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [nickname, setNickname] = useState(initialUserName);
  const [selectedDimension, setSelectedDimension] = useState<LifeDimension>('mental');
  const [goalTitle, setGoalTitle] = useState('');
  const [selectedChipId, setSelectedChipId] = useState<string | null>(null);
  const [lockedCoat, setLockedCoat] = useState<CatCoat | null>(null);
  const [catNameInput, setCatNameInput] = useState('');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setNickname(initialUserName || '');
    setSelectedDimension('mental');
    setGoalTitle('');
    setSelectedChipId(null);
    setLockedCoat(null);
    setCatNameInput('');
  }, [isOpen, initialUserName]);

  useEffect(() => {
    if (!isOpen) return;
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, [step, isOpen]);

  if (!isOpen) return null;

  const activeDimOption =
    ONBOARDING_DIMENSIONS.find((d) => d.id === selectedDimension) || ONBOARDING_DIMENSIONS[0];
  const activeChip = selectedChipId
    ? activeDimOption.chips.find((c) => c.id === selectedChipId) || null
    : null;

  // Canonical breed for the selected life dimension (locked once revealed on Step 3)
  const matchedCoat: CatCoat = lockedCoat ?? DIMENSION_MAP[selectedDimension].defaultCatCoat;
  const matchedCoatMeta = CAT_COATS[matchedCoat];
  const defaultCatName = isEn ? matchedCoatMeta.defaultNameEn : matchedCoatMeta.defaultNameTh;
  const trimmedGoalTitle = goalTitle.trim();
  const effectiveCatName = catNameInput.trim() || defaultCatName;
  const displayCatWithPrefix = isEn
    ? effectiveCatName
    : effectiveCatName.startsWith('น้อง')
    ? effectiveCatName
    : `น้อง${effectiveCatName}`;

  const handleSaveNicknameIfProvided = () => {
    const trimmed = nickname.trim();
    if (trimmed && onUpdateUserName && !isDryRunDemo) {
      onUpdateUserName(trimmed);
    }
  };

  const handleSelectDimension = (dimId: LifeDimension) => {
    if (dimId === selectedDimension) return;
    setSelectedDimension(dimId);
    // If current title came from a chip of another dimension, reset cleanly so user chooses fresh
    if (selectedChipId) {
      setGoalTitle('');
      setSelectedChipId(null);
    }
  };

  const handlePickQuickChip = (chip: QuickGoalChip) => {
    setSelectedChipId(chip.id);
    setGoalTitle(isEn ? chip.titleEn : chip.titleTh);
  };

  const handleProceedToReveal = () => {
    if (!trimmedGoalTitle) return;
    // Lock in the first companion breed upon reveal so it can never be re-rolled or peeked
    const nextCoat = lockedCoat ?? DIMENSION_MAP[selectedDimension].defaultCatCoat;
    if (!lockedCoat) {
      setLockedCoat(nextCoat);
      const nextMeta = CAT_COATS[nextCoat];
      setCatNameInput(isEn ? nextMeta.defaultNameEn : nextMeta.defaultNameTh);
    }
    setStep(3);
  };

  const handleConfirmAdoptAndEnter = () => {
    handleSaveNicknameIfProvided();

    if (!isDryRunDemo && trimmedGoalTitle) {
      const todayDate = getLogicalTodayDate();
      const targetDateObj = new Date(todayDate);
      targetDateObj.setDate(targetDateObj.getDate() + 30);
      const targetDate = formatLocalDateKey(targetDateObj);

      const dailyTarget = activeChip ? activeChip.dailyTarget : 1;
      const unit = activeChip
        ? isEn
          ? activeChip.unitEn
          : activeChip.unitTh
        : isEn
        ? 'time'
        : 'ครั้ง';
      const actionPlanTitle = activeChip
        ? isEn
          ? activeChip.actionEn
          : activeChip.actionTh
        : trimmedGoalTitle;
      const miniHabitLabel = activeChip
        ? isEn
          ? activeChip.miniEn
          : activeChip.miniTh
        : isEn
        ? `Small step: ${trimmedGoalTitle}`
        : `ทำเบาๆ: ${trimmedGoalTitle}`;
      const reminderTime = activeChip ? activeChip.reminderTime : '20:00';

      onSaveFirstGoal({
        goal: {
          title: trimmedGoalTitle,
          dimension: matchedCoatMeta.dimension,
          horizon: 'month',
          catCoat: matchedCoat,
          actionPlanTitle,
          trackingMode: 'periodic',
          frequency: 'daily',
          dailyTarget,
          unit,
          targetDate,
          totalTarget: dailyTarget * 30,
          rewardUnitLabel: isEn
            ? `Complete ${dailyTarget} ${unit}/day to earn fish for ${effectiveCatName}`
            : `ทำครบ ${dailyTarget.toLocaleString('th-TH')} ${unit}/วัน รับปลามาป้อน${displayCatWithPrefix}`,
          reminderPeriods: ['evening'],
          reminderTime,
          miniHabitLabel,
        },
        catName: effectiveCatName,
        initialAmount: 0,
        fedFirstMeal: false,
        welcomeFishAmount: 10,
      });
    }

    onFinishAll({ wasDryRunDemo: isDryRunDemo });
  };

  const handleSkipAll = () => {
    handleSaveNicknameIfProvided();
    onSkip();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Welcome to Cattery Journal' : 'ยินดีต้อนรับสู่ Cattery Journal'}
      className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-[#101714]/60 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-md max-h-[90dvh] flex flex-col rounded-3xl bg-[#FAF8F4] dark:bg-[#17211C] border border-black/10 dark:border-white/12 shadow-2xl">
        {/* Sticky Top Header (shrink-0): 3-Step Progress + Language Switch + Always-Visible Skip */}
        <div
          data-no-elderly-wrap="true"
          className="shrink-0 flex items-center justify-between gap-2 px-4 pt-3.5 pb-2.5 border-b border-black/6 dark:border-white/8 rounded-t-3xl bg-[#FAF8F4] dark:bg-[#17211C]"
        >
          <div data-no-elderly-wrap="true" className="flex items-center gap-2 shrink-0">
            <div
              data-no-elderly-wrap="true"
              className="flex items-center gap-1.5"
              aria-label={`Step ${step} of 3`}
            >
              {[1, 2, 3].map((idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    step === idx
                      ? 'w-6 bg-[var(--accent)]'
                      : step > idx
                      ? 'w-2.5 bg-[var(--accent)]/50'
                      : 'w-2.5 bg-black/12 dark:bg-white/15'
                  }`}
                />
              ))}
            </div>
            <span className="text-[11px] font-mono-num font-semibold text-[#5E6B63] dark:text-[#98A69D]">
              {step}/3
            </span>
          </div>

          <div data-no-elderly-wrap="true" className="flex items-center gap-1.5 shrink-0">
            {onSelectLanguage && (
              <button
                type="button"
                data-elderly-compact="true"
                onClick={() => onSelectLanguage(isEn ? 'th' : 'en')}
                className="min-h-[36px] px-2.5 rounded-xl bg-white/80 dark:bg-white/5 border border-black/8 dark:border-white/12 text-[11px] font-semibold text-[#5E6B63] dark:text-[#C5D1CA] hover:border-[var(--accent)] transition-colors whitespace-nowrap shrink-0"
              >
                {isEn ? 'ไทย' : 'EN'}
              </button>
            )}
            <button
              type="button"
              data-elderly-compact="true"
              onClick={handleSkipAll}
              className="min-h-[36px] px-3 rounded-xl text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/8 transition-colors whitespace-nowrap shrink-0"
            >
              {isEn ? 'Skip' : 'ข้าม'}
            </button>
          </div>
        </div>

        {/* Scrollable Middle Body (flex-1 overflow-y-auto overscroll-contain min-h-0) */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto overscroll-contain min-h-0 px-4 py-3"
        >
          {/* STEP 1/3: Meet Daily Sister + Nickname */}
          {step === 1 && (
            <div className={`${isSeniorMode ? 'space-y-3.5' : 'space-y-4'} text-center`}>
              <div className="flex flex-col items-center gap-2.5 pt-0.5">
                <div className="relative">
                  {!avatarFailed ? (
                    <img
                      src={getSisterAvatarUrl({ isCelebrating: true })}
                      alt={isEn ? 'Daily Sister' : 'พี่สาวประจำวัน'}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className={`${
                        isSeniorMode ? 'w-20 h-20' : 'w-24 h-24'
                      } rounded-3xl object-cover border-4 border-white dark:border-[#1E2B24] shadow-md`}
                    />
                  ) : (
                    <div
                      className={`${
                        isSeniorMode ? 'w-20 h-20' : 'w-24 h-24'
                      } rounded-3xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center text-3xl border-4 border-white dark:border-[#1E2B24] shadow-md`}
                    >
                      🌿
                    </div>
                  )}
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-full bg-[#EEF7F1] dark:bg-[#13221A] border border-[var(--accent-border)] flex items-center justify-center text-sm shadow-xs"
                  >
                    🐾
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="text-xs font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)]">
                    {isEn ? 'Daily Sister' : 'พี่สาวประจำวัน'}
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-[#1A2620] dark:text-white leading-snug text-balance">
                    {isEn ? 'Welcome to Cattery Journal' : 'ยินดีต้อนรับสู่บ้านแมวของเรานะ'}
                  </h2>
                  <p className="text-sm text-[#324039] dark:text-[#D1DDD6] leading-relaxed max-w-sm mx-auto">
                    {isEn
                      ? 'I’m your Daily Sister — here to keep you gentle company as you care for yourself and your cats.'
                      : 'พี่คือพี่สาวประจำวัน จะคอยอยู่เป็นเพื่อนดูแลใจ จดบันทึก และค่อยๆ ก้าวไปด้วยกันแบบไม่กดดันนะ'}
                  </p>
                </div>
              </div>

              <div className="text-left space-y-1.5 bg-white dark:bg-[#101714] rounded-2xl border border-black/8 dark:border-white/10 p-3.5">
                <label
                  htmlFor="onboarding-nickname-input"
                  className="block text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]"
                >
                  {isEn ? 'What should I call you? (Optional)' : 'ให้พี่เรียกชื่อเล่นว่าอะไรดีคะ? (ไม่บังคับ)'}
                </label>
                <input
                  id="onboarding-nickname-input"
                  type="text"
                  maxLength={32}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveNicknameIfProvided();
                      setStep(2);
                    }
                  }}
                  placeholder={isEn ? 'e.g. Mind, Alex, Beam...' : 'เช่น มายด์, น้ำหวาน, บีม...'}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#17211C] border border-black/10 dark:border-white/15 text-sm text-[#1A2620] dark:text-white focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            </div>
          )}

          {/* STEP 2/3: Set Your First Goal (Zero Cat Breed Spoilers!) */}
          {step === 2 && (
            <div className="space-y-3.5">
              <div className="text-center space-y-1">
                <h2 className="text-lg font-bold text-[#1A2620] dark:text-white text-balance leading-snug">
                  {isEn ? 'Set your very first goal' : 'ตั้งเป้าหมายแรกของคุณ'}
                </h2>
                <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                  {isEn
                    ? 'Choose one area you’d like to care for first — a special companion will arrive for it next.'
                    : 'เลือกมิติชีวิตที่อยากเริ่มดูแลก่อน แล้วเดี๋ยวจะมีเพื่อนตัวน้อยเดินเข้ามาดูแลเป้าหมายนี้โดยเฉพาะนะ'}
                </p>
              </div>

              {/* 6 Life Dimension Selector (grid-cols-2 in Senior 22px Mode, grid-cols-3 in normal mode) */}
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                  {isEn ? '1. Pick a life area' : '1. เลือกมิติชีวิตที่อยากเริ่มต้น'}
                </div>
                <div className={`grid ${isSeniorMode ? 'grid-cols-2' : 'grid-cols-3'} gap-2`}>
                  {ONBOARDING_DIMENSIONS.map((dim) => {
                    const isSelected = selectedDimension === dim.id;
                    const Icon = dim.Icon;
                    return (
                      <button
                        key={dim.id}
                        type="button"
                        onClick={() => handleSelectDimension(dim.id)}
                        className={`min-h-[52px] px-2.5 py-2 rounded-2xl border text-center flex flex-col items-center justify-center gap-1 transition-all active:scale-[0.98] ${
                          isSelected
                            ? 'bg-[#EEF7F1] dark:bg-[#13251B] border-[var(--accent)] text-[#1A2620] dark:text-white shadow-2xs'
                            : 'bg-white dark:bg-[#101714] border-black/8 dark:border-white/10 text-[#5E6B63] dark:text-[#A5B4AC] hover:border-[var(--accent-border)]'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isSelected
                              ? 'text-[var(--accent)] dark:text-[var(--accent-dark-text)]'
                              : 'text-[#5E6B63] dark:text-[#8E9E95]'
                          }`}
                        />
                        <span className="text-xs font-semibold leading-snug whitespace-normal break-words text-center w-full">
                          {isEn ? dim.labelEn : dim.labelTh}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Goal Title Input + 3 Dynamic Quick Chips */}
              <div className="space-y-2.5 bg-white dark:bg-[#101714] rounded-2xl border border-black/8 dark:border-white/10 p-3.5">
                <label
                  htmlFor="onboarding-first-goal-input"
                  className="block text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]"
                >
                  {isEn ? '2. Name your first goal' : '2. ตั้งชื่อเป้าหมายแรกของคุณ'}
                </label>
                <input
                  id="onboarding-first-goal-input"
                  type="text"
                  maxLength={60}
                  value={goalTitle}
                  onChange={(e) => {
                    setGoalTitle(e.target.value);
                    setSelectedChipId(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && trimmedGoalTitle) {
                      e.preventDefault();
                      handleProceedToReveal();
                    }
                  }}
                  placeholder={isEn ? activeDimOption.placeholderEn : activeDimOption.placeholderTh}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#17211C] border border-black/10 dark:border-white/15 text-sm text-[#1A2620] dark:text-white focus:outline-none focus:border-[var(--accent)]"
                />

                <div className="space-y-1.5 pt-0.5">
                  <div className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Or tap a quick idea:' : 'หรือแตะเลือกจากไอเดียแนะนำ:'}
                  </div>
                  <div className="flex flex-col gap-2">
                    {activeDimOption.chips.map((chip) => {
                      const chipLabel = isEn ? chip.titleEn : chip.titleTh;
                      const isActive =
                        selectedChipId === chip.id || trimmedGoalTitle === chipLabel;
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          data-no-elderly-wrap="true"
                          onClick={() => handlePickQuickChip(chip)}
                          className={`w-full min-h-[44px] px-3 py-2.5 rounded-xl border text-left text-xs font-medium transition-all active:scale-[0.99] flex items-center justify-between gap-2.5 ${
                            isActive
                              ? 'bg-[#EEF7F1] dark:bg-[#13251B] border-[var(--accent)] text-[#1A2620] dark:text-white font-semibold'
                              : 'bg-[#FAF8F4] dark:bg-[#17211C] border-black/8 dark:border-white/10 text-[#324039] dark:text-[#D1DDD6] hover:border-[var(--accent-border)]'
                          }`}
                        >
                          <span className="flex-1 min-w-0 whitespace-normal break-words leading-snug text-left">
                            {chipLabel}
                          </span>
                          <span className="text-[11px] font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0 whitespace-nowrap px-2 py-0.5 rounded-lg bg-[var(--accent)]/10">
                            {isActive ? (isEn ? 'Selected' : 'เลือกแล้ว') : (isEn ? 'Use' : 'เลือก')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3/3: Surprise Companion Cat Reveal Matched to Goal Dimension + Welcome Fish */}
          {step === 3 && (
            <div className="space-y-2.5 text-center">
              <div className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)]">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isEn ? 'A new companion arrived!' : 'มีน้องแมวเดินเข้ามาหาคุณแล้ว!'}
                </span>
              </div>

              {/* Compact Warm Reveal Card */}
              <div className="rounded-3xl bg-white dark:bg-[#101714] border border-[var(--accent-border)] p-3.5 sm:p-4 space-y-2.5 shadow-sm">
                <div
                  className={`mx-auto ${
                    isSeniorMode ? 'w-22 h-22' : 'w-24 h-24'
                  } rounded-3xl bujo-dots bg-[#EEF7F1] dark:bg-[#13251B] border border-[var(--accent-border)] flex items-center justify-center`}
                >
                  <CatSvg
                    coat={matchedCoat}
                    size={isSeniorMode ? 84 : 92}
                    animState="happy"
                  />
                </div>

                {/* Show breed name only — keep dimension lore hidden to discover in the Breed Book */}
                <div className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? matchedCoatMeta.breedEn : matchedCoatMeta.breedTh}
                </div>

                <h2 className="text-base sm:text-lg font-bold text-[#1A2620] dark:text-white leading-snug text-balance">
                  {isEn
                    ? `${displayCatWithPrefix} walked in to care for your goal '${trimmedGoalTitle}'!`
                    : `${displayCatWithPrefix} เดินเข้ามาดูแลเป้าหมาย '${trimmedGoalTitle}' โดยเฉพาะ!`}
                </h2>

                {/* Editable Cat Name Input */}
                <div className="text-left space-y-1 pt-0.5">
                  <label
                    htmlFor="onboarding-cat-name-input"
                    className="flex items-center gap-1.5 text-xs font-semibold text-[#5E6B63] dark:text-[#A5B4AC]"
                  >
                    <Pencil className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {isEn ? 'Rename your companion (optional)' : 'เปลี่ยนชื่อน้องแมวได้ตามใจชอบ'}
                    </span>
                  </label>
                  <input
                    id="onboarding-cat-name-input"
                    type="text"
                    maxLength={24}
                    value={catNameInput}
                    onChange={(e) => setCatNameInput(e.target.value)}
                    placeholder={defaultCatName}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF8F4] dark:bg-[#17211C] border border-black/10 dark:border-white/15 text-sm font-semibold text-[#1A2620] dark:text-white focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>

                {/* Welcome Gift Line */}
                <div className="pt-2 border-t border-black/6 dark:border-white/8 flex items-center justify-center gap-1.5 text-xs font-semibold text-[var(--accent)] dark:text-[var(--accent-dark-text)]">
                  <Fish className="w-4 h-4 shrink-0" />
                  <span className="whitespace-normal text-center leading-snug">
                    {isEn
                      ? 'Includes +10 Welcome Cat Food 🐟 ready in your Cat House'
                      : 'รับปลาต้อนรับ +10 ตัว 🐟 พร้อมป้อนน้องในบ้านแมวทันที'}
                  </span>
                </div>
              </div>

              {isDryRunDemo && (
                <div className="text-center text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'Preview mode' : 'โหมดดูตัวอย่างซ้ำ'}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Bottom Footer (shrink-0): Always-visible navigation & primary action */}
        <div className="shrink-0 px-4 py-3 border-t border-black/8 dark:border-white/10 rounded-b-3xl bg-[#FAF8F4] dark:bg-[#17211C]">
          {step === 1 && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  handleSaveNicknameIfProvided();
                  setStep(2);
                }}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold flex flex-wrap items-center justify-center gap-2 whitespace-normal text-center leading-snug shadow-sm transition-colors active:scale-[0.99]"
              >
                <span>{isEn ? 'Next' : 'ถัดไป'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              {!cloudUser && !isReplayMode && onSignInCloud && (
                <button
                  type="button"
                  disabled={cloudSyncBusy}
                  onClick={() => void onSignInCloud()}
                  className="w-full min-h-[38px] px-2 py-1.5 text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:text-[var(--accent)] dark:hover:text-[var(--accent-dark-text)] transition-colors disabled:opacity-50 whitespace-normal text-center leading-snug underline-offset-2 hover:underline"
                >
                  {cloudSyncBusy
                    ? isEn
                      ? 'Connecting Google & checking backup...'
                      : 'กำลังเชื่อมต่อ Google และค้นหาข้อมูลเดิม...'
                    : isEn
                    ? 'Used before / Pro member? Connect Google to restore your data'
                    : 'เคยใช้งานแล้ว / สมาชิก Pro? เชื่อมต่อ Google เพื่อดึงข้อมูลเดิม'}
                </button>
              )}
            </div>
          )}

          {step === 2 && (
            <div data-no-elderly-wrap="true" className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs font-semibold text-[#5E6B63] dark:text-[#C5D1CA] inline-flex items-center justify-center gap-1 shrink-0 whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Back' : 'กลับ'}</span>
              </button>
              <button
                type="button"
                disabled={!trimmedGoalTitle}
                onClick={handleProceedToReveal}
                className="flex-1 min-w-0 min-h-[48px] px-4 py-2.5 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-45 disabled:pointer-events-none text-white text-sm font-semibold flex flex-wrap items-center justify-center gap-2 whitespace-normal text-center leading-snug shadow-sm transition-all active:scale-[0.99]"
              >
                <span>{isEn ? 'Next' : 'ถัดไป'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          )}

          {step === 3 && (
            <div data-no-elderly-wrap="true" className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs font-semibold text-[#5E6B63] dark:text-[#C5D1CA] inline-flex items-center justify-center gap-1 shrink-0 whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>{isEn ? 'Back' : 'กลับ'}</span>
              </button>
              <button
                type="button"
                onClick={handleConfirmAdoptAndEnter}
                className="flex-1 min-w-0 min-h-[48px] px-4 py-2.5 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-sm font-semibold flex flex-wrap items-center justify-center gap-2 whitespace-normal text-center leading-snug shadow-sm transition-colors active:scale-[0.99]"
              >
                <span>{isEn ? 'Start Using (+10 🐟)' : 'เริ่มใช้งาน (+10 🐟)'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
