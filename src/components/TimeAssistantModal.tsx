import React, { useEffect, useState } from 'react';
import {
  X,
  Sun,
  CloudSun,
  Moon,
  Sunset,
  CalendarCheck2,
  RefreshCw,
  CheckCircle2,
  ArrowRightCircle,
  Wallet,
  Utensils,
  Lightbulb,
  BookOpen,
  CalendarDays,
  Watch,
  Bell,
  BellOff,
  HeartPulse,
  Plus,
} from 'lucide-react';
import {
  ACTIVITY_CATEGORY_META,
  AUSPICIOUS_COLORS_BY_DAY,
  DIMENSIONS,
  MOOD_META,
  SISTER_AVATAR_URL,
  formatLocalDateKey,
  getAllActivityItems,
  getGentleReminderMessage,
  getThaiFullDate,
} from '../data/dimensions';
import {
  connectBluetoothHeartRate,
  fetchLiveWeather,
  isWebBluetoothSupported,
  parseHealthExportFile,
} from '../services/weatherAndHealth';
import { SaturdaySisterTarot } from './SaturdaySisterTarot';
import type {
  AppLanguage,
  BuJoEntry,
  CustomActivityItem,
  DailyTrackerLog,
  FinanceTransaction,
  Goal,
  LifeDimension,
  TarotDraw,
  WeatherSnapshot,
} from '../types/journal';

export type TimePeriod = 'morning' | 'midday' | 'evening' | 'night' | 'weekend';
export type AssistantSaveDest = 'dashboard-mood' | 'dashboard-finance' | 'planner-day';

export function detectCurrentTimePeriod(date: Date = new Date()): TimePeriod {
  const day = date.getDay();
  const hour = date.getHours();
  const min = date.getMinutes();
  if ((day === 0 || day === 6) && hour >= 9 && hour < 17) return 'weekend';
  if (hour < 10) return 'morning';
  if (hour < 17) return 'midday';
  if (hour < 20 || (hour === 20 && min < 30)) return 'evening';
  return 'night';
}

interface TimeAssistantModalProps {
  isOpen: boolean;
  initialPeriod?: TimePeriod;
  initialMorningTab?: 'focus' | 'dream' | 'tarot' | 'colors';
  language?: AppLanguage;
  todayLog: DailyTrackerLog;
  todayEntries: BuJoEntry[];
  todayTransactionsCount?: number;
  goals: Goal[];
  customActivities?: CustomActivityItem[];
  routineReminders?: string[];
  onToggleRoutineReminder?: (label: string) => void;
  onClose: () => void;
  onToggleFocusDimension: (dim: LifeDimension) => void;
  onAddBuJoEntry: (entry: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>) => void;
  onCompleteTask: (id: string) => void;
  onMigrateTask: (id: string, tomorrowDate: string) => void;
  onAddExpense: (amount: number, note: string, category: string) => void;
  onAddTransaction?: (tx: Omit<FinanceTransaction, 'id'>) => void;
  onUpdateDailyLog: (patch: Partial<Omit<DailyTrackerLog, 'date' | 'goalProgress'>>) => void;
  onLogGoalProgress?: (goalId: string, amount: number) => void;
  onSaveTarotDraw: (draw: TarotDraw) => void;
  onJumpToPlanner: () => void;
  onNavigateAfterSave?: (dest: AssistantSaveDest) => void;
  onActionToast?: (title: string, detail?: string) => void;
}

const MOOD_OPTIONS: { score: 1 | 2 | 3 | 4 | 5; label: string }[] = [
  { score: 5, label: 'เบิกบาน อิ่มใจ' },
  { score: 4, label: 'สบายใจ ราบรื่น' },
  { score: 3, label: 'เฉยๆ เรียบง่าย' },
  { score: 2, label: 'เหนื่อยล้า นิดหน่อย' },
  { score: 1, label: 'เครียด ต้องการพัก' },
];

const EMOTION_TAGS = ['ภูมิใจ', 'สงบ', 'ขอบคุณ', 'กระตือรือร้น', 'กังวล', 'เหนื่อยล้า', 'มีความหวัง'];

const WEEKEND_GUIDES = [
  { label: 'ซักผ้า / พับผ้า', folder: 'บ้านและกิจวัตร', topic: 'บ้าน' },
  { label: 'ทำความสะอาดบ้าน', folder: 'บ้านและกิจวัตร', topic: 'บ้าน' },
  { label: 'จัดระเบียบบ้านและโต๊ะทำงาน', folder: 'บ้านและกิจวัตร', topic: 'บ้าน' },
  { label: 'เปลี่ยนผ้าปูที่นอน', folder: 'บ้านและกิจวัตร', topic: 'บ้าน' },
  { label: 'จ่ายตลาด / เตรียมอาหารสัปดาห์หน้า', folder: 'บ้านและกิจวัตร', topic: 'มื้ออาหาร' },
  { label: 'เคลียร์บิลและสรุปรายจ่ายรายเดือน', folder: 'การเงิน', topic: 'การเงิน' },
  { label: 'ทบทวนเป้าหมายสัปดาห์หน้า', folder: 'หน้าหลัก', topic: 'แผนสัปดาห์' },
  { label: 'วัดความดันและพักผ่อนดูแลตัวเอง', folder: 'สุขภาพและความดัน', topic: 'สุขภาพ' },
];

const PERSONAL_ROUTINE_PRESETS = [
  'วัดความดันตอนเช้า แล้วมาบันทึกในโน๊ต',
  'ดื่มน้ำ 1 แก้วใหญ่และทานวิตามิน',
  'ยืดเหยียดร่างกาย 10 นาทีหลังตื่นนอน',
  'เช็กยอดออมเงินและงบประมาณประจำวัน',
];

