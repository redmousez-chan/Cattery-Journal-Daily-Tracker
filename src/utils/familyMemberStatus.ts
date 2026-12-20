import type { AppLanguage, FamilyMemberProfile, FamilyRoom } from '../types/journal';

export interface FamilyMoodMeta {
  score: 1 | 2 | 3 | 4 | 5;
  emoji: string;
  shortTh: string;
  shortEn: string;
  labelTh: string;
  labelEn: string;
}

export const FAMILY_MOOD_META: Record<1 | 2 | 3 | 4 | 5, FamilyMoodMeta> = {
  5: {
    score: 5,
    emoji: '🥰',
    shortTh: 'สดใสมาก',
    shortEn: 'Radiant',
    labelTh: 'สดใสมาก',
    labelEn: 'Radiant',
  },
  4: {
    score: 4,
    emoji: '😊',
    shortTh: 'สบายใจ',
    shortEn: 'Calm',
    labelTh: 'สบายใจ',
    labelEn: 'Calm & Happy',
  },
  3: {
    score: 3,
    emoji: '😌',
    shortTh: 'เรื่อยๆ',
    shortEn: 'Steady',
    labelTh: 'เรื่อยๆ นิ่งๆ',
    labelEn: 'Steady',
  },
  2: {
    score: 2,
    emoji: '🥺',
    shortTh: 'เหนื่อยล้า',
    shortEn: 'Tired',
    labelTh: 'เหนื่อยล้า',
    labelEn: 'Tired',
  },
  1: {
    score: 1,
    emoji: '🌧️',
    shortTh: 'เครียด',
    shortEn: 'Stressed',
    labelTh: 'เครียด',
    labelEn: 'Stressed',
  },
};

const STRESSED_OR_TIRED_TAG_RE =
  /เครียด|เหนื่อย|ล้า|หมดแรง|กังวล|ท้อ|เศร้า|ไม่ไหว|หนักใจ|stress|stressed|tired|exhaust|drain|overwhelm|anxious|burnout/i;

export interface ResolvedFamilyMemberStatus {
  member: FamilyMemberProfile;
  isSelf: boolean;
  isTodayFresh: boolean;
  canShowMood: boolean;
  canShowRestDay: boolean;
  moodEmoji?: string;
  moodShortLabel?: string;
  moodScore?: 1 | 2 | 3 | 4 | 5;
  isRestingToday: boolean;
  isStressedOrTiredToday: boolean;
  needsWarmthToday: boolean;
}

function isMemberStatusForToday(member: FamilyMemberProfile, todayKey: string): boolean {
  if (member.todayDate) {
    return member.todayDate === todayKey;
  }
  if (member.lastActiveAt && member.lastActiveAt.length >= 10) {
    return member.lastActiveAt.slice(0, 10) === todayKey;
  }
  return false;
}

export function resolveFamilyMemberTodayStatus(
  member: FamilyMemberProfile,
  todayKey: string,
  currentUid: string,
  language: AppLanguage = 'th'
): ResolvedFamilyMemberStatus {
  const isEn = language === 'en';
  const isSelf = Boolean(currentUid && member.uid === currentUid);
  const isTodayFresh = isMemberStatusForToday(member, todayKey);
  const shareMood = Boolean(member.privacy?.shareMood);
  const shareRestDay = Boolean(member.privacy?.shareRestDay);

  const moodMeta =
    shareMood && isTodayFresh && member.todayMoodScore
      ? FAMILY_MOOD_META[member.todayMoodScore]
      : undefined;

  const rawMoodLabel =
    shareMood && isTodayFresh && member.todayMoodLabel
      ? member.todayMoodLabel.trim()
      : '';

  const canShowMood = Boolean(shareMood && isTodayFresh && (moodMeta || rawMoodLabel));
  const moodEmoji = moodMeta?.emoji || (rawMoodLabel && STRESSED_OR_TIRED_TAG_RE.test(rawMoodLabel) ? '🌧️' : undefined);
  const moodShortLabel =
    rawMoodLabel || (moodMeta ? (isEn ? moodMeta.shortEn : moodMeta.shortTh) : undefined);

  const isRestingToday = Boolean(shareRestDay && isTodayFresh && member.todayRestDay === true);
  const isStressedOrTiredToday = Boolean(
    canShowMood &&
      ((member.todayMoodScore !== undefined && member.todayMoodScore <= 2) ||
        (rawMoodLabel && STRESSED_OR_TIRED_TAG_RE.test(rawMoodLabel)))
  );

  return {
    member,
    isSelf,
    isTodayFresh,
    canShowMood,
    canShowRestDay: shareRestDay,
    moodEmoji,
    moodShortLabel,
    moodScore: canShowMood ? member.todayMoodScore : undefined,
    isRestingToday,
    isStressedOrTiredToday,
    needsWarmthToday: !isSelf && (isRestingToday || isStressedOrTiredToday),
  };
}

