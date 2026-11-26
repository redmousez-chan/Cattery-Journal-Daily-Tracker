import React, { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  PiggyBank,
  Plus,
  Wallet,
  X,
} from 'lucide-react';
import { EXPENSE_CATEGORIES } from '../data/dimensions';
import { getLogicalTodayKey } from '../utils/logicalDate';
import type { AppLanguage, FinanceTransaction, Goal } from '../types/journal';

interface QuickTransactionModalProps {
  isOpen: boolean;
  language?: AppLanguage;
  goals: Goal[];
  initialType?: 'expense' | 'income' | 'saving';
  initialGoalId?: string;
  initialNote?: string;
  onClose: () => void;
  onSave: (tx: Omit<FinanceTransaction, 'id'>) => void;
  onOpenFullLedger?: () => void;
}

const INCOME_CATEGORIES = [
  { id: 'เงินเดือน / รายได้หลัก', labelTh: 'เงินเดือน / รายได้หลัก', labelEn: 'Salary / Main', emoji: '💼' },
  { id: 'รายได้เสริม / ฟรีแลนซ์', labelTh: 'รายได้เสริม / ฟรีแลนซ์', labelEn: 'Side Income', emoji: '✨' },
  { id: 'ดอกเบี้ย / ปันผล', labelTh: 'ดอกเบี้ย / ปันผล', labelEn: 'Interest / Dividends', emoji: '📈' },
  { id: 'รายรับอื่นๆ', labelTh: 'รายรับอื่นๆ', labelEn: 'Other Income', emoji: '💚' },
];

