import { Capacitor } from '@capacitor/core';
import {
  LocalNotifications,
  type LocalNotificationSchema,
} from '@capacitor/local-notifications';
import type {
  AppLanguage,
  BuJoEntry,
  CalendarEventItem,
  Goal,
  PwaReminderSettings,
} from '../types/journal';
import {
  formatRecurrenceBadge,
  formatRemindBeforeLabel,
  getUpcomingNotificationOccurrences,
} from '../utils/recurrence';

export type PhoneNotificationPermission = 'granted' | 'denied' | 'prompt' | 'unsupported';

const ANDROID_CHANNEL_ID = 'cattery-daily-reminders';

// Stable notification ID ranges so rescheduling never collides
const ID_MORNING_TAROT = 1001;
const ID_CAT_FEEDING = 1002;
const ID_EVENING_SUMMARY = 1003;
const ID_GOAL_BASE = 2000;
const ID_NOTE_REMINDER_BASE = 3000;
const ID_CALENDAR_EVENT_BASE = 4000;
const ID_TEST_NOTIFICATION = 9999;

export function isNativePhoneNotificationsSupported(): boolean {
  return Capacitor.isNativePlatform();
}

function parseHourMinute(hhmm: string | undefined, fallbackHour: number, fallbackMin: number): {
  hour: number;
  minute: number;
} {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm.trim())) {
    return { hour: fallbackHour, minute: fallbackMin };
  }
  const [h, m] = hhmm.trim().split(':').map(Number);
  return {
    hour: Number.isFinite(h) ? Math.min(23, Math.max(0, h)) : fallbackHour,
    minute: Number.isFinite(m) ? Math.min(59, Math.max(0, m)) : fallbackMin,
  };
}

async function ensureAndroidNotificationChannel(language: AppLanguage): Promise<void> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
  try {
    await LocalNotifications.createChannel({
      id: ANDROID_CHANNEL_ID,
      name: language === 'en' ? 'Cattery Journal Reminders' : 'การแจ้งเตือน Cattery Journal',
      description:
        language === 'en'
          ? 'Daily routines, companion cat feeding, evening goal recaps, and calendar appointments'
          : 'แจ้งเตือนรับวันใหม่ ป้อนอาหารน้องแมว สรุปเป้าหมายช่วงค่ำ และนัดหมายสำคัญ',
      importance: 4,
      visibility: 1,
      vibration: true,
    });
  } catch {
    // Channel may already exist or platform ignores createChannel
  }
}

export async function checkPhoneNotificationPermission(): Promise<PhoneNotificationPermission> {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await LocalNotifications.checkPermissions();
      if (res.display === 'granted') return 'granted';
      if (res.display === 'denied') return 'denied';
      return 'prompt';
    } catch {
      return 'unsupported';
    }
  }
  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return 'prompt';
}

export async function requestPhoneNotificationPermission(): Promise<PhoneNotificationPermission> {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await LocalNotifications.requestPermissions();
      if (res.display === 'granted') return 'granted';
      if (res.display === 'denied') return 'denied';
      return 'prompt';
    } catch {
      return 'unsupported';
    }
  }
  if (typeof Notification === 'undefined') return 'unsupported';
  try {
    const perm = await Notification.requestPermission();
    if (perm === 'granted') return 'granted';
    if (perm === 'denied') return 'denied';
    return 'prompt';
  } catch {
    return 'unsupported';
  }
}

export async function cancelAllScheduledPhoneNotifications(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications && pending.notifications.length > 0) {
      await LocalNotifications.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id })),
      });
    }
  } catch {
    // Ignore cancel errors on unsupported shells
  }
}

export interface SyncPhoneNotificationsInput {
  enabled: boolean;
  pwaReminderSettings?: PwaReminderSettings;
  goals: Goal[];
  bujoEntries: BuJoEntry[];
  calendarEvents: CalendarEventItem[];
  language: AppLanguage;
}

