import React, { useEffect, useMemo, useState } from 'react';
import { Activity, Check, Footprints, Moon, PencilLine, RefreshCw, X } from 'lucide-react';
import type {
  AppLanguage,
  DailyTrackerLog,
  Goal,
  HealthConnectData,
  HealthDataOrigin,
} from '../types/journal';
import {
  formatHealthSourceLabel,
  getEffectiveDailyHealthMetrics,
} from '../utils/journalMetrics';
import { formatSleepDuration } from '../services/weatherAndHealth';

interface ManualHealthEntryModalProps {
  isOpen: boolean;
  dateKey: string;
  language?: AppLanguage;
  dailyLogs: Record<string, DailyTrackerLog>;
  healthData?: HealthConnectData;
  goals?: Goal[];
  onSave: (
    dateKey: string,
    patch: Partial<Omit<DailyTrackerLog, 'date' | 'goalProgress'>>
  ) => void;
  onActionToast?: (title: string, detail?: string) => void;
  onClose: () => void;
}

const SourceMiniBadge: React.FC<{
  origin: HealthDataOrigin | null;
  isEn: boolean;
}> = ({ origin, isEn }) => {
  if (!origin) return null;
  const isManual = origin === 'manual';
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${
        isManual
          ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-500/25'
          : 'bg-emerald-500/12 text-[#2F6B4F] dark:text-[#7AC49D] border border-emerald-500/25'
      }`}
    >
      {isManual ? (
        <PencilLine className="w-2.5 h-2.5 shrink-0" />
      ) : (
        <RefreshCw className="w-2.5 h-2.5 shrink-0" />
      )}
      <span>{formatHealthSourceLabel(origin, isEn)}</span>
    </span>
  );
};

export const ManualHealthEntryModal: React.FC<ManualHealthEntryModalProps> = ({
  isOpen,
  dateKey,
  language = 'th',
  dailyLogs,
  healthData,
  goals,
  onSave,
  onActionToast,
  onClose,
}) => {
  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';

  const effective = useMemo(
    () => getEffectiveDailyHealthMetrics(dateKey, dailyLogs, healthData, goals),
    [dateKey, dailyLogs, healthData, goals]
  );

  const [sleepHrs, setSleepHrs] = useState('');
  const [sleepMins, setSleepMins] = useState('');
  const [stepsDraft, setStepsDraft] = useState('');
  const [workoutDraft, setWorkoutDraft] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const initialValuesRef = React.useRef<{
    sleepMinutes: number | null;
    steps: number | null;
    workoutMinutes: number | null;
  }>({ sleepMinutes: null, steps: null, workoutMinutes: null });

  useEffect(() => {
    if (!isOpen) return;
    const initSleep = effective.sleepMinutes;
    const initSteps = effective.steps;
    const initWorkout = effective.workoutMinutes;
    initialValuesRef.current = {
      sleepMinutes: initSleep,
      steps: initSteps,
      workoutMinutes: initWorkout,
    };
    setSleepHrs(initSleep !== null ? String(Math.floor(initSleep / 60)) : '');
    setSleepMins(initSleep !== null ? String(initSleep % 60) : '');
    setStepsDraft(initSteps !== null ? String(initSteps) : '');
    setWorkoutDraft(initWorkout !== null ? String(initWorkout) : '');
    setErrorMsg(null);
  }, [isOpen, dateKey, effective.sleepMinutes, effective.steps, effective.workoutMinutes]);

  if (!isOpen) return null;

  const formattedDate = (() => {
    const [y, m, d] = dateKey.split('-').map(Number);
    if (!y || !m || !d) return dateKey;
    return new Date(y, m - 1, d).toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  })();

  const computedPreviewSleepMins = (() => {
    if (sleepHrs.trim() === '' && sleepMins.trim() === '') return null;
    const h = sleepHrs.trim() === '' ? 0 : Number(sleepHrs);
    const m = sleepMins.trim() === '' ? 0 : Number(sleepMins);
    if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || m < 0 || m > 59) return null;
    const total = Math.round(h) * 60 + Math.round(m);
    return total > 0 && total <= 1440 ? total : null;
  })();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const patch: Partial<Omit<DailyTrackerLog, 'date' | 'goalProgress'>> = {};
    const summaryParts: string[] = [];
    const init = initialValuesRef.current;

    // Validate & collect Sleep (Hours + Minutes -> exact integer sleepMinutes)
    const hasSleepInput = sleepHrs.trim() !== '' || sleepMins.trim() !== '';
    if (hasSleepInput) {
      const h = sleepHrs.trim() === '' ? 0 : Number(sleepHrs);
      const m = sleepMins.trim() === '' ? 0 : Number(sleepMins);
      if (
        !Number.isFinite(h) ||
        !Number.isFinite(m) ||
        h < 0 ||
        h > 24 ||
        m < 0 ||
        m > 59
      ) {
        setErrorMsg(
          isEn
            ? 'Please enter valid sleep hours (0–24) and minutes (0–59).'
            : 'กรุณากรอกชั่วโมงนอน (0–24) และนาที (0–59) ให้ถูกต้องค่ะ'
        );
        return;
      }
      const totalSleepMins = Math.min(1440, Math.round(h) * 60 + Math.round(m));
      if (totalSleepMins > 0 && (totalSleepMins !== init.sleepMinutes || effective.sleepSource === 'manual')) {
        patch.sleepMinutes = totalSleepMins;
        patch.sleepHours = totalSleepMins / 60;
        patch.sleepDataSource = 'manual';
        patch.sleepSource = isEn ? 'Manual' : 'กรอกเอง';
        patch.sleepQuality =
          totalSleepMins >= 450
            ? 'ดีมาก'
            : totalSleepMins >= 390
            ? 'ดี'
            : totalSleepMins >= 360
            ? 'ปานกลาง'
            : 'พักผ่อนน้อย';
        summaryParts.push(
          isEn
            ? `Sleep ${formatSleepDuration(totalSleepMins, true)}`
            : `นอน ${formatSleepDuration(totalSleepMins, false)}`
        );
      }
    }

    // Validate & collect Steps
    if (stepsDraft.trim() !== '') {
      const parsedSteps = Math.round(Number(stepsDraft.replace(/,/g, '')));
      if (!Number.isFinite(parsedSteps) || parsedSteps < 0 || parsedSteps > 200000) {
        setErrorMsg(
          isEn
            ? 'Please enter a valid number of steps.'
            : 'กรุณากรอกจำนวนก้าวเดินให้ถูกต้องค่ะ'
        );
        return;
      }
      if (parsedSteps > 0 && (parsedSteps !== init.steps || effective.stepsSource === 'manual')) {
        patch.googleFitSteps = parsedSteps;
        patch.stepsDataSource = 'manual';
        summaryParts.push(
          isEn
            ? `${parsedSteps.toLocaleString(locale)} steps`
            : `${parsedSteps.toLocaleString(locale)} ก้าว`
        );
      }
    }

    // Validate & collect Workout minutes
    if (workoutDraft.trim() !== '') {
      const parsedWorkout = Math.round(Number(workoutDraft.replace(/,/g, '')));
      if (!Number.isFinite(parsedWorkout) || parsedWorkout < 0 || parsedWorkout > 1440) {
        setErrorMsg(
          isEn
            ? 'Please enter valid workout minutes (0–1440).'
            : 'กรุณากรอกนาทีออกกำลังกายให้ถูกต้อง (0–1440) ค่ะ'
        );
        return;
      }
      if (
        parsedWorkout > 0 &&
        (parsedWorkout !== init.workoutMinutes || effective.workoutSource === 'manual')
      ) {
        patch.workoutMinutes = parsedWorkout;
        patch.workoutDataSource = 'manual';
        summaryParts.push(
          isEn
            ? `Workout ${parsedWorkout}m`
            : `ออกกำลังกาย ${parsedWorkout} น.`
        );
      }
    }

    if (Object.keys(patch).length === 0) {
      onClose();
      return;
    }

    patch.healthDataSource = 'manual';
    onSave(dateKey, patch);
    onActionToast?.(
      isEn ? 'Manual health data saved' : 'บันทึกข้อมูลสุขภาพแบบกรอกเองแล้ว',
      summaryParts.join(' · ')
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="manual-health-entry-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90dvh] flex flex-col bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-5 py-4 border-b border-black/8 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="manual-health-entry-title"
              className="text-base font-bold text-[#1A2620] dark:text-white flex items-center gap-2"
            >
              <PencilLine className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
              <span>{isEn ? 'Log Health Data Manually' : 'กรอกข้อมูลสุขภาพเอง'}</span>
            </h2>
            <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5">{formattedDate}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิด'}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4">
          {/* Sleep: Hours + Minutes -> integer sleepMinutes */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#324039] dark:text-[#D1DDD6] flex items-center gap-1.5">
                <Moon className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-300" />
                <span>{isEn ? 'Sleep Duration' : 'เวลานอน (ชั่วโมง + นาที)'}</span>
              </label>
              <SourceMiniBadge origin={effective.sleepSource} isEn={isEn} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <input
                  type="number"
                  step="1"
                  min="0"
                  max="24"
                  inputMode="numeric"
                  placeholder="7"
                  aria-label={isEn ? 'Sleep hours' : 'ชั่วโมงนอน'}
                  value={sleepHrs}
                  onChange={(e) => setSleepHrs(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] pl-3 pr-10 text-sm font-mono-num"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'h' : 'ชม.'}
                </span>
              </div>
              <div className="relative">
                <input
                  type="number"
                  step="1"
                  min="0"
                  max="59"
                  inputMode="numeric"
                  placeholder="30"
                  aria-label={isEn ? 'Sleep minutes' : 'นาทีที่นอน'}
                  value={sleepMins}
                  onChange={(e) => setSleepMins(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] pl-3 pr-10 text-sm font-mono-num"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'm' : 'น.'}
                </span>
              </div>
            </div>
            {computedPreviewSleepMins !== null && (
              <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] font-mono-num">
                {isEn
                  ? `Will save as ${formatSleepDuration(computedPreviewSleepMins, true)} (${computedPreviewSleepMins} min)`
                  : `จะบันทึกเป็น ${formatSleepDuration(computedPreviewSleepMins, false)} (${computedPreviewSleepMins} นาทีเต็ม)`}
              </div>
            )}
          </div>

          {/* Steps */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="manual-health-steps-input"
                className="text-xs font-semibold text-[#324039] dark:text-[#D1DDD6] flex items-center gap-1.5"
              >
                <Footprints className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                <span>{isEn ? 'Steps' : 'ก้าวเดิน'}</span>
              </label>
              <SourceMiniBadge origin={effective.stepsSource} isEn={isEn} />
            </div>
            <div className="relative">
              <input
                id="manual-health-steps-input"
                type="number"
                step="1"
                min="0"
                max="200000"
                inputMode="numeric"
                placeholder="8000"
                value={stepsDraft}
                onChange={(e) => setStepsDraft(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] pl-3 pr-14 text-sm font-mono-num"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'steps' : 'ก้าว'}
              </span>
            </div>
          </div>

          {/* Workout */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="manual-health-workout-input"
                className="text-xs font-semibold text-[#324039] dark:text-[#D1DDD6] flex items-center gap-1.5"
              >
                <Activity className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
                <span>{isEn ? 'Workout' : 'ออกกำลังกาย'}</span>
              </label>
              <SourceMiniBadge origin={effective.workoutSource} isEn={isEn} />
            </div>
            <div className="relative">
              <input
                id="manual-health-workout-input"
                type="number"
                step="1"
                min="0"
                max="1440"
                inputMode="numeric"
                placeholder="30"
                value={workoutDraft}
                onChange={(e) => setWorkoutDraft(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] pl-3 pr-14 text-sm font-mono-num"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'min' : 'นาที'}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-[#F5F7F5] dark:bg-white/5 border border-black/6 dark:border-white/8 px-3 py-2 text-[11px] leading-relaxed text-[#536159] dark:text-[#A6B4AB]">
            {isEn
              ? 'Values you edit here are saved as Manual and will not be overwritten when syncing Health Connect unless you confirm.'
              : 'ค่าที่คุณแก้ไขจะถูกเก็บเป็น “กรอกเอง” และระบบซิงก์ Health Connect จะไม่เขียนทับค่านี้จนกว่าคุณจะกดยืนยันค่ะ'}
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          </div>

          <div className="shrink-0 px-5 py-3.5 pb-safe border-t border-black/8 dark:border-white/10 bg-white dark:bg-[#17211C] flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[44px] rounded-2xl border border-black/10 dark:border-white/15 text-xs font-semibold text-[#5E6B63] dark:text-[#A6B4AB] hover:bg-black/5 dark:hover:bg-white/5"
            >
              {isEn ? 'Cancel' : 'ยกเลิก'}
            </button>
            <button
              type="submit"
              className="flex-[1.5] min-h-[44px] rounded-2xl bg-[#2F6B4F] hover:bg-[#24543D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{isEn ? 'Save Health Data' : 'บันทึกข้อมูลสุขภาพ'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
