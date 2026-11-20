import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  Globe,
  Heart,
  HelpCircle,
  LayoutGrid,
  Lock,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  ScanFace,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ACCENT_THEMES, APP_VERSION, SISTER_AVATAR_URL } from '../data/dimensions';
import { PWAInstallButton } from './PWAInstallButton';
import { getT, WIDGET_LABELS } from '../data/i18n';
import {
  decryptBackupPayload,
  encryptBackupPayload,
  hashPin,
} from '../services/privacyCrypto';
import {
  getBiometricEnvironmentStatus,
  registerDeviceBiometric,
} from '../services/biometricLock';
import { playGentleAlertChime } from '../services/weatherAndHealth';
import { exportEventsToIcs } from '../services/googleWorkspace';
import type {
  AccentTheme,
  AppLanguage,
  AppState,
  DashboardWidgetId,
} from '../types/journal';

interface PrivacySettingsModalProps {
  isOpen: boolean;
  state: AppState;
  onClose: () => void;
  onToggleTheme: () => void;
  onSetLanguage: (lang: AppLanguage) => void;
  onSetAccentTheme: (theme: AccentTheme) => void;
  onToggleDashboardWidget: (id: DashboardWidgetId) => void;
  onMoveDashboardWidget: (id: DashboardWidgetId, direction: 'up' | 'down') => void;
  onResetDashboardConfig: () => void;
  onUpdatePrivacy: (patch: Partial<AppState['privacy']>) => void;
  onRestoreState: (next: AppState) => void;
  onResetAll: () => void;
  onLockNow: () => void;
  onOpenTutorial?: () => void;
}

