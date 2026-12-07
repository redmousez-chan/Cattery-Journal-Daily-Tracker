import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarHeart,
  Cat,
  Check,
  Fish,
  Globe,
  Heart,
  Image as ImageIcon,
  LayoutGrid,
  Minus,
  PenLine,
  Plus,
  Shuffle,
  Sparkles,
  Sun,
  Target,
  Type,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import {
  CAT_COATS,
  DIMENSION_MAP,
  SISTER_AVATAR_URL,
  formatLocalDateKey,
} from '../data/dimensions';
import { getSisterAvatarUrl } from '../data/githubAssets';
import { getLogicalTodayDate } from '../utils/logicalDate';
import { CatSvg } from './CatSvg';
import {
  isCapacitorNativePlatform,
  type CloudUserProfile,
} from '../services/firebaseCloudSync';
import {
  FONT_CHOICE_OPTIONS,
  applyRootFontSizeToDocument,
  getPreviewPxForFontSize,
} from './FirstTimeFontSizeModal';
import type {
  AppFontSize,
  AppLanguage,
  CatCoat,
  Goal,
  GoalReminderPeriod,
  LifeDimension,
} from '../types/journal';

export type OnboardingStartStage = 'language' | 'font' | 'goal' | 'tour';
export type OnboardingPreviewTab = 'dashboard' | 'goals' | 'planner' | 'garden';

interface StarterGoalPreset {
  id: string;
  emoji: string;
  titleTh: string;
  titleEn: string;
  actionTh: string;
  actionEn: string;
  dimension: LifeDimension;
  catCoat: CatCoat;
  dailyTarget: number;
  unitTh: string;
  unitEn: string;
  reminderPeriods: GoalReminderPeriod[];
  reminderTime: string;
}

const STARTER_PRESETS: StarterGoalPreset[] = [
  {
    id: 'water',
    emoji: '💧',
    titleTh: 'ดื่มน้ำวันละ 8 แก้ว',
    titleEn: 'Drink 8 glasses of water daily',
    actionTh: 'ดื่มน้ำสะอาด',
    actionEn: 'Drink clean water',
    dimension: 'physical',
    catCoat: 'ginger',
    dailyTarget: 8,
    unitTh: 'แก้ว',
    unitEn: 'glasses',
    reminderPeriods: ['morning', 'midday'],
    reminderTime: '10:00',
  },
  {
    id: 'save',
    emoji: '💰',
    titleTh: 'ออมเงินเบาๆ วันละ 50 บาท',
    titleEn: 'Save 50 THB gently every day',
    actionTh: 'หยอดกระปุกออมเงิน',
    actionEn: 'Put money into savings',
    dimension: 'finance',
    catCoat: 'calico',
    dailyTarget: 50,
    unitTh: 'บาท',
    unitEn: 'THB',
    reminderPeriods: ['evening'],
    reminderTime: '19:00',
  },
  {
    id: 'read',
    emoji: '📖',
    titleTh: 'อ่านหนังสือวันละ 1 หน้า',
    titleEn: 'Read at least 1 page daily',
    actionTh: 'อ่านหนังสือเพิ่มความรู้',
    actionEn: 'Read a book',
    dimension: 'growth',
    catCoat: 'grey_blue',
    dailyTarget: 1,
    unitTh: 'หน้า',
    unitEn: 'page',
    reminderPeriods: ['night'],
    reminderTime: '21:30',
  },
  {
    id: 'gratitude',
    emoji: '💛',
    titleTh: 'บันทึกเรื่องดีๆ วันละ 1 ข้อ',
    titleEn: 'Write 1 good thing daily',
    actionTh: 'จดเรื่องดีๆ ประจำวัน',
    actionEn: 'Write a gratitude note',
    dimension: 'mental',
    catCoat: 'white_cream',
    dailyTarget: 1,
    unitTh: 'ข้อ',
    unitEn: 'note',
    reminderPeriods: ['night'],
    reminderTime: '21:00',
  },
];

const CUTE_CAT_NAMES_TH = [
  'น้องมูจิ',
  'น้องลาเต้',
  'น้องปุยฝ้าย',
  'น้องไข่ตุ๋น',
  'น้องโมจิ',
  'น้องขนมผิง',
  'น้องชาไทย',
  'น้องมิโซะ',
  'น้องถั่วแดง',
  'น้องบิสกิต',
  'น้องนุ่มนิ่ม',
  'น้องมัทฉะ',
];

const CUTE_CAT_NAMES_EN = [
  'Mochi',
  'Latte',
  'Matcha',
  'Miso',
  'Biscuit',
  'Pudding',
  'Cotton',
  'Chai',
  'Toffee',
  'Nutmeg',
];

interface TourSlideMeta {
  id: OnboardingPreviewTab;
  tabLabelTh: string;
  tabLabelEn: string;
  titleTh: string;
  titleEn: string;
  descTh: string;
  descEn: string;
  bulletsTh: string[];
  bulletsEn: string[];
}

const TOUR_SLIDES: TourSlideMeta[] = [
  {
    id: 'dashboard',
    tabLabelTh: 'หน้าหลัก',
    tabLabelEn: 'Home',
    titleTh: 'หน้าหลัก',
    titleEn: 'Home',
    descTh: '',
    descEn: '',
    bulletsTh: [
      'เช็กอินอารมณ์และกิจวัตรประจำวันไวภายใน 3 วินาที',
      'ดูโฟกัส 3 งานสำคัญและนัดหมายวันนี้แบบไม่รกตา',
      'กดคุยกับพี่สาวตามช่วงเวลา หรือเปิดโหมด "วันนี้ขอพักใจ" ได้ทุกเมื่อ',
    ],
    bulletsEn: [
      '3-second daily mood & quick habit check-ins',
      'Focus on 3 priority tasks & today’s agenda at a glance',
      'Chat with Daily Sister by time of day or activate Rest Day anytime',
    ],
  },
  {
    id: 'goals',
    tabLabelTh: 'เป้าหมาย',
    tabLabelEn: 'Goals',
    titleTh: 'หน้าเป้าหมาย',
    titleEn: 'Goals',
    descTh: '',
    descEn: '',
    bulletsTh: [
      'แยกโซนเป้าหมายที่ยังต้องทำกับที่ครบเป้าแล้วในรอบนี้ชัดเจน',
      'ทุกยอดความคืบหน้าจะเปลี่ยนเป็นอาหารให้น้องแมวประจำเป้าหมายนั้น',
      'ติดตามภาพรวม 6 มิติชีวิตผ่านกราฟ Radar Chart และสถิติต่อเนื่อง',
    ],
    bulletsEn: [
      'Automatically separates remaining goals from completed ones',
      'Every logged step earns food for its linked companion cat',
      'Visualize 6-dimension balance via Radar Chart & streak stats',
    ],
  },
  {
    id: 'planner',
    tabLabelTh: 'สมุดบันทึก',
    tabLabelEn: 'Journal',
    titleTh: 'สมุดบันทึก',
    titleEn: 'Journal',
    descTh: '',
    descEn: '',
    bulletsTh: [
      'ครบทั้งจดโน้ต #แท็ก รายรับ-รายจ่าย อารมณ์ และรอบเดือน',
      'จดบันทึกแล้วระบบเชื่อมโยงอัปเดตเป้าหมายที่เกี่ยวข้องให้อัตโนมัติ',
      'สุ่มจัดเลย์เอาต์หน้าไดอารี่ Scrapbook แล้วเซฟเก็บเป็นรูปภาพได้เลย',
    ],
    bulletsEn: [
      'Capture #tagged notes, finances, moods, and cycle logs together',
      'Smart Auto-Link updates matching goals automatically when you log',
      'Generate cute Scrapbook diary cards and save them as images',
    ],
  },
  {
    id: 'garden',
    tabLabelTh: 'บ้านแมว',
    tabLabelEn: 'Cattery',
    titleTh: 'บ้านแมว',
    titleEn: 'Cattery',
    descTh: '',
    descEn: '',
    bulletsTh: [
      'แต่งห้องนั่งเล่นและสวนแมวด้วยของเล่นจากเหรียญ Milestone',
      'ดูกราฟเช็กความอิ่มและความสุขของน้องแมวทุกตัวได้ในหน้าเดียว',
      'ปลดล็อคแมวซีเคร็ตที่ซ่อนอยู่พร้อมสกิลพิเศษติดตัวถาวร',
    ],
    bulletsEn: [
      'Decorate the cat living room & garden with Milestone rewards',
      'Monitor fullness and happiness across your entire cat family',
      'Unlock hidden Secret Cats with permanent passive skills',
    ],
  },
];

