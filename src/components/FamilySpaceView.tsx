import React, { useMemo, useState } from 'react';
import { TimePickerInput } from './TimePickerInput';
import {
  Calendar,
  Check,
  Cloud,
  Copy,
  Heart,
  Home,
  Info,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Target,
  Trash2,
  User,
  UserPlus,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  CatCoat,
  CompanionCat,
  CustomDayStartSettings,
  FamilyCheerMessage,
  FamilyMemberProfile,
  FamilyPrivacySettings,
  FamilyRoom,
  FamilySharedGoal,
  Goal,
  LifeDimension,
  SecretCatId,
} from '../types/journal';
import {
  DIMENSION_MAP,
  DIMENSIONS,
  SECRET_CAT_MAP,
  getCatStageInfo,
  getSecretCatGrowthProgressPercent,
} from '../data/dimensions';
import { MAX_FAMILY_GOALS, type ProPaywallReason } from '../services/proEntitlement';
import {
  DEFAULT_FAMILY_PRIVACY,
  FAMILY_AVATAR_OPTIONS,
  FAMILY_SECRET_CAT_IDS,
  MAX_FAMILY_MEMBERS,
  computeCoopGoalCatStats,
  getApprovedFamilyMemberCount,
  getApprovedFamilyMembers,
  getFamilyGoalCatCareKey,
  getRoomCoopStats,
  normalizeInviteCode,
} from '../services/familySyncService';
import { CatSvg } from './CatSvg';
import { UnifiedCatAvatar } from './UnifiedCatAvatar';
import { FamilyStackedProgressBar } from './FamilyStackedProgressBar';
import { getFamilyGoalPeriodStatus } from '../utils/goalPeriod';
import { getLogicalTodayKey } from '../utils/logicalDate';
import {
  countMemberHugsReceivedToday,
  resolveFamilyMemberTodayStatus,
} from '../utils/familyMemberStatus';
import { buildFamilyGoalStackedProgress } from '../utils/familyMemberColors';

interface FamilySpaceViewProps {
  language: AppLanguage;
  customDayStart?: Partial<CustomDayStartSettings>;
  room: FamilyRoom | null;
  isCloudMode: boolean;
  isCloudSignedIn: boolean;
  currentUid: string;
  currentUserName: string;
  currentAvatarEmoji: string;
  privacy: FamilyPrivacySettings;
  personalGoals: Goal[];
  cats: CompanionCat[];
  busyAction?: boolean;
  onSignInCloud: () => Promise<void>;
  onCreateRoom: (roomName: string, useCloud: boolean) => Promise<void>;
  onJoinRoomByCode: (inviteCode: string, nickname?: string) => Promise<void>;
  onLeaveRoom: () => Promise<void>;
  onUpdatePrivacy: (patch: Partial<FamilyPrivacySettings>) => void;
  onChangeAvatarEmoji: (emoji: string) => void;
  onUpdateUserName?: (name: string) => void;
  onAddLocalMember?: (name: string, emoji: string) => void;
  onAddSharedGoal: (input: {
    title: string;
    description?: string;
    dimension: LifeDimension;
    unit: string;
    targetTotal: number;
    dailyStepHint?: number;
    targetDate: string;
    catCoat: CatCoat;
    trackingMode?: 'cumulative' | 'periodic';
    frequency?: 'daily' | 'weekly' | 'monthly';
    periodTarget?: number;
  }) => Promise<void>;
  onSharePersonalGoal?: (goal: Goal) => Promise<void>;
  onLogSharedGoalProgress: (
    goalId: string,
    delta: number,
    asMemberUid?: string
  ) => Promise<void>;
  onDeleteSharedGoal: (goalId: string) => Promise<void>;
  onRenewSharedGoal?: (goalId: string) => Promise<void>;
  onSendCheer: (input: {
    emoji: string;
    message: string;
    type?: 'hug' | 'cheer';
    toUid?: string;
    toName?: string;
    goalTitle?: string;
    fromUid?: string;
    fromName?: string;
  }) => Promise<void>;
  onAddCalendarItem?: (item: { title: string; date: string; time?: string }) => Promise<void>;
  onDeleteCalendarItem?: (itemId: string) => Promise<void>;
  onAddHouseItem?: (item: { title: string; kind: 'shopping' | 'meal' }) => Promise<void>;
  onToggleHouseItem?: (itemId: string) => Promise<void>;
  onDeleteHouseItem?: (itemId: string) => Promise<void>;
  onCareFamilyCat?: (secretId: SecretCatId, action: 'pet' | 'treat') => Promise<void>;
  sharedTreats?: number;
  onOpenSanctuary?: () => void;
  onActionToast?: (title: string, detail?: string) => void;
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
}

const MOOD_DISPLAY: Record<number, { emoji: string; th: string; en: string }> = {
  5: { emoji: '🥰', th: 'สดใสมาก', en: 'Radiant' },
  4: { emoji: '😊', th: 'สบายใจ', en: 'Calm & Happy' },
  3: { emoji: '😌', th: 'เรื่อยๆ นิ่งๆ', en: 'Steady' },
  2: { emoji: '🥺', th: 'แอบเหนื่อยนิดหน่อย', en: 'A bit tired' },
  1: { emoji: '🌧️', th: 'อยากได้กอดอุ่นๆ', en: 'Need gentle warmth' },
};

const QUICK_CHEER_PRESETS = [
  { emoji: '🫂', th: 'ส่งกอดแน่นๆ ให้นะ', en: 'Sending you a warm hug' },
  { emoji: '💛', th: 'วันนี้เก่งมากเลย ภูมิใจในตัวเธอนะ', en: 'So proud of you today' },
  { emoji: '☁️', th: 'เหนื่อยก็พักได้นะ อยู่ข้างๆ เสมอ', en: 'Rest whenever you need, I am right here' },
  { emoji: '🐾', th: 'สู้ๆ ไปด้วยกันนะ ทีละก้าวเล็กๆ', en: 'One gentle step at a time together' },
  { emoji: '🍵', th: 'อย่าลืมดื่มน้ำและพักสายตานะ', en: 'Remember to sip water and rest your eyes' },
];

const COOP_GOAL_PRESETS: Array<{
  titleTh: string;
  titleEn: string;
  dimension: LifeDimension;
  unitTh: string;
  unitEn: string;
  targetTotal: number;
  dailyStepHint: number;
  catCoat: CatCoat;
}> = [
  {
    titleTh: 'ออมเงินทริปครอบครัวด้วยกัน',
    titleEn: 'Save for our family trip together',
    dimension: 'finance',
    unitTh: 'บาท',
    unitEn: 'THB',
    targetTotal: 20000,
    dailyStepHint: 500,
    catCoat: 'calico',
  },
  {
    titleTh: 'ออกกำลังกายสะสมร่วมกันทั้งบ้าน',
    titleEn: 'Family active minutes challenge',
    dimension: 'physical',
    unitTh: 'นาที',
    unitEn: 'mins',
    targetTotal: 600,
    dailyStepHint: 30,
    catCoat: 'ginger',
  },
  {
    titleTh: 'ทำอาหารกินเอง / จัดบ้านให้น่าอยู่',
    titleEn: 'Cook at home & tidy up together',
    dimension: 'relationships',
    unitTh: 'ครั้ง',
    unitEn: 'times',
    targetTotal: 20,
    dailyStepHint: 1,
    catCoat: 'white_cream',
  },
  {
    titleTh: 'อ่านหนังสือหรือเรียนรู้สิ่งใหม่ด้วยกัน',
    titleEn: 'Read & learn together',
    dimension: 'growth',
    unitTh: 'หน้า',
    unitEn: 'pages',
    targetTotal: 300,
    dailyStepHint: 15,
    catCoat: 'siamese',
  },
];

