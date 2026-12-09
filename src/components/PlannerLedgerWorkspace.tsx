import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Lock,
  PiggyBank,
  Plus,
  SlidersHorizontal,
  Target,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { EXPENSE_CATEGORIES, formatLocalDateKey, getIsoWeekKey } from '../data/dimensions';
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
  isPro = false,
}) => {
  const isEn = language === 'en';
  const [scope, setScope] = useState<'month' | 'day' | 'all'>('month');
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income' | 'saving'>('all');

  // Optional Budgeting editor state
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

  const scopedTransactions = useMemo(() => {
    return transactions
      .filter((tx) => {
        if (scope === 'day') return tx.date === selectedDate;
        if (scope === 'month') return tx.date.startsWith(monthKey);
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, scope, selectedDate, monthKey]);

  const filteredTransactions = useMemo(() => {
    if (typeFilter === 'all') return scopedTransactions;
    return scopedTransactions.filter((tx) => tx.type === typeFilter);
  }, [scopedTransactions, typeFilter]);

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
    return val.toLocaleString(isEn ? 'en-US' : 'th-TH');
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

  const categoryChoices =
    txType === 'income'
      ? INCOME_CATEGORIES
      : EXPENSE_CATEGORIES;

  return (
    <div className="space-y-5">
      {/* Scope Header + 3-Metric Summary */}
      <section className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#FCF5FA] dark:bg-[#221720] border border-[#E4C2DA]/70 dark:border-[#A86296]/30 text-[#8E4A7D] dark:text-[#DFA0CE] flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold">
                {isEn ? 'Income & Expense Ledger' : 'บัญชีรายรับ-รายจ่าย'}
              </h2>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? 'Synced automatically with meals, notes & shopping expenses'
                  : 'เชื่อมอัตโนมัติกับค่าใช้จ่ายจากมื้ออาหาร โน้ต และรายการซื้อของ'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {scope === 'month' && (
              <div className="inline-flex items-center gap-1 bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 rounded-xl px-1.5 py-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label={isEn ? 'Previous month' : 'เดือนก่อนหน้า'}
                  className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-medium px-1.5 whitespace-nowrap">{monthLabel}</span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label={isEn ? 'Next month' : 'เดือนถัดไป'}
                  className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="inline-flex p-1 rounded-xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10 text-xs">
              {(
                [
                  { id: 'day', label: isEn ? 'Day' : 'วันนี้' },
                  { id: 'month', label: isEn ? 'Month' : 'รายเดือน' },
                  { id: 'all', label: isEn ? 'All' : 'ทั้งหมด' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScope(opt.id)}
                  className={`min-h-[32px] px-3 rounded-lg font-medium transition-colors ${
                    scope === opt.id
                      ? 'bg-white dark:bg-[#17211C] shadow-sm text-[#1A2620] dark:text-[#EDF2EE]'
                      : 'text-[#5E6B63] dark:text-[#98A69D]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setTxDate(selectedDate || getLogicalTodayKey());
                setShowAddSheet(true);
              }}
              className="min-h-[40px] px-4 rounded-xl bg-[#2F6B4F] text-white text-xs sm:text-sm font-semibold hover:bg-[#25573F] inline-flex items-center gap-1.5 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>{isEn ? 'Add Entry' : 'บันทึกรายการ'}</span>
            </button>
          </div>
        </div>

        {/* 3 Clean Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#F2FAF6] dark:bg-[#13211B] border border-[#B9DEC9]/75 dark:border-[#2F6B4F]/35 p-4 space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs text-[#23563E] dark:text-[#7AC49D]">
              <span className="min-w-0 break-words">{isEn ? 'Income' : 'รายรับ'}</span>
              <ArrowDownLeft className="w-4 h-4 shrink-0" />
            </div>
            <div className="text-xl font-semibold font-mono-num text-[#1A4330] dark:text-[#9CE0BC]">
              +฿{formatMoney(totals.income)}
            </div>
          </div>

          <div className="rounded-2xl bg-[#FCF5FA] dark:bg-[#221720] border border-[#E4C2DA]/75 dark:border-[#A86296]/30 p-4 space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs text-[#753464] dark:text-[#DFA0CE]">
              <span className="min-w-0 break-words">{isEn ? 'Expenses' : 'รายจ่าย'}</span>
              <ArrowUpRight className="w-4 h-4 shrink-0" />
            </div>
            <div className="text-xl font-semibold font-mono-num text-[#612752] dark:text-[#F0B8E1]">
              -฿{formatMoney(totals.expense)}
            </div>
          </div>

          <div className="rounded-2xl bg-[#FFFBF0] dark:bg-[#231E12] border border-[#EAD89D]/75 dark:border-[#C79B32]/30 p-4 space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs text-[#8C5E0B] dark:text-[#EDCA72]">
              <span className="min-w-0 break-words">{isEn ? 'Savings & Net' : 'ออมเงิน · คงเหลือสุทธิ'}</span>
              <PiggyBank className="w-4 h-4 shrink-0" />
            </div>
            <div className="text-xl font-semibold font-mono-num text-[#6B4605] dark:text-[#F5DC93]">
              ฿{formatMoney(totals.saving)}
            </div>
            <div className="text-[11px] font-mono-num text-[#8C5E0B]/85 dark:text-[#EDCA72]/85">
              {isEn ? 'Net balance:' : 'คงเหลือสุทธิ:'}{' '}
              {totals.net >= 0 ? '+' : '-'}฿{formatMoney(Math.abs(totals.net))}
            </div>
          </div>
        </div>

        {/* Optional Spending Budget Tracker (Monthly / Weekly / Daily) */}
        {onUpdateBudgetSettings && (
          <div className="rounded-2xl border border-[#7B4FA3]/25 bg-[#FBF8FE] dark:bg-[#1B1622] p-4 space-y-3">
            <div
              data-senior-stack="true"
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <div className="flex items-start gap-2 flex-1 min-w-0">
                <SlidersHorizontal className="w-4 h-4 text-[#7B4FA3] dark:text-[#C59EF0] shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold break-words">
                    {isEn ? 'Spending Budget Control (Optional)' : 'งบประมาณควบคุมค่าใช้จ่าย (Budgeting)'}
                  </div>
                  <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] break-words">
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

              <div className="flex items-center gap-2 shrink-0">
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
                    className="min-h-[34px] px-3 rounded-xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#17211C] text-xs font-medium hover:border-[#7B4FA3] whitespace-nowrap shrink-0"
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
                  className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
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
                      placeholder={isEn ? 'e.g. 15000' : 'เช่น 15000 (เว้นว่างถ้าไม่ตั้ง)'}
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
                                isOver
                                  ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                  : ''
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
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Expense Category Breakdown (Form moved into clean Bottom Sheet) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Category Breakdown */}
          <div className="bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold min-w-0 flex-1 break-words">
                {isEn ? 'Spending by Category' : 'สัดส่วนรายจ่ายตามหมวด'}
              </h3>
              <span className="text-xs font-mono-num text-[#5E6B63] dark:text-[#98A69D] whitespace-nowrap shrink-0">
                ฿{formatMoney(totals.expense)}
              </span>
            </div>

            {expenseBreakdown.length === 0 ? (
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D] py-3">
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
                          {isEn ? catMeta?.labelEn || item.category : item.category}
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
          </div>
        </div>

        {/* Right: Transaction History List */}
        <div className="lg:col-span-7 bg-white dark:bg-[#17211C] border border-black/8 dark:border-white/10 rounded-3xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">
              {isEn ? 'Transactions' : 'รายการเคลื่อนไหว'} ({filteredTransactions.length})
            </h3>
            <div className="flex flex-wrap gap-1.5 text-xs">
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
                  className={`min-h-[32px] px-2.5 rounded-xl font-medium transition-colors ${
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
                {isEn ? 'No transactions yet' : 'ยังไม่มีรายการในช่วงเวลานี้'}
              </p>
              <p className="text-xs text-[#5E6B63] dark:text-[#98A69D]">
                {isEn
                  ? 'Add a transaction on the left or log a cost in your daily notes & meals.'
                  : 'จดรายการทางซ้าย หรือใส่ค่าใช้จ่ายตอนบันทึกมื้ออาหารและรายการซื้อของได้เลย'}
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
                      <span className="font-mono-num font-semibold">{dateKey}</span>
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
                      {items.map((tx) => {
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
                                  {(editType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map(
                                    (c) => (
                                      <option key={c.id} value={c.id}>
                                        {c.emoji} {isEn ? c.labelEn : c.labelTh}
                                      </option>
                                    )
                                  )}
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
                            className="px-3.5 py-3 flex items-center justify-between gap-3 hover:bg-black/[0.015] dark:hover:bg-white/[0.02]"
                          >
                            <div data-senior-tx-info="true" className="min-w-0 flex-1">
                              <div data-senior-tx-title="true" className="text-sm font-medium truncate">
                                {tx.note}
                              </div>
                              <div
                                data-senior-tx-meta="true"
                                className="text-[11px] text-[#5E6B63] dark:text-[#98A69D]"
                              >
                                {catMeta?.emoji || (isSaving ? '🐷' : isExpense ? '💳' : '💚')}{' '}
                                {isEn ? catMeta?.labelEn || tx.category : tx.category}
                                {' · '}
                                {isExpense
                                  ? isEn
                                    ? 'Expense'
                                    : 'รายจ่าย'
                                  : isSaving
                                  ? isEn
                                    ? 'Saving'
                                    : 'ออมเงิน'
                                  : isEn
                                  ? 'Income'
                                  : 'รายรับ'}
                              </div>
                            </div>

                            <div data-senior-tx-right="true" className="flex items-center gap-2 shrink-0">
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
                              <div data-senior-tx-actions="true" className="inline-flex items-center gap-1">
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
                                      onActionToast?.(
                                        isEn ? 'Transaction deleted' : 'ลบรายการการเงินแล้ว'
                                      );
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
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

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
