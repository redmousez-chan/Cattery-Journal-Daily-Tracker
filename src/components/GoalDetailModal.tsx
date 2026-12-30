import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  BellOff,
  Check,
  Fish,
  MessageSquarePlus,
  Minus,
  Pencil,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  DIMENSIONS,
  DIMENSION_MAP,
  HORIZON_META,
  getCatCareStatus,
  getGentleSisterCheckinFeedback,
  getGoalProgressPercent,
} from '../data/dimensions';
import { resolveCatDisplayProfile } from '../utils/catDisplay';
import { getLogicalTodayKey } from '../utils/logicalDate';
import type {
  AppLanguage,
  CompanionCat,
  DailyTrackerLog,
  FamilyGoalChangeRequest,
  FamilyGoalEditPatch,
  FamilyGoalFrequency,
  FamilyRoom,
  FamilySharedGoal,
  Goal,
  GoalTrackingMode,
  LifeDimension,
} from '../types/journal';
import {
  formatFamilyGoalProgressLabel,
  formatGoalFrequencyLabel,
  formatGoalFrequencyTarget,
  formatGoalProgressWithPeriod,
  formatGoalReminderSummary,
  formatPersonalGoalProgressLabel,
  getFamilyGoalPeriodStatus,
  getGoalDisplayUnit,
  getGoalQuickActionDisplay,
  getGoalTargetSpec,
  getGoalTodayDisplayProgress,
  getSmartGoalStep,
  isDailySingleCheckGoal,
} from '../utils/goalPeriod';
import { UnifiedCatAvatar } from './UnifiedCatAvatar';
import { FamilyStackedProgressBar } from './FamilyStackedProgressBar';
import { GoalHeatmapGrid } from './GoalHeatmapGrid';
import {
  buildGoalHeatmapDays,
  buildPersonalGoalWeeklyHeatmap,
  hexToRgba,
  resolveGoalAccentColor,
  resolveGoalIcon,
} from '../utils/goalAppearance';
import {
  buildFamilyGoalHeatmapDays,
  buildFamilyGoalWeeklyHeatmap,
} from '../utils/familyMemberColors';
import { canManageFamilyGoal } from '../services/familySyncService';

interface GoalDetailModalProps {
  goal: Goal | null;
  familyGoal?: FamilySharedGoal | null;
  familyRoom?: FamilyRoom | null;
  currentFamilyUid?: string;
  cat?: CompanionCat;
  goals?: Goal[];
  cats?: CompanionCat[];
  dailyLogs?: Record<string, DailyTrackerLog>;
  todayKey?: string;
  todayLogged: number;
  language?: AppLanguage;
  onLogGoalProgress: (goalId: string, amount: number) => void;
  onLogFamilyProgress?: (goalId: string, delta: number) => void | Promise<void>;
  onUpdateFamilyGoal?: (goalId: string, patch: FamilyGoalEditPatch) => void | Promise<void>;
  onRenewFamilyGoal?: (goalId: string) => void | Promise<void>;
  onDeleteFamilyGoal?: (goalId: string) => void | Promise<void>;
  onSubmitFamilyGoalChangeRequest?: (
    goalId: string,
    input: { reason: string; proposedPatch: FamilyGoalEditPatch }
  ) => void | Promise<void>;
  onResolveFamilyGoalChangeRequest?: (
    goalId: string,
    requestId: string,
    decision: 'approved' | 'rejected'
  ) => void | Promise<void>;
  onScaleGoalTarget?: (goalId: string, mode: 'up' | 'down' | 'mini_today') => void;
  onEditGoal: (goal: Goal) => void;
  onShareGoal?: (goal: Goal, cat: CompanionCat) => void;
  onOpenGoalCompletion?: (goalId: string) => void;
  onNavigateGoals: () => void;
  onActionToast?: (title: string, detail?: string) => void;
  onClose: () => void;
}

