import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Lock,
  PiggyBank,
  Plus,
  Search,
  SlidersHorizontal,
  Target,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  formatLocalDateKey,
  getFinanceCategoryLabel,
  getIsoWeekKey,
} from '../data/dimensions';
import { FREE_MAX_GOALS } from '../services/proEntitlement';
import { getLogicalTodayKey } from '../utils/logicalDate';
import type { AppLanguage, BudgetSettings, FinanceTransaction, Goal } from '../types/journal';

interface PlannerLedgerWorkspaceProps {
  transactions: FinanceTransaction[];
  goals: Goal[];
  selectedDate: string;
  hideAmounts: boolean;
  language: AppLanguage;
  budgetSettings?: BudgetSettings;
  onUpdateBudgetSettings?: (patch: Partial<BudgetSettings>) => void;
  onCreateBudgetGoal?: () => void;
  onSelectDate: (dateKey: string) => void;
  onAddTransaction: (tx: Omit<FinanceTransaction, 'id'>) => void;
  onUpdateTransaction?: (
    id: string,
    patch: Partial<Pick<FinanceTransaction, 'date' | 'type' | 'amount' | 'category' | 'note'>>
  ) => void;
  onDeleteTransaction?: (id: string) => void;
  onActionToast?: (title: string, detail?: string) => void;
  isPro?: boolean;
}

const INCOME_CATEGORIES = [
  { id: 'เงินเดือน / รายได้หลัก', labelTh: 'เงินเดือน / รายได้หลัก', labelEn: 'Salary / Main', emoji: '💼' },
  { id: 'รายได้เสริม / ฟรีแลนซ์', labelTh: 'รายได้เสริม / ฟรีแลนซ์', labelEn: 'Side Income', emoji: '✨' },
  { id: 'ดอกเบี้ย / ปันผล', labelTh: 'ดอกเบี้ย / ปันผล', labelEn: 'Interest / Dividends', emoji: '📈' },
  { id: 'รายรับอื่นๆ', labelTh: 'รายรับอื่นๆ', labelEn: 'Other Income', emoji: '💚' },
];

const RECENT_OVERVIEW_LIMIT = 8;