export async function syncScheduledPhoneNotifications(
  input: SyncPhoneNotificationsInput
): Promise<{ scheduledCount: number; mode: 'native' | 'web' | 'off' }> {
  const { enabled, pwaReminderSettings, goals, bujoEntries, calendarEvents, language } = input;
  const isEn = language === 'en';

  if (!enabled) {
    await cancelAllScheduledPhoneNotifications();
    return { scheduledCount: 0, mode: 'off' };
  }

  if (!Capacitor.isNativePlatform()) {
    // Web/PWA relies on the in-app + Service Worker notification loop
    return { scheduledCount: 0, mode: 'web' };
  }

  try {
    const perm = await checkPhoneNotificationPermission();
    if (perm !== 'granted') {
      return { scheduledCount: 0, mode: 'native' };
    }

    await ensureAndroidNotificationChannel(language);
    await cancelAllScheduledPhoneNotifications();

    const cfg: PwaReminderSettings = {
      catFeedingEnabled: pwaReminderSettings?.catFeedingEnabled ?? true,
      catFeedingTime: pwaReminderSettings?.catFeedingTime ?? '12:00',
      dailyTarotEnabled: pwaReminderSettings?.dailyTarotEnabled ?? true,
      dailyTarotTime: pwaReminderSettings?.dailyTarotTime ?? '08:30',
      eveningSummaryEnabled: pwaReminderSettings?.eveningSummaryEnabled ?? true,
      eveningSummaryTime: pwaReminderSettings?.eveningSummaryTime ?? '20:30',
    };

    const notifications: LocalNotificationSchema[] = [];
    const channelId = Capacitor.getPlatform() === 'android' ? ANDROID_CHANNEL_ID : undefined;

    // 1. Morning New Day & Daily Tarot reminder
    if (cfg.dailyTarotEnabled) {
      const { hour, minute } = parseHourMinute(cfg.dailyTarotTime, 8, 30);
      notifications.push({
        id: ID_MORNING_TAROT,
        title: isEn ? '☀️ Good Morning! New Day & Tarot' : '☀️ อรุณสวัสดิ์! รับวันใหม่และเปิดไพ่ประจำวัน',
        body: isEn
          ? 'Set your top 3 priorities and draw today’s tarot guidance with your cats.'
          : 'แวะตั้ง 3 เป้าหมายสำคัญวันนี้ และเปิดไพ่ทาโรต์ประจำวันกับพี่สาวกันนะ 🔮',
        channelId,
        schedule: {
          on: { hour, minute },
          repeats: true,
          allowWhileIdle: true,
        },
      });
    }

    // 2. Companion Cat Feeding reminder
    if (cfg.catFeedingEnabled) {
      const { hour, minute } = parseHourMinute(cfg.catFeedingTime, 12, 0);
      notifications.push({
        id: ID_CAT_FEEDING,
        title: isEn ? '🐟 Cat Feeding & Care Time!' : '🐟 ได้เวลาเช็กอาหารน้องแมวแล้ว!',
        body: isEn
          ? 'Drop by your Cat House to pet and feed your companion cats.'
          : 'แวะเข้าไปลูบหัวและป้อนอาหารให้น้องแมวในบ้านแมวกันเถอะ 🐾',
        channelId,
        schedule: {
          on: { hour, minute },
          repeats: true,
          allowWhileIdle: true,
        },
      });
    }

    // 3. Evening Goal Summary reminder
    if (cfg.eveningSummaryEnabled) {
      const { hour, minute } = parseHourMinute(cfg.eveningSummaryTime, 20, 30);
      notifications.push({
        id: ID_EVENING_SUMMARY,
        title: isEn ? '🌙 Evening Goal & Mood Recap' : '🌙 สรุปเป้าหมายและอารมณ์ก่อนนอน',
        body: isEn
          ? 'Wrap up today’s wins and record your evening reflection before bed.'
          : 'แวะเช็กเป้าหมายที่ทำสำเร็จวันนี้ และบันทึกความรู้สึกก่อนพักผ่อนนะ 💛',
        channelId,
        schedule: {
          on: { hour, minute },
          repeats: true,
          allowWhileIdle: true,
        },
      });
    }

    // 4. Active personal goals with custom daily reminderTime (up to 15)
    const activeReminderGoals = goals
      .filter((g) => !g.trackingEnded && !g.reminderDisabled && g.reminderTime)
      .slice(0, 15);
    activeReminderGoals.forEach((goal, idx) => {
      const { hour, minute } = parseHourMinute(goal.reminderTime, 9, 0);
      const cue = (goal.miniHabitLabel || '').trim();
      const bodyText = cue
        ? isEn
          ? `💡 Cue: ${cue} — one gentle step counts! 🐾`
          : `💡 ตัวช่วยเตือนใจ: ${cue} — ทำนิดเดียวก็เก่งแล้ว 🐾`
        : isEn
        ? 'Take one small gentle step toward your goal today!'
        : 'มาเริ่มก้าวเล็กๆ ของวันนี้กันเถอะ ทำนิดเดียวก็เก่งแล้ว 🐾';
      notifications.push({
        id: ID_GOAL_BASE + idx,
        title: isEn ? `🎯 Goal Reminder: ${goal.title}` : `🎯 เตือนเป้าหมาย: ${goal.title}`,
        body: bodyText,
        channelId,
        schedule: {
          on: { hour, minute },
          repeats: true,
          allowWhileIdle: true,
        },
      });
    });

    // 5. Upcoming Note Reminders (supports advance remind-before & daily/weekly/monthly recurrence, next 14 days, up to 40 alerts)
    const nowMs = Date.now();
    const upcomingNotes = bujoEntries
      .flatMap((e) => getUpcomingNotificationOccurrences(e, nowMs, 14, 14))
      .sort((a, b) => a.fireAt.getTime() - b.fireAt.getTime())
      .slice(0, 40);

    upcomingNotes.forEach(({ entry, fireAt, scheduledTime, remindBeforeMinutes }, idx) => {
      const recBadge = formatRecurrenceBadge(entry, language);
      const title =
        remindBeforeMinutes > 0
          ? isEn
            ? `⏰ ${formatRemindBeforeLabel(remindBeforeMinutes, language, true)} (${scheduledTime})`
            : `⏰ เตือน${formatRemindBeforeLabel(remindBeforeMinutes, language, true)} (${scheduledTime} น.)`
          : isEn
          ? `⏰ Scheduled Reminder (${scheduledTime})`
          : `⏰ ถึงเวลาแจ้งเตือน (${scheduledTime} น.)`;
      const body = recBadge ? `${entry.content} (${recBadge})` : entry.content;

      notifications.push({
        id: ID_NOTE_REMINDER_BASE + idx,
        title,
        body,
        channelId,
        schedule: {
          at: fireAt,
          allowWhileIdle: true,
        },
      });
    });

    // 6. Upcoming Calendar Appointments (10 minutes before start, next 7 days, up to 15)
    const calHorizonMs = nowMs + 7 * 24 * 60 * 60 * 1000;
    const upcomingEvents = calendarEvents
      .map((ev) => {
        const isAllDay = ev.startTime === 'ทั้งวัน' || !/^\d{1,2}:\d{2}$/.test(ev.startTime);
        const { hour, minute } = isAllDay ? { hour: 8, minute: 30 } : parseHourMinute(ev.startTime, 9, 0);
        const eventDt = new Date(
          `${ev.date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00`
        );
        const alertAt = isAllDay ? eventDt : new Date(eventDt.getTime() - 10 * 60 * 1000);
        return { ev, at: alertAt, isAllDay };
      })
      .filter((item) => Number.isFinite(item.at.getTime()) && item.at.getTime() > nowMs + 15_000 && item.at.getTime() <= calHorizonMs)
      .sort((a, b) => a.at.getTime() - b.at.getTime())
      .slice(0, 15);

    upcomingEvents.forEach(({ ev, at, isAllDay }, idx) => {
      notifications.push({
        id: ID_CALENDAR_EVENT_BASE + idx,
        title: isEn ? `📅 Upcoming: ${ev.title}` : `📅 นัดหมายใกล้ถึง: ${ev.title}`,
        body: isAllDay
          ? isEn
            ? `All-day event today (${ev.date})`
            : `นัดหมายทั้งวัน (${ev.date})`
          : isEn
          ? `Starts at ${ev.startTime}${ev.endTime ? `–${ev.endTime}` : ''}`
          : `เริ่มเวลา ${ev.startTime}${ev.endTime ? `–${ev.endTime}` : ''} น.`,
        channelId,
        schedule: {
          at,
          allowWhileIdle: true,
        },
      });
    });

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }

    return { scheduledCount: notifications.length, mode: 'native' };
  } catch {
    return { scheduledCount: 0, mode: 'native' };
  }
}

