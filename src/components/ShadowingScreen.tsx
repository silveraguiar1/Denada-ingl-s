import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BookmarkPlus,
  Check,
  ChevronRight,
  Loader2,
  Mic,
  RefreshCw,
  Square,
  Volume2,
} from "lucide-react";
import { getPhotoForPhrase } from "../data/pousadaPhotos";
import { STARTER_SHADOWING_PHRASES } from "../data/seedPhrases";
import { postJsonApi } from "../services/api";
import {
  formatMicErrorPt,
  playGeminiTTS,
  stopTTSPlayback,
  VoiceClipRecorder,
} from "../services/audio";
import { AppState, SCENARIOS, ScenarioId, ShadowingPhrase } from "../types/app";
import { triggerHaptic } from "../utils/haptics";
import { CategoryScroller } from "./CategoryScroller";
import { MicPermissionCard } from "./MicPermissionCard";
import { BlockSkeleton } from "./SkeletonCard";

interface ShadowingScreenProps {
  state: AppState;
  onSaveToSrs: (item: {
    ptPrompt: string;
    enSentence: string;
    scenario: ScenarioId;
    notesPt?: string;
    source: "custom";
  }) => boolean;
  onTrackProgress: (seconds: number, completedPhrase?: boolean) => void;
}

interface WordDiff {
  expectedWord: string;
  spokenWord: string;
  status: "match" | "different" | "missing" | "extra";
}

interface ShadowingEvaluation {
  transcribedText: string;
  accuracyPercent: number;
  pronunciationTipPt: string;
  wordDiffs: WordDiff[];
}

