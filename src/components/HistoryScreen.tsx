import React, {useMemo, useState} from 'react';
import {Download, Plus, Search, X} from 'lucide-react';
import {EXPENSE_CATEGORIES, Expense, ExpenseCategory} from '../types/expense';
import {
  formatBRL,
  formatMonthLabel,
  getCurrentMonthKey,
  getEffectiveMonthKey,
} from '../utils/formatters';
import {ExpenseRow} from './ExpenseRow';
import {ExportCsvModal} from './ExportCsvModal';

interface HistoryScreenProps {
  expenses: Expense[];
  selectedMonth: string;
  selectedCategory: ExpenseCategory | 'ALL' | 'NONE';
  onChangeMonth: (month: string) => void;
  onChangeCategory: (category: ExpenseCategory | 'ALL' | 'NONE') => void;
  onSelectExpense: (expense: Expense) => void;
  onOpenRegister: () => void;
  onNotify?: (message: string) => void;
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  expenses,
  selectedMonth,
  selectedCategory,
  onChangeMonth,
  onChangeCategory,
  onSelectExpense,
  onOpenRegister,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showExportModal, setShowExportModal] = useState(false);

  const availableMonths = useMemo(() => {
    const set = new Set<string>([getCurrentMonthKey()]);
    for (const exp of expenses) {
      set.add(getEffectiveMonthKey(exp.date, exp.createdAt));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [expenses]);

  const hasUncategorized = useMemo(
    () => expenses.some((exp) => !exp.category),
    [expenses],
  );

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return expenses.filter((exp) => {
      if (
        selectedMonth !== 'ALL' &&
        getEffectiveMonthKey(exp.date, exp.createdAt) !== selectedMonth
      ) {
        return false;
      }
      if (selectedCategory === 'NONE') {
        if (exp.category !== '') return false;
      } else if (selectedCategory !== 'ALL' && exp.category !== selectedCategory) {
        return false;
      }
      if (q) {
        const haystack = [
          exp.description,
          exp.merchant,
          exp.category || 'sem categoria',
          exp.amount.toFixed(2).replace('.', ','),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [expenses, selectedMonth, selectedCategory, searchQuery]);

  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((sum, item) => sum + item.amount, 0),
    [filteredExpenses],
  );

  return (
    <div className="space-y-5">
      {/* Title & Summary */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white sm:text-2xl">Histórico de gastos</h1>
          <p className="mt-0.5 text-sm text-[#AAB8CC]">
            Pesquise, filtre por mês ou categoria e toque em um item para editar ou ver o recibo
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
          <div className="text-left tabular-nums sm:text-right">
            <p className="text-xs font-medium text-[#AAB8CC]">
              {filteredExpenses.length}{' '}
              {filteredExpenses.length === 1 ? 'despesa encontrada' : 'despesas encontradas'}
            </p>
            <p className="font-mono text-lg font-bold text-[#5EEAD4]">{formatBRL(filteredTotal)}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowExportModal(true)}
            disabled={expenses.length === 0}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#526579] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#5E748B] disabled:cursor-not-allowed disabled:bg-[#1D2939] disabled:text-[#AAB8CC]/50 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-4 w-4 text-[#5EEAD4]" aria-hidden="true" />
            Exportar despesas
          </button>
        </div>
      </div>

      {/* Search & Month Filter Bar */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="relative sm:col-span-8">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#526579]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por estabelecimento, descrição ou valor..."
            aria-label="Pesquisar despesas"
            className="min-h-[46px] w-full rounded-xl border border-[#2E3B4E] bg-[#F4F6F8] pl-10 pr-10 text-sm text-[#101827] placeholder:text-[#526579] outline-none transition-colors focus:border-[#5EEAD4]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#526579] hover:bg-[#101827]/10 hover:text-[#101827] cursor-pointer"
              aria-label="Limpar pesquisa"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="sm:col-span-4">
          <select
            value={selectedMonth}
            onChange={(e) => onChangeMonth(e.target.value)}
            aria-label="Filtrar por mês"
            className="min-h-[46px] w-full rounded-xl border border-[#2E3B4E] bg-[#F4F6F8] px-3.5 text-sm font-semibold text-[#101827] outline-none transition-colors focus:border-[#5EEAD4] cursor-pointer"
          >
            <option value="ALL">Todos os meses</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Interactive Category Filter Buttons */}
      <div
        className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1"
        role="group"
        aria-label="Filtrar por categoria"
      >
        <button
          type="button"
          onClick={() => onChangeCategory('ALL')}
          className={`min-h-[40px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            selectedCategory === 'ALL'
              ? 'bg-[#526579] text-white ring-1 ring-[#5EEAD4]/70'
              : 'border border-[#293548] bg-[#1D2939] text-[#AAB8CC] hover:border-[#526579] hover:text-white'
          }`}
        >
          Todas
        </button>
        {EXPENSE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => onChangeCategory(cat)}
            className={`min-h-[40px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              selectedCategory === cat
                ? 'bg-[#526579] text-white ring-1 ring-[#5EEAD4]/70'
                : 'border border-[#293548] bg-[#1D2939] text-[#AAB8CC] hover:border-[#526579] hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
        {(hasUncategorized || selectedCategory === 'NONE') && (
          <button
            type="button"
            onClick={() => onChangeCategory('NONE')}
            className={`min-h-[40px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              selectedCategory === 'NONE'
                ? 'bg-[#526579] text-white ring-1 ring-[#5EEAD4]/70'
                : 'border border-[#293548] bg-[#1D2939] text-[#AAB8CC] hover:border-[#526579] hover:text-white'
            }`}
          >
            Sem categoria
          </button>
        )}
      </div>

      {/* Expense List */}
      {filteredExpenses.length > 0 ? (
        <div className="divide-y divide-[#293548] overflow-hidden rounded-2xl border border-[#293548] bg-[#1D2939] shadow-[0_2px_10px_rgba(0,0,0,0.14)]">
          {filteredExpenses.map((expense) => (
            <ExpenseRow key={expense.id} expense={expense} onSelect={onSelectExpense} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#293548] bg-[#1D2939] px-6 py-12 text-center shadow-[0_2px_10px_rgba(0,0,0,0.14)]">
          <p className="text-base font-bold text-white">Nenhuma despesa encontrada</p>
          <p className="mt-1 max-w-sm text-sm text-[#AAB8CC]">
            {expenses.length === 0
              ? 'Você ainda não registrou despesas neste aparelho. Comece tirando uma foto de um comprovante.'
              : 'Tente limpar a pesquisa ou selecionar outro mês e categoria.'}
          </p>
          {expenses.length === 0 ? (
            <button
              type="button"
              onClick={onOpenRegister}
              className="mt-5 inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#526579] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#5E748B] cursor-pointer"
            >
              <Plus className="h-4 w-4 text-[#5EEAD4]" />
              Registrar primeiro gasto
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                onChangeCategory('ALL');
                onChangeMonth('ALL');
              }}
              className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-[#526579] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#5E748B] cursor-pointer"
            >
              Limpar filtros
            </button>
          )}
        </div>
      )}

      {showExportModal && (
        <ExportCsvModal
          expenses={expenses}
          availableMonths={availableMonths}
          initialMonth={selectedMonth}
          onClose={() => setShowExportModal(false)}
          onExported={(filename, count) => {
            setShowExportModal(false);
            onNotify?.(
              `Arquivo ${filename} exportado (${count} ${count === 1 ? 'despesa' : 'despesas'}).`,
            );
          }}
        />
      )}
    </div>
  );
};
