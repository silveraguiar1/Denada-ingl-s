import React, { useEffect, useRef, useState } from "react";
import {
  Award,
  CheckCircle2,
  Crown,
  Eye,
  EyeOff,
  MessageCircle,
  Mic,
  Sparkles,
  Square,
  Volume2,
  X,
  XCircle,
} from "lucide-react";
import { TrailExercise } from "../data/trailUnits";
import { getVocabWordById } from "../data/vocabUnits";
import {
  isBrowserSpeechRecSupported,
  isMatchingSpokenOrTyped,
  playFeedbackTone,
  speakBrowserEnglish,
  startBrowserSpeechRecognition,
  stopBrowserTts,
} from "../services/browserSpeech";
import { ScenarioId } from "../types/app";
import { triggerHaptic } from "../utils/haptics";

export interface CompletedTrailLessonResult {
  wordId: string;
  en: string;
  pt: string;
  exampleEn: string;
  examplePt: string;
  scenario: ScenarioId;
  correct: boolean;
}

export interface TrailLessonSummary {
  lessonTitle: string;
  unitTitle: string;
  xpEarned: number;
  accuracyPercent: number;
  elapsedSeconds: number;
  crownEarned: boolean;
  addedToSrsCount: number;
}

interface TrailLessonRunnerProps {
  lessonId: string;
  unitId: string;
  unitTitle: string;
  lessonTitle: string;
  unitTotalInteractiveLessons: number;
  exercises: TrailExercise[];
  prevUnitCrown: number;
  isReviewNode?: boolean;
  onComplete: (payload: {
    lessonId: string;
    unitId: string;
    unitTotalLessons: number;
    xpEarned: number;
    elapsedSeconds: number;
    awardCrown?: boolean;
    results: CompletedTrailLessonResult[];
  }) => { addedToSrsCount: number };
  onClose: () => void;
  onGoToSrs: () => void;
}