export interface FirstGoalOnboardingPayload {
  goal: Omit<Goal, 'id' | 'createdAt' | 'currentProgress'>;
  catName: string;
  initialAmount: number;
  fedFirstMeal: boolean;
}

interface FirstTimeOnboardingModalProps {
  isOpen: boolean;
  language: AppLanguage;
  fontSize?: AppFontSize;
  initialStage?: OnboardingStartStage;
  cloudUser?: CloudUserProfile | null;
  cloudSyncBusy?: boolean;
  onSignInCloud?: () => Promise<void>;
  onSelectLanguage: (lang: AppLanguage) => void;
  onSelectFontSize?: (size: AppFontSize) => void;
  onConfirmFontSize?: (size: AppFontSize) => void;
  onSaveFirstGoal: (payload: FirstGoalOnboardingPayload) => void;
  onFinishAll: () => void;
  onSkip: () => void;
  onPreviewTab?: (tab: OnboardingPreviewTab) => void;
}

export const FirstTimeOnboardingModal: React.FC<FirstTimeOnboardingModalProps> = ({
  isOpen,
  language,
  fontSize = 'normal',
  initialStage = 'language',
  cloudUser = null,
  cloudSyncBusy = false,
  onSignInCloud,
  onSelectLanguage,
  onSelectFontSize,
  onConfirmFontSize,
  onSaveFirstGoal,
  onFinishAll,
  onSkip,
  onPreviewTab,
}) => {
  const isEn = language === 'en';

  // Master 3-stage flow: 'language' -> 'font' -> 'tour' (plus standalone 'goal' setup from Settings)
  const [stage, setStage] = useState<OnboardingStartStage>(initialStage);
  const [selectedFontSize, setSelectedFontSize] = useState<AppFontSize>(fontSize);
  const [goalSubStep, setGoalSubStep] = useState<1 | 2 | 3>(1);
  const [tourIndex, setTourIndex] = useState<number>(0);

  // Stage 2 (goal) state
  const [selectedPresetId, setSelectedPresetId] = useState<string>('water');
  const [presetDailyTarget, setPresetDailyTarget] = useState<number>(8);
  const [customTitle, setCustomTitle] = useState('');
  const [catName, setCatName] = useState(() =>
    language === 'en' ? CAT_COATS.ginger.defaultNameEn : CAT_COATS.ginger.defaultNameTh
  );
  const [trialLogged, setTrialLogged] = useState(false);
  const [trialFed, setTrialFed] = useState(false);
  const [sparkleBurst, setSparkleBurst] = useState(false);

  // Ensure goal creation happens at most once per onboarding session (safe if user goes Back from Tour)
  const savedGoalInSessionRef = useRef(false);

  // Reset modal internal state cleanly whenever opened
  useEffect(() => {
    if (!isOpen) return;
    setStage(initialStage);
    setSelectedFontSize(fontSize || 'normal');
    setGoalSubStep(1);
    setTourIndex(0);
    setSelectedPresetId('water');
    setPresetDailyTarget(8);
    setCustomTitle('');
    setCatName(
      language === 'en' ? CAT_COATS.ginger.defaultNameEn : CAT_COATS.ginger.defaultNameTh
    );
    setTrialLogged(false);
    setTrialFed(false);
    savedGoalInSessionRef.current = false;
  }, [isOpen, initialStage]); // intentionally exclude language/fontSize so live previews in Stage 1 & 2 don't reset the wizard

  // Ensure root html font-size reflects selectedFontSize immediately while on Stage 2
  useEffect(() => {
    if (!isOpen || stage !== 'font') return;
    applyRootFontSizeToDocument(selectedFontSize);
  }, [isOpen, stage, selectedFontSize]);

  // Sync background app tab while stepping through Stage 3 tour slides
  useEffect(() => {
    if (!isOpen || stage !== 'tour') return;
    const slide = TOUR_SLIDES[tourIndex];
    if (slide && onPreviewTab) {
      onPreviewTab(slide.id);
    }
  }, [isOpen, stage, tourIndex, onPreviewTab]);

  const selectedPreset = useMemo(
    () => STARTER_PRESETS.find((p) => p.id === selectedPresetId) || STARTER_PRESETS[0],
    [selectedPresetId]
  );

  const isCustomMode = customTitle.trim().length > 0;
  const activeCoat: CatCoat = isCustomMode ? 'ginger' : selectedPreset.catCoat;
  const activeDimension: LifeDimension = isCustomMode ? 'growth' : selectedPreset.dimension;
  const activeDailyTarget = isCustomMode ? 1 : Math.max(1, presetDailyTarget);
  const activeGoalTitle = isCustomMode
    ? customTitle.trim()
    : selectedPreset.id === 'water'
    ? isEn
      ? `Drink ${activeDailyTarget} glasses of water daily`
      : `ดื่มน้ำวันละ ${activeDailyTarget} แก้ว`
    : selectedPreset.id === 'save'
    ? isEn
      ? `Save ${activeDailyTarget} THB gently every day`
      : `ออมเงินเบาๆ วันละ ${activeDailyTarget.toLocaleString('th-TH')} บาท`
    : selectedPreset.id === 'read'
    ? isEn
      ? `Read at least ${activeDailyTarget} page${activeDailyTarget > 1 ? 's' : ''} daily`
      : `อ่านหนังสือวันละ ${activeDailyTarget} หน้า`
    : selectedPreset.id === 'gratitude'
    ? isEn
      ? `Write ${activeDailyTarget} good thing${activeDailyTarget > 1 ? 's' : ''} daily`
      : `บันทึกเรื่องดีๆ วันละ ${activeDailyTarget} ข้อ`
    : isEn
    ? selectedPreset.titleEn
    : selectedPreset.titleTh;
  const activeUnit = isCustomMode
    ? isEn
      ? 'time'
      : 'ครั้ง'
    : isEn
    ? selectedPreset.unitEn
    : selectedPreset.unitTh;
  const activeStepAmount = !isCustomMode && selectedPreset.id === 'save' ? Math.min(50, activeDailyTarget) : 1;
  const presetAdjustStep = selectedPreset.id === 'save' ? 10 : 1;

  if (!isOpen) return null;

  const handleChooseLanguage = (lang: AppLanguage) => {
    onSelectLanguage(lang);
    // Keep default starter cat name localized if user hasn't edited it
    setCatName(
      lang === 'en' ? CAT_COATS[activeCoat].defaultNameEn : CAT_COATS[activeCoat].defaultNameTh
    );
  };

  const handleSelectPreset = (preset: StarterGoalPreset) => {
    setSelectedPresetId(preset.id);
    setPresetDailyTarget(preset.dailyTarget);
    setCustomTitle('');
    setCatName(
      isEn ? CAT_COATS[preset.catCoat].defaultNameEn : CAT_COATS[preset.catCoat].defaultNameTh
    );
  };

  const handleRandomizeCatName = () => {
    const pool = isEn ? CUTE_CAT_NAMES_EN : CUTE_CAT_NAMES_TH;
    const filtered = pool.filter((n) => n !== catName.trim());
    const pick = filtered[Math.floor(Math.random() * filtered.length)] || pool[0];
    setCatName(pick);
  };

  const handleTrialLog = () => {
    setTrialLogged(true);
    setSparkleBurst(true);
    window.setTimeout(() => setSparkleBurst(false), 900);
  };

  const handleTrialFeed = () => {
    setTrialFed(true);
    setSparkleBurst(true);
    window.setTimeout(() => setSparkleBurst(false), 1100);
  };

  const handleContinueToTourFromGoal = () => {
    if (!savedGoalInSessionRef.current) {
      const targetDateObj = getLogicalTodayDate();
      targetDateObj.setDate(targetDateObj.getDate() + 30);
      const targetDate = formatLocalDateKey(targetDateObj);
      const coatMeta = CAT_COATS[activeCoat];
      const finalCatName =
        catName.trim() || (isEn ? coatMeta.defaultNameEn : coatMeta.defaultNameTh);
      const totalTarget = activeDailyTarget * 30;

      onSaveFirstGoal({
        goal: {
          title: activeGoalTitle,
          vision: isEn
            ? 'A gentle daily habit started with Cattery Journal'
            : 'ก้าวเล็กๆ ที่เริ่มต้นอย่างมีความสุขกับ Cattery Journal',
          dimension: activeDimension,
          horizon: 'month',
          targetDate,
          actionPlanTitle: isCustomMode
            ? activeGoalTitle
            : isEn
            ? selectedPreset.actionEn
            : selectedPreset.actionTh,
          unit: activeUnit,
          totalTarget,
          frequency: 'daily',
          dailyTarget: activeDailyTarget,
          weeklyTarget: activeDailyTarget * 7,
          monthlyTarget: totalTarget,
          catCoat: activeCoat,
          rewardUnitLabel: isEn
            ? `Reach ${activeDailyTarget} ${activeUnit}/day to earn food for ${finalCatName}`
            : `ทำครบ ${activeDailyTarget.toLocaleString('th-TH')} ${activeUnit}/วัน รับอาหารให้${finalCatName}`,
          reminderDisabled: false,
          reminderPeriods: isCustomMode ? ['evening'] : selectedPreset.reminderPeriods,
          reminderTime: isCustomMode ? '19:00' : selectedPreset.reminderTime,
        },
        catName: finalCatName,
        initialAmount: trialLogged ? activeStepAmount : 0,
        fedFirstMeal: trialFed,
      });
      savedGoalInSessionRef.current = true;
    }

    // Seamlessly transition straight into Stage 3: 4-Screen Interactive App Tour
    setTourIndex(0);
    setStage('tour');
  };

  const catAnimState = trialFed ? 'happy' : 'idle';
  const dimMeta = DIMENSION_MAP[activeDimension];
  const displayCatName =
    catName.trim() ||
    (isEn ? CAT_COATS[activeCoat].defaultNameEn : CAT_COATS[activeCoat].defaultNameTh);

  const stageNumber = stage === 'language' ? 1 : stage === 'font' || stage === 'goal' ? 2 : 3;
  const activeTourSlide = TOUR_SLIDES[tourIndex] || TOUR_SLIDES[0];

  // Visual showcase for each of the 4 screens in Stage 3
  const renderTourIllustration = (slideId: OnboardingPreviewTab) => {
    if (slideId === 'dashboard') {
      return (
        <div className="rounded-2xl bujo-dots bg-gradient-to-br from-[#F4FAF6] via-[#FFFDF7] to-[#EEF5F0] dark:from-[#1A2620] dark:via-[#15201A] dark:to-[#111915] border border-[#2F6B4F]/20 p-4 sm:p-5 flex flex-col items-center justify-center gap-3.5 min-h-[188px]">
          <div className="flex items-center gap-3.5 w-full max-w-sm">
            <img
              src={SISTER_AVATAR_URL}
              alt={isEn ? 'Daily Sister' : 'พี่สาวประจำวัน'}
              className="w-16 h-16 rounded-2xl object-cover border-2 border-white dark:border-[#1E2B24] shadow-md shrink-0"
            />
            <div className="min-w-0 flex-1 text-left">
              <div className="text-[11px] font-medium text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1.5">
                <Sun className="w-3.5 h-3.5 shrink-0" />
                <span>{isEn ? 'Morning · Midday · Evening · Night' : 'เช้า · กลางวัน · เย็น · ก่อนนอน'}</span>
              </div>
              <div className="text-sm font-bold text-[#1A2620] dark:text-white mt-0.5 leading-snug">
                {isEn ? 'Daily Sister is here for you' : 'พี่สาวประจำวันพร้อมดูแลทั้งวัน'}
              </div>
              <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                {isEn ? '3s Check-in · Focus 3 Tasks · Rest Day' : 'เช็กอิน 3 วิ · โฟกัส 3 งาน · วันนี้ขอพักใจ'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 w-full max-w-sm text-center">
            <div className="rounded-xl bg-white/90 dark:bg-[#17211C] border border-black/6 dark:border-white/10 py-2 px-2">
              <div className="text-base leading-none">😊</div>
              <div className="text-[10px] font-medium text-[#5E6B63] dark:text-[#98A69D] mt-1 truncate">
                {isEn ? '3s Mood' : 'เช็กอินอารมณ์'}
              </div>
            </div>
            <div className="rounded-xl bg-white/90 dark:bg-[#17211C] border border-black/6 dark:border-white/10 py-2 px-2">
              <div className="text-xs font-mono-num font-bold text-[#2F6B4F] dark:text-[#7AC49D] leading-tight">
                3/3
              </div>
              <div className="text-[10px] font-medium text-[#5E6B63] dark:text-[#98A69D] mt-1 truncate">
                {isEn ? 'Focus Tasks' : 'โฟกัสประจำวัน'}
              </div>
            </div>
            <div className="rounded-xl bg-white/90 dark:bg-[#17211C] border border-black/6 dark:border-white/10 py-2 px-2">
              <div className="text-base leading-none">🌿</div>
              <div className="text-[10px] font-medium text-[#5E6B63] dark:text-[#98A69D] mt-1 truncate">
                {isEn ? 'Rest Day' : 'โหมดพักใจ'}
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (slideId === 'goals') {
      return (
        <div className="rounded-2xl bujo-dots bg-gradient-to-br from-[#F3F8F5] via-[#FFFDF8] to-[#EEF4F8] dark:from-[#1A2520] dark:via-[#151F1B] dark:to-[#11191C] border border-[#2F6B4F]/20 p-4 sm:p-5 flex items-center justify-center gap-4 sm:gap-6 min-h-[188px]">
          {/* Custom Crisp 6-Dimension Radar Chart Preview */}
          <div className="shrink-0 relative flex items-center justify-center">
            <svg viewBox="0 0 140 140" className="w-32 h-32 sm:w-36 sm:h-36" aria-hidden="true">
              {/* Concentric hexagons */}
              <polygon
                points="70,14 118,42 118,98 70,126 22,98 22,42"
                fill="none"
                stroke="currentColor"
                className="text-black/12 dark:text-white/15"
                strokeWidth="1"
              />
              <polygon
                points="70,32 103,51 103,89 70,108 37,89 37,51"
                fill="none"
                stroke="currentColor"
                className="text-black/10 dark:text-white/12"
                strokeWidth="1"
              />
              <polygon
                points="70,50 87,60 87,80 70,90 53,80 53,60"
                fill="none"
                stroke="currentColor"
                className="text-black/8 dark:text-white/10"
                strokeWidth="1"
              />
              {/* Axes */}
              <line x1="70" y1="14" x2="70" y2="126" stroke="currentColor" className="text-black/8 dark:text-white/10" strokeWidth="1" />
              <line x1="22" y1="42" x2="118" y2="98" stroke="currentColor" className="text-black/8 dark:text-white/10" strokeWidth="1" />
              <line x1="118" y1="42" x2="22" y2="98" stroke="currentColor" className="text-black/8 dark:text-white/10" strokeWidth="1" />
              {/* Filled balance polygon */}
              <polygon
                points="70,22 108,48 101,88 70,112 34,90 36,50"
                fill="#2F6B4F"
                fillOpacity="0.24"
                stroke="#2F6B4F"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
              {[
                [70, 22],
                [108, 48],
                [101, 88],
                [70, 112],
                [34, 90],
                [36, 50],
              ].map(([cx, cy], idx) => (
                <circle key={idx} cx={cx} cy={cy} r="3.2" fill="#2F6B4F" />
              ))}
            </svg>
          </div>

          <div className="flex-1 min-w-0 max-w-[185px] space-y-2.5 text-left">
            <div className="text-xs font-semibold text-[#1A2620] dark:text-white flex items-center gap-1.5">
              <Target className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
              <span>{isEn ? '6 Life Dimensions' : 'สมดุล 6 มิติชีวิต'}</span>
            </div>
            {[
              { label: isEn ? 'Physical · Water' : 'สุขภาพ · ดื่มน้ำ', pct: '100%', w: 'w-full' },
              { label: isEn ? 'Finance · Save' : 'การเงิน · ออมเงิน', pct: '75%', w: 'w-3/4' },
              { label: isEn ? 'Growth · Read' : 'พัฒนาตัวเอง · อ่าน', pct: '60%', w: 'w-3/5' },
            ].map((bar) => (
              <div key={bar.label} className="space-y-1">
                <div className="flex items-center justify-between text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                  <span className="truncate">{bar.label}</span>
                  <span className="font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D] ml-1">
                    {bar.pct}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                  <div className={`h-full rounded-full bg-[#2F6B4F] dark:bg-[#7AC49D] ${bar.w}`} />
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (slideId === 'planner') {
      return (
        <div className="rounded-2xl bujo-dots bg-gradient-to-br from-[#FFF9F2] via-[#FFFDF7] to-[#F3F8F5] dark:from-[#211C17] dark:via-[#17201B] dark:to-[#131C18] border border-[#2F6B4F]/20 p-4 sm:p-5 flex flex-col items-center justify-center gap-3 min-h-[188px]">
          <div className="grid grid-cols-2 gap-2.5 w-full max-w-sm">
            <div className="rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-2.5 sm:p-3 flex items-center gap-2 text-left">
              <span className="w-8 h-8 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                <PenLine className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#1A2620] dark:text-white whitespace-nowrap">
                  {isEn ? 'Notes & Tags' : 'โน้ต & แท็ก'}
                </div>
                <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                  {isEn ? 'Quick search' : 'ค้นหาง่าย'}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-2.5 sm:p-3 flex items-center gap-2 text-left">
              <span className="w-8 h-8 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#1A2620] dark:text-white whitespace-nowrap">
                  {isEn ? 'Finance' : 'รายรับ-จ่าย'}
                </div>
                <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                  {isEn ? 'Auto-link goals' : 'เชื่อมเป้าหมาย'}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-2.5 sm:p-3 flex items-center gap-2 text-left">
              <span className="w-8 h-8 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-300 flex items-center justify-center shrink-0">
                <CalendarHeart className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#1A2620] dark:text-white whitespace-nowrap">
                  {isEn ? 'Mood' : 'อารมณ์'}
                </div>
                <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                  {isEn ? 'Daily check-in' : 'เช็กใจทุกวัน'}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-2.5 sm:p-3 flex items-center gap-2 text-left">
              <span className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <ImageIcon className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#1A2620] dark:text-white whitespace-nowrap">
                  {isEn ? 'Diary' : 'ไดอารี่'}
                </div>
                <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                  {isEn ? 'Save as image' : 'เซฟเป็นรูปได้'}
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // Slide 4: Cattery & Secret Cats
    return (
      <div className="rounded-2xl bujo-dots bg-gradient-to-br from-[#FFFDF5] via-[#F4FAF6] to-[#FFF6E6] dark:from-[#1F241C] dark:via-[#141F19] dark:to-[#1E1C14] border border-[#2F6B4F]/20 p-3.5 sm:p-5 flex items-center justify-center gap-3 sm:gap-5 min-h-[188px]">
        <div className="flex flex-col items-center shrink-0">
          <CatSvg
            coat={activeCoat}
            stage={2}
            animState="happy"
            variantSeed={`tour-${activeCoat}`}
            size={98}
          />
          <div className="text-[11px] font-semibold text-[#1A2620] dark:text-white mt-0.5">
            {displayCatName}
          </div>
        </div>

        <div className="flex-1 min-w-0 max-w-[215px] space-y-2.5 text-left">
          <div className="rounded-xl bg-white/90 dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#1A2620] dark:text-white">
              <span className="flex items-center gap-1 min-w-0">
                <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500 shrink-0" />
                <span className="whitespace-nowrap">
                  {isEn ? 'Cat Wellness 96%' : 'สุขภาพแก๊งเหมียว 96%'}
                </span>
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
              <div className="h-full w-[96%] rounded-full bg-[#2F6B4F] dark:bg-[#7AC49D]" />
            </div>
          </div>

          <div className="rounded-xl bg-amber-500/10 dark:bg-amber-500/15 border border-amber-500/30 p-2.5 flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center font-bold text-sm shrink-0">
              ?
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-amber-900 dark:text-amber-200 whitespace-nowrap">
                {isEn ? 'Secret Cats' : 'ตามหาแมวลับ'}
              </div>
              <div className="text-[10px] text-amber-800/80 dark:text-amber-200/80 leading-snug">
                {isEn ? 'Unlock rare buffs' : 'ปลดล็อคสกิลพิเศษ'}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 pt-safe-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-onboarding-title"
    >
      <div className="w-full max-w-lg bg-[#FAF8F4] dark:bg-[#141D18] border border-black/10 dark:border-white/15 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-full sm:max-h-[92dvh]">
        {/* Top Progress Header */}
        <div
          data-no-elderly-wrap="true"
          className={
            stage === 'font'
              ? 'px-[14px] py-[10px] bg-white dark:bg-[#17211C] border-b border-black/6 dark:border-white/10 flex items-center justify-between gap-[8px] shrink-0'
              : 'px-5 pt-4 pb-3 bg-white dark:bg-[#17211C] border-b border-black/6 dark:border-white/10 flex items-center justify-between gap-3 shrink-0'
          }
        >
          {stage === 'font' ? (
            <div data-no-elderly-wrap="true" className="flex items-center gap-[8px] min-w-0 flex-1">
              <div className="w-[30px] h-[30px] rounded-[9px] bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                <Type className="w-[16px] h-[16px]" />
              </div>
              <h2
                id="welcome-onboarding-title"
                data-senior-keep-size="true"
                data-senior-allow-truncate="true"
                className="min-w-0 flex-1 truncate text-[13.5px] sm:text-[15px] font-bold text-[#1A2620] dark:text-white leading-tight"
              >
                <span className="text-[#2F6B4F] dark:text-[#7AC49D]">
                  {isEn ? 'Step 2/3' : 'ขั้นตอนที่ 2 จาก 3'}
                </span>
                <span aria-hidden="true" className="mx-[4px] text-[#5E6B63] dark:text-[#98A69D]">
                  •
                </span>
                <span>
                  {isEn ? 'Choose Text Size' : 'เลือกขนาดตัวอักษรที่อ่านสบายตา'}
                </span>
              </h2>
            </div>
          ) : (
            <div data-no-elderly-wrap="true" className="flex items-center gap-2.5 min-w-0">
              {stage === 'language' ? (
                <div className="w-10 h-10 rounded-2xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
                  <Globe className="w-5 h-5" />
                </div>
              ) : (
                <img
                  src={SISTER_AVATAR_URL}
                  alt={isEn ? 'Daily Sister' : 'พี่สาวประจำวัน'}
                  className="w-10 h-10 rounded-2xl object-cover border border-[#2F6B4F]/25 shrink-0"
                />
              )}

              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] flex items-center gap-1.5 truncate">
                  <span className="font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                    {isEn ? `Step ${stageNumber} of 3` : `ขั้นตอนที่ ${stageNumber} จาก 3`}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">
                    {stage === 'language'
                      ? isEn
                        ? 'Language'
                        : 'เลือกภาษา'
                      : stage === 'goal'
                      ? isEn
                        ? `First Goal (${goalSubStep}/3)`
                        : `เป้าหมายแรก (${goalSubStep}/3)`
                      : isEn
                      ? `App Tour (${tourIndex + 1}/4)`
                      : `คู่มือ & ทัวร์หน้าจอ (${tourIndex + 1}/4)`}
                  </span>
                </div>
                <h2
                  id="welcome-onboarding-title"
                  className="text-sm sm:text-base font-bold text-[#1A2620] dark:text-white leading-snug"
                >
                  {stage === 'language'
                    ? isEn
                      ? 'Choose Language'
                      : 'เลือกภาษาของแอป'
                    : stage === 'goal'
                    ? goalSubStep === 1
                      ? isEn
                        ? 'Set First Goal'
                        : 'ตั้งเป้าหมายแรก'
                      : goalSubStep === 2
                      ? isEn
                        ? 'Name Your Cat'
                        : 'ตั้งชื่อน้องแมว'
                      : isEn
                      ? 'Try Caring for Cat'
                      : 'ทดลองดูแลน้องแมว'
                    : isEn
                    ? activeTourSlide.titleEn
                    : activeTourSlide.titleTh}
                </h2>
              </div>
            </div>
          )}

          <button
            type="button"
            data-elderly-compact="true"
            data-senior-keep-size="true"
            data-no-elderly-wrap="true"
            onClick={onSkip}
            aria-label={isEn ? 'Skip guide' : 'ข้ามคู่มือ'}
            className="min-h-[34px] px-[9px] py-[5px] rounded-[10px] text-[12px] font-medium text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/10 inline-flex items-center gap-[4px] whitespace-nowrap shrink-0"
          >
            <span>{isEn ? 'Skip' : 'ข้าม'}</span>
            <X className="w-[14px] h-[14px] shrink-0" />
          </button>
        </div>

        {/* Unified 3-Phase Progress Rail */}
        <div
          data-no-elderly-wrap="true"
          className={
            stage === 'font'
              ? 'px-[14px] pt-[8px] pb-[2px] flex items-center gap-[6px] shrink-0'
              : 'px-5 pt-3 flex items-center gap-2 shrink-0'
          }
        >
          {[1, 2, 3].map((p) => {
            const isCompleted = p < stageNumber;
            const isCurrent = p === stageNumber;
            const subRatio =
              p === 2 && isCurrent && stage === 'goal'
                ? `${Math.round((goalSubStep / 3) * 100)}%`
                : p === 3 && isCurrent
                ? `${Math.round(((tourIndex + 1) / TOUR_SLIDES.length) * 100)}%`
                : isCompleted || isCurrent
                ? '100%'
                : '0%';
            return (
              <div
                key={p}
                className="h-[5px] flex-1 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden"
              >
                <div
                  style={{ width: subRatio }}
                  className="h-full rounded-full bg-[#2F6B4F] dark:bg-[#7AC49D] transition-all duration-300"
                />
              </div>
            );
          })}
        </div>

        {/* Scrollable Content Body */}
        <div
          className={
            stage === 'font'
              ? 'px-[14px] py-[10px] overflow-y-auto space-y-[10px] flex-1 min-h-0'
              : 'p-5 overflow-y-auto space-y-4 flex-1 min-h-0'
          }
        >
          {/* STAGE 1: LANGUAGE SELECTION */}
          {stage === 'language' && (
            <div className="space-y-5 text-center py-1">
              <div className="mx-auto w-28 h-28 rounded-3xl bujo-dots bg-gradient-to-b from-[#FFFDF7] to-[#EFF7F2] dark:from-[#1B2520] dark:to-[#131C18] border border-[#2F6B4F]/20 flex items-center justify-center">
                <CatSvg coat="calico" stage={2} animState="happy" size={96} />
              </div>

              <div className="space-y-1.5 max-w-sm mx-auto">
                <div className="text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D]">
                  Cattery Journal · Daily Trackers
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-[#1A2620] dark:text-white leading-snug">
                  {isEn ? 'Welcome! Choose your language' : 'ยินดีต้อนรับสู่ Cattery Journal'}
                </h3>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                  {isEn
                    ? 'Select your preferred display language before choosing text size and viewing the app guide.'
                    : 'เลือกภาษาที่ต้องการใช้งานก่อนตั้งค่าขนาดตัวอักษรและดูคู่มือแอป (เปลี่ยนทีหลังได้ในหน้าตั้งค่า)'}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 text-left">
                {[
                  {
                    id: 'th' as AppLanguage,
                    flag: '🇹🇭',
                    title: 'ภาษาไทย (TH)',
                    subtitle: 'เมนูภาษาไทย พร้อมคำปลอบใจจากพี่สาว',
                  },
                  {
                    id: 'en' as AppLanguage,
                    flag: '🇬🇧',
                    title: 'English (EN)',
                    subtitle: 'English interface & daily companion',
                  },
                ].map((opt) => {
                  const selected = language === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleChooseLanguage(opt.id)}
                      className={`w-full min-h-[60px] px-4 py-3 rounded-2xl border flex items-center justify-between gap-3 transition-all ${
                        selected
                          ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/25 shadow-xs'
                          : 'border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] hover:border-[#2F6B4F]/50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-2xl leading-none shrink-0" aria-hidden="true">
                          {opt.flag}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#1A2620] dark:text-white">
                            {opt.title}
                          </div>
                          <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                            {opt.subtitle}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                          selected
                            ? 'bg-[#2F6B4F] text-white'
                            : 'border border-black/20 dark:border-white/25'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Optional Cross-Device Google Sign-In or Guest Mode */}
              {onSignInCloud && (
                <div className="pt-2 border-t border-black/8 dark:border-white/10 space-y-2.5 text-left">
                  {cloudUser ? (
                    <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 px-3.5 py-2.5 flex items-center gap-2.5">
                      <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
                      <div className="min-w-0 text-xs">
                        <div className="font-semibold text-emerald-900 dark:text-emerald-200 truncate">
                          {isEn ? 'Google Cloud Sync connected' : 'เชื่อมต่อบัญชี Google เรียบร้อยแล้ว'}
                        </div>
                        <div className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 truncate">
                          {cloudUser.email}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={cloudSyncBusy}
                        onClick={() => void onSignInCloud()}
                        className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-white dark:bg-[#17211C] border border-black/14 dark:border-white/18 hover:border-[#2F6B4F] shadow-xs flex items-center justify-center gap-2.5 text-xs sm:text-sm font-semibold text-[#1A2620] dark:text-white transition-all disabled:opacity-60"
                      >
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="#4285F4"
                            d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                          />
                        </svg>
                        <span>
                          {cloudSyncBusy
                            ? isEn
                              ? 'Connecting Google...'
                              : 'กำลังเชื่อมต่อ Google...'
                            : isEn
                            ? 'Continue with Google (Sync across devices)'
                            : 'เข้าสู่ระบบด้วย Google (ซิงก์ข้ามมือถือและแท็บเล็ต)'}
                        </span>
                      </button>
                      <p className="text-[11px] text-center text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                        {isCapacitorNativePlatform()
                          ? isEn
                            ? 'Tap above to pick your Google account directly on this device, or tap Next to use Offline Mode right away.'
                            : 'แตะด้านบนเพื่อเลือกบัญชี Google บนเครื่องได้โดยตรง หรือกดปุ่มด้านล่างเพื่อใช้งานแบบออฟไลน์ได้ทันทีค่ะ'
                          : isEn
                          ? 'Or tap Next below to use Guest Mode offline — you can link Google anytime in Settings.'
                          : 'หรือกดปุ่มด้านล่างเพื่อใช้งานแบบ Guest (ออฟไลน์) แล้วค่อยผูกบัญชี Google ทีหลังในหน้าตั้งค่าได้ค่ะ'}
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* STAGE 2: FONT SIZE & DISPLAY MODE SELECTION (ALL 6 OPTIONS + LIVE PREVIEW) */}
          {stage === 'font' && (() => {
            const previewPx = getPreviewPxForFontSize(selectedFontSize);
            const isSeniorChoice = selectedFontSize === 'elderly';
            const isElderlyChoice = selectedFontSize === 'xxlarge' || selectedFontSize === 'elderly';
            return (
              <div className="space-y-[10px]">
                {/* Live Preview Box (Pure single-layer rem typography matching real app cards 100%) */}
                <div className="rounded-[16px] bg-[#F4F9F5] dark:bg-[#192820] border border-[#2F6B4F]/25 dark:border-[#7AC49D]/25 p-[14px] space-y-[8px] transition-all">
                  <div data-no-elderly-wrap="true" className="flex items-center justify-between gap-[8px]">
                    <span
                      data-senior-keep-size="true"
                      className="inline-flex items-center gap-[5px] text-[12px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D]"
                    >
                      <Sparkles className="w-[13px] h-[13px] shrink-0" />
                      <span>{isEn ? 'Live Preview' : 'ตัวอย่างข้อความจริง'}</span>
                    </span>
                    <span
                      data-senior-keep-size="true"
                      className="font-mono-num text-[12px] font-semibold text-[#5E6B63] dark:text-[#98A69D] shrink-0"
                    >
                      {isSeniorChoice ? `Senior · ${previewPx}px` : `${previewPx}px`}
                    </span>
                  </div>

                  <div className="text-[1rem] font-bold leading-snug text-[#1A2620] dark:text-white transition-all duration-150">
                    {isEn ? 'Drink 1 glass of clean water' : 'ดื่มน้ำสะอาด 1 แก้วแล้วหรือยังคะ?'}
                  </div>

                  <p className="text-[0.875rem] leading-relaxed text-[#46564E] dark:text-[#C5D1CA] transition-all duration-150">
                    {isEn
                      ? 'Gentle daily steps help both you and your companion cats stay healthy and happy.'
                      : 'ค่อยๆ ดูแลสุขภาพทีละก้าวเล็กๆ ในทุกวัน เพื่อตัวคุณและน้องแมวที่น่ารักในบ้านแมวค่ะ'}
                  </p>

                  <div
                    data-no-elderly-wrap={isSeniorChoice ? undefined : 'true'}
                    className={`pt-[4px] flex flex-wrap items-center gap-[8px] ${
                      isSeniorChoice ? 'flex-col items-stretch' : ''
                    }`}
                  >
                    <span
                      className={`inline-flex items-center justify-center rounded-[12px] bg-[#2F6B4F] text-white text-[0.875rem] font-semibold transition-all duration-150 ${
                        isSeniorChoice
                          ? 'w-full min-h-[46px] px-[14px] py-[8px]'
                          : isElderlyChoice
                          ? 'min-h-[40px] px-[14px] py-[6px]'
                          : 'min-h-[36px] px-[12px] py-[6px]'
                      }`}
                    >
                      {isEn ? 'Done (+1) ✓' : 'ทำแล้ว (+1) ✓'}
                    </span>
                    <span className="text-[0.75rem] leading-snug text-[#5E6B63] dark:text-[#98A69D]">
                      {isSeniorChoice
                        ? isEn
                          ? 'Easy Mode: Full-width buttons, no clipped menus & voice button on Home'
                          : 'โหมดผู้สูงอายุ: ไม่ตัดคำ (…) ปุ่มเต็มความกว้าง + ปุ่มบันทึกเสียงหน้าหลัก'
                        : isElderlyChoice
                        ? isEn
                          ? 'Larger text & easier touch targets'
                          : 'ตัวอักษรใหญ่ชัด แตะง่ายสบายตา'
                        : isEn
                        ? 'Standard layout spacing'
                        : 'จัดวางหน้าจอแบบมาตรฐาน'}
                    </span>
                  </div>
                </div>

                {/* All 6 Font Size Options (Locked to fixed px sizing so cards never expand during preview) */}
                <div className="grid grid-cols-1 gap-[7px]">
                  {FONT_CHOICE_OPTIONS.map((opt) => {
                    const active = selectedFontSize === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-elderly-compact="true"
                        data-no-elderly-wrap="true"
                        onClick={() => {
                          applyRootFontSizeToDocument(opt.id);
                          setSelectedFontSize(opt.id);
                          onSelectFontSize?.(opt.id);
                        }}
                        aria-pressed={active}
                        className={`w-full rounded-[14px] border-2 px-[12px] py-[9px] min-h-[54px] text-left transition-all flex items-center gap-[10px] ${
                          active
                            ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/20 shadow-xs'
                            : 'border-black/10 dark:border-white/12 bg-white dark:bg-[#1A241E] hover:border-[#2F6B4F]/50'
                        }`}
                      >
                        <div
                          className={`w-[40px] h-[40px] rounded-[10px] flex items-center justify-center font-bold shrink-0 ${
                            active
                              ? 'bg-[#2F6B4F] text-white'
                              : 'bg-[#F4F2EC] dark:bg-white/8 text-[#2F6B4F] dark:text-[#7AC49D]'
                          }`}
                          style={{ fontSize: `${Math.min(20, opt.previewRootPx)}px` }}
                        >
                          กA
                        </div>

                        <div className="min-w-0 flex-1">
                          <div
                            data-no-elderly-wrap="true"
                            className="flex items-center justify-between gap-[6px]"
                          >
                            <span
                              data-senior-keep-size="true"
                              className="text-[15px] font-bold text-[#1A2620] dark:text-white leading-snug"
                            >
                              {isEn ? opt.labelEn : opt.labelTh}
                            </span>
                            <span
                              data-senior-keep-size="true"
                              className={`text-[11px] font-mono-num font-semibold px-[7px] py-[2px] rounded-[7px] whitespace-nowrap shrink-0 ${
                                opt.isElderly
                                  ? 'bg-amber-500/15 text-[#9C5410] dark:text-[#F2C078]'
                                  : 'bg-black/6 dark:bg-white/10 text-[#5E6B63] dark:text-[#98A69D]'
                              }`}
                            >
                              {isEn ? opt.badgeEn : opt.badgeTh}
                            </span>
                          </div>
                          <div
                            data-senior-keep-size="true"
                            className="text-[12px] text-[#5E6B63] dark:text-[#98A69D] mt-[2px] leading-snug"
                          >
                            {isEn ? opt.subEn : opt.subTh}
                          </div>
                        </div>

                        <div
                          className={`w-[20px] h-[20px] rounded-full border-2 flex items-center justify-center shrink-0 ${
                            active
                              ? 'border-[#2F6B4F] bg-[#2F6B4F] text-white'
                              : 'border-black/20 dark:border-white/25'
                          }`}
                        >
                          {active && <Check className="w-[12px] h-[12px] stroke-[3]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* STAGE 2, SUB-STEP 1: PICK 1 EASY GOAL */}
          {stage === 'goal' && goalSubStep === 1 && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-white dark:bg-[#17211C] border border-[#2F6B4F]/20 text-xs sm:text-sm text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed">
                {isEn
                  ? 'Hi there! I am your Daily Sister. Let us start super gently — pick 1 small habit you would love to try today, and a kitten will arrive to cheer you on!'
                  : 'สวัสดีค่ะ พี่สาวประจำวันเองนะ 🌿 มาเริ่มต้นแบบไม่กดดันกันเถอะ เลือกเป้าหมายง่ายๆ แค่ 1 อย่างด้านล่าง แล้วจะมีน้องแมวตัวแรกมารออยู่เป็นเพื่อนเลย!'}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {STARTER_PRESETS.map((preset) => {
                  const selected = !isCustomMode && selectedPresetId === preset.id;
                  const pDim = DIMENSION_MAP[preset.dimension];
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset)}
                      className={`p-3.5 rounded-2xl border text-left transition-all flex items-start gap-3 min-h-[68px] ${
                        selected
                          ? 'bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/25 border-[#2F6B4F] shadow-sm'
                          : 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/10 hover:border-[#2F6B4F]/50'
                      }`}
                    >
                      <span className="text-2xl leading-none shrink-0 mt-0.5" aria-hidden="true">
                        {preset.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-[#1A2620] dark:text-white leading-snug">
                          {isEn ? preset.titleEn : preset.titleTh}
                        </div>
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                          {isEn ? pDim.labelEn : pDim.labelTh}
                        </div>
                      </div>
                      {selected && (
                        <span className="w-5 h-5 rounded-full bg-[#2F6B4F] text-white flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Convenient - / + stepper & numeric input to adjust daily target */}
              {!isCustomMode && (
                <div className="p-3 rounded-2xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#1A2620] dark:text-white">
                      {isEn ? 'Daily Target' : 'ปรับเป้าหมายต่อวัน'}
                    </div>
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate">
                      {activeGoalTitle}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setPresetDailyTarget((prev) => Math.max(1, prev - presetAdjustStep))
                      }
                      aria-label={isEn ? 'Decrease target' : 'ลดเป้าหมาย'}
                      className="min-h-[40px] min-w-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/5 flex items-center justify-center hover:border-[#2F6B4F] transition-colors"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      inputMode="numeric"
                      value={presetDailyTarget}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (!Number.isNaN(v)) setPresetDailyTarget(Math.max(1, Math.round(v)));
                      }}
                      aria-label={isEn ? 'Daily target value' : 'จำนวนเป้าหมายต่อวัน'}
                      className="w-16 min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] text-center text-sm font-mono-num font-bold text-[#1A2620] dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPresetDailyTarget((prev) => Math.min(10000, prev + presetAdjustStep))
                      }
                      aria-label={isEn ? 'Increase target' : 'เพิ่มเป้าหมาย'}
                      className="min-h-[40px] min-w-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/5 flex items-center justify-center hover:border-[#2F6B4F] transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] pl-0.5 whitespace-nowrap">
                      {activeUnit}
                    </span>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'Or type your own easy goal:' : 'หรือพิมพ์เป้าหมายเล็กๆ ของคุณเอง:'}
                </label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder={
                    isEn
                      ? 'e.g. Stretch for 5 minutes every morning'
                      : 'เช่น ยืดเส้นยืดสายวันละ 5 นาที, เดินเล่นหลังเลิกงาน...'
                  }
                  className="w-full min-h-[44px] rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3.5 text-sm text-[#1A2620] dark:text-white focus:outline-none focus:border-[#2F6B4F]"
                />
              </div>
            </div>
          )}

          {/* STAGE 2, SUB-STEP 2: MEET & NAME YOUR FIRST CAT */}
          {stage === 'goal' && goalSubStep === 2 && (
            <div className="space-y-4 text-center">
              <div className="rounded-3xl bujo-dots bg-gradient-to-b from-[#FFFDF7] to-[#EFF7F2] dark:from-[#1B2520] dark:to-[#131C18] border border-[#2F6B4F]/20 py-6 px-4 flex flex-col items-center justify-center relative overflow-hidden">
                <CatSvg
                  coat={activeCoat}
                  stage={1}
                  animState="happy"
                  variantSeed={`onboarding-${activeCoat}`}
                  size={136}
                />
                <div className="mt-2 text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1.5">
                  <span>
                    {isEn ? CAT_COATS[activeCoat].breedEn : CAT_COATS[activeCoat].breedTh}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{isEn ? dimMeta.labelEn : dimMeta.labelTh}</span>
                </div>
              </div>

              <div className="text-left space-y-2">
                <label className="text-xs font-semibold text-[#1A2620] dark:text-white block">
                  {isEn ? 'Give your kitten a cute name:' : 'ตั้งชื่อให้น้องแมวตัวแรกของคุณ:'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder={isEn ? 'Enter cat name...' : 'พิมพ์ชื่อน้องแมว...'}
                    className="flex-1 min-w-0 min-h-[44px] rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3.5 text-sm font-medium focus:outline-none focus:border-[#2F6B4F]"
                  />
                  <button
                    type="button"
                    onClick={handleRandomizeCatName}
                    className="min-h-[44px] px-3.5 rounded-2xl border border-[#2F6B4F]/35 bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#2F6B4F]/18 shrink-0 transition-colors"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Random' : 'สุ่มชื่อน่ารักๆ'}</span>
                  </button>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 text-left space-y-1">
                <div className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1.5">
                  <Fish className="w-3.5 h-3.5" />
                  <span>{isEn ? 'How Cattery Journal works' : 'กติกาน่ารักๆ ของบ้านแมว'}</span>
                </div>
                <p className="text-xs text-[#46564E] dark:text-[#C5D1CA] leading-relaxed">
                  {isEn
                    ? 'Complete your goal = earn cat food points, and keep your cat happily fed to level up into the Hall of Fame!'
                    : 'ทำเป้าหมายสำเร็จ = ได้แต้มอาหารแมว และดูแลให้น้องอิ่มเพื่ออัปเลเวลเข้าสู่ Hall of Fame'}
                </p>
              </div>
            </div>
          )}

          {/* STAGE 2, SUB-STEP 3: INTERACTIVE TRIAL (+1 LOG & FEED CAT) */}
          {stage === 'goal' && goalSubStep === 3 && (
            <div className="space-y-4">
              <div className="rounded-3xl bujo-dots bg-gradient-to-b from-[#FFFDF7] to-[#EEF8F2] dark:from-[#1B2520] dark:to-[#131C18] border border-[#2F6B4F]/25 p-5 flex flex-col items-center text-center relative overflow-hidden">
                {sparkleBurst && (
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    <Sparkles className="w-12 h-12 text-amber-400 animate-ping opacity-75" />
                  </div>
                )}
                <CatSvg
                  coat={activeCoat}
                  stage={1}
                  animState={catAnimState}
                  variantSeed={`onboarding-${activeCoat}`}
                  size={128}
                />
                <div className="mt-2 font-bold text-base text-[#1A2620] dark:text-white">
                  {displayCatName}
                </div>

                {/* Clean unboxed live status readout */}
                <div className="mt-1.5 flex items-center justify-center gap-2.5 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  <span>
                    {isEn ? 'Food:' : 'อาหารแมว:'}{' '}
                    <strong className="font-mono-num text-[#C26D27]">
                      {trialFed ? 30 : trialLogged ? 55 : 0}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {isEn ? 'Fullness:' : 'ความอิ่ม:'}{' '}
                    <strong className="font-mono-num text-[#2F6B4F] dark:text-[#7AC49D]">
                      {trialFed ? '88%' : '65%'}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={trialLogged}
                  onClick={handleTrialLog}
                  className={`w-full min-h-[48px] px-4 rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
                    trialLogged
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-700/50'
                      : 'bg-[#2F6B4F] hover:bg-[#25573F] text-white shadow-sm'
                  }`}
                >
                  {trialLogged ? (
                    <span className="flex items-center gap-2 min-w-0">
                      <Check className="w-4 h-4 shrink-0" />
                      <span className="whitespace-nowrap">
                        {isEn
                          ? `Checked in +${activeStepAmount} ${activeUnit} (+55 🐟)`
                          : `เช็กอิน +${activeStepAmount} ${activeUnit} แล้ว (+55 🐟)`}
                      </span>
                    </span>
                  ) : (
                    <span className="whitespace-nowrap">
                      {isEn
                        ? '✨ First Check-in (+55 🐟)'
                        : '✨ ทดลองเช็กอินครั้งแรก (+55 🐟)'}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  disabled={!trialLogged || trialFed}
                  onClick={handleTrialFeed}
                  className={`w-full min-h-[48px] px-4 rounded-2xl text-sm font-semibold flex items-center justify-between gap-2 transition-all ${
                    trialFed
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-700/50'
                      : trialLogged
                      ? 'bg-[#C26D27] hover:bg-[#A65B1D] text-white shadow-sm'
                      : 'bg-black/5 dark:bg-white/5 text-[#5E6B63]/60 dark:text-[#98A69D]/50 border border-black/8 dark:border-white/8 cursor-not-allowed'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {trialFed ? (
                      <Check className="w-4 h-4 shrink-0" />
                    ) : (
                      <Utensils className="w-4 h-4 shrink-0" />
                    )}
                    <span className="truncate">
                      {trialFed
                        ? isEn
                          ? `${displayCatName} loved it! Happiness 96%`
                          : `${displayCatName} กินอิ่มอร่อยมากเลย! ความสุข 96%`
                        : isEn
                        ? `Feed ${displayCatName}`
                        : `ป้อนอาหารให้${displayCatName}`}
                    </span>
                  </span>
                  {trialLogged && !trialFed && (
                    <span className="text-xs font-mono-num opacity-90 shrink-0">-25 🐟</span>
                  )}
                </button>
              </div>

              {trialFed && (
                <div className="p-3.5 rounded-2xl bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/20 border border-[#2F6B4F]/25 flex items-start gap-2.5 text-xs text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed">
                  <img
                    src={getSisterAvatarUrl({ pose: 'happy' })}
                    alt=""
                    className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#2F6B4F]/25"
                  />
                  <div>
                    <div className="font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                      {isEn ? 'Awesome job!' : 'เก่งมากเลยค่ะ!'}
                    </div>
                    <p className="mt-0.5">
                      {isEn
                        ? `Next, let me quickly show you all 4 main tabs of Cattery Journal so you feel right at home.`
                        : `ต่อไปพี่สาวขอพาเดินชม 4 หน้าจอหลักของแอปสั้นๆ จะได้ใช้งานได้คล่องตั้งแต่วันแรกเลยนะ`}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STAGE 3: 4-SCREEN INTERACTIVE APP TOUR */}
          {stage === 'tour' && (
            <div className="space-y-4">
              {/* Interactive 4-Tab Mini Preview Switcher */}
              <div className="grid grid-cols-4 gap-1.5 p-1 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06]">
                {[
                  { id: 'dashboard' as OnboardingPreviewTab, icon: LayoutGrid, label: isEn ? 'Home' : 'หน้าหลัก' },
                  { id: 'goals' as OnboardingPreviewTab, icon: Target, label: isEn ? 'Goals' : 'เป้าหมาย' },
                  { id: 'planner' as OnboardingPreviewTab, icon: BookOpen, label: isEn ? 'Journal' : 'สมุดบันทึก' },
                  { id: 'garden' as OnboardingPreviewTab, icon: Cat, label: isEn ? 'Cattery' : 'บ้านแมว' },
                ].map((tabItem, idx) => {
                  const Icon = tabItem.icon;
                  const active = tourIndex === idx;
                  return (
                    <button
                      key={tabItem.id}
                      type="button"
                      onClick={() => setTourIndex(idx)}
                      className={`min-h-[42px] px-1.5 py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-all ${
                        active
                          ? 'bg-white dark:bg-[#1A2620] text-[#2F6B4F] dark:text-[#7AC49D] shadow-xs'
                          : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate max-w-full">{tabItem.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Large Illustrated Preview Card */}
              {renderTourIllustration(activeTourSlide.id)}

              {/* 3 Practical Highlights */}
              <ul className="space-y-2 px-0.5">
                {(isEn ? activeTourSlide.bulletsEn : activeTourSlide.bulletsTh).map((line) => (
                  <li
                    key={line}
                    className="flex items-start gap-2 text-xs text-[#46564E] dark:text-[#B9C8BF] leading-snug"
                  >
                    <Check className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Footer Navigation Controls */}
        <div
          data-no-elderly-wrap="true"
          className={
            stage === 'font'
              ? 'px-[14px] py-[10px] bg-white dark:bg-[#17211C] border-t border-black/6 dark:border-white/10 flex items-center justify-between gap-[8px] shrink-0'
              : 'px-4 sm:px-5 py-3.5 bg-white dark:bg-[#17211C] border-t border-black/6 dark:border-white/10 flex items-center justify-between gap-2 shrink-0'
          }
        >
          {/* STAGE 1 FOOTER */}
          {stage === 'language' && (
            <>
              <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] min-w-0 shrink-0">
                {isEn ? 'Step 1 of 3' : 'ลำดับที่ 1 / 3'}
              </div>
              <button
                type="button"
                onClick={() => {
                  onSelectLanguage(language);
                  setStage('font');
                }}
                className="min-h-[44px] px-4 sm:px-5 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors shrink-0"
              >
                <span className="whitespace-nowrap">{isEn ? 'Confirm & Continue' : 'ยืนยันภาษา · ไปต่อ'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </>
          )}

          {/* STAGE 2 (FONT SIZE) FOOTER */}
          {stage === 'font' && (
            <>
              <button
                type="button"
                data-elderly-compact="true"
                data-senior-keep-size="true"
                data-no-elderly-wrap="true"
                onClick={() => {
                  if (initialStage === 'language') {
                    setStage('language');
                  } else {
                    onSkip();
                  }
                }}
                className="min-h-[42px] px-[12px] py-[8px] rounded-[14px] border border-black/12 dark:border-white/15 text-[14px] font-medium inline-flex items-center justify-center gap-[5px] hover:bg-black/5 dark:hover:bg-white/5 shrink-0"
              >
                <ArrowLeft className="w-[15px] h-[15px] shrink-0" />
                <span>{initialStage === 'language' ? (isEn ? 'Back' : 'ย้อนกลับ') : isEn ? 'Close' : 'ปิด'}</span>
              </button>
              <button
                type="button"
                data-elderly-compact="true"
                data-senior-keep-size="true"
                data-no-elderly-wrap="true"
                onClick={() => {
                  applyRootFontSizeToDocument(selectedFontSize);
                  onConfirmFontSize?.(selectedFontSize);
                  setTourIndex(0);
                  setStage('tour');
                }}
                className="min-h-[42px] min-w-0 px-[14px] py-[8px] rounded-[14px] bg-[#2F6B4F] hover:bg-[#25573F] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-[6px] shadow-sm transition-colors text-center leading-tight"
              >
                <span>
                  {isEn ? 'Confirm · Next' : 'ยืนยันขนาดนี้ · ไปต่อ'}
                </span>
                <ArrowRight className="w-[15px] h-[15px] shrink-0" />
              </button>
            </>
          )}

          {/* STAGE 2 FOOTER */}
          {stage === 'goal' && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (goalSubStep > 1) {
                    setGoalSubStep((s) => (s === 3 ? 2 : 1));
                  } else if (initialStage === 'language') {
                    setStage('language');
                  } else {
                    onSkip();
                  }
                }}
                className="min-h-[44px] px-4 rounded-2xl border border-black/12 dark:border-white/15 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>
                  {goalSubStep > 1 || initialStage === 'language'
                    ? isEn
                      ? 'Back'
                      : 'ย้อนกลับ'
                    : isEn
                    ? 'Close'
                    : 'ปิด'}
                </span>
              </button>

              {goalSubStep < 3 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (goalSubStep === 1 && !catName.trim()) {
                      setCatName(
                        isEn
                          ? CAT_COATS[activeCoat].defaultNameEn
                          : CAT_COATS[activeCoat].defaultNameTh
                      );
                    }
                    setGoalSubStep((s) => (s === 1 ? 2 : 3));
                  }}
                  className="min-h-[44px] px-5 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors"
                >
                  <span>{isEn ? 'Next' : 'ถัดไป'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleContinueToTourFromGoal}
                  className="flex-1 sm:flex-none min-h-[44px] px-5 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                >
                  <span>{isEn ? 'Continue · View App Tour' : 'ไปต่อ · ดูวิธีใช้งานแอป'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </>
          )}

          {/* STAGE 3 FOOTER */}
          {stage === 'tour' && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (tourIndex > 0) {
                    setTourIndex((i) => i - 1);
                  } else if (initialStage === 'language' || initialStage === 'font') {
                    setStage('font');
                  } else if (initialStage === 'goal') {
                    setGoalSubStep(3);
                    setStage('goal');
                  } else {
                    onSkip();
                  }
                }}
                className="min-h-[44px] px-4 rounded-2xl border border-black/12 dark:border-white/15 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{isEn ? 'Back' : 'ย้อนกลับ'}</span>
              </button>

              {/* Slide Progress Dots */}
              <div className="hidden sm:flex items-center gap-1.5">
                {TOUR_SLIDES.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setTourIndex(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    className={`h-2 rounded-full transition-all ${
                      idx === tourIndex
                        ? 'w-5 bg-[#2F6B4F] dark:bg-[#7AC49D]'
                        : 'w-2 bg-black/15 dark:bg-white/20 hover:bg-black/30'
                    }`}
                  />
                ))}
              </div>

              {tourIndex < TOUR_SLIDES.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setTourIndex((i) => Math.min(TOUR_SLIDES.length - 1, i + 1))}
                  className="min-h-[44px] px-5 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors"
                >
                  <span>{isEn ? 'Next' : 'ถัดไป'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onFinishAll}
                  className="flex-1 sm:flex-none min-h-[44px] px-5 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isEn ? 'Start Using App' : 'เริ่มต้นใช้งานจริง'}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
