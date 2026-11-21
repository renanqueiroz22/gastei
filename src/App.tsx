import React, {useCallback, useEffect, useRef, useState} from 'react';
import {History, LayoutDashboard, Plus} from 'lucide-react';
import {CameraCaptureModal} from './components/CameraCaptureModal';
import {DashboardScreen} from './components/DashboardScreen';
import {ExpenseDetailModal} from './components/ExpenseDetailModal';
import {ExpenseReviewScreen} from './components/ExpenseReviewScreen';
import {HistoryScreen} from './components/HistoryScreen';
import {OcrProcessingOverlay} from './components/OcrProcessingOverlay';
import {OfflineIndicator} from './components/OfflineIndicator';
import {PWAInstallButton} from './components/PWAInstallButton';
import {RegisterChoiceSheet} from './components/RegisterChoiceSheet';
import {
  deleteExpenseById,
  getAllExpenses,
  optimizeReceiptImage,
  saveExpense,
} from './db/indexedDb';
import {runReceiptOcr} from './services/ocrService';
import {Expense, ExpenseCategory, ExpenseDraft} from './types/expense';
import {getCurrentMonthKey, getEffectiveMonthKey} from './utils/formatters';

type ActiveTab = 'dashboard' | 'history';

export default function App() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [storageError, setStorageError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [dashboardMonth, setDashboardMonth] = useState<string>(getCurrentMonthKey());
  const [historyMonth, setHistoryMonth] = useState<string>(getCurrentMonthKey());
  const [historyCategory, setHistoryCategory] = useState<ExpenseCategory | 'ALL' | 'NONE'>('ALL');

  // Capture & OCR states
  const [showChoiceSheet, setShowChoiceSheet] = useState(false);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [ocrImageBlob, setOcrImageBlob] = useState<Blob | null>(null);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrStatusLabel, setOcrStatusLabel] = useState('Preparando leitura...');
  const ocrCancelRef = useRef<{cancelled: boolean}>({cancelled: false});

  // Review / Edit state
  const [reviewDraft, setReviewDraft] = useState<ExpenseDraft | null>(null);
  const [isEditingExisting, setIsEditingExisting] = useState(false);

  // Detail modal state
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  const loadExpenses = useCallback(async () => {
    try {
      const items = await getAllExpenses();
      setExpenses(items);
      setStorageError(null);
    } catch {
      setStorageError(
        'Não foi possível acessar o armazenamento local do navegador. Verifique se o modo privado não está bloqueando o IndexedDB.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses]);

  const startOcrPipeline = useCallback(async (rawBlob: Blob) => {
    const cancelSignal = {cancelled: false};
    ocrCancelRef.current = cancelSignal;

    const optimizedBlob = await optimizeReceiptImage(rawBlob);
    if (cancelSignal.cancelled) return;

    setOcrImageBlob(optimizedBlob);
    setOcrProgress(5);
    setOcrStatusLabel('Preparando imagem do comprovante...');

    const {extracted, diagnostics} = await runReceiptOcr(
      optimizedBlob,
      (update) => {
        if (!cancelSignal.cancelled) {
          setOcrProgress(update.progress);
          setOcrStatusLabel(update.statusLabel);
        }
      },
      cancelSignal,
    );

    if (cancelSignal.cancelled) return;

    setOcrImageBlob(null);
    setIsEditingExisting(false);
    setReviewDraft({
      amount: extracted.amount,
      date: extracted.date ?? '',
      merchant: extracted.merchant,
      description: extracted.description,
      category: extracted.category,
      receiptBlob: optimizedBlob,
      ocrRawText: extracted.rawText,
      ocrDiagnostics: diagnostics,
      fromOcr: true,
      detectedFields: {
        amount: extracted.amount !== null,
        date: extracted.date !== null,
        merchant: extracted.merchant.length > 0,
        description: extracted.description.length > 0,
        category: extracted.category !== '',
      },
    });
  }, []);

  const handleSkipOcrToManual = () => {
    ocrCancelRef.current.cancelled = true;
    const preservedBlob = ocrImageBlob ?? undefined;
    setOcrImageBlob(null);
    setIsEditingExisting(false);
    setReviewDraft({
      amount: null,
      date: '',
      merchant: '',
      description: '',
      category: '',
      receiptBlob: preservedBlob,
      fromOcr: true,
      detectedFields: {
        amount: false,
        date: false,
        merchant: false,
        description: false,
        category: false,
      },
    });
  };

  const handleOpenManualEntry = () => {
    setShowChoiceSheet(false);
    setIsEditingExisting(false);
    setReviewDraft({
      amount: null,
      date: '',
      merchant: '',
      description: '',
      category: '',
      fromOcr: false,
    });
  };

  const handleCameraCaptured = (blob: Blob) => {
    setShowCameraModal(false);
    startOcrPipeline(blob);
  };

  const handleGallerySelected = (file: File) => {
    setShowChoiceSheet(false);
    setShowCameraModal(false);
    startOcrPipeline(file);
  };

  const handleReplacePhotoInReview = async (file: File) => {
    if (isEditingExisting && reviewDraft) {
      const optimized = await optimizeReceiptImage(file);
      setReviewDraft((prev) => (prev ? {...prev, receiptBlob: optimized} : prev));
    } else {
      startOcrPipeline(file);
    }
  };

  const handleSaveReviewedExpense = async (data: {
    id?: string;
    amount: number;
    date: string;
    merchant: string;
    description: string;
    category: ExpenseCategory | '';
    receiptBlob?: Blob;
    ocrRawText?: string;
  }) => {
    const now = Date.now();
    const existing = data.id ? expenses.find((e) => e.id === data.id) : undefined;
    const expense: Expense = {
      id: data.id ?? crypto.randomUUID(),
      amount: data.amount,
      date: data.date,
      merchant: data.merchant,
      description: data.description,
      category: data.category,
      receiptBlob: data.receiptBlob,
      ocrRawText: data.ocrRawText,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    await saveExpense(expense);
    await loadExpenses();

    const savedMonth = getEffectiveMonthKey(expense.date, expense.createdAt);
    setDashboardMonth(savedMonth);
    setReviewDraft(null);
    setIsEditingExisting(false);
    showToast(existing ? 'Despesa atualizada.' : 'Despesa salva com sucesso.');
  };

  const handleEditExpense = (expense: Expense) => {
    setSelectedExpense(null);
    setIsEditingExisting(true);
    setReviewDraft({
      id: expense.id,
      amount: expense.amount,
      date: expense.date,
      merchant: expense.merchant,
      description: expense.description,
      category: expense.category,
      receiptBlob: expense.receiptBlob,
      ocrRawText: expense.ocrRawText,
      fromOcr: false,
    });
  };

  const handleDeleteExpense = async (id: string) => {
    await deleteExpenseById(id);
    await loadExpenses();
    showToast('Despesa excluída.');
  };

  const handleNavigateHistory = (categoryFilter?: ExpenseCategory | 'NONE') => {
    setHistoryMonth(dashboardMonth);
    setHistoryCategory(categoryFilter ?? 'ALL');
    setActiveTab('history');
  };

  return (
    <div className="min-h-screen bg-[#101827] text-white">
      {/* Top Bar (3-zone contract) */}
      <header className="sticky top-0 z-30 border-b border-[#293548] bg-[#101827]/95 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:gap-8 sm:px-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setReviewDraft(null);
              setActiveTab('dashboard');
            }}
            className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer sm:text-xl"
          >
            Gastei
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          {!reviewDraft && (
            <nav
              className="hidden items-center gap-6 text-sm font-semibold md:flex"
              aria-label="Navegação principal"
            >
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'dashboard'
                    ? 'text-white underline decoration-[#5EEAD4] decoration-2 underline-offset-8'
                    : 'text-[#AAB8CC] hover:text-white'
                }`}
              >
                Resumo
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'history'
                    ? 'text-white underline decoration-[#5EEAD4] decoration-2 underline-offset-8'
                    : 'text-[#AAB8CC] hover:text-white'
                }`}
              >
                Histórico
              </button>
            </nav>
          )}

          {/* Zone 3: Primary Action & Install */}
          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton />
            {!reviewDraft && (
              <button
                type="button"
                onClick={() => setShowChoiceSheet(true)}
                className="hidden min-h-[40px] items-center gap-1.5 rounded-xl bg-[#526579] px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#5E748B] whitespace-nowrap shrink-0 cursor-pointer md:inline-flex"
              >
                <Plus className="h-4 w-4 text-[#5EEAD4]" aria-hidden="true" />
                Registrar gasto
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-5 sm:px-6 sm:pt-7 md:pb-12">
        {storageError && (
          <div className="mb-5 rounded-2xl border border-rose-500/40 bg-rose-950/60 px-4 py-3 text-sm text-rose-100">
            {storageError}
          </div>
        )}

        {isLoading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="h-32 animate-pulse rounded-2xl border border-[#293548] bg-[#1D2939]" />
              <div className="h-32 animate-pulse rounded-2xl border border-[#293548] bg-[#1D2939]" />
              <div className="h-32 animate-pulse rounded-2xl border border-[#293548] bg-[#1D2939]" />
            </div>
            <div className="h-64 animate-pulse rounded-2xl border border-[#293548] bg-[#1D2939]" />
          </div>
        ) : reviewDraft ? (
          <ExpenseReviewScreen
            draft={reviewDraft}
            isEditing={isEditingExisting}
            onConfirmSave={handleSaveReviewedExpense}
            onCancel={() => {
              setReviewDraft(null);
              setIsEditingExisting(false);
            }}
            onRetakePhoto={() => setShowCameraModal(true)}
            onReplacePhotoFile={handleReplacePhotoInReview}
          />
        ) : activeTab === 'dashboard' ? (
          <DashboardScreen
            expenses={expenses}
            selectedMonth={dashboardMonth}
            onChangeMonth={setDashboardMonth}
            onOpenRegister={() => setShowChoiceSheet(true)}
            onQuickCamera={() => setShowCameraModal(true)}
            onSelectExpense={setSelectedExpense}
            onNavigateHistory={handleNavigateHistory}
          />
        ) : (
          <HistoryScreen
            expenses={expenses}
            selectedMonth={historyMonth}
            selectedCategory={historyCategory}
            onChangeMonth={setHistoryMonth}
            onChangeCategory={setHistoryCategory}
            onSelectExpense={setSelectedExpense}
            onOpenRegister={() => setShowChoiceSheet(true)}
            onNotify={showToast}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (hidden during mandatory review screen) */}
      {!reviewDraft && (
        <nav
          className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#293548] bg-[#101827]/95 backdrop-blur-md pb-safe md:hidden"
          aria-label="Navegação inferior"
        >
          <div className="mx-auto grid h-14 max-w-md grid-cols-3 items-center px-2">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                activeTab === 'dashboard' ? 'text-white' : 'text-[#AAB8CC]'
              }`}
            >
              <LayoutDashboard
                className={`h-5 w-5 ${activeTab === 'dashboard' ? 'text-[#5EEAD4]' : 'text-[#AAB8CC]'}`}
                aria-hidden="true"
              />
              <span>Resumo</span>
            </button>

            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={() => setShowChoiceSheet(true)}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#526579] px-3.5 py-2 text-xs font-bold text-white shadow-sm active:scale-95 whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-4 w-4 text-[#5EEAD4]" aria-hidden="true" />
                Registrar
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                activeTab === 'history' ? 'text-white' : 'text-[#AAB8CC]'
              }`}
            >
              <History
                className={`h-5 w-5 ${activeTab === 'history' ? 'text-[#5EEAD4]' : 'text-[#AAB8CC]'}`}
                aria-hidden="true"
              />
              <span>Histórico</span>
            </button>
          </div>
        </nav>
      )}

      {/* Modals & Overlays */}
      <RegisterChoiceSheet
        isOpen={showChoiceSheet}
        onClose={() => setShowChoiceSheet(false)}
        onOpenCamera={() => {
          setShowChoiceSheet(false);
          setShowCameraModal(true);
        }}
        onPickGalleryFile={handleGallerySelected}
        onManualEntry={handleOpenManualEntry}
      />

      {showCameraModal && (
        <CameraCaptureModal
          onCapture={handleCameraCaptured}
          onSelectFromGallery={handleGallerySelected}
          onClose={() => setShowCameraModal(false)}
        />
      )}

      {ocrImageBlob && (
        <OcrProcessingOverlay
          imageBlob={ocrImageBlob}
          progress={ocrProgress}
          statusLabel={ocrStatusLabel}
          onSkipToManual={handleSkipOcrToManual}
        />
      )}

      <ExpenseDetailModal
        expense={selectedExpense}
        onClose={() => setSelectedExpense(null)}
        onEdit={handleEditExpense}
        onDelete={handleDeleteExpense}
      />

      <OfflineIndicator />

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="fixed left-1/2 top-16 z-50 max-w-[92vw] -translate-x-1/2 rounded-xl border border-[#324156] bg-[#1D2939] px-4 py-2.5 text-xs font-semibold text-white shadow-xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
