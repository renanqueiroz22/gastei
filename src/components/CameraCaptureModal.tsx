import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Camera, ImagePlus, RefreshCw, X} from 'lucide-react';

interface CameraCaptureModalProps {
  onCapture: (blob: Blob) => void;
  onSelectFromGallery: (file: File) => void;
  onClose: () => void;
}

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  onCapture,
  onSelectFromGallery,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(true);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopStream();
      setIsStarting(true);
      setCameraError(null);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'A câmera ao vivo não está disponível neste navegador. Use o botão abaixo para abrir a câmera do aparelho ou escolher da galeria.',
        );
        setIsStarting(false);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: {ideal: mode},
            width: {ideal: 1920},
            height: {ideal: 1080},
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setIsStarting(false);
      } catch {
        setCameraError(
          'Não foi possível acessar a câmera diretamente. Você pode abrir a câmera nativa do celular ou escolher uma foto da galeria.',
        );
        setIsStarting(false);
      }
    },
    [stopStream],
  );

  useEffect(() => {
    startCamera(facingMode);
    return () => {
      stopStream();
    };
  }, [facingMode, startCamera, stopStream]);

  const handleTakeSnapshot = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          stopStream();
          onCapture(blob);
        }
      },
      'image/jpeg',
      0.92,
    );
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      stopStream();
      onSelectFromGallery(file);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#101827] text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Câmera para comprovante"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between border-b border-[#293548] bg-[#101827] px-4 py-3 pt-safe">
        <button
          type="button"
          onClick={() => {
            stopStream();
            onClose();
          }}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1D2939] text-white hover:bg-[#526579] cursor-pointer"
          aria-label="Fechar câmera"
        >
          <X className="h-5 w-5" />
        </button>

        <span className="text-sm font-semibold tracking-tight text-white">Fotografar comprovante</span>

        <button
          type="button"
          onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1D2939] text-white hover:bg-[#526579] cursor-pointer"
          aria-label="Alternar câmera"
          title="Alternar câmera"
        >
          <RefreshCw className="h-5 w-5" />
        </button>
      </div>

      {/* Camera Viewport */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-[#101827]">
        {!cameraError ? (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="h-full w-full object-cover"
            />
            {/* Framing guide for receipt */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
              <div className="h-full max-h-[520px] w-full max-w-sm rounded-2xl border-2 border-dashed border-[#5EEAD4]/85 shadow-[0_0_0_9999px_rgba(16,24,39,0.5)]">
                <div className="mt-3 text-center">
                  <span className="rounded-lg bg-[#1D2939]/90 px-3 py-1 text-xs font-medium text-white">
                    Enquadre o cupom ou nota fiscal
                  </span>
                </div>
              </div>
            </div>
            {isStarting && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#101827]/90">
                <p className="text-sm font-medium text-[#AAB8CC]">Iniciando câmera...</p>
              </div>
            )}
          </>
        ) : (
          <div className="mx-auto flex max-w-sm flex-col items-center rounded-2xl border border-[#293548] bg-[#1D2939] p-6 text-center shadow-xl">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#5EEAD4]/15 text-[#5EEAD4]">
              <Camera className="h-7 w-7" />
            </div>
            <p className="mt-4 text-sm leading-relaxed text-[#AAB8CC]">{cameraError}</p>
            <div className="mt-6 flex w-full flex-col gap-3">
              <button
                type="button"
                onClick={() => nativeCameraInputRef.current?.click()}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#526579] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#5E748B] cursor-pointer"
              >
                <Camera className="h-5 w-5 text-[#5EEAD4]" />
                Abrir câmera do aparelho
              </button>
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#324156] bg-[#101827] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#526579] cursor-pointer"
              >
                <ImagePlus className="h-5 w-5 text-[#5EEAD4]" />
                Escolher da galeria
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Shutter Controls */}
      {!cameraError && (
        <div className="flex items-center justify-between gap-4 border-t border-[#293548] bg-[#101827] px-6 py-5 pb-safe">
          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[#526579] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#5E748B] cursor-pointer whitespace-nowrap"
          >
            <ImagePlus className="h-4 w-4 text-white" />
            Galeria
          </button>

          <button
            type="button"
            onClick={handleTakeSnapshot}
            disabled={isStarting}
            className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-[#5EEAD4] bg-[#526579] shadow-lg transition-transform active:scale-95 disabled:opacity-50 cursor-pointer"
            aria-label="Capturar foto"
          >
            <span className="h-11 w-11 rounded-full bg-white" />
          </button>

          <button
            type="button"
            onClick={() => nativeCameraInputRef.current?.click()}
            className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#526579] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#5E748B] cursor-pointer whitespace-nowrap"
            title="Usar aplicativo de câmera nativo"
          >
            <Camera className="h-4 w-4 text-white" />
            Nativa
          </button>
        </div>
      )}

      {/* Hidden inputs for native Android camera & gallery */}
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
};