export async function sendTestPhoneNotification(language: AppLanguage): Promise<boolean> {
  const isEn = language === 'en';
  const title = 'Cattery Journal';
  const body = isEn
    ? 'Phone notifications are active! Daily routines, cat care, and appointments will alert you right on time.'
    : 'การแจ้งเตือนบนโทรศัพท์พร้อมใช้งานแล้ว! ระบบจะเตือนรับวันใหม่ ป้อนอาหารแมว และนัดหมายให้ตรงเวลา 🐾';

  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await requestPhoneNotificationPermission();
      if (perm !== 'granted') return false;
      await ensureAndroidNotificationChannel(language);
      await LocalNotifications.schedule({
        notifications: [
          {
            id: ID_TEST_NOTIFICATION,
            title,
            body,
            channelId: Capacitor.getPlatform() === 'android' ? ANDROID_CHANNEL_ID : undefined,
            schedule: {
              at: new Date(Date.now() + 1200),
              allowWhileIdle: true,
            },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof Notification === 'undefined') return false;
  const perm = await requestPhoneNotificationPermission();
  if (perm !== 'granted') return false;

  const opts: NotificationOptions = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/favicon-32x32.png',
  };
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(title, opts);
      return true;
    } catch {
      // fallback below
    }
  }
  try {
    new Notification(title, opts);
    return true;
  } catch {
    return false;
  }
}
