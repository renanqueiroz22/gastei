import React from 'react';
import {WifiOff} from 'lucide-react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 right-4 z-40 mx-auto flex max-w-md items-center gap-2.5 rounded-xl border border-[#2E3B4E] bg-[#1D2939] px-4 py-2.5 text-xs font-medium text-white shadow-xl lg:bottom-6 lg:left-auto lg:right-6"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-[#5EEAD4]" aria-hidden="true" />
      <span>Modo offline — suas despesas continuam salvas neste dispositivo.</span>
    </div>
  );
};
