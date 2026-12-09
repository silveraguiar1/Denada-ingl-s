import React from "react";

interface SplashScreenProps {
  visible: boolean;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ visible }) => {
  if (!visible) return null;

  return (
    <div
      aria-label="Abrindo Denada English"
      className="fixed inset-0 z-50 bg-[#0D1114] flex flex-col items-center justify-center px-6 text-center transition-opacity duration-300"
    >
      <div className="relative flex flex-col items-center space-y-5">
        <div className="relative w-24 h-24 rounded-full border border-amber-400/35 bg-gradient-to-br from-amber-500/15 to-transparent flex items-center justify-center shadow-[0_0_50px_-10px_rgba(245,158,11,0.35)]">
          <div className="w-16 h-16 rounded-full border border-amber-400/50 flex items-center justify-center">
            <span className="font-display text-2xl font-bold bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 bg-clip-text text-transparent">
              DE
            </span>
          </div>
        </div>

        <div className="space-y-1.5">
          <h1 className="font-display text-3xl sm:text-4xl font-bold bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500 bg-clip-text text-transparent">
            Denada English
          </h1>
          <p className="text-sm text-[#9AA6AC]">
            Pousada Denada · Barra Grande, Bahia
          </p>
        </div>
      </div>
    </div>
  );
};