export function getApprovedFamilyMembersStatus(
  familyRoom: FamilyRoom | null | undefined,
  todayKey: string,
  currentUid: string,
  language: AppLanguage = 'th'
): ResolvedFamilyMemberStatus[] {
  if (!familyRoom?.members) return [];
  return Object.values(familyRoom.members)
    .filter((m) => m && m.status !== 'pending')
    .map((m) => resolveFamilyMemberTodayStatus(m, todayKey, currentUid, language))
    .sort((a, b) => {
      // Resting or needing warmth first, then self, then owner, then join order
      if (a.isRestingToday !== b.isRestingToday) return a.isRestingToday ? -1 : 1;
      if (a.isStressedOrTiredToday !== b.isStressedOrTiredToday) {
        return a.isStressedOrTiredToday ? -1 : 1;
      }
      if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
      if (a.member.role !== b.member.role) return a.member.role === 'owner' ? -1 : 1;
      return (a.member.joinedAt || '').localeCompare(b.member.joinedAt || '');
    });
}

export function getMembersNeedingWarmthToday(
  familyRoom: FamilyRoom | null | undefined,
  todayKey: string,
  currentUid: string,
  language: AppLanguage = 'th'
): ResolvedFamilyMemberStatus[] {
  return getApprovedFamilyMembersStatus(familyRoom, todayKey, currentUid, language).filter(
    (s) => s.needsWarmthToday
  );
}

export function countMembersRestingToday(
  familyRoom: FamilyRoom | null | undefined,
  todayKey: string
): number {
  if (!familyRoom?.members) return 0;
  let count = 0;
  for (const m of Object.values(familyRoom.members)) {
    if (!m || m.status === 'pending') continue;
    if (m.privacy?.shareRestDay && m.todayRestDay === true && isMemberStatusForToday(m, todayKey)) {
      count += 1;
    }
  }
  return count;
}

export function buildFamilyWarmHugPayload(
  status: ResolvedFamilyMemberStatus,
  language: AppLanguage = 'th'
): { emoji: string; message: string; toUid?: string; toName?: string } {
  const isEn = language === 'en';
  if (status.isSelf) {
    return {
      emoji: '💛',
      message: isEn
        ? 'Sending warm energy to everyone in our home today 💛'
        : 'ส่งกำลังใจอุ่นๆ ให้ทุกคนในบ้านวันนี้นะ 💛',
    };
  }
  const name = status.member.displayName;
  if (status.isRestingToday) {
    return {
      emoji: '🫂',
      message: isEn
        ? `Sending you a gentle Rest-Day hug, ${name} 🍃 Rest well — I'm right here.`
        : `ส่งกอดวันพักใจให้ ${name} นะ 🍃 พักให้เต็มที่ ไม่ต้องรีบ อยู่ข้างๆ เสมอ`,
      toUid: status.member.uid,
      toName: name,
    };
  }
  if (status.isStressedOrTiredToday) {
    return {
      emoji: '🫂',
      message: isEn
        ? `Sending a big warm hug to ${name} 💛 Take a deep breath — you're doing great.`
        : `ส่งกอดอุ่นๆ และกำลังใจให้ ${name} นะ 💛 เหนื่อยก็พักก่อนได้นะ เป็นกำลังใจให้เสมอ`,
      toUid: status.member.uid,
      toName: name,
    };
  }
  return {
    emoji: '🫂',
    message: isEn
      ? `Sending warm hugs & good vibes to ${name} today 💛`
      : `ส่งกอดและกำลังใจอุ่นๆ ให้ ${name} ในวันนี้นะ 💛`,
    toUid: status.member.uid,
    toName: name,
  };
}
