import React from "react";
import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "../hooks/useOnlineStatus";

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-40 flex items-center gap-2.5 rounded-xl bg-amber-500/95 text-slate-950 px-4 py-2.5 text-sm font-semibold shadow-lg backdrop-blur-sm max-w-md"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Modo offline — Frases Rápidas e cartões salvos continuam disponíveis.</span>
    </div>
  );
};