export const GoalDetailModal: React.FC<GoalDetailModalProps> = ({
  goal,
  familyGoal = null,
  familyRoom = null,
  currentFamilyUid = '',
  cat,
  goals,
  cats,
  dailyLogs,
  todayKey: todayKeyProp,
  todayLogged,
  language = 'th',
  onLogGoalProgress,
  onLogFamilyProgress,
  onUpdateFamilyGoal,
  onRenewFamilyGoal,
  onDeleteFamilyGoal,
  onSubmitFamilyGoalChangeRequest,
  onResolveFamilyGoalChangeRequest,
  onScaleGoalTarget,
  onEditGoal,
  onShareGoal,
  onOpenGoalCompletion,
  onNavigateGoals,
  onActionToast,
  onClose,
}) => {
  const [customAmount, setCustomAmount] = useState('');
  const [feedback, setFeedback] = useState('');
  const [heatmapRange, setHeatmapRange] = useState<14 | 28>(14);
  const [familyPanelMode, setFamilyPanelMode] = useState<'none' | 'edit' | 'request'>('none');
  const [confirmDeleteFamily, setConfirmDeleteFamily] = useState(false);
  const [famEditTitle, setFamEditTitle] = useState('');
  const [famEditDimension, setFamEditDimension] = useState<LifeDimension>('relationships');
  const [famEditMode, setFamEditMode] = useState<GoalTrackingMode>('cumulative');
  const [famEditFreq, setFamEditFreq] = useState<FamilyGoalFrequency>('weekly');
  const [famEditTarget, setFamEditTarget] = useState('1');
  const [famEditUnit, setFamEditUnit] = useState('ครั้ง');
  const [famEditTargetDate, setFamEditTargetDate] = useState('');
  const [famRequestReason, setFamRequestReason] = useState('');
  const [famActionBusy, setFamActionBusy] = useState(false);

  // Sync family edit/request form fields whenever the opened familyGoal changes
  useEffect(() => {
    if (!familyGoal) return;
    setFamilyPanelMode('none');
    setConfirmDeleteFamily(false);
    setFamRequestReason('');
    setFamEditTitle(familyGoal.title || '');
    setFamEditDimension(familyGoal.dimension || 'relationships');
    const mode: GoalTrackingMode =
      familyGoal.trackingMode === 'periodic' ? 'periodic' : 'cumulative';
    setFamEditMode(mode);
    setFamEditFreq(familyGoal.frequency || 'weekly');
    const initTarget =
      mode === 'periodic'
        ? Math.max(1, Number(familyGoal.periodTarget ?? familyGoal.dailyStepHint) || 1)
        : Math.max(1, Number(familyGoal.targetTotal) || 1);
    setFamEditTarget(String(initTarget));
    setFamEditUnit(familyGoal.unit || (language === 'en' ? 'times' : 'ครั้ง'));
    setFamEditTargetDate(familyGoal.targetDate || '');
  }, [familyGoal?.id, language]);

  if (!goal && !familyGoal) return null;

  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';
  const todayKey = todayKeyProp || getLogicalTodayKey();

  // Family Shared Goal Detail View (using the exact same shared helpers & member-colored Heatmap)
  if (!goal && familyGoal) {
    const famStatus = getFamilyGoalPeriodStatus(familyGoal, todayKey);
    const isCumulative = famStatus.trackingMode === 'cumulative';
    const dim = DIMENSION_MAP[familyGoal.dimension];
    const unitLabel = getGoalDisplayUnit(familyGoal);
    const totalPct = Math.min(
      100,
      Math.round((Math.max(0, familyGoal.currentTotal || 0) / Math.max(1, familyGoal.targetTotal || 1)) * 100)
    );
    const effectiveTarget = isCumulative
      ? Math.max(
          1,
          familyGoal.dailyStepHint && familyGoal.dailyStepHint > 0
            ? familyGoal.dailyStepHint
            : Math.round(Math.max(1, Number(familyGoal.targetTotal) || 1) / 30)
        )
      : famStatus.periodTarget;
    const quickStep =
      familyGoal.dailyStepHint && familyGoal.dailyStepHint > 0
        ? familyGoal.dailyStepHint
        : getSmartGoalStep(unitLabel, effectiveTarget);
    const quickAction = getGoalQuickActionDisplay(
      {
        target: effectiveTarget,
        step: quickStep,
        isDone: famStatus.isComplete,
        unit: unitLabel,
        goalTitle: familyGoal.title,
      },
      isEn
    );
    const periodProgressReadout = isCumulative
      ? formatGoalProgressWithPeriod({
          logged: famStatus.periodLogged,
          target: famStatus.periodTarget,
          unit: unitLabel,
          periodKind: 'cumulative',
          isEn,
          spacedSlash: true,
          includePercent: true,
        })
      : formatFamilyGoalProgressLabel(familyGoal, todayKey, isEn, {
          spacedSlash: true,
          includePercent: true,
        });
    const isWeeklyFamilyGoal = famStatus.periodKind === 'week';
    const familyHeatmap = !isWeeklyFamilyGoal
      ? buildFamilyGoalHeatmapDays(familyGoal, familyRoom, todayKey, heatmapRange, {
          isEn,
          dailyLogs,
        })
      : null;
    const familyWeeklyHeatmap = isWeeklyFamilyGoal
      ? buildFamilyGoalWeeklyHeatmap(familyGoal, familyRoom, todayKey, heatmapRange, {
          isEn,
          dailyLogs,
        })
      : null;

    const canManage = canManageFamilyGoal(familyGoal, familyRoom, currentFamilyUid);
    const allChangeRequests: FamilyGoalChangeRequest[] = Array.isArray(familyGoal.changeRequests)
      ? familyGoal.changeRequests
      : [];
    const pendingRequests = allChangeRequests.filter((r) => r.status === 'pending');
    const visibleRequests = canManage
      ? [
          ...pendingRequests,
          ...allChangeRequests.filter((r) => r.status !== 'pending').slice(0, 2),
        ]
      : allChangeRequests
          .filter((r) => r.requestedByUid === currentFamilyUid || r.status === 'pending')
          .slice(0, 3);

    const openFamilyForm = (mode: 'edit' | 'request') => {
      const currentMode: GoalTrackingMode =
        familyGoal.trackingMode === 'periodic' ? 'periodic' : 'cumulative';
      setFamEditTitle(familyGoal.title || '');
      setFamEditDimension(familyGoal.dimension || 'relationships');
      setFamEditMode(currentMode);
      setFamEditFreq(familyGoal.frequency || 'weekly');
      const initTarget =
        currentMode === 'periodic'
          ? Math.max(1, Number(familyGoal.periodTarget ?? familyGoal.dailyStepHint) || 1)
          : Math.max(1, Number(familyGoal.targetTotal) || 1);
      setFamEditTarget(String(initTarget));
      setFamEditUnit(familyGoal.unit || (isEn ? 'times' : 'ครั้ง'));
      setFamEditTargetDate(familyGoal.targetDate || '');
      setFamRequestReason('');
      setConfirmDeleteFamily(false);
      setFamilyPanelMode((prev) => (prev === mode ? 'none' : mode));
    };

    const buildFamilyEditPatch = (): FamilyGoalEditPatch => {
      const parsedTarget = Math.max(1, Math.round(Number(famEditTarget) || 1));
      const cleanUnit = famEditUnit.trim() || unitLabel;
      const cleanTitle = famEditTitle.trim() || familyGoal.title;
      return {
        title: cleanTitle,
        dimension: famEditDimension,
        trackingMode: famEditMode,
        ...(famEditMode === 'periodic'
          ? {
              frequency: famEditFreq,
              periodTarget: parsedTarget,
              targetTotal: Math.max(
                parsedTarget,
                famEditFreq === 'daily'
                  ? parsedTarget * 30
                  : famEditFreq === 'weekly'
                  ? parsedTarget * 4
                  : parsedTarget
              ),
            }
          : {
              frequency: undefined,
              periodTarget: undefined,
              targetTotal: parsedTarget,
            }),
        unit: cleanUnit,
        ...(famEditTargetDate ? { targetDate: famEditTargetDate } : {}),
      };
    };

    const prevFamMode: GoalTrackingMode =
      familyGoal.trackingMode === 'periodic' ? 'periodic' : 'cumulative';
    const prevFamTargetNum =
      prevFamMode === 'periodic'
        ? Math.max(1, Number(familyGoal.periodTarget ?? familyGoal.dailyStepHint) || 1)
        : Math.max(1, Number(familyGoal.targetTotal) || 1);
    const parsedEditTargetNum = Math.max(1, Math.round(Number(famEditTarget) || 1));
    const hasFamTargetOrFreqChange =
      famEditMode !== prevFamMode ||
      (famEditMode === 'periodic' && famEditFreq !== (familyGoal.frequency || 'weekly')) ||
      parsedEditTargetNum !== prevFamTargetNum;

    const handleSaveFamilyEdit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!onUpdateFamilyGoal || famActionBusy) return;
      setFamActionBusy(true);
      try {
        await onUpdateFamilyGoal(familyGoal.id, buildFamilyEditPatch());
        setFamilyPanelMode('none');
        setFeedback(
          isEn
            ? 'Updated family goal — past completed days stay preserved.'
            : 'บันทึกเป้าหมายครอบครัวแล้ว (สถิติวันที่ทำครบในอดีตยังคงอยู่เหมือนเดิม)'
        );
        setTimeout(() => setFeedback(''), 4000);
      } finally {
        setFamActionBusy(false);
      }
    };

    const handleSubmitChangeRequest = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!onSubmitFamilyGoalChangeRequest || famActionBusy) return;
      setFamActionBusy(true);
      try {
        await onSubmitFamilyGoalChangeRequest(familyGoal.id, {
          reason: famRequestReason.trim(),
          proposedPatch: buildFamilyEditPatch(),
        });
        setFamilyPanelMode('none');
        setFamRequestReason('');
        setFeedback(
          isEn
            ? 'Your adjustment request has been sent to the room owner.'
            : 'ส่งคำขอปรับเป้าหมายให้เจ้าของบ้านเรียบร้อยแล้ว'
        );
        setTimeout(() => setFeedback(''), 4000);
      } finally {
        setFamActionBusy(false);
      }
    };

    const handleResolveRequest = async (
      requestId: string,
      decision: 'approved' | 'rejected'
    ) => {
      if (!onResolveFamilyGoalChangeRequest || famActionBusy) return;
      setFamActionBusy(true);
      try {
        await onResolveFamilyGoalChangeRequest(familyGoal.id, requestId, decision);
        setFeedback(
          decision === 'approved'
            ? isEn
              ? 'Approved & applied changes to this family goal.'
              : 'อนุมัติและอัปเดตเป้าหมายครอบครัวแล้ว'
            : isEn
            ? 'Declined adjustment request.'
            : 'ปฏิเสธคำขอปรับเป้าหมายแล้ว'
        );
        setTimeout(() => setFeedback(''), 4000);
      } finally {
        setFamActionBusy(false);
      }
    };

    const formatCadenceLabel = (
      mode?: GoalTrackingMode,
      freq?: FamilyGoalFrequency
    ): string => {
      if (mode !== 'periodic') return isEn ? 'Cumulative' : 'สะสมรวม';
      if (freq === 'daily') return isEn ? 'Daily' : 'รายวัน';
      if (freq === 'monthly') return isEn ? 'Monthly' : 'รายเดือน';
      return isEn ? 'Weekly' : 'รายสัปดาห์';
    };

    const handleFamilyLog = (delta: number) => {
      if (!Number.isFinite(delta) || delta === 0 || !onLogFamilyProgress) return;
      void onLogFamilyProgress(familyGoal.id, delta);
      const sign = delta > 0 ? '+' : '';
      const detail = `${sign}${delta.toLocaleString(locale)} ${unitLabel}`;
      setFeedback(
        isEn
          ? `Updated shared family progress (${detail})`
          : `บันทึกความคืบหน้าเป้าหมายครอบครัวแล้ว (${detail})`
      );
      onActionToast?.(
        isEn ? `Updated: ${familyGoal.title}` : `บันทึก "${familyGoal.title}" แล้ว`,
        detail
      );
      setTimeout(() => setFeedback(''), 4000);
    };

    return (
      <div
        className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="goal-detail-title"
        onClick={onClose}
      >
        <div
          className="w-full max-w-lg bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-amber-500/25 dark:border-amber-400/20 max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto mt-3" />

          {/* Header */}
          <div className="px-5 pt-4 pb-3 border-b border-black/8 dark:border-white/10 space-y-2 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex-1 min-w-0 text-xs text-[#5E6B63] dark:text-[#98A69D] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-500/15 text-[#9C5410] dark:text-[#F2C078] font-semibold whitespace-nowrap">
                  <span>🏠</span>
                  <span>{isEn ? 'Family' : 'ครอบครัว'}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold whitespace-nowrap" style={{ color: dim.accentHex }}>
                  {isEn ? dim.labelEn : dim.labelTh}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num whitespace-nowrap">
                  {isEn ? famStatus.frequencyBadgeEn : famStatus.frequencyBadgeTh}
                </span>
                {familyGoal.targetDate && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num whitespace-nowrap">
                      {isEn ? `Due ${familyGoal.targetDate}` : `ครบกำหนด ${familyGoal.targetDate}`}
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {familyGoal.completed && onRenewFamilyGoal && (
                  <button
                    type="button"
                    onClick={() => void onRenewFamilyGoal(familyGoal.id)}
                    className="min-h-[36px] px-2.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Renew Goal' : 'ต่ออายุเป้าหมายเดิม'}</span>
                  </button>
                )}
                {canManage && onUpdateFamilyGoal && (
                  <button
                    type="button"
                    onClick={() => openFamilyForm('edit')}
                    aria-label={isEn ? 'Edit family goal' : 'แก้ไขเป้าหมายครอบครัว'}
                    title={isEn ? 'Edit' : 'แก้ไข'}
                    className={`min-h-[36px] px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                      familyPanelMode === 'edit'
                        ? 'bg-[#D27D2C] text-white'
                        : 'bg-amber-500/12 text-[#9C5410] dark:text-[#F2C078] hover:bg-amber-500/20'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Edit' : 'แก้ไข'}</span>
                  </button>
                )}
                {canManage && onDeleteFamilyGoal && !familyGoal.completed && (
                  <button
                    type="button"
                    onClick={() => {
                      setFamilyPanelMode('none');
                      setConfirmDeleteFamily((prev) => !prev);
                    }}
                    aria-label={isEn ? 'Delete family goal' : 'ลบเป้าหมายครอบครัว'}
                    title={isEn ? 'Delete' : 'ลบ'}
                    className={`min-h-[36px] min-w-[36px] rounded-xl inline-flex items-center justify-center transition-colors cursor-pointer ${
                      confirmDeleteFamily
                        ? 'bg-rose-600 text-white'
                        : 'text-[#5E6B63] dark:text-[#98A69D] hover:bg-rose-500/12 hover:text-rose-600 dark:hover:text-rose-400'
                    }`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                {!canManage && onSubmitFamilyGoalChangeRequest && (
                  <button
                    type="button"
                    onClick={() => openFamilyForm('request')}
                    className={`min-h-[36px] px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                      familyPanelMode === 'request'
                        ? 'bg-[#D27D2C] text-white'
                        : 'bg-amber-500/12 text-[#9C5410] dark:text-[#F2C078] hover:bg-amber-500/20'
                    }`}
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5 shrink-0" />
                    <span>{isEn ? 'Request edit' : 'ขอปรับเป้าหมาย'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={isEn ? 'Close goal details' : 'ปิดรายละเอียดเป้าหมาย'}
                  className="min-h-[36px] min-w-[36px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex items-start gap-2.5 min-w-0">
              <span
                className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 border-2 border-dashed mt-0.5 bg-amber-500/12 border-amber-500/45"
                aria-hidden="true"
              >
                🏠
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <h2 id="goal-detail-title" className="text-lg font-semibold leading-snug break-words">
                  {familyGoal.title}
                </h2>
                <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] flex flex-wrap items-center gap-x-1.5">
                  {familyRoom && <span>{familyRoom.roomName}</span>}
                  {familyGoal.createdByName && (
                    <>
                      {familyRoom && <span aria-hidden="true">·</span>}
                      <span>
                        {isEn
                          ? `Created by ${familyGoal.createdByName}`
                          : `สร้างโดย ${familyGoal.createdByName}`}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="p-5 overflow-y-auto overscroll-contain space-y-4 flex-1 pb-safe">
            {feedback && (
              <div className="rounded-2xl bg-[#2F6B4F]/10 border border-[#2F6B4F]/20 px-3.5 py-2.5 text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D]">
                {feedback}
              </div>
            )}

            {/* Inline Delete Confirmation (Owner / Creator only) */}
            {canManage && confirmDeleteFamily && onDeleteFamilyGoal && (
              <div className="rounded-2xl border border-rose-500/30 bg-rose-50/80 dark:bg-rose-950/25 p-3.5 space-y-2.5">
                <div className="text-xs font-semibold text-rose-800 dark:text-rose-200 leading-snug">
                  {isEn
                    ? `Delete "${familyGoal.title}" from your family space? This cannot be undone.`
                    : `ต้องการลบเป้าหมายครอบครัว "${familyGoal.title}" ใช่ไหม? (ไม่สามารถย้อนกลับได้)`}
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteFamily(false)}
                    className="min-h-[36px] px-3 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-white/5 text-xs font-semibold text-[#425249] dark:text-[#C5D1CA]"
                  >
                    {isEn ? 'Cancel' : 'ยกเลิก'}
                  </button>
                  <button
                    type="button"
                    disabled={famActionBusy}
                    onClick={async () => {
                      setFamActionBusy(true);
                      try {
                        await onDeleteFamilyGoal(familyGoal.id);
                      } finally {
                        setFamActionBusy(false);
                      }
                    }}
                    className="min-h-[36px] px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
                  >
                    {isEn ? 'Confirm Delete' : 'ยืนยันลบเป้าหมาย'}
                  </button>
                </div>
              </div>
            )}

            {/* Inline Edit Form (Owner / Creator) OR Request Adjustment Form (Other Member) */}
            {(familyPanelMode === 'edit' || familyPanelMode === 'request') && (
              <form
                onSubmit={
                  familyPanelMode === 'edit' ? handleSaveFamilyEdit : handleSubmitChangeRequest
                }
                className="rounded-2xl border border-amber-500/30 bg-[#FFFBF4] dark:bg-[#1E1A14] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-bold text-[#9C5410] dark:text-[#F2C078]">
                    {familyPanelMode === 'edit'
                      ? isEn
                        ? 'Edit Family Goal'
                        : 'แก้ไขเป้าหมายครอบครัว'
                      : isEn
                      ? 'Request Goal Adjustment'
                      : 'ขอปรับรายละเอียดเป้าหมาย'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setFamilyPanelMode('none')}
                    className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] hover:underline"
                  >
                    {isEn ? 'Cancel' : 'ยกเลิก'}
                  </button>
                </div>

                {/* Title */}
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Goal Title' : 'ชื่อเป้าหมาย'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={famEditTitle}
                    onChange={(e) => setFamEditTitle(e.target.value)}
                    className="w-full min-w-0 min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#D27D2C]"
                  />
                </div>

                {/* Category / Dimension */}
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Category' : 'หมวดหมู่'}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {DIMENSIONS.map((d) => {
                      const active = famEditDimension === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setFamEditDimension(d.id)}
                          className={`min-h-[36px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors text-left truncate ${
                            active
                              ? 'bg-[#D27D2C] text-white border-[#D27D2C]'
                              : 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/12 text-[#1A2620] dark:text-[#EDF2EE]'
                          }`}
                        >
                          {isEn ? d.labelEn : d.labelTh}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Frequency / Tracking Mode */}
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Frequency' : 'ความถี่'}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: 'daily', mode: 'periodic', freq: 'daily', th: 'รายวัน', en: 'Daily' },
                        { id: 'weekly', mode: 'periodic', freq: 'weekly', th: 'รายสัปดาห์', en: 'Weekly' },
                        { id: 'monthly', mode: 'periodic', freq: 'monthly', th: 'รายเดือน', en: 'Monthly' },
                        { id: 'cumulative', mode: 'cumulative', freq: undefined, th: 'สะสมรวม', en: 'Total' },
                      ] as const
                    ).map((opt) => {
                      const active =
                        opt.mode === 'cumulative'
                          ? famEditMode === 'cumulative'
                          : famEditMode === 'periodic' && famEditFreq === opt.freq;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setFamEditMode(opt.mode);
                            if (opt.freq) setFamEditFreq(opt.freq);
                          }}
                          className={`min-h-[36px] px-2 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                            active
                              ? 'bg-[#2F6B4F] text-white border-[#2F6B4F]'
                              : 'bg-white dark:bg-[#17211C] border-black/10 dark:border-white/12 text-[#1A2620] dark:text-[#EDF2EE]'
                          }`}
                        >
                          {isEn ? opt.en : opt.th}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Target Amount + Unit */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1 min-w-0">
                    <label className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                      {famEditMode === 'cumulative'
                        ? isEn
                          ? 'Total Target'
                          : 'เป้าหมายรวม'
                        : isEn
                        ? 'Target / Cycle'
                        : 'จำนวนต่อรอบ'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      required
                      value={famEditTarget}
                      onChange={(e) => setFamEditTarget(e.target.value)}
                      className="w-full min-w-0 min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-[#D27D2C]"
                    />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <label className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Unit' : 'หน่วยนับ'}
                    </label>
                    <input
                      type="text"
                      maxLength={24}
                      value={famEditUnit}
                      onChange={(e) => setFamEditUnit(e.target.value)}
                      className="w-full min-w-0 min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#D27D2C]"
                    />
                  </div>
                </div>

                {/* Due Date */}
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Due Date' : 'วันครบกำหนด'}
                  </label>
                  <input
                    type="date"
                    value={famEditTargetDate}
                    onChange={(e) => setFamEditTargetDate(e.target.value)}
                    className="w-full min-w-0 min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-[#D27D2C]"
                  />
                </div>

                {/* Reason field (Request mode only) */}
                {familyPanelMode === 'request' && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? 'Short reason for request' : 'เหตุผลสั้นๆ ที่ขอปรับ'}
                    </label>
                    <textarea
                      rows={2}
                      required
                      maxLength={240}
                      value={famRequestReason}
                      onChange={(e) => setFamRequestReason(e.target.value)}
                      placeholder={
                        isEn
                          ? 'e.g. Busy week — let us adjust to 3 times/week'
                          : 'เช่น ช่วงนี้งานยุ่ง ขอปรับเป็นสัปดาห์ละ 3 ครั้ง'
                      }
                      className="w-full min-w-0 px-3 py-2 rounded-xl bg-white dark:bg-[#17211C] border border-black/12 dark:border-white/15 text-xs focus:outline-none focus:ring-2 focus:ring-[#D27D2C]"
                    />
                  </div>
                )}

                {familyPanelMode === 'edit' && hasFamTargetOrFreqChange && (
                  <div className="text-[11px] text-[#2F6B4F] dark:text-[#86D1A9] bg-[#EEF6F0] dark:bg-[#14261C] border border-[#2F6B4F]/20 rounded-xl px-3 py-2 leading-snug">
                    {isEn
                      ? 'Applies from today onward — past completed days stay preserved.'
                      : 'เริ่มใช้เป้าหมายใหม่ตั้งแต่วันนี้เป็นต้นไป สถิติวันที่ทำครบในอดีตจะยังคงอยู่เหมือนเดิม'}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setFamilyPanelMode('none')}
                    className="min-h-[38px] px-3.5 rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-white/5 text-xs font-semibold text-[#425249] dark:text-[#C5D1CA]"
                  >
                    {isEn ? 'Cancel' : 'ยกเลิก'}
                  </button>
                  <button
                    type="submit"
                    disabled={famActionBusy}
                    className="min-h-[38px] px-4 rounded-xl bg-[#D27D2C] hover:bg-[#BC6B1F] text-white text-xs font-bold disabled:opacity-50"
                  >
                    {familyPanelMode === 'edit'
                      ? isEn
                        ? 'Save Changes'
                        : 'บันทึกการแก้ไข'
                      : isEn
                      ? 'Send Request'
                      : 'ส่งคำขอปรับเป้าหมาย'}
                  </button>
                </div>
              </form>
            )}

            {/* Pending / Recent Member Change Requests */}
            {visibleRequests.length > 0 && (
              <div className="rounded-2xl border border-amber-500/25 bg-[#FFFBF4] dark:bg-[#1E1A14] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#9C5410] dark:text-[#F2C078]">
                    {isEn
                      ? `Adjustment Requests (${pendingRequests.length} pending)`
                      : `คำขอปรับเป้าหมาย (${pendingRequests.length} รายการรออนุมัติ)`}
                  </span>
                </div>
                <div className="space-y-2">
                  {visibleRequests.map((req) => {
                    const patch = req.proposedPatch || {};
                    const proposedTargetVal =
                      patch.trackingMode === 'periodic'
                        ? patch.periodTarget ?? patch.targetTotal
                        : patch.targetTotal ?? patch.periodTarget;
                    const proposedUnit = patch.unit || unitLabel;
                    const proposedDim = patch.dimension ? DIMENSION_MAP[patch.dimension] : null;
                    return (
                      <div
                        key={req.id}
                        className="rounded-xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-[#1A2620] dark:text-[#EDF2EE] truncate">
                            {req.requestedByName}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md font-semibold shrink-0 ${
                              req.status === 'pending'
                                ? 'bg-amber-500/15 text-[#9C5410] dark:text-[#F2C078]'
                                : req.status === 'approved'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {req.status === 'pending'
                              ? isEn
                                ? 'Pending'
                                : 'รออนุมัติ'
                              : req.status === 'approved'
                              ? isEn
                                ? 'Approved'
                                : 'อนุมัติแล้ว'
                              : isEn
                              ? 'Declined'
                              : 'ปฏิเสธแล้ว'}
                          </span>
                        </div>
                        <p className="text-xs text-[#425249] dark:text-[#C5D1CA] leading-snug break-words">
                          “{req.reason}”
                        </p>
                        <div className="flex flex-wrap gap-1.5 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                          {patch.title && patch.title !== familyGoal.title && (
                            <span className="px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/8">
                              {isEn ? 'Title:' : 'ชื่อ:'} {patch.title}
                            </span>
                          )}
                          {proposedDim && patch.dimension !== familyGoal.dimension && (
                            <span className="px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/8">
                              {isEn ? proposedDim.labelEn : proposedDim.labelTh}
                            </span>
                          )}
                          {patch.trackingMode && (
                            <span className="px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/8">
                              {formatCadenceLabel(patch.trackingMode, patch.frequency)}
                            </span>
                          )}
                          {proposedTargetVal !== undefined && (
                            <span className="px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/8 font-mono-num">
                              {isEn ? 'Target:' : 'เป้า:'}{' '}
                              {proposedTargetVal.toLocaleString(locale)} {proposedUnit}
                            </span>
                          )}
                          {patch.targetDate && patch.targetDate !== familyGoal.targetDate && (
                            <span className="px-2 py-0.5 rounded-md bg-black/5 dark:bg-white/8 font-mono-num">
                              {isEn ? 'Due:' : 'ครบกำหนด:'} {patch.targetDate}
                            </span>
                          )}
                        </div>
                        {req.status === 'pending' && canManage && onResolveFamilyGoalChangeRequest && (
                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              disabled={famActionBusy}
                              onClick={() => void handleResolveRequest(req.id, 'rejected')}
                              className="min-h-[34px] px-3 rounded-xl border border-rose-500/30 text-rose-700 dark:text-rose-300 hover:bg-rose-500/10 text-xs font-semibold disabled:opacity-50"
                            >
                              {isEn ? 'Decline' : 'ปฏิเสธ'}
                            </button>
                            <button
                              type="button"
                              disabled={famActionBusy}
                              onClick={() => void handleResolveRequest(req.id, 'approved')}
                              className="min-h-[34px] px-3.5 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs font-bold disabled:opacity-50"
                            >
                              {isEn ? 'Approve' : 'อนุมัติ'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Cumulative Family Progress + Stacked Member Colors */}
            <div className="space-y-2 rounded-2xl bg-[#FFFBF4] dark:bg-[#1E1A14] border border-amber-500/20 p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-[#5E6B63] dark:text-[#98A69D] font-medium">
                  {isEn ? 'Family Total Progress' : 'ความคืบหน้าสะสมทั้งบ้าน'}
                </span>
                <span className="font-mono-num font-semibold">
                  {(familyGoal.currentTotal || 0).toLocaleString(locale)} /{' '}
                  {(familyGoal.targetTotal || 1).toLocaleString(locale)} {unitLabel} ({totalPct}%)
                </span>
              </div>
              {familyRoom && (
                <FamilyStackedProgressBar
                  goal={familyGoal}
                  familyRoom={familyRoom}
                  isEn={isEn}
                  heightClass="h-2.5"
                  showLegend
                />
              )}
            </div>

            {/* Member-Colored 14/28-Day (or Weekly Bar) Family Heatmap */}
            <div className="rounded-2xl border border-black/8 dark:border-white/10 bg-[#FAF8F4] dark:bg-white/[0.03] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                    {isEn ? 'Family Activity Heatmap' : 'ตารางความสม่ำเสมอทั้งบ้าน'}
                  </div>
                  <div className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                    {familyWeeklyHeatmap
                      ? `${familyWeeklyHeatmap.doneWeeks}/${familyWeeklyHeatmap.activeWeeks} ${
                          isEn ? 'wks' : 'สัปดาห์'
                        }`
                      : familyHeatmap
                      ? `${familyHeatmap.doneDays}/${familyHeatmap.activeDays} ${
                          isEn ? 'active days' : 'วันในช่วงเป้าหมาย'
                        }`
                      : ''}
                  </div>
                </div>
                <div
                  role="group"
                  className="inline-flex items-center p-0.5 rounded-xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 shrink-0"
                >
                  {([14, 28] as const).map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setHeatmapRange(days)}
                      aria-pressed={heatmapRange === days}
                      className={`min-h-[26px] px-2 rounded-lg text-[11px] font-mono-num font-semibold whitespace-nowrap transition-colors ${
                        heatmapRange === days
                          ? 'bg-[#D27D2C] text-white'
                          : 'text-[#5E6B63] dark:text-[#98A69D]'
                      }`}
                    >
                      {days} {isEn ? 'd' : 'วัน'}
                    </button>
                  ))}
                </div>
              </div>
              {familyWeeklyHeatmap ? (
                <GoalHeatmapGrid
                  variant="family-weekly"
                  weeklyHeatmap={familyWeeklyHeatmap}
                  unit={unitLabel}
                  rangeDays={heatmapRange}
                  language={language}
                  showFooter
                  showMemberLegend
                  compact
                />
              ) : (
                familyHeatmap && (
                  <GoalHeatmapGrid
                    variant="family"
                    heatmap={familyHeatmap}
                    unit={unitLabel}
                    rangeDays={heatmapRange}
                    language={language}
                    showFooter
                    showMemberLegend
                    compact
                  />
                )
              )}
            </div>

            {/* Log Family Progress */}
            {onLogFamilyProgress && (
              <div className="rounded-2xl border border-black/10 dark:border-white/12 p-4 space-y-3 overflow-hidden">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-sm font-semibold">
                      {isEn ? 'Log Family Progress' : 'บันทึกความคืบหน้าร่วมกัน'}
                    </span>
                    <div className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                      {isEn ? famStatus.periodLabelEn : famStatus.periodLabelTh}:{' '}
                      {periodProgressReadout}
                    </div>
                  </div>
                  <span className="text-sm font-mono-num font-semibold text-[#D27D2C] dark:text-[#F2B472] shrink-0">
                    {famStatus.progressPct}%
                  </span>
                </div>

                <button
                  type="button"
                  aria-label={quickAction.ariaActionLabel}
                  onClick={() => handleFamilyLog(quickStep)}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#D27D2C] hover:bg-[#BC6B1F] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.99] cursor-pointer"
                >
                  {quickAction.showCheckIcon ? (
                    <>
                      <Check className="w-4 h-4 stroke-[2.5] shrink-0" />
                      <span>{quickAction.wideButtonLabel}</span>
                    </>
                  ) : (
                    <span>{quickAction.wideButtonLabel}</span>
                  )}
                </button>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const val = Number(customAmount);
                    if (!Number.isFinite(val) || val === 0) return;
                    handleFamilyLog(val);
                    setCustomAmount('');
                  }}
                  className="flex items-center gap-2 min-w-0"
                >
                  <input
                    type="number"
                    step="any"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    placeholder={
                      isEn ? `Custom amount (${unitLabel})` : `ระบุจำนวนเอง (${unitLabel})`
                    }
                    className="min-w-0 w-full flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-[#D27D2C]"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] px-4 rounded-xl bg-[#1A2620] dark:bg-[#2F6B4F] text-white text-xs font-semibold whitespace-nowrap shrink-0"
                  >
                    {isEn ? 'Save' : 'บันทึก'}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!goal) return null;
  const effectiveDailyLogs: Record<string, DailyTrackerLog> = dailyLogs || {
    [todayKey]: {
      date: todayKey,
      goalProgress: { [goal.id]: todayLogged },
      moodTags: [],
      focusDimensions: [],
    },
  };
  const isRestDayToday = Boolean(dailyLogs?.[todayKey]?.restDay);
  const dim = DIMENSION_MAP[goal.dimension];
  const goalAccentHex = resolveGoalAccentColor(goal);
  const goalIcon = resolveGoalIcon(goal);
  const care = cat
    ? getCatCareStatus(cat, todayKey, { isRestDay: isRestDayToday, dailyLogs })
    : null;
  const catProfile = resolveCatDisplayProfile({
    cat,
    fallbackGoal: goal,
    goals,
    allCats: cats,
    isEn,
    isThinCare: care?.isThin,
    isRunaway: care?.isRunaway,
  });
  const isCatUnlocked = !catProfile.locked;

  const totalPct = getGoalProgressPercent(goal);
  const todayDisplay = getGoalTodayDisplayProgress(goal, effectiveDailyLogs, todayKey);
  const dailyPct = todayDisplay.pct;
  const periodLogged = todayDisplay.logged;
  const periodTarget = todayDisplay.target;
  const periodLabel = isEn ? todayDisplay.labelEn : todayDisplay.labelTh;
  const unitLabel = getGoalDisplayUnit(goal);
  const periodProgressReadout = formatPersonalGoalProgressLabel(
    goal,
    effectiveDailyLogs,
    todayKey,
    isEn,
    { spacedSlash: true, includePercent: true }
  );

  const targetSpec = getGoalTargetSpec(goal);
  const freqLabel = formatGoalFrequencyLabel(goal, isEn);
  const freqTargetSummary = formatGoalFrequencyTarget(goal, isEn, { prefix: 'target' });

  const isMiniHabitToday = goal.miniHabitModeDate === todayKey;
  const isLockedDoneToday = isDailySingleCheckGoal(goal) && todayLogged >= 1;
  const quickStep = getSmartGoalStep(unitLabel, Math.max(1, periodTarget));
  const quickAction = getGoalQuickActionDisplay(
    {
      target: periodTarget,
      step: quickStep,
      isDone: todayDisplay.isDone,
      isLockedDoneToday,
      unit: unitLabel,
      goalTitle: goal.title,
    },
    isEn
  );

  const handleLog = (amount: number, usedMini = false) => {
    if (!Number.isFinite(amount) || amount === 0) return;

    if (amount > 0 && isLockedDoneToday) {
      const msg = isEn
        ? 'Completed today ✓ (Use -1 or a negative number to undo)'
        : 'บันทึกวันนี้แล้ว ✓ (กด -1 หรือกรอกค่าติดลบหากต้องการแก้ไข)';
      setFeedback(msg);
      onActionToast?.(isEn ? 'Completed today ✓' : 'บันทึกวันนี้แล้ว ✓', goal.title);
      setTimeout(() => setFeedback(''), 4000);
      return;
    }

    if (amount < 0) {
      if (todayLogged <= 0 && goal.currentProgress <= 0) return;
      onLogGoalProgress(goal.id, amount);
      const nextTotalPct = Math.min(
        100,
        Math.round((Math.max(0, goal.currentProgress + amount) / Math.max(1, goal.totalTarget)) * 100)
      );
      const detail = `${amount.toLocaleString(locale)} ${goal.unit} → ${nextTotalPct}%`;
      setFeedback(
        isEn ? `Adjusted progress (${detail})` : `ปรับลดความคืบหน้าแล้ว (${detail})`
      );
      onActionToast?.(
        isEn ? `Adjusted: ${goal.title}` : `ปรับลดยอด "${goal.title}" แล้ว`,
        detail
      );
      setTimeout(() => setFeedback(''), 4000);
      return;
    }

    const effectiveTarget = Math.max(1, periodTarget);
    const prevFood =
      Math.min(100, Math.round((periodLogged / effectiveTarget) * 100)) +
      (periodLogged >= effectiveTarget ? 25 : 0);
    const nextPeriod = periodLogged + amount;
    const nextFood =
      Math.min(100, Math.round((nextPeriod / effectiveTarget) * 100)) +
      (nextPeriod >= effectiveTarget ? 25 : 0);
    const earned = Math.max(0, nextFood - prevFood);
    const nextTotalPct = Math.min(
      100,
      Math.round(((goal.currentProgress + amount) / Math.max(1, goal.totalTarget)) * 100)
    );

    onLogGoalProgress(goal.id, amount);
    const sisterLine = isEn
      ? usedMini || isMiniHabitToday
        ? 'Even on a tired day, you still took a small step. Proud of you!'
        : 'Awesome work! Your goal progress just moved forward.'
      : getGentleSisterCheckinFeedback(usedMini || isMiniHabitToday);

    const detail = `+${amount.toLocaleString(locale)} ${goal.unit} → ${nextTotalPct}%${
      earned > 0
        ? isEn
          ? ` · +${earned} food for ${cat?.unlocked ? cat.name : catProfile.coatShortLabel}`
          : ` · ได้อาหารให้${cat?.unlocked ? cat.name : catProfile.coatShortLabel} +${earned} หน่วย`
        : ''
    }`;
    setFeedback(`${sisterLine} (${detail})`);
    onActionToast?.(
      isEn ? `Saved progress: ${goal.title}` : `บันทึกยอด "${goal.title}" แล้ว`,
      detail
    );
    setTimeout(() => setFeedback(''), 5000);
  };

  const handleSubmitCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(customAmount);
    if (!Number.isFinite(val) || val === 0) return;
    handleLog(val);
    setCustomAmount('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="goal-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto mt-3" />

        {/* Header — 2-row mobile-safe structure so 3 action buttons never squeeze long titles */}
        <div className="px-5 pt-4 pb-3 border-b border-black/8 dark:border-white/10 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex-1 min-w-0 text-xs text-[#5E6B63] dark:text-[#98A69D] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span className="font-semibold whitespace-nowrap" style={{ color: goalAccentHex }}>
                {isEn ? dim.labelEn : dim.labelTh}
              </span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">{isEn ? HORIZON_META[goal.horizon].shortEn : HORIZON_META[goal.horizon].shortTh}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num whitespace-nowrap">
                {freqTargetSummary}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num whitespace-nowrap">
                {isEn ? `Due ${goal.targetDate}` : `ครบกำหนด ${goal.targetDate}`}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {onShareGoal && isCatUnlocked && cat && (
                <button
                  type="button"
                  onClick={() => onShareGoal(goal, cat)}
                  aria-label={isEn ? 'Share milestone' : 'แชร์ความสำเร็จ'}
                  title={isEn ? 'Share milestone' : 'แชร์ความสำเร็จ'}
                  className="min-h-[38px] min-w-[38px] rounded-xl border border-black/10 dark:border-white/15 flex items-center justify-center text-[#2F6B4F] dark:text-[#7AC49D] hover:border-[#2F6B4F] shrink-0"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditGoal(goal);
                }}
                aria-label={isEn ? 'Edit goal' : 'แก้ไขเป้าหมาย'}
                title={isEn ? 'Edit goal' : 'แก้ไขเป้าหมาย'}
                className="min-h-[38px] min-w-[38px] rounded-xl border border-black/10 dark:border-white/15 flex items-center justify-center text-[#5E6B63] hover:text-[#1A2620] dark:hover:text-white shrink-0"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label={isEn ? 'Close goal details' : 'ปิดรายละเอียดเป้าหมาย'}
                className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex items-start gap-2.5 min-w-0">
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 border-2 border-dashed mt-0.5"
              style={{
                backgroundColor: hexToRgba(goalAccentHex, 0.14),
                borderColor: hexToRgba(goalAccentHex, 0.45),
              }}
              aria-hidden="true"
            >
              {goalIcon}
            </span>
            <div className="min-w-0 flex-1 space-y-0.5">
              <h2 id="goal-detail-title" className="text-lg font-semibold leading-snug break-words">
                {goal.title}
              </h2>
              <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] inline-flex items-center gap-1 pt-0.5">
                {goal.reminderDisabled ? (
                  <BellOff className="w-3 h-3 shrink-0" />
                ) : (
                  <Bell className="w-3 h-3 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                )}
                <span className="break-words">{formatGoalReminderSummary(goal, isEn)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto overscroll-contain space-y-4 flex-1 pb-safe">
          {feedback && (
            <div className="rounded-2xl bg-[#2F6B4F]/10 border border-[#2F6B4F]/20 px-3.5 py-2.5 text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D]">
              {feedback}
            </div>
          )}

          {/* Companion Cat + Vision Card */}
          <div className="rounded-2xl bujo-dots bg-[#FAF6EC] dark:bg-[#111A15] border border-black/8 dark:border-white/10 p-3.5 flex items-center gap-3.5 overflow-visible">
            <div className="shrink-0 overflow-visible">
              {care?.isRunaway ? (
                <div className="w-[66px] h-[66px] rounded-2xl bg-rose-500/12 border border-dashed border-rose-500/40 flex flex-col items-center justify-center">
                  <span className="text-2xl">🐾</span>
                  <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-300">
                    {isEn ? 'Away' : 'หนีไป'}
                  </span>
                </div>
              ) : (
                <UnifiedCatAvatar
                  profile={catProfile}
                  animState={care?.isThin ? 'hungry' : 'idle'}
                  size={66}
                  language={language}
                />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex-1 min-w-0 text-sm font-semibold leading-snug break-words">
                  {isCatUnlocked
                    ? catProfile.name
                    : isEn
                    ? 'Mystery Cat (Pending Reveal)'
                    : 'น้องแมวปริศนา (รอเปิดตัว)'}
                </span>
                {isCatUnlocked && cat && (
                  <span className="text-xs font-mono-num font-semibold text-[#C26D27] flex items-center gap-1 shrink-0 whitespace-nowrap">
                    <Fish className="w-3.5 h-3.5 shrink-0" />
                    <span>{cat.foodUnits ?? 0}</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {cat?.isRunaway
                  ? isEn
                    ? `${cat.name} wandered off because this goal was quiet for too long. Log any progress below to bring ${cat.name} home!`
                    : `${cat.name} ผอมและหนีเที่ยวเพราะเป้าหมายนี้ว่างเว้นไปนาน เพียงบันทึกความคืบหน้าด้านล่าง น้องจะรีบวิ่งกลับบ้านทันที!`
                  : isCatUnlocked
                  ? isEn
                    ? `Rewards from this goal exclusively feed ${cat?.name || catProfile.coatShortLabel}.`
                    : `รางวัลจากเป้าหมายนี้จะเก็บเป็นอาหารเฉพาะของ ${cat?.name || catProfile.coatShortLabel} เท่านั้น`
                  : isEn
                  ? 'Log your first progress on this goal to reveal your mystery cat!'
                  : 'บันทึกความคืบหน้าของเป้าหมายนี้ครั้งแรกเพื่อเปิดตัวน้องแมวกันเถอะ!'}
              </p>
              {goal.vision && (
                <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] pt-0.5">
                  {isEn ? 'Inspiration: ' : 'แรงบันดาลใจ: '}
                  {goal.vision}
                </p>
              )}
              {goal.isNegativeHabit && (goal.habitTrigger || goal.habitReplacement) && (
                <div className="pt-1 text-[11px] space-y-0.5">
                  {goal.habitTrigger && (
                    <p className="text-[#5E6B63] dark:text-[#98A69D]">
                      <strong className="text-[#1A2620] dark:text-white">
                        {isEn ? 'Trigger: ' : 'ตัวกระตุ้น: '}
                      </strong>
                      {goal.habitTrigger}
                    </p>
                  )}
                  {goal.habitReplacement && (
                    <p className="text-[#2F6B4F] dark:text-[#7AC49D]">
                      <strong>{isEn ? 'Replacement: ' : 'ทำแทนด้วย: '}</strong>
                      {goal.habitReplacement}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Overall Progress */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Cumulative Progress' : 'ความคืบหน้าสะสมทั้งหมด'}
              </span>
              <span className="font-mono-num font-semibold">
                {goal.currentProgress.toLocaleString(locale)} /{' '}
                {goal.totalTarget.toLocaleString(locale)} {goal.unit} ({totalPct}%)
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${totalPct}%`, backgroundColor: dim.accentHex }}
              />
            </div>
          </div>

          {/* Shared 14/28-Day (or Weekly Bar) Routine Heatmap */}
          {(() => {
            const isWeeklyGoal = targetSpec.periodKind === 'week';
            const personalWeeklyHeatmap = isWeeklyGoal
              ? buildPersonalGoalWeeklyHeatmap(goal, effectiveDailyLogs, todayKey, heatmapRange)
              : null;
            const personalHeatmap = !isWeeklyGoal
              ? buildGoalHeatmapDays(goal, effectiveDailyLogs, todayKey, heatmapRange)
              : null;
            return (
              <div className="rounded-2xl border border-black/8 dark:border-white/10 bg-[#FAF8F4] dark:bg-white/[0.03] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#1A2620] dark:text-[#EDF2EE]">
                      {isEn ? 'Routine Heatmap' : 'ตารางความสม่ำเสมอ'}
                    </div>
                    <div className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                      {personalWeeklyHeatmap
                        ? `${personalWeeklyHeatmap.doneWeeks}/${personalWeeklyHeatmap.activeWeeks} ${
                            isEn ? 'wks' : 'สัปดาห์'
                          }`
                        : personalHeatmap
                        ? `${personalHeatmap.doneDays}/${personalHeatmap.activeDays} ${
                            isEn ? 'active days' : 'วันในช่วงเป้าหมาย'
                          }`
                        : ''}
                    </div>
                  </div>
                  <div
                    role="group"
                    className="inline-flex items-center p-0.5 rounded-xl bg-white dark:bg-[#17211C] border border-black/10 dark:border-white/12 shrink-0"
                  >
                    {([14, 28] as const).map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setHeatmapRange(days)}
                        aria-pressed={heatmapRange === days}
                        className={`min-h-[26px] px-2 rounded-lg text-[11px] font-mono-num font-semibold whitespace-nowrap transition-colors ${
                          heatmapRange === days
                            ? 'bg-[var(--accent)] text-white'
                            : 'text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                      >
                        {days} {isEn ? 'd' : 'วัน'}
                      </button>
                    ))}
                  </div>
                </div>
                {personalWeeklyHeatmap ? (
                  <GoalHeatmapGrid
                    variant="personal-weekly"
                    weeklyHeatmap={personalWeeklyHeatmap}
                    accentHex={goalAccentHex}
                    unit={getGoalDisplayUnit(goal)}
                    rangeDays={heatmapRange}
                    language={language}
                    showFooter
                    compact
                  />
                ) : (
                  personalHeatmap && (
                    <GoalHeatmapGrid
                      variant="personal"
                      heatmap={personalHeatmap}
                      accentHex={goalAccentHex}
                      rangeDays={heatmapRange}
                      language={language}
                      showFooter
                      compact
                    />
                  )
                )}
              </div>
            );
          })()}

          {/* Action Plan Cascade */}
          {(() => {
            const monthlyDisplay =
              targetSpec.periodKind === 'day'
                ? targetSpec.targetAmount * 30
                : targetSpec.periodKind === 'week'
                ? targetSpec.targetAmount * 4
                : targetSpec.periodKind === 'month'
                ? targetSpec.targetAmount
                : goal.monthlyTarget ?? goal.totalTarget;
            const weeklyDisplay =
              targetSpec.periodKind === 'day'
                ? targetSpec.targetAmount * 7
                : targetSpec.periodKind === 'week'
                ? targetSpec.targetAmount
                : targetSpec.periodKind === 'month'
                ? Math.max(1, Math.ceil(targetSpec.targetAmount / 4))
                : goal.weeklyTarget ?? Math.min(goal.totalTarget, Math.max(1, goal.dailyTarget * 7));
            return (
              <div className="grid grid-cols-3 gap-2 text-center bg-[#FAF8F4] dark:bg-white/5 rounded-2xl p-3 border border-black/6 dark:border-white/8">
                <div>
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Monthly' : 'รายเดือน'}
                  </div>
                  <div className="text-sm font-mono-num font-semibold">
                    {monthlyDisplay.toLocaleString(locale)}
                  </div>
                  <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">{goal.unit}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Weekly' : 'รายสัปดาห์'}
                  </div>
                  <div className="text-sm font-mono-num font-semibold">
                    {weeklyDisplay.toLocaleString(locale)}
                  </div>
                  <div className="text-[10px] text-[#5E6B63] dark:text-[#98A69D]">{goal.unit}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[#2F6B4F] dark:text-[#7AC49D] font-medium">
                    {freqLabel}
                  </div>
                  <div className="text-sm font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                    {targetSpec.targetAmount.toLocaleString(locale)}
                  </div>
                  <div className="text-[10px] text-[#2F6B4F] dark:text-[#7AC49D]">{goal.unit}</div>
                </div>
              </div>
            );
          })()}

          {/* Log Progress Section — Direct Numeric Input Primary */}
          <div className="rounded-2xl border border-black/10 dark:border-white/12 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-semibold">
                    {isEn ? 'Log Progress' : 'บันทึกความคืบหน้า'}
                  </span>
                  {isLockedDoneToday && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#2F6B4F]/15 text-[#2F6B4F] dark:text-[#7AC49D] text-[11px] font-semibold whitespace-nowrap">
                      {isEn ? 'Completed today ✓' : 'บันทึกวันนี้แล้ว ✓'}
                    </span>
                  )}
                </div>
                <div className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                  {periodLabel}: {periodProgressReadout}
                </div>
              </div>
              <span className="text-sm font-mono-num font-semibold text-[#2F6B4F] dark:text-[#7AC49D]">
                {dailyPct}%
              </span>
            </div>

            <div className="h-2 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${dailyPct}%`, backgroundColor: dim.accentHex }}
              />
            </div>

            {/* 1-Tap Quick Check / +Step Action Button (Shared Helper) */}
            <button
              type="button"
              disabled={isLockedDoneToday}
              aria-label={quickAction.ariaActionLabel}
              onClick={() => handleLog(quickStep)}
              className={`w-full min-h-[44px] px-4 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors active:scale-[0.99] ${
                isLockedDoneToday
                  ? 'bg-[#E8F4ED] dark:bg-[#1A3024] text-[#2F6B4F] dark:text-[#7AC49D] border border-[#2F6B4F]/30 cursor-default'
                  : 'bg-[#2F6B4F] hover:bg-[#25573F] text-white shadow-2xs cursor-pointer'
              }`}
            >
              {quickAction.showCheckIcon ? (
                <>
                  <Check className="w-4 h-4 stroke-[2.5] shrink-0" />
                  <span>{quickAction.wideButtonLabel}</span>
                </>
              ) : (
                <span className="font-mono-num">{quickAction.wideButtonLabel}</span>
              )}
            </button>

            {isLockedDoneToday && (
              <div className="px-3 py-2 rounded-xl bg-[#2F6B4F]/10 dark:bg-[#2F6B4F]/20 border border-[#2F6B4F]/25 text-xs text-[#23543D] dark:text-[#98D9B6]">
                {isEn
                  ? '✓ Completed today — tap -1 or enter a negative number if you need to undo.'
                  : '✓ บันทึกวันนี้แล้ว — กด -1 หรือกรอกค่าติดลบหากต้องการยกเลิกหรือแก้ไขยอด'}
              </div>
            )}

            {(() => {
              const parsedVal = Number(customAmount);
              const canSubmit =
                Boolean(customAmount.trim()) &&
                Number.isFinite(parsedVal) &&
                parsedVal !== 0 &&
                !(isLockedDoneToday && parsedVal > 0);
              const canUndoOne = todayLogged > 0 || goal.currentProgress > 0;
              return (
                <form onSubmit={handleSubmitCustom} className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!canUndoOne}
                    onClick={() => handleLog(-1)}
                    aria-label={isEn ? 'Subtract 1 (undo)' : 'ลดยอด 1 (-1)'}
                    title={isEn ? 'Undo (-1)' : 'ลดยอด 1 กรณีกดผิด (-1)'}
                    className="min-h-[44px] px-3 rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/6 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:border-rose-300 dark:hover:border-rose-500/40 text-[#5E6B63] dark:text-[#BAC7BF] hover:text-rose-700 dark:hover:text-rose-300 disabled:opacity-40 text-xs sm:text-sm font-mono-num font-bold inline-flex items-center gap-0.5 shrink-0 transition-colors"
                  >
                    <Minus className="w-3.5 h-3.5 shrink-0" />
                    <span>1</span>
                  </button>
                  <input
                    type="number"
                    step="any"
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    placeholder={
                      isLockedDoneToday
                        ? isEn
                          ? 'Enter -1 to undo'
                          : 'กรอก -1 เพื่อลดยอด'
                        : isEn
                        ? `Enter amount (${goal.unit})`
                        : `กรอกจำนวน (${goal.unit})`
                    }
                    className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs sm:text-sm font-mono-num"
                  />
                  <button
                    type="submit"
                    disabled={!canSubmit}
                    className="min-h-[44px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs sm:text-sm font-medium shrink-0 hover:bg-[#25573F] disabled:opacity-45"
                  >
                    {isEn ? 'Save' : 'บันทึก'}
                  </button>
                </form>
              );
            })()}

            {/* Flexible Progressive Goal Scaling Up / Down */}
            {onScaleGoalTarget && (
              <div className="pt-2.5 border-t border-black/6 dark:border-white/8 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? 'Adjust pace:' : 'ปรับระดับเป้าให้สบายใจ:'}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onScaleGoalTarget(goal.id, 'down');
                      setFeedback(
                        isEn
                          ? 'Target eased gently so it feels lighter!'
                          : 'ปรับเป้าให้เบาลงแล้วนะ ค่อยๆ ไปแบบไม่เหนื่อยเกินไป'
                      );
                    }}
                    className="min-h-[32px] px-2.5 rounded-lg border border-black/12 dark:border-white/15 text-[11px] font-medium inline-flex items-center gap-1 hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    <ArrowDown className="w-3 h-3" />
                    <span>{isEn ? 'Ease (-20%)' : 'เบาลง'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onScaleGoalTarget(goal.id, 'up');
                      setFeedback(
                        isEn
                          ? 'Target boosted slightly — nice!'
                          : 'เพิ่มเป้าขึ้นอีกนิดแล้วนะ เก่งมากเลย!'
                      );
                    }}
                    className="min-h-[32px] px-2.5 rounded-lg border border-[#2F6B4F]/35 text-[#2F6B4F] dark:text-[#7AC49D] text-[11px] font-medium inline-flex items-center gap-1 hover:bg-[#2F6B4F]/10"
                  >
                    <ArrowUp className="w-3 h-3" />
                    <span>{isEn ? 'Boost (+20%)' : 'เพิ่มเป้า'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Dedicated Muted Cue & Reminder Zone (Separated from primary progress tracking) */}
          {(() => {
            const reminderCue = (goal.miniHabitLabel || '').trim();
            const reminderSummary = formatGoalReminderSummary(goal, isEn);
            const hasReminder = !goal.reminderDisabled && Boolean(reminderSummary);
            if (!reminderCue && !hasReminder) return null;
            return (
              <div className="rounded-2xl bg-[#F8F6F1]/85 dark:bg-white/[0.03] border border-dashed border-black/10 dark:border-white/10 p-3.5 space-y-2 text-[#5E6B63] dark:text-[#98A69D]">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#4A5951] dark:text-[#B0BEB6]">
                  <Sparkles className="w-3.5 h-3.5 shrink-0 opacity-75" />
                  <span>{isEn ? 'Tips & Reminder' : 'คำแนะนำ / การแจ้งเตือน'}</span>
                </div>
                {reminderCue && (
                  <div className="text-xs leading-relaxed space-y-0.5">
                    <div className="text-[11px] opacity-85">
                      {isEn
                        ? 'Mini-Habit / Reminder Cue (not counted toward goal total):'
                        : 'ก้าวเล็กๆ / ตัวช่วยเตือนใจ (ไม่นับรวมในยอดเป้าหมาย):'}
                    </div>
                    <p className="text-[#3C4B43] dark:text-[#C5D1CA] font-medium break-words">
                      💡 {reminderCue}
                    </p>
                  </div>
                )}
                <div className="flex items-center gap-1.5 text-[11px] pt-0.5">
                  {goal.reminderDisabled ? (
                    <BellOff className="w-3 h-3 shrink-0 opacity-75" />
                  ) : (
                    <Bell className="w-3 h-3 shrink-0 opacity-75" />
                  )}
                  <span className="break-words">{reminderSummary}</span>
                </div>
              </div>
            );
          })()}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {onOpenGoalCompletion && (
              <button
                type="button"
                onClick={() => {
                  const id = goal.id;
                  onClose();
                  onOpenGoalCompletion(id);
                }}
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-400/50 text-amber-800 dark:text-amber-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-amber-100/80"
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>
                  {isEn ? 'Renew / End & Hall of Fame' : 'ต่ออายุ / จบเป้าเข้าหอเกียรติยศ'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigateGoals();
              }}
              className="flex-1 min-h-[42px] px-3 rounded-xl text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] hover:bg-[#2F6B4F]/8"
            >
              {isEn ? 'View All Goals →' : 'ดูหน้าเป้าหมายทั้งหมด →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
