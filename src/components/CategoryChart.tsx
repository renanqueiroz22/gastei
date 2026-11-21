import React, {useMemo} from 'react';
import {CATEGORY_STYLES, Expense, ExpenseCategory} from '../types/expense';
import {formatBRL} from '../utils/formatters';

interface CategoryChartProps {
  expenses: Expense[];
  onSelectCategory?: (category: ExpenseCategory | 'NONE') => void;
}

interface CategoryDatum {
  key: ExpenseCategory | 'NONE';
  label: string;
  total: number;
  count: number;
  percent: number;
  color: string;
}

export const CategoryChart: React.FC<CategoryChartProps> = ({expenses, onSelectCategory}) => {
  const {items, grandTotal} = useMemo(() => {
    const map = new Map<ExpenseCategory | 'NONE', {total: number; count: number}>();
    let sum = 0;

    for (const exp of expenses) {
      sum += exp.amount;
      const key: ExpenseCategory | 'NONE' = exp.category || 'NONE';
      const prev = map.get(key) ?? {total: 0, count: 0};
      map.set(key, {total: prev.total + exp.amount, count: prev.count + 1});
    }

    const list: CategoryDatum[] = Array.from(map.entries())
      .map(([key, data]) => ({
        key,
        label: key === 'NONE' ? 'Sem categoria' : key,
        total: data.total,
        count: data.count,
        percent: sum > 0 ? (data.total / sum) * 100 : 0,
        color: key === 'NONE' ? '#94A3B8' : (CATEGORY_STYLES[key]?.color ?? '#475569'),
      }))
      .sort((a, b) => b.total - a.total);

    return {items: list, grandTotal: sum};
  }, [expenses]);

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-[#293548] bg-[#1D2939] px-6 py-12 text-center shadow-[0_2px_10px_rgba(0,0,0,0.14)]">
        <p className="text-sm font-bold text-white">Nenhuma despesa neste mês</p>
        <p className="mt-1 max-w-xs text-xs text-[#AAB8CC]">
          Quando você registrar seus gastos, o gráfico por categoria aparecerá aqui automaticamente.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#293548] bg-[#1D2939] p-5 shadow-[0_2px_10px_rgba(0,0,0,0.14)] sm:p-6">
      <div className="flex items-baseline justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-white">Gastos por categoria</h2>
          <p className="mt-0.5 text-xs text-[#AAB8CC]">
            Toque em uma categoria para filtrar no histórico
          </p>
        </div>
        <span className="font-mono text-sm font-bold text-[#5EEAD4] tabular-nums whitespace-nowrap">
          {formatBRL(grandTotal)}
        </span>
      </div>

      {/* Stacked proportional bar */}
      <div
        className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-[#101827]"
        aria-label="Distribuição proporcional dos gastos por categoria"
      >
        {items.map((item) => (
          <div
            key={item.key}
            style={{
              width: `${Math.max(item.percent, 2)}%`,
              backgroundColor: item.color,
            }}
            className="h-full border-r border-[#1D2939] last:border-r-0 transition-all duration-200"
            title={`${item.label}: ${formatBRL(item.total)} (${item.percent.toFixed(0)}%)`}
          />
        ))}
      </div>

      {/* Category breakdown list */}
      <div className="mt-5 space-y-2">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => onSelectCategory?.(item.key)}
            className="group flex w-full min-h-[44px] flex-col gap-1.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[#101827]/60 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{backgroundColor: item.color}}
                  aria-hidden="true"
                />
                <span className="truncate text-sm font-semibold text-white group-hover:text-[#5EEAD4]">
                  {item.label}
                </span>
                <span className="text-xs text-[#AAB8CC] tabular-nums">
                  {item.count} {item.count === 1 ? 'gasto' : 'gastos'}
                </span>
              </div>
              <div className="flex shrink-0 items-baseline gap-2.5 tabular-nums">
                <span className="text-xs font-medium text-[#AAB8CC]">
                  {item.percent.toFixed(0)}%
                </span>
                <span className="font-mono text-sm font-bold text-[#5EEAD4]">
                  {formatBRL(item.total)}
                </span>
              </div>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#101827]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(item.percent, 3)}%`,
                  backgroundColor: item.color,
                }}
              />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
