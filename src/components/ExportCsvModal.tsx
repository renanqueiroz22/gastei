import React, {useMemo, useState} from 'react';
import {CheckCircle2, Download, FileSpreadsheet, X} from 'lucide-react';
import {Expense} from '../types/expense';
import {
  buildExpensesCsv,
  CsvExportScope,
  downloadCsvFile,
  filterExpensesForExport,
  getCsvExportFilename,
} from '../utils/csvExport';
import {formatBRL, formatMonthLabel, getCurrentMonthKey} from '../utils/formatters';

interface ExportCsvModalProps {
  expenses: Expense[];
  availableMonths: string[];
  initialMonth: string;
  onClose: () => void;
  onExported: (filename: string, exportedCount: number) => void;
}

export const ExportCsvModal: React.FC<ExportCsvModalProps> = ({
  expenses,
  availableMonths,
  initialMonth,
  onClose,
  onExported,
}) => {
  const defaultMonth =
    initialMonth && initialMonth !== 'ALL'
      ? initialMonth
      : availableMonths[0] ?? getCurrentMonthKey();

  const [scope, setScope] = useState<CsvExportScope>('month');
  const [targetMonth, setTargetMonth] = useState<string>(defaultMonth);

  const monthExpenses = useMemo(
    () => filterExpensesForExport(expenses, 'month', targetMonth),
    [expenses, targetMonth],
  );

  const activeExpenses = scope === 'all' ? expenses : monthExpenses;
  const activeTotal = useMemo(
    () => activeExpenses.reduce((sum, item) => sum + item.amount, 0),
    [activeExpenses],
  );
  const monthTotal = useMemo(
    () => monthExpenses.reduce((sum, item) => sum + item.amount, 0),
    [monthExpenses],
  );
  const allTotal = useMemo(
    () => expenses.reduce((sum, item) => sum + item.amount, 0),
    [expenses],
  );

  const filename = getCsvExportFilename(scope, targetMonth);

  const handleDownload = () => {
    if (activeExpenses.length === 0) return;
    const csv = buildExpensesCsv(activeExpenses);
    downloadCsvFile(csv, filename);
    onExported(filename, activeExpenses.length);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#101827]/75 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-csv-title"
    >
      <div
        className="w-full max-w-md rounded-t-3xl border border-[#293548] bg-[#1D2939] p-5 shadow-2xl sm:rounded-3xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#526579]/50 sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#101827] text-[#5EEAD4]">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="export-csv-title" className="text-lg font-bold text-white">
                Exportar despesas (CSV)
              </h2>
              <p className="text-xs text-[#AAB8CC]">
                Compatível com Excel e Google Planilhas, mesmo offline.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#AAB8CC] hover:bg-[#526579]/40 hover:text-white cursor-pointer"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {/* Option 1: Selected Month */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => setScope('month')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setScope('month');
              }
            }}
            className={`w-full rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
              scope === 'month'
                ? 'border-[#5EEAD4] bg-[#101827]/75'
                : 'border-[#293548] bg-[#101827]/35 hover:bg-[#101827]/55'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-white">Apenas o mês selecionado</p>
                <p className="mt-0.5 text-xs text-[#AAB8CC]">
                  {monthExpenses.length}{' '}
                  {monthExpenses.length === 1 ? 'despesa' : 'despesas'} ·{' '}
                  <span className="font-mono font-semibold text-[#5EEAD4]">
                    {formatBRL(monthTotal)}
                  </span>
                </p>
              </div>
              {scope === 'month' && (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#5EEAD4]" aria-hidden="true" />
              )}
            </div>

            <div className="mt-3" onClick={(e) => e.stopPropagation()}>
              <label htmlFor="export-month-select" className="sr-only">
                Selecionar mês para exportar
              </label>
              <select
                id="export-month-select"
                value={targetMonth}
                onChange={(e) => {
                  setTargetMonth(e.target.value);
                  setScope('month');
                }}
                className="min-h-[42px] w-full rounded-xl border border-[#2E3B4E] bg-[#F4F6F8] px-3 text-xs font-semibold text-[#101827] outline-none focus:border-[#5EEAD4] cursor-pointer"
              >
                {availableMonths.map((month) => (
                  <option key={month} value={month}>
                    {formatMonthLabel(month)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Option 2: All Expenses */}
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`flex w-full items-start justify-between gap-3 rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
              scope === 'all'
                ? 'border-[#5EEAD4] bg-[#101827]/75'
                : 'border-[#293548] bg-[#101827]/35 hover:bg-[#101827]/55'
            }`}
          >
            <div>
              <p className="text-sm font-bold text-white">Todas as despesas</p>
              <p className="mt-0.5 text-xs text-[#AAB8CC]">
                {expenses.length} {expenses.length === 1 ? 'despesa' : 'despesas'} no total ·{' '}
                <span className="font-mono font-semibold text-[#5EEAD4]">
                  {formatBRL(allTotal)}
                </span>
              </p>
            </div>
            {scope === 'all' && (
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[#5EEAD4]" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* File Preview & Safety Notice */}
        <div className="mt-4 rounded-xl border border-[#293548] bg-[#101827]/60 px-3.5 py-3 text-xs text-[#AAB8CC]">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-[#AAB8CC]">Arquivo:</span>
            <span className="truncate font-mono font-semibold text-[#5EEAD4]">{filename}</span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[#AAB8CC]">
            Inclui valor, data, estabelecimento, descrição e categoria (UTF-8, separador `;`). Os
            dados salvos no aplicativo permanecem intactos.
          </p>
        </div>

        {activeExpenses.length === 0 && (
          <p className="mt-3 text-xs font-medium text-amber-300">
            Não há despesas neste período para exportar. Escolha outro mês ou selecione todas as
            despesas.
          </p>
        )}

        <div className="mt-5 flex items-center gap-3 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[46px] flex-1 rounded-xl border border-[#344256] bg-[#101827] px-4 py-2.5 text-sm font-semibold text-[#AAB8CC] hover:bg-[#27364B] hover:text-white cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={activeExpenses.length === 0}
            className="inline-flex min-h-[46px] flex-[1.5] items-center justify-center gap-2 rounded-xl bg-[#526579] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#5E748B] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-4 w-4 text-[#5EEAD4]" aria-hidden="true" />
            Baixar CSV ({formatBRL(activeTotal)})
          </button>
        </div>
      </div>
    </div>
  );
};
