import React, {useRef, useState} from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Maximize2,
  Trash2,
  X,
} from 'lucide-react';
import {useBlobUrl} from '../hooks/useBlobUrl';
import {EXPENSE_CATEGORIES, ExpenseCategory, ExpenseDraft} from '../types/expense';
import {formatBRL, formatDateBR, formatNumberInputBR, getTodayISO, parseBRLInput} from '../utils/formatters';
import {CategoryIcon} from './CategoryIcon';

interface ExpenseReviewScreenProps {
  draft: ExpenseDraft;
  isEditing?: boolean;
  onConfirmSave: (data: {
    id?: string;
    amount: number;
    date: string;
    merchant: string;
    description: string;
    category: ExpenseCategory | '';
    receiptBlob?: Blob;
    ocrRawText?: string;
  }) => Promise<void>;
  onCancel: () => void;
  onRetakePhoto?: () => void;
  onReplacePhotoFile?: (file: File) => void;
}

export const ExpenseReviewScreen: React.FC<ExpenseReviewScreenProps> = ({
  draft,
  isEditing = false,
  onConfirmSave,
  onCancel,
  onRetakePhoto,
  onReplacePhotoFile,
}) => {
  const [amountInput, setAmountInput] = useState<string>(() =>
    draft.amount !== null ? formatNumberInputBR(draft.amount) : '',
  );
  const [dateInput, setDateInput] = useState<string>(draft.date || '');
  const [merchantInput, setMerchantInput] = useState<string>(draft.merchant || '');
  const [descriptionInput, setDescriptionInput] = useState<string>(draft.description || '');
  const [categoryInput, setCategoryInput] = useState<ExpenseCategory | ''>(draft.category || '');
  const [receiptBlob, setReceiptBlob] = useState<Blob | undefined>(draft.receiptBlob);

  const [showZoom, setShowZoom] = useState(false);
  const [showRawOcr, setShowRawOcr] = useState(false);
  const [errors, setErrors] = useState<{amount?: string}>({});
  const [isSaving, setIsSaving] = useState(false);

  const replaceFileInputRef = useRef<HTMLInputElement | null>(null);
  const receiptUrl = useBlobUrl(receiptBlob);

  const detectedCount = draft.detectedFields
    ? Object.values(draft.detectedFields).filter(Boolean).length
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseBRLInput(amountInput);

    if (parsedAmount === null || parsedAmount <= 0) {
      setErrors({amount: 'Informe o valor da despesa (R$) para salvar.'});
      return;
    }

    setErrors({});
    setIsSaving(true);
    try {
      await onConfirmSave({
        id: draft.id,
        amount: parsedAmount,
        date: /^\d{4}-\d{2}-\d{2}$/.test(dateInput) ? dateInput : '',
        merchant: merchantInput.trim(),
        description: descriptionInput.trim(),
        category: categoryInput,
        receiptBlob,
        ocrRawText: draft.ocrRawText,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (onReplacePhotoFile) {
        onReplacePhotoFile(file);
      } else {
        setReceiptBlob(file);
      }
    }
    e.target.value = '';
  };

  return (
    <div className="mx-auto w-full max-w-5xl pb-28 sm:pb-10">
      {/* Header */}
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white sm:text-2xl">
            {isEditing ? 'Editar despesa' : 'Conferir despesa'}
          </h1>
          <p className="mt-0.5 text-sm text-[#AAB8CC]">
            {isEditing
              ? 'Altere os dados abaixo e salve as modificações.'
              : 'Confira ou edite os dados antes de confirmar e salvar.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#293548] bg-[#1D2939] text-white shadow-xs hover:bg-[#526579] cursor-pointer"
          aria-label="Cancelar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* OCR Feedback Notice (only when coming from OCR) */}
      {draft.fromOcr && (
        <div
          className={`mb-6 flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm ${
            detectedCount > 0
              ? 'border-[#5EEAD4]/40 bg-[#1D2939] text-white shadow-[0_4px_14px_rgba(0,0,0,0.18)]'
              : 'border-amber-400/40 bg-amber-950/60 text-amber-100'
          }`}
        >
          <AlertCircle
            className={`mt-0.5 h-5 w-5 shrink-0 ${
              detectedCount > 0 ? 'text-[#5EEAD4]' : 'text-amber-300'
            }`}
            aria-hidden="true"
          />
          <div>
            {detectedCount > 0 ? (
              <>
                <p className="font-semibold text-white">Leitura automática concluída</p>
                <p className="mt-0.5 text-xs leading-relaxed text-[#AAB8CC]">
                  Verifique se os campos identificados estão corretos. Apenas o valor é obrigatório;
                  os demais campos são opcionais.
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold text-white">
                  Não foi possível ler o texto deste comprovante
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-amber-100/90">
                  A foto do comprovante foi mantida abaixo. Informe ao menos o valor (os demais
                  campos são opcionais) e clique em Confirmar e salvar.
                </p>
              </>
            )}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Photo Column */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-[#293548] bg-[#1D2939] p-5 shadow-[0_2px_10px_rgba(0,0,0,0.14)]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-white">Foto do comprovante</span>
              {receiptUrl && (
                <button
                  type="button"
                  onClick={() => setShowZoom(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#526579]/40 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#526579] cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5 text-[#5EEAD4]" />
                  Ampliar
                </button>
              )}
            </div>

            {receiptUrl ? (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => setShowZoom(true)}
                  className="group relative block w-full overflow-hidden rounded-xl border border-[#2E3B4E] bg-[#101827] cursor-zoom-in"
                >
                  <img
                    src={receiptUrl}
                    alt="Foto do comprovante"
                    className="max-h-72 w-full object-contain lg:max-h-96"
                  />
                </button>
                <div className="mt-3 flex flex-wrap gap-2">
                  {onRetakePhoto && (
                    <button
                      type="button"
                      onClick={onRetakePhoto}
                      className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#526579] px-3 py-2 text-xs font-semibold text-white hover:bg-[#5E748B] cursor-pointer whitespace-nowrap"
                    >
                      <Camera className="h-4 w-4 text-[#5EEAD4]" />
                      Tirar outra
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => replaceFileInputRef.current?.click()}
                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#526579] px-3 py-2 text-xs font-semibold text-white hover:bg-[#5E748B] cursor-pointer whitespace-nowrap"
                  >
                    <ImagePlus className="h-4 w-4 text-white" />
                    Trocar foto
                  </button>
                  <button
                    type="button"
                    onClick={() => setReceiptBlob(undefined)}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-rose-500/35 bg-[#101827] px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-950/60 cursor-pointer"
                    aria-label="Remover foto"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#344256] bg-[#101827]/70 px-4 py-8 text-center">
                <p className="text-xs font-medium text-[#AAB8CC]">Nenhum comprovante anexado</p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  {onRetakePhoto && (
                    <button
                      type="button"
                      onClick={onRetakePhoto}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#526579] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#5E748B] cursor-pointer"
                    >
                      <Camera className="h-4 w-4 text-[#5EEAD4]" />
                      Tirar foto
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => replaceFileInputRef.current?.click()}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#526579] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#5E748B] cursor-pointer"
                  >
                    <ImagePlus className="h-4 w-4 text-white" />
                    Escolher da galeria
                  </button>
                </div>
              </div>
            )}

            {(draft.ocrDiagnostics || draft.ocrRawText) && (
              <div className="mt-4 border-t border-[#293548] pt-3">
                <button
                  type="button"
                  onClick={() => setShowRawOcr((v) => !v)}
                  className="flex w-full items-center justify-between text-xs font-semibold text-[#AAB8CC] hover:text-white cursor-pointer"
                >
                  <span>Diagnóstico da leitura OCR</span>
                  {showRawOcr ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
                {showRawOcr && (
                  <div className="mt-3 space-y-3 text-[11px] text-[#AAB8CC]">
                    {draft.ocrDiagnostics && (
                      <>
                        <div className="rounded-xl border border-[#293548] bg-[#101827] p-3">
                          <p className="font-semibold text-white">Estratégia utilizada</p>
                          <p className="mt-0.5 text-[#AAB8CC]">
                            {draft.ocrDiagnostics.strategyUsed} ({draft.ocrDiagnostics.attemptsCount}{' '}
                            {draft.ocrDiagnostics.attemptsCount === 1 ? 'tentativa' : 'tentativas'})
                          </p>
                        </div>

                        <div className="rounded-xl border border-[#293548] bg-[#101827] p-3">
                          <p className="font-semibold text-white">Valores extraídos por campo</p>
                          <dl className="mt-1.5 space-y-1 font-mono">
                            <div className="flex justify-between gap-2">
                              <dt className="text-[#AAB8CC]">Valor:</dt>
                              <dd className="text-right font-semibold text-[#5EEAD4]">
                                {draft.ocrDiagnostics.extracted.amount !== null
                                  ? formatBRL(draft.ocrDiagnostics.extracted.amount)
                                  : 'não identificado'}
                              </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                              <dt className="text-[#AAB8CC]">Data:</dt>
                              <dd className="text-right font-semibold text-white">
                                {draft.ocrDiagnostics.extracted.date
                                  ? formatDateBR(draft.ocrDiagnostics.extracted.date)
                                  : 'não identificada'}
                              </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                              <dt className="text-[#AAB8CC]">Estabelecimento:</dt>
                              <dd className="truncate text-right font-semibold text-white">
                                {draft.ocrDiagnostics.extracted.merchant || 'não identificado'}
                              </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                              <dt className="text-[#AAB8CC]">Descrição:</dt>
                              <dd className="truncate text-right font-semibold text-white">
                                {draft.ocrDiagnostics.extracted.description || 'não identificada'}
                              </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                              <dt className="text-[#AAB8CC]">Categoria:</dt>
                              <dd className="text-right font-semibold text-white">
                                {draft.ocrDiagnostics.extracted.category || 'não identificada'}
                              </dd>
                            </div>
                          </dl>
                        </div>

                        <div>
                          <p className="mb-1 font-semibold text-white">Texto normalizado</p>
                          <pre className="max-h-36 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#293548] bg-[#101827] p-3 font-mono text-[11px] leading-relaxed text-[#AAB8CC]">
                            {draft.ocrDiagnostics.normalizedText || '(vazio)'}
                          </pre>
                        </div>
                      </>
                    )}

                    <div>
                      <p className="mb-1 font-semibold text-white">Texto bruto reconhecido</p>
                      <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#293548] bg-[#101827] p-3 font-mono text-[11px] leading-relaxed text-[#AAB8CC]">
                        {draft.ocrDiagnostics?.rawText || draft.ocrRawText || '(vazio)'}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Form Column */}
        <div className="lg:col-span-7">
          <div className="overflow-hidden rounded-2xl border border-[#293548] bg-[#1D2939] shadow-[0_2px_10px_rgba(0,0,0,0.14)]">
            {/* Highlighted Amount Hero Block */}
            <div className="border-b border-[#293548] bg-[#101827]/65 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="expense-amount" className="text-sm font-bold text-white">
                  Valor (R$) <span className="text-[#5EEAD4]">*</span>
                </label>
                <span className="text-[11px] font-semibold text-[#5EEAD4]">Obrigatório</span>
              </div>
              <div className="relative mt-2.5">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-mono text-base font-bold text-[#5EEAD4]">
                  R$
                </span>
                <input
                  id="expense-amount"
                  type="text"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={amountInput}
                  onChange={(e) => {
                    setAmountInput(e.target.value);
                    if (errors.amount) setErrors({});
                  }}
                  className={`min-h-[58px] w-full rounded-xl border bg-[#101827] pl-12 pr-4 font-mono text-2xl font-bold text-[#5EEAD4] placeholder:text-[#526579] tabular-nums outline-none transition-colors sm:text-3xl ${
                    errors.amount
                      ? 'border-rose-400 focus:border-rose-300'
                      : 'border-[#2E3B4E] focus:border-[#5EEAD4]'
                  }`}
                />
              </div>
              {errors.amount && (
                <p className="mt-2 text-xs font-medium text-rose-300">{errors.amount}</p>
              )}
            </div>

            {/* Optional Editable Fields */}
            <div className="space-y-5 p-5 sm:p-6">
              {/* Data da compra */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="expense-date" className="text-sm font-semibold text-white">
                    Data da compra
                  </label>
                  {!dateInput ? (
                    <button
                      type="button"
                      onClick={() => setDateInput(getTodayISO())}
                      className="text-[11px] font-semibold text-[#5EEAD4] hover:underline cursor-pointer"
                    >
                      Opcional · Usar hoje
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDateInput('')}
                      className="text-[11px] font-medium text-[#AAB8CC] hover:text-white cursor-pointer"
                    >
                      Limpar data
                    </button>
                  )}
                </div>
                <input
                  id="expense-date"
                  type="date"
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                  className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#2E3B4E] bg-[#F4F6F8] px-3.5 text-sm font-semibold text-[#101827] tabular-nums outline-none transition-colors focus:border-[#5EEAD4]"
                />
              </div>

              {/* Estabelecimento */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="expense-merchant"
                    className="text-sm font-semibold text-white"
                  >
                    Estabelecimento / Fornecedor
                  </label>
                  <span className="text-[11px] font-medium text-[#AAB8CC]">Opcional</span>
                </div>
                <input
                  id="expense-merchant"
                  type="text"
                  placeholder="Ex.: Atacadão, Posto Shell, Padaria Central"
                  value={merchantInput}
                  onChange={(e) => setMerchantInput(e.target.value)}
                  className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#2E3B4E] bg-[#F4F6F8] px-3.5 text-sm text-[#101827] placeholder:text-[#526579] outline-none transition-colors focus:border-[#5EEAD4]"
                />
              </div>

              {/* Descrição */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="expense-description"
                    className="text-sm font-semibold text-white"
                  >
                    Descrição da despesa
                  </label>
                  <span className="text-[11px] font-medium text-[#AAB8CC]">Opcional</span>
                </div>
                <input
                  id="expense-description"
                  type="text"
                  placeholder="Ex.: Compra de embalagens, almoço equipe, diesel entrega"
                  value={descriptionInput}
                  onChange={(e) => setDescriptionInput(e.target.value)}
                  className="mt-1.5 min-h-[46px] w-full rounded-xl border border-[#2E3B4E] bg-[#F4F6F8] px-3.5 text-sm text-[#101827] placeholder:text-[#526579] outline-none transition-colors focus:border-[#5EEAD4]"
                />
              </div>

              {/* Categoria */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">Categoria</span>
                  <span className="text-[11px] font-medium text-[#AAB8CC]">Opcional</span>
                </div>

                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {EXPENSE_CATEGORIES.map((cat) => {
                    const selected = categoryInput === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryInput((prev) => (prev === cat ? '' : cat))}
                        className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#5EEAD4] bg-[#526579] text-white shadow-xs'
                            : 'border-[#293548] bg-[#101827]/55 text-[#AAB8CC] hover:border-[#526579] hover:text-white'
                        }`}
                      >
                        <CategoryIcon category={cat} size="sm" />
                        <span className="truncate">{cat}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Desktop Action Buttons */}
              <div className="hidden items-center justify-end gap-3 border-t border-[#293548] pt-5 sm:flex">
                <button
                  type="button"
                  onClick={onCancel}
                  disabled={isSaving}
                  className="min-h-[46px] rounded-xl border border-[#344256] bg-[#101827] px-6 py-2.5 text-sm font-semibold text-[#AAB8CC] transition-colors hover:bg-[#27364B] hover:text-white cursor-pointer whitespace-nowrap"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#526579] px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#5E748B] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  <Check className="h-4 w-4 text-[#5EEAD4]" />
                  {isSaving ? 'Salvando...' : 'Confirmar e salvar'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Sticky Action Bar */}
        <div className="fixed bottom-0 left-0 right-0 z-30 flex items-center gap-3 border-t border-[#293548] bg-[#101827]/95 p-3 pb-safe backdrop-blur-md sm:hidden">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="min-h-[48px] flex-1 rounded-xl border border-[#344256] bg-[#1D2939] px-4 py-2.5 text-sm font-semibold text-[#AAB8CC] active:bg-[#27364B] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex min-h-[48px] flex-[1.6] items-center justify-center gap-2 rounded-xl bg-[#526579] px-4 py-2.5 text-sm font-bold text-white shadow-sm active:bg-[#5E748B] disabled:opacity-60 cursor-pointer"
          >
            <Check className="h-4 w-4 text-[#5EEAD4]" />
            {isSaving ? 'Salvando...' : 'Confirmar e salvar'}
          </button>
        </div>
      </form>

      {/* Hidden input to replace photo */}
      <input
        ref={replaceFileInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoFileChange}
        className="hidden"
      />

      {/* Fullscreen Zoom Modal for Receipt */}
      {showZoom && receiptUrl && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#101827]/95 p-4"
          onClick={() => setShowZoom(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Foto ampliada do comprovante"
        >
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowZoom(false)}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#526579] text-white hover:bg-[#5E748B] cursor-pointer"
              aria-label="Fechar ampliação"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex flex-1 items-center justify-center overflow-auto py-2">
            <img
              src={receiptUrl}
              alt="Comprovante ampliado"
              className="max-h-full max-w-full rounded-lg object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </div>
  );
};