export const PlannerLedgerWorkspace: React.FC<PlannerLedgerWorkspaceProps> = ({
  transactions,
  goals,
  selectedDate,
  hideAmounts,
  language,
  budgetSettings,
  onUpdateBudgetSettings,
  onCreateBudgetGoal,
  onSelectDate,
  onAddTransaction,
  onUpdateTransaction,
  onDeleteTransaction,
  onActionToast,
  isPro = true,
}) => {
  const isEn = language === 'en';
  const [activeView, setActiveView] = useState<'overview' | 'analytics'>('overview');

  // Detailed filters (live inside Analytics & Reports tab)
  const [scope, setScope] = useState<'month' | 'day' | 'all'>('month');
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income' | 'saving'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Optional Budgeting editor state (in Analytics & Reports tab)
  const budgetEnabled = Boolean(budgetSettings?.enabled);
  const [editingBudget, setEditingBudget] = useState(false);
  const [monthlyBudgetDraft, setMonthlyBudgetDraft] = useState(
    budgetSettings?.monthlyLimit ? String(budgetSettings.monthlyLimit) : '15000'
  );
  const [weeklyBudgetDraft, setWeeklyBudgetDraft] = useState(
    budgetSettings?.weeklyLimit ? String(budgetSettings.weeklyLimit) : '3500'
  );
  const [dailyBudgetDraft, setDailyBudgetDraft] = useState(
    budgetSettings?.dailyLimit ? String(budgetSettings.dailyLimit) : '500'
  );

  // New transaction Bottom Sheet & form state
  const [showAddSheet, setShowAddSheet] = useState(false);
  const [txType, setTxType] = useState<'expense' | 'income' | 'saving'>('expense');
  const [txDate, setTxDate] = useState(selectedDate || getLogicalTodayKey());
  const [txAmount, setTxAmount] = useState('');
  const [txNote, setTxNote] = useState('');
  const [txCategory, setTxCategory] = useState('อาหารและเครื่องดื่ม');
  const [txGoalId, setTxGoalId] = useState('');

  // Inline editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editType, setEditType] = useState<'expense' | 'income' | 'saving'>('expense');
  const [editDate, setEditDate] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editCategory, setEditCategory] = useState('');

  // Support Android System Back Gesture & Escape for Ledger Bottom Sheet
  useEffect(() => {
    if (!showAddSheet) return;
    const handleCloseTopmost = (e: Event) => {
      if (e.defaultPrevented) return;
      setShowAddSheet(false);
      e.preventDefault();
    };
    window.addEventListener('cattery:close-topmost-modal', handleCloseTopmost);
    return () => window.removeEventListener('cattery:close-topmost-modal', handleCloseTopmost);
  }, [showAddSheet]);

  const monthKey = selectedDate.slice(0, 7);
  const todayKey = getLogicalTodayKey();
  const currentWeekKey = getIsoWeekKey(selectedDate || todayKey);

  const monthDateObj = useMemo(() => new Date(`${monthKey}-01T00:00:00`), [monthKey]);
  const monthLabel = useMemo(
    () =>
      monthDateObj.toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
        month: 'long',
        year: 'numeric',
      }),
    [monthDateObj, isEn]
  );

  const shiftMonth = (delta: number) => {
    const d = new Date(monthDateObj);
    d.setMonth(d.getMonth() + delta);
    onSelectDate(formatLocalDateKey(d));
  };

  const openQuickAdd = (type: 'expense' | 'income' | 'saving') => {
    setTxType(type);
    setTxDate(selectedDate || getLogicalTodayKey());
    if (type === 'income') setTxCategory('เงินเดือน / รายได้หลัก');
    else if (type === 'expense') setTxCategory('อาหารและเครื่องดื่ม');
    else setTxCategory('เงินออม');
    setShowAddSheet(true);
  };

  // Monthly transactions (for Overview tab)
  const monthlyTransactions = useMemo(
    () =>
      transactions
        .filter((tx) => tx.date.startsWith(monthKey))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [transactions, monthKey]
  );

  const monthlyTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    let saving = 0;
    for (const tx of monthlyTransactions) {
      if (tx.type === 'income') income += tx.amount;
      else if (tx.type === 'expense') expense += tx.amount;
      else if (tx.type === 'saving') saving += tx.amount;
    }
    return {
      income,
      expense,
      saving,
      net: income - expense - saving,
    };
  }, [monthlyTransactions]);

  const recentOverviewTransactions = useMemo(
    () => monthlyTransactions.slice(0, RECENT_OVERVIEW_LIMIT),
    [monthlyTransactions]
  );

  // Scoped & Filtered transactions (for Analytics & Reports tab)
  const scopedTransactions = useMemo(() => {
    return transactions
      .filter((tx) => {
        if (scope === 'day') return tx.date === selectedDate;
        if (scope === 'month') return tx.date.startsWith(monthKey);
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, scope, selectedDate, monthKey]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const tx of scopedTransactions) {
      if (tx.category) set.add(tx.category);
    }
    return Array.from(set);
  }, [scopedTransactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedTransactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
      if (q) {
        const hay = `${tx.note} ${tx.category} ${tx.date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedTransactions, typeFilter, categoryFilter, searchQuery]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    let saving = 0;
    for (const tx of scopedTransactions) {
      if (tx.type === 'income') income += tx.amount;
      else if (tx.type === 'expense') expense += tx.amount;
      else if (tx.type === 'saving') saving += tx.amount;
    }
    return {
      income,
      expense,
      saving,
      net: income - expense - saving,
    };
  }, [scopedTransactions]);

  const expenseBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of scopedTransactions) {
      if (tx.type !== 'expense') continue;
      const cat = tx.category || 'ค่าใช้จ่ายทั่วไป';
      map.set(cat, (map.get(cat) || 0) + tx.amount);
    }
    return Array.from(map.entries())
      .map(([category, amount]) => ({
        category,
        amount,
        pct: totals.expense > 0 ? Math.round((amount / totals.expense) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [scopedTransactions, totals.expense]);

  // 6-Month Trend Series (Income vs Expense) for Analytics chart
  const sixMonthSeries = useMemo(() => {
    const points: { key: string; label: string; income: number; expense: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(monthDateObj.getFullYear(), monthDateObj.getMonth() - i, 1);
      const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString(isEn ? 'en-US' : 'th-TH', { month: 'short' });
      let income = 0;
      let expense = 0;
      for (const tx of transactions) {
        if (!tx.date.startsWith(mk)) continue;
        if (tx.type === 'income') income += tx.amount;
        else if (tx.type === 'expense') expense += tx.amount;
      }
      points.push({ key: mk, label, income, expense });
    }
    const maxVal = Math.max(
      1,
      ...points.flatMap((p) => [p.income, p.expense])
    );
    return { points, maxVal };
  }, [transactions, monthDateObj, isEn]);

  // Finance Calendar grid for the selected month
  const financeCalendar = useMemo(() => {
    const y = monthDateObj.getFullYear();
    const m = monthDateObj.getMonth();
    const firstDay = new Date(y, m, 1).getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();

    const byDay = new Map<string, { income: number; expense: number; saving: number }>();
    for (const tx of monthlyTransactions) {
      const cur = byDay.get(tx.date) || { income: 0, expense: 0, saving: 0 };
      if (tx.type === 'income') cur.income += tx.amount;
      else if (tx.type === 'expense') cur.expense += tx.amount;
      else cur.saving += tx.amount;
      byDay.set(tx.date, cur);
    }

    const cells: {
      key: string;
      day: number;
      income: number;
      expense: number;
      saving: number;
    }[] = [];
    for (let i = 0; i < firstDay; i++) {
      cells.push({ key: `pad-${i}`, day: 0, income: 0, expense: 0, saving: 0 });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dk = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const agg = byDay.get(dk) || { income: 0, expense: 0, saving: 0 };
      cells.push({ key: dk, day: d, ...agg });
    }
    return cells;
  }, [monthDateObj, monthlyTransactions]);

  const budgetUsage = useMemo(() => {
    let spentDay = 0;
    let spentWeek = 0;
    let spentMonth = 0;
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      if (tx.date === (selectedDate || todayKey)) spentDay += tx.amount;
      if (getIsoWeekKey(tx.date) === currentWeekKey) spentWeek += tx.amount;
      if (tx.date.startsWith(monthKey)) spentMonth += tx.amount;
    }
    return { spentDay, spentWeek, spentMonth };
  }, [transactions, selectedDate, todayKey, currentWeekKey, monthKey]);

  const hasBudgetGoal = useMemo(
    () =>
      goals.some(
        (g) =>
          !g.trackingEnded &&
          g.dimension === 'finance' &&
          /งบ|budget|คุมค่าใช้จ่าย|ควบคุมค่าใช้จ่าย/i.test(`${g.title} ${g.actionPlanTitle}`)
      ),
    [goals]
  );

  const groupedByDate = useMemo(() => {
    const map = new Map<string, FinanceTransaction[]>();
    for (const tx of filteredTransactions) {
      const arr = map.get(tx.date) || [];
      arr.push(tx);
      map.set(tx.date, arr);
    }
    return Array.from(map.entries());
  }, [filteredTransactions]);

  const formatMoney = (val: number) => {
    if (hideAmounts) return '•••';
    const rounded = Number((Number.isFinite(val) ? val : 0).toFixed(2));
    return rounded.toLocaleString(isEn ? 'en-US' : 'th-TH', {
      maximumFractionDigits: 2,
    });
  };

  const formatCompactMoney = (val: number) => {
    if (hideAmounts) return '••';
    const abs = Math.abs(Number.isFinite(val) ? val : 0);
    if (abs >= 1_000_000) {
      const m = abs / 1_000_000;
      const formatted = m >= 100 ? Math.round(m).toString() : Number(m.toFixed(1)).toString();
      return `${formatted}M`;
    }
    if (abs >= 1_000) {
      const k = abs / 1_000;
      const formatted = k >= 100 ? Math.round(k).toString() : Number(k.toFixed(1)).toString();
      return `${formatted}k`;
    }
    return Number(abs.toFixed(2)).toLocaleString(isEn ? 'en-US' : 'th-TH', {
      maximumFractionDigits: 2,
    });
  };

  const formatShortDate = (dateKey: string, includeYear = false) => {
    const parts = dateKey.split('-');
    if (parts.length !== 3) return dateKey;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (Number.isNaN(d.getTime())) return dateKey;
    return d.toLocaleDateString(isEn ? 'en-US' : 'th-TH', {
      day: 'numeric',
      month: 'short',
      ...(includeYear ? { year: '2-digit' } : {}),
    });
  };

  const handleSaveBudgetLimits = (e: React.FormEvent) => {
    e.preventDefault();
    const m = Number(monthlyBudgetDraft);
    const w = Number(weeklyBudgetDraft);
    const d = Number(dailyBudgetDraft);
    onUpdateBudgetSettings?.({
      enabled: true,
      monthlyLimit: Number.isFinite(m) && m > 0 ? m : undefined,
      weeklyLimit: Number.isFinite(w) && w > 0 ? w : undefined,
      dailyLimit: Number.isFinite(d) && d > 0 ? d : undefined,
    });
    setEditingBudget(false);
    onActionToast?.(
      isEn ? 'Budget limits saved' : 'บันทึกงบประมาณเรียบร้อยแล้ว',
      isEn
        ? 'Tracking your monthly, weekly & daily spending live'
        : 'ติดตามยอดใช้จ่ายเทียบงบรายเดือน รายสัปดาห์ และรายวันแล้ว'
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(txAmount);
    if (!amt || amt <= 0) return;
    const resolvedCategory =
      txType === 'saving'
        ? 'เงินออม'
        : txCategory || (txType === 'income' ? 'รายรับอื่นๆ' : 'ค่าใช้จ่ายทั่วไป');
    const resolvedNote =
      txNote.trim() ||
      (txType === 'saving'
        ? isEn
          ? 'Savings deposit'
          : 'ออมเงินเข้าเป้าหมาย'
        : txType === 'income'
        ? isEn
          ? 'Income'
          : 'รายรับ'
        : resolvedCategory);

    onAddTransaction({
      date: txDate || selectedDate,
      type: txType,
      amount: amt,
      category: resolvedCategory,
      note: resolvedNote,
      linkedGoalId: txType === 'saving' && txGoalId ? txGoalId : undefined,
    });

    onActionToast?.(
      txType === 'expense'
        ? isEn
          ? `Expense logged: -฿${formatMoney(amt)}`
          : `บันทึกรายจ่าย -฿${formatMoney(amt)} แล้ว`
        : txType === 'saving'
        ? isEn
          ? `Saving logged: +฿${formatMoney(amt)}`
          : `บันทึกเงินออม +฿${formatMoney(amt)} แล้ว`
        : isEn
        ? `Income logged: +฿${formatMoney(amt)}`
        : `บันทึกรายรับ +฿${formatMoney(amt)} แล้ว`,
      `${resolvedNote} · ${resolvedCategory}`
    );

    setTxAmount('');
    setTxNote('');
    setTxGoalId('');
    setShowAddSheet(false);
  };

  const startEdit = (tx: FinanceTransaction) => {
    setEditingId(tx.id);
    setEditType(tx.type);
    setEditDate(tx.date);
    setEditAmount(String(tx.amount));
    setEditNote(tx.note);
    setEditCategory(tx.category);
  };

  const saveEdit = () => {
    if (!editingId || !onUpdateTransaction) return;
    const amt = Number(editAmount);
    if (!amt || amt <= 0) return;
    onUpdateTransaction(editingId, {
      type: editType,
      date: editDate || selectedDate,
      amount: amt,
      note: editNote.trim() || editCategory,
      category: editCategory || 'ค่าใช้จ่ายทั่วไป',
    });
    onActionToast?.(isEn ? 'Transaction updated' : 'อัปเดตรายการเรียบร้อยแล้ว');
    setEditingId(null);
  };

  const categoryChoices = txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const weekdayLabels = isEn
    ? ['S', 'M', 'T', 'W', 'T', 'F', 'S']
    : ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

  const renderTransactionRow = (tx: FinanceTransaction, showDateMeta = false) => {
    if (editingId === tx.id) {
      return (
        <div key={tx.id} className="p-3 bg-[#FAF8F4] dark:bg-white/5 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              className="sm:col-span-5 min-h-[38px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5 text-xs"
            />
            <input
              type="number"
              min={1}
              step="any"
              value={editAmount}
              onChange={(e) => setEditAmount(e.target.value)}
              className="sm:col-span-3 min-h-[38px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2.5 text-xs font-mono-num"
            />
            <input
              type="date"
              value={editDate}
              onChange={(e) => setEditDate(e.target.value)}
              className="sm:col-span-4 min-h-[38px] rounded-xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] px-2 text-xs font-mono-num"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <select
              value={editCategory}
              onChange={(e) => setEditCategory(e.target.value)}
              className="h-8 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-2 text-xs"
            >
              {(editType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {isEn ? c.labelEn : c.labelTh}
                </option>
              ))}
              {editType === 'saving' && (
                <option value="เงินออม">🐷 {isEn ? 'Savings' : 'เงินออม'}</option>
              )}
            </select>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="h-8 px-2.5 rounded-lg border border-black/10 dark:border-white/15 text-xs"
              >
                {isEn ? 'Cancel' : 'ยกเลิก'}
              </button>
              <button
                type="button"
                onClick={saveEdit}
                className="h-8 px-3 rounded-lg bg-[#2F6B4F] text-white text-xs font-medium inline-flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{isEn ? 'Save' : 'บันทึก'}</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    const isExpense = tx.type === 'expense';
    const isSaving = tx.type === 'saving';
    const catMeta = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].find(
      (c) => c.id === tx.category
    );

    return (
      <div
        key={tx.id}
        data-senior-tx-card="true"
        className="px-3.5 py-3 flex items-start justify-between gap-2.5 hover:bg-black/[0.015] dark:hover:bg-white/[0.02]"
      >
        <div data-senior-tx-info="true" className="min-w-0 flex-1">
          <div
            data-senior-tx-title="true"
            className="text-sm font-medium leading-snug line-clamp-2 break-words"
          >
            {tx.note}
          </div>
          <div
            data-senior-tx-meta="true"
            className="mt-0.5 text-[11px] text-[#5E6B63] dark:text-[#98A69D] flex flex-wrap items-center gap-x-1 gap-y-0.5 leading-snug"
          >
            <span>
              {catMeta?.emoji || (isSaving ? '🐷' : isExpense ? '💳' : '💚')}{' '}
              {isEn
                ? catMeta?.labelEn || getFinanceCategoryLabel(tx.category, language)
                : tx.category}
            </span>
            {showDateMeta && (
              <span className="whitespace-nowrap opacity-90">
                · {formatShortDate(tx.date)}
              </span>
            )}
          </div>
        </div>

        <div data-senior-tx-right="true" className="flex items-center gap-1.5 shrink-0 pt-0.5">
          <span
            data-senior-tx-amount="true"
            className={`text-sm font-mono-num font-semibold whitespace-nowrap ${
              isExpense
                ? 'text-[#8E4A7D] dark:text-[#DFA0CE]'
                : isSaving
                ? 'text-[#B27C16] dark:text-[#EDCA72]'
                : 'text-[#2F6B4F] dark:text-[#7AC49D]'
            }`}
          >
            {isExpense ? '-' : '+'}฿{formatMoney(tx.amount)}
          </span>
          <div data-senior-tx-actions="true" className="inline-flex items-center gap-0.5">
            {onUpdateTransaction && (
              <button
                type="button"
                data-elderly-compact="true"
                onClick={() => startEdit(tx)}
                aria-label={isEn ? 'Edit transaction' : 'แก้ไขรายการ'}
                className="min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center text-[#5E6B63] hover:bg-black/5 dark:hover:bg-white/10"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            )}
            {onDeleteTransaction && (
              <button
                type="button"
                data-elderly-compact="true"
                onClick={() => {
                  onDeleteTransaction(tx.id);
                  onActionToast?.(isEn ? 'Transaction deleted' : 'ลบรายการการเงินแล้ว');
                }}
                aria-label={isEn ? 'Delete transaction' : 'ลบรายการ'}
                className="min-h-[34px] min-w-[34px] rounded-xl flex items-center justify-center text-[#5E6B63] hover:bg-rose-500/10 hover:text-rose-600"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Mode Switcher: Calm Overview vs Deep Analytics & Reports */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="grid grid-cols-2 w-full sm:w-auto gap-1 p-1 rounded-2xl bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10">
          <button
            type="button"
            onClick={() => setActiveView('overview')}
            className={`min-h-[44px] px-3 rounded-xl text-[14px] sm:text-[15px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              activeView === 'overview'
                ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-[#EDF2EE]'
            }`}
          >
            <Wallet className="w-4 h-4 shrink-0" />
            <span>{isEn ? 'Overview' : 'ภาพรวม'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveView('analytics')}
            className={`min-h-[44px] px-3 rounded-xl text-[14px] sm:text-[15px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              activeView === 'analytics'
                ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                : 'text-[#5E6B63] dark:text-[#98A69D] hover:text-[#1A2620] dark:hover:text-[#EDF2EE]'
            }`}
          >
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span>{isEn ? 'Charts & Reports' : 'กราฟ & รายงาน'}</span>
          </button>
        </div>

        {/* Clean Month Stepper */}
        <div className="flex items-center justify-between sm:justify-center gap-1 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-xl px-1.5 py-1 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label={isEn ? 'Previous month' : 'เดือนก่อนหน้า'}
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-[14px] font-semibold px-2 whitespace-nowrap">{monthLabel}</span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label={isEn ? 'Next month' : 'เดือนถัดไป'}
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ===================== VIEW 1: CLEAN OVERVIEW ===================== */}
      {activeView === 'overview' && (
        <div className="space-y-5">
          {/* Essential Hero Card: Net Balance + Monthly Income/Expense/Savings + Quick Record Buttons */}
          <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn ? `Net Balance · ${monthLabel}` : `ยอดคงเหลือสุทธิ · ${monthLabel}`}
                </div>
                <div
                  className={`text-3xl sm:text-4xl font-bold font-mono-num tracking-tight ${
                    monthlyTotals.net >= 0
                      ? 'text-[#1A4330] dark:text-[#9CE0BC]'
                      : 'text-[#8E355B] dark:text-[#F4A2C2]'
                  }`}
                >
                  {monthlyTotals.net >= 0 ? '+' : '-'}฿
                  {formatMoney(Math.abs(monthlyTotals.net))}
                </div>
              </div>

              {/* Quick Record Buttons (Expense / Income / Saving) */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openQuickAdd('expense')}
                  className="min-h-[42px] px-4 rounded-xl bg-[#8E4A7D] hover:bg-[#773B68] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>{isEn ? 'Expense' : 'จดรายจ่าย'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openQuickAdd('income')}
                  className="min-h-[42px] px-4 rounded-xl bg-[#2F6B4F] hover:bg-[#25573F] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>{isEn ? 'Income' : 'จดรายรับ'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => openQuickAdd('saving')}
                  className="min-h-[42px] px-3.5 rounded-xl border border-[#C79B32]/45 bg-[#FFFBF0] dark:bg-[#231E12] text-[#8C5E0B] dark:text-[#EDCA72] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#F9F0D4] dark:hover:bg-[#2C2516] transition-colors whitespace-nowrap"
                >
                  <PiggyBank className="w-4 h-4 shrink-0" />
                  <span>{isEn ? 'Save' : 'ออมเงิน'}</span>
                </button>
              </div>
            </div>

            {/* Monthly Income / Expense / Savings Compact Strip */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-4 border-t border-black/6 dark:border-white/8">
              <div
                title={`+฿${formatMoney(monthlyTotals.income)}`}
                className="rounded-2xl bg-[#F2FAF6] dark:bg-[#13211B] p-2.5 sm:p-3.5 space-y-1 min-w-0"
              >
                <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-[#23563E] dark:text-[#7AC49D]">
                  <span className="whitespace-nowrap font-medium">{isEn ? 'Income' : 'รายรับ'}</span>
                  <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
                </div>
                <div className="text-[13px] sm:text-base font-semibold font-mono-num text-[#1A4330] dark:text-[#9CE0BC] whitespace-nowrap">
                  +฿{formatCompactMoney(monthlyTotals.income)}
                </div>
              </div>

              <div
                title={`-฿${formatMoney(monthlyTotals.expense)}`}
                className="rounded-2xl bg-[#FCF5FA] dark:bg-[#221720] p-2.5 sm:p-3.5 space-y-1 min-w-0"
              >
                <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-[#753464] dark:text-[#DFA0CE]">
                  <span className="whitespace-nowrap font-medium">{isEn ? 'Expenses' : 'รายจ่าย'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                </div>
                <div className="text-[13px] sm:text-base font-semibold font-mono-num text-[#612752] dark:text-[#F0B8E1] whitespace-nowrap">
                  -฿{formatCompactMoney(monthlyTotals.expense)}
                </div>
              </div>

              <div
                title={`฿${formatMoney(monthlyTotals.saving)}`}
                className="rounded-2xl bg-[#FFFBF0] dark:bg-[#231E12] p-2.5 sm:p-3.5 space-y-1 min-w-0"
              >
                <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-[#8C5E0B] dark:text-[#EDCA72]">
                  <span className="whitespace-nowrap font-medium">{isEn ? 'Savings' : 'ออมเงิน'}</span>
                  <PiggyBank className="w-3.5 h-3.5 shrink-0" />
                </div>
                <div className="text-[13px] sm:text-base font-semibold font-mono-num text-[#6B4605] dark:text-[#F5DC93] whitespace-nowrap">
                  ฿{formatCompactMoney(monthlyTotals.saving)}
                </div>
              </div>
            </div>
          </section>

          {/* Recent Transactions (Latest 8 items only — clean & uncluttered) */}
          <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3.5">
            <div
              data-senior-stack="true"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <h3 className="text-sm sm:text-base font-semibold whitespace-normal break-words leading-snug">
                  {isEn ? 'Recent Transactions' : 'รายการล่าสุด'}
                </h3>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] whitespace-normal break-words leading-relaxed">
                  {monthlyTransactions.length > 0
                    ? isEn
                      ? `Showing latest ${recentOverviewTransactions.length} of ${monthlyTransactions.length} entries this month`
                      : `แสดงล่าสุด ${recentOverviewTransactions.length} จาก ${monthlyTransactions.length} รายการในเดือนนี้`
                    : isEn
                    ? 'Synced automatically with meals, notes & shopping'
                    : 'เชื่อมอัตโนมัติกับค่าใช้จ่ายจากมื้ออาหาร โน้ต และรายการซื้อของ'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveView('analytics')}
                className="w-full sm:w-auto min-h-[40px] px-3.5 py-2 rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/5 text-xs font-semibold text-[#1A2620] dark:text-[#EDF2EE] hover:border-[#2F6B4F] inline-flex items-center justify-center gap-1.5 transition-colors shrink-0 whitespace-nowrap"
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#2F6B4F] dark:text-[#7AC49D] shrink-0" />
                <span>{isEn ? 'Charts & Reports' : 'ดูกราฟ & รายงาน'}</span>
              </button>
            </div>

            {recentOverviewTransactions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-black/15 dark:border-white/15 p-8 text-center space-y-2">
                <Wallet className="w-6 h-6 text-[#5E6B63] mx-auto" />
                <p className="text-sm font-medium">
                  {isEn ? 'No transactions this month yet' : 'ยังไม่มีรายการการเงินในเดือนนี้'}
                </p>
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                  {isEn
                    ? 'Tap "+ Expense" or "+ Income" above to log your first entry.'
                    : 'แตะ "+ จดรายจ่าย" หรือ "+ จดรายรับ" ด้านบนเพื่อเริ่มต้นได้เลย'}
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-black/8 dark:border-white/10 divide-y divide-black/6 dark:divide-white/8 overflow-hidden">
                {recentOverviewTransactions.map((tx) => renderTransactionRow(tx, true))}
              </div>
            )}

            {/* Clear CTA to Deep Analytics, Finance Calendar & Filters */}
            <button
              type="button"
              onClick={() => setActiveView('analytics')}
              className="w-full min-h-[44px] px-4 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 hover:bg-black/[0.04] dark:hover:bg-white/10 border border-black/8 dark:border-white/10 text-xs sm:text-sm font-semibold text-[#1A2620] dark:text-[#EDF2EE] flex items-center justify-center gap-2 transition-colors"
            >
              <BarChart3 className="w-4 h-4 text-[#2F6B4F] dark:text-[#7AC49D]" />
              <span>
                {isEn
                  ? 'View Charts, Finance Calendar, Budget & Detailed Filters'
                  : 'ดูกราฟ & รายงานเชิงลึก (ปฏิทินการเงิน, งบประมาณ, ตัวกรองละเอียด)'}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </section>
        </div>
      )}

      {/* ===================== VIEW 2: ANALYTICS, CALENDAR, BUDGET & FILTERS ===================== */}
      {activeView === 'analytics' && (
        <div className="space-y-5">
          {/* 1. Charts Grid: 6-Month Income vs Expense + Spending by Category */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* 6-Month Trend Bar Chart */}
            <section className="lg:col-span-7 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">
                    {isEn ? '6-Month Cash Flow' : 'กราฟเปรียบเทียบรายรับ-รายจ่าย 6 เดือน'}
                  </h3>
                  <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                    {isEn ? 'Monthly income vs expenses' : 'เทียบรายรับและรายจ่ายย้อนหลัง 6 เดือน'}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#2F6B4F]" />
                    {isEn ? 'Income' : 'รายรับ'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#8E4A7D]" />
                    {isEn ? 'Expense' : 'รายจ่าย'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-6 gap-2 sm:gap-3 pt-2 items-end h-44">
                {sixMonthSeries.points.map((pt) => {
                  const incH = Math.max(
                    pt.income > 0 ? 8 : 2,
                    Math.round((pt.income / sixMonthSeries.maxVal) * 100)
                  );
                  const expH = Math.max(
                    pt.expense > 0 ? 8 : 2,
                    Math.round((pt.expense / sixMonthSeries.maxVal) * 100)
                  );
                  const isCurrent = pt.key === monthKey;
                  return (
                    <button
                      key={pt.key}
                      type="button"
                      onClick={() => onSelectDate(`${pt.key}-01`)}
                      title={`${pt.label}: +฿${formatMoney(pt.income)} / -฿${formatMoney(pt.expense)}`}
                      className={`h-full flex flex-col items-center justify-end gap-1.5 rounded-xl p-1 transition-colors ${
                        isCurrent
                          ? 'bg-[#FAF8F4] dark:bg-white/8'
                          : 'hover:bg-black/[0.02] dark:hover:bg-white/[0.03]'
                      }`}
                    >
                      <div className="w-full flex-1 flex items-end justify-center gap-1 px-0.5">
                        <div
                          className="w-3 sm:w-4 rounded-t-md bg-[#2F6B4F]/85 dark:bg-[#52A87E] transition-all"
                          style={{ height: `${incH}%` }}
                        />
                        <div
                          className="w-3 sm:w-4 rounded-t-md bg-[#8E4A7D]/85 dark:bg-[#DFA0CE] transition-all"
                          style={{ height: `${expH}%` }}
                        />
                      </div>
                      <span
                        className={`text-[11px] font-mono-num ${
                          isCurrent
                            ? 'font-semibold text-[#1A2620] dark:text-[#EDF2EE]'
                            : 'text-[#5E6B63] dark:text-[#98A69D]'
                        }`}
                      >
                        {pt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Category Breakdown */}
            <section className="lg:col-span-5 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold min-w-0 flex-1 break-words">
                  {isEn ? 'Spending by Category' : 'สัดส่วนรายจ่ายตามหมวด'}
                </h3>
                <span className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap shrink-0">
                  ฿{formatMoney(totals.expense)}
                </span>
              </div>

              {expenseBreakdown.length === 0 ? (
                <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] py-4">
                  {isEn
                    ? 'No expenses recorded for this period yet.'
                    : 'ยังไม่มีรายจ่ายในช่วงเวลานี้'}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {expenseBreakdown.map((item) => {
                    const catMeta = EXPENSE_CATEGORIES.find((c) => c.id === item.category);
                    return (
                      <div key={item.category} className="space-y-1">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="truncate font-medium">
                            {catMeta?.emoji || '💳'}{' '}
                            {isEn
                              ? catMeta?.labelEn || getFinanceCategoryLabel(item.category, language)
                              : item.category}
                          </span>
                          <span className="font-mono-num shrink-0 text-[#753464] dark:text-[#DFA0CE] font-medium">
                            ฿{formatMoney(item.amount)} ({item.pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-black/6 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#8E4A7D] dark:bg-[#DFA0CE] transition-all"
                            style={{ width: `${Math.max(4, item.pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* 2. Interactive Finance Calendar */}
          <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[#8E4A7D] dark:text-[#DFA0CE]" />
                <h3 className="text-sm font-semibold">
                  {isEn ? `Finance Calendar · ${monthLabel}` : `ปฏิทินการเงิน · ${monthLabel}`}
                </h3>
              </div>
              {scope === 'day' && (
                <button
                  type="button"
                  onClick={() => setScope('month')}
                  className="text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] hover:underline"
                >
                  {isEn ? 'Show whole month' : 'ดูทั้งเดือน'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-[#5E6B63] dark:text-[#98A69D]">
              {weekdayLabels.map((w, idx) => (
                <div key={`${w}-${idx}`} className="py-1 font-medium">
                  {w}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {financeCalendar.map((cell) => {
                if (cell.day === 0) return <div key={cell.key} />;
                const isSelected = scope === 'day' && cell.key === selectedDate;
                const isToday = cell.key === todayKey;
                const hasActivity = cell.income > 0 || cell.expense > 0 || cell.saving > 0;
                return (
                  <button
                    key={cell.key}
                    type="button"
                    title={
                      hasActivity
                        ? `${formatShortDate(cell.key)}${
                            cell.income > 0 ? ` · +฿${formatMoney(cell.income)}` : ''
                          }${cell.expense > 0 ? ` · -฿${formatMoney(cell.expense)}` : ''}`
                        : formatShortDate(cell.key)
                    }
                    onClick={() => {
                      onSelectDate(cell.key);
                      setScope('day');
                    }}
                    className={`min-h-[54px] min-w-0 rounded-xl px-0.5 py-1 flex flex-col items-center justify-between border text-[10px] transition-all ${
                      isSelected
                        ? 'border-[#1A2620] dark:border-[#EDF2EE] bg-[#FAF8F4] dark:bg-white/10 ring-1 ring-[#1A2620] dark:ring-[#EDF2EE]'
                        : isToday
                        ? 'border-[#2F6B4F]/60 bg-[#F2FAF6]/40 dark:bg-[#13211B]/50'
                        : hasActivity
                        ? 'border-black/10 dark:border-white/12 hover:border-black/25'
                        : 'border-black/5 dark:border-white/6 hover:border-black/15'
                    }`}
                  >
                    <span className="font-mono-num text-[11px] font-medium leading-none">
                      {cell.day}
                    </span>
                    <div className="w-full flex flex-col items-center leading-tight font-mono-num">
                      {cell.income > 0 && (
                        <span className="text-[9px] sm:text-[10px] tracking-tight text-[#2F6B4F] dark:text-[#7AC49D] whitespace-nowrap">
                          +{formatCompactMoney(cell.income)}
                        </span>
                      )}
                      {cell.expense > 0 && (
                        <span className="text-[9px] sm:text-[10px] tracking-tight text-[#8E4A7D] dark:text-[#DFA0CE] whitespace-nowrap">
                          -{formatCompactMoney(cell.expense)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Optional Spending Budget Control (Preserved 100%, moved cleanly out of Overview) */}
          {onUpdateBudgetSettings && (
            <section className="rounded-3xl border border-[#7B4FA3]/25 bg-[#FBF8FE] dark:bg-[#1B1622] p-4 sm:p-5 space-y-3">
              <div className="space-y-3">
                <div className="flex items-start gap-2.5 w-full min-w-0">
                  <SlidersHorizontal className="w-5 h-5 text-[#7B4FA3] dark:text-[#C59EF0] shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] sm:text-base font-bold leading-snug text-[#1A2620] dark:text-[#EDF2EE] break-words">
                      {isEn
                        ? 'Spending Budget Control (Optional)'
                        : 'งบประมาณควบคุมค่าใช้จ่าย (Budgeting)'}
                    </div>
                    <p className="text-[13px] text-[#5E6B63] dark:text-[#98A69D] leading-snug break-words mt-0.5">
                      {budgetEnabled
                        ? isEn
                          ? 'Live tracking against your monthly, weekly, and daily budgets'
                          : 'ติดตามยอดใช้จ่ายเทียบงบรายเดือน / รายสัปดาห์ / รายวัน แบบเรียลไทม์'
                        : isEn
                        ? 'Turn on if you want monthly, weekly, or daily spending limits'
                        : 'เลือกเปิดได้หากต้องการตั้งงบคุมค่าใช้จ่าย (ไม่บังคับ)'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {budgetEnabled && (
                    <button
                      type="button"
                      onClick={() => {
                        setMonthlyBudgetDraft(
                          budgetSettings?.monthlyLimit ? String(budgetSettings.monthlyLimit) : ''
                        );
                        setWeeklyBudgetDraft(
                          budgetSettings?.weeklyLimit ? String(budgetSettings.weeklyLimit) : ''
                        );
                        setDailyBudgetDraft(
                          budgetSettings?.dailyLimit ? String(budgetSettings.dailyLimit) : ''
                        );
                        setEditingBudget((v) => !v);
                      }}
                      className="min-h-[40px] px-3.5 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] text-[14px] font-semibold hover:border-[#7B4FA3] whitespace-nowrap shrink-0"
                    >
                      {editingBudget
                        ? isEn
                          ? 'Close'
                          : 'ปิด'
                        : isEn
                        ? 'Edit Limits'
                        : 'ปรับงบ'}
                    </button>
                  )}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={budgetEnabled}
                    onClick={() => {
                      const next = !budgetEnabled;
                      onUpdateBudgetSettings({
                        enabled: next,
                        ...(next &&
                        !budgetSettings?.monthlyLimit &&
                        !budgetSettings?.weeklyLimit &&
                        !budgetSettings?.dailyLimit
                          ? { monthlyLimit: 15000, weeklyLimit: 3500, dailyLimit: 500 }
                          : {}),
                      });
                      if (next) setEditingBudget(true);
                    }}
                    className={`min-h-[40px] px-3.5 rounded-xl text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      budgetEnabled
                        ? 'bg-[#7B4FA3] text-white hover:bg-[#673F8C]'
                        : 'border border-[#7B4FA3]/40 text-[#7B4FA3] dark:text-[#C59EF0] bg-white dark:bg-[#17211C]'
                    }`}
                  >
                    {budgetEnabled
                      ? isEn
                        ? 'Active'
                        : 'เปิดใช้งานอยู่'
                      : isEn
                      ? 'Enable Budgeting'
                      : 'เปิดตั้งงบประมาณ'}
                  </button>
                </div>
              </div>

              {budgetEnabled && editingBudget && (
                <form
                  onSubmit={handleSaveBudgetLimits}
                  className="rounded-2xl bg-white dark:bg-[#141D18] border border-black/8 dark:border-white/10 p-3.5 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] mb-1">
                        {isEn ? 'Monthly Budget (฿)' : 'งบรายเดือน (฿)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={monthlyBudgetDraft}
                        onChange={(e) => setMonthlyBudgetDraft(e.target.value)}
                        placeholder={isEn ? 'e.g. 15000' : 'เช่น 15000'}
                        className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] mb-1">
                        {isEn ? 'Weekly Budget (฿)' : 'งบรายสัปดาห์ (฿)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={weeklyBudgetDraft}
                        onChange={(e) => setWeeklyBudgetDraft(e.target.value)}
                        placeholder={isEn ? 'e.g. 3500' : 'เช่น 3500'}
                        className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-sm font-mono-num"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#5E6B63] dark:text-[#98A69D] mb-1">
                        {isEn ? 'Daily Budget (฿)' : 'งบรายวัน (฿)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        value={dailyBudgetDraft}
                        onChange={(e) => setDailyBudgetDraft(e.target.value)}
                        placeholder={isEn ? 'e.g. 500' : 'เช่น 500'}
                        className="w-full min-h-[40px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-sm font-mono-num"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingBudget(false)}
                      className="min-h-[36px] px-3 rounded-xl border border-black/12 dark:border-white/15 text-xs font-medium"
                    >
                      {isEn ? 'Cancel' : 'ยกเลิก'}
                    </button>
                    <button
                      type="submit"
                      className="min-h-[36px] px-4 rounded-xl bg-[#7B4FA3] text-white text-xs font-semibold hover:bg-[#673F8C]"
                    >
                      {isEn ? 'Save Budget' : 'บันทึกงบประมาณ'}
                    </button>
                  </div>
                </form>
              )}

              {budgetEnabled && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {[
                      {
                        id: 'daily',
                        label: isEn ? 'Daily Budget' : 'งบรายวัน',
                        limit: budgetSettings?.dailyLimit,
                        spent: budgetUsage.spentDay,
                      },
                      {
                        id: 'weekly',
                        label: isEn ? 'Weekly Budget' : 'งบรายสัปดาห์',
                        limit: budgetSettings?.weeklyLimit,
                        spent: budgetUsage.spentWeek,
                      },
                      {
                        id: 'monthly',
                        label: isEn ? 'Monthly Budget' : 'งบรายเดือน',
                        limit: budgetSettings?.monthlyLimit,
                        spent: budgetUsage.spentMonth,
                      },
                    ]
                      .filter((b) => b.limit && b.limit > 0)
                      .map((b) => {
                        const limit = b.limit || 1;
                        const pct = Math.round((b.spent / limit) * 100);
                        const remaining = limit - b.spent;
                        const isOver = remaining < 0;
                        const isWarning = !isOver && pct >= 80;
                        return (
                          <div
                            key={b.id}
                            className="rounded-xl bg-white dark:bg-[#141D18] border border-black/8 dark:border-white/10 p-3 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-1 text-xs">
                              <span className="font-semibold">{b.label}</span>
                              <span
                                className={`inline-flex items-center gap-1 font-mono-num text-[11px] font-semibold ${
                                  isOver
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : isWarning
                                    ? 'text-amber-700 dark:text-amber-300'
                                    : 'text-[#2F6B4F] dark:text-[#7AC49D]'
                                }`}
                              >
                                {isOver ? (
                                  <AlertTriangle className="w-3 h-3" />
                                ) : (
                                  <CheckCircle2 className="w-3 h-3" />
                                )}
                                {pct}%
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  isOver
                                    ? 'bg-rose-500'
                                    : isWarning
                                    ? 'bg-amber-500'
                                    : 'bg-[#7B4FA3]'
                                }`}
                                style={{ width: `${Math.min(100, pct)}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[11px] font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                              <span>
                                ฿{formatMoney(b.spent)} / ฿{formatMoney(limit)}
                              </span>
                              <span
                                className={
                                  isOver ? 'text-rose-600 dark:text-rose-400 font-semibold' : ''
                                }
                              >
                                {isOver
                                  ? isEn
                                    ? `Over ฿${formatMoney(Math.abs(remaining))}`
                                    : `เกิน ฿${formatMoney(Math.abs(remaining))}`
                                  : isEn
                                  ? `Left ฿${formatMoney(remaining)}`
                                  : `เหลือ ฿${formatMoney(remaining)}`}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                  </div>

                  {onCreateBudgetGoal && (
                    <div
                      data-senior-stack="true"
                      className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-black/6 dark:border-white/8"
                    >
                      <span className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] w-full sm:w-auto sm:flex-1">
                        {hasBudgetGoal
                          ? isEn
                            ? 'Budgeting goal is active in your Finance Goals.'
                            : 'มีเป้าหมายคุมงบประมาณอยู่ในหน้าเป้าหมายการเงินแล้ว'
                          : isEn
                          ? 'Turn this budget into a Finance Goal to earn food for your Calico cat!'
                          : 'เพิ่มการคุมงบนี้เป็นเป้าหมายการเงิน เพื่อสะสมแต้มและปลดล็อกน้องแมวสามสี!'}
                      </span>
                      {(() => {
                        const atFreeGoalCap =
                          !isPro &&
                          goals.filter((g) => !g.completedAt && !g.completionOutcome).length >=
                            FREE_MAX_GOALS;
                        return (
                          <button
                            type="button"
                            data-senior-full-btn="true"
                            onClick={onCreateBudgetGoal}
                            className={`min-h-[34px] px-3 rounded-xl text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                              atFreeGoalCap
                                ? 'bg-amber-600 hover:bg-amber-700'
                                : 'bg-[#2F6B4F] hover:bg-[#25573F]'
                            }`}
                          >
                            {atFreeGoalCap ? (
                              <Lock className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <Target className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>
                              {isEn ? 'Add as Finance Goal' : 'ตั้งเป็นเป้าหมายการเงิน'}
                              {atFreeGoalCap ? ` (${FREE_MAX_GOALS}/${FREE_MAX_GOALS} · Pro)` : ''}
                            </span>
                          </button>
                        );
                      })()}
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {/* 4. Detailed Filters & Complete Transaction History */}
          <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">
                {isEn ? 'All Transactions' : 'รายการเคลื่อนไหวทั้งหมด'} (
                {filteredTransactions.length})
              </h3>
              <div className="inline-flex p-1 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 text-xs">
                {(
                  [
                    { id: 'day', label: isEn ? 'Day' : 'รายวัน' },
                    { id: 'month', label: isEn ? 'Month' : 'รายเดือน' },
                    { id: 'all', label: isEn ? 'All' : 'ทั้งหมด' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScope(opt.id)}
                    className={`min-h-[30px] px-2.5 rounded-lg font-medium transition-colors ${
                      scope === opt.id
                        ? 'bg-white dark:bg-[#17211C] shadow-xs text-[#1A2620] dark:text-[#EDF2EE]'
                        : 'text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Search, Type Filter & Category Filter Bar */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-[#5E6B63] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isEn ? 'Search notes or category...' : 'ค้นหารายการหรือหมวดหมู่...'}
                  className="w-full min-h-[36px] pl-8 pr-3 rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] text-xs"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label={isEn ? 'Filter by category' : 'กรองตามหมวดหมู่'}
                className="min-h-[36px] px-2.5 rounded-xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] text-xs"
              >
                <option value="all">{isEn ? 'All Categories' : 'ทุกหมวดหมู่'}</option>
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {getFinanceCategoryLabel(cat, language)}
                  </option>
                ))}
              </select>

              <div className="flex flex-wrap gap-1 text-xs">
                {(
                  [
                    { id: 'all', label: isEn ? 'All' : 'ทั้งหมด' },
                    { id: 'expense', label: isEn ? 'Expenses' : 'รายจ่าย' },
                    { id: 'income', label: isEn ? 'Income' : 'รายรับ' },
                    { id: 'saving', label: isEn ? 'Savings' : 'ออมเงิน' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTypeFilter(f.id)}
                    className={`min-h-[34px] px-2.5 rounded-xl font-medium transition-colors ${
                      typeFilter === f.id
                        ? 'bg-[#1A2620] text-white dark:bg-[#EDF2EE] dark:text-[#101714]'
                        : 'bg-[#FAF8F4] dark:bg-white/5 text-[#5E6B63] dark:text-[#98A69D]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {groupedByDate.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-black/15 dark:border-white/15 p-8 text-center space-y-1.5">
                <Wallet className="w-6 h-6 text-[#5E6B63] mx-auto" />
                <p className="text-sm font-medium">
                  {isEn ? 'No matching transactions' : 'ไม่พบรายการที่ตรงกับตัวกรอง'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {groupedByDate.map(([dateKey, items]) => {
                  const dayExp = items
                    .filter((i) => i.type === 'expense')
                    .reduce((s, i) => s + i.amount, 0);
                  const dayInc = items
                    .filter((i) => i.type === 'income')
                    .reduce((s, i) => s + i.amount, 0);
                  return (
                    <div key={dateKey} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-[#5E6B63] dark:text-[#98A69D] px-1">
                        <span className="font-semibold">
                          {formatShortDate(dateKey, scope === 'all')}
                        </span>
                        <span className="font-mono-num">
                          {dayInc > 0 && (
                            <span className="text-[#2F6B4F] dark:text-[#7AC49D] mr-2">
                              +฿{formatMoney(dayInc)}
                            </span>
                          )}
                          {dayExp > 0 && (
                            <span className="text-[#8E4A7D] dark:text-[#DFA0CE]">
                              -฿{formatMoney(dayExp)}
                            </span>
                          )}
                        </span>
                      </div>

                      <div className="rounded-2xl border border-black/8 dark:border-white/10 divide-y divide-black/6 dark:divide-white/8 overflow-hidden">
                        {items.map((tx) => renderTransactionRow(tx, false))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Slide-Up Bottom Sheet for Recording New Transaction */}
      {showAddSheet && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowAddSheet(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 border border-black/10 dark:border-white/10 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20 mx-auto sm:hidden" />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-[#8E4A7D] dark:text-[#DFA0CE]" />
                <h3 className="text-base font-semibold">
                  {isEn ? 'Record Transaction' : 'จดรายรับ-รายจ่าย / ออมเงิน'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddSheet(false)}
                aria-label={isEn ? 'Close' : 'ปิด'}
                className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'expense', label: isEn ? 'Expense' : 'รายจ่าย', activeCls: 'bg-[#8E4A7D] text-white' },
                  { id: 'income', label: isEn ? 'Income' : 'รายรับ', activeCls: 'bg-[#2F6B4F] text-white' },
                  { id: 'saving', label: isEn ? 'Saving' : 'ออมเงิน', activeCls: 'bg-[#B27C16] text-white' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setTxType(tab.id);
                    if (tab.id === 'income') setTxCategory('เงินเดือน / รายได้หลัก');
                    else if (tab.id === 'expense') setTxCategory('อาหารและเครื่องดื่ม');
                    else setTxCategory('เงินออม');
                  }}
                  className={`min-h-[42px] rounded-xl text-xs font-semibold transition-colors ${
                    txType === tab.id
                      ? tab.activeCls
                      : 'bg-[#FAF8F4] dark:bg-white/5 text-[#5E6B63] dark:text-[#98A69D]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                inputMode="decimal"
                min={1}
                step="any"
                autoFocus
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                placeholder={isEn ? 'Amount (฿)' : 'จำนวนเงิน (บาท)'}
                className="min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-sm font-mono-num"
              />
              <input
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                aria-label={isEn ? 'Transaction date' : 'วันที่ทำรายการ'}
                className="min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-xs font-mono-num"
              />
            </div>

            <input
              type="text"
              value={txNote}
              onChange={(e) => setTxNote(e.target.value)}
              placeholder={
                txType === 'expense'
                  ? isEn
                    ? 'What did you spend on? (e.g. Lunch, Coffee)...'
                    : 'รายละเอียด เช่น ข้าวกลางวัน, กาแฟ, อาหารแมว...'
                  : txType === 'income'
                  ? isEn
                    ? 'Income source...'
                    : 'ที่มาของรายรับ เช่น เงินเดือน, งานพิเศษ...'
                  : isEn
                  ? 'Saving note...'
                  : 'บันทึกการออม เช่น ออมรายสัปดาห์...'
              }
              className="w-full min-h-[44px] rounded-xl border border-black/12 dark:border-white/15 bg-[#FAF8F4] dark:bg-[#101714] px-3 text-sm"
            />

            {txType !== 'saving' ? (
              <select
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value)}
                aria-label={isEn ? 'Category' : 'หมวดหมู่'}
                className="w-full min-h-[44px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs"
              >
                {categoryChoices.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.emoji} {isEn ? c.labelEn : c.labelTh}
                  </option>
                ))}
              </select>
            ) : (
              goals.length > 0 && (
                <select
                  value={txGoalId}
                  onChange={(e) => setTxGoalId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#101714] px-3 text-xs"
                >
                  <option value="">
                    {isEn
                      ? 'Link to finance goal (feeds Calico)'
                      : 'เชื่อมกับเป้าการเงิน (รับอาหารแมวสามสี)'}
                  </option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              )
            )}

            <button
              type="submit"
              disabled={!Number(txAmount)}
              className="w-full min-h-[46px] rounded-xl bg-[#2F6B4F] text-white text-sm font-semibold hover:bg-[#25573F] disabled:opacity-45 flex items-center justify-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              <span>{isEn ? 'Save Transaction' : 'บันทึกรายการ'}</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