export const ShadowingScreen: React.FC<ShadowingScreenProps> = ({
  state,
  onSaveToSrs,
  onTrackProgress,
}) => {
  const [scenario, setScenario] = useState<ScenarioId | "all">("all");
  const [customPhrases, setCustomPhrases] = useState<ShadowingPhrase[]>([]);
  const [phraseIndex, setPhraseIndex] = useState(0);

  const [loadingAudioMode, setLoadingAudioMode] = useState<"normal" | "slow" | null>(null);
  const [generatingPhrases, setGeneratingPhrases] = useState(false);
  const [recording, setRecording] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [evaluation, setEvaluation] = useState<ShadowingEvaluation | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  const recorderRef = useRef<VoiceClipRecorder | null>(null);
  const sessionStartRef = useRef<number>(Date.now());

  useEffect(() => {
    sessionStartRef.current = Date.now();
    return () => {
      stopTTSPlayback();
      recorderRef.current?.cancel();
      const elapsed = Math.floor((Date.now() - sessionStartRef.current) / 1000);
      if (elapsed >= 5) {
        onTrackProgress(elapsed, false);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categoryOptions = useMemo(
    () => [
      { id: "all", label: "Todos os cenários" },
      ...SCENARIOS.map((sc) => ({ id: sc.id, label: sc.shortTitle })),
    ],
    []
  );

  const phrases = useMemo(() => {
    const combined = [...customPhrases, ...STARTER_SHADOWING_PHRASES];
    const byScenario =
      scenario === "all" ? combined : combined.filter((p) => p.scenario === scenario);
    return [...byScenario].sort(
      (a, b) => Math.abs(a.level - state.level) - Math.abs(b.level - state.level)
    );
  }, [customPhrases, scenario, state.level]);

  const currentPhrase = phrases[phraseIndex % Math.max(1, phrases.length)];

  const handlePlayNative = async (mode: "normal" | "slow") => {
    if (!currentPhrase) return;
    setErrorMsg(null);
    setLoadingAudioMode(mode);
    try {
      await playGeminiTTS(currentPhrase.enSentence, {
        rate: mode === "slow" ? 0.7 : 1,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao reproduzir áudio nativo."
      );
    } finally {
      setLoadingAudioMode(null);
    }
  };

  const handleGenerateMore = async () => {
    setGeneratingPhrases(true);
    setErrorMsg(null);
    try {
      const targetScenario = scenario === "all" ? "checkin" : scenario;
      const scMeta = SCENARIOS.find((s) => s.id === targetScenario) || SCENARIOS[0];
      const data = await postJsonApi<{
        phrases?: Array<{ enSentence: string; ptTranslation: string; focusSoundPt: string }>;
      }>("/api/gemini/shadowing-phrases", {
        scenarioTitle: scMeta.title,
        level: state.level,
        count: 4,
      });

      const mapped: ShadowingPhrase[] = (data.phrases || []).map((p, idx) => ({
        id: `gen-${Date.now()}-${idx}`,
        scenario: targetScenario,
        level: state.level,
        enSentence: p.enSentence,
        ptTranslation: p.ptTranslation,
        focusSoundPt: p.focusSoundPt,
      }));
      if (mapped.length > 0) {
        setCustomPhrases((prev) => [...mapped, ...prev]);
        setPhraseIndex(0);
        setEvaluation(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao gerar novas frases.");
    } finally {
      setGeneratingPhrases(false);
    }
  };

  const toggleRecording = async () => {
    if (!currentPhrase) return;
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

      const data = await postJsonApi<ShadowingEvaluation>(
        "/api/gemini/shadowing-evaluate",
        {
          audioBase64: clip.audioBase64,
          mimeType: clip.mimeType,
          targetSentence: currentPhrase.enSentence,
        }
      );

      setEvaluation(data);
      const nowElapsed = Math.floor((Date.now() - sessionStartRef.current) / 1000);
      sessionStartRef.current = Date.now();
      onTrackProgress(Math.max(12, nowElapsed), true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao comparar pronúncia.");
    } finally {
      setEvaluating(false);
    }
  };

  const handleNext = () => {
    stopTTSPlayback();
    setEvaluation(null);
    setPhraseIndex((prev) => (prev + 1) % Math.max(1, phrases.length));
  };

  const handleSave = () => {
    if (!currentPhrase) return;
    onSaveToSrs({
      ptPrompt: currentPhrase.ptTranslation,
      enSentence: currentPhrase.enSentence,
      scenario: currentPhrase.scenario,
      notesPt: currentPhrase.focusSoundPt,
      source: "custom",
    });
    triggerHaptic("success");
    setSavedIds((prev) => ({ ...prev, [currentPhrase.id]: true }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-sm text-amber-400 font-semibold">
            Shadowing · Nível {state.level} (i+1)
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2EDE4] mt-1 tracking-tight">
            Ouvir e Repetir no Ritmo Nativo
          </h1>
          <p className="text-sm text-[#9AA6AC] mt-1">
            Ouça o áudio normal ou lento, imite a entonação e compare palavra por palavra.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleGenerateMore()}
          disabled={generatingPhrases}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#161C20] border border-white/15 text-sm font-semibold text-[#F2EDE4] flex items-center justify-center gap-2 hover:bg-[#1E262C] active:scale-[0.97] transition shrink-0 disabled:opacity-60"
        >
          {generatingPhrases ? (
            <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
          ) : (
            <RefreshCw className="w-4 h-4 text-amber-400" />
          )}
          <span>Gerar novas frases</span>
        </button>
      </div>

      {generatingPhrases && (
        <BlockSkeleton lines={2} label="Criando novas frases da Pousada Denada..." />
      )}

      {/* Edge-Faded Horizontal Categories (no scrollbar) */}
      <CategoryScroller
        options={categoryOptions}
        selectedId={scenario}
        onSelect={(id) => {
          setScenario(id as ScenarioId | "all");
          setPhraseIndex(0);
          setEvaluation(null);
        }}
      />

      <MicPermissionCard error={micError} compact />

      {errorMsg && (
        <div role="alert" className="rounded-2xl bg-rose-950/50 border border-rose-500/30 p-4 text-sm text-rose-100">
          {errorMsg}
        </div>
      )}

      {/* Main Shadowing Card */}
      {currentPhrase && (() => {
        const phrasePhoto = getPhotoForPhrase(currentPhrase.scenario, currentPhrase.enSentence);
        return (
        <div className="rounded-3xl bg-[#161C20] border border-white/[0.08] shadow-xl shadow-black/25 p-5 sm:p-7 space-y-6">
          <div className="flex items-center gap-3.5">
            <img
              src={phrasePhoto.src}
              alt={phrasePhoto.alt}
              loading="lazy"
              className="w-16 h-12 sm:w-20 sm:h-14 rounded-xl object-cover border border-white/10 shrink-0"
            />
            <div className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-2 text-sm text-[#9AA6AC]">
              <span>
                {SCENARIOS.find((s) => s.id === currentPhrase.scenario)?.shortTitle}
              </span>
              <span className="font-mono-num">
                Frase {(phraseIndex % phrases.length) + 1}/{phrases.length}
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xl sm:text-2xl font-bold text-[#F2EDE4] leading-snug">
              {currentPhrase.enSentence}
            </p>
            <p className="text-sm text-[#9AA6AC] leading-relaxed">
              {currentPhrase.ptTranslation}
            </p>
            <p className="text-sm text-amber-300/90 pt-1">
              Dica: {currentPhrase.focusSoundPt}
            </p>
          </div>

          {/* Primary Audio (Normal + 🐢 Slow) & Record Controls */}
          <div className="space-y-3 pt-2">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => void handlePlayNative("normal")}
                disabled={loadingAudioMode !== null || recording}
                className="min-h-[52px] px-4 py-3 rounded-2xl bg-[#1F272D] border border-white/15 text-[#F2EDE4] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#273138] transition disabled:opacity-50"
              >
                {loadingAudioMode === "normal" ? (
                  <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
                ) : (
                  <Volume2 className="w-5 h-5 text-amber-400" />
                )}
                <span>Ouvir (1x)</span>
              </button>

              <button
                type="button"
                onClick={() => void handlePlayNative("slow")}
                disabled={loadingAudioMode !== null || recording}
                className="min-h-[52px] px-4 py-3 rounded-2xl bg-[#1F272D] border border-white/15 text-[#F2EDE4] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#273138] transition disabled:opacity-50"
              >
                {loadingAudioMode === "slow" ? (
                  <Loader2 className="w-5 h-5 animate-spin text-amber-400" />
                ) : (
                  <span>🐢</span>
                )}
                <span>Lento (0,7x)</span>
              </button>
            </div>

            {evaluating ? (
              <BlockSkeleton lines={3} label="Comparando sua pronúncia palavra por palavra..." />
            ) : (
              <button
                type="button"
                onClick={() => void toggleRecording()}
                disabled={evaluating}
                className={`w-full min-h-[56px] px-5 py-3.5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2.5 transition active:scale-[0.97] disabled:opacity-50 shadow-lg ${
                  recording
                    ? "bg-rose-600 text-white hover:bg-rose-500 shadow-rose-900/30"
                    : "bg-amber-500 text-slate-950 hover:bg-amber-400 shadow-amber-900/20"
                }`}
              >
                {recording ? (
                  <>
                    <Square className="w-4 h-4 fill-current" />
                    <span>Parar e comparar</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-5 h-5" />
                    <span>Repetir gravando</span>
                  </>
                )}
              </button>
            )}
          </div>

          {/* Word-by-word comparison result */}
          {evaluation && (
            <div className="rounded-2xl bg-[#11161A] border border-white/[0.08] p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-bold text-[#F2EDE4]">
                  Comparação da sua pronúncia
                </span>
                <span className="text-base font-bold font-mono-num text-amber-400">
                  {evaluation.accuracyPercent}% precisa
                </span>
              </div>

              <div className="flex flex-wrap gap-2 leading-relaxed">
                {evaluation.wordDiffs.map((w, idx) => {
                  const isOk = w.status === "match";
                  return (
                    <span
                      key={idx}
                      className={`px-2.5 py-1 rounded-lg text-sm font-medium ${
                        isOk
                          ? "bg-emerald-500/15 text-emerald-200 border border-emerald-500/25"
                          : "bg-rose-500/20 text-rose-200 border border-rose-400/40 underline decoration-rose-400"
                      }`}
                    >
                      {w.expectedWord}
                      {!isOk && w.spokenWord ? ` (saiu: ${w.spokenWord})` : ""}
                    </span>
                  );
                })}
              </div>

              <div className="text-sm text-[#9AA6AC] space-y-1">
                <p>
                  <strong className="text-[#F2EDE4]">O que foi ouvido:</strong>{" "}
                  {evaluation.transcribedText}
                </p>
                <p className="text-sm text-amber-200 pt-1 leading-relaxed">
                  {evaluation.pronunciationTipPt}
                </p>
              </div>
            </div>
          )}

          {/* Card Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/5">
            <button
              type="button"
              onClick={handleSave}
              disabled={!!savedIds[currentPhrase.id]}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition active:scale-[0.97] ${
                savedIds[currentPhrase.id]
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  : "bg-[#1F272D] text-[#F2EDE4] hover:bg-[#273138]"
              }`}
            >
              {savedIds[currentPhrase.id] ? (
                <Check className="w-4 h-4" />
              ) : (
                <BookmarkPlus className="w-4 h-4 text-amber-400" />
              )}
              <span>{savedIds[currentPhrase.id] ? "Salvo no SRS" : "Salvar no SRS"}</span>
            </button>

            <button
              type="button"
              onClick={handleNext}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1F272D] text-sm font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] active:scale-[0.97] transition"
            >
              <span>Próxima frase</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
        );
      })()}
    </div>
  );
};
