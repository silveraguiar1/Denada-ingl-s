import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Eye,
  Keyboard,
  Loader2,
  Mic,
  Plus,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { postJsonApi } from "../services/api";
import {
  formatMicErrorPt,
  playGeminiTTS,
  stopTTSPlayback,
  VoiceClipRecorder,
} from "../services/audio";
import { getTodaySrsQueue, previewNextIntervalDays } from "../services/storage";
import { getPhotoForPhrase } from "../data/pousadaPhotos";
import { AppState, SCENARIOS, ScenarioId, SrsCard, SrsRating } from "../types/app";
import { triggerHaptic } from "../utils/haptics";
import { MicPermissionCard } from "./MicPermissionCard";
import { BlockSkeleton } from "./SkeletonCard";

interface SrsReviewScreenProps {
  state: AppState;
  dueTodayCount: number;
  onRateCard: (cardId: string, rating: SrsRating) => void;
  onAddCustomCard: (item: {
    ptPrompt: string;
    enSentence: string;
    scenario: ScenarioId;
    notesPt?: string;
    source: "custom";
  }) => boolean;
  onSetDailyLimit: (limit: 5 | 10 | 20) => void;
  onTrackSeconds: (seconds: number) => void;
}

interface SrsEvaluation {
  transcribedText: string;
  meaningCorrect: boolean;
  naturalnessScore: number;
  feedbackPt: string;
  recommendedRating: SrsRating;
}

