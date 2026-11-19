import React, { useEffect, useMemo, useState } from 'react';
import { X, ArrowRight, ArrowLeft, Check } from 'lucide-react';
import {
  DIMENSIONS,
  DIMENSION_MAP,
  HORIZON_META,
  formatLocalDateKey,
} from '../data/dimensions';
import type {
  CatCoat,
  Goal,
  GoalFrequency,
  GoalHorizon,
  LifeDimension,
} from '../types/journal';
import { CatSvg } from './CatSvg';

interface OnboardingModalProps {
  isOpen: boolean;
  initialDimension?: LifeDimension;
  isFirstTime?: boolean;
  editingGoal?: Goal | null;
  editingCatName?: string;
  onClose: () => void;
  onSaveGoal: (
    goal: Omit<Goal, 'id' | 'createdAt' | 'currentProgress'> & { catName?: string }
  ) => void;
  onUpdateGoal?: (
    goalId: string,
    patch: Partial<Omit<Goal, 'id' | 'createdAt'>> & { catName?: string }
  ) => void;
}

const getDefaultTargetDate = (daysAhead = 30) => {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return formatLocalDateKey(d);
};

const FREQUENCY_OPTIONS: { id: GoalFrequency; label: string; desc: string }[] = [
  { id: 'daily', label: 'ทำทุกวัน', desc: '7 วัน/สัปดาห์' },
  { id: 'weekly_once', label: 'สัปดาห์ละ 1 ครั้ง', desc: 'ทำสัปดาห์ละหน' },
  { id: 'custom_weekly', label: 'เลือกวัน/สัปดาห์', desc: 'กำหนดเอง 2–6 วัน' },
  { id: 'monthly', label: 'เดือนละ 1 ครั้ง', desc: 'ทำเดือนละหน' },
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  initialDimension,
  isFirstTime = false,
  editingGoal = null,
  editingCatName = '',
  onClose,
  onSaveGoal,
  onUpdateGoal,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [vision, setVision] = useState('');
  const [dimension, setDimension] = useState<LifeDimension>(initialDimension || 'physical');
  const [horizon, setHorizon] = useState<GoalHorizon>('month');
  const [title, setTitle] = useState('');
  const [targetDate, setTargetDate] = useState(() => getDefaultTargetDate(30));
  const [actionPlanTitle, setActionPlanTitle] = useState('');
  const [totalTarget, setTotalTarget] = useState<number>(30);
  const [unit, setUnit] = useState('ครั้ง');
  const [frequency, setFrequency] = useState<GoalFrequency>('daily');
  const [daysPerWeek, setDaysPerWeek] = useState<number>(3);
  const [catCoat, setCatCoat] = useState<CatCoat>(
    DIMENSION_MAP[initialDimension || 'physical'].defaultCatCoat
  );
  const [catName, setCatName] = useState('');

  // Reset cleanly whenever opening for a new goal OR populate when editing an existing goal
  useEffect(() => {
    if (!isOpen) return;
    if (editingGoal) {
      setStep(2);
      setVision(editingGoal.vision || '');
      setDimension(editingGoal.dimension);
      setHorizon(editingGoal.horizon);
      setTitle(editingGoal.title);
      setTargetDate(editingGoal.targetDate);
      setActionPlanTitle(editingGoal.actionPlanTitle);
      setTotalTarget(editingGoal.totalTarget);
      setUnit(editingGoal.unit);
      setFrequency(editingGoal.frequency || 'daily');
      setDaysPerWeek(editingGoal.daysPerWeek || 3);
      setCatCoat(editingGoal.catCoat);
      setCatName(editingCatName === 'น้องแมวปริศนา' ? '' : editingCatName);
    } else {
      const dim = initialDimension || 'physical';
      setStep(1);
      setVision('');
      setDimension(dim);
      setHorizon('month');
      setTitle('');
      setTargetDate(getDefaultTargetDate(30));
      setActionPlanTitle('');
      setTotalTarget(30);
      setUnit('ครั้ง');
      setFrequency('daily');
      setDaysPerWeek(3);
      setCatCoat(DIMENSION_MAP[dim].defaultCatCoat);
      setCatName('');
    }
  }, [isOpen, initialDimension, editingGoal, editingCatName]);

  const daysUntilTarget = useMemo(() => {
    const now = new Date();
    const target = new Date(`${targetDate}T00:00:00`);
    const diff = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(1, Number.isNaN(diff) ? 30 : diff);
  }, [targetDate]);

  const breakdown = useMemo(() => {
    const safeTotal = Math.max(1, Number(totalTarget) || 1);
    const weeksUntilTarget = Math.max(1, Math.ceil(daysUntilTarget / 7));
    const monthsUntilTarget = Math.max(1, Math.ceil(daysUntilTarget / 30));

    if (frequency === 'weekly_once') {
      const weekly = Math.max(1, Math.ceil(safeTotal / weeksUntilTarget));
      const monthly = Math.min(safeTotal, weekly * 4);
      return {
        perSession: weekly,
        weekly,
        monthly,
        sessionLabel: 'ต่อครั้ง (สัปดาห์ละ 1 ครั้ง)',
      };
    }

    if (frequency === 'custom_weekly') {
      const safeDays = Math.min(6, Math.max(2, daysPerWeek));
      const totalSessions = Math.max(1, weeksUntilTarget * safeDays);
      const perSession = Math.max(1, Math.ceil(safeTotal / totalSessions));
      const weekly = Math.min(safeTotal, perSession * safeDays);
      const monthly = Math.min(safeTotal, weekly * 4);
      return {
        perSession,
        weekly,
        monthly,
        sessionLabel: `ต่อวันที่ทำ (${safeDays} วัน/สัปดาห์)`,
      };
    }

    if (frequency === 'monthly') {
      const monthly = Math.max(1, Math.ceil(safeTotal / monthsUntilTarget));
      return {
        perSession: monthly,
        weekly: monthly,
        monthly,
        sessionLabel: 'ต่อครั้ง (เดือนละ 1 ครั้ง)',
      };
    }

    const daily = Math.max(1, Math.ceil(safeTotal / daysUntilTarget));
    const weekly = Math.min(safeTotal, Math.ceil(daily * 7));
    const monthly = Math.min(safeTotal, Math.ceil(daily * 30));
    return {
      perSession: daily,
      weekly,
      monthly,
      sessionLabel: 'เป้ารายวัน',
    };
  }, [totalTarget, daysUntilTarget, frequency, daysPerWeek]);

  if (!isOpen) return null;

  const isEditing = Boolean(editingGoal);

  const handleDimensionPick = (dim: LifeDimension) => {
    setDimension(dim);
    setCatCoat(DIMENSION_MAP[dim].defaultCatCoat);
  };

  const handleHorizonPick = (h: GoalHorizon) => {
    setHorizon(h);
    const d = new Date();
    if (h === 'day') d.setDate(d.getDate() + 1);
    else if (h === 'week') d.setDate(d.getDate() + 7);
    else if (h === 'month') d.setMonth(d.getMonth() + 1);
    else if (h === 'year') d.setFullYear(d.getFullYear() + 1);
    else d.setFullYear(d.getFullYear() + 3);
    setTargetDate(formatLocalDateKey(d));
  };

  const handleSubmit = () => {
    const cleanUnit = unit.trim() || 'ครั้ง';
    const cleanTitle =
      title.trim() ||
      vision.trim() ||
      `เป้าหมายด้าน${DIMENSION_MAP[dimension].labelTh}`;

    const freqSentence =
      frequency === 'weekly_once'
        ? `ทำสัปดาห์ละ 1 ครั้ง ครั้งละ ${breakdown.perSession.toLocaleString('th-TH')} ${cleanUnit}`
        : frequency === 'custom_weekly'
        ? `ทำสัปดาห์ละ ${daysPerWeek} วัน วันละ ${breakdown.perSession.toLocaleString('th-TH')} ${cleanUnit}`
        : frequency === 'monthly'
        ? `ทำเดือนละ 1 ครั้ง ครั้งละ ${breakdown.perSession.toLocaleString('th-TH')} ${cleanUnit}`
        : `ลงมือทำสม่ำเสมอวันละ ${breakdown.perSession.toLocaleString('th-TH')} ${cleanUnit}`;

    const cleanAction = actionPlanTitle.trim() || freqSentence;

    const payload = {
      title: cleanTitle,
      vision: vision.trim() || undefined,
      dimension,
      horizon,
      targetDate,
      actionPlanTitle: cleanAction,
      unit: cleanUnit,
      totalTarget: Math.max(1, Number(totalTarget) || 1),
      frequency,
      daysPerWeek: frequency === 'custom_weekly' ? daysPerWeek : undefined,
      yearlyTarget: horizon === 'year' || horizon === 'life' ? totalTarget : undefined,
      monthlyTarget: breakdown.monthly,
      weeklyTarget: breakdown.weekly,
      dailyTarget: breakdown.perSession,
      catCoat,
      catName: catName.trim() || undefined,
      rewardUnitLabel: `เริ่มบันทึกความคืบหน้าครั้งแรกเพื่อปลดล็อคน้องแมว และรับอาหารตามสัดส่วนเป้า`,
    };

    if (editingGoal && onUpdateGoal) {
      onUpdateGoal(editingGoal.id, payload);
    } else {
      onSaveGoal(payload);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="w-full max-w-lg bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 max-h-[92vh] flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto mt-3" />

        {/* Header */}
        <div className="px-6 pt-4 pb-3 border-b border-black/8 dark:border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/src/assets/images/assistant_avatar_1795014591683.jpg"
              alt="ผู้ช่วยส่วนตัว BloomNote"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border border-black/10 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                ขั้นตอนที่ {step} จาก 4 ·{' '}
                {isEditing ? 'แก้ไขรายละเอียดเป้าหมาย' : 'ตั้งเป้าหมายแบบค่อยเป็นค่อยไป'}
              </div>
              <h2 id="onboarding-title" className="text-base font-semibold truncate">
                {isEditing
                  ? 'แก้ไขเป้าหมาย'
                  : isFirstTime
                  ? 'เริ่มต้นออกแบบชีวิตที่ดีขึ้น'
                  : 'สร้างเป้าหมายใหม่และรับน้องแมว'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {step === 1 && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10">
                <p className="text-sm leading-relaxed">
                  {isEditing
                    ? 'ปรับมุมมองหรือเปลี่ยนมิติชีวิตของเป้าหมายนี้ได้เลย'
                    : '“สวัสดี ฉันคือผู้ช่วยของคุณ มาตั้งเป้าหมายใหม่และรับน้องแมวคู่ใจมาดูแลไปด้วยกันนะ”'}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">
                  คุณอยากมีชีวิตแบบไหนในวันข้างหน้า?
                </label>
                <textarea
                  rows={3}
                  value={vision}
                  onChange={(e) => setVision(e.target.value)}
                  placeholder="เช่น มีสุขภาพแข็งแรง เดินคล่องแคล่ว มีเงินสำรองอุ่นใจ และมีเวลาให้ครอบครัว..."
                  className="w-full rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">
                  เป้าหมายนี้เกี่ยวกับเรื่องไหน?
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {DIMENSIONS.map((d) => {
                    const active = dimension === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => handleDimensionPick(d.id)}
                        className={`min-h-[48px] px-3 py-2.5 rounded-2xl text-left border transition-colors ${
                          active
                            ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                            : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10 hover:border-black/20'
                        }`}
                      >
                        <div className="text-sm font-medium">{d.labelTh}</div>
                        <div
                          className={`text-[11px] truncate ${
                            active ? 'text-white/80' : 'text-[#5E6B63] dark:text-[#98A69D]'
                          }`}
                        >
                          ปลดล็อคแมวประจำมิติ
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  ตั้งชื่อเป้าหมายที่ชัดเจนของคุณ
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    dimension === 'physical'
                      ? 'เช่น ออกกำลังกายสัปดาห์ละ 1 ครั้ง หรือ เดินเดือนละ 100,000 ก้าว'
                      : dimension === 'finance'
                      ? 'เช่น เก็บเงินสำรองฉุกเฉิน 200,000 บาท'
                      : 'เช่น อ่านหนังสือพัฒนาตัวเองเดือนละ 2 เล่ม'
                  }
                  className="w-full min-h-[46px] rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  ช่วงระยะเวลาของเป้าหมายนี้
                </label>
                <div className="flex flex-wrap gap-2">
                  {(['life', 'year', 'month', 'week', 'day'] as GoalHorizon[]).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => handleHorizonPick(h)}
                      className={`min-h-[44px] px-3.5 rounded-xl text-sm font-medium transition-colors ${
                        horizon === h
                          ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                          : 'bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10'
                      }`}
                    >
                      {HORIZON_META[h].shortTh}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  ต้องการให้สำเร็จภายในวันที่ (ปี - เดือน - วัน)
                </label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full min-h-[46px] rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-4 text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
                />
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-1.5">
                  เหลือเวลาอีก {daysUntilTarget.toLocaleString('th-TH')} วันในการลงมือทำ
                </p>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  คิดว่าต้องทำอะไรบ้างให้ไปถึงเป้าหมายนี้ (Action Plan)
                </label>
                <input
                  type="text"
                  value={actionPlanTitle}
                  onChange={(e) => setActionPlanTitle(e.target.value)}
                  placeholder="เช่น ซักผ้าจัดบ้านทุกวันเสาร์ หรือ ออมเงินทุกสัปดาห์"
                  className="w-full min-h-[46px] rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
                />
              </div>

              {/* Frequency Selector */}
              <div className="space-y-2">
                <label className="block text-sm font-medium">
                  เลือกความถี่ที่คุณอยากลงมือทำ
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {FREQUENCY_OPTIONS.map((opt) => {
                    const active = frequency === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFrequency(opt.id)}
                        className={`min-h-[48px] px-3 py-2 rounded-2xl border text-left transition-colors ${
                          active
                            ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                            : 'bg-[#FAF8F4] dark:bg-white/5 border-black/8 dark:border-white/10'
                        }`}
                      >
                        <div className="text-xs sm:text-sm font-medium">{opt.label}</div>
                        <div
                          className={`text-[11px] ${
                            active ? 'text-white/80' : 'text-[#5E6B63] dark:text-[#98A69D]'
                          }`}
                        >
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {frequency === 'custom_weekly' && (
                  <div className="flex items-center justify-between gap-2 pt-1 px-3 py-2 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10">
                    <span className="text-xs font-medium">ทำสัปดาห์ละกี่วัน?</span>
                    <div className="flex items-center gap-1">
                      {[2, 3, 4, 5, 6].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setDaysPerWeek(n)}
                          className={`w-8 h-8 rounded-lg text-xs font-mono-num font-semibold ${
                            daysPerWeek === n
                              ? 'bg-[#2F6B4F] text-white'
                              : 'bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/10'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium mb-1.5">เป้าหมายรวมทั้งหมด</label>
                  <input
                    type="number"
                    min={1}
                    value={totalTarget}
                    onChange={(e) => setTotalTarget(Number(e.target.value))}
                    className="w-full min-h-[46px] rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-4 text-sm font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5">หน่วยนับ</label>
                  <input
                    type="text"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="ก้าว / บาท / หน้า / ครั้ง"
                    className="w-full min-h-[46px] rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-4 text-sm"
                  />
                </div>
              </div>

              {/* Automatic Cascade Math */}
              <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 p-4">
                <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mb-3">
                  ผู้ช่วยคำนวณเป้าตามความถี่ที่คุณเลือก
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-xl bg-white dark:bg-[#17211C] border border-black/6 dark:border-white/8">
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">ต่อเดือน</div>
                    <div className="text-base font-mono-num font-semibold mt-0.5">
                      {breakdown.monthly.toLocaleString('th-TH')}
                    </div>
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">{unit}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white dark:bg-[#17211C] border border-black/6 dark:border-white/8">
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">ต่อสัปดาห์</div>
                    <div className="text-base font-mono-num font-semibold mt-0.5">
                      {breakdown.weekly.toLocaleString('th-TH')}
                    </div>
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">{unit}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#2F6B4F]/10 border border-[#2F6B4F]/25">
                    <div className="text-[11px] text-[#2F6B4F] dark:text-[#7AC49D] font-medium leading-tight">
                      {breakdown.sessionLabel}
                    </div>
                    <div className="text-base font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D] mt-0.5">
                      {breakdown.perSession.toLocaleString('th-TH')}
                    </div>
                    <div className="text-[11px] text-[#2F6B4F] dark:text-[#7AC49D]">{unit}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="rounded-3xl bujo-dots bg-[#FAF6EC] dark:bg-[#111A15] border border-black/8 dark:border-white/10 p-5 flex flex-col items-center text-center gap-3">
                <CatSvg
                  coat={catCoat}
                  locked={!isEditing || (editingGoal?.currentProgress ?? 0) === 0}
                  size={92}
                />
                <div className="space-y-1 max-w-sm">
                  <h3 className="text-base font-semibold">
                    {isEditing ? 'น้องแมวคู่ใจประจำเป้าหมายนี้' : 'น้องแมวปริศนาประจำเป้าหมายนี้'}
                  </h3>
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                    {isEditing
                      ? 'สามารถแก้ไขชื่อเล่นน้องแมวและบันทึกการเปลี่ยนแปลงเป้าหมายได้ทันที'
                      : 'เมื่อตั้งเป้าหมายเสร็จ น้องแมวจะยังซ่อนตัวอยู่ในเงาปริศนา จนกว่าคุณจะเริ่มบันทึกความสำเร็จของเป้าหมายนี้เป็นครั้งแรก น้องแมวจึงจะปลดล็อคและเผยโฉมให้คุณดูแล!'}
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1.5">
                  {isEditing ? 'ชื่อเล่นน้องแมว' : 'ตั้งชื่อเล่นรอล่วงหน้า (ไม่บังคับ)'}
                </label>
                <input
                  type="text"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  maxLength={24}
                  placeholder="เว้นว่างไว้เพื่อใช้ชื่ออัตโนมัติหลังปลดล็อค"
                  className="w-full min-h-[44px] rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-4 text-sm"
                />
              </div>

              <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 text-sm space-y-1">
                <div className="font-semibold">
                  {title || `เป้าหมายด้าน${DIMENSION_MAP[dimension].labelTh}`}
                </div>
                <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  {DIMENSION_MAP[dimension].labelTh} ·{' '}
                  {FREQUENCY_OPTIONS.find((f) => f.id === frequency)?.label} ·{' '}
                  {breakdown.perSession.toLocaleString('th-TH')} {unit}/ครั้ง
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:px-6 border-t border-black/8 dark:border-white/10 flex items-center justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
              className="min-h-[44px] px-4 rounded-xl border border-black/12 dark:border-white/15 text-sm font-medium flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>ย้อนกลับ</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl text-sm text-[#5E6B63] dark:text-[#98A69D]"
            >
              ข้ามไว้ก่อน
            </button>
          )}

          <div className="flex items-center gap-2">
            {isEditing && step < 4 && (
              <button
                type="button"
                onClick={handleSubmit}
                className="min-h-[44px] px-4 rounded-xl border border-[#2F6B4F] text-[#2F6B4F] dark:text-[#7AC49D] text-sm font-medium flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>บันทึกเลย</span>
              </button>
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
                className="min-h-[44px] px-5 rounded-xl bg-[#2F6B4F] text-white text-sm font-medium flex items-center gap-1.5 hover:bg-[#25573F] transition-colors"
              >
                <span>ถัดไป</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                className="min-h-[44px] px-5 rounded-xl bg-[#2F6B4F] text-white text-sm font-medium flex items-center gap-1.5 hover:bg-[#25573F] transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>
                  {isEditing ? 'บันทึกการแก้ไข' : 'บันทึกเป้าหมายและรับน้องแมว'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
