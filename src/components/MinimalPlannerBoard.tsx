import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  Moon,
  Pin,
  Plus,
  Sparkles,
  Sun,
  Sunrise,
  X,
} from 'lucide-react';
import type {
  AppState,
  BuJoEntry,
  Goal,
} from '../types/journal';
import {
  MINIMAL_TOP3_UPDATED_EVENT,
  classifyMinimalTimeSlot,
  readMinimalTop3,
  saveMinimalTop3,
  type MinimalPriorityPin,
  type MinimalTimeSlotId,
} from '../utils/minimalMode';
import {
  formatPersonalGoalProgressLabel,
  getGoalQuickActionDisplay,
  getGoalTodayDisplayProgress,
  getSmartGoalStep,
  isActivePersonalGoal,
  isDailySingleCheckDoneToday,
} from '../utils/goalPeriod';
import { resolveGoalAccentColor, resolveGoalIcon } from '../utils/goalAppearance';

interface MinimalPlannerBoardProps {
  state: AppState;
  dateKey: string;
  onLogGoalProgress?: (goalId: string, amount: number) => void;
  onSelectGoal?: (goal: Goal) => void;
  onCompleteBuJoEntry?: (id: string) => void;
  onToggleTodoItem?: (id: string) => void;
  onAddQuickTask?: (input: {
    date: string;
    type: 'task' | 'event';
    content: string;
    topic: string;
    time?: string;
  }) => void;
}

interface UnifiedScheduleItem {
  key: string;
  kind: 'todo' | 'bujo' | 'calendar';
  id: string;
  title: string;
  time?: string;
  slot: MinimalTimeSlotId;
  done: boolean;
  canToggle: boolean;
  canPin: boolean;
}

const SLOT_META: Array<{
  id: MinimalTimeSlotId;
  labelTh: string;
  labelEn: string;
  defaultTime?: string;
  icon: typeof Sunrise;
}> = [
  { id: 'morning', labelTh: 'เช้า', labelEn: 'Morning', defaultTime: '09:00', icon: Sunrise },
  { id: 'afternoon', labelTh: 'บ่าย', labelEn: 'Afternoon', defaultTime: '14:00', icon: Sun },
  { id: 'evening', labelTh: 'เย็น/ก่อนนอน', labelEn: 'Evening', defaultTime: '19:30', icon: Moon },
  { id: 'anytime', labelTh: 'ทำเมื่อสะดวก', labelEn: 'Anytime', defaultTime: undefined, icon: Clock },
];

function isBuJoDoneForDate(entry: BuJoEntry, dateKey: string): boolean {
  if (entry.recurrenceFreq && entry.recurrenceFreq !== 'none') {
    return Boolean(entry.completedDates?.includes(dateKey));
  }
  return entry.status === 'done';
}