export const TimeAssistantModal: React.FC<TimeAssistantModalProps> = ({
  isOpen,
  initialPeriod,
  initialMorningTab,
  language = 'th',
  todayLog,
  todayEntries,
  todayTransactionsCount = 0,
  goals,
  customActivities = [],
  routineReminders = [],
  onToggleRoutineReminder,
  onClose,
  onToggleFocusDimension,
  onAddBuJoEntry,
  onCompleteTask,
  onMigrateTask,
  onAddExpense,
  onAddTransaction,
  onUpdateDailyLog,
  onLogGoalProgress,
  onSaveTarotDraw,
  onJumpToPlanner,
  onNavigateAfterSave,
  onActionToast,
}) => {
  const isEn = language === 'en';
  const [period, setPeriod] = useState<TimePeriod>(initialPeriod || detectCurrentTimePeriod());
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState('');

  // Morning sub-panels
  const [morningTab, setMorningTab] = useState<'focus' | 'dream' | 'tarot' | 'colors'>(
    initialMorningTab || 'focus'
  );
  const [dreamText, setDreamText] = useState('');
  const [healthNoteInput, setHealthNoteInput] = useState('');
  const [sleepEditing, setSleepEditing] = useState(false);
  const [sleepInput, setSleepInput] = useState(String(todayLog.sleepHours ?? 7.2));
  const [stepsInput, setStepsInput] = useState('');
  const [bleBusy, setBleBusy] = useState(false);

  // Midday inputs
  const [middayMode, setMiddayMode] = useState<'idea' | 'expense' | 'meal' | 'task'>('idea');
  const [middayText, setMiddayText] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');

  // Weekend custom input
  const [weekendCustomText, setWeekendCustomText] = useState('');

  // Shared notification toggle for notes created via assistant (OFF by default)
  const [noteReminderOn, setNoteReminderOn] = useState(false);
  const [noteReminderDate, setNoteReminderDate] = useState(() => formatLocalDateKey());
  const [noteReminderTime, setNoteReminderTime] = useState('09:00');

  // Evening follow-up
  const [followUpText, setFollowUpText] = useState('');

  // Night reflection + Bedtime finance check-in
  const [moodReason, setMoodReason] = useState(todayLog.moodReason || '');
  const [bedtimeStory, setBedtimeStory] = useState(todayLog.bedtimeStory || '');
  const [savedNotice, setSavedNotice] = useState('');
  const [bedtimeTxType, setBedtimeTxType] = useState<'expense' | 'income' | 'saving'>('expense');
  const [bedtimeTxAmount, setBedtimeTxAmount] = useState('');
  const [bedtimeTxNote, setBedtimeTxNote] = useState('');
  const [bedtimeFinanceDismissed, setBedtimeFinanceDismissed] = useState(false);

  useEffect(() => {
    if (initialPeriod) setPeriod(initialPeriod);
  }, [initialPeriod]);

  useEffect(() => {
    if (isOpen && initialMorningTab) {
      setMorningTab(initialMorningTab);
    }
  }, [isOpen, initialMorningTab]);

  useEffect(() => {
    if (!isOpen || period !== 'morning' || weather) return;
    setWeatherLoading(true);
    setWeatherError('');
    fetchLiveWeather()
      .then((w) => setWeather(w))
      .catch(() => setWeatherError('ไม่สามารถเชื่อมข้อมูลอากาศได้'))
      .finally(() => setWeatherLoading(false));
  }, [isOpen, period, weather]);

  if (!isOpen) return null;

  const todayDate = new Date();
  const todayKey = formatLocalDateKey(todayDate);
  const tomorrow = new Date(todayDate);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowKey = formatLocalDateKey(tomorrow);
  const auspicious = AUSPICIOUS_COLORS_BY_DAY[todayDate.getDay()];

  const unfinishedTasks = todayEntries.filter(
    (e) => (e.type === 'task' || e.type === 'priority') && e.status === 'open'
  );

  const showSaved = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(''), 2500);
  };

  const finishAndNavigate = (
    title: string,
    detail: string | undefined,
    dest: AssistantSaveDest
  ) => {
    onActionToast?.(title, detail);
    onClose();
    onNavigateAfterSave?.(dest);
  };

  const handleHealthFileSync = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseHealthExportFile(file);
      const summaryParts: string[] = [];
      if (parsed.sleepHours !== undefined) {
        onUpdateDailyLog({
          sleepHours: parsed.sleepHours,
          sleepQuality: parsed.sleepQuality,
          sleepSource: parsed.sourceLabel,
        });
        setSleepInput(String(parsed.sleepHours));
        summaryParts.push(
          isEn ? `Sleep ${parsed.sleepHours}h` : `นอน ${parsed.sleepHours} ชม.`
        );
      }
      if (parsed.steps && parsed.steps > 0) {
        const stepGoal = goals.find(
          (g) => g.dimension === 'physical' && /ก้าว|step/i.test(`${g.title} ${g.unit}`)
        );
        if (stepGoal && onLogGoalProgress) {
          onLogGoalProgress(stepGoal.id, parsed.steps);
        }
        summaryParts.push(
          isEn
            ? `${parsed.steps.toLocaleString('en-US')} steps`
            : `${parsed.steps.toLocaleString('th-TH')} ก้าว`
        );
      }
      if (parsed.heartRateBpm || parsed.bloodPressure) {
        const vitals = [
          parsed.heartRateBpm ? `ชีพจร ${parsed.heartRateBpm} bpm` : '',
          parsed.bloodPressure ? `ความดัน ${parsed.bloodPressure}` : '',
        ]
          .filter(Boolean)
          .join(' · ');
        onAddBuJoEntry({
          date: todayKey,
          type: 'note',
          content: `ซิงค์สุขภาพ (${parsed.sourceLabel}): ${vitals}`,
          topic: 'สุขภาพ',
          folder: 'สุขภาพและความดัน',
          tags: ['สุขภาพ'],
          dimension: 'physical',
          reminderEnabled: false,
        });
        summaryParts.push(vitals);
      }
      if (summaryParts.length > 0) {
        finishAndNavigate(
          isEn ? 'Health data synced!' : 'ซิงค์ข้อมูลสุขภาพสำเร็จ!',
          summaryParts.join(' · '),
          'dashboard-mood'
        );
      } else {
        showSaved(
          isEn
            ? 'Imported file, but no sleep/steps/heart-rate fields were detected.'
            : 'อ่านไฟล์แล้ว แต่ไม่พบค่านอน/ก้าว/ความดันในไฟล์นี้ (สามารถกรอกค่าตรงช่องด้านบนได้ทันทีค่ะ)'
        );
      }
    } catch {
      showSaved(
        isEn
          ? 'Could not parse this health file. Try CSV, JSON, XML, or enter numbers manually.'
          : 'ไม่สามารถอ่านไฟล์นี้ได้ กรุณาลองไฟล์ .csv / .json / .xml หรือกรอกค่าเองด้านบนค่ะ'
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleBluetoothHealthSync = async () => {
    setBleBusy(true);
    try {
      const res = await connectBluetoothHeartRate();
      onAddBuJoEntry({
        date: todayKey,
        type: 'note',
        content: `ชีพจรจาก ${res.deviceName}: ${res.heartRateBpm} bpm`,
        topic: 'สุขภาพ',
        folder: 'สุขภาพและความดัน',
        tags: ['สุขภาพ'],
        dimension: 'physical',
        reminderEnabled: false,
      });
      finishAndNavigate(
        isEn ? `Synced ${res.heartRateBpm} bpm` : `อ่านค่าชีพจร ${res.heartRateBpm} bpm แล้ว`,
        res.deviceName,
        'planner-day'
      );
    } catch (err: any) {
      showSaved(err?.message || 'ไม่สามารถเชื่อมต่ออุปกรณ์ Bluetooth ได้');
    } finally {
      setBleBusy(false);
    }
  };

  const handleSaveMidday = () => {
    if (!middayText.trim()) return;
    if (middayMode === 'expense') {
      const amt = Number(expenseAmount) || 0;
      if (amt <= 0) return;
      const note = middayText.trim();
      onAddExpense(amt, note, 'ค่าใช้จ่ายระหว่างวัน');
      setMiddayText('');
      setExpenseAmount('');
      finishAndNavigate(
        isEn ? 'Expense saved' : 'บันทึกค่าใช้จ่ายแล้ว',
        isEn
          ? `฿${amt.toLocaleString('en-US')} (${note}) — opened Finance report`
          : `${amt.toLocaleString('th-TH')} บาท (${note}) · เปิดหน้ารายงานการเงินให้แล้ว`,
        'dashboard-finance'
      );
      return;
    }
    const content = middayText.trim();
    onAddBuJoEntry({
      date: todayKey,
      type: middayMode === 'idea' ? 'idea' : middayMode === 'meal' ? 'meal' : 'task',
      content,
      topic: middayMode === 'idea' ? 'ไอเดีย' : middayMode === 'meal' ? 'มื้ออาหาร' : 'งาน',
      folder: middayMode === 'idea' ? 'คลังไอเดีย' : 'หน้าหลัก',
      reminderEnabled: noteReminderOn,
      reminderDate: noteReminderOn ? noteReminderDate : undefined,
      reminderTime: noteReminderOn ? noteReminderTime : undefined,
    });
    setMiddayText('');
    finishAndNavigate(
      isEn ? 'Saved to Daily Journal' : 'บันทึกลงสมุดวันนี้เรียบร้อยแล้ว',
      noteReminderOn
        ? isEn
          ? `Reminder set for ${noteReminderDate} ${noteReminderTime}`
          : `ตั้งแจ้งเตือน ${noteReminderDate} ${noteReminderTime} · เปิดหน้าบันทึกรายวันให้แล้ว`
        : isEn
        ? `"${content}" added to Today's Planner`
        : `เพิ่ม "${content}" ในสมุดรายวันแล้ว`,
      'planner-day'
    );
  };

  const dayOfWeek = todayDate.getDay();
  const dayOfMonth = todayDate.getDate();
  const hasPhysicalGoal = goals.some((g) => g.dimension === 'physical');
  const hasFinanceGoal = goals.some((g) => g.dimension === 'finance');
  const isMonthBoundary = dayOfMonth <= 3 || dayOfMonth >= 27;

  const morningGuides = [
    ...(hasPhysicalGoal || routineReminders.some((r) => r.includes('ความดัน'))
      ? [{ label: 'วัดความดันเช้านี้แล้ว (จดค่าลงโน้ต)', topic: 'สุขภาพ', folder: 'สุขภาพและความดัน', dim: 'physical' as LifeDimension }]
      : []),
    { label: 'ดื่มน้ำแก้วแรก + วิตามินเช้านี้', topic: 'สุขภาพ', folder: 'สุขภาพและความดัน', dim: 'physical' as LifeDimension },
    { label: 'จัดลำดับ 3 งานสำคัญที่สุดของวันนี้', topic: 'งาน', folder: 'งานและโปรเจกต์', dim: 'work' as LifeDimension },
    ...(isMonthBoundary
      ? [{ label: 'เช็กบิลรายเดือนและสรุปงบการเงิน', topic: 'การเงิน', folder: 'การเงิน', dim: 'finance' as LifeDimension }]
      : hasFinanceGoal
      ? [{ label: 'เช็กยอดออมเงินประจำวัน', topic: 'การเงิน', folder: 'การเงิน', dim: 'finance' as LifeDimension }]
      : []),
  ];

  const middayGuides: Record<'idea' | 'expense' | 'meal' | 'task', string[]> = {
    idea: ['ไอเดียต่อยอดโปรเจกต์ใหม่', 'สรุปบทเรียนที่ได้เรียนรู้วันนี้', 'โน้ตหัวข้อสำหรับเขียนทบทวนสัปดาห์นี้'],
    expense: ['ค่าอาหารกลางวันและเครื่องดื่ม', 'ค่าเดินทางวันนี้', 'ค่าของใช้จำเป็นเข้าบ้าน'],
    meal: ['มื้อเที่ยงเน้นโปรตีนและผัก', 'ข้าวกล่องทำเอง + ผลไม้', 'ดื่มน้ำครบครึ่งวันแล้ว'],
    task: ['ตอบอีเมลสำคัญให้เรียบร้อย', 'ลุกเดินยืดเส้นยืดสาย 10 นาที', 'วัดความดันช่วงบ่ายและจดบันทึก'],
  };

  const eveningGuides = [
    'เตรียมเสื้อผ้าและของใช้สำหรับพรุ่งนี้',
    'โอนเงินออมตามเป้าหมายวันนี้',
    ...(dayOfWeek === 5 ? ['วางแพลนงานบ้านวันเสาร์-อาทิตย์'] : ['ยืดเหยียดผ่อนคลาย 10 นาทีก่อนนอน']),
  ];

  const nightMoodGuides = [
    'ทำเป้าหมายสำคัญของวันนี้สำเร็จแล้ว',
    'ได้พักผ่อนและใช้เวลากับคนที่รัก',
    'งานค่อนข้างเยอะแต่จัดการผ่านไปได้',
    'รู้สึกเหนื่อยเล็กน้อย อยากนอนพักให้เต็มอิ่ม',
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="ผู้ช่วยประจำวันตามช่วงเวลา"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 max-h-[92vh] flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto mt-3" />

        {/* Header + Period Selector */}
        <div className="px-5 pt-4 pb-3 border-b border-black/8 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src={SISTER_AVATAR_URL}
                alt={isEn ? 'Saturday Sister Assistant' : 'พี่สาวผู้ช่วย Saturday Sister'}
                className="w-10 h-10 rounded-full object-cover border border-black/10"
              />
              <div>
                <h2 className="text-base font-semibold">
                  {isEn ? 'Your Caring Daily Assistant' : 'พี่สาวประจำวันของคุณ'}
                </h2>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  {getThaiFullDate(todayDate, language)} ·{' '}
                  {isEn ? 'Gentle, thoughtful, one step at a time' : 'เรียบง่ายและใส่ใจ ค่อยๆ ไปด้วยกันนะ'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close assistant' : 'ปิดผู้ช่วย'}
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Interactive Period Tabs */}
          <div className="grid grid-cols-5 gap-1 p-1 rounded-2xl bg-[#FAF8F4] dark:bg-white/5">
            {[
              { id: 'morning', label: isEn ? 'Morning' : 'เช้า', icon: Sun },
              { id: 'midday', label: isEn ? 'Midday' : 'กลางวัน', icon: CloudSun },
              { id: 'evening', label: isEn ? 'Evening' : 'เย็น', icon: Sunset },
              { id: 'night', label: isEn ? 'Bedtime' : 'ก่อนนอน', icon: Moon },
              { id: 'weekend', label: isEn ? 'Weekend' : 'สุดสัปดาห์', icon: CalendarCheck2 },
            ].map((item) => {
              const Icon = item.icon;
              const active = period === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPeriod(item.id as TimePeriod)}
                  className={`min-h-[40px] rounded-xl text-[11px] sm:text-xs font-medium flex items-center justify-center gap-1 transition-colors whitespace-nowrap px-1 ${
                    active
                      ? 'bg-white dark:bg-[#17211C] text-[#1A2620] dark:text-white shadow-sm'
                      : 'text-[#5E6B63] dark:text-[#98A69D]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {savedNotice && (
            <div className="p-3 rounded-2xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-sm font-medium">
              {savedNotice}
            </div>
          )}

          {/* Gentle Older-Sister Daily Goal Nudge */}
          {(() => {
            const unloggedGoal = goals.find((g) => (todayLog.goalProgress[g.id] || 0) === 0);
            if (!unloggedGoal) return null;
            const nudge = getGentleReminderMessage(
              unloggedGoal.miniHabitLabel || unloggedGoal.actionPlanTitle || unloggedGoal.title,
              todayDate.getHours()
            );
            return (
              <div className="p-3.5 rounded-2xl bg-[#2F6B4F]/8 dark:bg-[#2F6B4F]/16 border border-[#2F6B4F]/20 text-xs leading-relaxed">
                <div className="font-semibold text-[#2F6B4F] dark:text-[#7AC49D] mb-0.5">
                  แวะมาทักเบาๆ นะ {unloggedGoal.reminderTime ? `(เตือน ${unloggedGoal.reminderTime})` : ''}
                </div>
                <p className="text-[#1A2620] dark:text-[#EDF2EE]">{nudge}</p>
              </div>
            );
          })()}

          {/* MORNING (< 10:00) */}
          {period === 'morning' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10">
                <p className="text-base font-semibold leading-snug">
                  สวัสดีตอนเช้า วันนี้{getThaiFullDate(todayDate)}
                </p>

                {/* Personalized Health / Daily Routine Check-in */}
                {(hasPhysicalGoal || routineReminders.length > 0) && (
                  <div className="mt-3 p-3.5 rounded-2xl bg-[#2F6B4F]/8 dark:bg-[#2F6B4F]/15 border border-[#2F6B4F]/20 space-y-2.5">
                    <div className="flex items-start gap-2.5">
                      <HeartPulse className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                          เตือนความจำดูแลสุขภาพ & กิจวัตรเช้านี้
                        </div>
                        <p className="text-xs text-[#1A2620] dark:text-[#EDF2EE] mt-0.5">
                          {routineReminders[0] ||
                            'เช้านี้ดูแลสุขภาพตัวเองด้วยนะ อย่าลืมวัดความดันแล้วมาบันทึกในโน๊ตด้วยนะครับ'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={healthNoteInput}
                        onChange={(e) => setHealthNoteInput(e.target.value)}
                        placeholder="พิมพ์ค่าความดัน / บันทึกสุขภาพ เช่น 118/76 mmHg..."
                        className="flex-1 min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const content =
                            healthNoteInput.trim() || 'วัดความดันเช้านี้เรียบร้อยแล้ว';
                          onAddBuJoEntry({
                            date: todayKey,
                            type: 'note',
                            content: healthNoteInput.trim()
                              ? `บันทึกสุขภาพเช้า: ${content}`
                              : content,
                            topic: 'สุขภาพ',
                            folder: 'สุขภาพและความดัน',
                            tags: ['สุขภาพ'],
                            dimension: 'physical',
                            reminderEnabled: noteReminderOn,
                            reminderDate: noteReminderOn ? noteReminderDate : undefined,
                            reminderTime: noteReminderOn ? noteReminderTime : undefined,
                          });
                          setHealthNoteInput('');
                          finishAndNavigate(
                            isEn ? 'Health note saved' : 'บันทึกโน้ตสุขภาพเรียบร้อยแล้ว',
                            isEn
                              ? 'Saved in Health & Blood Pressure folder'
                              : 'บันทึกในโฟลเดอร์ "สุขภาพและความดัน" · เปิดหน้ารายวันให้แล้ว',
                            'planner-day'
                          );
                        }}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium shrink-0"
                      >
                        บันทึกลงโน้ต
                      </button>
                    </div>

                    {onToggleRoutineReminder && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {PERSONAL_ROUTINE_PRESETS.map((preset) => {
                          const active = routineReminders.includes(preset);
                          return (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => onToggleRoutineReminder(preset)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] border transition-colors ${
                                active
                                  ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                                  : 'bg-white/70 dark:bg-white/5 border-black/10 dark:border-white/10 text-[#5E6B63] dark:text-[#98A69D]'
                              }`}
                            >
                              {active ? '✓ ' : '+ '}
                              {preset}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  {/* Live Weather */}
                  <div className="p-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/6 dark:border-white/8">
                    <div className="flex items-center justify-between text-xs text-[#5E6B63] dark:text-[#98A69D] mb-1">
                      <span>อากาศวันนี้ (ซิงค์สด)</span>
                      <button
                        type="button"
                        onClick={() => setWeather(null)}
                        aria-label="รีเฟรชอากาศ"
                        className="p-1 hover:text-[#1A2620]"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
                      </button>
                    </div>
                    {weather ? (
                      <div>
                        <div className="text-lg font-mono-num font-semibold">
                          {weather.temperatureC}°C · {weather.conditionTh}
                        </div>
                        <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                          {weather.locationLabel} · ความชื้น {weather.humidityPercent}%
                        </div>
                      </div>
                    ) : weatherError ? (
                      <div className="text-xs text-rose-600">{weatherError}</div>
                    ) : (
                      <div className="text-xs text-[#5E6B63]">กำลังเชื่อมต่อข้อมูลอากาศ...</div>
                    )}
                  </div>

                  {/* Sleep Sync */}
                  <div className="p-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/6 dark:border-white/8">
                    <div className="flex items-center justify-between text-xs text-[#5E6B63] dark:text-[#98A69D] mb-1">
                      <span>การนอนหลับเมื่อคืนนี้</span>
                      <button
                        type="button"
                        onClick={() => setSleepEditing(!sleepEditing)}
                        className="text-[#2F6B4F] dark:text-[#7AC49D] font-medium"
                      >
                        {sleepEditing ? 'ปิด' : 'ซิงค์/แก้'}
                      </button>
                    </div>
                    <div className="text-lg font-mono-num font-semibold">
                      {todayLog.sleepHours ?? 7.2} ชั่วโมง · {todayLog.sleepQuality || 'ดี'}
                    </div>
                    <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] truncate">
                      {todayLog.sleepSource || 'ข้อมูลสุขภาพที่เชื่อมอุปกรณ์'}
                    </div>
                    {sleepEditing && (
                      <div className="mt-2 pt-2 border-t border-black/8 dark:border-white/10 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="flex items-center gap-1.5 text-xs">
                            <span className="text-[#5E6B63] dark:text-[#98A69D]">
                              {isEn ? 'Sleep (h):' : 'นอน (ชม.):'}
                            </span>
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              max="24"
                              value={sleepInput}
                              onChange={(e) => setSleepInput(e.target.value)}
                              className="w-16 h-9 rounded-lg border border-black/15 dark:border-white/15 px-2 text-xs font-mono-num bg-transparent"
                            />
                          </label>
                          <label className="flex items-center gap-1.5 text-xs">
                            <span className="text-[#5E6B63] dark:text-[#98A69D]">
                              {isEn ? 'Steps:' : 'ก้าว:'}
                            </span>
                            <input
                              type="number"
                              min="0"
                              value={stepsInput}
                              onChange={(e) => setStepsInput(e.target.value)}
                              placeholder="0"
                              className="w-20 h-9 rounded-lg border border-black/15 dark:border-white/15 px-2 text-xs font-mono-num bg-transparent"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              const hrs = Number(sleepInput) || 7;
                              const steps = Number(stepsInput) || 0;
                              onUpdateDailyLog({
                                sleepHours: hrs,
                                sleepQuality: hrs >= 7.5 ? 'ดีมาก' : hrs >= 6.5 ? 'ดี' : 'พักผ่อนน้อย',
                                sleepSource: 'บันทึกจากนาฬิกา/กรอกเอง',
                              });
                              if (steps > 0 && onLogGoalProgress) {
                                const stepGoal = goals.find(
                                  (g) =>
                                    g.dimension === 'physical' &&
                                    /ก้าว|step/i.test(`${g.title} ${g.unit}`)
                                );
                                if (stepGoal) onLogGoalProgress(stepGoal.id, steps);
                              }
                              setSleepEditing(false);
                              setStepsInput('');
                              finishAndNavigate(
                                isEn
                                  ? `Saved ${hrs}h sleep${steps > 0 ? ` + ${steps.toLocaleString('en-US')} steps` : ''}`
                                  : `บันทึกนอน ${hrs} ชม.${steps > 0 ? ` + ${steps.toLocaleString('th-TH')} ก้าว` : ''} แล้ว`,
                                isEn
                                  ? 'Updated on your Mood & Sleep report'
                                  : 'อัปเดตบนการ์ดอารมณ์และการนอนให้แล้ว',
                                'dashboard-mood'
                              );
                            }}
                            className="h-9 px-3 rounded-lg bg-[#2F6B4F] text-white text-xs font-medium"
                          >
                            {isEn ? 'Save' : 'บันทึก'}
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <label className="min-h-[34px] px-2.5 rounded-lg border border-[#2F6B4F]/35 text-xs text-[#2F6B4F] dark:text-[#7AC49D] inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#2F6B4F]/8">
                            <Watch className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {isEn
                                ? 'Import Health File (CSV/JSON/XML)'
                                : 'นำเข้าไฟล์สุขภาพ (Health Connect / Samsung / Apple)'}
                            </span>
                            <input
                              type="file"
                              accept=".json,.csv,.xml,.txt,*/*"
                              onChange={handleHealthFileSync}
                              className="hidden"
                            />
                          </label>

                          <button
                            type="button"
                            disabled={bleBusy}
                            onClick={handleBluetoothHealthSync}
                            className="min-h-[34px] px-2.5 rounded-lg border border-black/12 dark:border-white/15 text-xs text-[#1A2620] dark:text-[#EDF2EE] inline-flex items-center gap-1.5 hover:border-[#2F6B4F] disabled:opacity-50"
                          >
                            <HeartPulse className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                            <span>
                              {bleBusy
                                ? isEn
                                  ? 'Scanning BLE...'
                                  : 'กำลังค้นหาอุปกรณ์...'
                                : isWebBluetoothSupported()
                                ? isEn
                                  ? 'Connect Bluetooth Watch/HR'
                                  : 'เชื่อมนาฬิกา Bluetooth (ชีพจร)'
                                : isEn
                                ? 'Bluetooth Info (Chrome only)'
                                : 'ข้อมูลเชื่อมนาฬิกา (APK/WebView)'}
                            </span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Morning Interactive Sub-tabs */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {[
                  { id: 'focus', label: 'โฟกัสวันนี้' },
                  { id: 'dream', label: 'บันทึกความฝัน' },
                  { id: 'tarot', label: 'ไพ่ทาโรต์ประจำวัน' },
                  { id: 'colors', label: 'สีมงคลประจำวัน' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setMorningTab(t.id as any)}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      morningTab === t.id
                        ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                        : 'bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onJumpToPlanner();
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border border-[#2F6B4F]/40 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1.5"
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  <span>ดูตารางกิจกรรมวันนี้</span>
                </button>
              </div>

              {morningTab === 'focus' && (
                <div className="space-y-4">
                  <div>
                    <p className="text-sm font-medium mb-2.5">
                      วันนี้คุณต้องการโฟกัสเรื่องอะไรเป็นพิเศษบ้างไหม?
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {DIMENSIONS.map((d) => {
                        const active = todayLog.focusDimensions.includes(d.id);
                        return (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => onToggleFocusDimension(d.id)}
                            className={`min-h-[44px] px-3 rounded-xl text-sm font-medium border transition-colors ${
                              active
                                ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                                : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/10'
                            }`}
                          >
                            {d.labelTh}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Morning Quick-Answer Guides tailored to user's day/month/goals */}
                  <div className="p-3.5 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                        ไกด์คำตอบเริ่มต้นวัน (แตะเพื่อเพิ่มเป็นรายการวันนี้)
                      </span>
                      <button
                        type="button"
                        onClick={() => setNoteReminderOn((v) => !v)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 border ${
                          noteReminderOn
                            ? 'bg-[#2F6B4F]/10 border-[#2F6B4F]/30 text-[#2F6B4F] dark:text-[#7AC49D]'
                            : 'border-black/10 dark:border-white/10 text-[#5E6B63]'
                        }`}
                      >
                        {noteReminderOn ? (
                          <Bell className="w-3 h-3" />
                        ) : (
                          <BellOff className="w-3 h-3" />
                        )}
                        <span>{noteReminderOn ? 'เปิดแจ้งเตือน' : 'ปิดแจ้งเตือน'}</span>
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {morningGuides.map((g) => (
                        <button
                          key={g.label}
                          type="button"
                          onClick={() => {
                            onAddBuJoEntry({
                              date: todayKey,
                              type: 'task',
                              content: g.label,
                              topic: g.topic,
                              folder: g.folder,
                              dimension: g.dim,
                              reminderEnabled: noteReminderOn,
                              reminderDate: noteReminderOn ? noteReminderDate : undefined,
                              reminderTime: noteReminderOn ? noteReminderTime : undefined,
                            });
                            finishAndNavigate(
                              isEn ? 'Added to Today’s Plan' : 'เพิ่มลงรายการวันนี้แล้ว',
                              `"${g.label}"`,
                              'planner-day'
                            );
                          }}
                          className="min-h-[36px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/10 text-xs hover:border-[#2F6B4F] transition-colors flex items-center gap-1"
                        >
                          <Plus className="w-3 h-3 text-[#2F6B4F]" />
                          <span>{g.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {morningTab === 'dream' && (
                <div className="space-y-3">
                  <label className="block text-sm font-medium">
                    เมื่อคืนฝันว่าอะไร? บันทึกเก็บไว้ก่อนลืม
                  </label>
                  <textarea
                    rows={3}
                    value={dreamText}
                    onChange={(e) => setDreamText(e.target.value)}
                    placeholder="เล่าความฝันหรือความรู้สึกหลังตื่นนอน..."
                    className="w-full rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] p-3.5 text-sm"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setNoteReminderOn((v) => !v)}
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 border ${
                        noteReminderOn
                          ? 'bg-[#2F6B4F]/10 border-[#2F6B4F]/30 text-[#2F6B4F] dark:text-[#7AC49D]'
                          : 'border-black/10 dark:border-white/10 text-[#5E6B63]'
                      }`}
                    >
                      {noteReminderOn ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                      <span>{noteReminderOn ? 'เปิดแจ้งเตือนโน้ตนี้' : 'ปิดแจ้งเตือนโน้ตนี้'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!dreamText.trim()) return;
                        onAddBuJoEntry({
                          date: todayKey,
                          type: 'dream',
                          content: dreamText.trim(),
                          topic: 'ความฝัน',
                          folder: 'หน้าหลัก',
                          tags: ['ไอเดีย'],
                          dimension: 'mental',
                          reminderEnabled: noteReminderOn,
                          reminderDate: noteReminderOn ? noteReminderDate : undefined,
                          reminderTime: noteReminderOn ? noteReminderTime : undefined,
                        });
                        setDreamText('');
                        finishAndNavigate(
                          isEn ? 'Dream journal saved' : 'บันทึกความฝันเรียบร้อยแล้ว',
                          isEn
                            ? 'Opened Today’s Journal for you'
                            : 'บันทึกลง Bullet Journal · เปิดหน้ารายวันให้แล้ว',
                          'planner-day'
                        );
                      }}
                      className="min-h-[44px] px-4 rounded-xl bg-[#2F6B4F] text-white text-sm font-medium"
                    >
                      บันทึกความฝัน
                    </button>
                  </div>
                </div>
              )}

              {morningTab === 'tarot' && (
                <SaturdaySisterTarot
                  tarotDraw={todayLog.tarotDraw}
                  dateKey={todayKey}
                  language={language}
                  onSaveTarotDraw={onSaveTarotDraw}
                />
              )}

              {morningTab === 'colors' && (
                <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 space-y-3">
                  <div className="text-sm font-semibold">
                    {isEn ? `Lucky Colors for ${auspicious.dayNameEn}` : `สีมงคลประจำ${auspicious.dayNameTh}`}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div className="space-y-2">
                      <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">เสริมการงาน / อำนาจ</div>
                      <div className="flex flex-wrap gap-2">
                        {auspicious.luckyWork.map((c) => (
                          <div key={c.name} className="flex items-center gap-2">
                            <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: c.hex }} />
                            <span>{c.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">เสริมการเงิน / โชคลาภ</div>
                      <div className="flex flex-wrap gap-2">
                        {auspicious.luckyWealth.map((c) => (
                          <div key={c.name} className="flex items-center gap-2">
                            <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: c.hex }} />
                            <span>{c.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">เมตตา / ความรัก</div>
                      <div className="flex flex-wrap gap-2">
                        {auspicious.luckyLove.map((c) => (
                          <div key={c.name} className="flex items-center gap-2">
                            <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: c.hex }} />
                            <span>{c.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">สีที่ควรเลี่ยง</div>
                      <div className="flex items-center gap-2">
                        <span className="w-4 h-4 rounded-full border border-black/15" style={{ backgroundColor: auspicious.avoid.hex }} />
                        <span>{auspicious.avoid.name}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MIDDAY (10:00 - 16:59) */}
          {period === 'midday' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10">
                <h3 className="text-lg font-semibold">เป็นยังไงบ้าง ช่วงนี้เหนื่อยไหม?</h3>
                <p className="text-sm text-[#5E6B63] dark:text-[#98A69D] mt-1">
                  พักดื่มน้ำสักนิด แล้วถ้ามีไอเดีย ค่าใช้จ่าย มื้ออาหาร หรืองานด่วนก็ฝากพี่จดไว้ได้เลยนะ
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'idea', label: 'จดไอเดีย', icon: Lightbulb },
                  { id: 'expense', label: 'ค่าใช้จ่าย', icon: Wallet },
                  { id: 'meal', label: 'มื้ออาหาร', icon: Utensils },
                  { id: 'task', label: 'งานที่ต้องทำ', icon: CheckCircle2 },
                ].map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMiddayMode(m.id as any)}
                      className={`min-h-[44px] px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 border ${
                        middayMode === m.id
                          ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                          : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/10'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {middayMode === 'expense' && (
                <div>
                  <label className="block text-xs font-medium mb-1">จำนวนเงิน (บาท)</label>
                  <input
                    type="number"
                    min={1}
                    value={expenseAmount}
                    onChange={(e) => setExpenseAmount(e.target.value)}
                    placeholder="เช่น 120"
                    className="w-full min-h-[46px] rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-4 text-sm font-mono-num"
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-medium">
                    {middayMode === 'idea'
                      ? 'ไอเดียที่ผุดขึ้นมา'
                      : middayMode === 'expense'
                      ? 'รายละเอียดค่าใช้จ่าย'
                      : middayMode === 'meal'
                      ? 'มื้อกลางวันนี้ทานอะไร'
                      : 'งานที่ต้องทำเพิ่มเติม'}
                  </label>
                  {middayMode !== 'expense' && (
                    <button
                      type="button"
                      onClick={() => setNoteReminderOn((v) => !v)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 border ${
                        noteReminderOn
                          ? 'bg-[#2F6B4F]/10 border-[#2F6B4F]/30 text-[#2F6B4F] dark:text-[#7AC49D]'
                          : 'border-black/10 dark:border-white/10 text-[#5E6B63]'
                      }`}
                    >
                      {noteReminderOn ? <Bell className="w-3 h-3" /> : <BellOff className="w-3 h-3" />}
                      <span>{noteReminderOn ? 'เปิดแจ้งเตือน' : 'ปิดแจ้งเตือน'}</span>
                    </button>
                  )}
                </div>

                {/* Contextual quick-answer chips for Midday */}
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {middayGuides[middayMode].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setMiddayText(chip)}
                      className="px-2.5 py-1 rounded-lg bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/10 text-[11px] hover:border-[#2F6B4F]"
                    >
                      {chip}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={3}
                  value={middayText}
                  onChange={(e) => setMiddayText(e.target.value)}
                  placeholder="พิมพ์บันทึกสั้นๆ หรือเลือกจากไกด์ด้านบน..."
                  className="w-full rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] p-3.5 text-sm"
                />
              </div>

              {middayMode !== 'expense' && noteReminderOn && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  <span>วันที่แจ้งเตือน:</span>
                  <input
                    type="date"
                    value={noteReminderDate}
                    onChange={(e) => setNoteReminderDate(e.target.value)}
                    className="h-9 px-2.5 rounded-xl border border-black/12 dark:border-white/15 bg-transparent font-mono-num text-xs"
                  />
                  <span>เวลา:</span>
                  <input
                    type="time"
                    value={noteReminderTime}
                    onChange={(e) => setNoteReminderTime(e.target.value)}
                    className="h-9 px-2.5 rounded-xl border border-black/12 dark:border-white/15 bg-transparent font-mono-num text-xs"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={handleSaveMidday}
                className="w-full min-h-[46px] rounded-xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F]"
              >
                บันทึกลงสมุดวันนี้
              </button>
            </div>
          )}

          {/* EVENING (17:00 - 20:29) */}
          {period === 'evening' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10">
                <h3 className="text-base font-semibold">เก่งมากที่ผ่านวันนี้มาได้นะ ลองดูงานที่ค้างอีกนิดไหม</h3>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-1">
                  อันไหนไม่ทันจริง ๆ ย้ายไปพรุ่งนี้ (›) ได้เลย ไม่ต้องกดดันตัวเองนะ
                </p>
              </div>

              {unfinishedTasks.length === 0 ? (
                <div className="p-6 text-center rounded-2xl border border-dashed border-black/15 dark:border-white/15">
                  <CheckCircle2 className="w-8 h-8 text-[#2F6B4F] mx-auto mb-2" />
                  <p className="text-sm font-medium">เก่งมากเลย วันนี้ไม่มีงานค้างเหลือแล้ว พักผ่อนให้เต็มที่นะ</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {unfinishedTasks.map((task) => (
                    <div
                      key={task.id}
                      className="p-3.5 rounded-2xl border border-black/8 dark:border-white/10 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium">{task.content}</div>
                        <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                          {task.topic} {task.time ? `· ${task.time}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onCompleteTask(task.id)}
                          className="min-h-[40px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium"
                        >
                          เสร็จแล้ว
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onMigrateTask(task.id, tomorrowKey);
                            showSaved('ย้ายงานไปยังวันพรุ่งนี้แล้ว');
                          }}
                          title="ย้ายไปวันพรุ่งนี้"
                          className="min-h-[40px] px-2.5 rounded-xl border border-black/12 dark:border-white/15 text-xs flex items-center gap-1"
                        >
                          <ArrowRightCircle className="w-3.5 h-3.5" />
                          <span>พรุ่งนี้</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 space-y-2">
                <label className="block text-sm font-medium">
                  เพิ่มโน้ตเป็นลิสต์งานสำหรับติดตามต่อวันถัดไป
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {eveningGuides.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setFollowUpText(chip)}
                      className="px-2.5 py-1 rounded-lg bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/10 text-[11px] hover:border-[#2F6B4F]"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={followUpText}
                    onChange={(e) => setFollowUpText(e.target.value)}
                    placeholder="เช่น ติดตามอีเมลลูกค้าพรุ่งนี้เช้า..."
                    className="flex-1 min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!followUpText.trim()) return;
                      const txt = followUpText.trim();
                      onAddBuJoEntry({
                        date: tomorrowKey,
                        type: 'task',
                        content: txt,
                        topic: 'ติดตามต่อ',
                        folder: 'หน้าหลัก',
                        reminderEnabled: noteReminderOn,
                        reminderDate: noteReminderOn ? noteReminderDate : undefined,
                        reminderTime: noteReminderOn ? noteReminderTime : undefined,
                      });
                      setFollowUpText('');
                      finishAndNavigate(
                        isEn ? 'Follow-up task added' : 'เพิ่มงานติดตามวันพรุ่งนี้แล้ว',
                        `"${txt}"`,
                        'planner-day'
                      );
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714] text-sm font-medium shrink-0"
                  >
                    เพิ่มงาน
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* NIGHT / BEDTIME (>= 20:30) */}
          {period === 'night' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10">
                <h3 className="text-base font-semibold">
                  {isEn
                    ? 'How are you feeling tonight before bed?'
                    : 'ก่อนนอนคืนนี้รู้สึกยังไงบ้าง? อยากเล่าอะไรให้ฟังสักนิดไหม'}
                </h3>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-1">
                  {isEn
                    ? 'Whether today felt bright or tiring, set everything down here and get some rest.'
                    : 'ไม่ว่าวันนี้จะดีมากหรือเหนื่อยหน่อย ก็วางทุกอย่างไว้ตรงนี้ก่อนแล้วพักผ่อนนะ'}
                </p>
              </div>

              {/* Gentle Bedtime Income/Expense Check-in when no finance logged today */}
              {todayTransactionsCount === 0 && !bedtimeFinanceDismissed && (
                <div className="p-4 rounded-2xl bg-[#FFF8EC] dark:bg-[#231F16] border border-[#D99B38]/35 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <Wallet className="w-4 h-4 text-[#B5721A] dark:text-[#F0B45A] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#9A6012] dark:text-[#F0B45A]">
                          {isEn ? 'Gentle Finance Check-in' : 'พี่สาวแวะถามเรื่องรายรับ-รายจ่ายวันนี้'}
                        </div>
                        <p className="text-xs text-[#1A2620] dark:text-[#EDF2EE] mt-0.5 leading-relaxed">
                          {isEn
                            ? "You haven't logged any income or expenses today yet. Did you spend or save anything before bed?"
                            : 'วันนี้ยังไม่ได้จดรายรับ-รายจ่ายเลย มีค่าใช้จ่าย รายรับ หรือเงินออมวันนี้ไหม? จดสั้นๆ ตรงนี้ได้เลยนะ'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        { id: 'expense', th: 'รายจ่าย', en: 'Expense' },
                        { id: 'income', th: 'รายรับ', en: 'Income' },
                        { id: 'saving', th: 'เงินออม', en: 'Saving' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setBedtimeTxType(opt.id)}
                        className={`min-h-[34px] px-3 rounded-xl text-xs font-medium border transition-colors ${
                          bedtimeTxType === opt.id
                            ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                            : 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/15'
                        }`}
                      >
                        {isEn ? opt.en : opt.th}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                    <input
                      type="number"
                      min={1}
                      step="any"
                      value={bedtimeTxAmount}
                      onChange={(e) => setBedtimeTxAmount(e.target.value)}
                      placeholder={isEn ? 'Amount (฿)' : 'จำนวนเงิน (บาท)'}
                      className="sm:col-span-2 min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs font-mono-num"
                    />
                    <input
                      type="text"
                      value={bedtimeTxNote}
                      onChange={(e) => setBedtimeTxNote(e.target.value)}
                      placeholder={
                        isEn
                          ? 'Note (e.g. dinner, coffee...)'
                          : 'รายละเอียด เช่น ข้าวเย็น, กาแฟ...'
                      }
                      className="sm:col-span-3 min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setBedtimeFinanceDismissed(true);
                        showSaved(
                          isEn
                            ? 'No-spend day noted! Great job.'
                            : 'รับทราบจ้า วันนี้ไม่ได้ใช้จ่ายเลย เก่งมากนะ!'
                        );
                      }}
                      className="min-h-[36px] px-3 rounded-xl text-xs text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      {isEn ? 'No spending today' : 'วันนี้ไม่ได้ใช้จ่าย'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const amt = Number(bedtimeTxAmount);
                        if (!amt || amt <= 0) return;
                        const label =
                          bedtimeTxNote.trim() ||
                          (bedtimeTxType === 'income'
                            ? isEn
                              ? 'Daily income'
                              : 'รายรับวันนี้'
                            : bedtimeTxType === 'saving'
                            ? isEn
                              ? 'Daily saving'
                              : 'ออมเงินวันนี้'
                            : isEn
                            ? 'Daily expense'
                            : 'ค่าใช้จ่ายวันนี้');
                        if (onAddTransaction) {
                          onAddTransaction({
                            date: todayKey,
                            type: bedtimeTxType,
                            amount: amt,
                            category:
                              bedtimeTxType === 'income'
                                ? 'รายรับ'
                                : bedtimeTxType === 'saving'
                                ? 'เงินออม'
                                : 'ค่าใช้จ่ายประจำวัน',
                            note: label,
                          });
                        } else {
                          onAddExpense(amt, label, 'ค่าใช้จ่ายประจำวัน');
                        }
                        setBedtimeTxAmount('');
                        setBedtimeTxNote('');
                        const msg = isEn
                          ? `Logged ฿${amt.toLocaleString('en-US')} (${label})`
                          : `บันทึกรายการ ${amt.toLocaleString('th-TH')} บาท (${label}) แล้ว`;
                        finishAndNavigate(
                          isEn ? 'Finance entry saved' : 'บันทึกรายรับ-รายจ่ายแล้ว',
                          msg,
                          'dashboard-finance'
                        );
                      }}
                      className="min-h-[38px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium hover:bg-[#25573F]"
                    >
                      {isEn ? 'Save Entry' : 'บันทึกรายการ'}
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium mb-2">
                  {isEn ? "Today's Overall Mood" : 'ความรู้สึกโดยรวมวันนี้'}
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {MOOD_OPTIONS.map((m) => {
                    const meta = MOOD_META[m.score];
                    const selected = todayLog.moodScore === m.score;
                    return (
                      <button
                        key={m.score}
                        type="button"
                        onClick={() => onUpdateDailyLog({ moodScore: m.score })}
                        title={isEn ? meta.labelEn : meta.labelTh}
                        className={`min-h-[68px] rounded-2xl border-2 p-1.5 flex flex-col items-center justify-center gap-1 transition-all ${
                          selected
                            ? 'bg-[#FAF8F4] dark:bg-white/10 shadow-sm'
                            : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/10 hover:border-black/25'
                        }`}
                        style={
                          selected
                            ? {
                                borderColor: meta.colorHex,
                                backgroundColor: `${meta.colorHex}18`,
                              }
                            : undefined
                        }
                      >
                        <span
                          className="w-8 h-8 rounded-full border-2 flex items-center justify-center text-lg leading-none"
                          style={{
                            borderColor: meta.colorHex,
                            backgroundColor: `${meta.colorHex}26`,
                          }}
                          aria-hidden="true"
                        >
                          {meta.emoji}
                        </span>
                        <span className="text-[10px] font-medium leading-tight truncate max-w-full">
                          {isEn ? meta.shortEn : meta.shortTh}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium">กิจกรรมที่ทำวันนี้</label>
                  <span className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                    เลือกแล้ว {(todayLog.activities || []).length}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {getAllActivityItems(customActivities).map((act) => {
                    const currentActs = todayLog.activities || [];
                    const active = currentActs.includes(act.id);
                    const catMeta = ACTIVITY_CATEGORY_META[act.category];
                    return (
                      <button
                        key={act.id}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? currentActs.filter((id) => id !== act.id)
                            : [...currentActs, act.id];
                          onUpdateDailyLog({ activities: next });
                        }}
                        className="min-h-[36px] px-2.5 rounded-xl text-xs font-medium border inline-flex items-center gap-1.5 transition-all"
                        style={
                          active
                            ? {
                                backgroundColor: `${catMeta.colorHex}24`,
                                borderColor: catMeta.colorHex,
                                color: catMeta.colorHex,
                              }
                            : {
                                backgroundColor: `${catMeta.colorHex}0D`,
                                borderColor: `${catMeta.colorHex}35`,
                              }
                        }
                      >
                        <span aria-hidden="true">{act.emoji}</span>
                        <span>{act.labelTh}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">คำอธิบายอารมณ์</label>
                <div className="flex flex-wrap gap-2">
                  {EMOTION_TAGS.map((tag) => {
                    const active = todayLog.moodTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          const next = active
                            ? todayLog.moodTags.filter((t) => t !== tag)
                            : [...todayLog.moodTags, tag];
                          onUpdateDailyLog({ moodTags: next });
                        }}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border ${
                          active
                            ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714] border-transparent'
                            : 'border-black/10 dark:border-white/10'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">ทำไมถึงรู้สึกอย่างนี้</label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {nightMoodGuides.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setMoodReason(chip)}
                      className="px-2.5 py-1 rounded-lg bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/10 text-[11px] hover:border-[#2F6B4F]"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={moodReason}
                  onChange={(e) => setMoodReason(e.target.value)}
                  placeholder="เช่น วันนี้เดินครบเป้าแล้วรู้สึกสดชื่นมาก..."
                  className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-[#2F6B4F]" />
                  <span>เรื่องที่อยากเล่าก่อนนอน</span>
                </label>
                <textarea
                  rows={3}
                  value={bedtimeStory}
                  onChange={(e) => setBedtimeStory(e.target.value)}
                  placeholder="เขียนบันทึกส่งท้ายวันอย่างเป็นส่วนตัว..."
                  className="w-full rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] p-3.5 text-sm"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  onUpdateDailyLog({
                    moodReason: moodReason.trim(),
                    bedtimeStory: bedtimeStory.trim(),
                  });
                  if (bedtimeStory.trim()) {
                    onAddBuJoEntry({
                      date: todayKey,
                      type: 'note',
                      content: bedtimeStory.trim(),
                      topic: 'บันทึกก่อนนอน',
                      folder: 'หน้าหลัก',
                      tags: ['บันทึกประจำวัน'],
                      dimension: 'mental',
                      reminderEnabled: false,
                    });
                  }
                  finishAndNavigate(
                    isEn ? 'Mood & bedtime reflection saved' : 'บันทึกอารมณ์และเรื่องราวก่อนนอนแล้ว',
                    isEn
                      ? 'Showing your Mood & Wellness report — sleep well!'
                      : 'อัปเดตบนรายงานอารมณ์แล้ว หลับฝันดีนะ',
                    'dashboard-mood'
                  );
                }}
                className="w-full min-h-[46px] rounded-xl bg-[#2F6B4F] text-white text-sm font-medium hover:bg-[#25573F]"
              >
                บันทึกความรู้สึกวันนี้
              </button>
            </div>
          )}

          {/* WEEKEND WEEKLY ROUTINE (Saturday / Sunday & Weekly Planning) */}
          {period === 'weekend' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/10 space-y-1">
                <div className="text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D]">
                  Weekly Routine · วันหยุดสุดสัปดาห์
                </div>
                <h3 className="text-base font-semibold">
                  {dayOfWeek === 0
                    ? 'สวัสดีวันอาทิตย์! วันนี้คุณต้องทำอะไรเป็นพิเศษไหม?'
                    : dayOfWeek === 6
                    ? 'สวัสดีวันเสาร์! วันนี้คุณต้องทำอะไรเป็นพิเศษไหม?'
                    : 'วางแผน Weekly Routine สำหรับวันเสาร์-อาทิตย์'}
                </h3>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  เลือกจากไกด์ด้านล่างเพื่อเพิ่มเข้าสมุดบันทึกทันที หรือกำหนดการแจ้งเตือนได้ตามต้องการ
                </p>
              </div>

              {/* Reminder Toggle for Weekend Notes */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8">
                <button
                  type="button"
                  onClick={() => setNoteReminderOn((v) => !v)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 border ${
                    noteReminderOn
                      ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                      : 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/10 text-[#5E6B63]'
                  }`}
                >
                  {noteReminderOn ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                  <span>{noteReminderOn ? 'เปิดการแจ้งเตือนโน้ตที่เพิ่ม' : 'ปิดการแจ้งเตือน'}</span>
                </button>
                {noteReminderOn && (
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-[#5E6B63] dark:text-[#98A69D]">วันที่/เวลา:</span>
                    <input
                      type="date"
                      value={noteReminderDate}
                      onChange={(e) => setNoteReminderDate(e.target.value)}
                      className="h-9 px-2 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] font-mono-num text-xs"
                    />
                    <input
                      type="time"
                      value={noteReminderTime}
                      onChange={(e) => setNoteReminderTime(e.target.value)}
                      className="h-9 px-2.5 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] font-mono-num text-xs"
                    />
                  </div>
                )}
              </div>

              {/* Guided Weekend Routine Chips */}
              <div className="space-y-2">
                <div className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                  ไกด์คำตอบ Weekly Routine (แตะเพื่อเพิ่มลงรายการวันนี้)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {WEEKEND_GUIDES.map((g) => {
                    const alreadyAdded = todayEntries.some((e) => e.content === g.label);
                    return (
                      <button
                        key={g.label}
                        type="button"
                        onClick={() => {
                          if (alreadyAdded) return;
                          onAddBuJoEntry({
                            date: todayKey,
                            type: 'task',
                            content: g.label,
                            topic: g.topic,
                            folder: g.folder,
                            reminderEnabled: noteReminderOn,
                            reminderDate: noteReminderOn ? noteReminderDate : undefined,
                            reminderTime: noteReminderOn ? noteReminderTime : undefined,
                          });
                          finishAndNavigate(
                            isEn ? 'Weekend routine added' : 'เพิ่มแผนวันหยุดสุดสัปดาห์แล้ว',
                            `"${g.label}" (${g.folder})`,
                            'planner-day'
                          );
                        }}
                        className={`min-h-[44px] px-3.5 rounded-xl text-xs font-medium border text-left flex items-center justify-between gap-2 transition-colors ${
                          alreadyAdded
                            ? 'bg-[#2F6B4F]/10 border-[#2F6B4F]/30 text-[#2F6B4F] dark:text-[#7AC49D]'
                            : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/10 hover:border-[#2F6B4F]'
                        }`}
                      >
                        <span>{g.label}</span>
                        <span className="text-[11px] shrink-0">
                          {alreadyAdded ? '✓ เพิ่มแล้ว' : '+ เพิ่ม'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Weekend Activity Input */}
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={weekendCustomText}
                  onChange={(e) => setWeekendCustomText(e.target.value)}
                  placeholder="หรือพิมพ์สิ่งที่ตั้งใจทำวันหยุดนี้เพิ่มเติม..."
                  className="flex-1 min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!weekendCustomText.trim()) return;
                    const txt = weekendCustomText.trim();
                    onAddBuJoEntry({
                      date: todayKey,
                      type: 'task',
                      content: txt,
                      topic: 'สุดสัปดาห์',
                      folder: 'บ้านและกิจวัตร',
                      reminderEnabled: noteReminderOn,
                      reminderDate: noteReminderOn ? noteReminderDate : undefined,
                      reminderTime: noteReminderOn ? noteReminderTime : undefined,
                    });
                    setWeekendCustomText('');
                    finishAndNavigate(
                      isEn ? 'Weekend activity saved' : 'เพิ่มแผนวันหยุดสุดสัปดาห์แล้ว',
                      `"${txt}"`,
                      'planner-day'
                    );
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-[#2F6B4F] text-white text-sm font-medium shrink-0"
                >
                  เพิ่มรายการ
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