export const QuickTransactionModal: React.FC<QuickTransactionModalProps> = ({
  isOpen,
  language = 'th',
  goals,
  initialType = 'expense',
  initialGoalId = '',
  initialNote = '',
  onClose,
  onSave,
  onOpenFullLedger,
}) => {
  const isEn = language === 'en';
  const [txType, setTxType] = useState<'expense' | 'income' | 'saving'>(initialType);
  const [txDate, setTxDate] = useState(() => getLogicalTodayKey());
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState(initialNote);
  const [category, setCategory] = useState('อาหารและเครื่องดื่ม');
  const [goalId, setGoalId] = useState(initialGoalId);

  useEffect(() => {
    if (!isOpen) return;
    setTxType(initialType);
    setTxDate(getLogicalTodayKey());
    setAmount('');
    setNote(initialNote);
    setCategory(
      initialType === 'income'
        ? 'เงินเดือน / รายได้หลัก'
        : initialType === 'saving'
        ? 'ออมเงิน'
        : 'อาหารและเครื่องดื่ม'
    );
    setGoalId(initialGoalId);
  }, [isOpen, initialType, initialGoalId, initialNote]);

  if (!isOpen) return null;

  const financeGoals = goals.filter((g) => g.dimension === 'finance');

  const handleTypeChange = (next: 'expense' | 'income' | 'saving') => {
    setTxType(next);
    if (next === 'expense') {
      setCategory('อาหารและเครื่องดื่ม');
    } else if (next === 'income') {
      setCategory('เงินเดือน / รายได้หลัก');
    } else {
      setCategory('ออมเงิน');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!numeric || numeric <= 0) return;

    const finalCategory =
      txType === 'saving'
        ? isEn
          ? 'Savings'
          : 'ออมเงิน'
        : category || (txType === 'income' ? 'รายรับอื่นๆ' : 'อื่นๆ');

    onSave({
      date: txDate || getLogicalTodayKey(),
      type: txType,
      amount: numeric,
      category: finalCategory,
      note:
        note.trim() ||
        (txType === 'saving'
          ? isEn
            ? 'Savings deposit'
            : 'เก็บออมเพิ่ม'
          : finalCategory),
      linkedGoalId: txType === 'saving' && goalId ? goalId : undefined,
    });
    onClose();
  };

  const parsedAmount = Number(amount);
  const canSave = Number.isFinite(parsedAmount) && parsedAmount > 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-tx-title"
    >
      <div className="w-full max-w-md bg-white dark:bg-[#17211C] rounded-t-3xl sm:rounded-3xl border border-black/8 dark:border-white/10 max-h-[92vh] flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1.5 bg-black/15 dark:bg-white/20 rounded-full mx-auto mt-3" />

        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-black/8 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex-1 flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-[#2F6B4F]/10 text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center shrink-0">
              <Wallet className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 id="quick-tx-title" className="text-base font-semibold truncate">
                {isEn ? 'Quick Income & Expense' : 'บันทึกรายรับ-รายจ่ายด่วน'}
              </h2>
              <p className="text-[11px] text-[#5E6B63] dark:text-[#98A69D] truncate">
                {isEn
                  ? 'Synced automatically to your Ledger & Dashboard'
                  : 'อัปเดตเข้าบัญชีรับจ่ายและสรุปหน้าหลักอัตโนมัติ'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'ปิด'}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* Type Tabs */}
          <div className="grid grid-cols-3 gap-2 p-1 rounded-2xl bg-[#FAF8F4] dark:bg-white/5 border border-black/8 dark:border-white/10">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                txType === 'expense'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5'
              }`}
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>{isEn ? 'Expense' : 'รายจ่าย'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                txType === 'income'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5'
              }`}
            >
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>{isEn ? 'Income' : 'รายรับ'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('saving')}
              className={`min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                txType === 'saving'
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-[#5E6B63] dark:text-[#98A69D] hover:bg-black/5 dark:hover:bg-white/5'
              }`}
            >
              <PiggyBank className="w-3.5 h-3.5" />
              <span>{isEn ? 'Saving' : 'ออมเงิน'}</span>
            </button>
          </div>

          {/* Amount + Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] mb-1">
                {isEn ? 'Amount (THB)' : 'จำนวนเงิน (บาท)'}
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-mono-num text-[#5E6B63] dark:text-[#98A69D]">
                  ฿
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  required
                  autoFocus
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[46px] pl-8 pr-3.5 rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] text-base font-mono-num font-semibold focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] mb-1">
                {isEn ? 'Date' : 'วันที่'}
              </label>
              <input
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full min-h-[46px] px-3.5 rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
              />
            </div>
          </div>

          {/* Note / Item */}
          <div>
            <label className="block text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] mb-1">
              {isEn ? 'Details / Note' : 'รายละเอียดรายการ'}
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                txType === 'expense'
                  ? isEn
                    ? 'e.g. Iced coffee, lunch, BTS fare'
                    : 'เช่น กาแฟเย็น, ข้าวกลางวัน, ค่ารถไฟฟ้า'
                  : txType === 'income'
                  ? isEn
                    ? 'e.g. Monthly salary, freelance project'
                    : 'เช่น เงินเดือน, ค่าจ้างงานเสริม'
                  : isEn
                  ? 'e.g. Emergency fund, travel savings'
                  : 'เช่น เงินออมฉุกเฉิน, ออมเที่ยว'
              }
              className="w-full min-h-[44px] px-3.5 rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
            />
          </div>

          {/* Category Selector */}
          {txType === 'expense' && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Expense Category' : 'หมวดหมู่ค่าใช้จ่าย'}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {EXPENSE_CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`min-h-[36px] px-3 rounded-xl text-xs border transition-colors flex items-center gap-1.5 ${
                        active
                          ? 'bg-rose-600 text-white border-rose-600 font-medium'
                          : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 hover:border-rose-400'
                      }`}
                    >
                      <span>{cat.emoji}</span>
                      <span>{isEn ? cat.labelEn : cat.labelTh}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {txType === 'income' && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#5E6B63] dark:text-[#98A69D]">
                {isEn ? 'Income Source' : 'แหล่งรายรับ'}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {INCOME_CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`min-h-[36px] px-3 rounded-xl text-xs border transition-colors flex items-center gap-1.5 ${
                        active
                          ? 'bg-emerald-600 text-white border-emerald-600 font-medium'
                          : 'bg-[#FAF8F4] dark:bg-white/5 border-black/10 dark:border-white/12 hover:border-emerald-400'
                      }`}
                    >
                      <span>{cat.emoji}</span>
                      <span>{isEn ? cat.labelEn : cat.labelTh}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {txType === 'saving' && financeGoals.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-[#5E6B63] dark:text-[#98A69D] mb-1">
                {isEn
                  ? 'Link to Financial Goal (feeds your Calico Cat)'
                  : 'ผูกกับเป้าหมายการเงิน (ช่วยเพิ่มความคืบหน้า & อาหารน้องแมวสามสี)'}
              </label>
              <select
                value={goalId}
                onChange={(e) => setGoalId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-2xl border border-black/12 dark:border-white/15 bg-white dark:bg-[#101714] text-sm focus:outline-none focus:ring-2 focus:ring-[#2F6B4F]"
              >
                <option value="">
                  {isEn ? 'General savings (no specific goal)' : 'ออมเงินทั่วไป (ไม่ผูกเป้าหมาย)'}
                </option>
                {financeGoals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Submit + Open Full Ledger */}
          <div className="pt-2 space-y-2">
            <button
              type="submit"
              disabled={!canSave}
              className="w-full min-h-[48px] rounded-2xl bg-[#2F6B4F] hover:bg-[#25573F] disabled:opacity-45 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>
                {txType === 'expense'
                  ? isEn
                    ? 'Save Expense'
                    : 'บันทึกรายจ่าย'
                  : txType === 'income'
                  ? isEn
                    ? 'Save Income'
                    : 'บันทึกรายรับ'
                  : isEn
                  ? 'Save Savings'
                  : 'บันทึกเงินออม'}
              </span>
            </button>

            {onOpenFullLedger && (
              <button
                type="button"
                onClick={onOpenFullLedger}
                className="w-full min-h-[42px] rounded-2xl border border-black/10 dark:border-white/15 bg-[#FAF8F4] dark:bg-white/5 hover:border-[#2F6B4F] text-xs font-medium text-[#2F6B4F] dark:text-[#7AC49D] flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>{isEn ? 'Open Full Income & Expense Ledger' : 'ดูบัญชีรับจ่ายทั้งหมด'}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
