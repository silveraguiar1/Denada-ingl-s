import React from "react";
import { MicOff } from "lucide-react";

export type VoiceOrbMode = "connecting" | "listening" | "guest" | "thinking" | "muted";

interface VoiceOrbProps {
  mode: VoiceOrbMode;
  micLevel: number;
  guestName: string;
}

const MODE_COPY: Record<
  VoiceOrbMode,
  { title: string; subtitle: string }
> = {
  connecting: {
    title: "Conectando",
    subtitle: "Preparando áudio em tempo real na recepção...",
  },
  listening: {
    title: "Ouvindo você",
    subtitle: "Fale em inglês com calma. O hóspede espera você concluir.",
  },
  guest: {
    title: "Hóspede falando",
    subtitle: "Ouça com atenção para responder em seguida.",
  },
  thinking: {
    title: "Pensando",
    subtitle: "O hóspede está processando o que você disse...",
  },
  muted: {
    title: "Microfone mudo",
    subtitle: "Toque em Ativar som abaixo quando quiser falar.",
  },
};

export const VoiceOrb: React.FC<VoiceOrbProps> = ({ mode, micLevel, guestName }) => {
  const copy = MODE_COPY[mode];
  const dynamicScale =
    mode === "listening" ? 1 + Math.min(0.24, micLevel * 0.24) : mode === "guest" ? 1.07 : 1;

  const ringColor =
    mode === "guest"
      ? "border-amber-400/50 bg-amber-500/15 shadow-[0_0_55px_-10px_rgba(245,158,11,0.55)]"
      : mode === "listening"
        ? "border-emerald-400/55 bg-emerald-500/15 shadow-[0_0_50px_-12px_rgba(16,185,129,0.45)]"
        : mode === "thinking"
          ? "border-amber-300/45 bg-amber-500/10 shadow-[0_0_40px_-14px_rgba(251,191,36,0.35)]"
          : mode === "connecting"
            ? "border-amber-400/40 bg-amber-500/10"
            : "border-white/15 bg-white/5";

  const barHeights =
    mode === "listening"
      ? [0.42, 0.72, 1.0, 0.78, 0.48].map((f) => Math.max(24, Math.min(100, 24 + micLevel * 76 * f)))
      : mode === "guest"
        ? [52, 84, 96, 72, 58]
        : mode === "thinking"
          ? [38, 52, 44, 52, 38]
          : [24, 24, 24, 24, 24];

  return (
    <div className="flex flex-col items-center justify-center text-center py-4 space-y-5">
      <div className="relative w-36 h-36 flex items-center justify-center">
        {/* Expanding ambient wave rings */}
        {(mode === "guest" || mode === "connecting" || (mode === "listening" && micLevel > 0.05)) && (
          <>
            <span
              aria-hidden="true"
              className={`absolute inset-1 rounded-full border animate-orb-ripple ${
                mode === "guest" || mode === "connecting"
                  ? "border-amber-400/45"
                  : "border-emerald-400/45"
              }`}
            />
            <span
              aria-hidden="true"
              style={{ animationDelay: "0.7s" }}
              className={`absolute inset-1 rounded-full border animate-orb-ripple ${
                mode === "guest" || mode === "connecting"
                  ? "border-amber-300/30"
                  : "border-emerald-300/30"
              }`}
            />
          </>
        )}

        {/* Reactive Core Orb */}
        <div
          className={`relative w-28 h-28 rounded-full border-2 flex items-center justify-center transition-transform duration-150 ease-out backdrop-blur-md ${ringColor}`}
          style={{ transform: `scale(${dynamicScale})` }}
        >
          {mode === "muted" ? (
            <MicOff className="w-9 h-9 text-[#9AA6AC]" />
          ) : (
            <div className="flex items-center justify-center gap-1.5 h-10" aria-hidden="true">
              {barHeights.map((pct, idx) => (
                <span
                  key={idx}
                  style={{
                    height: `${pct}%`,
                    transitionDelay: `${idx * 25}ms`,
                  }}
                  className={`w-1.5 rounded-full transition-all duration-150 ${
                    mode === "guest"
                      ? "bg-gradient-to-t from-amber-500 to-amber-200 animate-pulse"
                      : mode === "listening"
                        ? "bg-gradient-to-t from-emerald-500 to-emerald-200"
                        : "bg-amber-300/75 animate-pulse"
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="space-y-1 max-w-sm">
        <p
          className={`font-display text-xl font-bold ${
            mode === "guest"
              ? "text-amber-300"
              : mode === "listening"
                ? "text-emerald-300"
                : mode === "thinking" || mode === "connecting"
                  ? "text-amber-200"
                  : "text-[#C7D0D4]"
          }`}
        >
          {copy.title}
        </p>
        <p className="text-sm text-[#B7C2C7] leading-relaxed">
          {mode === "guest" ? `${guestName} está falando agora.` : copy.subtitle}
        </p>
      </div>
    </div>
  );
};
