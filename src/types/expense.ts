export const EXPENSE_CATEGORIES = [
  'Alimentação',
  'Mercadorias',
  'Fornecedores',
  'Transporte',
  'Combustível',
  'Aluguel',
  'Energia',
  'Água',
  'Funcionários',
  'Manutenção',
  'Outros',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface Expense {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD ou '' quando não informada
  merchant: string;
  description: string;
  category: ExpenseCategory | '';
  receiptBlob?: Blob;
  ocrRawText?: string;
  createdAt: number;
  updatedAt: number;
}

export interface OcrDiagnostics {
  rawText: string;
  normalizedText: string;
  strategyUsed: string;
  attemptsCount: number;
  extracted: {
    amount: number | null;
    date: string | null;
    merchant: string;
    description: string;
    category: ExpenseCategory | '';
  };
}

export interface ExpenseDraft {
  id?: string;
  amount: number | null;
  date: string;
  merchant: string;
  description: string;
  category: ExpenseCategory | '';
  receiptBlob?: Blob;
  ocrRawText?: string;
  ocrDiagnostics?: OcrDiagnostics;
  fromOcr?: boolean;
  detectedFields?: {
    amount: boolean;
    date: boolean;
    merchant: boolean;
    description: boolean;
    category: boolean;
  };
}

export interface OcrExtractionResult {
  amount: number | null;
  date: string | null;
  merchant: string;
  description: string;
  category: ExpenseCategory | '';
  rawText: string;
  normalizedText: string;
}

export interface CategoryStyleMeta {
  color: string;
  bgTint: string;
  textTint: string;
}

export const CATEGORY_STYLES: Record<ExpenseCategory, CategoryStyleMeta> = {
  Alimentação: {
    color: '#5EEAD4',
    bgTint: 'bg-[#5EEAD4]/15 text-[#5EEAD4]',
    textTint: 'text-[#5EEAD4]',
  },
  Mercadorias: {
    color: '#38BDF8',
    bgTint: 'bg-sky-400/15 text-sky-300',
    textTint: 'text-sky-300',
  },
  Fornecedores: {
    color: '#60A5FA',
    bgTint: 'bg-blue-400/15 text-blue-300',
    textTint: 'text-blue-300',
  },
  Transporte: {
    color: '#818CF8',
    bgTint: 'bg-indigo-400/15 text-indigo-300',
    textTint: 'text-indigo-300',
  },
  Combustível: {
    color: '#FBBF24',
    bgTint: 'bg-amber-400/15 text-amber-300',
    textTint: 'text-amber-300',
  },
  Aluguel: {
    color: '#A78BFA',
    bgTint: 'bg-violet-400/15 text-violet-300',
    textTint: 'text-violet-300',
  },
  Energia: {
    color: '#FACC15',
    bgTint: 'bg-yellow-400/15 text-yellow-300',
    textTint: 'text-yellow-300',
  },
  Água: {
    color: '#22D3EE',
    bgTint: 'bg-cyan-400/15 text-cyan-300',
    textTint: 'text-cyan-300',
  },
  Funcionários: {
    color: '#F472B6',
    bgTint: 'bg-pink-400/15 text-pink-300',
    textTint: 'text-pink-300',
  },
  Manutenção: {
    color: '#FB923C',
    bgTint: 'bg-orange-400/15 text-orange-300',
    textTint: 'text-orange-300',
  },
  Outros: {
    color: '#94A3B8',
    bgTint: 'bg-[#526579]/35 text-[#AAB8CC]',
    textTint: 'text-[#AAB8CC]',
  },
};
