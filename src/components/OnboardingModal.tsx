import React, { useState } from "react";
import { ArrowRight, CheckCircle2, Clock, Headphones, Mic, Sparkles } from "lucide-react";
import { formatMicErrorPt } from "../services/audio";
import { triggerHaptic } from "../utils/haptics";

interface OnboardingModalProps {
  onFinish: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ onFinish }) => {
  const [step, setStep] = useState(0);
  const [micStatus, setMicStatus] = useState<"idle" | "ok" | "error">("idle");
  const [micMessage, setMicMessage] = useState<string | null>(null);
  const [testingMic, setTestingMic] = useState(false);

  const handleSkip = () => {
    triggerHaptic("tap");
    onFinish();
  };

  const handleNext = () => {
    triggerHaptic("tap");
    if (step < 2) {
      setStep((s) => s + 1);
    } else {
      triggerHaptic("success");
      onFinish();
    }
  };

  const handleRequestMic = async () => {
    triggerHaptic("tap");
    setTestingMic(true);
    setMicMessage(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMicStatus("ok");
      setMicMessage("Microfone liberado! Tudo pronto para conversar em inglês.");
      triggerHaptic("success");
    } catch (err) {
      setMicStatus("error");
      setMicMessage(formatMicErrorPt(err));
    } finally {
      setTestingMic(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Boas-vindas ao Denada English"
      className="fixed inset-0 z-50 bg-[#080B0D]/90 backdrop-blur-md flex items-end sm:items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-3xl bg-[#141A1E] border border-white/10 p-6 sm:p-8 shadow-[0_24px_64px_-16px_rgba(0,0,0,0.85)] space-y-6 animate-page-enter">
        {/* Progress & Skip Row */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2" aria-label={`Etapa ${step + 1} de 3`}>
            {[0, 1, 2].map((idx) => (
              <span
                key={idx}
                className={`h-2 rounded-full transition-all duration-300 ${
                  idx === step
                    ? "w-8 bg-amber-400"
                    : idx < step
                      ? "w-4 bg-amber-500/50"
                      : "w-4 bg-white/15"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={handleSkip}
            className="min-h-[44px] px-3 text-sm font-semibold text-[#B7C2C7] hover:text-white transition"
          >
            Pular
          </button>
        </div>

        {/* Step 1: O Método */}
        {step === 0 && (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-amber-400" />
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F2EDE4] leading-tight">
              Aprenda inglês atendendo na Pousada Denada
            </h2>
            <p className="text-base text-[#C7D0D4] leading-relaxed">
              O Denada English combina quatro pilares científicos focados na sua rotina real em Barra Grande:
            </p>
            <ul className="space-y-2.5 text-sm text-[#E5E9EC]">
              <li className="rounded-xl bg-[#1A2126] border border-white/[0.06] px-4 py-3">
                <strong className="text-amber-300">1. Nível ideal (i+1):</strong> hóspedes falam no seu ritmo sem te atropelar.
              </li>
              <li className="rounded-xl bg-[#1A2126] border border-white/[0.06] px-4 py-3">
                <strong className="text-amber-300">2. Fala ativa + correção gentil:</strong> feedback só no final da conversa.
              </li>
              <li className="rounded-xl bg-[#1A2126] border border-white/[0.06] px-4 py-3">
                <strong className="text-amber-300">3. Shadowing e Revisão (SRS):</strong> pronúncia natural e memorização real.
              </li>
            </ul>
          </div>
        )}

        {/* Step 2: Rotina de 15 min */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center">
              <Clock className="w-6 h-6 text-amber-400" />
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F2EDE4] leading-tight">
              Sua rotina guiada de 15 minutos por dia
            </h2>
            <p className="text-base text-[#C7D0D4] leading-relaxed">
              Todo dia o app organiza sua sessão em três passos curtos para destravar sua fala com constância:
            </p>
            <div className="space-y-2.5 text-sm">
              <div className="rounded-xl bg-[#1A2126] border border-white/[0.06] px-4 py-3 flex items-center justify-between">
                <span className="font-semibold text-[#F2EDE4] flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                  1. Revisão SRS
                </span>
                <span className="font-mono-num text-amber-300 font-semibold">3 min</span>
              </div>
              <div className="rounded-xl bg-[#1A2126] border border-white/[0.06] px-4 py-3 flex items-center justify-between">
                <span className="font-semibold text-[#F2EDE4] flex items-center gap-2.5">
                  <Headphones className="w-4 h-4 text-amber-400 shrink-0" />
                  2. Shadowing (ritmo nativo)
                </span>
                <span className="font-mono-num text-amber-300 font-semibold">4 min</span>
              </div>
              <div className="rounded-xl bg-[#1A2126] border border-white/[0.06] px-4 py-3 flex items-center justify-between">
                <span className="font-semibold text-[#F2EDE4] flex items-center gap-2.5">
                  <Mic className="w-4 h-4 text-amber-400 shrink-0" />
                  3. Conversa por Voz com hóspede
                </span>
                <span className="font-mono-num text-amber-300 font-semibold">8 min</span>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Permissão do Microfone */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center">
              <Mic className="w-6 h-6 text-emerald-400" />
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F2EDE4] leading-tight">
              Libere o microfone para conversar
            </h2>
            <p className="text-base text-[#C7D0D4] leading-relaxed">
              Seu microfone é usado apenas quando você inicia uma prática por voz ou grava uma frase para avaliar a pronúncia.
            </p>

            <button
              type="button"
              onClick={() => void handleRequestMic()}
              disabled={testingMic}
              className="w-full min-h-[52px] px-5 py-3 rounded-2xl bg-[#1F272D] border border-amber-400/40 text-amber-300 font-semibold text-base flex items-center justify-center gap-2.5 hover:bg-[#273138] active:scale-[0.97] transition"
            >
              <Mic className="w-5 h-5" />
              <span>{testingMic ? "Verificando..." : "Permitir microfone agora"}</span>
            </button>

            {micMessage && (
              <div
                className={`rounded-xl p-3.5 border text-sm flex items-start gap-2.5 ${
                  micStatus === "ok"
                    ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-200"
                    : "bg-rose-950/50 border-rose-500/35 text-rose-100"
                }`}
              >
                {micStatus === "ok" && (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                )}
                <span>{micMessage}</span>
              </div>
            )}
          </div>
        )}

        {/* Primary Action CTA */}
        <button
          type="button"
          onClick={handleNext}
          className="w-full min-h-[54px] px-6 py-3.5 rounded-2xl bg-amber-500 text-slate-950 font-bold text-base flex items-center justify-center gap-2 hover:bg-amber-400 active:scale-[0.97] transition shadow-[0_10px_28px_-8px_rgba(245,158,11,0.4)]"
        >
          <span>{step < 2 ? "Continuar" : "Começar a praticar"}</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};
