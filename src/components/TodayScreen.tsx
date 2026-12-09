import React from "react";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Camera,
  CheckCircle2,
  Clock,
  Flame,
  Headphones,
  MessageSquare,
  Mic,
  Sparkles,
} from "lucide-react";
import { AppState, TabId, VOICE_SCENARIOS } from "../types/app";
import { PWAInstallButton } from "./PWAInstallButton";

interface TodayScreenProps {
  state: AppState;
  dueCount: number;
  onNavigate: (tab: TabId) => void;
}

const LEVEL_NAMES: Record<number, string> = {
  1: "Iniciante Acolhedor",
  2: "Básico Funcional",
  3: "Intermediário Fluente",
  4: "Recepção Avançada",
  5: "Anfitrião Bilíngue",
};

export const TodayScreen: React.FC<TodayScreenProps> = ({ state, dueCount, onNavigate }) => {
  const srsDone = state.daily.srsSeconds >= 150 || state.daily.srsReviewedCount >= 5;
  const shadowingDone = state.daily.shadowingSeconds >= 180 || state.daily.shadowingCount >= 3;
  const voiceDone = state.daily.voiceSeconds >= 300 || state.daily.voiceCallsCount >= 1;

  const totalTodaySec =
    state.daily.srsSeconds + state.daily.shadowingSeconds + state.daily.voiceSeconds;
  const todayMinutes = Math.floor(totalTodaySec / 60);
  // Meta de hoje calculada estritamente pelos minutos praticados hoje (0 min = 0%)
  const dailyGoalPercent = Math.min(100, Math.round((todayMinutes / 15) * 100));

  const nextStepTab: TabId = !srsDone ? "srs" : !shadowingDone ? "shadowing" : "voice";
  const nextStepLabel = !srsDone
    ? "Começar pelos 3 min de Revisão"
    : !shadowingDone
      ? "Continuar para Shadowing (4 min)"
      : voiceDone
        ? "Praticar outra conversa por voz"
        : "Ir para Conversa por Voz (8 min)";

  const formatGoalTime = (sec: number, targetMin: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${mins}:${String(rem).padStart(2, "0")} / ${targetMin}:00 min`;
  };

  return (
    <div className="space-y-6">
      {/* Desktop 2-column grid / Mobile stack */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Hero Card */}
        <div className="lg:col-span-7 relative overflow-hidden rounded-3xl border border-white/10 bg-[#141A1E] min-h-[260px] flex flex-col justify-end">
          <img
            src="/fotos/piscina-praia.webp"
            alt="Piscina única da Pousada Denada de frente para a praia de Barra Grande"
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D1114] via-[#0D1114]/75 to-black/25" />

          <div className="relative p-5 sm:p-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-amber-300/90 font-medium">
              <span>Pousada Denada</span>
              <span aria-hidden="true">·</span>
              <span>Nível {state.level} ({LEVEL_NAMES[state.level] || "Recepção"})</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-[#F2EDE4] leading-tight">
              Treino diário de 15 minutos para atender hóspedes sem travar
            </h1>

            <p className="text-[15px] text-[#C7D0D4] max-w-xl leading-relaxed">
              Combine revisão rápida, ritmo de fala e conversa em tempo real com hóspedes virtuais no seu nível atual.
            </p>

            <div className="pt-1 flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => onNavigate(nextStepTab)}
                className="min-h-[50px] px-6 py-3 rounded-2xl bg-amber-500 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 hover:bg-amber-400 active:scale-[0.98] transition whitespace-nowrap"
              >
                <span>{nextStepLabel}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate("phrases")}
                className="min-h-[50px] px-5 py-3 rounded-2xl bg-[#1C2328]/90 border border-white/15 text-[#F2EDE4] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#242D33] transition whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Cola de bolso</span>
              </button>
            </div>
          </div>
        </div>

        {/* Daily Metrics Summary */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#161C20] border border-white/10 p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[13px] text-[#9AA6AC]">
                <span>Sequência</span>
                <Flame className="w-4 h-4 text-amber-400" />
              </div>
              <div className="mt-3">
                <p className="text-3xl font-bold text-[#F2EDE4] font-mono-num">
                  {state.streakDays}
                </p>
                <p className="text-[13px] text-[#9AA6AC] mt-1">
                  {state.streakDays === 1 ? "dia seguido" : "dias seguidos"}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#161C20] border border-white/10 p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[13px] text-[#9AA6AC]">
                <span>Minutos falados</span>
                <Clock className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="mt-3">
                <p className="text-3xl font-bold text-[#F2EDE4] font-mono-num">
                  {Math.round(state.totalMinutesSpoken)}
                </p>
                <p className="text-[13px] text-[#9AA6AC] mt-1">
                  {todayMinutes} min hoje
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#161C20] border border-white/10 p-5 space-y-3 flex-1 flex flex-col justify-center">
            <div className="flex items-center justify-between text-[15px]">
              <span className="font-semibold text-[#F2EDE4]">Meta de hoje (15 min)</span>
              <span className="font-mono-num text-amber-400 font-semibold">{dailyGoalPercent}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#0D1114] overflow-hidden">
              <div
                className="h-full rounded-full bg-amber-500 transition-all duration-300"
                style={{ width: `${dailyGoalPercent}%` }}
              />
            </div>
            <p className="text-sm text-[#B7C2C7] leading-relaxed">
              {dailyGoalPercent >= 100
                ? "Meta diária concluída! Você pode seguir praticando mais cenários."
                : `Faltam ${Math.max(1, 15 - todayMinutes)} minutos para completar a rotina de hoje.`}
            </p>
            <div className="pt-1">
              <PWAInstallButton />
            </div>
          </div>
        </div>
      </div>

      {/* 3-Step Guided Daily Routine */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-lg font-bold text-[#F2EDE4]">Sessão guiada de hoje</h2>
          <span className="text-[13px] text-[#9AA6AC]">3 etapas · método científico</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Step 1: SRS */}
          <button
            type="button"
            onClick={() => onNavigate("srs")}
            className="text-left rounded-2xl bg-[#161C20] border border-white/10 p-5 hover:border-amber-500/40 hover:bg-[#1B2227] transition flex flex-col justify-between gap-4 min-h-[168px]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              {srsDone ? (
                <span className="flex items-center gap-1 text-[13px] font-semibold text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  Feito
                </span>
              ) : (
                <span className="text-[13px] font-mono-num text-[#9AA6AC]">3 min</span>
              )}
            </div>

            <div>
              <h3 className="text-base font-bold text-[#F2EDE4]">1. Revisão SRS</h3>
              <p className="text-sm text-[#B7C2C7] mt-1.5 leading-relaxed">
                {dueCount > 0
                  ? `${dueCount} frases devidas hoje para responder falando.`
                  : "Fila de hoje em dia! Pratique frases extras."}
              </p>
            </div>

            <div className="flex items-center justify-between text-[13px] text-amber-400 font-semibold pt-2 border-t border-white/5">
              <span className="font-mono-num text-[#9AA6AC]">
                {formatGoalTime(state.daily.srsSeconds, 3)}
              </span>
              <span>Abrir revisão →</span>
            </div>
          </button>

          {/* Step 2: Shadowing */}
          <button
            type="button"
            onClick={() => onNavigate("shadowing")}
            className="text-left rounded-2xl bg-[#161C20] border border-white/10 p-5 hover:border-amber-500/40 hover:bg-[#1B2227] transition flex flex-col justify-between gap-4 min-h-[168px]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                <Headphones className="w-5 h-5" />
              </div>
              {shadowingDone ? (
                <span className="flex items-center gap-1 text-[13px] font-semibold text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  Feito
                </span>
              ) : (
                <span className="text-[13px] font-mono-num text-[#9AA6AC]">4 min</span>
              )}
            </div>

            <div>
              <h3 className="text-base font-bold text-[#F2EDE4]">2. Shadowing</h3>
              <p className="text-sm text-[#B7C2C7] mt-1.5 leading-relaxed">
                Ouça voz nativa normal ou lenta, repita e compare cada palavra.
              </p>
            </div>

            <div className="flex items-center justify-between text-[13px] text-amber-400 font-semibold pt-2 border-t border-white/5">
              <span className="font-mono-num text-[#9AA6AC]">
                {formatGoalTime(state.daily.shadowingSeconds, 4)}
              </span>
              <span>Treinar pronúncia →</span>
            </div>
          </button>

          {/* Step 3: Voice */}
          <button
            type="button"
            onClick={() => onNavigate("voice")}
            className="text-left rounded-2xl bg-[#161C20] border border-white/10 p-5 hover:border-amber-500/40 hover:bg-[#1B2227] transition flex flex-col justify-between gap-4 min-h-[168px]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                <Mic className="w-5 h-5" />
              </div>
              {voiceDone ? (
                <span className="flex items-center gap-1 text-[13px] font-semibold text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  Feito
                </span>
              ) : (
                <span className="text-[13px] font-mono-num text-[#9AA6AC]">8 min</span>
              )}
            </div>

            <div>
              <h3 className="text-base font-bold text-[#F2EDE4]">3. Conversa por Voz</h3>
              <p className="text-sm text-[#B7C2C7] mt-1.5 leading-relaxed">
                Atenda um hóspede estrangeiro em tempo real com feedback no final.
              </p>
            </div>

            <div className="flex items-center justify-between text-[13px] text-amber-400 font-semibold pt-2 border-t border-white/5">
              <span className="font-mono-num text-[#9AA6AC]">
                {formatGoalTime(state.daily.voiceSeconds, 8)}
              </span>
              <span>Atender hóspede →</span>
            </div>
          </button>
        </div>
      </section>

      {/* Quick Pocket Cheat Sheet Banner */}
      <section className="rounded-2xl bg-[#161C20] border border-white/10 overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
        <div className="md:col-span-4 relative min-h-[150px]">
          <img
            src="/fotos/cafe-da-manha-bandeja.webp"
            alt="Café da manhã servido em bandeja no restaurante da Pousada Denada"
            loading="lazy"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="md:col-span-8 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h3 className="text-base font-bold text-[#F2EDE4]">
              Hóspede chegou no balcão agora?
            </h3>
            <p className="text-sm text-[#B7C2C7] leading-relaxed">
              Use o botão <strong className="text-[#F2EDE4]">“Como eu digo...?”</strong> para falar em português e ouvir na hora a resposta educada em inglês.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("phrases")}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-[#222A2F] border border-white/10 text-[#F2EDE4] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2A343A] transition whitespace-nowrap shrink-0"
          >
            <MessageSquare className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Frases Rápidas</span>
          </button>
        </div>
      </section>

      {/* Tour da Pousada Exercise Launcher */}
      <section className="rounded-2xl bg-[#161C20] border border-white/10 overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
        <div className="md:col-span-4 relative min-h-[150px]">
          <img
            src="/fotos/quarto-bangalo.webp"
            alt="Bangalô rústico da Pousada Denada"
            loading="lazy"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="md:col-span-8 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-[13px] text-amber-400 font-semibold">
              Novo exercício · 30 a 60 segundos
            </p>
            <h3 className="text-base font-bold text-[#F2EDE4]">
              Tour da pousada: apresente cada ambiente em inglês
            </h3>
            <p className="text-sm text-[#B7C2C7] leading-relaxed">
              Veja uma foto real da Pousada Denada, descreva como se estivesse mostrando ao hóspede e receba 3 correções + áudio modelo.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("tour")}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-amber-500 text-slate-950 text-sm font-bold flex items-center justify-center gap-2 hover:bg-amber-400 transition whitespace-nowrap shrink-0"
          >
            <Camera className="w-4 h-4 shrink-0" />
            <span>Fazer Tour</span>
          </button>
        </div>
      </section>

      {/* Progresso & Backup inside Hoje (easy access on mobile < 768px) */}
      <section className="rounded-2xl bg-[#161C20] border border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-[13px] text-amber-400 font-semibold">
            <span>Nível {state.level} de 5</span>
            <span aria-hidden="true">·</span>
            <span>{state.practicedScenarios.length}/{VOICE_SCENARIOS.length} cenários</span>
          </div>
          <h3 className="text-base font-bold text-[#F2EDE4]">
            Progresso, erros frequentes e backup
          </h3>
          <p className="text-sm text-[#B7C2C7] leading-relaxed">
            Veja sua evolução detalhada, teste o microfone ou exporte seu backup em JSON.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("progress")}
          className="min-h-[48px] px-5 py-3 rounded-xl bg-[#222A2F] border border-white/10 text-[#F2EDE4] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2A343A] transition whitespace-nowrap shrink-0"
        >
          <BarChart3 className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Ver meu progresso</span>
        </button>
      </section>
    </div>
  );
};