export const MinimalPlannerBoard: React.FC<MinimalPlannerBoardProps> = ({
  state,
  dateKey,
  onLogGoalProgress,
  onSelectGoal,
  onCompleteBuJoEntry,
  onToggleTodoItem,
  onAddQuickTask,
}) => {
  const isEn = state.language === 'en';
  const locale = isEn ? 'en-US' : 'th-TH';

  const [pins, setPins] = useState<MinimalPriorityPin[]>(() => readMinimalTop3(dateKey));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [quickText, setQuickText] = useState('');
  const [quickSlot, setQuickSlot] = useState<MinimalTimeSlotId>('anytime');

  useEffect(() => {
    setPins(readMinimalTop3(dateKey));
  }, [dateKey]);

  useEffect(() => {
    const syncHandler = () => {
      setPins(readMinimalTop3(dateKey));
    };
    window.addEventListener(MINIMAL_TOP3_UPDATED_EVENT, syncHandler);
    return () => window.removeEventListener(MINIMAL_TOP3_UPDATED_EVENT, syncHandler);
  }, [dateKey]);

  const activeGoals = useMemo(
    () => state.goals.filter((g) => isActivePersonalGoal(g)),
    [state.goals]
  );

  // Collect all To-Dos, BuJo tasks/events, and calendar appointments for dateKey
  const scheduleItems = useMemo<UnifiedScheduleItem[]>(() => {
    const items: UnifiedScheduleItem[] = [];

    // 1. Standalone To-Do list items due on or before dateKey (or undated)
    for (const t of state.todoList || []) {
      const relevant = !t.done
        ? !t.dueDate || t.dueDate <= dateKey
        : t.dueDate === dateKey || t.createdAt === dateKey;
      if (!relevant) continue;
      const time = t.reminderTime || undefined;
      items.push({
        key: `todo:${t.id}`,
        kind: 'todo',
        id: t.id,
        title: t.title,
        time,
        slot: classifyMinimalTimeSlot(time),
        done: Boolean(t.done),
        canToggle: Boolean(onToggleTodoItem),
        canPin: true,
      });
    }

    // 2. BuJo tasks / priority / events on dateKey
    for (const e of state.bujoEntries || []) {
      if (e.date !== dateKey) continue;
      if (e.type !== 'task' && e.type !== 'priority' && e.type !== 'event') continue;
      const time = e.time || e.reminderTime || undefined;
      items.push({
        key: `bujo:${e.id}`,
        kind: 'bujo',
        id: e.id,
        title: e.content,
        time,
        slot: classifyMinimalTimeSlot(time),
        done: isBuJoDoneForDate(e, dateKey),
        canToggle: Boolean(onCompleteBuJoEntry),
        canPin: true,
      });
    }

    // 3. Calendar events on dateKey
    for (const ev of state.calendarEvents || []) {
      if (ev.date !== dateKey) continue;
      const time = ev.startTime || undefined;
      items.push({
        key: `calendar:${ev.id}`,
        kind: 'calendar',
        id: ev.id,
        title: ev.title,
        time,
        slot: classifyMinimalTimeSlot(time),
        done: false,
        canToggle: false,
        canPin: false,
      });
    }

    items.sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1;
      if (a.time && b.time) return a.time.localeCompare(b.time);
      if (a.time) return -1;
      if (b.time) return 1;
      return 0;
    });

    return items;
  }, [state.todoList, state.bujoEntries, state.calendarEvents, dateKey, onCompleteBuJoEntry, onToggleTodoItem]);

  const groupedBySlot = useMemo(() => {
    const map: Record<MinimalTimeSlotId, UnifiedScheduleItem[]> = {
      morning: [],
      afternoon: [],
      evening: [],
      anytime: [],
    };
    for (const item of scheduleItems) {
      map[item.slot].push(item);
    }
    return map;
  }, [scheduleItems]);

  const isPinned = (kind: MinimalPriorityPin['kind'], id: string) =>
    pins.some((p) => p.kind === kind && p.id === id);

  const togglePin = (kind: MinimalPriorityPin['kind'], id: string) => {
    const exists = pins.some((p) => p.kind === kind && p.id === id);
    let next: MinimalPriorityPin[];
    if (exists) {
      next = pins.filter((p) => !(p.kind === kind && p.id === id));
    } else {
      if (pins.length >= 3) return;
      next = [...pins, { kind, id }];
    }
    setPins(next);
    saveMinimalTop3(dateKey, next);
  };

  // Resolve pinned items to live records (filtering out deleted items cleanly)
  const resolvedPins = useMemo(() => {
    return pins
      .map((pin) => {
        if (pin.kind === 'goal') {
          const goal = activeGoals.find((g) => g.id === pin.id);
          if (!goal) return null;
          return { pin, goal };
        }
        const sched = scheduleItems.find((s) => s.kind === pin.kind && s.id === pin.id);
        if (!sched) return null;
        return { pin, sched };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [pins, activeGoals, scheduleItems]);

  const handleToggleScheduleItem = (item: UnifiedScheduleItem) => {
    if (!item.canToggle) return;
    if (item.kind === 'todo' && onToggleTodoItem) {
      onToggleTodoItem(item.id);
    } else if (item.kind === 'bujo' && onCompleteBuJoEntry) {
      onCompleteBuJoEntry(item.id);
    }
  };

  const handleSubmitQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickText.trim();
    if (!cleaned || !onAddQuickTask) return;
    const slotMeta = SLOT_META.find((s) => s.id === quickSlot);
    onAddQuickTask({
      date: dateKey,
      type: slotMeta?.defaultTime ? 'event' : 'task',
      content: cleaned,
      topic: isEn ? 'Planner' : 'แผนวันนี้',
      time: slotMeta?.defaultTime,
    });
    setQuickText('');
  };

  return (
    <div className="space-y-3">
      {/* 1. TOP 3 PRIORITIES CARD */}
      <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5 space-y-2.5 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0" />
            <h2 className="text-sm font-bold text-[#1A2620] dark:text-white truncate">
              {isEn ? 'Top 3 Priorities' : '3 สิ่งสำคัญวันนี้'}
            </h2>
            <span className="text-[11px] font-mono-num font-semibold px-1.5 py-0.5 rounded-md bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0">
              {resolvedPins.length}/3
            </span>
          </div>
          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            aria-label={isEn ? 'Pin priorities (up to 3)' : 'เลือกปักหมุด 3 สิ่งสำคัญ'}
            title={isEn ? 'Pin priorities (up to 3)' : 'เลือกปักหมุด (สูงสุด 3 รายการ)'}
            className={`min-h-[34px] min-w-[34px] px-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              pickerOpen
                ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 text-[#324039] dark:text-[#D1DDD6] hover:border-[var(--accent)]'
            }`}
          >
            {pickerOpen ? <X className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
          </button>
        </div>

        {resolvedPins.length === 0 ? (
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="w-full min-h-[42px] px-3 rounded-xl border border-dashed border-black/15 dark:border-white/15 bg-[#FAF8F4]/70 dark:bg-white/[0.02] text-xs text-[#5E6B63] dark:text-[#98A69D] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isEn
                ? 'Pin up to 3 important goals or tasks'
                : 'แตะเพื่อปักหมุดเป้าหมายหรืองานสำคัญ (สูงสุด 3 รายการ)'}
            </span>
          </button>
        ) : (
          <div className="space-y-1.5">
            {resolvedPins.map((entry, idx) => {
              if ('goal' in entry && entry.goal) {
                const goal = entry.goal;
                const todayDisp = getGoalTodayDisplayProgress(goal, state.dailyLogs, dateKey);
                const locked = isDailySingleCheckDoneToday(goal, state.dailyLogs, dateKey);
                const step = getSmartGoalStep(goal.unit, Math.max(1, todayDisp.target));
                const icon = resolveGoalIcon(goal);
                const accentHex = resolveGoalAccentColor(goal);
                const progressText = formatPersonalGoalProgressLabel(
                  goal,
                  state.dailyLogs,
                  dateKey,
                  isEn,
                  { includeUnit: false }
                );
                const quickAction = getGoalQuickActionDisplay(
                  {
                    target: todayDisp.target,
                    step,
                    isDone: todayDisp.isDone,
                    isLockedDoneToday: locked,
                    unit: goal.unit,
                    goalTitle: goal.title,
                  },
                  isEn
                );
                return (
                  <div
                    key={`pin-goal-${goal.id}`}
                    className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/8"
                  >
                    <span className="w-5 h-5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] text-[11px] font-mono-num font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectGoal?.(goal)}
                      className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span className="text-sm shrink-0" aria-hidden="true">
                        {icon}
                      </span>
                      <span
                        className={`text-xs sm:text-[13px] font-semibold truncate ${
                          todayDisp.isDone
                            ? 'line-through text-[#6B7870] dark:text-[#8E9B93]'
                            : 'text-[#1A2620] dark:text-[#EDF2EE]'
                        }`}
                      >
                        {goal.title}
                      </span>
                    </button>
                    <span className="text-[11px] font-mono-num font-semibold text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap shrink-0">
                      {progressText}
                    </span>
                    {onLogGoalProgress && (
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => onLogGoalProgress(goal.id, step)}
                        aria-label={quickAction.ariaActionLabel}
                        title={quickAction.wideButtonLabel}
                        className="min-w-[32px] h-8 px-1.5 rounded-full text-[11px] font-mono-num font-bold flex items-center justify-center shrink-0 transition-transform active:scale-95 cursor-pointer disabled:opacity-60"
                        style={
                          todayDisp.isDone || locked
                            ? { backgroundColor: accentHex, color: '#FFFFFF' }
                            : {
                                border: `1.5px solid ${accentHex}`,
                                color: accentHex,
                              }
                        }
                      >
                        {quickAction.showCheckIcon ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          quickAction.stepLabel
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => togglePin('goal', goal.id)}
                      aria-label={isEn ? 'Unpin priority' : 'เอาหมุดออก'}
                      title={isEn ? 'Unpin' : 'เอาหมุดออก'}
                      className="w-7 h-7 rounded-lg text-[#748279] hover:bg-black/6 dark:hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              }

              const item = entry.sched;
              if (!item) return null;
              return (
                <div
                  key={`pin-sched-${item.key}`}
                  className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-[#FAF8F4] dark:bg-white/[0.04] border border-black/6 dark:border-white/8"
                >
                  <button
                    type="button"
                    disabled={!item.canToggle}
                    onClick={() => handleToggleScheduleItem(item)}
                    aria-label={isEn ? `Toggle ${item.title}` : `ติ๊กเสร็จ ${item.title}`}
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      item.done
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                        : 'border-[#9BA8A0] dark:border-white/30 hover:border-[var(--accent)]'
                    }`}
                  >
                    {item.done && <Check className="w-3 h-3 stroke-[3]" />}
                  </button>
                  <span
                    className={`text-xs sm:text-[13px] font-semibold truncate flex-1 min-w-0 ${
                      item.done
                        ? 'line-through text-[#7A8780] dark:text-[#8E9B93]'
                        : 'text-[#1A2620] dark:text-[#EDF2EE]'
                    }`}
                  >
                    {item.title}
                  </span>
                  {item.time && (
                    <span className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap shrink-0">
                      {item.time}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => togglePin(item.kind as 'todo' | 'bujo', item.id)}
                    aria-label={isEn ? 'Unpin priority' : 'เอาหมุดออก'}
                    title={isEn ? 'Unpin' : 'เอาหมุดออก'}
                    className="w-7 h-7 rounded-lg text-[#748279] hover:bg-black/6 dark:hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Inline Pin Picker (Select up to 3 Goals or To-Dos) */}
        {pickerOpen && (
          <div className="pt-2 border-t border-black/8 dark:border-white/10 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#5E6B63] dark:text-[#98A69D]">
              <span>{isEn ? 'Choose up to 3 items' : 'เลือกได้สูงสุด 3 รายการ'}</span>
              <span>{pins.length}/3</span>
            </div>
            <div className="max-h-48 overflow-y-auto space-y-1 pr-0.5">
              {activeGoals.map((g) => {
                const pinned = isPinned('goal', g.id);
                const disabled = !pinned && pins.length >= 3;
                return (
                  <button
                    key={`pick-g-${g.id}`}
                    type="button"
                    disabled={disabled}
                    onClick={() => togglePin('goal', g.id)}
                    className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-40 ${
                      pinned
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] font-semibold'
                        : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-[#1A2620] dark:text-[#EDF2EE]'
                    }`}
                  >
                    <span className="truncate">
                      {resolveGoalIcon(g)} {g.title}
                    </span>
                    <Pin className={`w-3.5 h-3.5 shrink-0 ${pinned ? 'fill-current' : 'opacity-45'}`} />
                  </button>
                );
              })}
              {scheduleItems
                .filter((s) => s.canPin && !s.done)
                .map((s) => {
                  const kind = s.kind as 'todo' | 'bujo';
                  const pinned = isPinned(kind, s.id);
                  const disabled = !pinned && pins.length >= 3;
                  return (
                    <button
                      key={`pick-s-${s.key}`}
                      type="button"
                      disabled={disabled}
                      onClick={() => togglePin(kind, s.id)}
                      className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-40 ${
                        pinned
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)] dark:text-[var(--accent-dark-text)] font-semibold'
                          : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-[#1A2620] dark:text-[#EDF2EE]'
                      }`}
                    >
                      <span className="truncate">
                        {s.time ? `${s.time} · ` : '• '}
                        {s.title}
                      </span>
                      <Pin className={`w-3.5 h-3.5 shrink-0 ${pinned ? 'fill-current' : 'opacity-45'}`} />
                    </button>
                  );
                })}
            </div>
          </div>
        )}
      </section>

      {/* 2. TIME-GROUPED PLANNER (เช้า · บ่าย · เย็น/ก่อนนอน · ทำเมื่อสะดวก) */}
      <section className="rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 p-3.5 space-y-3 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Calendar className="w-4 h-4 text-[var(--accent)] dark:text-[var(--accent-dark-text)] shrink-0" />
            <h2 className="text-sm font-bold text-[#1A2620] dark:text-white truncate">
              {isEn ? 'Day Plan' : 'แผนและนัดหมายวันนี้'}
            </h2>
          </div>
          <span className="text-[11px] font-mono-num font-semibold text-[#5E6B63] dark:text-[#98A69D] shrink-0">
            {scheduleItems.filter((i) => i.done).length}/{scheduleItems.length}
          </span>
        </div>

        {/* Grouped Time Slots */}
        {scheduleItems.length === 0 ? (
          <div className="py-2 text-xs text-[#6B7870] dark:text-[#98A69D] text-center">
            {isEn ? 'No tasks scheduled yet' : 'ยังไม่มีงานหรือนัดหมายวันนี้'}
          </div>
        ) : (
          <div className="space-y-2.5">
            {SLOT_META.map((slotMeta) => {
              const list = groupedBySlot[slotMeta.id];
              if (list.length === 0) return null;
              const SlotIcon = slotMeta.icon;
              return (
                <div key={slotMeta.id} className="space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#5E6B63] dark:text-[#98A69D] px-0.5">
                    <SlotIcon className="w-3.5 h-3.5 shrink-0 text-[var(--accent)] dark:text-[var(--accent-dark-text)]" />
                    <span>{isEn ? slotMeta.labelEn : slotMeta.labelTh}</span>
                    <span className="font-mono-num opacity-70">({list.length})</span>
                  </div>
                  <div className="divide-y divide-black/5 dark:divide-white/6 rounded-xl bg-[#FAF8F4] dark:bg-white/[0.03] border border-black/5 dark:border-white/8 overflow-hidden">
                    {list.map((item) => {
                      const pinned =
                        item.canPin && isPinned(item.kind as 'todo' | 'bujo', item.id);
                      return (
                        <div
                          key={item.key}
                          className="px-2.5 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            {item.canToggle ? (
                              <button
                                type="button"
                                onClick={() => handleToggleScheduleItem(item)}
                                aria-label={isEn ? `Toggle ${item.title}` : `ติ๊กเสร็จ ${item.title}`}
                                className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                  item.done
                                    ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                                    : 'border-[#9BA8A0] dark:border-white/30 hover:border-[var(--accent)]'
                                }`}
                              >
                                {item.done && <Check className="w-3 h-3 stroke-[3]" />}
                              </button>
                            ) : (
                              <span
                                className="w-2 h-2 rounded-full bg-[var(--accent)] shrink-0 ml-1.5 mr-1"
                                aria-hidden="true"
                              />
                            )}
                            <span
                              className={`text-xs sm:text-[13px] truncate ${
                                item.done
                                  ? 'line-through text-[#7A8780] dark:text-[#8E9B93]'
                                  : 'text-[#1A2620] dark:text-[#EDF2EE] font-medium'
                              }`}
                            >
                              {item.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {item.time && (
                              <span className="text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap">
                                {item.time}
                              </span>
                            )}
                            {item.canPin && !item.done && (
                              <button
                                type="button"
                                disabled={!pinned && pins.length >= 3}
                                onClick={() => togglePin(item.kind as 'todo' | 'bujo', item.id)}
                                aria-label={pinned ? (isEn ? 'Unpin' : 'เอาหมุดออก') : isEn ? 'Pin to Top 3' : 'ปักหมุดเป็น 3 สิ่งสำคัญ'}
                                title={pinned ? (isEn ? 'Unpin' : 'เอาหมุดออก') : isEn ? 'Pin to Top 3' : 'ปักหมุดขึ้น 3 สิ่งสำคัญ'}
                                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer disabled:opacity-30 ${
                                  pinned
                                    ? 'text-[var(--accent)] dark:text-[var(--accent-dark-text)] bg-[var(--accent-soft)]'
                                    : 'text-[#8C9991] hover:bg-black/5 dark:hover:bg-white/10'
                                }`}
                              >
                                <Pin className={`w-3.5 h-3.5 ${pinned ? 'fill-current' : ''}`} />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Quick 1-Line Task Add with Time Slot Picker */}
        {onAddQuickTask && (
          <form onSubmit={handleSubmitQuickAdd} className="pt-1 space-y-1.5">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
                placeholder={isEn ? '+ Add task or appointment...' : '+ เพิ่มงานหรือนัดหมาย...'}
                className="flex-1 min-w-0 min-h-[38px] px-3 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/10 dark:border-white/12 text-xs text-[#1A2620] dark:text-white placeholder:text-[#7A8780] focus:outline-none focus:border-[var(--accent)]"
              />
              <button
                type="submit"
                disabled={!quickText.trim()}
                aria-label={isEn ? 'Add task' : 'เพิ่มงาน'}
                title={isEn ? 'Add' : 'เพิ่ม'}
                className="min-h-[38px] min-w-[38px] rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {SLOT_META.map((slotMeta) => {
                const active = quickSlot === slotMeta.id;
                return (
                  <button
                    key={`qslot-${slotMeta.id}`}
                    type="button"
                    onClick={() => setQuickSlot(slotMeta.id)}
                    className={`min-h-[28px] px-2 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-black/[0.04] dark:bg-white/[0.06] text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-white'
                    }`}
                  >
                    {isEn ? slotMeta.labelEn : slotMeta.labelTh}
                  </button>
                );
              })}
            </div>
          </form>
        )}
      </section>
    </div>
  );
};