export const SrsReviewScreen: React.FC<SrsReviewScreenProps> = ({
  state,
  dueTodayCount,
  onRateCard,
  onAddCustomCard,
  onSetDailyLimit,
  onTrackSeconds,
}) => {
  const [practiceAll, setPracticeAll] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [recording, setRecording] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [showTyping, setShowTyping] = useState(false);
  const [typedText, setTypedText] = useState("");

  const [evaluation, setEvaluation] = useState<SrsEvaluation | null>(null);
  const [loadingAudioMode, setLoadingAudioMode] = useState<"normal" | "slow" | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [newPt, setNewPt] = useState("");
  const [newEn, setNewEn] = useState("");
  const [newScenario, setNewScenario] = useState<ScenarioId>("checkin");

  const recorderRef = useRef<VoiceClipRecorder | null>(null);
  const sessionStartRef = useRef<number>(Date.now());

  useEffect(() => {
    sessionStartRef.current = Date.now();
    return () => {
      stopTTSPlayback();
      recorderRef.current?.cancel();
      const elapsed = Math.floor((Date.now() - sessionStartRef.current) / 1000);
      if (elapsed >= 5) {
        onTrackSeconds(elapsed);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const todayQueueInfo = useMemo(() => getTodaySrsQueue(state), [state]);

  const queue: SrsCard[] = useMemo(() => {
    if (!practiceAll) return todayQueueInfo.queue;
    return [...state.cards].sort((a, b) => a.nextReviewAt - b.nextReviewAt);
  }, [todayQueueInfo.queue, practiceAll, state.cards]);

  const currentCard = queue[0];

  const resetCardUI = () => {
    setRevealed(false);
    setEvaluation(null);
    setTypedText("");
    setShowTyping(false);
    setErrorMsg(null);
    stopTTSPlayback();
  };

  const handleSpeakAnswer = async () => {
    if (!currentCard) return;
    setMicError(null);
    setErrorMsg(null);

    if (!recording) {
      triggerHaptic("tap");
      const rec = new VoiceClipRecorder();
      recorderRef.current = rec;
      try {
        await rec.start();
        setRecording(true);
        setEvaluation(null);
      } catch (err) {
        setMicError(formatMicErrorPt(err));
        recorderRef.current = null;
      }
      return;
    }
    triggerHaptic("tap");

    setRecording(false);
    setEvaluating(true);
    try {
      const clip = await recorderRef.current?.stop();
      recorderRef.current = null;
      if (!clip) return;

      const data = await postJsonApi<SrsEvaluation>("/api/gemini/srs-evaluate", {
        audioBase64: clip.audioBase64,
        mimeType: clip.mimeType,
        ptPrompt: currentCard.ptPrompt,
        modelSentence: currentCard.enSentence,
      });
      setEvaluation(data);
      setRevealed(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao avaliar fala.");
    } finally {
      setEvaluating(false);
    }
  };

  const handleSubmitTyped = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentCard || !typedText.trim()) return;
    setEvaluating(true);
    setErrorMsg(null);
    try {
      const data = await postJsonApi<SrsEvaluation>("/api/gemini/srs-evaluate", {
        typedResponse: typedText.trim(),
        ptPrompt: currentCard.ptPrompt,
        modelSentence: currentCard.enSentence,
      });
      setEvaluation(data);
      setRevealed(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao avaliar resposta.");
    } finally {
      setEvaluating(false);
    }
  };

  const handlePlayModel = async (mode: "normal" | "slow") => {
    if (!currentCard) return;
    setLoadingAudioMode(mode);
    setErrorMsg(null);
    try {
      await playGeminiTTS(currentCard.enSentence, { rate: mode === "slow" ? 0.7 : 1 });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao tocar áudio.");
    } finally {
      setLoadingAudioMode(null);
    }
  };

  const handleRate = (rating: SrsRating) => {
    if (!currentCard) return;
    const elapsed = Math.floor((Date.now() - sessionStartRef.current) / 1000);
    sessionStartRef.current = Date.now();
    if (elapsed > 0) {
      onTrackSeconds(Math.min(120, Math.max(5, elapsed)));
    }
    onRateCard(currentCard.id, rating);
    resetCardUI();
  };

  const handleCreateCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPt.trim() || !newEn.trim()) return;
    onAddCustomCard({
      ptPrompt: newPt.trim(),
      enSentence: newEn.trim(),
      scenario: newScenario,
      source: "custom",
    });
    triggerHaptic("success");
    setNewPt("");
    setNewEn("");
    setShowAddModal(false);
  };

  const formatIntervalLabel = (days: number) => {
    if (days <= 1) return "1 dia";
    return `${days} dias`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-sm text-amber-400 font-semibold">
            Repetição Espaçada (SRS) · até {state.dailyNewCardLimit} novos/dia
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2EDE4] mt-1 tracking-tight">
            Revisão de Frases Faladas
          </h1>
          <p className="text-sm text-[#9AA6AC] mt-1">
            Começando por Check-in, Café da manhã e Quarto/Wi-Fi. Responda falando em inglês.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#161C20] border border-white/15 text-sm font-semibold text-[#F2EDE4] flex items-center justify-center gap-2 hover:bg-[#1E262C] active:scale-[0.97] transition shrink-0"
        >
          <Plus className="w-4 h-4 text-amber-400" />
          <span>Criar cartão</span>
        </button>
      </div>

      {/* Queue Status + Daily New Limit Selector */}
      <div className="rounded-2xl bg-[#161C20] border border-white/[0.08] shadow-lg shadow-black/20 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
        <div className="text-[#C7D0D4]">
          <span className="font-mono-num font-bold text-amber-400">{dueTodayCount}</span> devidos hoje
          <span className="mx-2 text-[#9AA6AC]">·</span>
          <span>
            Revisados hoje:{" "}
            <strong className="font-mono-num text-[#F2EDE4]">
              {state.daily.srsReviewedCount}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-[#9AA6AC]">Novos/dia:</span>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#0D1114] border border-white/10">
              {([5, 10, 20] as const).map((limit) => (
                <button
                  key={limit}
                  type="button"
                  onClick={() => onSetDailyLimit(limit)}
                  className={`min-h-[32px] px-2.5 rounded-md font-mono-num font-semibold transition ${
                    state.dailyNewCardLimit === limit
                      ? "bg-amber-500 text-slate-950"
                      : "text-[#9AA6AC] hover:text-white"
                  }`}
                >
                  {limit}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setPracticeAll((v) => !v);
              resetCardUI();
            }}
            className="text-amber-400 font-semibold hover:underline"
          >
            {practiceAll ? "Voltar para fila de hoje" : "Estudar todos"}
          </button>
        </div>
      </div>

      <MicPermissionCard error={micError} compact />

      {errorMsg && (
        <div role="alert" className="rounded-2xl bg-rose-950/50 border border-rose-500/30 p-4 text-sm text-rose-100">
          {errorMsg}
        </div>
      )}

      {/* Caught up empty state */}
      {!practiceAll && dueTodayCount === 0 ? (
        <div className="rounded-3xl bg-[#161C20] border border-white/10 p-8 text-center space-y-4">
          <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
          <h2 className="text-xl font-bold text-[#F2EDE4]">
            Revisão de hoje concluída!
          </h2>
          <p className="text-sm text-[#9AA6AC] max-w-md mx-auto leading-relaxed">
            Você completou os cartões devidos hoje ({state.dailyNewCardLimit} novos/dia). Você pode aumentar o limite acima ou descansar até amanhã.
          </p>
          <button
            type="button"
            onClick={() => setPracticeAll(true)}
            className="min-h-[48px] px-6 py-3 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm hover:bg-amber-400 transition"
          >
            Praticar frases extras mesmo assim
          </button>
        </div>
      ) : (
        currentCard && (() => {
          const cardPhoto = getPhotoForPhrase(currentCard.scenario, currentCard.enSentence);
          return (
          <div className="rounded-3xl bg-[#161C20] border border-white/[0.08] shadow-xl shadow-black/25 p-5 sm:p-7 space-y-6">
            {/* Card Metadata + Environment Thumbnail */}
            <div className="flex items-center gap-3.5">
              <img
                src={cardPhoto.src}
                alt={cardPhoto.alt}
                loading="lazy"
                className="w-16 h-12 sm:w-20 sm:h-14 rounded-xl object-cover border border-white/10 shrink-0"
              />
              <div className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-2 text-sm text-[#9AA6AC]">
                <span>
                  {SCENARIOS.find((s) => s.id === currentCard.scenario)?.shortTitle}
                  {" · "}
                  Nível {currentCard.level}
                </span>
                <span className="font-mono-num">
                  {currentCard.repetitions === 0
                    ? "Novo cartão"
                    : `Revisão #${currentCard.repetitions + 1}`}
                </span>
              </div>
            </div>

            {/* Front: Portuguese Situation */}
            <div className="space-y-2">
              <p className="text-sm font-semibold text-amber-400">Situação na recepção</p>
              <p className="font-display text-xl sm:text-2xl font-bold text-[#F2EDE4] leading-snug">
                {currentCard.ptPrompt}
              </p>
            </div>

            {/* Speak Response CTA */}
            {!revealed && (
              <div className="space-y-3 pt-2">
                {evaluating ? (
                  <BlockSkeleton lines={3} label="Avaliando sua resposta em inglês..." />
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleSpeakAnswer()}
                    disabled={evaluating}
                    className={`w-full min-h-[58px] px-6 py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-3 transition active:scale-[0.97] disabled:opacity-60 shadow-lg ${
                      recording
                        ? "bg-rose-600 text-white hover:bg-rose-500 shadow-rose-900/30"
                        : "bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-amber-900/20"
                    }`}
                  >
                    {recording ? (
                      <>
                        <Square className="w-5 h-5 fill-current" />
                        <span>Parar e enviar resposta</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-5 h-5" />
                        <span>Responder falando em inglês</span>
                      </>
                    )}
                  </button>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowTyping((v) => !v)}
                    className="min-h-[44px] px-3 py-2 text-sm text-[#9AA6AC] hover:text-white active:scale-[0.97] flex items-center gap-1.5"
                  >
                    <Keyboard className="w-4 h-4" />
                    <span>{showTyping ? "Ocultar teclado" : "Não posso falar agora (digitar)"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRevealed(true)}
                    className="min-h-[44px] px-3 py-2 text-sm text-[#9AA6AC] hover:text-white active:scale-[0.97] flex items-center gap-1.5"
                  >
                    <Eye className="w-4 h-4" />
                    <span>Ver resposta modelo</span>
                  </button>
                </div>

                {showTyping && (
                  <form onSubmit={(e) => void handleSubmitTyped(e)} className="flex gap-2">
                    <input
                      type="text"
                      value={typedText}
                      onChange={(e) => setTypedText(e.target.value)}
                      placeholder="Digite sua resposta em inglês..."
                      className="flex-1 min-h-[48px] rounded-xl bg-[#0D1114] border border-white/15 px-4 text-sm text-[#F2EDE4] placeholder:text-[#6B777D] focus:outline-none focus:border-amber-500"
                    />
                    <button
                      type="submit"
                      disabled={evaluating || !typedText.trim()}
                      className="min-h-[48px] px-4 rounded-xl bg-[#222B31] text-sm font-semibold text-[#F2EDE4] hover:bg-[#2C373F] disabled:opacity-50"
                    >
                      Avaliar
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* Back: Evaluation + Model Sentence + Normal & Slow Audio + SM-2 Buttons */}
            {revealed && (
              <div className="space-y-5 pt-2 border-t border-white/10">
                {evaluation && (
                  <div
                    className={`rounded-2xl p-4 border space-y-2 ${
                      evaluation.meaningCorrect
                        ? "bg-emerald-500/10 border-emerald-500/30"
                        : "bg-amber-500/10 border-amber-500/30"
                    }`}
                  >
                    <div className="flex items-center justify-between text-sm font-bold">
                      <span
                        className={
                          evaluation.meaningCorrect ? "text-emerald-300" : "text-amber-300"
                        }
                      >
                        {evaluation.meaningCorrect
                          ? "Sentido aprovado para atender o hóspede"
                          : "Vale ajustar para ficar mais claro"}
                      </span>
                      <span className="font-mono-num text-[#F2EDE4]">
                        Naturalidade: {evaluation.naturalnessScore}/5
                      </span>
                    </div>
                    <p className="text-sm text-[#9AA6AC]">
                      Você disse: <strong className="text-[#F2EDE4]">{evaluation.transcribedText}</strong>
                    </p>
                    <p className="text-sm text-[#E5E9EC] leading-relaxed">{evaluation.feedbackPt}</p>
                  </div>
                )}

                <div className="rounded-2xl bg-[#11161A] border border-white/[0.08] p-4 space-y-3">
                  <div>
                    <p className="text-sm text-[#9AA6AC]">Resposta modelo</p>
                    <p className="text-lg sm:text-xl font-bold text-[#F2EDE4] mt-1">
                      {currentCard.enSentence}
                    </p>
                  </div>

                  {currentCard.notesPt && (
                    <p className="text-sm text-[#B7C2C7] leading-relaxed">
                      {currentCard.notesPt}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handlePlayModel("normal")}
                      disabled={loadingAudioMode !== null}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-sm font-semibold flex items-center gap-1.5 hover:bg-amber-500/25 active:scale-[0.97] disabled:opacity-50"
                    >
                      {loadingAudioMode === "normal" ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                      <span>Ouvir</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handlePlayModel("slow")}
                      disabled={loadingAudioMode !== null}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1F272D] border border-white/10 text-[#F2EDE4] text-sm font-semibold flex items-center gap-1.5 hover:bg-[#273138] active:scale-[0.97] disabled:opacity-50"
                    >
                      {loadingAudioMode === "slow" ? (
                        <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                      ) : (
                        <span>🐢</span>
                      )}
                      <span>Lento (0,7x)</span>
                    </button>
                  </div>
                </div>

                {/* SM-2 Rating Buttons */}
                <div className="space-y-2">
                  <p className="text-sm text-[#9AA6AC]">Como foi lembrar dessa frase?</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(
                      [
                        { id: "again", label: "Errei", tone: "border-rose-500/40 bg-rose-500/15 text-rose-200" },
                        { id: "hard", label: "Difícil", tone: "border-amber-500/40 bg-amber-500/15 text-amber-200" },
                        { id: "good", label: "Bom", tone: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200" },
                        { id: "easy", label: "Fácil", tone: "border-sky-500/40 bg-sky-500/15 text-sky-200" },
                      ] as const
                    ).map((btn) => {
                      const nextDays = previewNextIntervalDays(currentCard, btn.id);
                      const isRecommended = evaluation?.recommendedRating === btn.id;
                      return (
                        <button
                          key={btn.id}
                          type="button"
                          onClick={() => handleRate(btn.id)}
                          className={`min-h-[58px] rounded-xl border p-3 flex flex-col items-center justify-center transition active:scale-[0.97] ${
                            btn.tone
                          } ${isRecommended ? "ring-2 ring-amber-400" : ""}`}
                        >
                          <span className="text-base font-bold">{btn.label}</span>
                          <span className="text-sm opacity-85 font-mono-num mt-0.5">
                            {formatIntervalLabel(nextDays)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
          );
        })()
      )}

      {/* Modal: Create Custom Card */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <form
            onSubmit={handleCreateCard}
            className="w-full max-w-md rounded-2xl bg-[#161C20] border border-white/10 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#F2EDE4]">Novo cartão SRS</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#9AA6AC] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-sm text-[#9AA6AC] mb-1">Cenário</label>
                <select
                  value={newScenario}
                  onChange={(e) => setNewScenario(e.target.value as ScenarioId)}
                  className="w-full min-h-[44px] rounded-xl bg-[#0D1114] border border-white/15 px-3 text-sm text-[#F2EDE4]"
                >
                  {SCENARIOS.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-[#9AA6AC] mb-1">Situação em português</label>
                <input
                  type="text"
                  required
                  value={newPt}
                  onChange={(e) => setNewPt(e.target.value)}
                  placeholder="Ex: Diga que o portão fecha à meia-noite"
                  className="w-full min-h-[44px] rounded-xl bg-[#0D1114] border border-white/15 px-3 text-sm text-[#F2EDE4]"
                />
              </div>
              <div>
                <label className="block text-sm text-[#9AA6AC] mb-1">Frase em inglês</label>
                <input
                  type="text"
                  required
                  value={newEn}
                  onChange={(e) => setNewEn(e.target.value)}
                  placeholder="Ex: The main gate locks at midnight."
                  className="w-full min-h-[44px] rounded-xl bg-[#0D1114] border border-white/15 px-3 text-sm text-[#F2EDE4]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-amber-500 text-slate-950 font-bold text-sm hover:bg-amber-400 active:scale-[0.97] transition"
            >
              Salvar no baralho SRS
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
