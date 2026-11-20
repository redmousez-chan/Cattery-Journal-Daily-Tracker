import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { formatLocalDateKey } from '../data/dimensions';
import type {
  CalendarEventItem,
  ConnectedEmailAccount,
  EmailAccountRole,
  EmailSnippet,
} from '../types/journal';

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/gmail.readonly',
];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

// In-memory only OAuth token store (never written to localStorage/sessionStorage)
const tokenCacheByEmail = new Map<string, string>();
let activeAccessToken: string | null = null;
let isSigningIn = false;

export function initGoogleWorkspaceAuth(
  onAuthChange?: (user: User | null, hasToken: boolean) => void
) {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      activeAccessToken = null;
      tokenCacheByEmail.clear();
      onAuthChange?.(null, false);
    } else if (!isSigningIn) {
      const email = user.email?.toLowerCase() ?? '';
      const memToken = tokenCacheByEmail.get(email) ?? activeAccessToken;
      onAuthChange?.(user, Boolean(memToken));
    }
  });
}

export function getTokenForEmail(email?: string): string | null {
  if (email) {
    const t = tokenCacheByEmail.get(email.toLowerCase());
    if (t) return t;
  }
  return activeAccessToken;
}

export function clearMemoryTokens() {
  activeAccessToken = null;
  tokenCacheByEmail.clear();
}

export async function signOutWorkspace() {
  clearMemoryTokens();
  await signOut(auth);
}

export async function connectGoogleWorkspaceAccount(
  role: EmailAccountRole
): Promise<{
  email: string;
  displayName: string;
  accessToken: string;
  role: EmailAccountRole;
}> {
  const provider = new GoogleAuthProvider();
  for (const scope of WORKSPACE_SCOPES) {
    provider.addScope(scope);
  }
  // Prompt account picker + consent so users grant BOTH Gmail and Google Calendar permissions
  provider.setCustomParameters({
    prompt: 'select_account consent',
    include_granted_scopes: 'true',
  });

  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('ไม่ได้รับสิทธิ์การเข้าถึงจาก Google');
    }
    const email = result.user.email || 'unknown@gmail.com';
    const displayName = result.user.displayName || email.split('@')[0];

    activeAccessToken = credential.accessToken;
    tokenCacheByEmail.set(email.toLowerCase(), credential.accessToken);

    return {
      email,
      displayName,
      accessToken: credential.accessToken,
      role,
    };
  } finally {
    isSigningIn = false;
  }
}

