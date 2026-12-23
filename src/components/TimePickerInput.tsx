import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clock, Keyboard, LayoutGrid } from 'lucide-react';
import type { AppLanguage } from '../types/journal';

export interface TimePickerInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  language?: AppLanguage;
  allowClear?: boolean;
}

function parseTimeParts(raw: string): { hour: number; minute: number } {
  const match = (raw || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return { hour: 9, minute: 0 };
  const h = Math.max(0, Math.min(23, Number(match[1]) || 0));
  const m = Math.max(0, Math.min(59, Number(match[2]) || 0));
  return { hour: h, minute: m };
}

function formatTimeParts(hour: number, minute: number): string {
  const h = Math.max(0, Math.min(23, Math.floor(hour)));
  const m = Math.max(0, Math.min(59, Math.floor(minute)));
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const HOURS_24 = Array.from({ length: 24 }, (_, i) => i);
const MINUTES_STEP_5 = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

export const TimePickerInput: React.FC<TimePickerInputProps> = ({
  value,
  onChange,
  disabled = false,
  ariaLabel,
  className = '',
  language = 'th',
  allowClear = false,
}) => {
  const isEn = language === 'en';
  const [open, setOpen] = useState(false);
  const [activeUnit, setActiveUnit] = useState<'hour' | 'minute'>('hour');
  const [keyboardMode, setKeyboardMode] = useState(false);
  const [draftHour, setDraftHour] = useState(9);
  const [draftMinute, setDraftMinute] = useState(0);
  const [hourText, setHourText] = useState('09');
  const [minuteText, setMinuteText] = useState('00');

  useEffect(() => {
    if (!open) return;
    const { hour, minute } = parseTimeParts(value);
    setDraftHour(hour);
    setDraftMinute(minute);
    setHourText(String(hour).padStart(2, '0'));
    setMinuteText(String(minute).padStart(2, '0'));
    setActiveUnit('hour');
    setKeyboardMode(false);
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      }
    };
    const onCloseTopmost = (e: Event) => {
      if (e.defaultPrevented) return;
      e.preventDefault();
      setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('cattery:close-topmost-modal', onCloseTopmost);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('cattery:close-topmost-modal', onCloseTopmost);
    };
  }, [open]);

  const commitTime = () => {
    if (keyboardMode) {
      const h = Math.max(0, Math.min(23, parseInt(hourText, 10) || 0));
      const m = Math.max(0, Math.min(59, parseInt(minuteText, 10) || 0));
      onChange(formatTimeParts(h, m));
    } else {
      onChange(formatTimeParts(draftHour, draftMinute));
    }
    setOpen(false);
  };

  const displayLabel = value && /^\d{1,2}:\d{2}/.test(value) ? value.slice(0, 5) : '--:--';

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel || (isEn ? 'Select time' : 'เลือกเวลา')}
        onClick={() => {
          if (!disabled) setOpen(true);
        }}
        className={`inline-flex items-center justify-between gap-2 text-left cursor-pointer disabled:cursor-not-allowed ${className}`}
      >
        <span className="font-mono-num truncate">{displayLabel}</span>
        <Clock className="w-3.5 h-3.5 opacity-60 shrink-0" />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel || (isEn ? 'Select time' : 'เลือกเวลา')}
            data-time-picker-modal="true"
            className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-xs flex items-center justify-center p-3"
            onClick={() => setOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[min(340px,calc(100vw-1.5rem))] overflow-hidden rounded-3xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 shadow-2xl"
            >
              {/* Compact Digital Header */}
              <div className="px-4 pt-3.5 pb-3 bg-[#FAF8F4] dark:bg-[#101814] border-b border-black/8 dark:border-white/10">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#5E6B63] dark:text-[#98A69D] mb-2">
                  {isEn ? 'Select Time' : 'เลือกเวลา'}
                </div>

                {keyboardMode ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="flex flex-col items-center gap-1">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={23}
                        value={hourText}
                        onChange={(e) => setHourText(e.target.value.slice(0, 2))}
                        aria-label={isEn ? 'Hour' : 'ชั่วโมง'}
                        className="w-20 h-14 rounded-2xl border-2 border-[#2F6B4F] bg-white dark:bg-[#17211C] text-center text-2xl font-mono-num font-bold text-[#1A2620] dark:text-white outline-none"
                      />
                      <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn ? 'Hour (0-23)' : 'ชั่วโมง'}
                      </span>
                    </div>
                    <span className="text-2xl font-bold text-[#5E6B63] pb-5">:</span>
                    <div className="flex flex-col items-center gap-1">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={59}
                        value={minuteText}
                        onChange={(e) => setMinuteText(e.target.value.slice(0, 2))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitTime();
                          }
                        }}
                        aria-label={isEn ? 'Minute' : 'นาที'}
                        className="w-20 h-14 rounded-2xl border-2 border-black/12 dark:border-white/15 focus:border-[#2F6B4F] bg-white dark:bg-[#17211C] text-center text-2xl font-mono-num font-bold text-[#1A2620] dark:text-white outline-none"
                      />
                      <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn ? 'Minute (0-59)' : 'นาที'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActiveUnit('hour')}
                      className={`min-w-[72px] h-13 px-3 rounded-2xl font-mono-num text-2xl font-bold transition-colors ${
                        activeUnit === 'hour'
                          ? 'bg-[#2F6B4F] text-white shadow-xs'
                          : 'bg-white dark:bg-white/8 text-[#1A2620] dark:text-[#EDF2EE] border border-black/10 dark:border-white/12'
                      }`}
                    >
                      {String(draftHour).padStart(2, '0')}
                    </button>
                    <span className="text-2xl font-bold text-[#5E6B63] dark:text-[#98A69D]">:</span>
                    <button
                      type="button"
                      onClick={() => setActiveUnit('minute')}
                      className={`min-w-[72px] h-13 px-3 rounded-2xl font-mono-num text-2xl font-bold transition-colors ${
                        activeUnit === 'minute'
                          ? 'bg-[#2F6B4F] text-white shadow-xs'
                          : 'bg-white dark:bg-white/8 text-[#1A2620] dark:text-[#EDF2EE] border border-black/10 dark:border-white/12'
                      }`}
                    >
                      {String(draftMinute).padStart(2, '0')}
                    </button>
                  </div>
                )}
              </div>

              {/* Grid Picker Body (only when not in keyboard mode) */}
              {!keyboardMode && (
                <div className="p-3.5 space-y-2.5">
                  {activeUnit === 'hour' ? (
                    <>
                      <div className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] text-center">
                        {isEn ? 'Tap hour (24h)' : 'แตะเลือกชั่วโมง (00–23)'}
                      </div>
                      <div className="grid grid-cols-6 gap-1.5">
                        {HOURS_24.map((h) => {
                          const selected = draftHour === h;
                          return (
                            <button
                              key={h}
                              type="button"
                              onClick={() => {
                                setDraftHour(h);
                                setHourText(String(h).padStart(2, '0'));
                                setActiveUnit('minute');
                              }}
                              className={`min-h-[36px] py-1 rounded-xl font-mono-num text-xs font-semibold transition-colors ${
                                selected
                                  ? 'bg-[#2F6B4F] text-white'
                                  : 'bg-[#FAF8F4] dark:bg-white/6 text-[#1A2620] dark:text-[#EDF2EE] hover:bg-[#2F6B4F]/15'
                              }`}
                            >
                              {String(h).padStart(2, '0')}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] text-center">
                        {isEn ? 'Tap minute' : 'แตะเลือกนาที'}
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {MINUTES_STEP_5.map((m) => {
                          const selected = draftMinute === m;
                          return (
                            <button
                              key={m}
                              type="button"
                              onClick={() => {
                                setDraftMinute(m);
                                setMinuteText(String(m).padStart(2, '0'));
                              }}
                              className={`min-h-[40px] py-1 rounded-xl font-mono-num text-xs font-semibold transition-colors ${
                                selected
                                  ? 'bg-[#2F6B4F] text-white'
                                  : 'bg-[#FAF8F4] dark:bg-white/6 text-[#1A2620] dark:text-[#EDF2EE] hover:bg-[#2F6B4F]/15'
                              }`}
                            >
                              :{String(m).padStart(2, '0')}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            const next = (draftMinute + 59) % 60;
                            setDraftMinute(next);
                            setMinuteText(String(next).padStart(2, '0'));
                          }}
                          className="min-h-[34px] py-1 px-3 rounded-lg border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/5 text-xs font-mono-num font-semibold"
                        >
                          -1 {isEn ? 'min' : 'นาที'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = (draftMinute + 1) % 60;
                            setDraftMinute(next);
                            setMinuteText(String(next).padStart(2, '0'));
                          }}
                          className="min-h-[34px] py-1 px-3 rounded-lg border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/5 text-xs font-mono-num font-semibold"
                        >
                          +1 {isEn ? 'min' : 'นาที'}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Compact Non-Overflowing Footer Action Bar (never clips Set on mobile) */}
              <div
                data-time-picker-footer="true"
                className="flex flex-wrap items-center justify-between gap-1.5 px-3 py-2.5 border-t border-black/8 dark:border-white/10 bg-[#FAF8F4]/70 dark:bg-[#101814]/60"
              >
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (!keyboardMode) {
                        setHourText(String(draftHour).padStart(2, '0'));
                        setMinuteText(String(draftMinute).padStart(2, '0'));
                      } else {
                        const h = Math.max(0, Math.min(23, parseInt(hourText, 10) || 0));
                        const m = Math.max(0, Math.min(59, parseInt(minuteText, 10) || 0));
                        setDraftHour(h);
                        setDraftMinute(m);
                      }
                      setKeyboardMode((v) => !v);
                    }}
                    aria-label={keyboardMode ? (isEn ? 'Grid mode' : 'เลือกจากตาราง') : isEn ? 'Keyboard input' : 'พิมพ์ตัวเลข'}
                    className="w-9 h-9 rounded-xl border border-black/10 dark:border-white/12 bg-white dark:bg-white/5 text-[#5E6B63] dark:text-[#C5D1CA] flex items-center justify-center shrink-0"
                  >
                    {keyboardMode ? <LayoutGrid className="w-4 h-4" /> : <Keyboard className="w-4 h-4" />}
                  </button>
                  {allowClear && (
                    <button
                      type="button"
                      onClick={() => {
                        onChange('');
                        setOpen(false);
                      }}
                      className="min-h-[36px] py-1 px-2 rounded-xl text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/10 whitespace-nowrap shrink-0"
                    >
                      {isEn ? 'Clear' : 'ล้าง'}
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="min-h-[36px] py-1 px-3 rounded-xl border border-black/10 dark:border-white/12 bg-white dark:bg-white/5 text-xs font-medium text-[#1A2620] dark:text-[#EDF2EE] whitespace-nowrap shrink-0"
                  >
                    {isEn ? 'Cancel' : 'ยกเลิก'}
                  </button>
                  <button
                    type="button"
                    onClick={commitTime}
                    className="min-h-[36px] py-1 px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    {isEn ? 'Set' : 'ตกลง'}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
