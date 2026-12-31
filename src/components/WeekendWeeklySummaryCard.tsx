import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  CalendarCheck2,
  Cat,
  ChevronDown,
  ChevronUp,
  Footprints,
  Lock,
  Moon,
  ShieldCheck,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { DIMENSION_MAP } from '../data/dimensions';
import { formatSleepDuration } from '../services/weatherAndHealth';
import type { ProPaywallReason } from '../services/proEntitlement';
import type { AppLanguage } from '../types/journal';
import type { WeekendWeeklySummaryData } from '../utils/weekendWeeklySummary';

interface WeekendWeeklySummaryCardProps {
  summary: WeekendWeeklySummaryData;
  sisterAvatarSrc: string;
  language: AppLanguage;
  isPro?: boolean;
  onRequestPro?: (reason: ProPaywallReason) => void;
  onOpenInsights: () => void;
  onPlanNextWeek: () => void;
}

export const WeekendWeeklySummaryCard: React.FC<WeekendWeeklySummaryCardProps> = ({
  summary,
  sisterAvatarSrc,
  language,
  isPro = false,
  onRequestPro,
  onOpenInsights,
  onPlanNextWeek,
}) => {
  const isEn = language === 'en';
  const numLocale = isEn ? 'en-US' : 'th-TH';
  const [collapsed, setCollapsed] = useState(false);

  const toneStyle =
    summary.narrativeTone === 'rest_care'
      ? {
          cardBorder: 'border-[#D9A78B] dark:border-[#6A4A3A]',
          badgeBg: 'bg-amber-500/15 text-amber-900 dark:text-amber-200',
          quoteBg: 'bg-[#FFF5EC] dark:bg-[#2A1E18] border-[#E8C9B5] dark:border-[#533B2E]',
        }
      : summary.narrativeTone === 'celebrate'
      ? {
          cardBorder: 'border-[#9CC5AE] dark:border-[#345946]',
          badgeBg: 'bg-emerald-500/15 text-[#23543D] dark:text-[#92D7B3]',
          quoteBg: 'bg-[#F2FAF5] dark:bg-[#14241C] border-[#BFE0CD] dark:border-[#2C4F3D]',
        }
      : {
          cardBorder: 'border-[#E5D4C1] dark:border-[#44352B]',
          badgeBg: 'bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)]',
          quoteBg: 'bg-[#FFF9F0] dark:bg-[#231B16] border-[#E5D4C1] dark:border-[#3E3128]',
        };

  const topGoalDimMeta = summary.topGoal ? DIMENSION_MAP[summary.topGoal.dimension] : null;
  const trends = summary.proHealthTrends;

  return (
    <section
      aria-label={isEn ? "Sister's Weekly Summary" : 'สรุปสัปดาห์จากพี่สาว'}
      className={`rounded-2xl bg-[#FFFDF9] dark:bg-[#18211C] border ${toneStyle.cardBorder} p-3.5 sm:p-4 space-y-3 shadow-2xs`}
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={sisterAvatarSrc}
            alt={isEn ? 'Daily Sister' : 'พี่สาวประจำวัน'}
            className="w-9 h-9 rounded-full object-cover shrink-0 border-2 border-[#E5D4C1] dark:border-[#4A3B30] shadow-2xs"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h3 className="text-xs sm:text-sm font-bold text-[#4A3525] dark:text-[#F4ECE4] leading-tight">
                {isEn ? 'Weekly Wrap-up' : 'สรุปภาพรวมประจำสัปดาห์'}
              </h3>
              <span className="text-[11px] font-medium text-[var(--accent)] dark:text-[var(--accent-dark-text)] whitespace-nowrap">
                {isEn ? 'By Daily Sister' : 'จากพี่สาวประจำวัน'}
              </span>
            </div>
            <p className="text-[11px] text-[#7A5E48] dark:text-[#C8B7A6] mt-0.5 font-mono-num">
              {isEn ? summary.weekRangeLabelEn : summary.weekRangeLabelTh}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          aria-label={
            collapsed
              ? isEn
                ? 'Expand weekly summary'
                : 'กางสรุปสัปดาห์จากพี่สาว'
              : isEn
              ? 'Collapse weekly summary'
              : 'ย่อสรุปสัปดาห์จากพี่สาว'
          }
          className="min-h-[30px] min-w-[30px] rounded-xl border border-[#E5D4C1] dark:border-white/12 bg-[#FAF5EC] dark:bg-white/5 text-[#7A5E48] dark:text-[#C8B7A6] hover:border-[var(--accent)] flex items-center justify-center shrink-0 transition-colors"
        >
          {collapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>
      </div>

      {!collapsed && (
        <>
          {/* Dynamic Warm Sister Narrative */}
          <div className={`rounded-2xl border p-3 space-y-1.5 ${toneStyle.quoteBg}`}>
            <div className="text-xs sm:text-sm font-bold text-[#4A3525] dark:text-[#F4ECE4] leading-snug">
              {isEn ? summary.headlineEn : summary.headlineTh}
            </div>
            <p className="text-xs text-[#5B4636] dark:text-[#DFD2C5] leading-relaxed">
              {isEn ? summary.messageEn : summary.messageTh}
            </p>
            <p className="text-[11px] font-medium text-[#7A5E48] dark:text-[#C8B7A6] leading-relaxed pt-0.5">
              {isEn ? summary.encouragementEn : summary.encouragementTh}
            </p>
          </div>

          {/* Core 7-Day Metrics Grid (Available to Free & Pro) */}
          <div className="grid grid-cols-2 gap-2" data-senior-grid-2="true">
            {/* 1. Consistency */}
            <div className="rounded-xl bg-[#FAF5EC] dark:bg-white/5 border border-[#E5D4C1]/70 dark:border-white/10 p-2.5 space-y-1 min-w-0">
              <div className="flex items-start gap-1.5 text-[11px] text-[#7A5E48] dark:text-[#C8B7A6] leading-snug">
                <CalendarCheck2 className="w-3.5 h-3.5 text-[var(--accent)] shrink-0 mt-0.5" />
                <span className="break-words">{isEn ? 'Active Days' : 'ความสม่ำเสมอ'}</span>
              </div>
              <div className="text-sm sm:text-base font-bold font-mono-num text-[#4A3525] dark:text-[#F4ECE4] leading-snug break-words">
                {summary.activeDaysCount}
                <span className="text-xs font-normal text-[#7A5E48] dark:text-[#C8B7A6]">
                  /7 {isEn ? 'days' : 'วัน'}
                </span>
              </div>
              <div className="text-[11px] text-[#7A5E48] dark:text-[#B8A594] leading-snug break-words">
                {summary.goalsProgressedCount > 0 || summary.completedTasksCount > 0
                  ? isEn
                    ? `${summary.goalsProgressedCount} goals · ${summary.completedTasksCount} tasks done`
                    : `ทำเป้าหมาย ${summary.goalsProgressedCount} ข้อ · เสร็จ ${summary.completedTasksCount} งาน`
                  : summary.totalEntriesCount > 0
                  ? isEn
                    ? `${summary.totalEntriesCount} journal logs`
                    : `${summary.totalEntriesCount} บันทึกในสมุด`
                  : isEn
                  ? 'Mon – Sun check-ins'
                  : 'จันทร์ – อาทิตย์'}
              </div>
            </div>

            {/* 2. Cat Feedings */}
            <div className="rounded-xl bg-[#FAF5EC] dark:bg-white/5 border border-[#E5D4C1]/70 dark:border-white/10 p-2.5 space-y-1 min-w-0">
              <div className="flex items-start gap-1.5 text-[11px] text-[#7A5E48] dark:text-[#C8B7A6] leading-snug">
                <Cat className="w-3.5 h-3.5 text-[#C26D27] dark:text-[#F0B45A] shrink-0 mt-0.5" />
                <span className="break-words">{isEn ? 'Cat Feedings' : 'ให้อาหารน้องแมว'}</span>
              </div>
              <div className="text-sm sm:text-base font-bold font-mono-num text-[#4A3525] dark:text-[#F4ECE4] leading-snug break-words">
                {summary.catFeedingsCount.toLocaleString(numLocale)}{' '}
                <span className="text-xs font-normal text-[#7A5E48] dark:text-[#C8B7A6]">
                  {isEn ? 'meals' : 'ครั้ง'}
                </span>
              </div>
              <div className="text-[11px] text-[#7A5E48] dark:text-[#B8A594] leading-snug break-words">
                {summary.catFeedingsCount > 0
                  ? isEn
                    ? 'Happy, well-fed cats 🐾'
                    : 'น้องแมวอิ่มท้องอุ่นใจ 🐾'
                  : isEn
                  ? 'Log a goal to earn food'
                  : 'ทำเป้าหมายเพื่อรับอาหารแมว'}
              </div>
            </div>

            {/* 3. Dominant Mood */}
            <div className="rounded-xl bg-[#FAF5EC] dark:bg-white/5 border border-[#E5D4C1]/70 dark:border-white/10 p-2.5 space-y-1 min-w-0">
              <div className="flex items-start gap-1.5 text-[11px] text-[#7A5E48] dark:text-[#C8B7A6] leading-snug">
                <span aria-hidden="true" className="shrink-0">
                  {summary.dominantMood?.emoji || '💛'}
                </span>
                <span className="break-words">{isEn ? 'Top Mood' : 'อารมณ์หลักสัปดาห์'}</span>
              </div>
              <div className="text-xs sm:text-sm font-bold text-[#4A3525] dark:text-[#F4ECE4] leading-snug break-words">
                {summary.dominantMood
                  ? isEn
                    ? summary.dominantMood.labelEn
                    : summary.dominantMood.labelTh
                  : isEn
                  ? 'Not logged yet'
                  : 'ยังไม่ได้เช็กอิน'}
              </div>
              <div className="text-[11px] text-[#7A5E48] dark:text-[#B8A594] leading-snug break-words">
                {summary.dominantMood
                  ? isEn
                    ? `${summary.dominantMood.count} of ${summary.moodDaysCount} mood logs`
                    : `พบบ่อยสุด ${summary.dominantMood.count} วัน (จาก ${summary.moodDaysCount} วัน)`
                  : isEn
                  ? 'Check in anytime today'
                  : 'เช็กอินอารมณ์ได้ทุกเมื่อ'}
              </div>
            </div>

            {/* 4. Sleep & Steps Average */}
            <div className="rounded-xl bg-[#FAF5EC] dark:bg-white/5 border border-[#E5D4C1]/70 dark:border-white/10 p-2.5 space-y-1 min-w-0">
              <div className="flex items-start gap-1.5 text-[11px] text-[#7A5E48] dark:text-[#C8B7A6] leading-snug">
                <Moon className="w-3.5 h-3.5 text-[#5E65B8] dark:text-[#A5ABF0] shrink-0 mt-0.5" />
                <span className="break-words">{isEn ? 'Rest & Steps' : 'การนอนและก้าว'}</span>
              </div>
              <div className="text-xs sm:text-sm font-bold font-mono-num text-[#4A3525] dark:text-[#F4ECE4] leading-snug break-words">
                {summary.avgSleepMinutes !== null
                  ? isEn
                    ? `${formatSleepDuration(summary.avgSleepMinutes, true)} / night`
                    : `นอนเฉลี่ย ${formatSleepDuration(summary.avgSleepMinutes, false)}`
                  : isEn
                  ? 'No sleep data'
                  : 'ยังไม่มียอดนอน'}
              </div>
              <div className="text-[11px] text-[#7A5E48] dark:text-[#B8A594] flex items-start gap-1 font-mono-num leading-snug">
                <Footprints className="w-3 h-3 shrink-0 mt-0.5" />
                <span className="break-words">
                  {summary.avgDailySteps !== null
                    ? isEn
                      ? `${summary.avgDailySteps.toLocaleString('en-US')} steps/day`
                      : `${summary.avgDailySteps.toLocaleString('th-TH')} ก้าว/วัน`
                    : isEn
                    ? 'No step logs yet'
                    : 'ยังไม่มียอดก้าวเดิน'}
                </span>
              </div>
            </div>
          </div>

          {/* Top Progressing Goal Highlight */}
          {summary.topGoal && (
            <div className="rounded-xl bg-[#F3FAF6] dark:bg-[#13221A] border border-[#2F6B4F]/25 px-3 py-2.5 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <span className="w-7 h-7 rounded-lg bg-[#2F6B4F]/12 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0 mt-0.5">
                  <Target className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-[10px] font-semibold text-[#2F6B4F] dark:text-[#7AC49D] leading-snug break-words">
                    {isEn ? 'Top Goal Progress This Week' : 'เป้าหมายที่ก้าวหน้ามากที่สุดสัปดาห์นี้'}
                    {topGoalDimMeta ? ` · ${isEn ? topGoalDimMeta.labelEn : topGoalDimMeta.labelTh}` : ''}
                  </div>
                  <div className="text-xs sm:text-[13px] font-bold text-[#1A2620] dark:text-[#EDF2EE] leading-snug break-words whitespace-normal">
                    {summary.topGoal.title}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0 pt-0.5">
                <div className="text-xs font-bold font-mono-num text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap">
                  +{summary.topGoal.weeklyDelta.toLocaleString(numLocale)} {summary.topGoal.unit}
                </div>
                <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                  {isEn ? `${summary.topGoal.daysLogged} days` : `${summary.topGoal.daysLogged} วัน`}
                </div>
              </div>
            </div>
          )}

          {/* Cattery Pro: Deep Health Trends (Strictly On-Device) */}
          {isPro ? (
            <div className="rounded-2xl bg-[#F4F8F6] dark:bg-[#121D18] border border-[#2F6B4F]/25 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#2F6B4F] dark:text-[#7AC49D]">
                  <Activity className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isEn
                      ? 'Deep Health Trends (Pro · On-Device)'
                      : 'แนวโน้มสุขภาพเชิงลึก (Pro · คำนวณในเครื่อง)'}
                  </span>
                </div>
                {trends.stepsTrend && (
                  <span
                    className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      trends.stepsTrend === 'up'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : trends.stepsTrend === 'down'
                        ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
                        : 'bg-black/6 dark:bg-white/10 text-[#5E6B63] dark:text-[#B5C2BA]'
                    }`}
                  >
                    {trends.stepsTrend === 'up' ? (
                      <TrendingUp className="w-3 h-3" />
                    ) : trends.stepsTrend === 'down' ? (
                      <TrendingDown className="w-3 h-3" />
                    ) : null}
                    <span>
                      {trends.stepsTrend === 'up'
                        ? isEn
                          ? 'Activity Rising'
                          : 'ก้าวเดินเพิ่มขึ้น'
                        : trends.stepsTrend === 'down'
                        ? isEn
                          ? 'Winding Down'
                          : 'ปลายสัปดาห์พักมากขึ้น'
                        : isEn
                        ? 'Steady Pace'
                        : 'สม่ำเสมอดี'}
                    </span>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 text-[11px]" data-senior-grid-2="true">
                <div className="rounded-xl bg-white/85 dark:bg-white/5 border border-black/6 dark:border-white/10 p-2.5 min-w-0">
                  <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                    {isEn ? 'Sleep Range' : 'ช่วงเวลานอน'}
                  </div>
                  <div className="text-xs sm:text-sm font-bold font-mono-num text-[#1A2620] dark:text-[#EDF2EE] mt-0.5 leading-snug">
                    {trends.minSleepMinutes !== null && trends.maxSleepMinutes !== null
                      ? `${formatSleepDuration(trends.minSleepMinutes, isEn)} – ${formatSleepDuration(trends.maxSleepMinutes, isEn)}`
                      : '—'}
                  </div>
                  {summary.sleepDaysCount > 0 && (
                    <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words mt-0.5">
                      {isEn
                        ? `${trends.healthySleepNights} good · ${trends.shortSleepNights} short`
                        : `พอเพียง ${trends.healthySleepNights} · น้อย ${trends.shortSleepNights} คืน`}
                    </div>
                  )}
                </div>

                <div className="rounded-xl bg-white/85 dark:bg-white/5 border border-black/6 dark:border-white/10 p-2.5 min-w-0">
                  <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                    {isEn ? 'Total Steps' : 'ก้าวเดินรวมสัปดาห์'}
                  </div>
                  <div className="text-xs sm:text-sm font-bold font-mono-num text-[#1A2620] dark:text-[#EDF2EE] mt-0.5 leading-snug">
                    {trends.totalWeeklySteps > 0
                      ? trends.totalWeeklySteps.toLocaleString(numLocale)
                      : '—'}
                  </div>
                  {trends.bestStepsDayLabel && trends.bestStepsCount > 0 && (
                    <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] font-mono-num leading-snug break-words mt-0.5">
                      {isEn
                        ? `Peak ${trends.bestStepsCount.toLocaleString('en-US')}`
                        : `สูงสุดวัน${trends.bestStepsDayLabel} ${trends.bestStepsCount.toLocaleString('th-TH')}`}
                    </div>
                  )}
                </div>

                {/* Full-Width Balanced Row: Workout Time + Average Mood side-by-side */}
                <div className="col-span-2 rounded-xl bg-white/85 dark:bg-white/5 border border-black/6 dark:border-white/10 px-3 py-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
                  <div className="min-w-0">
                    <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                      {isEn ? 'Workout Time' : 'ออกกำลังกายรวม'}
                    </div>
                    <div className="text-xs sm:text-sm font-bold font-mono-num text-[#1A2620] dark:text-[#EDF2EE] mt-0.5 leading-snug">
                      {trends.totalWorkoutMinutes > 0
                        ? `${trends.totalWorkoutMinutes.toLocaleString(numLocale)} ${isEn ? 'min' : 'นาที'}`
                        : '—'}
                    </div>
                  </div>
                  <div className="text-right min-w-0">
                    <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D] leading-snug">
                      {summary.averageMoodScore !== null
                        ? isEn
                          ? 'Average Mood'
                          : 'อารมณ์เฉลี่ย'
                        : isEn
                        ? 'Weekly Health'
                        : 'สรุปสุขภาพรายสัปดาห์'}
                    </div>
                    <div className="text-xs sm:text-sm font-bold font-mono-num text-[#2F6B4F] dark:text-[#7AC49D] mt-0.5 leading-snug">
                      {summary.averageMoodScore !== null
                        ? `${summary.averageMoodScore}/5`
                        : '—'}
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-[#3E5147] dark:text-[#C5D5CC] leading-relaxed">
                {isEn ? trends.deepTipEn : trends.deepTipTh}
              </p>

              <div className="flex items-center gap-1 text-[10px] text-[#5E6B63] dark:text-[#98A69D]">
                <ShieldCheck className="w-3 h-3 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                <span>
                  {isEn
                    ? 'Calculated privately on your device — raw health data is never uploaded.'
                    : 'คำนวณบนเครื่องของคุณเท่านั้น ไม่ส่งข้อมูลสุขภาพดิบขึ้น Cloud'}
                </span>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onRequestPro?.('insights')}
              className="w-full rounded-xl bg-[#FFF9EC] dark:bg-[#2B2314]/80 border border-[#D99B38]/40 hover:bg-[#FCEFD2] dark:hover:bg-[#352B19] px-3 py-2.5 text-left flex items-center justify-between gap-2 transition-colors"
            >
              <div className="flex items-start gap-2 min-w-0">
                <Lock className="w-3.5 h-3.5 text-[#9A6012] dark:text-[#F0B45A] shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-semibold text-[#9A6012] dark:text-[#F0B45A] leading-snug break-words">
                    {isEn
                      ? 'Deep Health Trends (Sleep-Mood & Steps) · Pro'
                      : 'ดูแนวโน้มสุขภาพเชิงลึก (การนอน-อารมณ์ & ก้าวเดิน) · Pro'}
                  </div>
                  <div className="text-[10px] text-[#7A5E48] dark:text-[#C8B7A6] leading-snug break-words">
                    {isEn
                      ? 'Unlock weekly sleep consistency, activity trend & recovery insights'
                      : 'ปลดล็อกช่วงเวลานอน แนวโน้มก้าวเดิน และคำแนะนำพักฟื้นเฉพาะตัว'}
                  </div>
                </div>
              </div>
              <span className="text-[11px] font-bold text-[#9A6012] dark:text-[#F0B45A] whitespace-nowrap shrink-0">
                Pro →
              </span>
            </button>
          )}

          {/* Quick Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
            <button
              type="button"
              onClick={onOpenInsights}
              className="min-h-[40px] px-3.5 rounded-xl border border-[#E5D4C1] dark:border-white/15 bg-[#FAF5EC] dark:bg-white/5 hover:border-[var(--accent)] text-[#4A3525] dark:text-[#F4ECE4] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <BarChart3 className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              <span>{isEn ? 'Detailed Insights' : 'ดูสถิติละเอียด'}</span>
            </button>
            <button
              type="button"
              onClick={onPlanNextWeek}
              className="min-h-[40px] px-3.5 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shadow-2xs"
            >
              <CalendarCheck2 className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Plan Next Week' : 'วางแผนสัปดาห์หน้า'}</span>
            </button>
          </div>
        </>
      )}
    </section>
  );
};
