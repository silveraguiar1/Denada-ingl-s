import React from "react";
import { AlertCircle, Mic } from "lucide-react";

interface MicPermissionCardProps {
  error: string | null;
  onRetry?: () => void;
  compact?: boolean;
}

export const MicPermissionCard: React.FC<MicPermissionCardProps> = ({
  error,
  onRetry,
  compact = false,
}) => {
  if (!error) {
    if (compact) return null;
    return (
      <div className="rounded-2xl bg-[#161C20] border border-white/10 p-4 flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
          <Mic className="w-5 h-5" />
        </div>
        <div className="text-sm text-[#B7C2C7] leading-relaxed">
          <p className="font-semibold text-[#F2EDE4]">Uso do microfone</p>
          <p className="mt-1">
            Quando o Chrome pedir permissão, toque em <strong className="text-white">Permitir</strong>. Seu áudio é usado apenas para você conversar com o hóspede virtual e receber dicas de pronúncia.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      role="alert"
      className="rounded-2xl bg-rose-950/50 border border-rose-500/30 p-4 flex items-start gap-3"
    >
      <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
      <div className="flex-1 text-sm text-rose-100">
        <p className="font-semibold">Atenção com o microfone</p>
        <p className="mt-1 text-rose-200/90 leading-relaxed">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 min-h-[44px] px-4 py-2 rounded-xl bg-rose-500/20 border border-rose-400/30 text-rose-100 text-sm font-semibold hover:bg-rose-500/30 active:scale-[0.97] transition"
          >
            Tentar novamente
          </button>
        )}
      </div>
    </div>
  );
};
