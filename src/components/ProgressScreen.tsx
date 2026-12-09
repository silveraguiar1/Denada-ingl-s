import React, { useRef, useState } from "react";
import {
  ArrowLeft,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Download,
  Mic,
  Upload,
} from "lucide-react";
import { checkMicPermissionState, formatMicErrorPt } from "../services/audio";
import { exportStateJson, parseImportedStateJson } from "../services/storage";
import { AppState, ScenarioId, VOICE_SCENARIOS } from "../types/app";
import { triggerHaptic } from "../utils/haptics";
import { PWAInstallButton } from "./PWAInstallButton";

interface ProgressScreenProps {
  state: AppState;
  onImportState: (newState: AppState) => void;
  onSaveToSrs: (item: {
    ptPrompt: string;
    enSentence: string;
    scenario: ScenarioId;
    notesPt?: string;
    source: "voice_feedback";
  }) => boolean;
  onBackToToday: () => void;
}

const LEVEL_DESCRIPTIONS: Record<number, string> = {
  1: "Hóspede fala devagar com frases curtas e vocabulário essencial.",
  2: "Ritmo claro com frases simples conectadas e expressões comuns de viagem.",
  3: "Ritmo natural de conversa com perguntas indiretas e situações variadas.",
  4: "Velocidade nativa com expressões idiomáticas leves e pedidos detalhados.",
  5: "Conversa totalmente natural, rápida e com situações complexas de recepção.",
};

