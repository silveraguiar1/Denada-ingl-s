import React, { useEffect, useRef, useState } from "react";
import {
  BookmarkPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Keyboard,
  Loader2,
  Mic,
  Square,
  Volume2,
} from "lucide-react";
import { TOUR_STOPS } from "../data/pousadaPhotos";
import { postJsonApi } from "../services/api";
import {
  formatMicErrorPt,
  playGeminiTTS,
  stopTTSPlayback,
  VoiceClipRecorder,
} from "../services/audio";
import { AppState, ScenarioId } from "../types/app";
import { triggerHaptic } from "../utils/haptics";
import { MicPermissionCard } from "./MicPermissionCard";
import { BlockSkeleton } from "./SkeletonCard";

interface TourScreenProps {
  state: AppState;
  onSaveToSrs: (item: {
    ptPrompt: string;
    enSentence: string;
    scenario: ScenarioId;
    notesPt?: string;
    source: "custom";
  }) => boolean;
  onTrackSeconds: (seconds: number) => void;
}

interface TourCorrection {
  userSaid: string;
  corrected: string;
  ptPrompt: string;
  explanationPt: string;
}

interface TourNaturalPhrase {
  enSentence: string;
  ptPrompt: string;
  ptNote: string;
}

interface TourEvaluation {
  transcribedText: string;
  summaryPt: string;
  factualAccuracyPt: string;
  corrections: TourCorrection[];
  naturalPhrases: TourNaturalPhrase[];
}

