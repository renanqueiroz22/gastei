import React, {useRef} from 'react';
import {Camera, FileEdit, ImagePlus, X} from 'lucide-react';

interface RegisterChoiceSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCamera: () => void;
  onPickGalleryFile: (file: File) => void;
  onManualEntry: () => void;
}

export const RegisterChoiceSheet: React.FC<RegisterChoiceSheetProps> = ({
  isOpen,
  onClose,
  onOpenCamera,
  onPickGalleryFile,
  onManualEntry,
}) => {
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onPickGalleryFile(file);
    }
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#101827]/75 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-choice-title"
    >
      <div
        className="w-full max-w-md rounded-t-3xl border border-[#293548] bg-[#1D2939] p-5 pb-safe shadow-2xl sm:rounded-3xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#526579]/50 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="register-choice-title" className="text-lg font-bold text-white">
              Registrar gasto
            </h2>
            <p className="mt-0.5 text-sm text-[#AAB8CC]">
              Fotografe o comprovante ou escolha uma imagem para leitura automática
            </p>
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
          <button
            type="button"
            onClick={onOpenCamera}
            className="flex min-h-[62px] w-full items-center gap-4 rounded-2xl bg-[#526579] px-4 py-3.5 text-left text-white shadow-sm transition-colors hover:bg-[#5E748B] active:scale-[0.99] cursor-pointer"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#101827]/45 text-[#5EEAD4]">
              <Camera className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-white">Tirar foto do comprovante</p>
              <p className="text-xs text-[#F4F6F8]/85">Usar a câmera para ler nota ou recibo</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            className="flex min-h-[62px] w-full items-center gap-4 rounded-2xl border border-[#2E3B4E] bg-[#101827]/65 px-4 py-3.5 text-left text-white transition-colors hover:bg-[#101827] active:scale-[0.99] cursor-pointer"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#526579]/35 text-[#5EEAD4]">
              <ImagePlus className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-white">Selecionar foto da galeria</p>
              <p className="text-xs text-[#AAB8CC]">Enviar imagem já salva no aparelho</p>
            </div>
          </button>

          <button
            type="button"
            onClick={onManualEntry}
            className="flex min-h-[54px] w-full items-center gap-4 rounded-2xl border border-[#293548] bg-[#101827]/40 px-4 py-3 text-left text-white transition-colors hover:bg-[#101827]/80 active:scale-[0.99] cursor-pointer"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#2E3B4E] bg-[#1D2939] text-[#AAB8CC]">
              <FileEdit className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white">Digitar gasto manualmente</p>
              <p className="text-xs text-[#AAB8CC]">Registrar sem foto de comprovante</p>
            </div>
          </button>
        </div>

        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>
    </div>
  );
};
