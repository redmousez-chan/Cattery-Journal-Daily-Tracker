import React from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';
import type { AppLanguage } from '../types/journal';

const JOURNAL_STORAGE_KEY = 'bloomnote_journal_state_v1';
const AUX_CACHE_KEYS = [
  'bloomnote_fired_notifications_v1',
  'cattery_muted_notifs_v1',
  'cattery_sister_cleared_v1',
];

interface ErrorBoundaryProps {
  children: React.ReactNode;
  variant?: 'page' | 'section';
  sectionLabel?: string;
  language?: AppLanguage;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  componentStackLine: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      componentStackLine: '',
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || String(error) || 'Unexpected rendering error',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[ErrorBoundary]', error, info?.componentStack);
    const firstStackLine =
      (info?.componentStack || '')
        .split('\n')
        .map((line) => line.trim())
        .find((line) => line.length > 0) || '';
    this.setState({
      errorMessage: error?.message || String(error) || this.state.errorMessage || 'Unexpected rendering error',
      componentStackLine: firstStackLine,
    });
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '', componentStackLine: '' });
  };

  private handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  /**
   * Clears only stuck settings, lock state, and UI layout configs in localStorage
   * while preserving all user goals, cats, diary entries, daily logs, and finances.
   */
  private handleResetSettingsCache = () => {
    try {
      localStorage.removeItem('cattery_app_pin');
    } catch {
      // ignore storage errors
    }

    try {
      const raw = localStorage.getItem(JOURNAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object') {
          const cleaned: Record<string, unknown> = {
            ...parsed,
            privacy: {
              pinEnabled: false,
              appPin: '',
              pinHash: undefined,
              biometricEnabled: false,
              biometricCredentialId: undefined,
              hideFinancialAmounts: false,
              localOnlyMode: true,
            },
            theme: 'light',
            accentTheme: 'forest',
            fontSize: 'normal',
            dashboardConfig: undefined,
            goalsConfig: undefined,
            plannerConfig: undefined,
            catteryConfig: undefined,
            plannerDefaultView: 'day',
            customDayStart: undefined,
            timePeriodSchedule: undefined,
            pwaReminderSettings: undefined,
          };
          localStorage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(cleaned));
        }
      }
    } catch {
      // If JSON itself is completely corrupted and unparseable, preserve a backup copy before clearing key
      try {
        const corrupted = localStorage.getItem(JOURNAL_STORAGE_KEY);
        if (corrupted) {
          localStorage.setItem(`${JOURNAL_STORAGE_KEY}_corrupted_backup`, corrupted);
        }
        localStorage.removeItem(JOURNAL_STORAGE_KEY);
      } catch {
        // ignore storage quota errors
      }
    }

    try {
      AUX_CACHE_KEYS.forEach((k) => localStorage.removeItem(k));
      sessionStorage.clear();
    } catch {
      // ignore storage errors
    }

    if (typeof window !== 'undefined') {
      window.location.reload();
    } else {
      this.setState({ hasError: false, errorMessage: '', componentStackLine: '' });
    }
  };

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isEn =
      this.props.language !== undefined
        ? this.props.language === 'en'
        : typeof document !== 'undefined' && document.documentElement.lang === 'en';

    const debugErrorBox = import.meta.env.DEV ? (
      <div className="mt-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/10 dark:border-white/10 p-2.5 text-left font-mono text-[11px] text-rose-700 dark:text-rose-300 break-words space-y-1">
        <div className="font-semibold text-[10px] uppercase tracking-wider text-[#5E6B63] dark:text-[#98A69D]">
          Error Details
        </div>
        <div>{this.state.errorMessage || 'Unknown error'}</div>
        {this.state.componentStackLine && (
          <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] break-all">
            {this.state.componentStackLine}
          </div>
        )}
      </div>
    ) : null;

    if (this.props.variant === 'section') {
      return (
        <div
          role="alert"
          className="rounded-3xl bg-[#FAF8F4] dark:bg-[#17211C] border border-amber-400/35 p-5 text-center space-y-2.5"
        >
          <div className="w-10 h-10 rounded-2xl bg-amber-500/12 text-amber-600 dark:text-amber-300 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
            {isEn
              ? `Could not display ${this.props.sectionLabel || 'this section'} right now`
              : `ไม่สามารถแสดงผล${this.props.sectionLabel ? `ส่วน ${this.props.sectionLabel}` : 'ส่วนนี้'}ได้ชั่วคราว`}
          </div>
          <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] max-w-sm mx-auto break-words">
            {isEn
              ? 'Your journal data is completely safe. Tap retry to refresh this widget.'
              : 'ข้อมูลสมุดบันทึกของคุณยังคงปลอดภัยครบถ้วน แตะลองใหม่เพื่อโหลดส่วนนี้อีกครั้งได้เลยค่ะ'}
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            className="min-h-[38px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#25573F] whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
            <span>{isEn ? 'Retry Section' : 'ลองโหลดใหม่'}</span>
          </button>
          {debugErrorBox}
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#101714] text-[#1A2620] dark:text-[#EDF2EE] flex items-center justify-center p-5">
        <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/15 p-6 text-center space-y-4 shadow-xl">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/12 text-amber-600 dark:text-amber-300 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-semibold">
              {isEn ? 'Oops, something blinked!' : 'ขออภัย หน้าจอสะดุดชั่วคราวค่ะ'}
            </h1>
            <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-relaxed break-words">
              {isEn
                ? 'Your goals, notes, and cats are safely stored on this device. Tap below to restore the view.'
                : 'ข้อมูลเป้าหมาย สมุดบันทึก และน้องแมวของคุณยังอยู่ครบถ้วนในเครื่อง แตะปุ่มด้านล่างเพื่อกลับมาใช้งานต่อได้เลยค่ะ'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReset}
              className="min-h-[42px] px-4 rounded-xl border border-black/12 dark:border-white/15 text-xs font-semibold hover:border-[#2F6B4F] whitespace-nowrap"
            >
              {isEn ? 'Try Again' : 'ลองเปิดหน้าจอใหม่'}
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#25573F] whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Reload App' : 'รีโหลดแอป'}</span>
            </button>
          </div>

          <div className="pt-3 border-t border-black/8 dark:border-white/10 space-y-1.5">
            <button
              type="button"
              onClick={this.handleResetSettingsCache}
              className="w-full min-h-[42px] px-4 rounded-xl border border-amber-500/35 bg-amber-500/8 text-amber-800 dark:text-amber-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-amber-500/14 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isEn
                  ? 'Clear Settings Cache & Reopen App'
                  : 'ล้างแคชตั้งค่าและเข้าแอปใหม่'}
              </span>
            </button>
            <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
              {isEn
                ? 'Clears only stuck layout/lock settings — your journal notes, goals, and cats stay intact.'
                : 'ล้างเฉพาะค่าตั้งค่า/การล็อกที่ค้างอยู่ โดยไม่ลบข้อมูลบันทึก เป้าหมาย และน้องแมวค่ะ'}
            </p>
          </div>

          {debugErrorBox}
        </div>
      </div>
    );
  }
}
