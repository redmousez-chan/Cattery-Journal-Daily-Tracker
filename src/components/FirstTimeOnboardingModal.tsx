import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Fish,
  Shuffle,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import {
  CAT_COATS,
  DIMENSION_MAP,
  SISTER_AVATAR_URL,
  formatLocalDateKey,
} from '../data/dimensions';
import { CatSvg } from './CatSvg';
import type {
  AppLanguage,
  CatCoat,
  Goal,
  GoalReminderPeriod,
  LifeDimension,
} from '../types/journal';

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
    titleTh: 'ดื่มน้ำวันละ 6 แก้ว',
    titleEn: 'Drink 6 glasses of water daily',
    actionTh: 'ดื่มน้ำสะอาด',
    actionEn: 'Drink clean water',
    dimension: 'physical',
    catCoat: 'ginger',
    dailyTarget: 6,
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

interface FirstTimeOnboardingModalProps {
  isOpen: boolean;
  language: AppLanguage;
  onComplete: (payload: {
    goal: Omit<Goal, 'id' | 'createdAt' | 'currentProgress'>;
    catName: string;
    initialAmount: number;
    fedFirstMeal: boolean;
  }) => void;
  onSkip: () => void;
}

export const FirstTimeOnboardingModal: React.FC<FirstTimeOnboardingModalProps> = ({
  isOpen,
  language,
  onComplete,
  onSkip,
}) => {
  const isEn = language === 'en';
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedPresetId, setSelectedPresetId] = useState<string>('water');
  const [customTitle, setCustomTitle] = useState('');
  const [catName, setCatName] = useState(() => CAT_COATS.ginger.defaultNameTh);
  const [trialLogged, setTrialLogged] = useState(false);
  const [trialFed, setTrialFed] = useState(false);
  const [sparkleBurst, setSparkleBurst] = useState(false);

  const selectedPreset = useMemo(
    () => STARTER_PRESETS.find((p) => p.id === selectedPresetId) || STARTER_PRESETS[0],
    [selectedPresetId]
  );

  const isCustomMode = customTitle.trim().length > 0;
  const activeCoat: CatCoat = isCustomMode ? 'calico' : selectedPreset.catCoat;
  const activeDimension: LifeDimension = isCustomMode ? 'growth' : selectedPreset.dimension;
  const activeGoalTitle = isCustomMode
    ? customTitle.trim()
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
  const activeDailyTarget = isCustomMode ? 1 : selectedPreset.dailyTarget;
  const activeStepAmount =
    !isCustomMode && selectedPreset.id === 'save' ? 50 : 1;

  if (!isOpen) return null;

  const handleSelectPreset = (preset: StarterGoalPreset) => {
    setSelectedPresetId(preset.id);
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

  const handleFinish = () => {
    const targetDateObj = new Date();
    targetDateObj.setDate(targetDateObj.getDate() + 30);
    const targetDate = formatLocalDateKey(targetDateObj);
    const coatMeta = CAT_COATS[activeCoat];
    const finalCatName =
      catName.trim() || (isEn ? coatMeta.defaultNameEn : coatMeta.defaultNameTh);
    const totalTarget = activeDailyTarget * 30;

    onComplete({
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
  };

  const catAnimState = trialFed ? 'happy' : trialLogged ? 'idle' : 'idle';
  const dimMeta = DIMENSION_MAP[activeDimension];
  const displayCatName =
    catName.trim() || (isEn ? CAT_COATS[activeCoat].defaultNameEn : CAT_COATS[activeCoat].defaultNameTh);

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-onboarding-title"
    >
      <div className="w-full max-w-lg bg-[#FAF8F4] dark:bg-[#141D18] border border-black/10 dark:border-white/15 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Top Progress Header */}
        <div className="px-5 pt-4 pb-3 bg-white dark:bg-[#17211C] border-b border-black/6 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={SISTER_AVATAR_URL}
              alt={isEn ? 'Daily Sister' : 'พี่สาวประจำวัน'}
              className="w-10 h-10 rounded-2xl object-cover border border-[#2F6B4F]/25 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#2F6B4F] dark:text-[#7AC49D]">
                {isEn ? `Step ${step} of 3` : `ขั้นตอนที่ ${step} จาก 3`}
              </div>
              <h2
                id="welcome-onboarding-title"
                className="text-sm sm:text-base font-bold text-[#1A2620] dark:text-white truncate"
              >
                {step === 1
                  ? isEn
                    ? 'Welcome! Pick 1 Easy First Goal'
                    : 'ยินดีต้อนรับ! เริ่มจาก 1 เป้าหมายง่ายๆ'
                  : step === 2
                  ? isEn
                    ? 'Meet Your First Companion Cat!'
                    : 'พบกับน้องแมวคู่หูตัวแรกของคุณ!'
                  : isEn
                  ? 'Try Logging & Feeding Together'
                  : 'ลองบันทึกเป้าหมายและป้อนอาหารน้องกัน!'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onSkip}
            aria-label={isEn ? 'Skip introduction' : 'ข้ามการแนะนำ'}
            className="min-h-[36px] px-2.5 rounded-xl text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-1 shrink-0"
          >
            <span>{isEn ? 'Skip' : 'ข้าม'}</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 3-Step Indicator Bar */}
        <div className="px-5 pt-3 flex items-center gap-2">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
                s <= step ? 'bg-[#2F6B4F]' : 'bg-black/10 dark:bg-white/10'
              }`}
            />
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* STEP 1: Pick 1 Easy Goal */}
          {step === 1 && (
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

          {/* STEP 2: Meet & Name Your First Cat */}
          {step === 2 && (
            <div className="space-y-4 text-center">
              <div className="rounded-3xl bujo-dots bg-gradient-to-b from-[#FFFDF7] to-[#EFF7F2] dark:from-[#1B2520] dark:to-[#131C18] border border-[#2F6B4F]/20 py-6 px-4 flex flex-col items-center justify-center relative overflow-hidden">
                <Sparkles className="w-5 h-5 text-amber-400 absolute top-3.5 left-5 animate-pulse" />
                <Sparkles className="w-4 h-4 text-[#2F6B4F]/60 absolute bottom-4 right-6 animate-pulse" />
                <CatSvg
                  coat={activeCoat}
                  stage={1}
                  animState="happy"
                  variantSeed={`onboarding-${activeCoat}`}
                  size={140}
                />
                <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 dark:bg-white/10 border border-black/8 dark:border-white/10 text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D]">
                  <span>
                    {isEn ? CAT_COATS[activeCoat].breedEn : CAT_COATS[activeCoat].breedTh}
                  </span>
                  <span>·</span>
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

          {/* STEP 3: Interactive Trial (+1 Log & Feed Cat) */}
          {step === 3 && (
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
                  size={132}
                />
                <div className="mt-2 font-bold text-base text-[#1A2620] dark:text-white">
                  {displayCatName}
                </div>

                {/* Live Mini Status Pill */}
                <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-full bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 font-medium">
                    {isEn ? 'Food Bank:' : 'อาหารแมว:'}{' '}
                    <strong className="font-mono-num text-[#C26D27]">
                      {trialFed ? 30 : trialLogged ? 55 : 0}
                    </strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 font-medium">
                    {isEn ? 'Fullness:' : 'ความอิ่ม:'}{' '}
                    <strong className="font-mono-num text-[#2F6B4F] dark:text-[#7AC49D]">
                      {trialFed ? '88%' : '65%'}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Action 1: Try logging first goal progress */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={trialLogged}
                  onClick={handleTrialLog}
                  className={`w-full min-h-[48px] px-4 rounded-2xl text-sm font-semibold flex items-center justify-between gap-2 transition-all ${
                    trialLogged
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-700/50'
                      : 'bg-[#2F6B4F] hover:bg-[#25573F] text-white shadow-sm'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {trialLogged ? (
                      <Check className="w-4 h-4 shrink-0" />
                    ) : (
                      <Sparkles className="w-4 h-4 shrink-0" />
                    )}
                    <span className="truncate">
                      {trialLogged
                        ? isEn
                          ? `Logged +${activeStepAmount} ${activeUnit}! Earned +55 cat food`
                          : `บันทึก +${activeStepAmount} ${activeUnit} แล้ว! รับอาหารแมว +55 หน่วย`
                        : isEn
                        ? `Try logging your first goal (+${activeStepAmount})`
                        : `ทดลองบันทึกเป้าหมายครั้งแรก (+${activeStepAmount})`}
                    </span>
                  </span>
                  {!trialLogged && (
                    <span className="text-xs px-2 py-0.5 rounded-lg bg-white/20 shrink-0">
                      +55 🐟
                    </span>
                  )}
                </button>

                {/* Action 2: Feed Cat */}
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
                          ? `${displayCatName} loved the meal! Happiness 96%`
                          : `${displayCatName} กินอิ่มอร่อยมากเลย! ความสุข 96%`
                        : isEn
                        ? `Feed ${displayCatName}`
                        : `ป้อนอาหารให้${displayCatName}`}
                    </span>
                  </span>
                  {trialLogged && !trialFed && (
                    <span className="text-xs px-2 py-0.5 rounded-lg bg-white/20 shrink-0">
                      -25 🐟
                    </span>
                  )}
                </button>
              </div>

              {trialFed && (
                <div className="p-3.5 rounded-2xl bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/20 border border-[#2F6B4F]/25 flex items-start gap-2.5 text-xs text-[#1A2620] dark:text-[#EDF2EE] leading-relaxed">
                  <img
                    src={SISTER_AVATAR_URL}
                    alt=""
                    className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#2F6B4F]/25"
                  />
                  <div>
                    <div className="font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                      {isEn ? 'You are all set! 🎉' : 'เก่งมากเลยค่ะ พร้อมลุยแล้ว! 🎉'}
                    </div>
                    <p className="mt-0.5">
                      {isEn
                        ? `${displayCatName} is already happy and settled into your dashboard. Come visit anytime!`
                        : `พี่สาวบันทึกเป้าหมาย "${activeGoalTitle}" และพา${displayCatName}เข้าบ้านเรียบร้อยแล้ว เริ่มต้นใช้งานกันเลยนะ`}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-5 py-3.5 bg-white dark:bg-[#17211C] border-t border-black/6 dark:border-white/10 flex items-center justify-between gap-2.5">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              className="min-h-[44px] px-4 rounded-2xl border border-black/12 dark:border-white/15 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isEn ? 'Back' : 'ย้อนกลับ'}</span>
            </button>
          ) : (
            <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
              {isEn ? 'Takes less than 30s' : 'ใช้เวลาไม่ถึง 30 วินาที'}
            </div>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => {
                if (step === 1 && !catName.trim()) {
                  setCatName(
                    isEn ? CAT_COATS[activeCoat].defaultNameEn : CAT_COATS[activeCoat].defaultNameTh
                  );
                }
                setStep((s) => (s === 1 ? 2 : 3));
              }}
              className="min-h-[44px] px-5 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <span>{isEn ? 'Next' : 'ถัดไป'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="flex-1 sm:flex-none min-h-[44px] px-5 rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isEn ? 'Start Cattery Journal' : 'เริ่มต้นใช้งาน Cattery Journal'}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
