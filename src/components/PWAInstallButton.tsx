import React, { useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`flex items-center justify-center gap-2 rounded-xl bg-amber-500 text-slate-950 font-semibold whitespace-nowrap shrink-0 transition hover:bg-amber-400 active:scale-[0.97] min-h-[44px] ${
          compact ? "px-3.5 py-2 text-sm" : "w-full px-4 py-3 text-sm"
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Instalar App</span>
      </button>
    );
  }

  if (isIOS || !compact) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#192024] text-[#F2EDE4] font-medium whitespace-nowrap shrink-0 transition hover:bg-[#222B30] active:scale-[0.97] min-h-[44px] ${
            compact ? "px-3.5 py-2 text-sm" : "w-full px-4 py-3 text-sm"
          }`}
        >
          <Smartphone className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Como instalar no celular</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-4">
            <div className="w-full max-w-md rounded-2xl bg-[#161C20] border border-white/10 p-6 shadow-2xl">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-lg font-bold text-[#F2EDE4]">Instalar Denada English</h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Fechar guia de instalação"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#9AA6AC] hover:text-white hover:bg-white/5"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {isIOS ? (
                <ol className="mt-4 space-y-2.5 text-sm text-[#C7D0D4] leading-relaxed">
                  <li>1. Toque no botão <strong className="text-white">Compartilhar</strong> na barra inferior do Safari.</li>
                  <li>2. Role para baixo e toque em <strong className="text-white">Adicionar à Tela de Início</strong>.</li>
                  <li>3. Confirme em <strong className="text-white">Adicionar</strong> para abrir como aplicativo.</li>
                </ol>
              ) : (
                <ol className="mt-4 space-y-2.5 text-sm text-[#C7D0D4] leading-relaxed">
                  <li>1. Abra o menu <strong className="text-white">⋮</strong> no canto superior direito do Chrome no Android.</li>
                  <li>2. Toque em <strong className="text-white">Instalar aplicativo</strong> ou <strong className="text-white">Adicionar à tela inicial</strong>.</li>
                  <li>3. O ícone da Pousada Denada aparecerá junto aos seus apps.</li>
                </ol>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-6 w-full min-h-[48px] rounded-xl bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 transition"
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
