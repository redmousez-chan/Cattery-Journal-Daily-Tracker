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
  AUSPICIOUS_COLORS_BY_DAY,
  DIMENSIONS,
  formatLocalDateKey,
  getThaiFullDate,
} from '../data/dimensions';
import { fetchLiveWeather, parseHealthExportFile } from '../services/weatherAndHealth';
import { SaturdaySisterTarot } from './SaturdaySisterTarot';
import type {
  BuJoEntry,
  DailyTrackerLog,
  Goal,
  LifeDimension,
  TarotDraw,
  WeatherSnapshot,
} from '../types/journal';

export type TimePeriod = 'morning' | 'midday' | 'evening' | 'night' | 'weekend';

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
  todayLog: DailyTrackerLog;
  todayEntries: BuJoEntry[];
  goals: Goal[];
  routineReminders?: string[];
  onToggleRoutineReminder?: (label: string) => void;
  onClose: () => void;
  onToggleFocusDimension: (dim: LifeDimension) => void;
  onAddBuJoEntry: (entry: Omit<BuJoEntry, 'id' | 'createdAt' | 'status'>) => void;
  onCompleteTask: (id: string) => void;
  onMigrateTask: (id: string, tomorrowDate: string) => void;
  onAddExpense: (amount: number, note: string, category: string) => void;
  onUpdateDailyLog: (patch: Partial<Omit<DailyTrackerLog, 'date' | 'goalProgress'>>) => void;
  onSaveTarotDraw: (draw: TarotDraw) => void;
  onJumpToPlanner: () => void;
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
  todayLog,
  todayEntries,
  goals,
  routineReminders = [],
  onToggleRoutineReminder,
  onClose,
  onToggleFocusDimension,
  onAddBuJoEntry,
  onCompleteTask,
  onMigrateTask,
  onAddExpense,
  onUpdateDailyLog,
  onSaveTarotDraw,
  onJumpToPlanner,
}) => {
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

  // Midday inputs
  const [middayMode, setMiddayMode] = useState<'idea' | 'expense' | 'meal' | 'task'>('idea');
  const [middayText, setMiddayText] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');

  // Weekend custom input
  const [weekendCustomText, setWeekendCustomText] = useState('');

  // Shared notification toggle for notes created via assistant
  const [noteReminderOn, setNoteReminderOn] = useState(true);
  const [noteReminderDate, setNoteReminderDate] = useState(() => formatLocalDateKey());
  const [noteReminderTime, setNoteReminderTime] = useState('09:00');

  // Evening follow-up
  const [followUpText, setFollowUpText] = useState('');

  // Night reflection
  const [moodReason, setMoodReason] = useState(todayLog.moodReason || '');
  const [bedtimeStory, setBedtimeStory] = useState(todayLog.bedtimeStory || '');
  const [savedNotice, setSavedNotice] = useState('');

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

  const handleHealthFileSync = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseHealthExportFile(file);
      if (parsed.sleepHours !== undefined) {
        onUpdateDailyLog({
          sleepHours: parsed.sleepHours,
          sleepQuality: parsed.sleepQuality,
          sleepSource: parsed.sourceLabel,
        });
        setSleepInput(String(parsed.sleepHours));
        showSaved(`ซิงค์ข้อมูลการนอน ${parsed.sleepHours} ชม. เรียบร้อยแล้ว`);
      } else {
        showSaved('นำเข้าไฟล์สุขภาพแล้ว (ไม่พบข้อมูลการนอนในไฟล์นี้)');
      }
    } catch {
      showSaved('ไม่สามารถอ่านไฟล์สุขภาพได้');
    }
  };

  const handleSaveMidday = () => {
    if (!middayText.trim()) return;
    if (middayMode === 'expense') {
      const amt = Number(expenseAmount) || 0;
      if (amt <= 0) return;
      onAddExpense(amt, middayText.trim(), 'ค่าใช้จ่ายระหว่างวัน');
      setMiddayText('');
      setExpenseAmount('');
      showSaved('บันทึกค่าใช้จ่ายลงในสมุดการเงินแล้ว');
      return;
    }
    onAddBuJoEntry({
      date: todayKey,
      type: middayMode === 'idea' ? 'idea' : middayMode === 'meal' ? 'meal' : 'task',
      content: middayText.trim(),
      topic: middayMode === 'idea' ? 'ไอเดีย' : middayMode === 'meal' ? 'มื้ออาหาร' : 'งาน',
      folder: middayMode === 'idea' ? 'คลังไอเดีย' : 'หน้าหลัก',
      reminderEnabled: noteReminderOn,
      reminderDate: noteReminderOn ? noteReminderDate : undefined,
      reminderTime: noteReminderOn ? noteReminderTime : undefined,
    });
    setMiddayText('');
    showSaved(
      noteReminderOn
        ? `บันทึกลงสมุดวันนี้แล้ว (ตั้งเตือน ${noteReminderDate} ${noteReminderTime})`
        : 'บันทึกลงใน Bullet Journal วันนี้เรียบร้อย'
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
                src="/src/assets/images/assistant_avatar_1795014591683.jpg"
                alt="ผู้ช่วย BloomNote"
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover border border-black/10"
              />
              <div>
                <h2 className="text-base font-semibold">ผู้ช่วยประจำวันของคุณ</h2>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  {getThaiFullDate(todayDate)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดผู้ช่วย"
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Interactive Period Tabs */}
          <div className="grid grid-cols-5 gap-1 p-1 rounded-2xl bg-[#FAF8F4] dark:bg-white/5">
            {[
              { id: 'morning', label: 'เช้า', icon: Sun },
              { id: 'midday', label: 'กลางวัน', icon: CloudSun },
              { id: 'evening', label: 'เย็น', icon: Sunset },
              { id: 'night', label: 'ก่อนนอน', icon: Moon },
              { id: 'weekend', label: 'สุดสัปดาห์', icon: CalendarCheck2 },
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
                            dimension: 'physical',
                            reminderEnabled: noteReminderOn,
                            reminderTime: noteReminderOn ? noteReminderTime : undefined,
                          });
                          setHealthNoteInput('');
                          showSaved('บันทึกโน้ตสุขภาพลงในโฟลเดอร์ "สุขภาพและความดัน" แล้ว');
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
                      <div className="mt-2 pt-2 border-t border-black/8 dark:border-white/10 space-y-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            max="24"
                            value={sleepInput}
                            onChange={(e) => setSleepInput(e.target.value)}
                            className="w-20 h-9 rounded-lg border border-black/15 px-2 text-sm font-mono-num bg-transparent"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const hrs = Number(sleepInput) || 7;
                              onUpdateDailyLog({
                                sleepHours: hrs,
                                sleepQuality: hrs >= 7.5 ? 'ดีมาก' : hrs >= 6.5 ? 'ดี' : 'พักผ่อนน้อย',
                                sleepSource: 'บันทึกจากนาฬิกา/อุปกรณ์',
                              });
                              setSleepEditing(false);
                              showSaved('อัปเดตชั่วโมงนอนแล้ว');
                            }}
                            className="h-9 px-3 rounded-lg bg-[#2F6B4F] text-white text-xs font-medium"
                          >
                            บันทึก
                          </button>
                        </div>
                        <label className="flex items-center gap-1.5 text-xs text-[#2F6B4F] dark:text-[#7AC49D] cursor-pointer">
                          <Watch className="w-3.5 h-3.5" />
                          <span>นำเข้าไฟล์จาก Apple Health / Health Connect</span>
                          <input
                            type="file"
                            accept=".json,.csv,.xml"
                            onChange={handleHealthFileSync}
                            className="hidden"
                          />
                        </label>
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
                              reminderTime: noteReminderOn ? noteReminderTime : undefined,
                            });
                            showSaved(`เพิ่ม "${g.label}" ลงรายการวันนี้แล้ว`);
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
                          dimension: 'mental',
                          reminderEnabled: noteReminderOn,
                          reminderTime: noteReminderOn ? noteReminderTime : undefined,
                        });
                        setDreamText('');
                        showSaved('บันทึกความฝันลงใน Bullet Journal แล้ว');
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
                  onSaveTarotDraw={onSaveTarotDraw}
                />
              )}

              {morningTab === 'colors' && (
                <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 space-y-3">
                  <div className="text-sm font-semibold">
                    สีมงคลประจำ{auspicious.dayNameTh}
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
                <h3 className="text-lg font-semibold">สวัสดีอีกครั้ง</h3>
                <p className="text-sm text-[#5E6B63] dark:text-[#98A69D] mt-1">
                  มีไอเดียอะไรที่ต้องการโน้ต บันทึกค่าใช้จ่าย มื้ออาหาร หรือเพิ่มงานที่ต้องทำไหม?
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
                <h3 className="text-base font-semibold">สรุปงานในวันนี้ มีงานที่ยังไม่เสร็จไหม</h3>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-1">
                  เลือกติ๊กทำสำเร็จ ย้ายไปวันพรุ่งนี้ (›) หรือจดโน้ตติดตามต่อได้เลย
                </p>
              </div>

              {unfinishedTasks.length === 0 ? (
                <div className="p-6 text-center rounded-2xl border border-dashed border-black/15 dark:border-white/15">
                  <CheckCircle2 className="w-8 h-8 text-[#2F6B4F] mx-auto mb-2" />
                  <p className="text-sm font-medium">สุดยอด! วันนี้ไม่มีงานค้างเหลือแล้ว</p>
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
                      onAddBuJoEntry({
                        date: tomorrowKey,
                        type: 'task',
                        content: followUpText.trim(),
                        topic: 'ติดตามต่อ',
                        folder: 'หน้าหลัก',
                        reminderEnabled: noteReminderOn,
                        reminderTime: noteReminderOn ? noteReminderTime : undefined,
                      });
                      setFollowUpText('');
                      showSaved('เพิ่มในลิสต์งานวันพรุ่งนี้แล้ว');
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
                  วันนี้คุณรู้สึกยังไง ทำไมถึงรู้สึกอย่างนี้ มีเรื่องที่อยากเล่าเกี่ยวกับวันนี้ไหม
                </h3>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">ความรู้สึกโดยรวมวันนี้</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {MOOD_OPTIONS.map((m) => (
                    <button
                      key={m.score}
                      type="button"
                      onClick={() => onUpdateDailyLog({ moodScore: m.score })}
                      className={`min-h-[44px] px-3.5 rounded-xl text-sm text-left border transition-colors ${
                        todayLog.moodScore === m.score
                          ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                          : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/10'
                      }`}
                    >
                      {m.score}/5 · {m.label}
                    </button>
                  ))}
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
                      dimension: 'mental',
                      reminderEnabled: false,
                    });
                  }
                  showSaved('บันทึกอารมณ์และเรื่องราวก่อนนอนเรียบร้อย หลับฝันดีครับ');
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
                          showSaved(`เพิ่ม "${g.label}" ในโฟลเดอร์ ${g.folder} แล้ว`);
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
                    onAddBuJoEntry({
                      date: todayKey,
                      type: 'task',
                      content: weekendCustomText.trim(),
                      topic: 'สุดสัปดาห์',
                      folder: 'บ้านและกิจวัตร',
                      reminderEnabled: noteReminderOn,
                      reminderDate: noteReminderOn ? noteReminderDate : undefined,
                      reminderTime: noteReminderOn ? noteReminderTime : undefined,
                    });
                    setWeekendCustomText('');
                    showSaved('เพิ่มแผนวันหยุดสุดสัปดาห์แล้ว');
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
