import React from 'react';
import { AlertTriangle, Check, PencilLine, RefreshCw, X } from 'lucide-react';
import type { AppLanguage, HealthSyncConflict } from '../types/journal';
import { formatSleepDuration } from '../services/weatherAndHealth';

interface HealthSyncConflictModalProps {
  conflicts: HealthSyncConflict[];
  language?: AppLanguage;
  onKeepManual: () => void;
  onUseHealthConnect: () => void;
}

export const HealthSyncConflictModal: React.FC<HealthSyncConflictModalProps> = ({
  conflicts,
  language = 'th',
  onKeepManual,
  onUseHealthConnect,
}) => {
  if (!conflicts || conflicts.length === 0) return null;
  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';

  const formatDateLabel = (dateKey: string) => {
    const [y, m, d] = dateKey.split('-').map(Number);
    if (!y || !m || !d) return dateKey;
    return new Date(y, m - 1, d).toLocaleDateString(locale, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const formatMetricValue = (metric: 'sleep' | 'steps' | 'workout', val: number) => {
    if (metric === 'sleep') {
      return formatSleepDuration(val, isEn);
    }
    if (metric === 'steps') {
      return `${Math.round(val).toLocaleString(locale)} ${isEn ? 'steps' : 'ก้าว'}`;
    }
    return `${Math.round(val)} ${isEn ? 'm' : 'นาที'}`;
  };

  const getMetricTitle = (metric: 'sleep' | 'steps' | 'workout') => {
    if (metric === 'sleep') return isEn ? '😴 Sleep' : '😴 การนอน';
    if (metric === 'steps') return isEn ? '👟 Steps' : '👟 ก้าวเดิน';
    return isEn ? '🏃 Workout' : '🏃 ออกกำลังกาย';
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="health-sync-conflict-title"
      onClick={onKeepManual}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 shadow-2xl overflow-hidden max-h-[88dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-black/8 dark:border-white/10 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
              <AlertTriangle className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h2
                id="health-sync-conflict-title"
                className="text-sm sm:text-base font-bold text-[#1A2620] dark:text-white"
              >
                {isEn
                  ? 'Manual Health Entries Detected'
                  : 'พบข้อมูลสุขภาพที่คุณกรอกเองไว้'}
              </h2>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed">
                {isEn
                  ? 'Your manual values were preserved during sync. Would you like to replace them with Health Connect values instead?'
                  : 'ระบบยังคงค่าที่คุณกรอกเองไว้โดยไม่เขียนทับ ต้องการเปลี่ยนมาใช้ค่าจาก Health Connect แทนหรือไม่?'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onKeepManual}
            aria-label={isEn ? 'Close' : 'ปิด'}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain flex-1 space-y-2.5 pb-safe">
          {conflicts.map((item) => (
            <div
              key={item.date}
              className="rounded-2xl bg-[#FAF8F4] dark:bg-[#101714] border border-black/8 dark:border-white/10 p-3 space-y-2"
            >
              <div className="text-xs font-bold text-[#1A2620] dark:text-white">
                {formatDateLabel(item.date)}
              </div>
              <div className="space-y-1.5">
                {item.metrics.map((m) => (
                  <div
                    key={`${item.date}-${m.metric}`}
                    className="rounded-xl bg-white dark:bg-[#17211C] border border-black/6 dark:border-white/8 px-3 py-2 space-y-1"
                  >
                    <div className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                      {getMetricTitle(m.metric)}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono-num">
                      <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 px-2 py-1">
                        <div className="text-[10px] font-sans font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                          <PencilLine className="w-2.5 h-2.5" />
                          <span>{isEn ? 'Manual' : 'กรอกเอง'}</span>
                        </div>
                        <div className="font-bold text-[#1A2620] dark:text-white mt-0.5">
                          {formatMetricValue(m.metric, m.manualValue)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 px-2 py-1">
                        <div className="text-[10px] font-sans font-semibold text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1">
                          <RefreshCw className="w-2.5 h-2.5" />
                          <span>Health Connect</span>
                        </div>
                        <div className="font-bold text-[#1A2620] dark:text-white mt-0.5">
                          {formatMetricValue(m.metric, m.healthConnectValue)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="px-4 sm:px-5 py-3.5 border-t border-black/8 dark:border-white/10 flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            onClick={onKeepManual}
            className="flex-1 min-h-[42px] px-3 rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#17211C] text-xs font-semibold text-[#324039] dark:text-[#D1DDD6] hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center justify-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Keep Manual Values' : 'คงค่าที่กรอกเองไว้'}</span>
          </button>
          <button
            type="button"
            onClick={onUseHealthConnect}
            className="flex-1 min-h-[42px] px-3 rounded-2xl bg-[#2F6B4F] hover:bg-[#24543D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Use Health Connect' : 'ใช้ค่าจาก Health Connect แทน'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