function getDefaultTargetDate(daysAhead = 30): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export const FamilySpaceView: React.FC<FamilySpaceViewProps> = ({
  language,
  customDayStart,
  room,
  isCloudMode,
  isCloudSignedIn,
  currentUid,
  currentUserName,
  currentAvatarEmoji,
  privacy,
  personalGoals,
  cats,
  busyAction = false,
  onSignInCloud,
  onCreateRoom,
  onJoinRoomByCode,
  onLeaveRoom,
  onUpdatePrivacy,
  onChangeAvatarEmoji,
  onUpdateUserName,
  onAddLocalMember,
  onAddSharedGoal,
  onSharePersonalGoal,
  onLogSharedGoalProgress,
  onDeleteSharedGoal,
  onRenewSharedGoal,
  onSendCheer,
  onAddCalendarItem,
  onDeleteCalendarItem,
  onAddHouseItem,
  onToggleHouseItem,
  onDeleteHouseItem,
  onCareFamilyCat,
  sharedTreats = 0,
  onOpenSanctuary,
  onActionToast,
  isPro = true,
  onRequestPro,
}) => {
  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';

  // Onboarding / Create / Join form state
  const [newRoomName, setNewRoomName] = useState(
    isEn ? `${currentUserName || 'Our'}'s Cozy Home` : `บ้านแมวของ${currentUserName || 'เรา'}`
  );
  const [profileNameDraft, setProfileNameDraft] = useState(currentUserName || '');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [setupError, setSetupError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Active room interactive state
  const [showFamilyRules, setShowFamilyRules] = useState(false);
  const [showCreateGoal, setShowCreateGoal] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDimension, setGoalDimension] = useState<LifeDimension>('relationships');
  const [goalTrackingMode, setGoalTrackingMode] = useState<'cumulative' | 'periodic'>('periodic');
  const [goalFrequency, setGoalFrequency] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [goalUnit, setGoalUnit] = useState(isEn ? 'times' : 'ครั้ง');
  const [goalTarget, setGoalTarget] = useState('3');
  const [goalStep, setGoalStep] = useState('1');
  const [goalDate, setGoalDate] = useState(() => getDefaultTargetDate(30));
  const [goalCoat, setGoalCoat] = useState<CatCoat>('calico');

  // Shared family calendar & house list state
  const [calTitle, setCalTitle] = useState('');
  const [calDate, setCalDate] = useState(() => getDefaultTargetDate(0));
  const [calTime, setCalTime] = useState('18:30');
  const [houseTitle, setHouseTitle] = useState('');
  const [houseKind, setHouseKind] = useState<'shopping' | 'meal'>('shopping');

  // Quick check-in input per goal
  const [customLogValues, setCustomLogValues] = useState<Record<string, string>>({});
  const [activeContributorUid, setActiveContributorUid] = useState<string>(currentUid);

  // Cheer composer state
  const [cheerTargetUid, setCheerTargetUid] = useState<string>('all');
  const [cheerEmoji, setCheerEmoji] = useState('🫂');
  const [cheerText, setCheerText] = useState('');

  // Local member modal (for offline/shared device mode)
  const [addingLocalMember, setAddingLocalMember] = useState(false);
  const [localMemberName, setLocalMemberName] = useState('');
  const [localMemberEmoji, setLocalMemberEmoji] = useState('🦊');

  // Privacy panel toggle
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const effectivePrivacy: FamilyPrivacySettings = {
    ...DEFAULT_FAMILY_PRIVACY,
    ...privacy,
  };
  const coopStats = useMemo(() => getRoomCoopStats(room), [room]);

  const handleSaveProfileName = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = profileNameDraft.trim();
    if (!cleaned || !onUpdateUserName) return;
    onUpdateUserName(cleaned);
    onActionToast?.(
      isEn ? `Updated display name to ${cleaned}` : `อัปเดตชื่อเล่นเป็น "${cleaned}" แล้ว`
    );
  };

  const handleGoalWarmCheer = async (goal: FamilySharedGoal) => {
    const otherMembers = membersList.filter((m) => m.uid !== currentUid);
    const partner = otherMembers[0];
    const senderLabel = currentUserName?.trim() || (isEn ? 'Your partner' : 'สมาชิกในบ้าน');
    const message = isEn
      ? `${senderLabel} sent a happy cat high-five to celebrate your progress on "${goal.title}"!`
      : `${senderLabel} ส่งน้องแมวมาแปะมือชื่นชมที่คุณช่วยทำเป้าหมาย "${goal.title}" สำเร็จ!`;
    await onSendCheer({
      emoji: '🐾',
      message,
      toUid: partner?.uid,
      toName: partner?.displayName,
      goalTitle: goal.title,
    });
  };

  const membersList = useMemo<FamilyMemberProfile[]>(() => {
    if (!room) return [];
    return getApprovedFamilyMembers(room).sort((a, b) => {
      if (a.uid === currentUid) return -1;
      if (b.uid === currentUid) return 1;
      return a.joinedAt.localeCompare(b.joinedAt);
    });
  }, [room, currentUid]);

  const unlockedSecretIds = useMemo(() => {
    const fromCats = cats
      .filter((c) => c.isSecret && c.unlocked && c.secretId)
      .map((c) => c.secretId as SecretCatId);
    const fromRoom = room?.unlockedFamilySecretCats || [];
    return new Set<SecretCatId>([...fromCats, ...fromRoom]);
  }, [cats, room]);

  const shareablePersonalGoals = useMemo(
    () => personalGoals.filter((g) => !g.trackingEnded && !g.linkedFamilyGoalId),
    [personalGoals]
  );

  const handleCopyInviteCode = async () => {
    if (!room?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(room.inviteCode);
      setCopiedCode(true);
      onActionToast?.(
        isEn ? `Copied code ${room.inviteCode}` : `คัดลอกรหัสบ้าน ${room.inviteCode} แล้ว`,
        isEn ? 'Share this code with your partner or family' : 'ส่งรหัสนี้ให้คนในครอบครัวหรือคนรักกรอกเข้าร่วมได้เลย'
      );
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      onActionToast?.(
        isEn ? `Invite code: ${room.inviteCode}` : `รหัสเข้าบ้าน: ${room.inviteCode}`
      );
    }
  };

  const handleCreateSubmit = async (useCloud: boolean) => {
    setSetupError(null);
    if (!isPro) {
      onRequestPro?.('family');
      return;
    }
    const trimmed = newRoomName.trim();
    if (!trimmed) {
      setSetupError(isEn ? 'Please name your family home.' : 'กรุณาตั้งชื่อบ้านครอบครัวก่อนนะ');
      return;
    }
    try {
      await onCreateRoom(trimmed, useCloud);
    } catch (err) {
      setSetupError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError(null);
    const code = normalizeInviteCode(joinCodeInput);
    if (code.length < 6) {
      setSetupError(
        isEn ? 'Please enter a 6-character invite code.' : 'กรุณากรอกรหัสบ้านครอบครัวให้ครบ 6 ตัวอักษร'
      );
      return;
    }
    try {
      await onJoinRoomByCode(code, currentUserName.trim() || undefined);
      setJoinCodeInput('');
    } catch (err) {
      setSetupError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleCreateGoalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPro) {
      onRequestPro?.('family');
      return;
    }
    if (room && room.sharedGoals.length >= MAX_FAMILY_GOALS) {
      setShowCreateGoal(false);
      return;
    }
    const cleanTitle = goalTitle.trim();
    const numVal = Math.max(1, Number(goalTarget) || 1);
    const stepNum = Math.max(1, Number(goalStep) || 1);
    if (!cleanTitle) return;

    const computedTotal =
      goalTrackingMode === 'cumulative'
        ? numVal
        : goalFrequency === 'daily'
        ? numVal * 30
        : goalFrequency === 'weekly'
        ? numVal * 4
        : numVal * 3;

    await onAddSharedGoal({
      title: cleanTitle,
      dimension: goalDimension,
      unit: goalUnit.trim() || (isEn ? 'times' : 'ครั้ง'),
      targetTotal: computedTotal,
      dailyStepHint: goalTrackingMode === 'periodic' && numVal <= 12 ? 1 : stepNum,
      targetDate: goalDate || getDefaultTargetDate(30),
      catCoat: goalCoat,
      trackingMode: goalTrackingMode,
      frequency: goalTrackingMode === 'periodic' ? goalFrequency : undefined,
      periodTarget: goalTrackingMode === 'periodic' ? numVal : undefined,
    });
    setGoalTitle('');
    setShowCreateGoal(false);
  };

  const applyPresetGoal = (preset: (typeof COOP_GOAL_PRESETS)[number]) => {
    setGoalTitle(isEn ? preset.titleEn : preset.titleTh);
    setGoalDimension(preset.dimension);
    setGoalUnit(isEn ? preset.unitEn : preset.unitTh);
    setGoalTrackingMode('cumulative');
    setGoalTarget(String(preset.targetTotal));
    setGoalStep(String(preset.dailyStepHint));
    setGoalCoat(preset.catCoat);
  };

  const handleSendCheerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMsg = cheerText.trim();
    if (!cleanMsg) return;
    const targetMember =
      cheerTargetUid !== 'all' ? membersList.find((m) => m.uid === cheerTargetUid) : undefined;
    await onSendCheer({
      emoji: cheerEmoji,
      message: cleanMsg,
      toUid: targetMember?.uid,
      toName: targetMember?.displayName,
    });
    setCheerText('');
  };

  const handleQuickHugMember = async (member: FamilyMemberProfile) => {
    const logicalTodayKey = getLogicalTodayKey(customDayStart);
    const isTodayFresh = member.todayDate
      ? member.todayDate === logicalTodayKey
      : Boolean(member.lastActiveAt && member.lastActiveAt.slice(0, 10) === logicalTodayKey);
    const isResting = Boolean(member.privacy?.shareRestDay && isTodayFresh && member.todayRestDay);
    await onSendCheer({
      emoji: isResting ? '☁️' : '🫂',
      message: isResting
        ? isEn
          ? `Sending extra gentle warmth on your rest day, ${member.displayName}`
          : `วันนี้พักใจให้เต็มที่นะ ${member.displayName} ส่งกอดอุ่นๆ ให้เลย`
        : isEn
        ? `Sending a warm hug & cheer to ${member.displayName}!`
        : `ส่งกอดอุ่นๆ และกำลังใจให้ ${member.displayName} นะ`,
      toUid: member.uid,
      toName: member.displayName,
    });
  };

  const handleAddLocalMemberSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = localMemberName.trim();
    if (!name || !onAddLocalMember) return;
    onAddLocalMember(name, localMemberEmoji);
    setLocalMemberName('');
    setAddingLocalMember(false);
  };

  // =========================================================================
  // EMPTY / ONBOARDING STATE (Not yet in a Family Room)
  // =========================================================================
  if (!room) {
    return (
      <div className="space-y-5 max-w-3xl mx-auto">
        {/* Warm Welcome Banner */}
        <section className="rounded-3xl bg-gradient-to-br from-[#F4F8F5] via-white to-[#FDF6EC] dark:from-[#16221C] dark:via-[#17211C] dark:to-[#1F1C18] border border-black/8 dark:border-white/10 p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="flex items-center -space-x-3 shrink-0">
              <div className="w-16 h-16 rounded-2xl bg-white dark:bg-[#101714] border border-black/8 dark:border-white/10 flex items-center justify-center shadow-sm">
                <CatSvg coat="white_cream" secretId="secret_harmony_twins" size={58} animState="happy" />
              </div>
              <div className="w-14 h-14 rounded-2xl bg-[#FFF6EC] dark:bg-[#221B15] border border-black/8 dark:border-white/10 flex items-center justify-center shadow-sm">
                <CatSvg coat="ginger" secretId="secret_cozy_homemaker" size={50} animState="idle" />
              </div>
            </div>
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                <Home className="w-3.5 h-3.5" />
                <span>{isEn ? 'Family Space' : 'พื้นที่ครอบครัวและเป้าหมายร่วมกัน'}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                {isEn ? 'Grow goals & unlock family cats together' : 'สร้างบ้านอุ่นๆ ทำเป้าหมายร่วมกัน และเลี้ยงแมวครอบครัว'}
              </h1>
              <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D] leading-relaxed">
                {isEn
                  ? 'Invite your partner or family with a simple room code to track shared goals, send daily hugs, and unlock 3 special Family Secret Cats—while your private journal & personal finances remain 100% hidden.'
                  : 'ชวนคนรักหรือคนในครอบครัวเข้าบ้านด้วยรหัส 6 หลัก เพื่อช่วยกันขยับเป้าหมายร่วมกัน ส่งกอดให้กำลังใจในวันที่เหนื่อย และปลดล็อกน้องแมวซีเคร็ตสายพันธุ์ครอบครัว โดยไดอารี่และรายรับรายจ่ายส่วนตัวของคุณยังคงเป็นความลับ 100%'}
              </p>
            </div>
          </div>

          {setupError && (
            <div className="mt-4 rounded-2xl bg-rose-500/10 border border-rose-500/25 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300 font-medium">
              {setupError}
            </div>
          )}

          {/* Lightweight User Profile (Display Name & Avatar) */}
          <div className="mt-5 rounded-2xl bg-white/90 dark:bg-[#141D18] border border-black/8 dark:border-white/10 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
                <User className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
                <span>{isEn ? 'My Profile (Nickname & Avatar)' : 'โปรไฟล์ของฉัน (ชื่อเล่น & อวาตาร์)'}</span>
              </div>
              <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                {isCloudSignedIn
                  ? isEn
                    ? 'Google Account'
                    : 'บัญชี Google'
                  : import.meta.env.DEV
                  ? `Guest ID: ${currentUid.slice(0, 14)}`
                  : isEn
                  ? 'Local Mode (Not Signed In)'
                  : 'โหมดใช้งานในเครื่อง (ยังไม่เข้าสู่ระบบ)'}
              </span>
            </div>
            <form onSubmit={handleSaveProfileName} className="flex flex-wrap items-center gap-2">
              <span className="w-10 h-10 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/15 text-xl flex items-center justify-center shrink-0">
                {currentAvatarEmoji}
              </span>
              <input
                type="text"
                maxLength={40}
                value={profileNameDraft}
                onChange={(e) => setProfileNameDraft(e.target.value)}
                placeholder={isEn ? 'Your nickname shown to family...' : 'ชื่อเล่นที่ใช้แสดงในบ้านครอบครัว...'}
                className="flex-1 min-w-[160px] min-h-[40px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/15 text-sm outline-none focus:border-[#2F6B4F]"
              />
              {onUpdateUserName && (
                <button
                  type="submit"
                  disabled={!profileNameDraft.trim() || profileNameDraft.trim() === currentUserName}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-medium disabled:opacity-45 shrink-0"
                >
                  {isEn ? 'Save Name' : 'บันทึกชื่อ'}
                </button>
              )}
            </form>
            <div className="flex flex-wrap items-center gap-1.5">
              {FAMILY_AVATAR_OPTIONS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => onChangeAvatarEmoji(em)}
                  className={`w-8 h-8 rounded-xl text-base flex items-center justify-center border transition-all ${
                    currentAvatarEmoji === em
                      ? 'border-[#2F6B4F] bg-[#2F6B4F]/15 scale-105'
                      : 'border-black/8 dark:border-white/10 bg-[#FAF8F4] dark:bg-white/5 hover:border-[#2F6B4F]/50'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          {/* Create & Join Cards */}
          {setupError && (
            <div
              role="alert"
              className="mt-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300 font-semibold leading-relaxed break-words"
            >
              {setupError}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            {/* Create Room */}
            <div className="rounded-2xl bg-white dark:bg-[#141D18] border border-black/8 dark:border-white/10 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <span className="w-8 h-8 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center">
                  <Plus className="w-4 h-4" />
                </span>
                <span>{isEn ? 'Create a Family Space' : 'สร้างบ้านครอบครัวใหม่'}</span>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-[#5E6B63] dark:text-[#98A69D] block">
                  {isEn ? 'Space Name' : 'ชื่อบ้านของเรา'}
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder={isEn ? 'e.g. Our Cozy Cat House' : 'เช่น บ้านแมวแสนอบอุ่นของเรา'}
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/15 text-sm outline-none focus:border-[#2F6B4F]"
                />
              </div>

              {!isPro ? (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => onRequestPro?.('family')}
                  className="w-full min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>
                    {isEn
                      ? 'Create Family Space · PRO'
                      : 'สร้างบ้านครอบครัว · PRO'}
                  </span>
                </button>
              ) : isCloudSignedIn ? (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleCreateSubmit(true)}
                  className="w-full min-h-[44px] rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  <Cloud className="w-4 h-4" />
                  <span>
                    {busyAction
                      ? isEn
                        ? 'Creating space...'
                        : 'กำลังสร้างบ้าน...'
                      : isEn
                      ? 'Create Cloud Family Space'
                      : 'สร้างบ้านครอบครัว & รับรหัสเชิญ'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void onSignInCloud()}
                  className="w-full min-h-[44px] rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  <Cloud className="w-4 h-4 shrink-0" />
                  <span>
                    {isEn
                      ? 'Sign in with Google to Create Space'
                      : 'เข้าสู่ระบบ Google เพื่อสร้างบ้านครอบครัว'}
                  </span>
                </button>
              )}
            </div>

            {/* Join Room by Code (Free for all members) */}
            <form
              onSubmit={handleJoinSubmit}
              className="rounded-2xl bg-white dark:bg-[#141D18] border border-black/8 dark:border-white/10 p-4 space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-sm font-semibold">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                      <KeyRound className="w-4 h-4" />
                    </span>
                    <span>{isEn ? 'Join with Invite Code' : 'เข้าร่วมบ้านด้วยรหัสเชิญ'}</span>
                  </div>
                  {!isPro && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                      {isEn ? 'Free' : 'เข้าฟรี'}
                    </span>
                  )}
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-[#5E6B63] dark:text-[#98A69D] block">
                    {isEn ? '6-Character Room Code' : 'รหัสบ้าน 6 ตัวอักษรจากคนในบ้าน'}
                  </label>
                  <input
                    type="text"
                    maxLength={12}
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(normalizeInviteCode(e.target.value))}
                    placeholder={isEn ? 'e.g. CAT7K9' : 'เช่น CAT7K9'}
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/15 text-sm font-mono-num tracking-widest uppercase outline-none focus:border-[#2F6B4F]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busyAction || joinCodeInput.trim().length < 6}
                className="w-full min-h-[44px] rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Users className="w-4 h-4" />
                <span>
                  {isEn ? 'Join Family Space' : 'เข้าร่วมบ้านครอบครัว'}
                </span>
              </button>
            </form>
          </div>
        </section>

        {/* Privacy Promise + Family Secret Cat Preview */}
        <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">
                {isEn ? 'Selective Sharing, Complete Privacy' : 'แชร์เฉพาะสิ่งที่สบายใจ พื้นที่ส่วนตัวปลอดภัยเสมอ'}
              </h2>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-relaxed">
                {isEn
                  ? 'Personal diary notes, Scrapbook pages, private finances, and unshared goals stay strictly on your side. You can toggle mood & rest-day visibility anytime.'
                  : 'หน้าไดอารี่ บันทึกส่วนตัว รายรับ-รายจ่าย และเป้าหมายส่วนตัวจะไม่ถูกแชร์ออกไป คุณสามารถเปิด-ปิดการแชร์อารมณ์ประจำวันหรือสถานะวันพักใจได้ตลอดเวลา'}
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-black/6 dark:border-white/8">
            <div className="text-xs font-semibold text-[#5E6B63] dark:text-[#98A69D] mb-3 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>
                {isEn ? '3 Unlockable Family Co-op Secret Cats' : 'แมวซีเคร็ตสายพันธุ์ครอบครัวที่ปลดล็อกได้ด้วยกัน (3 ตัว)'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {FAMILY_SECRET_CAT_IDS.map((sid) => {
                const meta = SECRET_CAT_MAP[sid];
                const isUnlocked = unlockedSecretIds.has(sid);
                return (
                  <div
                    key={sid}
                    className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/8 p-3 flex items-center gap-3"
                  >
                    <CatSvg
                      coat={meta.baseCoat}
                      secretId={sid}
                      stage={1}
                      progressPercent={isUnlocked ? 0 : undefined}
                      locked={!isUnlocked}
                      size={52}
                      animState={isUnlocked ? 'happy' : 'idle'}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold leading-snug break-words">
                        {isEn ? meta.nameEn : meta.nameTh}
                      </div>
                      <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug mt-0.5">
                        {isEn ? meta.buffShortEn : meta.buffShortTh}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    );
  }

  // =========================================================================
  // ACTIVE FAMILY ROOM VIEW
  // =========================================================================
  const activeGoals = room.sharedGoals.filter((g) => !g.completed);
  const completedGoals = room.sharedGoals.filter((g) => g.completed);

  return (
    <div className="space-y-5">
      {/* 1. ROOM HEADER CARD */}
      <section className="rounded-3xl bg-gradient-to-br from-[#F2F7F4] via-white to-[#FDF7EE] dark:from-[#16231C] dark:via-[#17211C] dark:to-[#1F1B16] border border-black/8 dark:border-white/10 p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-[#2F6B4F]/12 dark:bg-[#7AC49D]/15 text-2xl flex items-center justify-center shrink-0">
              🏡
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-xl font-bold leading-snug break-words">{room.roomName}</h1>
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-lg bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D]">
                  {getApprovedFamilyMemberCount(room)}/{MAX_FAMILY_MEMBERS}{' '}
                  {isEn ? 'members' : 'สมาชิก'}
                </span>
                {isCloudMode ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                    <Cloud className="w-3 h-3" />
                    {isEn ? 'Live Sync' : 'ซิงก์เรียลไทม์'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    <Home className="w-3 h-3" />
                    {isEn ? 'Local Home' : 'โหมดในเครื่อง'}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                {isEn
                  ? 'Shared goals, gentle warmth, and family cats—while private journals stay hidden.'
                  : 'ช่วยกันขยับเป้าหมาย ส่งกำลังใจให้กัน และสะสมแมวซีเคร็ตครอบครัว'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Invite Code Pill */}
            <button
              type="button"
              onClick={() => void handleCopyInviteCode()}
              className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 hover:border-[#2F6B4F] flex items-center gap-2 text-xs transition-colors"
              title={isEn ? 'Copy invite code' : 'คัดลอกรหัสเชิญ'}
            >
              <span className="text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Code' : 'รหัสบ้าน'}
              </span>
              <span className="font-mono-num font-bold tracking-wider text-[#2F6B4F] dark:text-[#7AC49D]">
                {room.inviteCode}
              </span>
              {copiedCode ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-[#5E6B63]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowFamilyRules((v) => !v)}
              aria-expanded={showFamilyRules}
              className={`min-h-[38px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                showFamilyRules
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/15 hover:border-amber-500'
              }`}
            >
              <Info className="w-3.5 h-3.5" />
              <span>{isEn ? 'Rules' : 'กติกา'}</span>
            </button>

            <button
              type="button"
              onClick={() => setPrivacyOpen((v) => !v)}
              className={`min-h-[38px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                privacyOpen
                  ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                  : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/15 hover:border-[#2F6B4F]'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{isEn ? 'Sharing' : 'เลือกแชร์'}</span>
            </button>
          </div>
        </div>

        {/* Collapsible Warm Family Goals Rules Card */}
        {showFamilyRules && (
          <div className="mt-3.5 rounded-2xl bg-[#FFF9ED] dark:bg-[#211C13] border border-amber-400/45 px-4 py-3 text-xs text-[#425249] dark:text-[#C5D1CA] leading-relaxed space-y-1">
            <div className="font-semibold text-amber-900 dark:text-amber-200">
              🏡 {isEn ? 'Family Goals Guide' : 'กติกาเป้าหมายครอบครัว'}
            </div>
            <p>
              {isEn
                ? `Each Family Space has up to ${MAX_FAMILY_GOALS} shared goals total (including completed ones), regardless of how many Pro members are in the room. Once completed, tap "Renew Goal" to keep going together — and invited members can join and check in for free!`
                : `แต่ละห้องครอบครัวมีเป้าหมายร่วมกันได้สูงสุด ${MAX_FAMILY_GOALS} ข้อ (นับรวมที่ทำจบแล้ว) ไม่ว่าในห้องจะมีสมาชิก Pro กี่คนก็ตาม เมื่อทำจบแล้วสามารถกด "ต่ออายุเป้าหมายเดิม" เพื่อลุยต่อด้วยกันได้ — ส่วนสมาชิกที่ถูกชวนเข้าร่วมและเช็กอินได้ฟรีเลย!`}
            </p>
            <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
              {isEn
                ? '🐾 Note: Family goal cat breeds can duplicate your personal cats.'
                : '🐾 หมายเหตุ: สายพันธุ์น้องแมวประจำเป้าหมายครอบครัวสามารถซ้ำกับน้องแมวส่วนตัวได้นะ'}
            </p>
          </div>
        )}

        {/* Local Mode Upgrade Banner */}
        {!isCloudMode && (
          <div className="mt-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              {isEn
                ? 'Currently in Local Household Mode (great for trying out or sharing one device). Sign in with Google to sync live across two phones with an invite code!'
                : 'ตอนนี้เป็นโหมดบ้านบนเครื่องนี้ (เหมาะสำหรับลองใช้งานหรือใช้ร่วมกัน 1 เครื่อง) หากต้องการชวนแฟน/ครอบครัวซิงก์ข้ามเครื่องแบบเรียลไทม์ สามารถเชื่อมต่อ Google ได้เลย'}
            </p>
            <button
              type="button"
              onClick={() => {
                if (!isPro && onRequestPro) {
                  onRequestPro('sync');
                  return;
                }
                void onSignInCloud();
              }}
              className="min-h-[36px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium shrink-0 flex items-center justify-center gap-1.5"
            >
              {!isPro ? <Lock className="w-3.5 h-3.5 shrink-0" /> : <Cloud className="w-3.5 h-3.5 shrink-0" />}
              <span>
                {!isPro
                  ? isEn
                    ? 'Connect Cloud Sync (Pro)'
                    : 'เชื่อมซิงก์ข้ามเครื่อง (Pro)'
                  : isEn
                  ? 'Connect Cloud Sync'
                  : 'เชื่อมซิงก์ข้ามเครื่อง'}
              </span>
            </button>
          </div>
        )}

        {/* Collapsible Selective Sharing Privacy Panel */}
        {privacyOpen && (
          <div className="mt-4 pt-4 border-t border-black/8 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold flex items-center gap-1.5 min-w-0 flex-1">
                <ShieldCheck className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                <span className="break-words">
                  {isEn ? 'What I share with this home' : 'ข้อมูลของฉันที่เลือกแชร์ในบ้านนี้'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                className="text-xs text-[#5E6B63] hover:text-[#2F6B4F] whitespace-nowrap shrink-0"
              >
                {isEn ? 'Done' : 'เสร็จสิ้น'}
              </button>
            </div>

            {/* Lightweight Profile Editor (Display Name & Avatar) */}
            <div className="rounded-2xl bg-white dark:bg-[#141D18] border border-black/8 dark:border-white/10 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                  {isEn ? 'My Profile (Nickname & Avatar)' : 'โปรไฟล์ของฉัน (ชื่อเล่น & อวาตาร์)'}
                </span>
                <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] font-mono-num">
                  {isCloudSignedIn ? (isEn ? 'Google Account' : 'บัญชี Google') : `Guest: ${currentUid.slice(0, 14)}`}
                </span>
              </div>
              <form onSubmit={handleSaveProfileName} className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  maxLength={40}
                  value={profileNameDraft}
                  onChange={(e) => setProfileNameDraft(e.target.value)}
                  placeholder={isEn ? 'Display name...' : 'ตั้งชื่อเล่นของคุณ...'}
                  className="flex-1 min-w-[150px] min-h-[38px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/15 text-xs sm:text-sm outline-none focus:border-[#2F6B4F]"
                />
                {onUpdateUserName && (
                  <button
                    type="submit"
                    disabled={!profileNameDraft.trim() || profileNameDraft.trim() === currentUserName}
                    className="min-h-[38px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium disabled:opacity-45"
                  >
                    {isEn ? 'Save' : 'บันทึกชื่อ'}
                  </button>
                )}
              </form>
              <div className="flex items-center gap-1.5 flex-wrap">
                {FAMILY_AVATAR_OPTIONS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => onChangeAvatarEmoji(em)}
                    className={`w-8 h-8 rounded-xl text-base flex items-center justify-center border transition-all ${
                      currentAvatarEmoji === em
                        ? 'border-[#2F6B4F] bg-[#2F6B4F]/15 scale-105'
                        : 'border-black/8 dark:border-white/10 bg-[#FAF8F4] dark:bg-white/5 hover:border-[#2F6B4F]/50'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {(
                [
                  {
                    key: 'shareSharedGoals' as const,
                    labelTh: 'เป้าหมายร่วมกัน',
                    labelEn: 'Co-op Shared Goals',
                    descTh: 'ซิงก์ความคืบหน้าและหลอดพลังเป้าหมายที่ทำร่วมกัน',
                    descEn: 'Sync your progress on shared family goals',
                  },
                  {
                    key: 'shareFamilyCalendarAndList' as const,
                    labelTh: 'ปฏิทินนัดหมายครอบครัว & ลิสต์ของใช้/มื้ออาหารในบ้าน',
                    labelEn: 'Family Calendar & House List',
                    descTh: 'แชร์ตารางนัดสำคัญ ลิสต์ซื้อของเข้าบ้าน และไอเดียมื้ออาหาร',
                    descEn: 'Share household appointments, groceries & meal ideas',
                  },
                  {
                    key: 'shareMood' as const,
                    labelTh: 'อัปเดตสถานะอารมณ์ประจำวันแบบย่อ',
                    labelEn: 'Daily Mood Status (Icon Only)',
                    descTh: 'แสดงเฉพาะไอคอนอารมณ์วันนี้ ไม่เปิดเผยข้อความไดอารี่',
                    descEn: 'Show mood emoji only — never your private diary notes',
                  },
                  {
                    key: 'shareRestDay' as const,
                    labelTh: 'แชร์สถานะวันพักใจ',
                    labelEn: 'Share Rest Day Status',
                    descTh: 'บอกคนในบ้านเบาๆ วันที่คุณขอพักผ่อน',
                    descEn: 'Let loved ones know when you are resting',
                  },
                ] as const
              ).map((item) => {
                const enabled = effectivePrivacy[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onUpdatePrivacy({ [item.key]: !enabled })}
                    className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-2.5 transition-colors ${
                      enabled
                        ? 'bg-[#2F6B4F]/8 border-[#2F6B4F]/35'
                        : 'bg-[#FAF8F4] dark:bg-white/[0.03] border-black/8 dark:border-white/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold leading-snug">
                        {isEn ? item.labelEn : item.labelTh}
                      </div>
                      <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-snug">
                        {isEn ? item.descEn : item.descTh}
                      </div>
                    </div>
                    <span
                      className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                        enabled ? 'bg-[#2F6B4F] justify-end' : 'bg-black/15 dark:bg-white/20 justify-start'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
              <span>
                {isEn
                  ? '🔒 Journal entries, Scrapbook pages, and personal finances are never shared.'
                  : '🔒 ไดอารี่ บันทึกรายวัน และรายรับ-รายจ่ายส่วนตัวจะไม่ถูกแชร์ออกไปเสมอ'}
              </span>
              {!confirmLeave ? (
                <button
                  type="button"
                  onClick={() => setConfirmLeave(true)}
                  className="text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1 font-medium"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Leave this home' : 'ออกจากบ้านนี้'}</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmLeave(false);
                      void onLeaveRoom();
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-medium"
                  >
                    {isEn ? 'Confirm Leave' : 'ยืนยันออก'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmLeave(false)}
                    className="px-2.5 py-1 rounded-lg border border-black/12 dark:border-white/15"
                  >
                    {isEn ? 'Cancel' : 'ยกเลิก'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 2. FAMILY MEMBERS TODAY (MOOD + REST DAY + ONE-TAP HUG) */}
      <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
              <h2 className="text-sm sm:text-base font-semibold">
                {isEn ? 'Home Members Today' : 'สมาชิกในบ้านวันนี้'}
              </h2>
            </div>
            <p
              data-senior-keep-size="true"
              className="mt-0.5 text-[11px] text-[#5E6B63] dark:text-[#98A69D] flex flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug"
            >
              <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-300">
                <span aria-hidden="true" className="font-bold">
                  ✓
                </span>
                <span>{isEn ? 'Active today' : 'เข้ามาวันนี้แล้ว'}</span>
              </span>
            </p>
          </div>
          {!isCloudMode && onAddLocalMember && (
            <button
              type="button"
              onClick={() => setAddingLocalMember((v) => !v)}
              className="min-h-[34px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/15 hover:border-[#2F6B4F] text-xs font-medium flex items-center gap-1.5 shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
              <span>{isEn ? 'Add Member' : 'เพิ่มคนในบ้าน'}</span>
            </button>
          )}
        </div>

        {addingLocalMember && !isCloudMode && (
          <form
            onSubmit={handleAddLocalMemberSubmit}
            className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/8 dark:border-white/10 p-3.5 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center"
          >
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              {FAMILY_AVATAR_OPTIONS.slice(0, 6).map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setLocalMemberEmoji(em)}
                  className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center border ${
                    localMemberEmoji === em
                      ? 'border-[#2F6B4F] bg-[#2F6B4F]/15'
                      : 'border-black/8 dark:border-white/10 bg-white dark:bg-white/5'
                  }`}
                >
                  {em}
                </button>
              ))}
            </div>
            <input
              type="text"
              maxLength={40}
              value={localMemberName}
              onChange={(e) => setLocalMemberName(e.target.value)}
              placeholder={isEn ? 'Partner or family name...' : 'ชื่อคนรัก / คนในครอบครัว...'}
              className="flex-1 min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs outline-none focus:border-[#2F6B4F]"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                disabled={!localMemberName.trim()}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium disabled:opacity-50"
              >
                {isEn ? 'Add' : 'เพิ่ม'}
              </button>
              <button
                type="button"
                onClick={() => setAddingLocalMember(false)}
                className="min-h-[38px] w-9 rounded-xl border border-black/10 dark:border-white/15 flex items-center justify-center"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {membersList.map((member) => {
            const todayKey = getLogicalTodayKey(customDayStart);
            const resolved = resolveFamilyMemberTodayStatus(
              member,
              todayKey,
              currentUid,
              language
            );
            const {
              isSelf,
              hasCheckedInToday,
              canShowMood,
              moodEmoji,
              moodShortLabel,
              isRestingToday: isResting,
            } = resolved;
            const hugsToday = countMemberHugsReceivedToday(room, member.uid, todayKey);
            return (
              <div
                key={member.uid}
                className={`rounded-2xl p-3.5 border transition-colors ${
                  isResting
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-300/45 dark:border-emerald-500/25'
                    : 'bg-[#FAF8F4] dark:bg-white/[0.04] border-black/6 dark:border-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-white dark:bg-[#141D18] border border-black/8 dark:border-white/10 text-xl flex items-center justify-center shrink-0">
                      {member.avatarEmoji || '🐱'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold flex flex-wrap items-center gap-1.5">
                        <span className="leading-snug break-words">{member.displayName}</span>
                        {hasCheckedInToday ? (
                          <span
                            title={isEn ? 'Active today' : 'เข้ามาวันนี้แล้ว'}
                            aria-label={isEn ? 'Active today' : 'เข้ามาวันนี้แล้ว'}
                            data-senior-keep-size="true"
                            className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold leading-none shrink-0"
                          >
                            ✓
                          </span>
                        ) : (
                          <span
                            title={isEn ? 'Not active yet today' : 'ยังไม่เข้ามาวันนี้'}
                            aria-label={isEn ? 'Not active yet today' : 'ยังไม่เข้ามาวันนี้'}
                            className="inline-block w-2 h-2 rounded-full bg-black/15 dark:bg-white/20 shrink-0"
                          />
                        )}
                        {canShowMood && moodEmoji && (
                          <span
                            title={moodShortLabel || (isEn ? "Today's mood" : 'อารมณ์วันนี้')}
                            aria-label={moodShortLabel || (isEn ? "Today's mood" : 'อารมณ์วันนี้')}
                            className="text-sm leading-none shrink-0"
                          >
                            {moodEmoji}
                          </span>
                        )}
                        {isResting && (
                          <span
                            title={isEn ? 'Rest Day' : 'วันพักใจ'}
                            aria-label={isEn ? 'Rest Day' : 'วันพักใจ'}
                            className="text-sm leading-none shrink-0"
                          >
                            🍃
                          </span>
                        )}
                        {isSelf && (
                          <span
                            data-senior-keep-size="true"
                            className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0"
                          >
                            {isEn ? 'You' : 'คุณ'}
                          </span>
                        )}
                        {hugsToday > 0 && (
                          <span
                            data-senior-keep-size="true"
                            title={
                              isEn
                                ? `Received ${hugsToday} hugs/cheers today`
                                : `ได้รับกอด/กำลังใจวันนี้ ${hugsToday} ครั้ง`
                            }
                            className="text-[10px] font-mono-num font-semibold px-1.5 py-0.5 rounded-md bg-rose-500/12 text-rose-700 dark:text-rose-300 whitespace-nowrap shrink-0"
                          >
                            🤍 {hugsToday}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {member.privacy?.shareCatsHighlight &&
                    typeof member.activeCatsCount === 'number' && (
                      <span
                        data-senior-keep-size="true"
                        className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D] shrink-0"
                      >
                        🐾 {member.activeCatsCount}
                      </span>
                    )}
                </div>

                {!isSelf && (
                  <div className="mt-3 pt-2.5 border-t border-black/6 dark:border-white/8 flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handleQuickHugMember(member)}
                      className="min-h-[34px] px-3 rounded-xl bg-white dark:bg-[#141D18] border border-rose-500/25 text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Heart className="w-3.5 h-3.5" />
                      <span>
                        {isResting
                          ? isEn
                            ? 'Send Rest-Day Warmth'
                            : 'ส่งกอดวันพักใจ'
                          : isEn
                          ? 'Send Warm Hug'
                          : 'ส่งกอดและกำลังใจ'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. SHARED CO-OP GOALS */}
      <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
            <h2 className="text-sm sm:text-base font-semibold">
              {isEn ? 'Shared Goals' : 'เป้าหมายร่วมกันของบ้าน'}
            </h2>
            <span className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
              ({room.sharedGoals.length}/{MAX_FAMILY_GOALS})
            </span>
          </div>
          {room.sharedGoals.length < MAX_FAMILY_GOALS && (
            <button
              type="button"
              onClick={() => {
                if (!isPro) {
                  onRequestPro?.('family');
                  return;
                }
                setShowCreateGoal((v) => !v);
              }}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {!isPro ? <Lock className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>
                {!isPro
                  ? isEn
                    ? 'New Shared Goal · PRO'
                    : 'สร้างเป้าหมายร่วมกัน · PRO'
                  : isEn
                  ? 'New Shared Goal'
                  : 'สร้างเป้าหมายร่วมกัน'}
              </span>
            </button>
          )}
        </div>

        {room.sharedGoals.length >= MAX_FAMILY_GOALS ? (
          <div className="rounded-2xl bg-amber-50/85 dark:bg-amber-950/30 border border-amber-400/45 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:text-amber-200 leading-relaxed">
            {isEn
              ? `Quota reached (${MAX_FAMILY_GOALS}/${MAX_FAMILY_GOALS} goals) — renew a completed goal or create more in Personal Goals!`
              : `ครบโควตา ${MAX_FAMILY_GOALS} เป้าหมายแล้ว — กดต่ออายุเป้าหมายเดิม หรือสร้างเป้าหมายส่วนตัวเพิ่มได้นะ`}
          </div>
        ) : (
          <div className="rounded-2xl bg-[#FFF9ED]/85 dark:bg-[#211C13]/75 border border-amber-400/35 px-3.5 py-2.5 text-[11px] text-[#5E6B63] dark:text-[#C5D1CA] leading-relaxed space-y-0.5">
            <p>
              {isEn
                ? `Each Family Space has up to ${MAX_FAMILY_GOALS} shared goals total (including completed ones), regardless of how many Pro members are in the room. Once completed, tap Renew Goal to keep going together — and invited members can join and check in for free!`
                : `แต่ละห้องครอบครัวมีเป้าหมายร่วมกันได้สูงสุด ${MAX_FAMILY_GOALS} ข้อ (นับรวมที่ทำจบแล้ว) ไม่ว่าในห้องจะมีสมาชิก Pro กี่คนก็ตาม เมื่อทำจบแล้วสามารถกด ต่ออายุเป้าหมายเดิม เพื่อลุยต่อด้วยกันได้ — ส่วนสมาชิกที่ถูกชวนเข้าร่วมและเช็กอินได้ฟรีเลย!`}
            </p>
            <p className="text-[10px] opacity-85">
              {isEn
                ? '🐾 Note: Family goal cat breeds can duplicate your personal cats.'
                : '🐾 หมายเหตุ: สายพันธุ์น้องแมวประจำเป้าหมายครอบครัวสามารถซ้ำกับน้องแมวส่วนตัวได้นะ'}
            </p>
          </div>
        )}

        {/* Local Mode: pick who is logging progress when multiple local members exist */}
        {!isCloudMode && membersList.length > 1 && (
          <div className="flex items-center gap-2 flex-wrap rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.03] px-3 py-2 text-xs">
            <span className="text-[#5E6B63] dark:text-[#98A69D]">
              {isEn ? 'Logging progress as:' : 'บันทึกความคืบหน้าในชื่อ:'}
            </span>
            {membersList.map((m) => (
              <button
                key={m.uid}
                type="button"
                onClick={() => setActiveContributorUid(m.uid)}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  (activeContributorUid || currentUid) === m.uid
                    ? 'bg-[#2F6B4F] text-white'
                    : 'bg-white dark:bg-white/8 border border-black/8 dark:border-white/10'
                }`}
              >
                {m.avatarEmoji} {m.displayName}
              </button>
            ))}
          </div>
        )}

        {/* Inline Shared Goal Creator */}
        {showCreateGoal && (
          <form
            onSubmit={handleCreateGoalSubmit}
            className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-[#2F6B4F]/25 p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D] min-w-0 flex-1 break-words">
                {isEn ? 'Create a Shared Goal Together' : 'ตั้งเป้าหมายใหม่ที่ทำร่วมกันทั้งบ้าน'}
              </div>
              <button
                type="button"
                onClick={() => setShowCreateGoal(false)}
                aria-label={isEn ? 'Close' : 'ปิด'}
                className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap gap-1.5">
              {COOP_GOAL_PRESETS.map((preset) => (
                <button
                  key={preset.titleTh}
                  type="button"
                  onClick={() => applyPresetGoal(preset)}
                  className="text-[11px] px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#141D18] border border-black/8 dark:border-white/12 hover:border-[#2F6B4F] transition-colors"
                >
                  + {isEn ? preset.titleEn : preset.titleTh}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] block mb-1">
                  {isEn ? 'Goal Title' : 'ชื่อเป้าหมายร่วมกัน'}
                </label>
                <input
                  type="text"
                  maxLength={100}
                  required
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  placeholder={isEn ? 'e.g. Save for Japan Trip Together' : 'เช่น ออมเงินทริปญี่ปุ่นด้วยกัน'}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-sm outline-none focus:border-[#2F6B4F]"
                />
              </div>

              <div>
                <label className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] block mb-1">
                  {isEn ? 'Life Dimension' : 'มิติชีวิต'}
                </label>
                <select
                  value={goalDimension}
                  onChange={(e) => setGoalDimension(e.target.value as LifeDimension)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs outline-none focus:border-[#2F6B4F]"
                >
                  {DIMENSIONS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {isEn ? d.labelEn : d.labelTh}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] block mb-1">
                  {isEn ? 'Target Date' : 'วันเป้าหมาย'}
                </label>
                <input
                  type="date"
                  value={goalDate}
                  onChange={(e) => setGoalDate(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs outline-none focus:border-[#2F6B4F]"
                />
              </div>

              {/* Tracking Mode Selector (Cumulative vs Periodic Frequency) */}
              <div className="sm:col-span-2 space-y-2 pt-1">
                <label className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D] block">
                  {isEn ? 'Goal Tracking Style' : 'รูปแบบการตั้งเป้า'}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setGoalTrackingMode('cumulative')}
                    className={`rounded-xl border px-3 py-2 text-left transition-all ${
                      goalTrackingMode === 'cumulative'
                        ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 text-[#1A2620] dark:text-white'
                        : 'border-black/10 dark:border-white/12 bg-white dark:bg-[#101714] text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    <div className="text-xs font-semibold">
                      🎯 {isEn ? 'Cumulative Total' : 'เป้าหมายรวม (สะสมยอดทั้งหมด)'}
                    </div>
                    <div className="text-[10px] opacity-80 mt-0.5">
                      {isEn ? 'Accumulate continuously until 100%' : 'สะสมยอดต่อเนื่องจนครบ 100%'}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGoalTrackingMode('periodic')}
                    className={`rounded-xl border px-3 py-2 text-left transition-all ${
                      goalTrackingMode === 'periodic'
                        ? 'border-[#2F6B4F] bg-[#2F6B4F]/10 text-[#1A2620] dark:text-white'
                        : 'border-black/10 dark:border-white/12 bg-white dark:bg-[#101714] text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    <div className="text-xs font-semibold">
                      🔄 {isEn ? 'Periodic Frequency' : 'เป้าหมายย่อยตามรอบความถี่'}
                    </div>
                    <div className="text-[10px] opacity-80 mt-0.5">
                      {isEn ? 'Reset every day / week / month' : 'รีเซ็ตยอดตามรอบ วัน / สัปดาห์ / เดือน'}
                    </div>
                  </button>
                </div>

                {goalTrackingMode === 'periodic' && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'daily' as const, th: 'ต่อวัน', en: 'Per Day' },
                        { id: 'weekly' as const, th: 'ต่อสัปดาห์', en: 'Per Week' },
                        { id: 'monthly' as const, th: 'ต่อเดือน', en: 'Per Month' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setGoalFrequency(opt.id)}
                        className={`min-h-[36px] rounded-xl border text-xs font-semibold transition-all ${
                          goalFrequency === opt.id
                            ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                            : 'bg-white dark:bg-[#101714] border-black/10 dark:border-white/12 text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                      >
                        {isEn ? opt.en : opt.th}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className={`grid gap-2 sm:col-span-2 ${goalTrackingMode === 'cumulative' ? 'grid-cols-3' : 'grid-cols-2'}`}>
                <div>
                  <label className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] block mb-1">
                    {goalTrackingMode === 'cumulative'
                      ? isEn
                        ? 'Total Target'
                        : 'เป้ารวมทั้งหมด'
                      : isEn
                      ? 'Target per Cycle'
                      : 'เป้าหมายต่อรอบ'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={goalTarget}
                    onChange={(e) => setGoalTarget(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs font-mono-num outline-none focus:border-[#2F6B4F]"
                  />
                </div>
                {goalTrackingMode === 'cumulative' && (
                  <div>
                    <label className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] block mb-1">
                      {isEn ? 'Quick Step' : 'กดเพิ่มครั้งละ'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={goalStep}
                      onChange={(e) => setGoalStep(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs font-mono-num outline-none focus:border-[#2F6B4F]"
                    />
                  </div>
                )}
                <div>
                  <label className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] block mb-1">
                    {isEn ? 'Unit' : 'หน่วย'}
                  </label>
                  <input
                    type="text"
                    maxLength={24}
                    value={goalUnit}
                    onChange={(e) => setGoalUnit(e.target.value)}
                    placeholder={isEn ? 'times / THB / km' : 'ครั้ง / บาท / กม.'}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs outline-none focus:border-[#2F6B4F]"
                  />
                </div>
              </div>

              {/* Real-time Summary Preview */}
              <div className="sm:col-span-2 rounded-xl bg-[#EEF6F0] dark:bg-[#14241B] border border-[#2F6B4F]/25 px-3 py-2 text-[11px] text-[#224C37] dark:text-[#9CD4B5]">
                {goalTrackingMode === 'cumulative'
                  ? isEn
                    ? `Summary: Cumulative family target of ${(Number(goalTarget) || 0).toLocaleString(locale)} ${goalUnit || 'units'} (never resets until 100% reached).`
                    : `สรุป: ตั้งเป้ารวมสะสม ${(Number(goalTarget) || 0).toLocaleString(locale)} ${goalUnit || 'หน่วย'} (สะสมต่อเนื่องไม่รีเซ็ตจนกว่าจะครบ 100%)`
                  : goalFrequency === 'daily'
                  ? isEn
                    ? `Summary: ${(Number(goalTarget) || 0).toLocaleString(locale)} ${goalUnit || 'units'} per day (resets every morning).`
                    : `สรุป: คุณตั้งเป้าทำ ${(Number(goalTarget) || 0).toLocaleString(locale)} ${goalUnit || 'หน่วย'} ต่อวัน (ระบบจะรีเซ็ตยอดเริ่มต้นใหม่ทุกวัน)`
                  : goalFrequency === 'weekly'
                  ? isEn
                    ? `Summary: ${(Number(goalTarget) || 0).toLocaleString(locale)} ${goalUnit || 'units'} per week (resets every Monday morning).`
                    : `สรุป: คุณตั้งเป้าทำ ${(Number(goalTarget) || 0).toLocaleString(locale)} ${goalUnit || 'หน่วย'} ต่อสัปดาห์ (ระบบจะรีเซ็ตยอดเริ่มต้นใหม่ทุกเช้าวันจันทร์)`
                  : isEn
                  ? `Summary: ${(Number(goalTarget) || 0).toLocaleString(locale)} ${goalUnit || 'units'} per month (resets on the 1st of each month).`
                  : `สรุป: คุณตั้งเป้าทำ ${(Number(goalTarget) || 0).toLocaleString(locale)} ${goalUnit || 'หน่วย'} ต่อเดือน (ระบบจะรีเซ็ตยอดเริ่มต้นใหม่ทุกวันที่ 1 ของเดือน)`}
              </div>
            </div>

            {/* Optional: Promote existing personal goal into family room */}
            {shareablePersonalGoals.length > 0 && onSharePersonalGoal && (
              <div className="pt-2 border-t border-black/8 dark:border-white/10 space-y-1.5">
                <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'Or bring an existing personal goal to share:' : 'หรือดึงเป้าหมายที่มีอยู่แล้วมาชวนทำด้วยกัน:'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {shareablePersonalGoals.slice(0, 4).map((pg) => (
                    <button
                      key={pg.id}
                      type="button"
                      onClick={() => {
                        void onSharePersonalGoal(pg);
                        setShowCreateGoal(false);
                      }}
                      className="text-[11px] px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#141D18] border border-black/10 dark:border-white/12 hover:border-[#2F6B4F]"
                    >
                      🔗 {pg.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreateGoal(false)}
                className="min-h-[40px] px-4 rounded-xl border border-black/10 dark:border-white/15 text-xs font-medium"
              >
                {isEn ? 'Cancel' : 'ยกเลิก'}
              </button>
              <button
                type="submit"
                disabled={busyAction || !goalTitle.trim()}
                className="min-h-[40px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-medium disabled:opacity-50"
              >
                {isEn ? 'Save Shared Goal' : 'เพิ่มเป้าหมายครอบครัว'}
              </button>
            </div>
          </form>
        )}

        {/* Shared Goals List */}
        {room.sharedGoals.length === 0 ? (
          <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.03] border border-dashed border-black/12 dark:border-white/15 p-6 text-center space-y-2.5">
            <div className="text-2xl">🌱🐾</div>
            <div className="text-sm font-semibold">
              {isEn ? 'No shared goals yet' : 'ยังไม่มีเป้าหมายร่วมกันในบ้านนี้'}
            </div>
            <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] max-w-md mx-auto leading-relaxed">
              {isEn
                ? 'Start a fun shared goal—like saving for a trip, walking together, or cooking at home—to unlock Mochi & Matcha together!'
                : 'ลองสร้างเป้าหมายเล็กๆ ที่ทำร่วมกัน เช่น ออมเงินทริปครอบครัว หรือออกกำลังกายสะสมด้วยกัน เพื่อปลดล็อกน้องโมจิ & มัทฉะกันนะ'}
            </p>
            <button
              type="button"
              onClick={() => setShowCreateGoal(true)}
              className="min-h-[38px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isEn ? 'Create First Shared Goal' : 'สร้างเป้าหมายร่วมกันแรก'}</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {[...activeGoals, ...completedGoals].map((goal: FamilySharedGoal) => {
              const famStatus = getFamilyGoalPeriodStatus(goal, getLogicalTodayKey(customDayStart));
              const pct = famStatus.progressPct;
              const dim = DIMENSION_MAP[goal.dimension];
              const step =
                famStatus.trackingMode === 'periodic' && famStatus.periodTarget <= 12
                  ? 1
                  : goal.dailyStepHint || Math.max(1, Math.round(goal.targetTotal / 20));
              const customVal = customLogValues[goal.id] ?? '';
              const stackedPeriodOpts =
                famStatus.trackingMode === 'periodic'
                  ? {
                      isEn,
                      periodKey: famStatus.periodKey,
                      periodLogged: famStatus.periodLogged,
                      periodTarget: famStatus.periodTarget,
                    }
                  : { isEn };
              const stackedProgress = buildFamilyGoalStackedProgress(goal, room, stackedPeriodOpts);
              const contributionsSegments = stackedProgress.segments;

              const goalCatStats = computeCoopGoalCatStats(
                goal,
                coopStats?.sharedCatCare?.[getFamilyGoalCatCareKey(goal.id)]
              );

              return (
                <div
                  key={goal.id}
                  className={`rounded-2xl p-4 border space-y-3 ${
                    famStatus.isComplete
                      ? 'bg-emerald-50/60 dark:bg-emerald-950/15 border-emerald-500/30'
                      : 'bg-[#FAF8F4] dark:bg-white/[0.04] border-black/8 dark:border-white/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="w-11 h-11 p-0.5 rounded-2xl bg-white dark:bg-[#141D18] border border-black/8 dark:border-white/10 flex items-end justify-center overflow-visible shrink-0">
                        <UnifiedCatAvatar
                          familyGoal={goal}
                          familyCare={coopStats?.sharedCatCare?.[getFamilyGoalCatCareKey(goal.id)]}
                          animState={famStatus.isComplete ? 'happy' : undefined}
                          size={40}
                          language={language}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold break-words">{goal.title}</span>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/10 text-[#425249] dark:text-[#C5D1CA]">
                            {famStatus.trackingMode === 'cumulative' ? '🎯' : '🔄'}{' '}
                            {isEn ? famStatus.frequencyBadgeEn : famStatus.frequencyBadgeTh}
                          </span>
                          {goal.currentTotal <= 0 && (
                            <span className="text-[10px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                              · {isEn ? 'Pending reveal (?)' : 'รอเปิดตัว (?)'}
                            </span>
                          )}
                          {famStatus.isComplete && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-600 text-white">
                              🎉 {isEn ? famStatus.doneLabelEn : famStatus.doneLabelTh}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span style={{ color: dim?.accentHex }}>
                            {isEn ? dim?.labelEn : dim?.labelTh}
                          </span>
                          <span>•</span>
                          <span className="font-mono-num">
                            {isEn ? famStatus.periodLabelEn : famStatus.periodLabelTh}:{' '}
                            {famStatus.periodLogged.toLocaleString(locale)} /{' '}
                            {famStatus.periodTarget.toLocaleString(locale)} {goal.unit} ({pct}%)
                          </span>
                        </div>
                      </div>
                    </div>

                    {!goal.completed && (
                      <button
                        type="button"
                        onClick={() => void onDeleteSharedGoal(goal.id)}
                        aria-label={isEn ? 'Delete shared goal' : 'ลบเป้าหมายร่วมกัน'}
                        className="p-1.5 rounded-lg text-[#5E6B63] hover:text-rose-600 hover:bg-rose-500/10 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Combined Multi-Member Stacked Progress Bar (Single Source of Truth) */}
                  <FamilyStackedProgressBar
                    goal={goal}
                    familyRoom={room}
                    isEn={isEn}
                    heightClass="h-2.5"
                    periodKey={stackedPeriodOpts.periodKey}
                    periodLogged={stackedPeriodOpts.periodLogged}
                    periodTarget={stackedPeriodOpts.periodTarget}
                  />

                  {/* Warm Per-Member Contribution Breakdown (Flex Wrap — Never Squished Vertically) */}
                  {contributionsSegments.length > 0 && (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-[#425249] dark:text-[#B8C7BE]">
                      {contributionsSegments.map((seg, idx) => {
                        const isSelf = seg.uid === currentUid;
                        const displayLabel = isSelf
                          ? isEn
                            ? 'You'
                            : 'คุณ'
                          : seg.name;
                        return (
                          <React.Fragment key={seg.uid}>
                            {idx > 0 && (
                              <span className="text-[#8FA095] select-none" aria-hidden="true">
                                •
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white dark:bg-[#141D18] border border-black/8 dark:border-white/10 whitespace-nowrap">
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: seg.colorHex }}
                                aria-hidden="true"
                              />
                              <span>{seg.avatar || '🐾'}</span>
                              <span>
                                {isEn
                                  ? `${displayLabel} did ${seg.amount.toLocaleString(locale)} ${goal.unit}`
                                  : `${displayLabel}ทำไป ${seg.amount.toLocaleString(locale)} ${goal.unit}`}
                              </span>
                            </span>
                          </React.Fragment>
                        );
                      })}
                    </div>
                  )}

                  {/* Quick Progress Controls + Warm Cheer Sticker Button */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {!goal.completed ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() =>
                            void onLogSharedGoalProgress(
                              goal.id,
                              step,
                              !isCloudMode ? activeContributorUid : undefined
                            )
                          }
                          className="min-h-[38px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            +{step.toLocaleString(locale)} {goal.unit}
                          </span>
                        </button>

                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0.1}
                            step="any"
                            value={customVal}
                            onChange={(e) =>
                              setCustomLogValues((prev) => ({ ...prev, [goal.id]: e.target.value }))
                            }
                            placeholder={isEn ? 'Amount' : 'ระบุจำนวน...'}
                            className="w-24 sm:w-28 min-h-[38px] px-2.5 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs font-mono-num outline-none focus:border-[#2F6B4F]"
                          />
                          <button
                            type="button"
                            disabled={
                              busyAction ||
                              !(Number.isFinite(Number(customVal)) && Number(customVal) > 0)
                            }
                            onClick={() => {
                              const amt = Number(customVal);
                              if (Number.isFinite(amt) && amt > 0) {
                                void onLogSharedGoalProgress(
                                  goal.id,
                                  amt,
                                  !isCloudMode ? activeContributorUid : undefined
                                );
                                setCustomLogValues((prev) => ({ ...prev, [goal.id]: '' }));
                              }
                            }}
                            className="min-h-[38px] px-3 rounded-xl bg-white dark:bg-[#141D18] border border-black/12 dark:border-white/15 hover:border-[#2F6B4F] text-xs font-medium whitespace-nowrap disabled:opacity-40"
                          >
                            {isEn ? 'Log' : 'บันทึก'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                          ✨ {isEn ? 'Goal achieved together!' : 'ช่วยกันทำสำเร็จครบเป้าแล้ว!'}
                        </span>
                        {onRenewSharedGoal && (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => void onRenewSharedGoal(goal.id)}
                            className="min-h-[36px] px-3 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                            <span>{isEn ? 'Renew Goal' : 'ต่ออายุเป้าหมายเดิม'}</span>
                          </button>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => void handleGoalWarmCheer(goal)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-400/40 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                    >
                      <span>🐾</span>
                      <span>{isEn ? 'Send Cheer' : 'ส่งกำลังใจ'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3.5 SHARED FAMILY CALENDAR & HOUSE LIST (When Selective Sharing Enabled) */}
      {effectivePrivacy.shareFamilyCalendarAndList && (
        <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
              <h2 className="text-sm sm:text-base font-semibold">
                {isEn
                  ? 'Family Calendar & House List'
                  : 'ปฏิทินนัดหมายครอบครัว & ลิสต์ของใช้/มื้ออาหารในบ้าน'}
              </h2>
            </div>
            <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
              {isEn ? 'Shared with home members only' : 'แชร์เฉพาะคนในบ้าน'}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Shared Family Calendar Appointments */}
            <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.03] border border-black/8 dark:border-white/10 p-3.5 space-y-3">
              <div className="text-xs font-semibold flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D]" />
                <span>{isEn ? 'Upcoming Family Plans' : 'นัดหมายสำคัญของครอบครัว'}</span>
              </div>

              {onAddCalendarItem && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!calTitle.trim()) return;
                    await onAddCalendarItem({
                      title: calTitle.trim(),
                      date: calDate || getDefaultTargetDate(0),
                      time: calTime || undefined,
                    });
                    setCalTitle('');
                  }}
                  className="flex flex-wrap gap-1.5"
                >
                  <input
                    type="text"
                    maxLength={100}
                    value={calTitle}
                    onChange={(e) => setCalTitle(e.target.value)}
                    placeholder={isEn ? 'e.g. Dinner with family...' : 'เช่น นัดกินข้าวบ้านคุณแม่...'}
                    className="flex-1 min-w-[140px] min-h-[36px] px-2.5 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs outline-none focus:border-[#2F6B4F]"
                  />
                  <input
                    type="date"
                    value={calDate}
                    onChange={(e) => setCalDate(e.target.value)}
                    className="min-h-[36px] px-2 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs"
                  />
                  <TimePickerInput
                    value={calTime}
                    language={language}
                    onChange={(val) => setCalTime(val)}
                    ariaLabel={isEn ? 'Event time' : 'เวลานัดหมาย'}
                    className="min-h-[36px] px-2 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={!calTitle.trim() || busyAction}
                    className="min-h-[36px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium disabled:opacity-45"
                  >
                    + {isEn ? 'Add' : 'เพิ่ม'}
                  </button>
                </form>
              )}

              <div className="space-y-2">
                {(room.sharedCalendarItems || []).length === 0 ? (
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] py-2">
                    {isEn ? 'No family events yet.' : 'ยังไม่มีนัดหมายครอบครัวเร็วๆ นี้'}
                  </p>
                ) : (
                  (room.sharedCalendarItems || []).map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-xl bg-white dark:bg-[#141D18] border border-black/6 dark:border-white/8 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold break-words">{ev.title}</div>
                        <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5">
                          📅 {ev.date}
                          {ev.time ? ` • ${ev.time}` : ''} · {ev.addedByName}
                        </div>
                      </div>
                      {onDeleteCalendarItem && (
                        <button
                          type="button"
                          onClick={() => void onDeleteCalendarItem(ev.id)}
                          className="p-1.5 rounded-lg text-[#5E6B63] hover:text-rose-600 shrink-0"
                          aria-label={isEn ? 'Remove event' : 'ลบนัดหมาย'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Shared House Shopping & Meal List */}
            <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.03] border border-black/8 dark:border-white/10 p-3.5 space-y-3">
              <div className="text-xs font-semibold flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300" />
                <span>{isEn ? 'House Shopping & Meal Ideas' : 'ลิสต์ของใช้เข้าบ้าน & มื้ออาหาร'}</span>
              </div>

              {onAddHouseItem && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!houseTitle.trim()) return;
                    await onAddHouseItem({ title: houseTitle.trim(), kind: houseKind });
                    setHouseTitle('');
                  }}
                  className="flex flex-wrap gap-1.5"
                >
                  <select
                    value={houseKind}
                    onChange={(e) => setHouseKind(e.target.value as 'shopping' | 'meal')}
                    className="min-h-[36px] px-2 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs"
                  >
                    <option value="shopping">{isEn ? '🛒 Buy' : '🛒 ของใช้'}</option>
                    <option value="meal">{isEn ? '🍽️ Meal' : '🍽️ มื้ออาหาร'}</option>
                  </select>
                  <input
                    type="text"
                    maxLength={100}
                    value={houseTitle}
                    onChange={(e) => setHouseTitle(e.target.value)}
                    placeholder={
                      houseKind === 'meal'
                        ? isEn
                          ? 'Dinner idea...'
                          : 'เช่น เย็นนี้ทำต้มจืดเต้าหู้...'
                        : isEn
                        ? 'Groceries or supplies...'
                        : 'เช่น ไข่ไก่, ขนมแมวเลีย...'
                    }
                    className="flex-1 min-w-[140px] min-h-[36px] px-2.5 rounded-xl bg-white dark:bg-[#101714] border border-black/10 dark:border-white/15 text-xs outline-none focus:border-[#2F6B4F]"
                  />
                  <button
                    type="submit"
                    disabled={!houseTitle.trim() || busyAction}
                    className="min-h-[36px] px-3 rounded-xl bg-[#2F6B4F] text-white text-xs font-medium disabled:opacity-45"
                  >
                    + {isEn ? 'Add' : 'เพิ่ม'}
                  </button>
                </form>
              )}

              <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
                {(room.sharedHouseList || []).length === 0 ? (
                  <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] py-2">
                    {isEn ? 'No house items yet.' : 'ยังไม่มีรายการของใช้หรือมื้ออาหาร'}
                  </p>
                ) : (
                  (room.sharedHouseList || []).map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl bg-white dark:bg-[#141D18] border border-black/6 dark:border-white/8 px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => void onToggleHouseItem?.(item.id)}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left"
                      >
                        <span
                          className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                            item.checked
                              ? 'bg-[#2F6B4F] border-[#2F6B4F] text-white'
                              : 'border-black/25 dark:border-white/25'
                          }`}
                        >
                          {item.checked && <Check className="w-3 h-3" />}
                        </span>
                        <span className="shrink-0">
                          {item.kind === 'meal' ? (
                            <Utensils className="w-3.5 h-3.5 text-amber-600" />
                          ) : (
                            <ShoppingBag className="w-3.5 h-3.5 text-[#2F6B4F]" />
                          )}
                        </span>
                        <span
                          className={`text-xs break-words ${
                            item.checked ? 'line-through text-[#8FA095]' : ''
                          }`}
                        >
                          {item.title}
                        </span>
                      </button>
                      {onDeleteHouseItem && (
                        <button
                          type="button"
                          onClick={() => void onDeleteHouseItem(item.id)}
                          className="p-1 rounded-lg text-[#5E6B63] hover:text-rose-600 shrink-0"
                          aria-label={isEn ? 'Remove item' : 'ลบรายการ'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 4. FAMILY CO-OP SECRET CATS COLLECTION */}
      <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <h2 className="text-sm sm:text-base font-semibold">
              {isEn ? 'Family Co-op Secret Cats' : 'แมวซีเคร็ตสายพันธุ์ครอบครัว'}
            </h2>
          </div>
          {onOpenSanctuary && (
            <button
              type="button"
              onClick={onOpenSanctuary}
              className="text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] hover:underline"
            >
              {isEn ? 'Visit Cat House →' : 'ไปดูในบ้านแมว →'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {FAMILY_SECRET_CAT_IDS.map((sid) => {
            const meta = SECRET_CAT_MAP[sid];
            const isUnlocked = unlockedSecretIds.has(sid);
            const careState = coopStats.sharedCatCare?.[sid];
            const progressInfo =
              sid === 'secret_harmony_twins'
                ? {
                    cur: Math.min(7, coopStats.streakDays),
                    max: 7,
                    unitTh: 'วัน',
                    unitEn: 'days',
                    labelTh: 'ทำเป้าหมายครอบครัวต่อเนื่องครบ 7 วัน',
                    labelEn: '7 consecutive family care days',
                  }
                : sid === 'secret_cozy_homemaker'
                ? {
                    cur: Math.min(15, coopStats.choreCheckIns),
                    max: 15,
                    unitTh: 'ครั้ง',
                    unitEn: 'times',
                    labelTh: 'ช่วยกันทำงานบ้าน/จัดบ้านครบ 15 ครั้ง',
                    labelEn: '15 shared chore/homemaking check-ins',
                  }
                : {
                    cur: Math.min(10, coopStats.activeCheckIns),
                    max: 10,
                    unitTh: 'ครั้ง',
                    unitEn: 'times',
                    labelTh: 'ชวนกันออกกำลังกาย/เดินวิ่งครบ 10 ครั้ง',
                    labelEn: '10 shared exercise/walking check-ins',
                  };
            const pct = Math.min(
              100,
              Math.round((progressInfo.cur / Math.max(1, progressInfo.max)) * 100)
            );

            return (
              <div
                key={sid}
                className={`rounded-2xl p-3.5 border flex flex-col justify-between gap-3 ${
                  isUnlocked
                    ? 'bg-gradient-to-br from-[#FAF8F4] to-[#F1F8F3] dark:from-[#1B2720] dark:to-[#16211B] border-[#2F6B4F]/35'
                    : 'bg-[#FAF8F4] dark:bg-white/[0.03] border-black/8 dark:border-white/10'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-16 h-16 rounded-2xl bg-white dark:bg-[#101714] border border-black/6 dark:border-white/10 flex items-center justify-center shrink-0">
                    <CatSvg
                      coat={meta.baseCoat}
                      secretId={sid}
                      stage={
                        isUnlocked
                          ? getCatStageInfo(careState?.bondingXp ?? 0).stage
                          : 1
                      }
                      progressPercent={
                        isUnlocked
                          ? getSecretCatGrowthProgressPercent(careState?.bondingXp ?? 0)
                          : undefined
                      }
                      locked={!isUnlocked}
                      size={58}
                      animState={isUnlocked ? 'happy' : 'idle'}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold leading-snug">
                      {isEn ? meta.nameEn : meta.nameTh}
                    </div>
                    <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] mt-0.5 leading-snug">
                      {isUnlocked
                        ? isEn
                          ? meta.buffShortEn
                          : meta.buffShortTh
                        : isEn
                        ? progressInfo.labelEn
                        : progressInfo.labelTh}
                    </div>
                  </div>
                </div>

                {isUnlocked ? (
                  <div className="space-y-2">
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-300 flex flex-wrap items-center justify-between gap-1">
                      <span className="font-semibold">
                        ✨ {isEn ? 'Family Care' : 'ช่วยกันดูแลได้ทั้งบ้าน'}
                      </span>
                      {careState?.lastCaredByName && (
                        <span className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] break-words">
                          {isEn ? `Last: ${careState.lastCaredByName}` : `ล่าสุด: ${careState.lastCaredByName}`}
                        </span>
                      )}
                    </div>
                    {onCareFamilyCat && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => void onCareFamilyCat(sid, 'pet')}
                          className="flex-1 min-h-[34px] px-2.5 rounded-xl bg-white dark:bg-[#141D18] border border-black/10 dark:border-white/15 hover:border-[#2F6B4F] text-[11px] font-medium whitespace-nowrap"
                        >
                          🤍 {isEn ? 'Pet' : 'ลูบหัว'} ({careState?.petCount || 0})
                        </button>
                        <button
                          type="button"
                          disabled={busyAction || sharedTreats <= 0}
                          onClick={() => void onCareFamilyCat(sid, 'treat')}
                          className="flex-1 min-h-[34px] px-2.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-[11px] font-medium whitespace-nowrap disabled:opacity-45"
                        >
                          🐟 {isEn ? 'Treat' : 'ป้อนขนม'} ({careState?.treatCount || 0})
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                      <span>{isEn ? meta.buffShortEn : meta.buffShortTh}</span>
                      <span className="whitespace-nowrap">
                        {progressInfo.cur}/{progressInfo.max}{' '}
                        {isEn ? progressInfo.unitEn : progressInfo.unitTh}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: meta.accentHex }}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. WARM FAMILY CHEERS BOARD */}
      <section className="rounded-3xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Heart className="w-4 h-4 text-rose-500" />
            <h2 className="text-sm sm:text-base font-semibold">
              {isEn ? 'Warm Cheers & Hugs Board' : 'กล่องส่งกอดและกำลังใจประจำบ้าน'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {(() => {
              const myHugsToday = countMemberHugsReceivedToday(
                room,
                currentUid,
                getLogicalTodayKey(customDayStart)
              );
              if (myHugsToday <= 0) return null;
              return (
                <span className="text-[11px] font-mono-num font-semibold px-2 py-0.5 rounded-lg bg-rose-500/12 text-rose-700 dark:text-rose-300 whitespace-nowrap">
                  🤍 {isEn ? `Today: ${myHugsToday}` : `ได้รับวันนี้ ${myHugsToday}`}
                </span>
              );
            })()}
            <span className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
              {room.totalCheersSent || 0} {isEn ? 'cheers' : 'ครั้ง'}
            </span>
          </div>
        </div>

        {/* One-Tap Warm Presets */}
        <div className="flex flex-wrap gap-1.5">
          {QUICK_CHEER_PRESETS.map((preset) => (
            <button
              key={preset.th}
              type="button"
              onClick={() =>
                void onSendCheer({
                  emoji: preset.emoji,
                  message: isEn ? preset.en : preset.th,
                  toUid: cheerTargetUid !== 'all' ? cheerTargetUid : undefined,
                  toName:
                    cheerTargetUid !== 'all'
                      ? membersList.find((m) => m.uid === cheerTargetUid)?.displayName
                      : undefined,
                })
              }
              className="text-xs px-3 py-1.5 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 hover:border-rose-400 hover:bg-rose-500/5 transition-colors"
            >
              {preset.emoji} {isEn ? preset.en : preset.th}
            </button>
          ))}
        </div>

        {/* Custom Cheer Form */}
        <form onSubmit={handleSendCheerSubmit} className="flex flex-col sm:flex-row gap-2">
          {membersList.length > 1 && (
            <select
              value={cheerTargetUid}
              onChange={(e) => setCheerTargetUid(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/15 text-xs outline-none focus:border-[#2F6B4F] sm:w-40"
            >
              <option value="all">{isEn ? 'To Everyone' : 'ถึงทุกคนในบ้าน'}</option>
              {membersList
                .filter((m) => m.uid !== currentUid)
                .map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.avatarEmoji} {m.displayName}
                  </option>
                ))}
            </select>
          )}

          <div className="flex items-center gap-1.5 flex-1">
            <select
              value={cheerEmoji}
              onChange={(e) => setCheerEmoji(e.target.value)}
              aria-label="Emoji"
              className="min-h-[40px] px-2 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/15 text-base outline-none"
            >
              {['🫂', '💛', '✨', '🐾', '☁️', '🍵', '🌸'].map((em) => (
                <option key={em} value={em}>
                  {em}
                </option>
              ))}
            </select>
            <input
              type="text"
              maxLength={140}
              value={cheerText}
              onChange={(e) => setCheerText(e.target.value)}
              placeholder={
                isEn ? 'Write a short warm note to your family...' : 'เขียนข้อความอุ่นๆ ส่งให้คนในบ้าน...'
              }
              className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/15 text-xs sm:text-sm outline-none focus:border-[#2F6B4F]"
            />
            <button
              type="submit"
              disabled={!cheerText.trim() || busyAction}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isEn ? 'Send' : 'ส่ง'}</span>
            </button>
          </div>
        </form>

        {/* Recent Cheers Feed */}
        {room.cheers && room.cheers.length > 0 && (
          <div className="space-y-2 pt-1 max-h-60 overflow-y-auto pr-1">
            {room.cheers.slice(0, 12).map((c: FamilyCheerMessage) => (
              <div
                key={c.id}
                className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/8 px-3.5 py-2.5 flex items-start gap-2.5"
              >
                <span className="text-lg shrink-0 leading-none mt-0.5">{c.emoji}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] flex flex-wrap items-center gap-1">
                    <span className="font-semibold text-[#1A2620] dark:text-[#EDF2EE]">
                      {c.fromName}
                    </span>
                    {c.toName && (
                      <>
                        <span>→</span>
                        <span className="font-medium">{c.toName}</span>
                      </>
                    )}
                  </div>
                  <p className="text-xs sm:text-[13px] mt-0.5 leading-relaxed break-words">
                    {c.message}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
