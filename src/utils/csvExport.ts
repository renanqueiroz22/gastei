import {Expense} from '../types/expense';
import {getCurrentMonthKey, getEffectiveMonthKey} from './formatters';

export type CsvExportScope = 'month' | 'all';

const CSV_DELIMITER = ';';
const UTF8_BOM = '\uFEFF';
const CSV_HEADERS = ['Valor (R$)', 'Data', 'Estabelecimento', 'Descrição', 'Categoria'];

export function formatExpenseAmountForCsv(amount: number): string {
  if (!Number.isFinite(amount)) return '0,00';
  return amount.toFixed(2).replace('.', ',');
}

export function formatExpenseDateForCsv(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

export function escapeCsvCell(rawValue: string, protectFormula = true): string {
  const normalized = rawValue.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const safeValue =
    protectFormula && /^[=+\-@\t]/.test(normalized) ? `'${normalized}` : normalized;

  if (
    safeValue.includes(CSV_DELIMITER) ||
    safeValue.includes('"') ||
    safeValue.includes('\n')
  ) {
    return `"${safeValue.replace(/"/g, '""')}"`;
  }

  return safeValue;
}

export function filterExpensesForExport(
  expenses: readonly Expense[],
  scope: CsvExportScope,
  monthKey?: string,
): Expense[] {
  if (scope === 'all') {
    return [...expenses];
  }
  const targetMonth = monthKey && /^\d{4}-\d{2}$/.test(monthKey) ? monthKey : getCurrentMonthKey();
  return expenses.filter(
    (expense) => getEffectiveMonthKey(expense.date, expense.createdAt) === targetMonth,
  );
}

export function getCsvExportFilename(scope: CsvExportScope, monthKey?: string): string {
  const validMonth =
    monthKey && /^\d{4}-\d{2}$/.test(monthKey) ? monthKey : getCurrentMonthKey();

  if (scope === 'all') {
    return `Gastei_Despesas_Todas_${getCurrentMonthKey()}.csv`;
  }
  return `Gastei_Despesas_${validMonth}.csv`;
}

export function buildExpensesCsv(expenses: readonly Expense[]): string {
  const headerLine = CSV_HEADERS.map((header) => escapeCsvCell(header, false)).join(
    CSV_DELIMITER,
  );

  const rows = expenses.map((expense) => {
    const cells = [
      escapeCsvCell(formatExpenseAmountForCsv(expense.amount), false),
      escapeCsvCell(formatExpenseDateForCsv(expense.date), false),
      escapeCsvCell(expense.merchant ?? ''),
      escapeCsvCell(expense.description ?? ''),
      escapeCsvCell(expense.category ?? ''),
    ];
    return cells.join(CSV_DELIMITER);
  });

  return `${UTF8_BOM}${[headerLine, ...rows].join('\r\n')}\r\n`;
}

export function downloadCsvFile(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