function shuffleLocal<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const TrailLessonRunner: React.FC<TrailLessonRunnerProps> = ({
  lessonId,
  unitId,
  unitTitle,
  lessonTitle,
  unitTotalInteractiveLessons,
  exercises,
  prevUnitCrown,
  isReviewNode = false,
  onComplete,
  onClose,
  onGoToSrs,
}) => {
  const [queue, setQueue] = useState<TrailExercise[]>(exercises);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [initialTotal] = useState(exercises.length);
  const [correctFirstTryCount, setCorrectFirstTryCount] = useState(0);
  const [requeuedIds, setRequeuedIds] = useState<string[]>([]);
  const [results, setResults] = useState<CompletedTrailLessonResult[]>([]);
  const [startedAt] = useState(() => Date.now());
  const [summary, setSummary] = useState<TrailLessonSummary | null>(null);

  // Per-exercise interaction state
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [typedAnswer, setTypedAnswer] = useState("");
  const [chosenBlockIndices, setChosenBlockIndices] = useState<number[]>([]);
  const [showGuestSubtitle, setShowGuestSubtitle] = useState(false);
  const [feedback, setFeedback] = useState<{
    status: "correct" | "wrong" | "skipped";
    title: string;
    detail: string;
  } | null>(null);
  const [playingMode, setPlayingMode] = useState<"normal" | "slow" | null>(null);

  // Match pairs state
  const [shuffledRightPairs, setShuffledRightPairs] = useState<
    Array<{ wordId: string; pt: string }>
  >([]);
  const [selectedLeftWordId, setSelectedLeftWordId] = useState<string | null>(null);
  const [matchedWordIds, setMatchedWordIds] = useState<string[]>([]);
  const [pairMistakeFlash, setPairMistakeFlash] = useState<{
    left: string;
    right: string;
  } | null>(null);
  const [pairHadMistake, setPairHadMistake] = useState(false);

  // Mic recognition state
  const [listeningMic, setListeningMic] = useState(false);
  const [spokenTranscript, setSpokenTranscript] = useState<string | null>(null);
  const [micHintMsg, setMicHintMsg] = useState<string | null>(null);
  const stopMicRef = useRef<(() => void) | null>(null);

  const currentExercise = queue[currentIndex];

  useEffect(() => {
    return () => {
      stopBrowserTts();
      stopMicRef.current?.();
    };
  }, []);

  useEffect(() => {
    stopMicRef.current?.();
    setListeningMic(false);
    setSelectedOptionId(null);
    setTypedAnswer("");
    setChosenBlockIndices([]);
    setShowGuestSubtitle(false);
    setFeedback(null);
    setSpokenTranscript(null);
    setMicHintMsg(null);
    setSelectedLeftWordId(null);
    setMatchedWordIds([]);
    setPairMistakeFlash(null);
    setPairHadMistake(false);

    if (!currentExercise) return;

    if (currentExercise.type === "match_pairs" && currentExercise.pairs) {
      setShuffledRightPairs(
        shuffleLocal(
          currentExercise.pairs.map((p) => ({ wordId: p.wordId, pt: p.pt }))
        )
      );
    }

    if (
      (currentExercise.type === "listen_pick_en" ||
        currentExercise.type === "listen_type" ||
        currentExercise.type === "respond_pick" ||
        currentExercise.type === "respond_build" ||
        currentExercise.type === "shadowing_speak") &&
      currentExercise.audioText
    ) {
      setPlayingMode("normal");
      speakBrowserEnglish(currentExercise.audioText, 1, () =>
        setPlayingMode(null)
      );
    }
  }, [currentExercise?.id, currentIndex]);

  const handleSpeak = (text: string, rate: 1 | 0.7) => {
    triggerHaptic("tap");
    setPlayingMode(rate === 0.7 ? "slow" : "normal");
    speakBrowserEnglish(text, rate, () => setPlayingMode(null));
  };

  const recordOutcome = (
    ex: TrailExercise,
    isCorrect: boolean,
    feedbackTitle: string,
    feedbackDetail: string,
    isSkipped = false
  ) => {
    if (isCorrect || isSkipped) {
      playFeedbackTone("correct");
      triggerHaptic("success");
      setFeedback({
        status: isSkipped ? "skipped" : "correct",
        title: feedbackTitle,
        detail: feedbackDetail,
      });
    } else {
      playFeedbackTone("wrong");
      triggerHaptic("tap");
      setFeedback({
        status: "wrong",
        title: feedbackTitle,
        detail: feedbackDetail,
      });
    }

    const alreadyRequeued = requeuedIds.includes(ex.id);
    if (!isCorrect && !isSkipped && !alreadyRequeued) {
      setQueue((prev) => [...prev, ex]);
      setRequeuedIds((prev) => [...prev, ex.id]);
    }

    const isFirstPass = currentIndex < initialTotal;
    if (isFirstPass && isCorrect && !isSkipped) {
      setCorrectFirstTryCount((c) => c + 1);
    }

    if (!isSkipped) {
      if (ex.type === "match_pairs" && ex.pairs && ex.pairs.length > 0) {
        const entries = ex.pairs
          .map((p) => getVocabWordById(p.wordId))
          .filter((w): w is NonNullable<typeof w> => Boolean(w))
          .map((w) => ({
            wordId: w.id,
            en: w.en,
            pt: w.pt,
            exampleEn: w.exampleEn,
            examplePt: w.examplePt,
            scenario: w.scenario,
            correct: isCorrect,
          }));
        setResults((prev) => [...prev, ...entries]);
      } else {
        setResults((prev) => [
          ...prev,
          {
            wordId: ex.itemId,
            en: ex.en,
            pt: ex.pt,
            exampleEn: ex.exampleEn,
            examplePt: ex.examplePt,
            scenario: ex.scenario,
            correct: isCorrect,
          },
        ]);
      }
    }
  };

  const handleVerifyCurrent = () => {
    if (!currentExercise || feedback) return;

    if (
      currentExercise.type === "listen_pick_en" ||
      currentExercise.type === "pick_pt" ||
      currentExercise.type === "fill_blank" ||
      currentExercise.type === "respond_pick"
    ) {
      const picked = currentExercise.options?.find(
        (o) => o.id === selectedOptionId
      );
      if (!picked) return;
      const rightOpt = currentExercise.options?.find((o) => o.isCorrect);
      if (picked.isCorrect) {
        recordOutcome(
          currentExercise,
          true,
          "Correto!",
          `${currentExercise.exampleEn} — ${currentExercise.examplePt}`
        );
      } else {
        recordOutcome(
          currentExercise,
          false,
          `Resposta certa: ${rightOpt?.label || currentExercise.en}`,
          `${currentExercise.examplePt}. Vamos revisar esta parte ao final.`
        );
      }
      return;
    }

    if (
      (currentExercise.type === "build_sentence" ||
        currentExercise.type === "respond_build") &&
      currentExercise.sentenceBlocks
    ) {
      const assembled = chosenBlockIndices
        .map((idx) => currentExercise.sentenceBlocks?.[idx] || "")
        .join(" ")
        .trim();
      const target = (currentExercise.targetSentence || "").trim();
      const norm = (s: string) =>
        s
          .toLowerCase()
          .replace(/[.!?]+$/g, "")
          .replace(/\s+/g, " ")
          .trim();

      if (norm(assembled) === norm(target)) {
        recordOutcome(
          currentExercise,
          true,
          "Correto!",
          `“${target}” — ${currentExercise.examplePt}`
        );
      } else {
        recordOutcome(
          currentExercise,
          false,
          `Resposta certa: ${target}`,
          `Tradução: “${currentExercise.examplePt}”. Vamos revisar no final.`
        );
      }
      return;
    }

    if (currentExercise.type === "listen_type") {
      const target = currentExercise.expectedText || currentExercise.en;
      if (isMatchingSpokenOrTyped(typedAnswer, target, false)) {
        recordOutcome(
          currentExercise,
          true,
          "Correto!",
          `${currentExercise.en} = ${currentExercise.pt}.`
        );
      } else {
        recordOutcome(
          currentExercise,
          false,
          `Resposta certa: ${target}`,
          `Em português: “${currentExercise.pt}”. Vamos revisar ao final.`
        );
      }
    }
  };

  const handleTapMatchLeft = (wordId: string) => {
    if (!currentExercise || feedback || matchedWordIds.includes(wordId)) return;
    triggerHaptic("tap");
    const pair = currentExercise.pairs?.find((p) => p.wordId === wordId);
    if (pair) {
      speakBrowserEnglish(pair.en, 1);
    }
    setSelectedLeftWordId(wordId);
  };

  const handleTapMatchRight = (rightWordId: string) => {
    if (
      !currentExercise ||
      feedback ||
      !selectedLeftWordId ||
      matchedWordIds.includes(rightWordId)
    ) {
      return;
    }

    if (selectedLeftWordId === rightWordId) {
      triggerHaptic("success");
      const nextMatched = [...matchedWordIds, rightWordId];
      setMatchedWordIds(nextMatched);
      setSelectedLeftWordId(null);

      const totalPairs = currentExercise.pairs?.length || 0;
      if (nextMatched.length >= totalPairs) {
        recordOutcome(
          currentExercise,
          !pairHadMistake,
          pairHadMistake
            ? "Pares concluídos com revisão!"
            : "Correto!",
          "Todos os pares inglês–português foram combinados."
        );
      }
    } else {
      playFeedbackTone("wrong");
      triggerHaptic("tap");
      setPairHadMistake(true);
      setPairMistakeFlash({ left: selectedLeftWordId, right: rightWordId });
      setSelectedLeftWordId(null);
      window.setTimeout(() => setPairMistakeFlash(null), 550);
    }
  };

  const handleSpeakMic = () => {
    if (!currentExercise || feedback) return;
    setMicHintMsg(null);

    if (listeningMic) {
      stopMicRef.current?.();
      setListeningMic(false);
      return;
    }

    triggerHaptic("tap");
    setListeningMic(true);
    setSpokenTranscript(null);

    stopMicRef.current = startBrowserSpeechRecognition({
      onResult: (transcript) => {
        setListeningMic(false);
        setSpokenTranscript(transcript);
        const target = currentExercise.expectedText || currentExercise.en;
        if (isMatchingSpokenOrTyped(transcript, target, true)) {
          recordOutcome(
            currentExercise,
            true,
            "Correto!",
            `Você falou “${transcript}”. Excelente pronúncia!`
          );
        } else {
          recordOutcome(
            currentExercise,
            false,
            `Frase esperada: ${target}`,
            `O navegador ouviu “${transcript || "..."}”. Vamos tentar mais uma vez no final.`
          );
        }
      },
      onError: (msg) => {
        setMicHintMsg(msg);
      },
      onEnd: () => {
        setListeningMic(false);
      },
    });
  };

  const handleCantSpeakNow = () => {
    if (!currentExercise || feedback) return;
    stopMicRef.current?.();
    setListeningMic(false);
    recordOutcome(
      currentExercise,
      true,
      "Exercício de fala pulado sem erro!",
      `Praticado em leitura/áudio: “${currentExercise.expectedText || currentExercise.en}”.`,
      true
    );
  };

  const handleContinueLesson = () => {
    triggerHaptic("tap");
    stopBrowserTts();

    const nextIdx = currentIndex + 1;
    if (nextIdx < queue.length) {
      setCurrentIndex(nextIdx);
      return;
    }

    const elapsedSeconds = Math.max(15, Math.round((Date.now() - startedAt) / 1000));
    const totalCounted = Math.max(1, initialTotal);
    const accuracyPercent = Math.min(
      100,
      Math.round((correctFirstTryCount / totalCounted) * 100)
    );
    const accuracyBonus =
      accuracyPercent === 100 ? 10 : accuracyPercent >= 80 ? 5 : 0;
    const xpEarned = 10 + accuracyBonus;

    const { addedToSrsCount } = onComplete({
      lessonId,
      unitId,
      unitTotalLessons: unitTotalInteractiveLessons,
      xpEarned,
      elapsedSeconds,
      awardCrown: isReviewNode,
      results,
    });

    playFeedbackTone("complete");
    triggerHaptic("celebrate");

    setSummary({
      lessonTitle,
      unitTitle,
      xpEarned,
      accuracyPercent,
      elapsedSeconds,
      crownEarned: isReviewNode && prevUnitCrown === 0,
      addedToSrsCount,
    });
  };

  // ---------- SUMMARY SCREEN ----------
  if (summary) {
    const mins = Math.floor(summary.elapsedSeconds / 60);
    const secs = summary.elapsedSeconds % 60;
    const timeFormatted = `${mins}:${String(secs).padStart(2, "0")}`;

    return (
      <div className="max-w-xl mx-auto py-4 space-y-6 animate-page-enter">
        <div className="rounded-3xl bg-gradient-to-b from-amber-500/20 via-[#161C20] to-[#161C20] border border-amber-400/40 p-6 sm:p-8 text-center space-y-6 shadow-[0_20px_60px_-20px_rgba(245,158,11,0.35)]">
          <div className="w-20 h-20 mx-auto rounded-3xl bg-amber-500 text-slate-950 flex items-center justify-center shadow-[0_12px_30px_-8px_rgba(245,158,11,0.6)]">
            <Award className="w-10 h-10" />
          </div>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-amber-300">Lição concluída!</p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#F2EDE4]">
              {summary.lessonTitle}
            </h1>
            <p className="text-base text-[#C7D0D4]">{summary.unitTitle}</p>
            {summary.crownEarned && (
              <p className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-sm font-bold">
                <Crown className="w-4 h-4 text-amber-400" />
                Coroa conquistada na unidade {summary.unitTitle}!
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3 text-left">
            <div className="rounded-2xl bg-[#0D1114]/80 border border-white/10 p-4">
              <p className="text-sm text-[#9AA6AC]">XP ganho</p>
              <p className="text-2xl font-bold text-amber-400 font-mono-num mt-1">
                +{summary.xpEarned}
              </p>
            </div>
            <div className="rounded-2xl bg-[#0D1114]/80 border border-white/10 p-4">
              <p className="text-sm text-[#9AA6AC]">Precisão</p>
              <p className="text-2xl font-bold text-emerald-400 font-mono-num mt-1">
                {summary.accuracyPercent}%
              </p>
            </div>
            <div className="rounded-2xl bg-[#0D1114]/80 border border-white/10 p-4">
              <p className="text-sm text-[#9AA6AC]">Tempo</p>
              <p className="text-2xl font-bold text-[#F2EDE4] font-mono-num mt-1">
                {timeFormatted}
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-sm text-emerald-200 flex items-center justify-center gap-2.5">
            <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              {summary.addedToSrsCount > 0
                ? `${summary.addedToSrsCount} itens salvos automaticamente na Revisão (SRS)!`
                : "Progresso salvo e sincronizado com seu baralho de Revisão (SRS)!"}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 min-h-[52px] px-6 py-3 rounded-2xl bg-amber-500 text-slate-950 font-bold text-base hover:bg-amber-400 active:scale-[0.98] transition"
            >
              Voltar à Trilha
            </button>
            <button
              type="button"
              onClick={onGoToSrs}
              className="flex-1 min-h-[52px] px-6 py-3 rounded-2xl bg-[#1F272D] border border-white/15 text-[#F2EDE4] font-semibold text-base hover:bg-[#283239] active:scale-[0.98] transition"
            >
              Abrir Revisão SRS
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentExercise) return null;

  const progressPercent = Math.round(
    (currentIndex / Math.max(1, queue.length)) * 100
  );

  const isMultipleChoice =
    currentExercise.type === "listen_pick_en" ||
    currentExercise.type === "pick_pt" ||
    currentExercise.type === "fill_blank" ||
    currentExercise.type === "respond_pick";

  const isBlockBuilder =
    currentExercise.type === "build_sentence" ||
    currentExercise.type === "respond_build";

  const isSpeakingStep =
    currentExercise.type === "speak_word" ||
    currentExercise.type === "shadowing_speak" ||
    currentExercise.type === "respond_speak";

  const isGuestStep =
    currentExercise.type === "respond_pick" ||
    currentExercise.type === "respond_build" ||
    currentExercise.type === "respond_speak";

  const canCheck =
    !feedback &&
    ((isMultipleChoice && Boolean(selectedOptionId)) ||
      (isBlockBuilder && chosenBlockIndices.length > 0) ||
      (currentExercise.type === "listen_type" && typedAnswer.trim().length > 0));

  return (
    <div className="max-w-2xl mx-auto pb-40 space-y-6 animate-page-enter">
      {/* Top Progress Header */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            stopBrowserTts();
            stopMicRef.current?.();
            onClose();
          }}
          aria-label="Voltar para a Trilha"
          className="w-11 h-11 rounded-xl bg-[#161C20] border border-white/10 text-[#C7D0D4] hover:text-white flex items-center justify-center shrink-0"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex-1 space-y-1">
          <div className="flex items-center justify-between text-sm text-[#9AA6AC] gap-2">
            <span className="font-semibold text-[#F2EDE4] truncate">
              {unitTitle} · {lessonTitle}
            </span>
            <span className="font-mono-num shrink-0">
              {currentIndex + 1}/{queue.length}
            </span>
          </div>
          <div className="h-3 w-full rounded-full bg-[#161C20] overflow-hidden border border-white/[0.06]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-300"
              style={{ width: `${Math.max(8, progressPercent)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main Exercise Card */}
      <div className="rounded-3xl bg-[#161C20] border border-white/[0.08] p-5 sm:p-7 space-y-6 shadow-[0_14px_40px_-18px_rgba(0,0,0,0.75)]">
        <p className="text-base sm:text-lg font-bold text-[#F2EDE4]">
          {currentExercise.promptPt}
        </p>

        {/* Guest Question Bubble for Responda ao Hóspede */}
        {isGuestStep && currentExercise.guestQuestionEn && (
          <div className="rounded-2xl bg-[#0D1114] border border-amber-500/30 p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-amber-300">
                <MessageCircle className="w-4 h-4" />
                <span>Pergunta do hóspede</span>
              </span>
              <button
                type="button"
                onClick={() => setShowGuestSubtitle((s) => !s)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#1A2228] border border-white/10 text-sm font-semibold text-[#D2DBE0] flex items-center gap-1.5 hover:text-white"
              >
                {showGuestSubtitle ? (
                  <>
                    <EyeOff className="w-4 h-4" />
                    <span>Ocultar legenda</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-4 h-4" />
                    <span>Ver legenda</span>
                  </>
                )}
              </button>
            </div>

            {showGuestSubtitle ? (
              <div className="space-y-1">
                <p className="text-base sm:text-lg font-semibold text-[#F2EDE4]">
                  “{currentExercise.guestQuestionEn}”
                </p>
                {currentExercise.guestQuestionPt && (
                  <p className="text-sm text-[#9AA6AC]">
                    {currentExercise.guestQuestionPt}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-[#B7C2C7]">
                Ouça a pergunta do hóspede em inglês (toque em “Ver legenda” se precisar ler).
              </p>
            )}

            {currentExercise.type !== "respond_speak" && (
              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleSpeak(currentExercise.guestQuestionEn!, 1)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl border font-semibold text-sm flex items-center gap-2 transition ${
                    playingMode === "normal"
                      ? "bg-amber-500 text-slate-950 border-amber-400"
                      : "bg-[#1F272D] text-[#F2EDE4] border-white/15"
                  }`}
                >
                  <Volume2 className="w-4 h-4" />
                  <span>Ouvir hóspede</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSpeak(currentExercise.guestQuestionEn!, 0.7)}
                  className={`min-h-[44px] px-4 py-2 rounded-xl border font-semibold text-sm flex items-center gap-2 transition ${
                    playingMode === "slow"
                      ? "bg-amber-500 text-slate-950 border-amber-400"
                      : "bg-[#1F272D] text-[#D2DBE0] border-white/15"
                  }`}
                >
                  <span aria-hidden="true">🐢</span>
                  <span>Lento (0,7x)</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Standard Audio Controls (when not handled inside Guest Question bubble) */}
        {currentExercise.audioText &&
          currentExercise.type !== "respond_pick" &&
          currentExercise.type !== "respond_build" && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => handleSpeak(currentExercise.audioText!, 1)}
                className={`min-h-[48px] px-5 py-2.5 rounded-2xl border font-semibold text-sm flex items-center gap-2 active:scale-95 transition ${
                  playingMode === "normal"
                    ? "bg-amber-500 text-slate-950 border-amber-400"
                    : "bg-[#1F272D] text-[#F2EDE4] border-white/15 hover:bg-[#273138]"
                }`}
              >
                <Volume2 className="w-4 h-4 shrink-0" />
                <span>Ouvir em inglês</span>
              </button>

              <button
                type="button"
                onClick={() => handleSpeak(currentExercise.audioText!, 0.7)}
                className={`min-h-[48px] px-4 py-2.5 rounded-2xl border font-semibold text-sm flex items-center gap-2 active:scale-95 transition ${
                  playingMode === "slow"
                    ? "bg-amber-500 text-slate-950 border-amber-400"
                    : "bg-[#1F272D] text-[#D2DBE0] border-white/15 hover:bg-[#273138]"
                }`}
              >
                <span aria-hidden="true">🐢</span>
                <span>Lento (0,7x)</span>
              </button>
            </div>
          )}

        {/* Multiple Choice: listen_pick_en / pick_pt / respond_pick */}
        {(currentExercise.type === "listen_pick_en" ||
          currentExercise.type === "pick_pt" ||
          currentExercise.type === "respond_pick") && (
          <div className="space-y-4">
            {currentExercise.type === "pick_pt" && (
              <div className="rounded-2xl bg-[#0D1114] border border-white/10 p-5 text-center space-y-1">
                <p className="text-sm text-[#9AA6AC]">Palavra / expressão:</p>
                <p className="text-2xl sm:text-3xl font-bold text-amber-300">
                  {currentExercise.en}
                </p>
              </div>
            )}

            <div
              className={`grid gap-3 ${
                currentExercise.type === "respond_pick"
                  ? "grid-cols-1"
                  : "grid-cols-1 sm:grid-cols-2"
              }`}
            >
              {currentExercise.options?.map((opt) => {
                const selected = selectedOptionId === opt.id;
                const showCorrect = feedback && opt.isCorrect;
                const showWrong = feedback && selected && !opt.isCorrect;

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => {
                      triggerHaptic("tap");
                      setSelectedOptionId(opt.id);
                      if (
                        currentExercise.type === "respond_pick" ||
                        (currentExercise.type === "listen_pick_en" &&
                          opt.label === currentExercise.en)
                      ) {
                        speakBrowserEnglish(opt.label, 1);
                      }
                    }}
                    className={`min-h-[58px] px-5 py-3.5 rounded-2xl border text-left font-semibold text-base transition active:scale-[0.98] ${
                      showCorrect
                        ? "bg-emerald-500/20 border-emerald-400 text-emerald-200"
                        : showWrong
                          ? "bg-rose-500/20 border-rose-400 text-rose-200"
                          : selected
                            ? "bg-amber-500/20 border-amber-400 text-amber-200"
                            : "bg-[#101519] border-white/10 text-[#F2EDE4] hover:border-white/25"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Match Pairs */}
        {currentExercise.type === "match_pairs" && currentExercise.pairs && (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2.5">
              <p className="text-sm font-semibold text-[#9AA6AC]">Inglês</p>
              {currentExercise.pairs.map((p) => {
                const matched = matchedWordIds.includes(p.wordId);
                const selected = selectedLeftWordId === p.wordId;
                const flashed = pairMistakeFlash?.left === p.wordId;
                return (
                  <button
                    key={`l-${p.wordId}`}
                    type="button"
                    disabled={matched || Boolean(feedback)}
                    onClick={() => handleTapMatchLeft(p.wordId)}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 rounded-2xl border font-semibold text-sm sm:text-base transition ${
                      matched
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300 opacity-65"
                        : flashed
                          ? "bg-rose-500/20 border-rose-400 text-rose-200"
                          : selected
                            ? "bg-amber-500/20 border-amber-400 text-amber-200"
                            : "bg-[#101519] border-white/10 text-[#F2EDE4] hover:border-white/25"
                    }`}
                  >
                    {p.en}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              <p className="text-sm font-semibold text-[#9AA6AC]">Português</p>
              {shuffledRightPairs.map((p) => {
                const matched = matchedWordIds.includes(p.wordId);
                const flashed = pairMistakeFlash?.right === p.wordId;
                return (
                  <button
                    key={`r-${p.wordId}`}
                    type="button"
                    disabled={matched || Boolean(feedback)}
                    onClick={() => handleTapMatchRight(p.wordId)}
                    className={`w-full min-h-[54px] px-3.5 py-2.5 rounded-2xl border font-semibold text-sm sm:text-base transition ${
                      matched
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300 opacity-65"
                        : flashed
                          ? "bg-rose-500/20 border-rose-400 text-rose-200"
                          : "bg-[#101519] border-white/10 text-[#F2EDE4] hover:border-white/25"
                    }`}
                  >
                    {p.pt}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Word Block Builder (build_sentence / respond_build) */}
        {isBlockBuilder && currentExercise.sentenceBlocks && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#0D1114] border border-white/10 p-4 space-y-1">
              <p className="text-sm text-[#9AA6AC]">
                {currentExercise.type === "respond_build"
                  ? "O que você quer responder ao hóspede:"
                  : "Frase em português:"}
              </p>
              <p className="text-base sm:text-lg font-semibold text-[#F2EDE4]">
                “{currentExercise.examplePt}”
              </p>
            </div>

            <div className="min-h-[76px] rounded-2xl bg-[#0D1114] border border-dashed border-white/20 p-3 flex flex-wrap gap-2 items-center">
              {chosenBlockIndices.length === 0 ? (
                <span className="text-sm text-[#9AA6AC] px-2">
                  Toque nos blocos abaixo na ordem correta...
                </span>
              ) : (
                chosenBlockIndices.map((blockIdx, pos) => (
                  <button
                    key={`chosen-${pos}-${blockIdx}`}
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => {
                      triggerHaptic("tap");
                      setChosenBlockIndices((prev) =>
                        prev.filter((_, i) => i !== pos)
                      );
                    }}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-100 text-sm sm:text-base font-semibold"
                  >
                    {currentExercise.sentenceBlocks?.[blockIdx]}
                  </button>
                ))
              )}
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              {currentExercise.sentenceBlocks.map((block, idx) => {
                const used = chosenBlockIndices.includes(idx);
                return (
                  <button
                    key={`bank-${idx}`}
                    type="button"
                    disabled={used || Boolean(feedback)}
                    onClick={() => {
                      triggerHaptic("tap");
                      setChosenBlockIndices((prev) => [...prev, idx]);
                    }}
                    className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm sm:text-base font-semibold transition ${
                      used
                        ? "bg-[#101519] border-white/5 text-transparent select-none"
                        : "bg-[#1E262C] border-white/15 text-[#F2EDE4] hover:border-amber-400/50 active:scale-95"
                    }`}
                  >
                    {block}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Fill in the Blank */}
        {currentExercise.type === "fill_blank" && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#0D1114] border border-white/10 p-5 space-y-2">
              <p className="text-lg sm:text-xl font-bold text-[#F2EDE4] leading-relaxed">
                {currentExercise.blankSentenceEn?.split("___").map((part, i, arr) => (
                  <React.Fragment key={i}>
                    {part}
                    {i < arr.length - 1 && (
                      <span className="inline-block min-w-[110px] mx-1 px-3 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-300 text-center">
                        {currentExercise.options?.find(
                          (o) => o.id === selectedOptionId
                        )?.label || "______"}
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </p>
              <p className="text-sm text-[#9AA6AC]">
                {currentExercise.examplePt}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentExercise.options?.map((opt) => {
                const selected = selectedOptionId === opt.id;
                const showCorrect = feedback && opt.isCorrect;
                const showWrong = feedback && selected && !opt.isCorrect;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => {
                      triggerHaptic("tap");
                      setSelectedOptionId(opt.id);
                    }}
                    className={`min-h-[54px] px-5 py-3 rounded-2xl border text-left font-semibold text-base transition ${
                      showCorrect
                        ? "bg-emerald-500/20 border-emerald-400 text-emerald-200"
                        : showWrong
                          ? "bg-rose-500/20 border-rose-400 text-rose-200"
                          : selected
                            ? "bg-amber-500/20 border-amber-400 text-amber-200"
                            : "bg-[#101519] border-white/10 text-[#F2EDE4] hover:border-white/25"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Spoken Exercises: speak_word / shadowing_speak / respond_speak */}
        {isSpeakingStep && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#0D1114] border border-white/10 p-5 text-center space-y-2">
              <p className="text-xl sm:text-2xl font-bold text-amber-300 leading-snug">
                “{currentExercise.expectedText}”
              </p>
              <p className="text-base text-[#C7D0D4]">
                {currentExercise.examplePt}
              </p>
            </div>

            {spokenTranscript && (
              <div className="rounded-xl bg-[#101519] border border-white/10 px-4 py-3 text-sm text-[#D2DBE0]">
                Reconhecido:{" "}
                <strong className="text-[#F2EDE4]">“{spokenTranscript}”</strong>
              </div>
            )}

            {micHintMsg && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-3 text-sm text-amber-200">
                {micHintMsg}
              </div>
            )}

            {!feedback && (
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleSpeakMic}
                  className={`flex-1 min-h-[54px] px-5 py-3 rounded-2xl font-bold text-base flex items-center justify-center gap-2.5 transition active:scale-[0.98] ${
                    listeningMic
                      ? "bg-rose-500 text-white animate-pulse"
                      : "bg-amber-500 text-slate-950 hover:bg-amber-400"
                  }`}
                >
                  {listeningMic ? (
                    <>
                      <Square className="w-5 h-5" />
                      <span>Ouvindo... tocar para parar</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-5 h-5" />
                      <span>
                        {isBrowserSpeechRecSupported()
                          ? "Falar no microfone"
                          : "Testar fala"}
                      </span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCantSpeakNow}
                  className="min-h-[54px] px-5 py-3 rounded-2xl bg-[#1F272D] border border-white/15 text-[#D2DBE0] text-sm font-semibold hover:bg-[#273138] active:scale-[0.98] transition"
                >
                  Não posso falar agora
                </button>
              </div>
            )}
          </div>
        )}

        {/* Listen and Type */}
        {currentExercise.type === "listen_type" && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#0D1114] border border-white/10 p-4 text-sm text-[#C7D0D4]">
              Dica em português:{" "}
              <strong className="text-[#F2EDE4]">{currentExercise.pt}</strong>
            </div>

            <input
              type="text"
              value={typedAnswer}
              disabled={Boolean(feedback)}
              onChange={(e) => setTypedAnswer(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && canCheck) {
                  e.preventDefault();
                  handleVerifyCurrent();
                }
              }}
              autoCapitalize="none"
              autoCorrect="off"
              placeholder="Digite em inglês o que você ouviu..."
              className="w-full min-h-[54px] px-4 py-3 rounded-2xl bg-[#0D1114] border border-white/15 text-[#F2EDE4] placeholder-[#7C8990] text-base font-medium focus:outline-none focus:border-amber-400"
            />
          </div>
        )}
      </div>

      {/* Bottom Sticky Action / Feedback Bar */}
      <div className="fixed bottom-0 left-0 right-0 md:left-64 lg:left-68 z-40 pb-safe">
        {feedback ? (
          <div
            className={`border-t px-4 sm:px-8 py-4 backdrop-blur-md ${
              feedback.status === "wrong"
                ? "bg-rose-950/95 border-rose-500/50 text-rose-100"
                : "bg-emerald-950/95 border-emerald-500/50 text-emerald-100"
            }`}
          >
            <div className="max-w-2xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                {feedback.status === "wrong" ? (
                  <XCircle className="w-6 h-6 text-rose-400 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5">
                  <p className="text-base font-bold">{feedback.title}</p>
                  <p className="text-sm opacity-90">{feedback.detail}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleContinueLesson}
                className={`min-h-[50px] px-7 py-3 rounded-2xl font-bold text-base shrink-0 active:scale-[0.98] transition ${
                  feedback.status === "wrong"
                    ? "bg-rose-500 text-white hover:bg-rose-400"
                    : "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                }`}
              >
                Continuar
              </button>
            </div>
          </div>
        ) : (
          currentExercise.type !== "match_pairs" &&
          !isSpeakingStep && (
            <div className="bg-[#0D1114]/95 border-t border-white/10 px-4 sm:px-8 py-4 backdrop-blur-md">
              <div className="max-w-2xl mx-auto flex justify-end">
                <button
                  type="button"
                  disabled={!canCheck}
                  onClick={handleVerifyCurrent}
                  className={`w-full sm:w-auto min-w-[180px] min-h-[50px] px-7 py-3 rounded-2xl font-bold text-base transition ${
                    canCheck
                      ? "bg-amber-500 text-slate-950 hover:bg-amber-400 active:scale-[0.98]"
                      : "bg-[#1D2429] text-[#7D8A91] cursor-not-allowed"
                  }`}
                >
                  Verificar
                </button>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
};
