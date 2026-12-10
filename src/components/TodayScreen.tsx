import React from "react";
import {
  ArrowRight,
  Award,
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
  Zap,
} from "lucide-react";
import { AppState, TabId, VOICE_SCENARIOS } from "../types/app";
import { triggerHaptic } from "../utils/haptics";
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
  const wordsDone = state.vocab.xpToday >= state.vocab.dailyXpGoal || state.vocab.lessonsCompletedToday >= 1;

  const totalTodaySec =
    state.daily.srsSeconds + state.daily.shadowingSeconds + state.daily.voiceSeconds;
  const todayMinutes = Math.floor(totalTodaySec / 60);
  // Meta de hoje calculada estritamente pelos minutos praticados hoje (0 min = 0%)
  const dailyGoalPercent = Math.min(100, Math.round((todayMinutes / 15) * 100));
  const goalCompleted = dailyGoalPercent >= 100;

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

  const handleGo = (tab: TabId) => {
    triggerHaptic("tap");
    onNavigate(tab);
  };

  return (
    <div className="space-y-6">
      {/* Desktop 2-column grid / Mobile stack */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Hero Card with frosted glass content panel over Pousada Denada pool photo */}
        <div className="lg:col-span-7 relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#141A1E] min-h-[280px] flex flex-col justify-end shadow-[0_18px_50px_-20px_rgba(0,0,0,0.85)]">
          <img
            src="/fotos/piscina-praia.webp"
            alt="Piscina única da Pousada Denada de frente para a praia de Barra Grande"
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D1114] via-[#0D1114]/65 to-black/20" />

          <div className="relative p-5 sm:p-7">
            <div className="rounded-2xl bg-[#0D1114]/60 backdrop-blur-md border border-white/10 p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-sm text-amber-300 font-semibold">
                <span>Pousada Denada</span>
                <span aria-hidden="true">·</span>
                <span>Nível {state.level} ({LEVEL_NAMES[state.level] || "Recepção"})</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold text-[#F2EDE4] leading-tight">
                Treino diário de 15 minutos para atender hóspedes sem travar
              </h1>

              <p className="text-sm sm:text-base text-[#D2DBE0] max-w-xl leading-relaxed">
                Combine revisão rápida, ritmo de fala e conversa em tempo real com hóspedes virtuais no seu nível atual.
              </p>

              <div className="pt-1 flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => handleGo(nextStepTab)}
                  className="min-h-[52px] px-6 py-3 rounded-2xl bg-amber-500 text-slate-950 font-bold text-sm sm:text-base flex items-center justify-center gap-2 hover:bg-amber-400 active:scale-[0.97] transition whitespace-nowrap shadow-[0_8px_24px_-8px_rgba(245,158,11,0.45)]"
                >
                  <span>{nextStepLabel}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => handleGo("phrases")}
                  className="min-h-[52px] px-5 py-3 rounded-2xl bg-[#182026]/85 backdrop-blur-md border border-white/15 text-[#F2EDE4] font-semibold text-sm sm:text-base flex items-center justify-center gap-2 hover:bg-[#222C34] active:scale-[0.97] transition whitespace-nowrap"
                >
                  <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Cola de bolso</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Daily Metrics Summary */}
        <div className="lg:col-span-5 flex flex-col justify-between gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-5 flex flex-col justify-between shadow-[0_10px_30px_-16px_rgba(0,0,0,0.65)]">
              <div className="flex items-center justify-between text-sm text-[#9AA6AC]">
                <span>Sequência</span>
                <Flame className="w-4 h-4 text-amber-400" />
              </div>
              <div className="mt-3">
                <p className="text-3xl font-bold text-[#F2EDE4] font-mono-num">
                  {state.streakDays}
                </p>
                <p className="text-sm text-[#9AA6AC] mt-1">
                  {state.streakDays === 1 ? "dia seguido" : "dias seguidos"}
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-5 flex flex-col justify-between shadow-[0_10px_30px_-16px_rgba(0,0,0,0.65)]">
              <div className="flex items-center justify-between text-sm text-[#9AA6AC]">
                <span>Minutos falados</span>
                <Clock className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="mt-3">
                <p className="text-3xl font-bold text-[#F2EDE4] font-mono-num">
                  {Math.round(state.totalMinutesSpoken)}
                </p>
                <p className="text-sm text-[#9AA6AC] mt-1">
                  {todayMinutes} min hoje
                </p>
              </div>
            </div>
          </div>

          <div
            className={`rounded-2xl p-5 space-y-3 flex-1 flex flex-col justify-center border shadow-[0_10px_30px_-16px_rgba(0,0,0,0.65)] transition ${
              goalCompleted
                ? "bg-gradient-to-br from-amber-500/15 via-[#161C20] to-[#161C20] border-amber-400/45 animate-celebrate"
                : "bg-[#161C20] border-white/[0.08]"
            }`}
          >
            <div className="flex items-center justify-between text-sm sm:text-base">
              <span className="font-semibold text-[#F2EDE4] flex items-center gap-2">
                {goalCompleted && <Award className="w-5 h-5 text-amber-400 shrink-0" />}
                <span>Meta de hoje (15 min)</span>
              </span>
              <span className="font-mono-num text-amber-400 font-bold">{dailyGoalPercent}%</span>
            </div>
            <div className="h-3 w-full rounded-full bg-[#0D1114] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  goalCompleted
                    ? "bg-gradient-to-r from-amber-400 to-emerald-400"
                    : "bg-amber-500"
                }`}
                style={{ width: `${dailyGoalPercent}%` }}
              />
            </div>
            <p className="text-sm text-[#C7D0D4] leading-relaxed">
              {goalCompleted
                ? "Meta diária de 15 minutos concluída! Excelente consistência na Pousada Denada."
                : `Faltam ${Math.max(1, 15 - todayMinutes)} minutos para completar a rotina de hoje.`}
            </p>
            <div className="pt-1">
              <PWAInstallButton />
            </div>
          </div>
        </div>
      </div>

      {/* 4-Step Guided Daily Routine */}
      <section className="space-y-3.5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-lg sm:text-xl font-bold text-[#F2EDE4]">Sessão guiada de hoje</h2>
          <span className="text-sm text-[#9AA6AC]">4 etapas · método científico</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Step 1: SRS */}
          <button
            type="button"
            onClick={() => handleGo("srs")}
            className="text-left rounded-2xl bg-[#161C20] border border-white/[0.08] p-5 hover:border-amber-500/40 hover:bg-[#1B2227] active:scale-[0.98] transition flex flex-col justify-between gap-4 min-h-[176px] shadow-[0_10px_30px_-16px_rgba(0,0,0,0.65)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              {srsDone ? (
                <span className="flex items-center gap-1 text-sm font-semibold text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  Feito
                </span>
              ) : (
                <span className="text-sm font-mono-num text-[#9AA6AC]">3 min</span>
              )}
            </div>

            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#F2EDE4]">1. Revisão SRS</h3>
              <p className="text-sm text-[#B7C2C7] mt-1.5 leading-relaxed">
                {dueCount > 0
                  ? `${dueCount} frases devidas hoje para responder falando.`
                  : "Fila de hoje em dia! Pratique frases extras."}
              </p>
            </div>

            <div className="flex items-center justify-between text-sm text-amber-400 font-semibold pt-2 border-t border-white/[0.06]">
              <span className="font-mono-num text-[#9AA6AC]">
                {formatGoalTime(state.daily.srsSeconds, 3)}
              </span>
              <span>Abrir revisão →</span>
            </div>
          </button>

          {/* Step 2: Shadowing */}
          <button
            type="button"
            onClick={() => handleGo("shadowing")}
            className="text-left rounded-2xl bg-[#161C20] border border-white/[0.08] p-5 hover:border-amber-500/40 hover:bg-[#1B2227] active:scale-[0.98] transition flex flex-col justify-between gap-4 min-h-[176px] shadow-[0_10px_30px_-16px_rgba(0,0,0,0.65)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                <Headphones className="w-5 h-5" />
              </div>
              {shadowingDone ? (
                <span className="flex items-center gap-1 text-sm font-semibold text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  Feito
                </span>
              ) : (
                <span className="text-sm font-mono-num text-[#9AA6AC]">4 min</span>
              )}
            </div>

            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#F2EDE4]">2. Shadowing</h3>
              <p className="text-sm text-[#B7C2C7] mt-1.5 leading-relaxed">
                Ouça voz nativa normal ou lenta, repita e compare cada palavra.
              </p>
            </div>

            <div className="flex items-center justify-between text-sm text-amber-400 font-semibold pt-2 border-t border-white/[0.06]">
              <span className="font-mono-num text-[#9AA6AC]">
                {formatGoalTime(state.daily.shadowingSeconds, 4)}
              </span>
              <span>Treinar pronúncia →</span>
            </div>
          </button>

          {/* Step 3: Voice */}
          <button
            type="button"
            onClick={() => handleGo("voice")}
            className="text-left rounded-2xl bg-[#161C20] border border-white/[0.08] p-5 hover:border-amber-500/40 hover:bg-[#1B2227] active:scale-[0.98] transition flex flex-col justify-between gap-4 min-h-[176px] shadow-[0_10px_30px_-16px_rgba(0,0,0,0.65)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                <Mic className="w-5 h-5" />
              </div>
              {voiceDone ? (
                <span className="flex items-center gap-1 text-sm font-semibold text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  Feito
                </span>
              ) : (
                <span className="text-sm font-mono-num text-[#9AA6AC]">8 min</span>
              )}
            </div>

            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#F2EDE4]">3. Conversa por Voz</h3>
              <p className="text-sm text-[#B7C2C7] mt-1.5 leading-relaxed">
                Atenda um hóspede estrangeiro em tempo real com feedback no final.
              </p>
            </div>

            <div className="flex items-center justify-between text-sm text-amber-400 font-semibold pt-2 border-t border-white/[0.06]">
              <span className="font-mono-num text-[#9AA6AC]">
                {formatGoalTime(state.daily.voiceSeconds, 8)}
              </span>
              <span>Atender hóspede →</span>
            </div>
          </button>

          {/* Step 4: Words (Duolingo-style vocabulary) */}
          <button
            type="button"
            onClick={() => handleGo("words")}
            className="text-left rounded-2xl bg-[#161C20] border border-white/[0.08] p-5 hover:border-amber-500/40 hover:bg-[#1B2227] active:scale-[0.98] transition flex flex-col justify-between gap-4 min-h-[176px] shadow-[0_10px_30px_-16px_rgba(0,0,0,0.65)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5" />
              </div>
              {wordsDone ? (
                <span className="flex items-center gap-1 text-sm font-semibold text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  Feito
                </span>
              ) : (
                <span className="text-sm font-mono-num text-[#9AA6AC]">5 min</span>
              )}
            </div>

            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#F2EDE4]">
                Lição de palavras (5 min)
              </h3>
              <p className="text-sm text-[#B7C2C7] mt-1.5 leading-relaxed">
                Treine vocabulário da pousada e de Barra Grande com áudio e blocos de frases.
              </p>
            </div>

            <div className="flex items-center justify-between text-sm text-amber-400 font-semibold pt-2 border-t border-white/[0.06]">
              <span className="font-mono-num text-[#9AA6AC]">
                {state.vocab.xpToday}/{state.vocab.dailyXpGoal} XP
              </span>
              <span>Abrir Palavras →</span>
            </div>
          </button>
        </div>
      </section>

      {/* Quick Pocket Cheat Sheet Banner */}
      <section className="rounded-2xl bg-[#161C20] border border-white/[0.08] overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch shadow-[0_12px_34px_-16px_rgba(0,0,0,0.65)]">
        <div className="md:col-span-4 relative min-h-[160px]">
          <img
            src="/fotos/cafe-da-manha-bandeja.webp"
            alt="Café da manhã servido em bandeja no restaurante da Pousada Denada"
            loading="lazy"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D1114]/60 via-transparent to-transparent" />
        </div>
        <div className="md:col-span-8 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <h3 className="text-base sm:text-lg font-bold text-[#F2EDE4]">
              Hóspede chegou no balcão agora?
            </h3>
            <p className="text-sm text-[#B7C2C7] leading-relaxed">
              Use o botão <strong className="text-[#F2EDE4]">“Como eu digo...?”</strong> para falar em português e ouvir na hora a resposta educada em inglês.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleGo("phrases")}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-[#222A2F] border border-white/10 text-[#F2EDE4] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2A343A] active:scale-[0.97] transition whitespace-nowrap shrink-0"
          >
            <MessageSquare className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Frases Rápidas</span>
          </button>
        </div>
      </section>

      {/* Tour da Pousada Exercise Launcher */}
      <section className="rounded-2xl bg-[#161C20] border border-white/[0.08] overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch shadow-[0_12px_34px_-16px_rgba(0,0,0,0.65)]">
        <div className="md:col-span-4 relative min-h-[160px]">
          <img
            src="/fotos/quarto-bangalo.webp"
            alt="Bangalô rústico da Pousada Denada"
            loading="lazy"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D1114]/60 via-transparent to-transparent" />
        </div>
        <div className="md:col-span-8 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-sm text-amber-400 font-semibold">
              Novo exercício · 30 a 60 segundos
            </p>
            <h3 className="text-base sm:text-lg font-bold text-[#F2EDE4]">
              Tour da pousada: apresente cada ambiente em inglês
            </h3>
            <p className="text-sm text-[#B7C2C7] leading-relaxed">
              Veja uma foto real da Pousada Denada, descreva como se estivesse mostrando ao hóspede e receba 3 correções + áudio modelo.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleGo("tour")}
            className="min-h-[48px] px-5 py-3 rounded-xl bg-amber-500 text-slate-950 text-sm font-bold flex items-center justify-center gap-2 hover:bg-amber-400 active:scale-[0.97] transition whitespace-nowrap shrink-0"
          >
            <Camera className="w-4 h-4 shrink-0" />
            <span>Fazer Tour</span>
          </button>
        </div>
      </section>

      {/* Progresso & Backup inside Hoje */}
      <section className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_10px_30px_-16px_rgba(0,0,0,0.65)]">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm text-amber-400 font-semibold">
            <span>Nível {state.level} de 5</span>
            <span aria-hidden="true">·</span>
            <span>{state.practicedScenarios.length}/{VOICE_SCENARIOS.length} cenários</span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-[#F2EDE4]">
            Progresso, erros frequentes e backup
          </h3>
          <p className="text-sm text-[#B7C2C7] leading-relaxed">
            Veja sua evolução detalhada, teste o microfone ou exporte seu backup em JSON.
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleGo("progress")}
          className="min-h-[48px] px-5 py-3 rounded-xl bg-[#222A2F] border border-white/10 text-[#F2EDE4] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2A343A] active:scale-[0.97] transition whitespace-nowrap shrink-0"
        >
          <BarChart3 className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Ver meu progresso</span>
        </button>
      </section>
    </div>
  );
};
