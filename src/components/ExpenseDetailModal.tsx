import React, {useState} from 'react';
import {Edit3, Maximize2, Trash2, X} from 'lucide-react';
import {useBlobUrl} from '../hooks/useBlobUrl';
import {Expense} from '../types/expense';
import {formatBRL, formatDateBR} from '../utils/formatters';
import {CategoryIcon} from './CategoryIcon';

interface ExpenseDetailModalProps {
  expense: Expense | null;
  onClose: () => void;
  onEdit: (expense: Expense) => void;
  onDelete: (id: string) => Promise<void>;
}

export const ExpenseDetailModal: React.FC<ExpenseDetailModalProps> = ({
  expense,
  onClose,
  onEdit,
  onDelete,
}) => {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showFullscreenPhoto, setShowFullscreenPhoto] = useState(false);

  const receiptUrl = useBlobUrl(expense?.receiptBlob);

  if (!expense) return null;

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    try {
      await onDelete(expense.id);
      setConfirmingDelete(false);
      onClose();
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end justify-center bg-[#101827]/75 backdrop-blur-xs sm:items-center sm:p-4"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-modal-title"
      >
        <div
          className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[#293548] bg-[#1D2939] p-5 pb-safe shadow-2xl sm:rounded-3xl sm:p-6"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#526579]/50 sm:hidden" />

          {/* Header */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <CategoryIcon category={expense.category} />
              <div>
                <p className="text-xs font-medium text-[#AAB8CC]">
                  {expense.category || 'Sem categoria'} · {formatDateBR(expense.date)}
                </p>
                <h2 id="detail-modal-title" className="text-lg font-bold text-white">
                  {expense.description || expense.merchant || expense.category || 'Despesa registrada'}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#AAB8CC] hover:bg-[#526579]/40 hover:text-white cursor-pointer"
              aria-label="Fechar detalhes"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Value Highlight */}
          <div className="mt-5 rounded-2xl border border-[#293548] bg-[#101827] px-5 py-4">
            <span className="text-xs font-medium text-[#AAB8CC]">Valor pago</span>
            <p className="mt-1 font-mono text-2xl font-bold text-[#5EEAD4] tabular-nums sm:text-3xl">
              {formatBRL(expense.amount)}
            </p>
          </div>

          {/* Structured Info */}
          <dl className="mt-4 divide-y divide-[#293548] rounded-2xl border border-[#293548] bg-[#101827]/60 px-4">
            <div className="flex items-center justify-between gap-4 py-3 text-sm">
              <dt className="text-[#AAB8CC]">Data</dt>
              <dd className="font-mono font-semibold text-white tabular-nums">
                {formatDateBR(expense.date)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3 text-sm">
              <dt className="text-[#AAB8CC]">Categoria</dt>
              <dd className="font-semibold text-white">
                {expense.category || 'Sem categoria'}
              </dd>
            </div>
            {expense.merchant && (
              <div className="flex items-center justify-between gap-4 py-3 text-sm">
                <dt className="text-[#AAB8CC]">Estabelecimento</dt>
                <dd className="text-right font-semibold text-white">{expense.merchant}</dd>
              </div>
            )}
            {expense.description && (
              <div className="flex items-center justify-between gap-4 py-3 text-sm">
                <dt className="text-[#AAB8CC]">Descrição</dt>
                <dd className="text-right font-medium text-[#AAB8CC]">{expense.description}</dd>
              </div>
            )}
          </dl>

          {/* Receipt Photo */}
          {receiptUrl && (
            <div className="mt-4 rounded-2xl border border-[#293548] bg-[#101827]/60 p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-white">Foto do comprovante</span>
                <button
                  type="button"
                  onClick={() => setShowFullscreenPhoto(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#526579]/40 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-[#526579] cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5 text-[#5EEAD4]" />
                  Ver em tela cheia
                </button>
              </div>
              <button
                type="button"
                onClick={() => setShowFullscreenPhoto(true)}
                className="block w-full overflow-hidden rounded-xl border border-[#293548] bg-[#101827] cursor-zoom-in"
              >
                <img
                  src={receiptUrl}
                  alt="Comprovante da despesa"
                  className="max-h-64 w-full object-contain"
                />
              </button>
            </div>
          )}

          {/* Delete Confirmation or Action Buttons */}
          {confirmingDelete ? (
            <div className="mt-5 rounded-2xl border border-rose-500/40 bg-rose-950/60 p-4">
              <p className="text-sm font-semibold text-white">
                Tem certeza que deseja excluir esta despesa?
              </p>
              <p className="mt-0.5 text-xs text-rose-200">
                Esta ação remove o gasto e a foto do comprovante deste aparelho.
              </p>
              <div className="mt-3 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  disabled={isDeleting}
                  className="min-h-[44px] flex-1 rounded-xl border border-[#344256] bg-[#101827] px-4 py-2 text-sm font-semibold text-white hover:bg-[#27364B] cursor-pointer"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="min-h-[44px] flex-1 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
                >
                  {isDeleting ? 'Excluindo...' : 'Sim, excluir'}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-rose-500/35 bg-[#101827] px-4 py-2.5 text-sm font-semibold text-rose-300 transition-colors hover:bg-rose-950/60 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                Excluir
              </button>
              <button
                type="button"
                onClick={() => onEdit(expense)}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#526579] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#5E748B] cursor-pointer"
              >
                <Edit3 className="h-4 w-4 text-[#5EEAD4]" />
                Editar despesa
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Photo Viewer */}
      {showFullscreenPhoto && receiptUrl && (
        <div
          className="fixed inset-0 z-[60] flex flex-col bg-[#101827]/95 p-4"
          onClick={() => setShowFullscreenPhoto(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Comprovante em tela cheia"
        >
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowFullscreenPhoto(false)}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#526579] text-white hover:bg-[#5E748B] cursor-pointer"
              aria-label="Fechar imagem"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex flex-1 items-center justify-center overflow-auto py-2">
            <img
              src={receiptUrl}
              alt="Foto original do comprovante"
              className="max-h-full max-w-full rounded-lg object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </>
  );
};
