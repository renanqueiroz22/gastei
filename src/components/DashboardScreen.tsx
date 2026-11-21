import React, {useMemo} from 'react';
import {
  ArrowRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  Plus,
} from 'lucide-react';
import {Expense, ExpenseCategory} from '../types/expense';
import {
  formatBRL,
  formatDateBR,
  formatMonthLabel,
  getEffectiveLocalDate,
  getEffectiveMonthKey,
  getTodayISO,
  shiftMonth,
} from '../utils/formatters';
import {CategoryChart} from './CategoryChart';
import {ExpenseRow} from './ExpenseRow';

interface DashboardScreenProps {
  expenses: Expense[];
  selectedMonth: string;
  onChangeMonth: (month: string) => void;
  onOpenRegister: () => void;
  onQuickCamera: () => void;
  onSelectExpense: (expense: Expense) => void;
  onNavigateHistory: (categoryFilter?: ExpenseCategory | 'NONE') => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  expenses,
  selectedMonth,
  onChangeMonth,
  onOpenRegister,
  onQuickCamera,
  onSelectExpense,
  onNavigateHistory,
}) => {
  const todayISO = getTodayISO();

  const {monthExpenses, monthTotal, todayTotal} = useMemo(() => {
    const inMonth = expenses.filter(
      (e) => getEffectiveMonthKey(e.date, e.createdAt) === selectedMonth,
    );
    const mTotal = inMonth.reduce((sum, e) => sum + e.amount, 0);
    const tTotal = expenses
      .filter((e) => getEffectiveLocalDate(e.date, e.createdAt) === todayISO)
      .reduce((sum, e) => sum + e.amount, 0);

    return {
      monthExpenses: inMonth,
      monthTotal: mTotal,
      todayTotal: tTotal,
    };
  }, [expenses, selectedMonth, todayISO]);

  const recentExpenses = useMemo(() => monthExpenses.slice(0, 5), [monthExpenses]);

  const averagePerExpense =
    monthExpenses.length > 0 ? monthTotal / monthExpenses.length : 0;

  return (
    <div className="space-y-6">
      {/* Month Navigator & Action Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#293548] bg-[#1D2939] px-2 py-1.5 shadow-[0_2px_8px_rgba(0,0,0,0.18)] sm:justify-start">
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(selectedMonth, -1))}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#AAB8CC] transition-colors hover:bg-[#526579]/35 hover:text-white cursor-pointer"
            aria-label="Mês anterior"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="min-w-[148px] text-center text-sm font-bold text-white sm:text-base">
            {formatMonthLabel(selectedMonth)}
          </span>
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(selectedMonth, 1))}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#AAB8CC] transition-colors hover:bg-[#526579]/35 hover:text-white cursor-pointer"
            aria-label="Próximo mês"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Primary Action Buttons */}
        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center">
          <button
            type="button"
            onClick={onQuickCamera}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#324156] bg-[#1D2939] px-4 py-2.5 text-sm font-bold text-white shadow-[0_2px_8px_rgba(0,0,0,0.18)] transition-colors hover:bg-[#27364B] active:scale-[0.99] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Camera className="h-4 w-4 text-[#5EEAD4]" aria-hidden="true" />
            Tirar foto
          </button>

          <button
            type="button"
            onClick={onOpenRegister}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#526579] px-5 py-2.5 text-sm font-bold text-white shadow-[0_4px_14px_rgba(0,0,0,0.22)] transition-colors hover:bg-[#5E748B] active:scale-[0.99] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4 text-[#5EEAD4]" aria-hidden="true" />
            Registrar gasto
          </button>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {/* Total do mês */}
        <div className="rounded-2xl border border-[#2E3D52] bg-[#1D2939] p-6 shadow-[0_4px_16px_rgba(0,0,0,0.18)]">
          <p className="text-xs font-medium text-[#AAB8CC]">Total gasto no mês</p>
          <p className="mt-2 font-mono text-3xl font-bold tracking-tight text-[#5EEAD4] tabular-nums sm:text-4xl">
            {formatBRL(monthTotal)}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#AAB8CC]">
            <span>{formatMonthLabel(selectedMonth)}</span>
            {monthExpenses.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-white tabular-nums">
                  Média de {formatBRL(averagePerExpense)}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Gastos do dia */}
        <div className="rounded-2xl border border-[#293548] bg-[#1D2939] p-6 shadow-[0_2px_10px_rgba(0,0,0,0.14)]">
          <p className="text-xs font-medium text-[#AAB8CC]">Gastos do dia</p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#5EEAD4] tabular-nums sm:text-3xl">
            {formatBRL(todayTotal)}
          </p>
          <p className="mt-2 text-xs text-[#AAB8CC] tabular-nums">{formatDateBR(todayISO)}</p>
        </div>

        {/* Quantidade de registros */}
        <div className="rounded-2xl border border-[#293548] bg-[#1D2939] p-6 shadow-[0_2px_10px_rgba(0,0,0,0.14)]">
          <p className="text-xs font-medium text-[#AAB8CC]">Registros no mês</p>
          <p className="mt-2 font-mono text-2xl font-bold tracking-tight text-[#5EEAD4] tabular-nums sm:text-3xl">
            {monthExpenses.length}
          </p>
          <p className="mt-2 text-xs text-[#AAB8CC]">
            {monthExpenses.length === 1 ? 'lançamento registrado' : 'lançamentos registrados'}
          </p>
        </div>
      </div>

      {/* Main Content Split: Chart + Recent Expenses */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <CategoryChart
            expenses={monthExpenses}
            onSelectCategory={(cat) => onNavigateHistory(cat)}
          />
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-2xl border border-[#293548] bg-[#1D2939] shadow-[0_2px_10px_rgba(0,0,0,0.14)]">
            <div className="flex items-center justify-between gap-4 border-b border-[#293548] px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-white">Gastos recentes</h2>
                <p className="mt-0.5 text-xs text-[#AAB8CC]">
                  Últimos lançamentos de {formatMonthLabel(selectedMonth)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateHistory()}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#526579]/35 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#526579]/60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ver todos
                <ArrowRight className="h-3.5 w-3.5 text-[#5EEAD4]" />
              </button>
            </div>

            {recentExpenses.length > 0 ? (
              <div className="divide-y divide-[#293548]">
                {recentExpenses.map((expense) => (
                  <ExpenseRow key={expense.id} expense={expense} onSelect={onSelectExpense} />
                ))}
              </div>
            ) : (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-bold text-white">
                  Nenhum gasto em {formatMonthLabel(selectedMonth)}
                </p>
                <p className="mt-1 text-xs text-[#AAB8CC]">
                  Tire uma foto de um cupom fiscal ou recibo para registrar em segundos.
                </p>
                <button
                  type="button"
                  onClick={onQuickCamera}
                  className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#526579] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#5E748B] cursor-pointer"
                >
                  <Camera className="h-4 w-4 text-[#5EEAD4]" />
                  Fotografar primeiro recibo
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
