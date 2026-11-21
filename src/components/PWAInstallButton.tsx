import React, {useState} from 'react';
import {Download, Share, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#526579] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#5E748B] whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="h-4 w-4 text-[#5EEAD4]" aria-hidden="true" />
        Instalar app
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#526579] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#5E748B] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5 text-[#5EEAD4]" aria-hidden="true" />
          Instalar
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#101827]/80 p-4 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-3xl border border-[#293548] bg-[#1D2939] p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-4">
                <h3 id="ios-install-title" className="text-base font-bold text-white">
                  Instalar Gastei no iPhone
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-[#AAB8CC] hover:bg-[#101827] hover:text-white cursor-pointer"
                  aria-label="Fechar"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <ol className="mt-4 space-y-3 text-sm text-[#AAB8CC]">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-[#5EEAD4]">01.</span>
                  <span>
                    Toque no botão <strong className="text-white">Compartilhar</strong>{' '}
                    <Share className="inline h-4 w-4 text-[#5EEAD4]" aria-hidden="true" /> na barra do Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-semibold text-[#5EEAD4]">02.</span>
                  <span>
                    Role para baixo e toque em{' '}
                    <strong className="text-white">Adicionar à Tela de Início</strong>.
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#526579] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#5E748B] cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