export const TourScreen: React.FC<TourScreenProps> = ({
  state,
  onSaveToSrs,
  onTrackSeconds,
}) => {
  const [stopIndex, setStopIndex] = useState(0);
  const [recording, setRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [evaluating, setEvaluating] = useState(false);
  const [showTyping, setShowTyping] = useState(false);
  const [typedText, setTypedText] = useState("");
  const [showModelFirst, setShowModelFirst] = useState(false);

  const [evaluation, setEvaluation] = useState<TourEvaluation | null>(null);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [savedKeys, setSavedKeys] = useState<Record<string, boolean>>({});
  const [micError, setMicError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recorderRef = useRef<VoiceClipRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const sessionStartRef = useRef<number>(Date.now());

  const currentStop = TOUR_STOPS[stopIndex];

  useEffect(() => {
    sessionStartRef.current = Date.now();
    return () => {
      stopTTSPlayback();
      recorderRef.current?.cancel();
      if (timerRef.current) window.clearInterval(timerRef.current);
      const elapsed = Math.floor((Date.now() - sessionStartRef.current) / 1000);
      if (elapsed >= 5) {
        onTrackSeconds(elapsed);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectStop = (nextIdx: number) => {
    stopTTSPlayback();
    recorderRef.current?.cancel();
    if (timerRef.current) window.clearInterval(timerRef.current);
    setRecording(false);
    setRecordingSec(0);
    setEvaluation(null);
    setTypedText("");
    setShowTyping(false);
    setShowModelFirst(false);
    setErrorMsg(null);
    setStopIndex(nextIdx);
  };

  const handleToggleRecord = async () => {
    setMicError(null);
    setErrorMsg(null);

    if (!recording) {
      triggerHaptic("tap");
      const rec = new VoiceClipRecorder();
      recorderRef.current = rec;
      try {
        await rec.start();
        setRecording(true);
        setRecordingSec(0);
        setEvaluation(null);
        const startedAt = Date.now();
        timerRef.current = window.setInterval(() => {
          setRecordingSec(Math.floor((Date.now() - startedAt) / 1000));
        }, 500);
      } catch (err) {
        setMicError(formatMicErrorPt(err));
        recorderRef.current = null;
      }
      return;
    }

    triggerHaptic("tap");
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setRecording(false);
    setEvaluating(true);

    try {
      const clip = await recorderRef.current?.stop();
      recorderRef.current = null;
      if (!clip) return;

      const data = await postJsonApi<TourEvaluation>("/api/gemini/tour-evaluate", {
        audioBase64: clip.audioBase64,
        mimeType: clip.mimeType,
        stopId: currentStop.id,
        stopTitlePt: currentStop.titlePt,
        modelDescription: currentStop.modelDescription,
        level: state.level,
      });

      setEvaluation(data);
      setShowModelFirst(true);
      onTrackSeconds(Math.max(15, recordingSec));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao avaliar sua apresentação.");
    } finally {
      setEvaluating(false);
    }
  };

  const handleSubmitTyped = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedText.trim()) return;
    setEvaluating(true);
    setErrorMsg(null);

    try {
      const data = await postJsonApi<TourEvaluation>("/api/gemini/tour-evaluate", {
        typedResponse: typedText.trim(),
        stopId: currentStop.id,
        stopTitlePt: currentStop.titlePt,
        modelDescription: currentStop.modelDescription,
        level: state.level,
      });
      setEvaluation(data);
      setShowModelFirst(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao avaliar sua apresentação.");
    } finally {
      setEvaluating(false);
    }
  };

  const handlePlay = async (key: string, text: string, rate = 1) => {
    setPlayingKey(key);
    setErrorMsg(null);
    try {
      await playGeminiTTS(text, { rate });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao reproduzir áudio.");
    } finally {
      setPlayingKey(null);
    }
  };

  const handleSavePhrase = (
    key: string,
    ptPrompt: string,
    enSentence: string,
    notesPt?: string
  ) => {
    onSaveToSrs({
      ptPrompt,
      enSentence,
      scenario: currentStop.scenario,
      notesPt,
      source: "custom",
    });
    triggerHaptic("success");
    setSavedKeys((prev) => ({ ...prev, [key]: true }));
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-sm text-amber-400 font-semibold">
            Tour da Pousada · Nível {state.level} de 5
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2EDE4] mt-1 tracking-tight">
            Apresente os Ambientes ao Hóspede
          </h1>
          <p className="text-sm text-[#B7C2C7] mt-1">
            Observe a foto real da Pousada Denada e descreva em inglês (30 a 60 s) como se estivesse mostrando pessoalmente ao hóspede.
          </p>
        </div>
      </div>

      {/* Tour Stop Selector Thumbnails */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 sm:gap-3">
        {TOUR_STOPS.map((stop, idx) => {
          const active = idx === stopIndex;
          return (
            <button
              key={stop.id}
              type="button"
              onClick={() => selectStop(idx)}
              className={`rounded-xl overflow-hidden border transition active:scale-[0.97] text-left ${
                active
                  ? "border-amber-400 ring-2 ring-amber-400/40"
                  : "border-white/10 opacity-75 hover:opacity-100"
              }`}
            >
              <img
                src={stop.photo.src}
                alt={stop.titlePt}
                loading="lazy"
                className="w-full h-14 sm:h-16 object-cover"
              />
              <p className="px-2 py-1.5 text-sm font-semibold text-[#F2EDE4] truncate bg-[#161C20]">
                {idx + 1}. {stop.titlePt.split(" ")[0]}
              </p>
            </button>
          );
        })}
      </div>

      <MicPermissionCard error={micError} compact />

      {errorMsg && (
        <div role="alert" className="rounded-2xl bg-rose-950/50 border border-rose-500/30 p-4 text-sm text-rose-100">
          {errorMsg}
        </div>
      )}

      {/* Main Photo + Speaking Prompt Card */}
      <div className="rounded-3xl bg-[#161C20] border border-white/[0.08] shadow-xl shadow-black/25 overflow-hidden">
        <div className="relative bg-[#0D1114]">
          <img
            src={currentStop.photo.src}
            alt={currentStop.photo.alt}
            loading="lazy"
            className="w-full max-h-[340px] object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D1114]/90 via-transparent to-transparent" />
          <div className="absolute bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-4 rounded-2xl bg-[#0D1114]/70 backdrop-blur-md border border-white/10 p-3 sm:p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-amber-300">
                Parada {stopIndex + 1} de {TOUR_STOPS.length}
              </p>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#F2EDE4] truncate">
                {currentStop.titlePt}
              </h2>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Foto anterior"
                onClick={() => selectStop((stopIndex - 1 + TOUR_STOPS.length) % TOUR_STOPS.length)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-black/50 border border-white/15 text-[#F2EDE4] flex items-center justify-center hover:bg-black/75 active:scale-[0.97]"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Próxima foto"
                onClick={() => selectStop((stopIndex + 1) % TOUR_STOPS.length)}
                className="min-h-[44px] min-w-[44px] rounded-xl bg-black/50 border border-white/15 text-[#F2EDE4] flex items-center justify-center hover:bg-black/75 active:scale-[0.97]"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="space-y-2.5">
            <p className="text-sm text-[#E5E9EC] leading-relaxed">{currentStop.promptPt}</p>
            <div className="rounded-2xl bg-[#11161A] border border-white/[0.08] p-3.5 space-y-1.5">
              <p className="text-sm font-semibold text-amber-400">
                Pontos para mencionar (dados reais da pousada):
              </p>
              <ul className="space-y-1 text-sm text-[#C7D0D4] list-disc list-inside">
                {currentStop.focusPointsPt.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Record CTA */}
          <div className="space-y-3">
            {evaluating ? (
              <BlockSkeleton lines={4} label="Analisando sua apresentação do ambiente..." />
            ) : (
              <button
                type="button"
                onClick={() => void handleToggleRecord()}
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
                    <span>
                      Parar e avaliar ({formatTimer(recordingSec)} · meta 30–60s)
                    </span>
                  </>
                ) : (
                  <>
                    <Mic className="w-5 h-5" />
                    <span>Apresentar ambiente falando (30–60s)</span>
                  </>
                )}
              </button>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowTyping((v) => !v)}
                className="min-h-[44px] px-3 py-2 text-sm text-[#9AA6AC] hover:text-white active:scale-[0.97] flex items-center gap-1.5"
              >
                <Keyboard className="w-4 h-4" />
                <span>{showTyping ? "Ocultar teclado" : "Digitar descrição em vez de falar"}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowModelFirst((v) => !v)}
                className="min-h-[44px] px-3 py-2 text-sm text-[#9AA6AC] hover:text-white active:scale-[0.97] flex items-center gap-1.5"
              >
                <Eye className="w-4 h-4" />
                <span>{showModelFirst ? "Ocultar modelo" : "Ver descrição modelo"}</span>
              </button>
            </div>

            {showTyping && (
              <form onSubmit={(e) => void handleSubmitTyped(e)} className="space-y-2.5">
                <textarea
                  rows={3}
                  value={typedText}
                  onChange={(e) => setTypedText(e.target.value)}
                  placeholder="Escreva em inglês como você apresentaria este lugar ao hóspede..."
                  className="w-full rounded-xl bg-[#0D1114] border border-white/15 p-3.5 text-sm text-[#F2EDE4] placeholder:text-[#6B777D] focus:outline-none focus:border-amber-500"
                />
                <button
                  type="submit"
                  disabled={evaluating || !typedText.trim()}
                  className="min-h-[48px] px-5 rounded-xl bg-[#222B31] text-sm font-semibold text-[#F2EDE4] hover:bg-[#2C373F] disabled:opacity-50"
                >
                  Avaliar texto
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Model Description Card (shown on toggle or after evaluation) */}
      {(showModelFirst || evaluation) && (
        <section className="rounded-3xl bg-[#161C20] border border-amber-500/35 shadow-lg shadow-black/20 p-5 sm:p-6 space-y-3">
          <p className="text-sm font-bold text-amber-400">
            Descrição modelo · {currentStop.titlePt}
          </p>
          <p className="text-lg font-bold text-[#F2EDE4] leading-relaxed">
            {currentStop.modelDescription}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handlePlay("tour-model-n", currentStop.modelDescription, 1)}
              disabled={playingKey !== null}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1F272D] border border-white/10 text-sm font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] active:scale-[0.97] disabled:opacity-50"
            >
              {playingKey === "tour-model-n" ? (
                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-amber-400" />
              )}
              <span>Ouvir (1x)</span>
            </button>
            <button
              type="button"
              onClick={() => void handlePlay("tour-model-s", currentStop.modelDescription, 0.7)}
              disabled={playingKey !== null}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1F272D] border border-white/10 text-sm font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] active:scale-[0.97] disabled:opacity-50"
            >
              {playingKey === "tour-model-s" ? (
                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
              ) : (
                <span>🐢</span>
              )}
              <span>Lento (0,7x)</span>
            </button>
            <button
              type="button"
              onClick={() =>
                handleSavePhrase(
                  `model-${currentStop.id}`,
                  `Apresente: ${currentStop.titlePt}`,
                  currentStop.modelDescription,
                  currentStop.subtitlePt
                )
              }
              disabled={!!savedKeys[`model-${currentStop.id}`]}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 transition active:scale-[0.97] ${
                savedKeys[`model-${currentStop.id}`]
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  : "bg-amber-500 text-slate-950 hover:bg-amber-400"
              }`}
            >
              {savedKeys[`model-${currentStop.id}`] ? (
                <Check className="w-4 h-4" />
              ) : (
                <BookmarkPlus className="w-4 h-4" />
              )}
              <span>
                {savedKeys[`model-${currentStop.id}`] ? "Salvo no SRS" : "Salvar no SRS"}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* Gemini Feedback Section */}
      {evaluation && (
        <div className="space-y-5">
          <section className="rounded-2xl bg-[#161C20] border border-white/[0.08] shadow-lg shadow-black/20 p-5 space-y-3">
            <p className="text-sm font-bold text-emerald-300">O que você apresentou</p>
            <p className="text-sm text-[#E5E9EC] bg-[#0D1114] border border-white/10 rounded-xl p-3.5 leading-relaxed">
              &ldquo;{evaluation.transcribedText}&rdquo;
            </p>
            <p className="text-sm text-[#C7D0D4] leading-relaxed">{evaluation.summaryPt}</p>
            {evaluation.factualAccuracyPt && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-sm text-amber-100 leading-relaxed">
                <strong className="text-amber-300">Dados reais da pousada:</strong>{" "}
                {evaluation.factualAccuracyPt}
              </div>
            )}
          </section>

          {/* 3 Corrections */}
          <section className="space-y-3">
            <h3 className="text-base font-bold text-[#F2EDE4]">
              3 correções para melhorar sua fala
            </h3>
            <div className="space-y-3">
              {evaluation.corrections.slice(0, 3).map((corr, i) => {
                const key = `corr-${currentStop.id}-${i}`;
                const isSaved = !!savedKeys[key];
                return (
                  <div
                    key={key}
                    className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-4 space-y-2.5"
                  >
                    <p className="text-sm text-rose-300/90 line-through">{corr.userSaid}</p>
                    <p className="text-base font-bold text-emerald-300">{corr.corrected}</p>
                    <p className="text-sm text-[#C7D0D4] leading-relaxed">
                      {corr.explanationPt}
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handlePlay(`${key}-n`, corr.corrected, 1)}
                        disabled={playingKey !== null}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1F272D] text-sm font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] active:scale-[0.97] disabled:opacity-50"
                      >
                        <Volume2 className="w-4 h-4 text-amber-400" />
                        <span>Ouvir</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handlePlay(`${key}-s`, corr.corrected, 0.7)}
                        disabled={playingKey !== null}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1F272D] text-sm font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] active:scale-[0.97] disabled:opacity-50"
                      >
                        <span>🐢</span>
                        <span>Lento</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleSavePhrase(key, corr.ptPrompt, corr.corrected, corr.explanationPt)
                        }
                        disabled={isSaved}
                        className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 transition active:scale-[0.97] ${
                          isSaved
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : "bg-amber-500 text-slate-950 hover:bg-amber-400"
                        }`}
                      >
                        {isSaved ? <Check className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4" />}
                        <span>{isSaved ? "Salvo no SRS" : "Salvar no SRS"}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Natural Phrases */}
          <section className="space-y-3">
            <h3 className="text-base font-bold text-[#F2EDE4]">
              Frases mais naturais para receber hóspedes
            </h3>
            <div className="space-y-3">
              {evaluation.naturalPhrases.map((np, i) => {
                const key = `nat-${currentStop.id}-${i}`;
                const isSaved = !!savedKeys[key];
                return (
                  <div
                    key={key}
                    className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-4 space-y-2.5"
                  >
                    <p className="text-base font-bold text-[#F2EDE4]">{np.enSentence}</p>
                    <p className="text-sm text-[#C7D0D4] leading-relaxed">{np.ptNote}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handlePlay(`${key}-n`, np.enSentence, 1)}
                        disabled={playingKey !== null}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1F272D] text-sm font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] active:scale-[0.97] disabled:opacity-50"
                      >
                        <Volume2 className="w-4 h-4 text-amber-400" />
                        <span>Ouvir</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handlePlay(`${key}-s`, np.enSentence, 0.7)}
                        disabled={playingKey !== null}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1F272D] text-sm font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] active:scale-[0.97] disabled:opacity-50"
                      >
                        <span>🐢</span>
                        <span>Lento</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleSavePhrase(key, np.ptPrompt, np.enSentence, np.ptNote)
                        }
                        disabled={isSaved}
                        className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 transition active:scale-[0.97] ${
                          isSaved
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : "bg-[#222B31] border border-white/15 text-[#F2EDE4] hover:bg-[#2B363E]"
                        }`}
                      >
                        {isSaved ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <BookmarkPlus className="w-4 h-4 text-amber-400" />
                        )}
                        <span>{isSaved ? "Salvo no SRS" : "Salvar no SRS"}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