export const ProgressScreen: React.FC<ProgressScreenProps> = ({
  state,
  onImportState,
  onSaveToSrs,
  onBackToToday,
}) => {
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [micTestMsg, setMicTestMsg] = useState<string | null>(null);
  const [savedErrIds, setSavedErrIds] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const masteredCount = state.cards.filter(
    (c) => c.repetitions >= 3 || c.intervalDays >= 7
  ).length;

  const handleExport = () => {
    const json = exportStateJson(state);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `denada-english-backup-${dateStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
    triggerHaptic("success");
    setBackupMsg("Backup exportado com sucesso!");
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedStateJson(text);
      onImportState(parsed);
      triggerHaptic("success");
      setBackupMsg(
        `Backup restaurado! ${parsed.cards.length} cartões e ${parsed.conversations.length} conversas carregadas.`
      );
    } catch (err) {
      setBackupMsg(
        err instanceof Error ? err.message : "Não foi possível ler este arquivo JSON."
      );
    } finally {
      e.target.value = "";
    }
  };

  const handleTestMic = async () => {
    setMicTestMsg("Verificando microfone...");
    try {
      const perm = await checkMicPermissionState();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMicTestMsg(
        `Microfone funcionando perfeitamente! (Permissão: ${
          perm === "granted" ? "liberada" : "ativa"
        })`
      );
    } catch (err) {
      setMicTestMsg(formatMicErrorPt(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <button
          type="button"
          onClick={onBackToToday}
          className="md:hidden min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-amber-400 hover:text-amber-300 active:scale-[0.97]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar para Hoje</span>
        </button>
        <div>
          <p className="text-sm text-amber-400 font-semibold">
            Evolução na Pousada Denada
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2EDE4] mt-1 tracking-tight">
            Seu Progresso
          </h1>
        </div>
      </div>

      {/* Level Banner */}
      <section className="rounded-3xl bg-[#161C20] border border-white/[0.08] shadow-xl shadow-black/25 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm text-[#9AA6AC]">Nível atual (sobe pelas notas das conversas)</p>
            <p className="font-display text-2xl sm:text-3xl font-bold text-[#F2EDE4] mt-1">
              Nível {state.level} de 5
            </p>
          </div>
          <span className="font-mono-num text-lg font-bold text-amber-400">
            {Math.round((state.level / 5) * 100)}%
          </span>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {[1, 2, 3, 4, 5].map((lvl) => (
            <div
              key={lvl}
              className={`h-2.5 rounded-full ${
                lvl <= state.level ? "bg-amber-500" : "bg-[#0D1114]"
              }`}
            />
          ))}
        </div>

        <p className="text-sm text-[#C7D0D4] leading-relaxed">
          {LEVEL_DESCRIPTIONS[state.level]}
        </p>
      </section>

      {/* Core Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: "Minutos falados", value: Math.round(state.totalMinutesSpoken) },
          { label: "Sequência (dias)", value: state.streakDays },
          { label: "Frases dominadas", value: masteredCount },
          {
            label: "Cenários praticados",
            value: `${state.practicedScenarios.length}/${VOICE_SCENARIOS.length}`,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl bg-[#161C20] border border-white/[0.08] shadow-md shadow-black/15 p-4"
          >
            <p className="text-sm text-[#9AA6AC]">{stat.label}</p>
            <p className="text-2xl font-bold text-[#F2EDE4] font-mono-num mt-2">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Practiced Scenarios Checklist */}
      <section className="rounded-2xl bg-[#161C20] border border-white/[0.08] shadow-lg shadow-black/20 p-5 space-y-3">
        <h2 className="text-base font-bold text-[#F2EDE4]">Cenários da pousada</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {VOICE_SCENARIOS.map((sc) => {
            const done = state.practicedScenarios.includes(sc.id);
            return (
              <div
                key={sc.id}
                className={`rounded-xl px-3.5 py-2.5 border text-sm flex items-center justify-between gap-2 ${
                  done
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                    : "bg-[#11161A] border-white/5 text-[#9AA6AC]"
                }`}
              >
                <span className="truncate font-medium">{sc.shortTitle}</span>
                {done ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <span className="text-sm opacity-70 shrink-0">Pendente</span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Frequent Errors */}
      <section className="rounded-2xl bg-[#161C20] border border-white/[0.08] shadow-lg shadow-black/20 p-5 space-y-3">
        <h2 className="text-base font-bold text-[#F2EDE4]">
          Erros mais frequentes ({state.frequentErrors.length})
        </h2>
        {state.frequentErrors.length === 0 ? (
          <p className="text-sm text-[#9AA6AC]">
            Complete sua primeira Conversa por Voz para mapear seus pontos de melhoria aqui.
          </p>
        ) : (
          <div className="space-y-2.5">
            {state.frequentErrors.slice(0, 8).map((err) => {
              const saved = !!savedErrIds[err.id];
              return (
                <div
                  key={err.id}
                  className="rounded-xl bg-[#11161A] border border-white/5 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <p className="text-sm text-[#9AA6AC]">
                      {err.category} · {err.count}x
                    </p>
                    <p className="text-sm font-bold text-emerald-300">{err.corrected}</p>
                    <p className="text-sm text-[#C7D0D4]">{err.explanationPt}</p>
                  </div>
                  <button
                    type="button"
                    disabled={saved}
                    onClick={() => {
                      onSaveToSrs({
                        ptPrompt: err.explanationPt,
                        enSentence: err.corrected,
                        scenario: "small_talk",
                        notesPt: `Evite: "${err.userSaid}"`,
                        source: "voice_feedback",
                      });
                      triggerHaptic("success");
                      setSavedErrIds((prev) => ({ ...prev, [err.id]: true }));
                    }}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 shrink-0 transition active:scale-[0.97] ${
                      saved
                        ? "bg-emerald-500/20 text-emerald-300"
                        : "bg-[#1F272D] text-[#F2EDE4] hover:bg-[#28323A]"
                    }`}
                  >
                    {saved ? <Check className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4 text-amber-400" />}
                    <span>{saved ? "No SRS" : "Salvar no SRS"}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Conversation History */}
      {state.conversations.length > 0 && (
        <section className="rounded-2xl bg-[#161C20] border border-white/[0.08] shadow-lg shadow-black/20 p-5 space-y-3">
          <h2 className="text-base font-bold text-[#F2EDE4]">Últimas conversas</h2>
          <div className="space-y-2.5">
            {state.conversations.slice(0, 6).map((conv) => {
              const sc = VOICE_SCENARIOS.find((s) => s.id === conv.scenario);
              const avg = (
                (conv.feedback.fluencyScore +
                  conv.feedback.clarityScore +
                  conv.feedback.warmthScore) /
                3
              ).toFixed(1);
              return (
                <div
                  key={conv.id}
                  className="rounded-xl bg-[#11161A] border border-white/5 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F2EDE4] truncate">
                      {sc?.shortTitle || conv.scenario}
                    </p>
                    <p className="text-sm text-[#9AA6AC] mt-0.5">
                      {new Date(conv.createdAt).toLocaleDateString("pt-BR")} ·{" "}
                      {Math.max(1, Math.round(conv.durationSeconds / 60))} min
                    </p>
                  </div>
                  <span className="font-mono-num text-sm font-bold text-amber-400 shrink-0">
                    Nota {avg}/5
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Backup, PWA Install & Mic Diagnostics */}
      <section className="rounded-2xl bg-[#161C20] border border-white/[0.08] shadow-lg shadow-black/20 p-5 space-y-4">
        <h2 className="text-base font-bold text-[#F2EDE4]">
          Celular, microfone e backup local
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#1F272D] border border-white/10 text-sm font-semibold text-[#F2EDE4] flex items-center justify-center gap-2 hover:bg-[#28323A] active:scale-[0.97] transition"
          >
            <Download className="w-4 h-4 text-amber-400" />
            <span>Exportar backup (.json)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#1F272D] border border-white/10 text-sm font-semibold text-[#F2EDE4] flex items-center justify-center gap-2 hover:bg-[#28323A] active:scale-[0.97] transition"
          >
            <Upload className="w-4 h-4 text-amber-400" />
            <span>Importar backup (.json)</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => void handleTestMic()}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#1F272D] border border-white/10 text-sm font-semibold text-[#F2EDE4] flex items-center justify-center gap-2 hover:bg-[#28323A] active:scale-[0.97] transition"
          >
            <Mic className="w-4 h-4 text-emerald-400" />
            <span>Testar microfone</span>
          </button>
        </div>

        <PWAInstallButton />

        {backupMsg && <p className="text-sm text-emerald-300">{backupMsg}</p>}
        {micTestMsg && <p className="text-sm text-[#C7D0D4]">{micTestMsg}</p>}
      </section>
    </div>
  );
};