export async function fetchGoogleCalendarEvents(
  accessToken: string,
  accountLabel: EmailAccountRole,
  timeMinIso: string,
  timeMaxIso: string
): Promise<CalendarEventItem[]> {
  // 1) Discover all selected calendars (primary + work/family/holiday calendars)
  let calendarIds: string[] = ['primary'];
  try {
    const listRes = await fetch(
      'https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader',
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (listRes.ok) {
      const listData = await listRes.json();
      const cals = Array.isArray(listData.items) ? listData.items : [];
      const selectedIds = cals
        .filter((c: any) => c.id && c.selected !== false && !c.deleted)
        .map((c: any) => String(c.id));
      if (selectedIds.length > 0) {
        calendarIds = Array.from(new Set(['primary', ...selectedIds])).slice(0, 6);
      }
    }
  } catch {
    // fallback safely to primary calendar
  }

  // 2) Fetch events from each calendar and deduplicate
  const seenIds = new Set<string>();
  const collected: CalendarEventItem[] = [];
  let primaryFailedStatus: number | null = null;

  for (const calId of calendarIds) {
    const url = new URL(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events`
    );
    url.searchParams.set('timeMin', timeMinIso);
    url.searchParams.set('timeMax', timeMaxIso);
    url.searchParams.set('singleEvents', 'true');
    url.searchParams.set('orderBy', 'startTime');
    url.searchParams.set('maxResults', '250');

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) {
      if (calId === 'primary') {
        primaryFailedStatus = res.status;
      }
      continue;
    }

    const data = await res.json();
    const items = Array.isArray(data.items) ? data.items : [];

    for (const ev of items) {
      if (ev.status === 'cancelled') continue;
      const startRaw: string = ev.start?.dateTime || ev.start?.date || '';
      if (!startRaw) continue;
      const endRaw: string = ev.end?.dateTime || ev.end?.date || '';
      const isAllDay = !ev.start?.dateTime;

      // Convert RFC3339 dateTime to local timezone YYYY-MM-DD so events don't shift by UTC offset
      const datePart = isAllDay ? startRaw.slice(0, 10) : formatLocalDateKey(new Date(startRaw));

      const startTime = isAllDay
        ? 'ทั้งวัน'
        : new Date(startRaw).toLocaleTimeString('th-TH', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          });
      const endTime =
        !isAllDay && endRaw
          ? new Date(endRaw).toLocaleTimeString('th-TH', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            })
          : undefined;

      const eventId = `gcal-${calId === 'primary' ? '' : `${calId.slice(0, 8)}-`}${ev.id}`;
      if (seenIds.has(eventId)) continue;
      seenIds.add(eventId);

      collected.push({
        id: eventId,
        title: ev.summary || '(ไม่มีชื่อกิจกรรม)',
        date: datePart,
        startTime,
        endTime,
        source: 'google',
        accountLabel,
        location: ev.location,
        description: ev.description,
      });
    }
  }

  if (collected.length === 0 && primaryFailedStatus !== null) {
    if (primaryFailedStatus === 401 || primaryFailedStatus === 403) {
      throw new Error(
        'ยังไม่ได้อนุญาตสิทธิ์เข้าถึง Google Calendar — กรุณากดเชื่อมต่อใหม่และติ๊กเลือกสิทธิ์ "ดูและแก้ไขปฏิทิน Google" ด้วยค่ะ'
      );
    }
    throw new Error(
      `ไม่สามารถดึงข้อมูลจาก Google Calendar ได้ (HTTP ${primaryFailedStatus}) กรุณาลองเชื่อมต่อใหม่อีกครั้ง`
    );
  }

  return collected;
}

export async function createGoogleCalendarEvent(
  accessToken: string,
  payload: {
    title: string;
    date: string; // YYYY-MM-DD
    startTime: string; // HH:mm
    durationMinutes?: number;
    description?: string;
  }
): Promise<CalendarEventItem> {
  const [hh, mm] = payload.startTime.split(':').map(Number);
  const startDate = new Date(`${payload.date}T${String(hh || 9).padStart(2, '0')}:${String(mm || 0).padStart(2, '0')}:00`);
  const endDate = new Date(startDate.getTime() + (payload.durationMinutes || 60) * 60 * 1000);

  const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary: payload.title,
      description: payload.description || 'สร้างจากสมุดบันทึก Cattery Journal - Daily Trackers',
      start: { dateTime: startDate.toISOString() },
      end: { dateTime: endDate.toISOString() },
    }),
  });

  if (!res.ok) {
    throw new Error('ไม่สามารถเพิ่มกิจกรรมลง Google Calendar ได้');
  }
  const ev = await res.json();
  return {
    id: `gcal-${ev.id}`,
    title: ev.summary || payload.title,
    date: payload.date,
    startTime: payload.startTime,
    endTime: endDate.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', hour12: false }),
    source: 'google',
    description: payload.description,
  };
}

export async function fetchGmailSummary(
  accessToken: string,
  email: string,
  displayName: string,
  role: EmailAccountRole
): Promise<ConnectedEmailAccount> {
  const listRes = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=6&q=in:inbox',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!listRes.ok) {
    throw new Error('ไม่สามารถอ่านกล่องจดหมาย Gmail ได้ กรุณาเชื่อมต่อบัญชีใหม่อีกครั้ง');
  }
  const listData = await listRes.json();
  const messageRefs: { id: string }[] = Array.isArray(listData.messages)
    ? listData.messages
    : [];

  const details = await Promise.all(
    messageRefs.slice(0, 5).map(async (ref) => {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${ref.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      if (!msgRes.ok) return null;
      const msg = await msgRes.json();
      const headers: { name: string; value: string }[] = msg.payload?.headers || [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';

      const unread = Array.isArray(msg.labelIds) && msg.labelIds.includes('UNREAD');
      return {
        id: msg.id,
        subject: getHeader('Subject') || '(ไม่มีหัวข้อ)',
        from: getHeader('From').replace(/<.*?>/g, '').trim() || 'ไม่ระบุผู้ส่ง',
        snippet: msg.snippet || '',
        date: getHeader('Date')
          ? new Date(getHeader('Date')).toLocaleDateString('th-TH', {
              day: 'numeric',
              month: 'short',
            })
          : '',
        unread,
      } satisfies EmailSnippet;
    })
  );

  const validMessages = details.filter((m): m is EmailSnippet => m !== null);
  const unreadCount = validMessages.filter((m) => m.unread).length;

  return {
    id: `${role}-${email.toLowerCase()}`,
    email,
    displayName,
    role,
    lastSyncedAt: new Date().toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
    }),
    unreadCount,
    messages: validMessages,
  };
}

// Universal .ics Calendar Export & Import helpers
export function exportEventsToIcs(events: CalendarEventItem[]): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Cattery Journal//Daily Trackers//TH',
  ];
  for (const ev of events) {
    const cleanDate = ev.date.replace(/-/g, '');
    const startPart =
      ev.startTime === 'ทั้งวัน'
        ? `DTSTART;VALUE=DATE:${cleanDate}`
        : `DTSTART:${cleanDate}T${ev.startTime.replace(':', '')}00`;
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.id}@catteryjournal.local`);
    lines.push(startPart);
    lines.push(`SUMMARY:${ev.title.replace(/\n/g, ' ')}`);
    if (ev.description) {
      lines.push(`DESCRIPTION:${ev.description.replace(/\n/g, ' ')}`);
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function parseIcsEvents(icsText: string): CalendarEventItem[] {
  const blocks = icsText.split('BEGIN:VEVENT').slice(1);
  const parsed: CalendarEventItem[] = [];
  blocks.forEach((block, idx) => {
    const summaryMatch = block.match(/SUMMARY[^:]*:([^\r\n]+)/);
    const dtStartMatch = block.match(/DTSTART[^:]*:(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/);
    if (summaryMatch && dtStartMatch) {
      const [, y, m, d, hh, mm] = dtStartMatch;
      parsed.push({
        id: `ics-${Date.now()}-${idx}`,
        title: summaryMatch[1].trim(),
        date: `${y}-${m}-${d}`,
        startTime: hh && mm ? `${hh}:${mm}` : 'ทั้งวัน',
        source: 'ics',
      });
    }
  });
  return parsed;
}
