import React from 'react';
import {Camera, ChevronRight} from 'lucide-react';
import {useBlobUrl} from '../hooks/useBlobUrl';
import {Expense} from '../types/expense';
import {formatBRL, formatDateBR} from '../utils/formatters';
import {CategoryIcon} from './CategoryIcon';

interface ExpenseRowProps {
  expense: Expense;
  onSelect: (expense: Expense) => void;
}

export const ExpenseRow: React.FC<ExpenseRowProps> = ({expense, onSelect}) => {
  const thumbUrl = useBlobUrl(expense.receiptBlob);

  const primaryTitle =
    expense.description || expense.merchant || expense.category || 'Despesa registrada';
  const metaParts = [expense.category || 'Sem categoria', formatDateBR(expense.date)];
  if (expense.merchant && expense.merchant !== primaryTitle) {
    metaParts.push(expense.merchant);
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(expense)}
      className="flex min-h-[68px] w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-[#101827]/50 active:bg-[#101827]/75 sm:px-5 cursor-pointer"
    >
      <CategoryIcon category={expense.category} />

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">{primaryTitle}</p>
        <p className="mt-0.5 truncate text-xs text-[#AAB8CC]">{metaParts.join(' · ')}</p>
      </div>

      {thumbUrl ? (
        <div
          className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[#2E3B4E] bg-[#101827]"
          title="Comprovante anexado"
        >
          <img
            src={thumbUrl}
            alt="Miniatura do comprovante"
            className="h-full w-full object-cover"
          />
        </div>
      ) : (
        expense.receiptBlob && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#101827] text-[#AAB8CC]">
            <Camera className="h-4 w-4" aria-hidden="true" />
          </span>
        )
      )}

      <div className="flex shrink-0 items-center gap-1.5">
        <span className="font-mono text-sm font-bold text-[#5EEAD4] tabular-nums">
          {formatBRL(expense.amount)}
        </span>
        <ChevronRight className="h-4 w-4 text-[#AAB8CC]" aria-hidden="true" />
      </div>
    </button>
  );
};
