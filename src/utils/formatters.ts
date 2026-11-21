const brlFormatter = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function formatBRL(value: number): string {
  if (!Number.isFinite(value)) return 'R$ 0,00';
  return brlFormatter.format(value);
}

export function formatNumberInputBR(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '';
  return value.toFixed(2).replace('.', ',');
}

export function parseBRLInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('-')) return null;
  const cleaned = trimmed.replace(/[^\d.,]/g, '').trim();
  if (!cleaned) return null;

  // Handle formats like 1.234,56 or 45,90 or 45.90
  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');

  let normalized = cleaned;
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      // 1.234,56 -> remove dots, replace comma with dot
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // 1,234.56 -> remove commas
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (lastComma > -1) {
    normalized = cleaned.replace(',', '.');
  } else if (lastDot > -1) {
    const parts = cleaned.split('.');
    if (parts.length > 2) {
      // Thousands separators without decimal
      normalized = parts.join('');
    } else if (parts[1] && parts[1].length === 3 && parts[0].length >= 1) {
      // e.g. 1.200 (probably 1200 in BR, or 1.200) -> keep only if not 2 decimals
      normalized = parts.join('');
    }
  }

  const num = Number.parseFloat(normalized);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num * 100) / 100;
}

export function getLocalISODateFromTimestamp(ts: number): string {
  const d = new Date(ts);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayISO(): string {
  return getLocalISODateFromTimestamp(Date.now());
}

export function getCurrentMonthKey(): string {
  return getTodayISO().slice(0, 7);
}

export function getMonthKey(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  return isoDate.slice(0, 7);
}

export function getEffectiveLocalDate(isoDate: string, createdAt: number): string {
  if (isoDate && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  return getLocalISODateFromTimestamp(createdAt);
}

export function getEffectiveMonthKey(isoDate: string, createdAt: number): string {
  return getEffectiveLocalDate(isoDate, createdAt).slice(0, 7);
}

export function formatDateBR(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return 'Sem data';
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const monthIdx = Number(monthStr) - 1;
  if (!Number.isFinite(year) || monthIdx < 0 || monthIdx > 11) {
    return monthKey;
  }
  return `${MONTH_NAMES[monthIdx]} ${year}`;
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const date = new Date(Number(yearStr), Number(monthStr) - 1 + delta, 1);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}
