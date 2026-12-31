import React, { useMemo, useState } from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import {
  Award,
  BarChart3,
  CheckCircle2,
  Fish,
  Flame,
  Heart,
  History,
  Home,
  Lock,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { DIMENSIONS } from '../data/dimensions';
import {
  getApprovedFamilyMemberCount,
  getRoomCoopStats,
} from '../services/familySyncService';
import { getFamilyGoalPeriodStatus } from '../utils/goalPeriod';
import type { AppLanguage, FamilyRoom } from '../types/journal';
import { ErrorBoundary } from './ErrorBoundary';

interface FamilyBalanceInsightsPanelProps {
  familyRoom?: FamilyRoom | null;
  language: AppLanguage;
  todayKey: string;
  showEmptyCta?: boolean;
  onOpenFamilyManage?: () => void;
  onCreateFamilyGoal?: () => void;
}

export const FamilyBalanceInsightsPanel: React.FC<FamilyBalanceInsightsPanelProps> = ({
  familyRoom,
  language,
  todayKey,
  showEmptyCta = true,
  onOpenFamilyManage,
  onCreateFamilyGoal,
}) => {
  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';

  const analytics = useMemo(() => {
    if (!familyRoom) return null;
    const goals = familyRoom.sharedGoals || [];
    const coopStats = getRoomCoopStats(familyRoom);
    const memberCount = getApprovedFamilyMemberCount(familyRoom);

    const perDim = DIMENSIONS.map((dim) => {
      const dimGoals = goals.filter((g) => g.dimension === dim.id);
      let avgPct = 0;
      if (dimGoals.length > 0) {
        const sumPct = dimGoals.reduce((sum, fg) => {
          const st = getFamilyGoalPeriodStatus(fg, todayKey);
          return sum + Math.min(100, Math.max(0, st.progressPct));
        }, 0);
        avgPct = Math.round(sumPct / dimGoals.length);
      }
      return {
        dimensionId: dim.id,
        label: isEn ? dim.labelEn : dim.labelTh,
        accentHex: dim.accentHex,
        score: avgPct,
        goalCount: dimGoals.length,
      };
    });

    const overallAvgPct =
      goals.length > 0
        ? Math.round(
            goals.reduce((sum, fg) => {
              const st = getFamilyGoalPeriodStatus(fg, todayKey);
              return sum + Math.min(100, Math.max(0, st.progressPct));
            }, 0) / goals.length
          )
        : 0;

    const doneTodayCount = goals.filter(
      (fg) => getFamilyGoalPeriodStatus(fg, todayKey).isComplete
    ).length;

    const memberTotalsMap: Record<string, { uid: string; name: string; checkIns: number; totalAmount: number }> = {};
    Object.values(familyRoom.members || {}).forEach((m) => {
      if (m.status && m.status !== 'approved') return;
      memberTotalsMap[m.uid] = {
        uid: m.uid,
        name: m.displayName || (isEn ? 'Member' : 'สมาชิก'),
        checkIns: 0,
        totalAmount: 0,
      };
    });

    for (const fg of goals) {
      Object.entries(fg.contributions || {}).forEach(([uid, contrib]) => {
        const amount = Number(contrib?.amount || 0);
        if (!memberTotalsMap[uid]) {
          memberTotalsMap[uid] = {
            uid,
            name: contrib?.displayName || (isEn ? 'Member' : 'สมาชิก'),
            checkIns: 0,
            totalAmount: 0,
          };
        }
        if (amount > 0) {
          memberTotalsMap[uid].checkIns += 1;
          memberTotalsMap[uid].totalAmount += amount;
        }
      });
    }

    const memberRanking = Object.values(memberTotalsMap).sort(
      (a, b) => b.totalAmount - a.totalAmount || b.checkIns - a.checkIns
    );
    const maxMemberAmount = Math.max(1, ...memberRanking.map((m) => m.totalAmount));

    return {
      goals,
      coopStats,
      memberCount,
      perDim,
      overallAvgPct,
      doneTodayCount,
      memberRanking,
      maxMemberAmount,
    };
  }, [familyRoom, isEn, todayKey]);

  if (!familyRoom || !analytics) {
    if (!showEmptyCta) return null;
    return (
      <section className="rounded-3xl bg-gradient-to-br from-[#FFFBF3] to-[#F4FAF6] dark:from-[#211C13] dark:to-[#15221B] border-2 border-amber-400/40 p-6 text-center space-y-3">
        <div className="text-3xl">📊🏡</div>
        <h2 className="text-base font-bold">
          {isEn ? 'Family Balance & Insights' : 'กราฟสมดุลเป้าหมายครอบครัว'}
        </h2>
        <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D] max-w-md mx-auto leading-relaxed">
          {isEn
            ? 'Create or join a Family Space to track shared goal balance across 6 dimensions and see everyone’s contributions together.'
            : 'สร้างหรือเข้าร่วมบ้านครอบครัว เพื่อดูกราฟสมดุลเป้าหมายทั้ง 6 มิติและการร่วมแรงร่วมใจของสมาชิกทุกคน'}
        </p>
        {onOpenFamilyManage && (
          <button
            type="button"
            onClick={onOpenFamilyManage}
            className="min-h-[42px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            ⚙️ {isEn ? 'Manage Family Space' : 'จัดการบ้านครอบครัว / รับรหัสเชิญ'}
          </button>
        )}
      </section>
    );
  }

  return (
    <section
      aria-label={isEn ? 'Family Balance Insights' : 'กราฟสมดุลครอบครัว'}
      className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300 font-medium">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>{isEn ? 'Family Balance Insights' : 'กราฟสมดุลครอบครัว'}</span>
          </div>
          <h2 className="text-lg sm:text-xl font-semibold mt-0.5">
            {familyRoom.roomName || (isEn ? 'Our Family Space' : 'บ้านครอบครัวของเรา')}
          </h2>
          <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
            {isEn
              ? 'Overview of shared goals progress across 6 life dimensions and household teamwork'
              : 'สรุปความคืบหน้าเป้าหมายส่วนกลางทั้ง 6 มิติชีวิตและการช่วยกันของสมาชิกในบ้าน'}
          </p>
        </div>
        {analytics.goals.length === 0 && onCreateFamilyGoal && (
          <button
            type="button"
            onClick={onCreateFamilyGoal}
            className="min-h-[38px] px-3.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold self-start sm:self-auto cursor-pointer"
          >
            + {isEn ? 'Add Shared Goal' : 'เพิ่มเป้าหมายครอบครัว'}
          </button>
        )}
      </div>

      {/* 3 Compact KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-4">
          <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
            {isEn ? 'Shared Goal Progress' : 'ความคืบหน้าเป้ารวม'}
          </div>
          <div className="text-xl font-mono-num font-semibold mt-1">
            {analytics.overallAvgPct}%{' '}
            <span className="text-xs font-normal text-[#5E6B63] dark:text-[#98A69D]">
              ({analytics.doneTodayCount}/{analytics.goals.length}{' '}
              {isEn ? 'on track' : 'ครบเป้ารอบนี้'})
            </span>
          </div>
          <div className="text-[11px] text-amber-700 dark:text-amber-300 font-mono-num mt-0.5">
            {isEn
              ? `${familyRoom.completedGoalsCount || 0} completed in total`
              : `ทำเป้าหมายครอบครัวสำเร็จสะสม ${(familyRoom.completedGoalsCount || 0).toLocaleString(locale)} ข้อ`}
          </div>
        </div>

        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-4">
          <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
            {isEn ? 'Co-op Streak & Check-ins' : 'ความร่วมมือต่อเนื่อง'}
          </div>
          <div className="text-xl font-mono-num font-semibold mt-1">
            {analytics.coopStats.streakDays}{' '}
            <span className="text-xs font-normal text-[#5E6B63] dark:text-[#98A69D]">
              {isEn ? 'days streak' : 'วันติด'}
            </span>
          </div>
          <div className="text-[11px] text-[#2F6B4F] dark:text-[#7AC49D] font-mono-num mt-0.5">
            {isEn
              ? `${(familyRoom.totalCoopCheckIns || 0).toLocaleString(locale)} total check-ins`
              : `เช็กอินร่วมกันทั้งหมด ${(familyRoom.totalCoopCheckIns || 0).toLocaleString(locale)} ครั้ง`}
          </div>
        </div>

        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/6 dark:border-white/8 p-4">
          <div className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
            {isEn ? 'Family Members & Cheers' : 'สมาชิกและกำลังใจ'}
          </div>
          <div className="text-xl font-mono-num font-semibold mt-1">
            {analytics.memberCount}{' '}
            <span className="text-xs font-normal text-[#5E6B63] dark:text-[#98A69D]">
              {isEn ? 'members' : 'คน'}
            </span>
          </div>
          <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] font-mono-num mt-0.5">
            {isEn
              ? `${(familyRoom.totalCheersSent || 0).toLocaleString(locale)} cheers sent`
              : `ส่งกำลังใจให้กันแล้ว ${(familyRoom.totalCheersSent || 0).toLocaleString(locale)} ครั้ง`}
          </div>
        </div>
      </div>

      {/* 6 Dimensions Radar + Dimension Breakdown */}
      <ErrorBoundary
        variant="section"
        language={language}
        sectionLabel={isEn ? 'Family 6-Dimension Balance' : 'กราฟสมดุล 6 มิติครอบครัว'}
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#111A15] border border-black/6 dark:border-white/8 p-4 flex flex-col justify-between min-w-0">
            <div className="mb-2">
              <h3 className="text-sm font-semibold">
                {isEn ? '6-Dimension Family Balance' : 'สมดุล 6 มิติของบ้าน'}
              </h3>
              <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? 'Average progress of shared goals by life dimension'
                  : 'คะแนนความคืบหน้าเฉลี่ยของเป้าหมายครอบครัวแยกตาม 6 มิติ'}
              </p>
            </div>
            <div className="w-full h-[250px] min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={analytics.perDim} outerRadius="72%">
                  <PolarGrid stroke="rgba(128,128,128,0.22)" />
                  <PolarAngleAxis
                    dataKey="label"
                    tick={{ fill: 'currentColor', fontSize: 11 }}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 100]}
                    tick={{ fontSize: 10 }}
                    tickCount={4}
                  />
                  <Radar
                    name={isEn ? 'Family Progress' : 'ความคืบหน้าครอบครัว'}
                    dataKey="score"
                    stroke="#D97706"
                    fill="#F59E0B"
                    fillOpacity={0.32}
                    strokeWidth={2}
                  />
                  <Tooltip
                    formatter={(value) => [
                      `${Number(value ?? 0)}%`,
                      isEn ? 'Progress' : 'ความคืบหน้า',
                    ]}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#111A15] border border-black/6 dark:border-white/8 p-4 space-y-3 min-w-0">
            <div>
              <h3 className="text-sm font-semibold">
                {isEn ? 'Breakdown by Dimension' : 'รายละเอียดรายมิติ'}
              </h3>
              <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? 'Shared goals currently tracked in each dimension'
                  : 'จำนวนเป้าหมายส่วนกลางและความคืบหน้าในแต่ละด้าน'}
              </p>
            </div>
            <div className="space-y-2.5">
              {analytics.perDim.map((item) => (
                <div key={item.dimensionId} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium truncate">{item.label}</span>
                    <span className="font-mono-num text-[11px] text-[#5E6B63] dark:text-[#98A69D] shrink-0">
                      {item.goalCount > 0
                        ? `${item.score}% (${item.goalCount} ${isEn ? 'goals' : 'ข้อ'})`
                        : isEn
                        ? 'No shared goal'
                        : 'ยังไม่มีเป้า'}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${item.score}%`,
                        backgroundColor: item.accentHex,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </ErrorBoundary>

      {/* Member Teamwork Contributions */}
      {analytics.memberRanking.length > 0 && (
        <div className="rounded-2xl bg-[#FAF8F4] dark:bg-[#111A15] border border-black/6 dark:border-white/8 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <h3 className="text-sm font-semibold">
              {isEn ? 'Member Contributions' : 'การมีส่วนร่วมของสมาชิก'}
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {analytics.memberRanking.map((m) => {
              const barPct = Math.round((m.totalAmount / analytics.maxMemberAmount) * 100);
              return (
                <div
                  key={m.uid}
                  className="p-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/6 dark:border-white/8 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold truncate">{m.name}</span>
                    <span className="font-mono-num text-[11px] text-[#5E6B63] dark:text-[#98A69D] shrink-0">
                      {m.totalAmount.toLocaleString(locale)}{' '}
                      {isEn ? 'units' : 'หน่วย'} · {m.checkIns} {isEn ? 'goals' : 'เป้า'}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all duration-300"
                      style={{ width: `${Math.max(m.totalAmount > 0 ? 8 : 0, barPct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};

interface FamilyMilestonesPanelProps {
  familyRoom?: FamilyRoom | null;
  sharedTreats?: number;
  language: AppLanguage;
  showEmptyCta?: boolean;
  onOpenFamilyManage?: () => void;
  onNavigateGarden?: () => void;
  onOpenRewardHistory?: (filter?: 'all' | 'coins' | 'treats') => void;
}

interface FamilyMilestoneItem {
  id: string;
  titleTh: string;
  titleEn: string;
  descTh: string;
  descEn: string;
  current: number;
  target: number;
  unitTh: string;
  unitEn: string;
  rewardLabelTh: string;
  rewardLabelEn: string;
  accentHex: string;
  earned: boolean;
  pct: number;
  icon: 'flame' | 'home' | 'spark' | 'trophy' | 'users' | 'heart';
}

export const FamilyMilestonesPanel: React.FC<FamilyMilestonesPanelProps> = ({
  familyRoom,
  sharedTreats = 0,
  language,
  showEmptyCta = true,
  onOpenFamilyManage,
  onNavigateGarden,
  onOpenRewardHistory,
}) => {
  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';
  const [filter, setFilter] = useState<'all' | 'earned' | 'locked'>('all');

  const summary = useMemo(() => {
    if (!familyRoom) return null;
    const coopStats = getRoomCoopStats(familyRoom);
    const unlockedSecrets = new Set(familyRoom.unlockedFamilySecretCats || []);
    const build = (
      base: Omit<FamilyMilestoneItem, 'earned' | 'pct'>,
      forceEarned = false
    ): FamilyMilestoneItem => {
      const earned = forceEarned || base.current >= base.target;
      const pct = earned
        ? 100
        : Math.min(99, Math.round((Math.max(0, base.current) / Math.max(1, base.target)) * 100));
      return { ...base, earned, pct };
    };

    const items: FamilyMilestoneItem[] = [
      build(
        {
          id: 'fam_streak_7',
          titleTh: 'สายใยครอบครัว 7 วันติด',
          titleEn: '7-Day Family Harmony Streak',
          descTh: 'ช่วยกันเช็กอินเป้าหมายครอบครัวต่อเนื่อง 7 วัน ปลดล็อกน้องสีสวาด (+20% ขนมส่วนกลาง)',
          descEn: 'Keep family co-op check-ins for 7 consecutive days to unlock Korat (+20% Shared Treats)',
          current: coopStats.streakDays,
          target: 7,
          unitTh: 'วัน',
          unitEn: 'days',
          rewardLabelTh: 'ปลดล็อก น้องสีสวาด',
          rewardLabelEn: 'Unlocks Korat Cat',
          accentHex: '#6BAE75',
          icon: 'flame',
        },
        unlockedSecrets.has('secret_harmony_twins')
      ),
      build(
        {
          id: 'fam_chore_15',
          titleTh: 'ช่วยกันดูแลบ้านอบอุ่น',
          titleEn: 'Cozy Homemaker Team',
          descTh: 'ช่วยกันเช็กอินเป้าหมายหมวดงานบ้าน/ดูแลบ้านครบ 15 ครั้ง ปลดล็อกน้องครีมขนมปัง',
          descEn: 'Complete 15 household/home-care check-ins together to unlock Pastry Cream Cat',
          current: coopStats.choreCheckIns,
          target: 15,
          unitTh: 'ครั้ง',
          unitEn: 'check-ins',
          rewardLabelTh: 'ปลดล็อก น้องครีมขนมปัง',
          rewardLabelEn: 'Unlocks Pastry Cream Cat',
          accentHex: '#D98A6C',
          icon: 'home',
        },
        unlockedSecrets.has('secret_cozy_homemaker')
      ),
      build(
        {
          id: 'fam_active_10',
          titleTh: 'คู่หูสายลุยออกกำลังกาย',
          titleEn: 'Active Family Buddies',
          descTh: 'สะสมเช็กอินออกกำลังกาย/เดินวิ่งร่วมกันครบ 10 ครั้ง ปลดล็อกน้องมันช์กิ้น',
          descEn: 'Log 10 shared exercise or walking check-ins together to unlock Munchkin Cat',
          current: coopStats.activeCheckIns,
          target: 10,
          unitTh: 'ครั้ง',
          unitEn: 'check-ins',
          rewardLabelTh: 'ปลดล็อก น้องมันช์กิ้น',
          rewardLabelEn: 'Unlocks Munchkin Cat',
          accentHex: '#4E94C4',
          icon: 'spark',
        },
        unlockedSecrets.has('secret_active_buddy')
      ),
      build({
        id: 'fam_goal_complete_1',
        titleTh: 'เป้าหมายครอบครัวสำเร็จแรก',
        titleEn: 'First Family Goal Completed',
        descTh: 'ช่วยกันทำเป้าหมายส่วนกลางของครอบครัวสำเร็จครบ 100% อย่างน้อย 1 ข้อ',
        descEn: 'Complete at least 1 shared family goal to 100% together',
        current: familyRoom.completedGoalsCount || 0,
        target: 1,
        unitTh: 'เป้าหมาย',
        unitEn: 'goal',
        rewardLabelTh: 'ถ้วยรางวัลครอบครัว',
        rewardLabelEn: 'Family Trophy',
        accentHex: '#D97706',
        icon: 'trophy',
      }),
      build({
        id: 'fam_checkins_20',
        titleTh: 'ร่วมแรงร่วมใจ 20 ครั้ง',
        titleEn: '20 Co-op Check-ins',
        descTh: 'สมาชิกในบ้านช่วยกันบันทึกความคืบหน้าเป้าหมายครอบครัวสะสมครบ 20 ครั้ง',
        descEn: 'Reach 20 combined co-op check-ins across all family members',
        current: familyRoom.totalCoopCheckIns || 0,
        target: 20,
        unitTh: 'ครั้ง',
        unitEn: 'check-ins',
        rewardLabelTh: 'โบนัสความผูกพัน',
        rewardLabelEn: 'Bonding Milestone',
        accentHex: '#2F6B4F',
        icon: 'users',
      }),
      build({
        id: 'fam_cheers_10',
        titleTh: 'บ้านสายส่งกำลังใจ',
        titleEn: 'Warm Cheerleader Home',
        descTh: 'ส่งข้อความกำลังใจหรือกอดอุ่นๆ ให้สมาชิกในบ้านสะสมครบ 10 ครั้ง',
        descEn: 'Send 10 warm cheers or hugs to family members',
        current: familyRoom.totalCheersSent || 0,
        target: 10,
        unitTh: 'ครั้ง',
        unitEn: 'cheers',
        rewardLabelTh: 'บ้านอบอุ่น',
        rewardLabelEn: 'Warm Home Badge',
        accentHex: '#C4557A',
        icon: 'heart',
      }),
    ];

    const earnedCount = items.filter((i) => i.earned).length;
    return {
      items,
      earnedCount,
      lockedCount: items.length - earnedCount,
      streakDays: coopStats.streakDays,
      unlockedSecretCount: unlockedSecrets.size,
    };
  }, [familyRoom]);

  if (!familyRoom || !summary) {
    if (!showEmptyCta) return null;
    return (
      <section className="rounded-3xl bg-gradient-to-br from-[#FFFBF3] to-[#F4FAF6] dark:from-[#211C13] dark:to-[#15221B] border-2 border-amber-400/40 p-6 text-center space-y-3">
        <div className="text-3xl">🏆🐾</div>
        <h2 className="text-base font-bold">
          {isEn ? 'Family Milestones & Secret Cats' : 'รางวัลครอบครัว & แมวซีเคร็ตส่วนกลาง'}
        </h2>
        <p className="text-xs sm:text-sm text-[#5E6B63] dark:text-[#98A69D] max-w-md mx-auto leading-relaxed">
          {isEn
            ? 'Create or join a Family Space to unlock co-op family milestones, shared treats, and 3 special family secret cats.'
            : 'สร้างหรือเข้าร่วมบ้านครอบครัว เพื่อสะสมรางวัลความสำเร็จร่วมกัน ขนมแมวส่วนกลาง และปลดล็อกแมวซีเคร็ตครอบครัวทั้ง 3 ตัว'}
        </p>
        {onOpenFamilyManage && (
          <button
            type="button"
            onClick={onOpenFamilyManage}
            className="min-h-[42px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            ⚙️ {isEn ? 'Manage Family Space' : 'จัดการบ้านครอบครัว / รับรหัสเชิญ'}
          </button>
        )}
      </section>
    );
  }

  const visibleItems =
    filter === 'earned'
      ? summary.items.filter((i) => i.earned)
      : filter === 'locked'
      ? summary.items.filter((i) => !i.earned)
      : summary.items;

  const renderEmblemIcon = (icon: FamilyMilestoneItem['icon']) => {
    const props = { className: 'w-5 h-5', strokeWidth: 2 };
    switch (icon) {
      case 'flame':
        return <Flame {...props} />;
      case 'home':
        return <Home {...props} />;
      case 'spark':
        return <Sparkles {...props} />;
      case 'trophy':
        return <Trophy {...props} />;
      case 'users':
        return <Users {...props} />;
      case 'heart':
        return <Heart {...props} />;
    }
  };

  return (
    <section
      aria-labelledby="family-milestones-heading"
      className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4 overflow-hidden"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 min-w-0">
        <div className="min-w-0">
          <h2
            id="family-milestones-heading"
            className="text-base sm:text-lg font-semibold leading-snug break-words flex items-center gap-2"
          >
            <Award className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              {isEn ? 'Family Milestones & Shared Treats' : 'รางวัลครอบครัว & แมวซีเคร็ตส่วนกลาง'}
            </span>
          </h2>
          <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] font-mono-num mt-0.5 break-words">
            {isEn
              ? `Earned ${summary.earnedCount}/${summary.items.length} · Family Streak ${summary.streakDays}d · Shared Treats ${sharedTreats.toLocaleString(locale)}`
              : `ปลดล็อก ${summary.earnedCount}/${summary.items.length} รางวัล · ต่อเนื่อง ${summary.streakDays} วัน · ขนมส่วนกลาง ${sharedTreats.toLocaleString(locale)} ชิ้น`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onNavigateGarden && (
            <button
              type="button"
              onClick={onNavigateGarden}
              className="min-h-[36px] px-3 rounded-xl bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/35 text-[#9A6012] dark:text-[#F0B45A] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#FCEBD0] dark:hover:bg-[#352B19] transition-colors cursor-pointer"
            >
              <Fish className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono-num">{sharedTreats.toLocaleString(locale)}</span>
              <span>{isEn ? 'Family Park →' : 'สวนแมวครอบครัว →'}</span>
            </button>
          )}
          {onOpenRewardHistory && (
            <button
              type="button"
              onClick={() => onOpenRewardHistory('treats')}
              className="min-h-[36px] px-3 rounded-xl bg-[#F4F8F5] dark:bg-[#1A2B22] border border-[#CFE2D6] dark:border-[#2C4637] text-[#23593E] dark:text-[#86CEA6] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#E7F3EC] dark:hover:bg-[#21362A] transition-colors cursor-pointer"
            >
              <History className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'History' : 'ประวัติ'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Pills matching MilestonesSection */}
      <div className="inline-flex p-1 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10">
        {(
          [
            { id: 'all' as const, label: isEn ? `All (${summary.items.length})` : `ทั้งหมด (${summary.items.length})` },
            { id: 'earned' as const, label: isEn ? `Earned (${summary.earnedCount})` : `สำเร็จ (${summary.earnedCount})` },
            { id: 'locked' as const, label: isEn ? `In Progress (${summary.lockedCount})` : `กำลังสะสม (${summary.lockedCount})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`min-h-[34px] px-3 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              filter === tab.id
                ? 'bg-amber-600 text-white'
                : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Milestone Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {visibleItems.map((item) => (
          <div
            key={item.id}
            className={`p-3.5 rounded-2xl border flex items-start gap-3.5 transition-colors ${
              item.earned
                ? 'bg-[#FAF8F4] dark:bg-white/[0.04] border-black/10 dark:border-white/12'
                : 'bg-transparent border-black/8 dark:border-white/10 opacity-90'
            }`}
          >
            <div
              className={`relative w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                item.earned
                  ? 'text-white shadow-sm'
                  : 'bg-black/[0.04] dark:bg-white/[0.06] text-[#5E6B63] dark:text-[#98A69D] border border-dashed border-black/15 dark:border-white/20'
              }`}
              style={
                item.earned
                  ? { background: `linear-gradient(135deg, ${item.accentHex}, ${item.accentHex}CC)` }
                  : undefined
              }
              aria-hidden="true"
            >
              {renderEmblemIcon(item.icon)}
              {!item.earned && (
                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-lg bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 flex items-center justify-center text-[#B5721A] dark:text-[#F0B45A]">
                  <Lock className="w-2.5 h-2.5" />
                </span>
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold leading-snug break-words">
                    {isEn ? item.titleEn : item.titleTh}
                  </h3>
                  <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words">
                    {isEn ? item.descEn : item.descTh}
                  </p>
                </div>
                <div className="shrink-0 flex flex-col items-end gap-0.5 text-[11px] font-medium">
                  {item.earned ? (
                    <span className="flex items-center gap-1 text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Earned' : 'สำเร็จแล้ว'}</span>
                    </span>
                  ) : (
                    <span className="font-mono-num text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                      {item.pct}%
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <div className="h-1.5 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${item.pct}%`,
                      backgroundColor: item.earned ? item.accentHex : '#8B9A90',
                    }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                  <span>
                    {Math.min(item.current, item.target).toLocaleString(locale)}/
                    {item.target.toLocaleString(locale)} {isEn ? item.unitEn : item.unitTh}
                  </span>
                  <span className="text-[#B5721A] dark:text-[#F0B45A]">
                    {isEn ? item.rewardLabelEn : item.rewardLabelTh}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
