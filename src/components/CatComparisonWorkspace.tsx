import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  BarChart3,
  Heart,
  Lock,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import { FREE_MAX_GOALS } from '../services/proEntitlement';
import {
  CAT_COATS,
  DIMENSION_MAP,
  getCanonicalCatDimension,
  getCatCareStatus,
  getCatPlumpness,
  getCatStageInfo,
  isCatChubby,
} from '../data/dimensions';
import { getLogicalTodayKey } from '../utils/logicalDate';
import type { AppLanguage, CompanionCat, Goal } from '../types/journal';
import { CatSvg } from './CatSvg';
import { DismissibleHint } from './DismissibleHint';

interface CatComparisonWorkspaceProps {
  cats: CompanionCat[];
  goals: Goal[];
  language?: AppLanguage;
  isPro?: boolean;
  onSelectCatForCare: (catId: string) => void;
  onOpenOnboarding?: () => void;
}

type SortKey = 'health_asc' | 'goal_desc' | 'level_desc';

interface ComparisonRow {
  cat: CompanionCat;
  goal?: Goal;
  goalPct: number;
  healthPct: number;
  fullness: number;
  happiness: number;
  stage: 1 | 2 | 3 | 4;
  stageLabel: string;
  isThin: boolean;
  isRunaway: boolean;
  chubby: boolean;
  plumpness: number;
  quadrantId: 'champion' | 'building' | 'feed' | 'care';
  plotX: number;
  plotY: number;
}