type SettingsTab = 'general' | 'dashboard' | 'data';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function escapeCsvCell(val: string | number | undefined): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const PrivacySettingsModal: React.FC<PrivacySettingsModalProps> = ({
  isOpen,
  state,
  onClose,
  onToggleTheme,
  onSetLanguage,
  onSetAccentTheme,
  onToggleDashboardWidget,
  onMoveDashboardWidget,
  onResetDashboardConfig,
  onUpdatePrivacy,
  onRestoreState,
  onResetAll,
  onLockNow,
  onOpenTutorial,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [newPin, setNewPin] = useState('');
  const [backupPass, setBackupPass] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState<boolean | null>(null);
  const [biometricInWebView, setBiometricInWebView] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [updatingApp, setUpdatingApp] = useState(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    () => (typeof Notification !== 'undefined' ? Notification.permission : 'unsupported')
  );

  const t = getT(state.language);
  const isEn = state.language === 'en';

  useEffect(() => {
    if (!isOpen) return;
    getBiometricEnvironmentStatus().then((res) => {
      setBiometricSupported(res.supported);
      setBiometricInWebView(res.inWebView);
    });
    if (typeof Notification !== 'undefined') {
      setNotifPermission(Notification.permission);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const notify = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 5000);
  };

  const handleRequestBrowserNotifications = async () => {
    // Always test sound + vibration so Android WebView APK users get immediate, reliable feedback
    playGentleAlertChime();

    if (typeof Notification === 'undefined') {
      notify(
        isEn
          ? 'In-App Smart Alerts (chime + vibration + banner) are active! Note: WebView APKs block OS push notifications, so you can also export reminders to Phone Calendar (.ics).'
          : 'เปิดการแจ้งเตือนในแอป (เสียงกระดิ่ง + สั่น + แถบเตือน) แล้ว! (ใน APK WebView สามารถกดส่งออก .ics ลงปฏิทินมือถือเพื่อรับเสียงเตือนขณะปิดแอปได้ค่ะ)'
      );
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        try {
          new Notification('Cattery Journal - Daily Trackers', {
            body: isEn
              ? 'Notifications enabled! We will alert you when scheduled notes are due.'
              : 'เปิดการแจ้งเตือนสำเร็จ! ระบบจะแจ้งเตือนเมื่อถึงวันและเวลาของโน้ตคุณ',
          });
        } catch {
          // ignore sandboxed notification errors
        }
        notify(isEn ? 'System + In-App alerts are active!' : 'เปิดการแจ้งเตือนระบบ + เสียงเตือนในแอปเรียบร้อยแล้ว');
      } else {
        notify(
          isEn
            ? 'In-App alerts (banner + chime + vibration) are active! You can also export reminders to Calendar (.ics).'
            : 'เปิดการแจ้งเตือนภายในแอป (แถบเตือน + เสียง + สั่น) แล้ว! หรือส่งออก .ics ลงปฏิทินมือถือเพื่อรับเตือนตอนปิดแอปได้ค่ะ'
        );
      }
    } catch {
      notify(
        isEn
          ? 'In-App alerts (banner + chime + vibration) are active!'
          : 'ระบบแจ้งเตือนภายในแอป (แถบเตือน + เสียง + สั่น) พร้อมใช้งานแล้วค่ะ'
      );
    }
  };

  const handleExportRemindersToIcs = () => {
    const reminderEvents = state.bujoEntries
      .filter((e) => e.reminderEnabled && e.status !== 'done' && e.status !== 'canceled')
      .map((e) => ({
        id: `rem-${e.id}`,
        title: `🔔 ${e.content}`,
        date: e.reminderDate || e.date,
        startTime: e.reminderTime || e.time || '09:00',
        source: 'local' as const,
        description: `Cattery Journal Reminder (${e.folder || 'หน้าหลัก'})`,
      }));
    if (reminderEvents.length === 0) {
      notify(
        isEn
          ? 'No active note reminders yet. Turn on reminders on any note first.'
          : 'ยังไม่มีโน้ตที่เปิดแจ้งเตือนไว้ กรุณาเปิดแจ้งเตือนในโน้ตก่อนนะคะ'
      );
      return;
    }
    const ics = exportEventsToIcs(reminderEvents);
    triggerDownload(
      new Blob([ics], { type: 'text/calendar;charset=utf-8' }),
      `cattery-reminders-${new Date().toISOString().slice(0, 10)}.ics`
    );
    notify(
      isEn
        ? `Exported ${reminderEvents.length} reminders (.ics) — open the file to add alarms to your Phone Calendar!`
        : `ส่งออกการแจ้งเตือน ${reminderEvents.length} รายการ (.ics) แล้ว — แตะเปิดไฟล์เพื่อเพิ่มลงปฏิทินมือถือได้เลย!`
    );
  };

  const handleForceRefreshApp = async () => {
    setUpdatingApp(true);
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // ignore cache cleanup errors
    } finally {
      const nextUrl = `${window.location.origin}${window.location.pathname}?v=${Date.now()}`;
      window.location.replace(nextUrl);
    }
  };

  const handleEnableDeviceBiometric = async () => {
    setBiometricBusy(true);
    try {
      const credentialId = await registerDeviceBiometric(state.userName);
      onUpdatePrivacy({
        biometricEnabled: true,
        biometricCredentialId: credentialId,
      });
      notify('เปิดใช้งานล็อกด้วยใบหน้า / ลายนิ้วมือ / รหัสเครื่องแล้ว');
    } catch (err: any) {
      notify(err?.message || 'ไม่สามารถเปิดใช้ระบบปลดล็อกของเครื่องได้');
    } finally {
      setBiometricBusy(false);
    }
  };

  const handleEnablePin = async () => {
    if (newPin.length < 4 || newPin.length > 6 || !/^\d+$/.test(newPin)) {
      notify('กรุณาตั้งรหัส PIN เป็นตัวเลข 4-6 หลัก');
      return;
    }
    const pinHash = await hashPin(newPin);
    onUpdatePrivacy({ pinEnabled: true, pinHash });
    setNewPin('');
    notify('บันทึกรหัส PIN สำรองแล้ว');
  };

  // Standard Portable Data Exports
  const handleExportPlainJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    triggerDownload(blob, `cattery-journal-export-${new Date().toISOString().slice(0, 10)}.json`);
    notify(isEn ? 'Exported full JSON data file.' : 'ส่งออกไฟล์ข้อมูล JSON ทั้งหมดเรียบร้อยแล้ว');
  };

  const handleExportCsv = () => {
    const lines: string[] = [];
    lines.push(['Section', 'Date', 'Type/Dimension', 'Title/Topic', 'Detail/Amount', 'Status/Notes'].join(','));

    state.goals.forEach((g) => {
      lines.push(
        [
          'Goal',
          g.targetDate,
          g.dimension,
          g.title,
          `${g.currentProgress}/${g.totalTarget} ${g.unit}`,
          g.actionPlanTitle,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    });

    state.bujoEntries.forEach((e) => {
      lines.push(
        [
          'Note/BuJo',
          e.date,
          `${e.type} (${e.folder || 'หน้าหลัก'})`,
          e.topic,
          e.content,
          `${e.status}${e.reminderEnabled ? ` · เตือน ${e.reminderDate || e.date} ${e.reminderTime || '09:00'}` : ''}`,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    });

    state.transactions.forEach((tx) => {
      lines.push(
        [
          'Finance',
          tx.date,
          tx.type,
          tx.category,
          tx.amount,
          tx.note,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    });

    Object.values(state.dailyLogs).forEach((log) => {
      if (log.moodScore || log.sleepHours) {
        lines.push(
          [
            'Mood/Sleep',
            log.date,
            `Mood ${log.moodScore || '-'}/5`,
            log.moodTags.join(' / '),
            `Sleep ${log.sleepHours || '-'}h`,
            log.moodReason || log.bedtimeStory || '',
          ]
            .map(escapeCsvCell)
            .join(',')
        );
      }
    });

    const csvContent = `\uFEFF${lines.join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    triggerDownload(blob, `cattery-journal-report-${new Date().toISOString().slice(0, 10)}.csv`);
    notify(isEn ? 'Exported CSV spreadsheet file.' : 'ส่งออกไฟล์ตาราง CSV (เปิดใน Excel ได้ทันที) แล้ว');
  };

  const handleExportMarkdown = () => {
    const md: string[] = [];
    md.push(`# Cattery Journal - Daily Trackers Export (${new Date().toISOString().slice(0, 10)})\n`);

    md.push(`## Goals (${state.goals.length})`);
    state.goals.forEach((g) => {
      const pct = Math.min(100, Math.round((g.currentProgress / Math.max(1, g.totalTarget)) * 100));
      md.push(`- **${g.title}** [${g.dimension}] — ${g.currentProgress}/${g.totalTarget} ${g.unit} (${pct}%)`);
    });

    md.push(`\n## Companion Cats (${state.cats.length})`);
    state.cats.forEach((c) => {
      md.push(`- **${c.name}** (${c.coat}) — Unlocked: ${c.unlocked ? 'Yes' : 'Mystery'}, XP: ${c.xp}`);
    });

    md.push(`\n## Notes & Bullet Journal (${state.bujoEntries.length})`);
    const byFolder = new Map<string, typeof state.bujoEntries>();
    state.bujoEntries.forEach((e) => {
      const folder = e.folder || 'หน้าหลัก';
      const arr = byFolder.get(folder) || [];
      arr.push(e);
      byFolder.set(folder, arr);
    });
    byFolder.forEach((items, folder) => {
      md.push(`\n### Folder: ${folder}`);
      items.forEach((e) => {
        const mark = e.status === 'done' ? 'x' : ' ';
        const reminder = e.reminderEnabled
          ? ` _(Reminder: ${e.reminderDate || e.date} ${e.reminderTime || '09:00'})_`
          : '';
        md.push(`- [${mark}] **${e.date}** [${e.topic}] ${e.content}${reminder}`);
      });
    });

    const blob = new Blob([md.join('\n')], { type: 'text/markdown;charset=utf-8' });
    triggerDownload(blob, `cattery-journal-notes-${new Date().toISOString().slice(0, 10)}.md`);
    notify(isEn ? 'Exported Markdown notes (.md).' : 'ส่งออกไฟล์สมุดบันทึก Markdown (.md) แล้ว');
  };

  const handleExportEncrypted = async () => {
    if (backupPass.length < 4) {
      notify('กรุณาตั้งรหัสผ่านสำหรับเข้ารหัสไฟล์อย่างน้อย 4 ตัวอักษร');
      return;
    }
    const encrypted = await encryptBackupPayload(JSON.stringify(state), backupPass);
    const blob = new Blob([encrypted], { type: 'application/json' });
    triggerDownload(blob, `cattery-journal-encrypted-backup-${new Date().toISOString().slice(0, 10)}.json`);
    notify('ส่งออกไฟล์สำรองข้อมูลแบบเข้ารหัส AES-GCM แล้ว');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      const rawJson = JSON.parse(content);
      // Detect plain AppState JSON vs encrypted envelope
      if (rawJson && typeof rawJson === 'object' && Array.isArray(rawJson.goals)) {
        onRestoreState(rawJson as AppState);
        notify(isEn ? 'Restored data from JSON file.' : 'กู้คืนข้อมูลจากไฟล์ JSON เรียบร้อยแล้ว');
        return;
      }
      if (backupPass.length < 4) {
        notify('ไฟล์นี้ถูกเข้ารหัส กรุณาใส่รหัสผ่านด้านบนก่อนนำเข้า');
        return;
      }
      const plain = await decryptBackupPayload(content, backupPass);
      const parsed = JSON.parse(plain) as AppState;
      onRestoreState(parsed);
      notify('กู้คืนข้อมูลจากไฟล์เข้ารหัสเรียบร้อยแล้ว');
    } catch {
      notify('รหัสผ่านไม่ถูกต้องหรือไฟล์สำรองเสียหาย');
    }
  };

  const hasAnyLock =
    (state.privacy.biometricEnabled && state.privacy.biometricCredentialId) ||
    (state.privacy.pinEnabled && state.privacy.pinHash);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.settingsTitle}
    >
      <div className="w-full max-w-xl bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 max-h-[90vh] flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto mt-3" />

        <div className="px-6 py-4 border-b border-black/8 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#2F6B4F] dark:text-[#7AC49D]" />
            <h2 className="text-base font-semibold">{t.settingsTitle}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดการตั้งค่า"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Settings Navigation Tabs */}
        <div className="px-6 pt-3 pb-2 border-b border-black/6 dark:border-white/8 flex gap-1.5 overflow-x-auto">
          {(
            [
              {
                id: 'general' as SettingsTab,
                label: isEn ? 'Language & Theme' : 'ภาษาและธีมสี',
                icon: Palette,
              },
              {
                id: 'dashboard' as SettingsTab,
                label: isEn ? 'Dashboard Layout' : 'จัดการหน้า Dashboard',
                icon: LayoutGrid,
              },
              {
                id: 'data' as SettingsTab,
                label: isEn ? 'Export & Security' : 'ส่งออกข้อมูล & ล็อกแอป',
                icon: Download,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-[#2F6B4F] text-white'
                    : 'bg-[#FAF8F4] dark:bg-white/5 text-[#5E6B63] dark:text-[#98A69D]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {statusMsg && (
            <div className="p-3 rounded-2xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] text-xs sm:text-sm font-medium leading-relaxed">
              {statusMsg}
            </div>
          )}

          {/* TAB 1: LANGUAGE, APPEARANCE, ACCENT COLOR THEME & NOTIFICATIONS */}
          {activeTab === 'general' && (
            <div className="space-y-5">
              {/* Language Picker */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <Globe className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                  <span>{isEn ? 'App Language' : 'ภาษาของแอป (Language)'}</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { id: 'th' as AppLanguage, label: 'ภาษาไทย (TH)', sub: 'ค่าเริ่มต้น' },
                    { id: 'en' as AppLanguage, label: 'English (EN)', sub: 'International' },
                  ].map((opt) => {
                    const active = state.language === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSetLanguage(opt.id)}
                        className={`min-h-[48px] px-4 rounded-2xl border text-left flex items-center justify-between transition-colors ${
                          active
                            ? 'border-[#2F6B4F] bg-[#2F6B4F]/10'
                            : 'border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/5'
                        }`}
                      >
                        <div>
                          <div className="text-sm font-semibold">{opt.label}</div>
                          <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                            {opt.sub}
                          </div>
                        </div>
                        {active && <Check className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <hr className="border-black/8 dark:border-white/10" />

              {/* Light / Dark Switch */}
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium">
                    {isEn ? 'Light / Dark Appearance' : 'โหมดแสงสว่าง / กลางคืน'}
                  </div>
                  <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn
                      ? 'Switch between crisp daylight and comfortable night journaling.'
                      : 'โหมดกลางคืนช่วยถนอมสายตาเวลาจดบันทึกก่อนนอน'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="min-h-[44px] px-4 rounded-xl border border-black/12 dark:border-white/15 text-sm font-medium flex items-center gap-2 shrink-0"
                >
                  {state.theme === 'dark' ? (
                    <>
                      <Sun className="w-4 h-4" />
                      <span>{isEn ? 'Light Mode' : 'โหมดสว่าง'}</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-4 h-4" />
                      <span>{isEn ? 'Dark Mode' : 'โหมดมืด'}</span>
                    </>
                  )}
                </button>
              </div>

              <hr className="border-black/8 dark:border-white/10" />

              {/* Color Accent Theme Picker */}
              <div className="space-y-2.5">
                <div>
                  <div className="text-sm font-medium">
                    {isEn ? 'App Accent Color Theme' : 'เลือกธีมสีสำหรับแอป'}
                  </div>
                  <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn
                      ? 'Customize button highlights, active indicators, and progress accents.'
                      : 'เปลี่ยนโทนสีหลักของปุ่ม แถบความคืบหน้า และสถานะต่างๆ ทั่วทั้งแอป'}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ACCENT_THEMES.map((themeItem) => {
                    const active = state.accentTheme === themeItem.id;
                    return (
                      <button
                        key={themeItem.id}
                        type="button"
                        onClick={() => onSetAccentTheme(themeItem.id)}
                        className={`min-h-[44px] px-3.5 rounded-2xl border flex items-center justify-between gap-2 transition-all ${
                          active
                            ? 'border-[#1A2620] dark:border-white bg-[#FAF8F4] dark:bg-white/10'
                            : 'border-black/10 dark:border-white/15 hover:border-black/25'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-5 h-5 rounded-full shrink-0 border border-black/15"
                            style={{ backgroundColor: themeItem.hex }}
                          />
                          <span className="text-xs font-medium truncate">
                            {isEn ? themeItem.labelEn : themeItem.labelTh}
                          </span>
                        </div>
                        {active && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <hr className="border-black/8 dark:border-white/10" />

              {/* Scheduled Notification Permission & In-App Chime / ICS Export */}
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium flex items-center gap-1.5">
                      <Bell className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                      <span>{isEn ? 'Scheduled Note Notifications' : 'การแจ้งเตือนเมื่อถึงกำหนดบันทึก'}</span>
                    </div>
                    <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed">
                      {notifPermission === 'granted'
                        ? isEn
                          ? 'System + In-App chime & vibration alerts are active.'
                          : 'เปิดแจ้งเตือนระบบ + เสียงกระดิ่งและสั่นภายในแอปแล้ว'
                        : isEn
                        ? 'In-App alerts (banner + chime + vibration) work automatically. Tap Test Alert or export reminders to Phone Calendar (.ics) for APK background alarms.'
                        : 'แถบเตือน + เสียง + สั่นในแอปทำงานอัตโนมัติ (ใน APK แนะนำกดทดสอบเสียง หรือส่งออก .ics ลงปฏิทินมือถือเพื่อรับเตือนตอนปิดแอป)'}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleRequestBrowserNotifications}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium shrink-0"
                  >
                    {notifPermission === 'granted'
                      ? isEn
                        ? 'Test Sound & Alert'
                        : 'ทดสอบเสียงแจ้งเตือน'
                      : isEn
                      ? 'Enable / Test Alerts'
                      : 'เปิด / ทดสอบแจ้งเตือน'}
                  </button>
                  <button
                    type="button"
                    onClick={handleExportRemindersToIcs}
                    className="min-h-[40px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium hover:border-[#2F6B4F] inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                    <span>
                      {isEn ? 'Export Reminders to Calendar (.ics)' : 'ส่งออกการเตือนลงปฏิทินมือถือ (.ics)'}
                    </span>
                  </button>
                </div>
              </div>

              {onOpenTutorial && (
                <>
                  <hr className="border-black/8 dark:border-white/10" />
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium flex items-center gap-1.5">
                        <HelpCircle className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                        <span>
                          {isEn ? 'App Guide & Tutorial' : 'คู่มือแนะนำการใช้งานครั้งแรก'}
                        </span>
                      </div>
                      <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                        {isEn
                          ? 'Review goals, smart journal, shopping list, and cat house tips anytime.'
                          : 'เปิดดูคำแนะนำการใช้งานเป้าหมาย สมุดบันทึก รายการซื้อของ และบ้านแมวได้ทุกเมื่อ'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenTutorial();
                      }}
                      className="min-h-[42px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium hover:border-[#2F6B4F] shrink-0"
                    >
                      {isEn ? 'Open Guide' : 'เปิดคู่มือ'}
                    </button>
                  </div>
                </>
              )}

              <hr className="border-black/8 dark:border-white/10" />

              {/* Install App (PWA) & Package Android APK */}
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium flex items-center gap-1.5">
                      <Smartphone className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                      <span>
                        {isEn
                          ? 'Install on Android / Build Android APK'
                          : 'ติดตั้งลงมือถือ Android / ทำไฟล์ .APK'}
                      </span>
                    </div>
                    <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed">
                      {isEn
                        ? 'This app is a full offline-capable PWA. Install it directly from Chrome on Android, or wrap the Shared URL into a signed Android .apk with PWABuilder.'
                        : 'แอปรองรับการติดตั้งแบบ PWA เต็มรูปแบบ (ใช้งานออฟไลน์เต็มจอเหมือนแอปจริง) ติดตั้งผ่าน Chrome บน Android ได้ทันที หรือนำลิงก์ไปสร้างไฟล์ .APK ฟรีผ่าน PWABuilder'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <PWAInstallButton language={state.language} alwaysShowGuide />
                  <button
                    type="button"
                    onClick={() => {
                      const sharedUrl =
                        'https://ais-pre-bf7wir6woveuibk4pfqq76-473011302507.asia-east1.run.app';
                      navigator.clipboard?.writeText(sharedUrl).then(
                        () =>
                          notify(
                            isEn
                              ? 'Copied App URL! Paste it into pwabuilder.com to generate an Android .apk.'
                              : 'คัดลอกลิงก์แอปแล้ว! นำไปวางที่ pwabuilder.com เพื่อสร้างไฟล์ Android .APK ได้เลย'
                          ),
                        () =>
                          notify(
                            isEn
                              ? `App URL: ${sharedUrl}`
                              : `ลิงก์แอป: ${sharedUrl}`
                          )
                      );
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium hover:border-[#2F6B4F] inline-flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                    <span>
                      {isEn ? 'Copy URL for PWABuilder (.APK)' : 'คัดลอกลิงก์ทำไฟล์ .APK (PWABuilder)'}
                    </span>
                  </button>
                </div>

                <div className="p-3 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 text-[11px] text-[#5E6B63] dark:text-[#98A69D] space-y-1 leading-relaxed">
                  <div className="font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                    {isEn ? 'How to create an Android .APK in 3 steps:' : 'วิธีสร้างไฟล์ติดตั้ง Android (.APK) ใน 3 ขั้นตอน:'}
                  </div>
                  <ol className="list-decimal list-inside space-y-0.5">
                    <li>
                      {isEn
                        ? 'Tap "Copy URL for PWABuilder" above.'
                        : 'กดปุ่ม "คัดลอกลิงก์ทำไฟล์ .APK" ด้านบน'}
                    </li>
                    <li>
                      {isEn
                        ? 'Visit pwabuilder.com, paste the URL, and click "Package For Stores" → "Android".'
                        : 'เปิดเว็บ pwabuilder.com วางลิงก์แอป แล้วกด Package For Stores → เลือก Android'}
                    </li>
                    <li>
                      {isEn
                        ? 'Download the generated .apk package and install on your Android phone.'
                        : 'ดาวน์โหลดไฟล์ .APK ที่สร้างเสร็จลงเครื่อง Android เพื่อติดตั้งได้ทันที'}
                    </li>
                  </ol>
                </div>
              </div>

              <hr className="border-black/8 dark:border-white/10" />

              {/* Credits & Version Card */}
              <div className="p-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 space-y-3">
                <div className="flex items-center gap-3.5">
                  <img
                    src={SISTER_AVATAR_URL}
                    alt="Saturday Sister"
                    className="w-14 h-14 rounded-2xl object-cover border border-black/10 dark:border-white/15 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] flex items-center gap-1">
                      <Heart className="w-3 h-3 fill-current" />
                      <span>{isEn ? 'Credits' : 'เครดิตผู้จัดทำ'}</span>
                    </div>
                    <div className="text-sm font-semibold mt-0.5">
                      {isEn ? 'Created by Saturday Sister' : 'จัดทำโดย Saturday Sister'}
                    </div>
                    <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                      Cattery Journal - Daily Trackers · v{APP_VERSION}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={updatingApp}
                  onClick={handleForceRefreshApp}
                  className="w-full min-h-[38px] px-3 rounded-xl border border-black/10 dark:border-white/15 text-xs font-medium hover:border-[#2F6B4F] flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] ${updatingApp ? 'animate-spin' : ''}`} />
                  <span>
                    {updatingApp
                      ? isEn
                        ? 'Refreshing latest version...'
                        : 'กำลังอัปเดตเวอร์ชันล่าสุด...'
                      : isEn
                      ? 'Check for Updates & Clear Cache'
                      : 'เช็กอัปเดตเวอร์ชันล่าสุด / ล้างแคช'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: DASHBOARD WIDGET MANAGEMENT */}
          {activeTab === 'dashboard' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold">
                    {isEn ? 'Customize Dashboard Reports' : 'จัดลำดับและเปิด-ปิดมุมมองหน้า Dashboard'}
                  </h3>
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn
                      ? 'Reorder sections or hide cards you do not need.'
                      : 'กดลูกศรขึ้น-ลงเพื่อจัดลำดับรายงาน หรือแตะไอคอนตาเพื่อเปิด/ปิดแต่ละการ์ด'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onResetDashboardConfig();
                    notify(isEn ? 'Reset to default layout.' : 'คืนค่าลำดับ Dashboard เริ่มต้นแล้ว');
                  }}
                  className="min-h-[36px] px-3 rounded-xl border border-black/10 dark:border-white/15 text-xs font-medium flex items-center gap-1 shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Reset' : 'ค่าเริ่มต้น'}</span>
                </button>
              </div>

              <div className="space-y-2">
                {state.dashboardConfig.map((widget, idx) => {
                  const meta = WIDGET_LABELS[widget.id];
                  return (
                    <div
                      key={widget.id}
                      className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-opacity ${
                        widget.visible
                          ? 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12'
                          : 'bg-black/[0.02] dark:bg-white/[0.02] border-black/6 dark:border-white/8 opacity-65'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs sm:text-sm font-semibold truncate">
                          {idx + 1}. {isEn ? meta.en : meta.th}
                        </div>
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate">
                          {isEn ? meta.descEn : meta.descTh}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onMoveDashboardWidget(widget.id, 'up')}
                          aria-label="เลื่อนขึ้น"
                          className="min-h-[36px] min-w-[36px] rounded-xl border border-black/10 dark:border-white/15 flex items-center justify-center disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === state.dashboardConfig.length - 1}
                          onClick={() => onMoveDashboardWidget(widget.id, 'down')}
                          aria-label="เลื่อนลง"
                          className="min-h-[36px] min-w-[36px] rounded-xl border border-black/10 dark:border-white/15 flex items-center justify-center disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleDashboardWidget(widget.id)}
                          aria-label={widget.visible ? 'ซ่อนมุมมอง' : 'แสดงมุมมอง'}
                          className={`min-h-[36px] px-2.5 rounded-xl text-xs font-medium flex items-center gap-1 transition-colors ${
                            widget.visible
                              ? 'bg-[#2F6B4F] text-white'
                              : 'border border-black/12 dark:border-white/15 text-[#5E6B63]'
                          }`}
                        >
                          {widget.visible ? (
                            <Eye className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5" />
                          )}
                          <span>{widget.visible ? (isEn ? 'On' : 'แสดง') : isEn ? 'Off' : 'ซ่อน'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: DATA EXPORT, PRIVACY & LOCK */}
          {activeTab === 'data' && (
            <div className="space-y-5">
              {/* Multi-Format Data Export */}
              <div className="space-y-2.5">
                <div>
                  <div className="text-sm font-medium">
                    {isEn ? 'Export Your Data' : 'ส่งออกข้อมูลส่วนตัว (Export Data)'}
                  </div>
                  <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn
                      ? 'Download your goals, notes, trackers, and finance logs in open formats.'
                      : 'เลือกดาวน์โหลดข้อมูลเป้าหมาย บันทึกประจำวัน อารมณ์ และการเงินไปใช้งานต่อได้ทันที'}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={handleExportPlainJson}
                    className="min-h-[44px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-[#25573F]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isEn ? 'JSON (Full)' : 'JSON (ทั้งหมด)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="min-h-[44px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-[#2F6B4F]" />
                    <span>CSV (Excel)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportMarkdown}
                    className="min-h-[44px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#2F6B4F]" />
                    <span>Markdown (.md)</span>
                  </button>
                </div>
              </div>

              <hr className="border-black/8 dark:border-white/10" />

              {/* Encrypted Backup & Restore */}
              <div className="space-y-2.5">
                <div>
                  <div className="text-sm font-medium">
                    {isEn ? 'Encrypted Backup & Restore (AES-GCM)' : 'สำรองข้อมูลแบบเข้ารหัส & กู้คืนข้อมูล'}
                  </div>
                  <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn
                      ? 'Your journal data is stored 100% locally on your device.'
                      : 'ข้อมูลส่วนตัวและความฝันของคุณเก็บอยู่ในเครื่อง 100%'}
                  </div>
                </div>
                <input
                  type="password"
                  value={backupPass}
                  onChange={(e) => setBackupPass(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Passphrase for encrypted backup/restore (min 4 chars)'
                      : 'รหัสผ่านสำหรับเข้ารหัส/ถอดรหัสไฟล์สำรอง (สำหรับไฟล์เข้ารหัส)'
                  }
                  className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3.5 text-sm"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleExportEncrypted}
                    className="min-h-[44px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs sm:text-sm font-medium flex items-center justify-center gap-2"
                  >
                    <Lock className="w-4 h-4" />
                    <span>{isEn ? 'Export Encrypted' : 'ส่งออกไฟล์เข้ารหัส'}</span>
                  </button>
                  <label className="min-h-[44px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs sm:text-sm font-medium flex items-center justify-center gap-2 cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>{isEn ? 'Import / Restore' : 'นำเข้า / กู้คืน (.json)'}</span>
                    <input
                      type="file"
                      accept=".json"
                      onChange={handleImportBackup}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <hr className="border-black/8 dark:border-white/10" />

              {/* Hide Financial Amounts */}
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium">
                    {isEn ? 'Auto-Hide Financial Amounts' : 'ซ่อนตัวเลขทางการเงินอัตโนมัติ'}
                  </div>
                  <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn
                      ? 'Mask savings, income, and expense amounts on screen.'
                      : 'ป้องกันคนรอบข้างมองเห็นยอดเงินออมและรายรับ-รายจ่าย'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePrivacy({
                      hideFinancialAmounts: !state.privacy.hideFinancialAmounts,
                    })
                  }
                  className={`min-h-[44px] px-4 rounded-xl text-sm font-medium flex items-center gap-2 ${
                    state.privacy.hideFinancialAmounts
                      ? 'bg-[#2F6B4F] text-white'
                      : 'border border-black/12 dark:border-white/15'
                  }`}
                >
                  <EyeOff className="w-4 h-4" />
                  <span>
                    {state.privacy.hideFinancialAmounts
                      ? isEn
                        ? 'Hidden'
                        : 'กำลังซ่อน'
                      : isEn
                      ? 'Visible'
                      : 'แสดงปกติ'}
                  </span>
                </button>
              </div>

              <hr className="border-black/8 dark:border-white/10" />

              {/* Device Biometric / Passcode Lock */}
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium flex items-center gap-1.5">
                      <ScanFace className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                      <span>
                        {isEn
                          ? 'Device Lock (Face ID / Fingerprint / Passcode)'
                          : 'ล็อกแอปด้วยระบบปลดล็อกเครื่อง (Face ID / ลายนิ้วมือ / รหัสเครื่อง)'}
                      </span>
                    </div>
                    <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed">
                      {isEn
                        ? 'Uses your device authentication via WebAuthn.'
                        : 'ใช้วิธีปลดล็อกตามการตั้งค่าของมือถือหรือแท็บเล็ตของคุณผ่านมาตรฐาน WebAuthn'}
                    </p>
                  </div>
                  {state.privacy.biometricEnabled && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdatePrivacy({
                          biometricEnabled: false,
                          biometricCredentialId: undefined,
                        });
                        notify(isEn ? 'Device lock disabled.' : 'ปิดการล็อกด้วยระบบเครื่องแล้ว');
                      }}
                      className="min-h-[38px] px-3 rounded-xl text-xs text-rose-600 border border-rose-500/30 shrink-0"
                    >
                      {isEn ? 'Disable' : 'ปิดใช้งาน'}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={biometricBusy}
                    onClick={handleEnableDeviceBiometric}
                    className="min-h-[44px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs sm:text-sm font-medium flex items-center gap-2 hover:bg-[#25573F] disabled:opacity-60"
                  >
                    <Fingerprint className="w-4 h-4" />
                    <span>
                      {biometricBusy
                        ? isEn
                          ? 'Connecting to device...'
                          : 'กำลังเชื่อมต่อกับอุปกรณ์...'
                        : state.privacy.biometricEnabled
                        ? isEn
                          ? 'Re-register Face ID / Fingerprint'
                          : 'ลงทะเบียน Face ID / ลายนิ้วมือใหม่'
                        : isEn
                        ? 'Enable Face ID / Fingerprint'
                        : 'เปิดใช้ปลดล็อกด้วยใบหน้า / ลายนิ้วมือ'}
                    </span>
                  </button>

                  {hasAnyLock && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onLockNow();
                      }}
                      className="min-h-[44px] px-4 rounded-xl border border-black/12 dark:border-white/15 text-xs sm:text-sm font-medium flex items-center gap-1.5"
                    >
                      <Lock className="w-4 h-4" />
                      <span>{isEn ? 'Lock Now' : 'ล็อกหน้าจอทันที'}</span>
                    </button>
                  )}
                </div>

                {biometricSupported === false && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                    {biometricInWebView
                      ? isEn
                        ? 'Android WebView APKs (e.g. freewebtoapk) restrict WebAuthn fingerprint hardware access. Use the 4–6 digit App PIN Lock below (works 100% offline in APK), or install via Chrome (PWA) for native Fingerprint Unlock.'
                        : 'หมายเหตุ (APK WebView): แอป APK ที่สร้างจาก WebView (เช่น freewebtoapk) ถูกระบบ Android จำกัดสิทธิ์ไม่ให้เรียกเซ็นเซอร์ลายนิ้วมือผ่าน WebAuthn — แนะนำให้ตั้ง "รหัส PIN 4–6 หลัก" ด้านล่าง (ใช้งานได้ 100% ใน APK) หรือติดตั้งแอปผ่าน Chrome (PWA) เพื่อใช้สแกนลายนิ้วมือได้เต็มระบบค่ะ'
                      : isEn
                      ? 'Note: Device biometric authentication is not available in this browser. You can set a 4–6 digit App PIN below.'
                      : 'หมายเหตุ: เบราว์เซอร์นี้ยังไม่เปิดใช้ระบบยืนยันตัวตนของเครื่อง คุณสามารถตั้งรหัส PIN 4–6 หลักด้านล่างได้ทันที'}
                  </div>
                )}

                {/* App PIN Lock (Primary for APK WebView & Backup for Biometric) */}
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                      {isEn
                        ? 'App PIN Lock (4–6 digits · Works in APK)'
                        : 'รหัส PIN ล็อกแอป (4–6 หลัก · ใช้งานได้ทุกเครื่องรวมถึง APK)'}
                    </div>
                    {state.privacy.pinEnabled && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdatePrivacy({ pinEnabled: false, pinHash: undefined });
                          notify(isEn ? 'Backup PIN disabled.' : 'ปิดรหัส PIN สำรองแล้ว');
                        }}
                        className="text-xs text-rose-600"
                      >
                        {isEn ? 'Disable PIN' : 'ปิด PIN'}
                      </button>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value)}
                      placeholder={
                        isEn ? 'Enter 4–6 digit backup PIN' : 'ตั้งรหัส PIN สำรอง 4-6 หลัก'
                      }
                      className="flex-1 min-h-[42px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-3.5 text-sm font-mono-num"
                    />
                    <button
                      type="button"
                      onClick={handleEnablePin}
                      className="min-h-[42px] px-4 rounded-xl bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714] text-xs font-medium shrink-0"
                    >
                      {state.privacy.pinEnabled
                        ? isEn
                          ? 'Change PIN'
                          : 'เปลี่ยน PIN'
                        : isEn
                        ? 'Set PIN'
                        : 'ตั้ง PIN'}
                    </button>
                  </div>
                </div>
              </div>

              <hr className="border-black/8 dark:border-white/10" />

              {/* Reset */}
              <div className="space-y-2">
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="min-h-[42px] px-4 rounded-xl text-xs sm:text-sm text-rose-600 dark:text-rose-400 border border-rose-500/30 flex items-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>{isEn ? 'Reset All Data' : 'ล้างข้อมูลเริ่มต้นใหม่ทั้งหมด'}</span>
                  </button>
                ) : (
                  <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-3">
                    <p className="text-sm font-medium text-rose-700 dark:text-rose-300">
                      {isEn
                        ? 'Erase ALL goals, cats, notes, to-dos, shopping items, and finance logs? This starts completely fresh (0 items) and cannot be undone.'
                        : 'ยืนยันการล้างข้อมูลทั้งหมด? ระบบจะลบเป้าหมาย น้องแมว บันทึก To-Do รายการซื้อของ และรายรับ-รายจ่ายออกทั้งหมดให้เป็นหน้าว่าง (0 รายการ) และไม่สามารถกู้คืนได้'}
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onResetAll();
                          setConfirmReset(false);
                          notify(
                            isEn
                              ? 'All data erased cleanly! You now have a fresh blank journal.'
                              : 'ล้างข้อมูลทั้งหมดเกลี้ยงเรียบร้อยแล้ว เริ่มต้นใหม่จาก 0 ได้เลยค่ะ'
                          );
                        }}
                        className="min-h-[40px] px-4 rounded-xl bg-rose-600 text-white text-xs font-medium"
                      >
                        {isEn ? 'Confirm Reset' : 'ยืนยันล้างข้อมูล'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="min-h-[40px] px-4 rounded-xl border border-black/15 text-xs"
                      >
                        {isEn ? 'Cancel' : 'ยกเลิก'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
