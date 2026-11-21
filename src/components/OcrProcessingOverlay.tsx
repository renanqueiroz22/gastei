import React from 'react';
import {Loader2} from 'lucide-react';
import {useBlobUrl} from '../hooks/useBlobUrl';

interface OcrProcessingOverlayProps {
  imageBlob: Blob;
  progress: number;
  statusLabel: string;
  onSkipToManual: () => void;
}

export const OcrProcessingOverlay: React.FC<OcrProcessingOverlayProps> = ({
  imageBlob,
  progress,
  statusLabel,
  onSkipToManual,
}) => {
  const previewUrl = useBlobUrl(imageBlob);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#101827]/85 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Lendo comprovante"
    >
      <div className="w-full max-w-sm rounded-3xl border border-[#293548] bg-[#1D2939] p-6 text-center shadow-2xl">
        {previewUrl && (
          <div className="mx-auto mb-4 h-36 w-28 overflow-hidden rounded-xl border border-[#324156] bg-[#101827]">
            <img
              src={previewUrl}
              alt="Prévia do comprovante em leitura"
              className="h-full w-full object-cover"
            />
          </div>
        )}

        <div className="flex items-center justify-center gap-2 text-[#5EEAD4]">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          <span className="text-base font-bold text-white">Lendo comprovante</span>
        </div>

        <p className="mt-1.5 text-xs text-[#AAB8CC]">{statusLabel}</p>

        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#101827]">
          <div
            className="h-full rounded-full bg-[#5EEAD4] transition-all duration-200"
            style={{width: `${Math.max(6, Math.min(100, progress))}%`}}
          />
        </div>
        <p className="mt-1.5 font-mono text-xs font-semibold text-[#5EEAD4] tabular-nums">
          {Math.round(progress)}%
        </p>

        <button
          type="button"
          onClick={onSkipToManual}
          className="mt-5 min-h-[44px] w-full rounded-xl bg-[#526579] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#5E748B] cursor-pointer"
        >
          Pular e preencher manualmente
        </button>
      </div>
    </div>
  );
};