export const CatComparisonWorkspace: React.FC<CatComparisonWorkspaceProps> = ({
  cats,
  goals,
  language = 'th',
  isPro = true,
  onSelectCatForCare,
  onOpenOnboarding,
}) => {
  const isEn = language === 'en';
  const todayKey = getLogicalTodayKey();

  const [sortBy, setSortBy] = useState<SortKey>('health_asc');
  const [selectedPlotCatId, setSelectedPlotCatId] = useState<string | null>(null);

  const rows = useMemo<ComparisonRow[]>(() => {
    const safeCats = Array.isArray(cats) ? cats.filter(Boolean) : [];
    const safeGoals = Array.isArray(goals) ? goals.filter(Boolean) : [];
    const base = safeCats.map((cat) => {
      const goal = safeGoals.find((g) => g.id === cat.goalId);
      const rawProgress = Number(goal?.currentProgress);
      const rawTarget = Number(goal?.totalTarget);
      const goalPct =
        goal && Number.isFinite(rawProgress) && Number.isFinite(rawTarget)
          ? Math.min(100, Math.max(0, Math.round((rawProgress / Math.max(1, rawTarget)) * 100)))
          : 0;
      const care = getCatCareStatus(cat, todayKey);
      const safeFullness = Number.isFinite(Number(cat.fullness)) ? Number(cat.fullness) : 70;
      const safeHappiness = Number.isFinite(Number(cat.happiness)) ? Number(cat.happiness) : 70;
      const safeXp = Number.isFinite(Number(cat.xp)) ? Math.max(0, Number(cat.xp)) : 0;
      const fullness = care.isRunaway ? 0 : Math.min(100, Math.max(0, Math.round(safeFullness)));
      const happiness = care.isRunaway ? 0 : Math.min(100, Math.max(0, Math.round(safeHappiness)));
      const healthPct = Math.round((fullness + happiness) / 2);
      const stageInfo = getCatStageInfo(safeXp);
      const chubby = isCatChubby(cat);
      const plumpness = getCatPlumpness(cat, care.isThin);

      const quadrantId: ComparisonRow['quadrantId'] =
        goalPct >= 50 && healthPct >= 50
          ? 'champion'
          : goalPct < 50 && healthPct >= 50
          ? 'building'
          : goalPct >= 50 && healthPct < 50
          ? 'feed'
          : 'care';

      return {
        cat,
        goal,
        goalPct,
        healthPct,
        fullness,
        happiness,
        stage: stageInfo.stage,
        stageLabel: isEn ? stageInfo.labelEn : stageInfo.labelTh,
        isThin: care.isThin,
        isRunaway: care.isRunaway,
        chubby,
        plumpness,
        quadrantId,
        plotX: goalPct,
        plotY: healthPct,
      };
    });

    // Apply gentle deterministic spread when multiple cats sit on nearly identical coordinates
    const placed: { x: number; y: number }[] = [];
    return base.map((item, idx) => {
      let x = item.goalPct;
      let y = item.healthPct;
      const closeCount = placed.filter(
        (p) => Math.abs(p.x - x) < 7 && Math.abs(p.y - y) < 8
      ).length;
      if (closeCount > 0) {
        const angle = (closeCount * 137.5 * Math.PI) / 180 + idx * 0.4;
        const radius = 5.5 + Math.min(closeCount, 3) * 2.2;
        x = Math.min(97, Math.max(3, x + Math.cos(angle) * radius));
        y = Math.min(97, Math.max(3, y + Math.sin(angle) * radius));
      }
      placed.push({ x, y });
      return { ...item, plotX: x, plotY: y };
    });
  }, [cats, goals, todayKey, isEn]);

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      if (sortBy === 'health_asc') {
        if (a.healthPct !== b.healthPct) return a.healthPct - b.healthPct;
        return a.goalPct - b.goalPct;
      }
      if (sortBy === 'goal_desc') {
        if (b.goalPct !== a.goalPct) return b.goalPct - a.goalPct;
        return b.healthPct - a.healthPct;
      }
      // level_desc
      if (b.stage !== a.stage) return b.stage - a.stage;
      if (b.cat.xp !== a.cat.xp) return b.cat.xp - a.cat.xp;
      return b.healthPct - a.healthPct;
    });
    return copy;
  }, [rows, sortBy]);

  const selectedRow = useMemo(
    () => rows.find((r) => r.cat.id === selectedPlotCatId) || null,
    [rows, selectedPlotCatId]
  );

  const quadrantCounts = useMemo(() => {
    return {
      champion: rows.filter((r) => r.quadrantId === 'champion').length,
      building: rows.filter((r) => r.quadrantId === 'building').length,
      feed: rows.filter((r) => r.quadrantId === 'feed').length,
      care: rows.filter((r) => r.quadrantId === 'care').length,
    };
  }, [rows]);

  const getQuadrantLabel = (q: ComparisonRow['quadrantId']) => {
    switch (q) {
      case 'champion':
        return isEn ? 'Champion Zone' : 'โซนแชมป์';
      case 'building':
        return isEn ? 'Building Up' : 'กำลังปั้น';
      case 'feed':
        return isEn ? 'Remember to Feed' : 'อย่าลืมป้อนข้าว';
      case 'care':
        return isEn ? 'Needs Care' : 'ต้องการคนดูแล';
    }
  };

  const getQuadrantTextClass = (q: ComparisonRow['quadrantId']) => {
    switch (q) {
      case 'champion':
        return 'text-[#2F6B4F] dark:text-[#7AC49D]';
      case 'building':
        return 'text-[#8C7022] dark:text-[#E5C973]';
      case 'feed':
        return 'text-[#B85E24] dark:text-[#F0A96E]';
      case 'care':
        return 'text-[#B8445E] dark:text-[#EE8FA5]';
    }
  };

  if (cats.length === 0) {
    return (
      <section className="bg-white dark:bg-[#17211C] border border-dashed border-black/15 dark:border-white/15 rounded-3xl p-10 text-center space-y-3">
        <BarChart3 className="w-8 h-8 text-[#2F6B4F] mx-auto" />
        <h3 className="text-base font-semibold">
          {isEn ? 'No active cats to compare yet' : 'ยังไม่มีน้องแมวสำหรับเปรียบเทียบ'}
        </h3>
        <p className="text-sm text-[#5E6B63] dark:text-[#98A69D]">
          {isEn
            ? 'Add a goal to adopt your first companion cat and unlock the squad health matrix.'
            : 'ลองตั้งเป้าหมายแรกเพื่อรับน้องแมวเข้าบ้าน แล้วมาดูชาร์ตภาพรวมสุขภาพที่นี่นะ'}
        </p>
        {onOpenOnboarding && (() => {
          const atFreeGoalCap =
            !isPro &&
            goals.filter((g) => !g.completedAt && !g.completionOutcome).length >= FREE_MAX_GOALS;
          return (
            <button
              type="button"
              onClick={onOpenOnboarding}
              className={`min-h-[44px] px-5 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                atFreeGoalCap
                  ? 'bg-[#FFF6E6] dark:bg-[#2B2314] border border-[#D99B38]/45 text-[#9A6012] dark:text-[#F0B45A] font-semibold'
                  : 'bg-[#2F6B4F] text-white'
              }`}
            >
              {atFreeGoalCap && <Lock className="w-3.5 h-3.5 shrink-0" />}
              <span>
                {atFreeGoalCap
                  ? isEn
                    ? `Set Goal & Adopt a Cat (${FREE_MAX_GOALS}/${FREE_MAX_GOALS} · Pro)`
                    : `ตั้งเป้าหมายและรับน้องแมว (${FREE_MAX_GOALS}/${FREE_MAX_GOALS} · Pro)`
                  : isEn
                  ? 'Set Goal & Adopt a Cat'
                  : 'ตั้งเป้าหมายและรับน้องแมว'}
              </span>
            </button>
          );
        })()}
      </section>
    );
  }

  return (
    <div className="space-y-5">
      {/* Section 1: 4-Quadrant Cat Health & Goal Matrix */}
      <section
        aria-label={isEn ? 'Cat Health & Goal Matrix' : 'กราฟ 4 ช่องเช็กสถานะด่วน'}
        className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-semibold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
              <span>
                {isEn
                  ? 'Cat Health & Goal Matrix'
                  : 'กราฟ 4 ช่องเช็กสถานะด่วน (สุขภาพแมว vs เป้าหมาย)'}
              </span>
            </h2>
            <DismissibleHint
              storageKey="cattery_hint_cat_matrix_top"
              dismissLabel={isEn ? 'Dismiss hint' : 'ปิดคำแนะนำ'}
              className="mt-0.5"
              text={
                isEn
                  ? 'Tap any cat on chart for details'
                  : 'แตะหน้าน้องแมวบนกราฟเพื่อดูรายละเอียด'
              }
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
            <span className="text-[#2F6B4F] dark:text-[#7AC49D] font-semibold">
              {isEn ? 'Champion' : 'โซนแชมป์'} {quadrantCounts.champion}
            </span>
            <span>·</span>
            <span className="text-[#8C7022] dark:text-[#E5C973] font-semibold">
              {isEn ? 'Building' : 'กำลังปั้น'} {quadrantCounts.building}
            </span>
            <span>·</span>
            <span className="text-[#B85E24] dark:text-[#F0A96E] font-semibold">
              {isEn ? 'Feed' : 'ป้อนข้าว'} {quadrantCounts.feed}
            </span>
            <span>·</span>
            <span className="text-[#B8445E] dark:text-[#EE8FA5] font-semibold">
              {isEn ? 'Care' : 'ต้องดูแล'} {quadrantCounts.care}
            </span>
          </div>
        </div>

        {/* 2D Quadrant Coordinate Canvas */}
        <div data-senior-quadrant-wrap="true" className="flex items-stretch gap-2 sm:gap-3">
          {/* Y-Axis Label & Ticks */}
          <div
            data-senior-quadrant-yaxis="true"
            data-senior-keep-size="true"
            className="flex flex-col justify-between items-end py-2 text-[10px] font-mono-num text-[#5E6B63] dark:text-[#98A69D] shrink-0 w-9 sm:w-11 select-none"
          >
            <span data-senior-keep-size="true">100%</span>
            <span
              data-senior-keep-size="true"
              className="[writing-mode:vertical-rl] rotate-180 text-[10px] font-sans font-medium text-[#5E6B63] dark:text-[#98A69D] tracking-tight text-center leading-tight"
            >
              {isEn ? 'Cat Health' : 'สุขภาพน้องแมว'}
            </span>
            <span data-senior-keep-size="true">0%</span>
          </div>

          {/* Main Quadrant Field */}
          <div className="flex-1 min-w-0 space-y-1.5">
            <div
              data-senior-quadrant-field="true"
              className="relative w-full h-[290px] sm:h-[340px] rounded-2xl border border-black/10 dark:border-white/12 overflow-hidden select-none"
              onClick={() => setSelectedPlotCatId(null)}
            >
              {/* 4 Soft Pastel Quadrant Backgrounds */}
              <div className="absolute inset-0 grid grid-cols-2 grid-rows-2 pointer-events-none">
                {/* Top-Left: Building Up (X < 50, Y >= 50) */}
                <div
                  data-senior-quadrant-cell="true"
                  className="bg-[#FAF7E8] dark:bg-[#232216] border-r border-b border-dashed border-black/12 dark:border-white/12 p-2.5 sm:p-3 flex items-start justify-start"
                >
                  <span
                    data-senior-quadrant-label="true"
                    data-senior-keep-size="true"
                    className="text-[11px] sm:text-xs font-semibold text-[#8C7022] dark:text-[#E5C973]"
                  >
                    {isEn ? 'Building Up' : 'กำลังปั้น'}
                  </span>
                </div>

                {/* Top-Right: Champion Zone (X >= 50, Y >= 50) */}
                <div
                  data-senior-quadrant-cell="true"
                  className="bg-[#EAF5EE] dark:bg-[#162920] border-b border-dashed border-black/12 dark:border-white/12 p-2.5 sm:p-3 flex items-start justify-end text-right"
                >
                  <span
                    data-senior-quadrant-label="true"
                    data-senior-keep-size="true"
                    className="text-[11px] sm:text-xs font-semibold text-[#2F6B4F] dark:text-[#7AC49D]"
                  >
                    {isEn ? 'Champion Zone' : 'โซนแชมป์'}
                  </span>
                </div>

                {/* Bottom-Left: Needs Care (X < 50, Y < 50) */}
                <div
                  data-senior-quadrant-cell="true"
                  className="bg-[#FDEFF2] dark:bg-[#2A191E] border-r border-dashed border-black/12 dark:border-white/12 p-2.5 sm:p-3 flex items-end justify-start"
                >
                  <span
                    data-senior-quadrant-label="true"
                    data-senior-keep-size="true"
                    className="text-[11px] sm:text-xs font-semibold text-[#B8445E] dark:text-[#EE8FA5]"
                  >
                    {isEn ? 'Needs Care' : 'ต้องการคนดูแล'}
                  </span>
                </div>

                {/* Bottom-Right: Don't Forget to Feed (X >= 50, Y < 50) */}
                <div
                  data-senior-quadrant-cell="true"
                  className="bg-[#FEF2E7] dark:bg-[#2A1F16] p-2.5 sm:p-3 flex items-end justify-end text-right"
                >
                  <span
                    data-senior-quadrant-label="true"
                    data-senior-keep-size="true"
                    className="text-[11px] sm:text-xs font-semibold text-[#B85E24] dark:text-[#F0A96E]"
                  >
                    {isEn ? "Don't Forget to Feed" : 'อย่าลืมป้อนข้าว'}
                  </span>
                </div>
              </div>

              {/* Subtle 25% / 75% guide hairlines */}
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute left-1/4 top-0 bottom-0 border-l border-black/[0.04] dark:border-white/[0.04]" />
                <div className="absolute left-3/4 top-0 bottom-0 border-l border-black/[0.04] dark:border-white/[0.04]" />
                <div className="absolute top-1/4 left-0 right-0 border-t border-black/[0.04] dark:border-white/[0.04]" />
                <div className="absolute top-3/4 left-0 right-0 border-t border-black/[0.04] dark:border-white/[0.04]" />
              </div>

              {/* Inner Safe Plot Area (keeps 0% and 100% avatars fully inside bounds) */}
              <div className="absolute inset-5 sm:inset-7">
                {rows.map((row) => {
                  const isPicked = selectedPlotCatId === row.cat.id;
                  const dim = DIMENSION_MAP[getCanonicalCatDimension(row.cat)];
                  return (
                    <button
                      key={row.cat.id}
                      type="button"
                      data-elderly-compact="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedPlotCatId((prev) =>
                          prev === row.cat.id ? null : row.cat.id
                        );
                      }}
                      style={{
                        left: `${row.plotX}%`,
                        bottom: `${row.plotY}%`,
                        transform: `translate(-50%, 50%) ${isPicked ? 'scale(1.16)' : 'scale(1)'}`,
                        zIndex: isPicked ? 30 : 10,
                      }}
                      aria-label={`${row.cat.name} — ${row.goal?.title || row.cat.goalTitle} (${row.goalPct}% / ${row.healthPct}%)`}
                      className={`absolute group flex flex-col items-center focus:outline-none transition-transform duration-150 ${
                        isPicked ? 'drop-shadow-md' : 'hover:scale-110'
                      }`}
                    >
                      <span
                        className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white dark:bg-[#17211C] flex items-center justify-center overflow-hidden shadow-sm border-2 transition-colors ${
                          isPicked
                            ? 'ring-2 ring-[#2F6B4F]/40 border-[#2F6B4F]'
                            : row.isRunaway || row.isThin
                            ? 'border-rose-500'
                            : 'border-white dark:border-[#2C3A33]'
                        }`}
                        style={
                          !isPicked && !row.isRunaway && !row.isThin
                            ? { borderColor: dim.accentHex }
                            : undefined
                        }
                      >
                        {row.isRunaway ? (
                          <span className="text-lg" aria-hidden="true">
                            🐾
                          </span>
                        ) : (
                          <CatSvg
                            coat={row.cat.coat}
                            stage={row.stage}
                            animState={row.isThin ? 'hungry' : 'idle'}
                            chubby={row.chubby}
                            plumpness={row.plumpness}
                            thin={row.isThin}
                            fullness={row.fullness}
                            locked={!row.cat.unlocked}
                            variantSeed={row.cat.id}
                            size={40}
                          />
                        )}
                      </span>
                      <span
                        data-senior-quadrant-catname="true"
                        data-senior-keep-size="true"
                        className={`mt-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-semibold leading-none whitespace-nowrap shadow-xs max-w-[82px] truncate ${
                          isPicked
                            ? 'bg-[#2F6B4F] text-white'
                            : 'bg-white/92 dark:bg-[#17211C]/92 text-[#1A2620] dark:text-[#EDF2EE]'
                        }`}
                      >
                        {row.cat.unlocked
                          ? row.cat.name
                          : isEn
                          ? 'Pending (?)'
                          : 'รอเปิดตัว'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* X-Axis Ticks & Label */}
            <div
              data-senior-quadrant-xaxis="true"
              data-no-elderly-wrap="true"
              data-senior-keep-size="true"
              className="flex items-center justify-between text-[10px] font-mono-num text-[#5E6B63] dark:text-[#98A69D] px-1"
            >
              <span data-senior-keep-size="true">0%</span>
              <span
                data-senior-keep-size="true"
                className="font-sans font-medium text-[11px] text-center"
              >
                {isEn ? 'Goal Progress (0% – 100%)' : 'ความคืบหน้าของเป้าหมาย (0% – 100%)'}
              </span>
              <span data-senior-keep-size="true">100%</span>
            </div>
          </div>
        </div>

        {/* Interactive Tooltip Card when a cat is tapped on the Matrix */}
        {selectedRow ? (
          <div className="rounded-2xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-[#2F6B4F]/30 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 flex items-center justify-center shrink-0">
                {selectedRow.isRunaway ? (
                  <span className="text-xl" aria-hidden="true">
                    🐾
                  </span>
                ) : (
                  <CatSvg
                    coat={selectedRow.cat.coat}
                    stage={selectedRow.stage}
                    animState={selectedRow.isThin ? 'hungry' : 'happy'}
                    chubby={selectedRow.chubby}
                    plumpness={selectedRow.plumpness}
                    thin={selectedRow.isThin}
                    fullness={selectedRow.fullness}
                    locked={!selectedRow.cat.unlocked}
                    variantSeed={selectedRow.cat.id}
                    size={44}
                  />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-bold text-[#1A2620] dark:text-white leading-snug break-words">
                    {selectedRow.cat.unlocked
                      ? selectedRow.cat.name
                      : isEn
                      ? 'Mystery Cat (Pending Reveal)'
                      : 'น้องแมวปริศนา (รอเปิดตัว)'}
                  </span>
                  <span className="text-xs text-[#5E6B63] dark:text-[#98A69D]">·</span>
                  <span className={`text-xs font-semibold ${getQuadrantTextClass(selectedRow.quadrantId)}`}>
                    {getQuadrantLabel(selectedRow.quadrantId)}
                  </span>
                </div>
                <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words mt-0.5">
                  {selectedRow.goal?.title || selectedRow.cat.goalTitle}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-mono-num mt-1">
                  <span className="text-[#2F6B4F] dark:text-[#7AC49D] font-semibold">
                    {isEn ? 'Goal' : 'เป้าหมาย'} {selectedRow.goalPct}%
                  </span>
                  <span className="text-[#D96B4F] dark:text-[#F29C85] font-semibold">
                    {isEn ? 'Health' : 'สุขภาพรวม'} {selectedRow.healthPct}%
                  </span>
                  <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    ({isEn ? 'Full' : 'อิ่ม'} {selectedRow.fullness}% ·{' '}
                    {isEn ? 'Happy' : 'สุข'} {selectedRow.happiness}%)
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <button
                type="button"
                onClick={() => onSelectCatForCare(selectedRow.cat.id)}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <span>{isEn ? 'Care for Cat' : 'ไปดูแลน้องตัวนี้'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedPlotCatId(null)}
                aria-label={isEn ? 'Close tooltip' : 'ปิดรายละเอียด'}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 flex items-center justify-center text-[#5E6B63] hover:text-[#1A2620] dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <DismissibleHint
            storageKey="cattery_hint_cat_matrix_bottom"
            dismissLabel={isEn ? 'Dismiss hint' : 'ปิดคำแนะนำ'}
            className="py-1"
            text={
              isEn
                ? 'Tap a cat above for % goal & health'
                : 'แตะหน้าน้องแมวด้านบนดูค่า % เป้าหมาย'
            }
          />
        )}
      </section>

      {/* Section 2: Dual-Bar Comparison List */}
      <section
        aria-label={isEn ? 'Dual-Bar Cat Comparison List' : 'กราฟแท่งคู่เปรียบเทียบรายตัว'}
        className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-semibold flex items-center gap-2">
              <ArrowUpDown className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
              <span>
                {isEn
                  ? `Cat-by-Cat Comparison (${sortedRows.length})`
                  : `เปรียบเทียบน้องแมวรายตัว (${sortedRows.length} ตัว)`}
              </span>
            </h2>
            {/* Legend */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5E6B63] dark:text-[#98A69D] mt-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-2 rounded-full bg-[#2F6B4F] inline-block" />
                <span>{isEn ? 'Goal Progress (%)' : 'ความคืบหน้าเป้าหมาย (%)'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-2 rounded-full bg-[#E87A5D] inline-block" />
                <span>{isEn ? 'Cat Overall Health (%)' : 'สุขภาพรวมน้องแมว (%)'}</span>
              </span>
            </div>
          </div>

          {/* Sort Segmented Control */}
          <div
            role="group"
            aria-label={isEn ? 'Sort comparison list' : 'เรียงลำดับน้องแมว'}
            className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 self-start sm:self-auto max-w-full"
          >
            {(
              [
                {
                  key: 'health_asc' as SortKey,
                  labelTh: 'สุขภาพน้อยสุดก่อน',
                  labelEn: 'Lowest Health',
                },
                {
                  key: 'goal_desc' as SortKey,
                  labelTh: 'เป้าหมายคืบหน้ามากสุด',
                  labelEn: 'Top Goal %',
                },
                {
                  key: 'level_desc' as SortKey,
                  labelTh: 'เลเวลสูงสุด',
                  labelEn: 'Highest Level',
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSortBy(opt.key)}
                className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                  sortBy === opt.key
                    ? 'bg-[#2F6B4F] text-white shadow-xs'
                    : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                }`}
              >
                {isEn ? opt.labelEn : opt.labelTh}
              </button>
            ))}
          </div>
        </div>

        {/* Comparison Rows */}
        <div className="divide-y divide-black/6 dark:divide-white/8">
          {sortedRows.map((row) => {
            const coat = CAT_COATS[row.cat.coat];
            return (
              <button
                key={row.cat.id}
                type="button"
                onClick={() => onSelectCatForCare(row.cat.id)}
                className="w-full py-3.5 px-2 -mx-2 rounded-2xl hover:bg-[#FAF8F4] dark:hover:bg-white/[0.04] transition-colors text-left flex flex-col sm:flex-row sm:items-center gap-3 group"
              >
                {/* Cat Identity & Goal */}
                <div className="flex items-center gap-3 sm:w-[44%] min-w-0 shrink-0">
                  <div className="w-12 h-12 rounded-2xl bujo-dots bg-[#FAF6EC] dark:bg-[#111915] border border-black/8 dark:border-white/10 flex items-center justify-center shrink-0">
                    {row.isRunaway ? (
                      <span className="text-xl" aria-hidden="true">
                        🐾
                      </span>
                    ) : (
                      <CatSvg
                        coat={row.cat.coat}
                        stage={row.stage}
                        animState={row.isThin ? 'hungry' : 'idle'}
                        chubby={row.chubby}
                        plumpness={row.plumpness}
                        thin={row.isThin}
                        fullness={row.fullness}
                        locked={!row.cat.unlocked}
                        variantSeed={row.cat.id}
                        size={44}
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-semibold text-[#1A2620] dark:text-white leading-snug break-words">
                        {row.cat.unlocked
                          ? row.cat.name
                          : isEn
                          ? 'Mystery Cat'
                          : 'น้องแมวปริศนา'}
                      </span>
                      <span className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D] shrink-0">
                        Lv.{row.stage}
                      </span>
                      <span className="text-[#5E6B63] dark:text-[#98A69D]">·</span>
                      <span className={`text-[11px] font-semibold leading-snug break-words ${getQuadrantTextClass(row.quadrantId)}`}>
                        {getQuadrantLabel(row.quadrantId)}
                      </span>
                    </div>
                    <div className="text-xs text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words mt-0.5">
                      {row.goal?.title || row.cat.goalTitle}
                      <span className="hidden md:inline opacity-75">
                        {' '}
                        · {isEn ? coat.breedEn : coat.breedTh}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Stacked Dual Horizontal Bars */}
                <div className="flex-1 min-w-0 space-y-2">
                  {/* Bar 1: Goal Progress (Green) */}
                  <div className="flex items-center gap-2.5">
                    <div className="w-16 sm:w-[72px] text-[11px] text-[#5E6B63] dark:text-[#98A69D] inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                      <Target className="w-3 h-3 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                      <span>{isEn ? 'Goal' : 'เป้าหมาย'}</span>
                    </div>
                    <div className="flex-1 h-2.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#2F6B4F] dark:bg-[#52A67C] transition-all duration-300"
                        style={{ width: `${row.goalPct}%` }}
                      />
                    </div>
                    <span className="w-10 text-right text-xs font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D] shrink-0">
                      {row.goalPct}%
                    </span>
                  </div>

                  {/* Bar 2: Cat Health (Warm Coral-Orange) */}
                  <div className="flex items-center gap-2.5">
                    <div className="w-16 sm:w-[72px] text-[11px] text-[#5E6B63] dark:text-[#98A69D] inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                      <Heart className="w-3 h-3 text-[#E87A5D] shrink-0" />
                      <span>{isEn ? 'Health' : 'สุขภาพ'}</span>
                    </div>
                    <div className="flex-1 h-2.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          row.healthPct < 40 ? 'bg-rose-500' : 'bg-[#E87A5D]'
                        }`}
                        style={{ width: `${row.healthPct}%` }}
                      />
                    </div>
                    <span
                      className={`w-10 text-right text-xs font-mono-num font-semibold shrink-0 ${
                        row.healthPct < 40
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-[#D96B4F] dark:text-[#F29C85]'
                      }`}
                    >
                      {row.healthPct}%
                    </span>
                  </div>
                </div>

                {/* Action Cue */}
                <div className="hidden sm:flex items-center justify-center text-[#5E6B63] dark:text-[#98A69D] group-hover:text-[#2F6B4F] dark:group-hover:text-[#7AC49D] transition-colors shrink-0">
                  <ArrowRight className="w-4 h-4" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
