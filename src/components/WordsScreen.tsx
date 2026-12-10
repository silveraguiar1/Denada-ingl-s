import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  Check,
  CheckCircle2,
  Crown,
  Flame,
  Lock,
  Mic,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Volume2,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import {
  ALL_VOCAB_WORDS,
  buildLessonExercises,
  getLessonsForUnit,
  getVocabWordById,
  VOCAB_UNITS,
  VocabExercise,
  VocabLesson,
  VocabUnit,
  VocabWord,
} from "../data/vocabUnits";
import {
  isBrowserSpeechRecSupported,
  isMatchingSpokenOrTyped,
  playFeedbackTone,
  speakBrowserEnglish,
  startBrowserSpeechRecognition,
  stopBrowserTts,
} from "../services/browserSpeech";
import { AppState, DailyXpGoal, ScenarioId, VocabWordStat } from "../types/app";
import { triggerHaptic } from "../utils/haptics";

interface WordsScreenProps {
  state: AppState;
  onCompleteLesson: (payload: {
    lessonId: string;
    unitId: string;
    unitTotalLessons: number;
    xpEarned: number;
    elapsedSeconds: number;
    results: Array<{
      wordId: string;
      en: string;
      pt: string;
      exampleEn: string;
      examplePt: string;
      scenario: ScenarioId;
      correct: boolean;
    }>;
  }) => { addedToSrsCount: number };
  onUpdateDailyGoal: (goal: DailyXpGoal) => void;
  onGoToSrs: () => void;
}

type MasteryLevel = "fraca" | "media" | "forte" | "nova";

function getWordMastery(stat?: VocabWordStat): MasteryLevel {
  if (!stat || (stat.correctCount === 0 && stat.wrongCount === 0)) {
    return "nova";
  }
  const total = stat.correctCount + stat.wrongCount;
  const accuracy = stat.correctCount / total;
  if (stat.wrongCount >= stat.correctCount || accuracy < 0.65) {
    return "fraca";
  }
  if (stat.correctCount >= 3 && accuracy >= 0.85) {
    return "forte";
  }
  return "media";
}

function shuffleLocal<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface ActiveLessonSession {
  lessonId: string;
  unitId: string;
  unitTitle: string;
  unitTotalLessons: number;
  lessonTitle: string;
  queue: VocabExercise[];
  currentIndex: number;
  initialTotal: number;
  correctFirstTryCount: number;
  attemptsCount: number;
  requeuedIds: string[];
  results: Array<{
    wordId: string;
    en: string;
    pt: string;
    exampleEn: string;
    examplePt: string;
    scenario: ScenarioId;
    correct: boolean;
  }>;
  startedAt: number;
}

interface LessonSummary {
  lessonTitle: string;
  unitTitle: string;
  xpEarned: number;
  accuracyPercent: number;
  elapsedSeconds: number;
  crownEarned: boolean;
  addedToSrsCount: number;
}

export const WordsScreen: React.FC<WordsScreenProps> = ({
  state,
  onCompleteLesson,
  onUpdateDailyGoal,
  onGoToSrs,
}) => {
  const [subTab, setSubTab] = useState<"path" | "my_words">("path");
  const [session, setSession] = useState<ActiveLessonSession | null>(null);
  const [summary, setSummary] = useState<LessonSummary | null>(null);

  // Active exercise UI state
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [typedAnswer, setTypedAnswer] = useState("");
  const [chosenBlockIndices, setChosenBlockIndices] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<{
    status: "correct" | "wrong" | "skipped";
    title: string;
    detail: string;
  } | null>(null);
  const [playingMode, setPlayingMode] = useState<"normal" | "slow" | null>(null);

  // Match pairs exercise state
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

  // Mic speech exercise state
  const [listeningMic, setListeningMic] = useState(false);
  const [spokenTranscript, setSpokenTranscript] = useState<string | null>(null);
  const [micHintMsg, setMicHintMsg] = useState<string | null>(null);
  const stopMicRef = useRef<(() => void) | null>(null);

  // "Minhas palavras" filters
  const [wordSearch, setWordSearch] = useState("");
  const [masteryFilter, setMasteryFilter] = useState<"all" | MasteryLevel>("all");
  const [playingListId, setPlayingListId] = useState<string | null>(null);

  const currentExercise = session ? session.queue[session.currentIndex] : undefined;

  useEffect(() => {
    return () => {
      stopBrowserTts();
      stopMicRef.current?.();
    };
  }, []);

  // Reset per-exercise UI & auto-play audio when exercise changes
  useEffect(() => {
    stopMicRef.current?.();
    setListeningMic(false);
    setSelectedOptionId(null);
    setTypedAnswer("");
    setChosenBlockIndices([]);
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
        shuffleLocal(currentExercise.pairs.map((p) => ({ wordId: p.wordId, pt: p.pt })))
      );
    }

    if (
      (currentExercise.type === "listen_pick_en" ||
        currentExercise.type === "listen_type") &&
      currentExercise.audioText
    ) {
      setPlayingMode("normal");
      speakBrowserEnglish(currentExercise.audioText, 1, () => setPlayingMode(null));
    }
  }, [currentExercise?.id, session?.currentIndex]);

  const handleSpeak = (text: string, rate: 1 | 0.7) => {
    triggerHaptic("tap");
    setPlayingMode(rate === 0.7 ? "slow" : "normal");
    speakBrowserEnglish(text, rate, () => setPlayingMode(null));
  };

  const handleSpeakListWord = (key: string, text: string, rate: 1 | 0.7) => {
    triggerHaptic("tap");
    setPlayingListId(`${key}-${rate}`);
    speakBrowserEnglish(text, rate, () => setPlayingListId(null));
  };

  const weakWords = useMemo(() => {
    return ALL_VOCAB_WORDS.filter((w) => {
      const stat = state.vocab.wordStats[w.id];
      return getWordMastery(stat) === "fraca";
    });
  }, [state.vocab.wordStats]);

  const totalCrowns = useMemo(
    () =>
      Object.values(state.vocab.unitCrowns).reduce((acc, c) => acc + (c || 0), 0),
    [state.vocab.unitCrowns]
  );

  const xpGoalPercent = Math.min(
    100,
    Math.round((state.vocab.xpToday / Math.max(1, state.vocab.dailyXpGoal)) * 100)
  );

  const startLesson = (unit: VocabUnit, lesson: VocabLesson) => {
    triggerHaptic("tap");
    const targetWords = lesson.newWordIds
      .map((id) => getVocabWordById(id))
      .filter((w): w is VocabWord => Boolean(w));
    const reviewWords = lesson.reviewWordIds
      .map((id) => getVocabWordById(id))
      .filter((w): w is VocabWord => Boolean(w));

    const unitLessons = getLessonsForUnit(unit);
    const exercises = buildLessonExercises(
      targetWords,
      reviewWords,
      unit.number * 100 + lesson.lessonIndex * 17 + 7
    );
    if (exercises.length === 0) return;

    setSummary(null);
    setSession({
      lessonId: lesson.id,
      unitId: unit.id,
      unitTitle: unit.title,
      unitTotalLessons: unitLessons.length,
      lessonTitle: `${unit.title} · ${lesson.title}`,
      queue: exercises,
      currentIndex: 0,
      initialTotal: exercises.length,
      correctFirstTryCount: 0,
      attemptsCount: 0,
      requeuedIds: [],
      results: [],
      startedAt: Date.now(),
    });
  };

  const startWeakWordsPractice = () => {
    triggerHaptic("tap");
    const pool =
      weakWords.length > 0
        ? weakWords.slice(0, 6)
        : ALL_VOCAB_WORDS.slice(0, 5);
    const exercises = buildLessonExercises(pool, [], Date.now() % 997);
    if (exercises.length === 0) return;

    setSummary(null);
    setSession({
      lessonId: `weak-practice-${Date.now()}`,
      unitId: pool[0].unitId,
      unitTitle: "Revisão dirigida",
      unitTotalLessons: 1,
      lessonTitle:
        weakWords.length > 0
          ? "Prática de palavras fracas"
          : "Prática rápida de vocabulário",
      queue: exercises,
      currentIndex: 0,
      initialTotal: exercises.length,
      correctFirstTryCount: 0,
      attemptsCount: 0,
      requeuedIds: [],
      results: [],
      startedAt: Date.now(),
    });
  };

  const recordOutcome = (
    ex: VocabExercise,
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

    setSession((prev) => {
      if (!prev) return prev;
      const alreadyRequeued = prev.requeuedIds.includes(ex.id);
      const shouldRequeue = !isCorrect && !isSkipped && !alreadyRequeued;

      const nextQueue = shouldRequeue ? [...prev.queue, ex] : prev.queue;
      const nextRequeuedIds = shouldRequeue
        ? [...prev.requeuedIds, ex.id]
        : prev.requeuedIds;

      const matchedEntries =
        ex.type === "match_pairs" && ex.pairs && ex.pairs.length > 0
          ? ex.pairs
              .map((p) => getVocabWordById(p.wordId))
              .filter((w): w is VocabWord => Boolean(w))
          : [ex.word];

      const newResultEntries = isSkipped
        ? []
        : matchedEntries.map((w) => ({
            wordId: w.id,
            en: w.en,
            pt: w.pt,
            exampleEn: w.exampleEn,
            examplePt: w.examplePt,
            scenario: w.scenario,
            correct: isCorrect,
          }));

      // Track first-try accuracy and individual word outcomes
      const isFirstPass = prev.currentIndex < prev.initialTotal;
      return {
        ...prev,
        queue: nextQueue,
        requeuedIds: nextRequeuedIds,
        attemptsCount: prev.attemptsCount + (isSkipped ? 0 : 1),
        correctFirstTryCount:
          prev.correctFirstTryCount + (isFirstPass && isCorrect && !isSkipped ? 1 : 0),
        results: [...prev.results, ...newResultEntries],
      };
    });
  };

  const handleVerifyCurrent = () => {
    if (!currentExercise || feedback) return;

    if (
      currentExercise.type === "listen_pick_en" ||
      currentExercise.type === "pick_pt" ||
      currentExercise.type === "fill_blank"
    ) {
      const picked = currentExercise.options?.find((o) => o.id === selectedOptionId);
      if (!picked) return;
      const rightOpt = currentExercise.options?.find((o) => o.isCorrect);
      if (picked.isCorrect) {
        recordOutcome(
          currentExercise,
          true,
          "Correto!",
          `${currentExercise.word.en} = ${currentExercise.word.pt}. "${currentExercise.word.exampleEn}"`
        );
      } else {
        recordOutcome(
          currentExercise,
          false,
          `Resposta certa: ${rightOpt?.label || currentExercise.word.en}`,
          `${currentExercise.word.en} significa "${currentExercise.word.pt}". Vamos revisar no fim da lição.`
        );
      }
      return;
    }

    if (currentExercise.type === "build_sentence" && currentExercise.sentenceBlocks) {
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
          `"${target}" — ${currentExercise.word.examplePt}`
        );
      } else {
        recordOutcome(
          currentExercise,
          false,
          `Resposta certa: ${target}`,
          `Tradução: "${currentExercise.word.examplePt}". Vamos praticar novamente no fim.`
        );
      }
      return;
    }

    if (currentExercise.type === "listen_type") {
      const target = currentExercise.expectedText || currentExercise.word.en;
      if (isMatchingSpokenOrTyped(typedAnswer, target)) {
        recordOutcome(
          currentExercise,
          true,
          "Correto!",
          `${currentExercise.word.en} = ${currentExercise.word.pt}.`
        );
      } else {
        recordOutcome(
          currentExercise,
          false,
          `Resposta certa: ${target}`,
          `Em português: "${currentExercise.word.pt}". Vamos revisar esta palavra ao final.`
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
        // Also record outcomes for all paired words
        recordOutcome(
          currentExercise,
          !pairHadMistake,
          pairHadMistake ? "Pares concluídos com revisão!" : "Correto!",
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
        const target = currentExercise.expectedText || currentExercise.word.en;
        if (isMatchingSpokenOrTyped(transcript, target)) {
          recordOutcome(
            currentExercise,
            true,
            "Correto!",
            `Você falou "${transcript}". Ótima pronúncia!`
          );
        } else {
          recordOutcome(
            currentExercise,
            false,
            `Resposta certa: ${target}`,
            `O navegador ouviu "${transcript || "..."}". Vamos tentar de novo no final.`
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
      "Áudio anotado sem microfone!",
      `Palavra praticada: "${currentExercise.word.en}" (${currentExercise.word.pt}).`,
      true
    );
  };

  const handleContinueLesson = () => {
    if (!session) return;
    triggerHaptic("tap");
    stopBrowserTts();

    const nextIdx = session.currentIndex + 1;
    if (nextIdx < session.queue.length) {
      setSession({ ...session, currentIndex: nextIdx });
      return;
    }

    // Lesson finished!
    const elapsedSeconds = Math.max(
      10,
      Math.round((Date.now() - session.startedAt) / 1000)
    );
    const totalCounted = Math.max(1, session.initialTotal);
    const accuracyPercent = Math.min(
      100,
      Math.round((session.correctFirstTryCount / totalCounted) * 100)
    );
    const accuracyBonus =
      accuracyPercent === 100 ? 10 : accuracyPercent >= 80 ? 5 : 0;
    const xpEarned = 10 + accuracyBonus;

    const prevCrown = state.vocab.unitCrowns[session.unitId] || 0;
    const { addedToSrsCount } = onCompleteLesson({
      lessonId: session.lessonId,
      unitId: session.unitId,
      unitTotalLessons: session.unitTotalLessons,
      xpEarned,
      elapsedSeconds,
      results: session.results,
    });

    const completedAfter = new Set([
      ...state.vocab.completedLessonIds,
      ...(session.lessonId.startsWith("weak-practice") ? [] : [session.lessonId]),
    ]);
    const completedInUnit = Array.from(completedAfter).filter((id) =>
      id.startsWith(`${session.unitId}__`)
    ).length;
    const crownEarned =
      prevCrown === 0 &&
      !session.lessonId.startsWith("weak-practice") &&
      completedInUnit >= session.unitTotalLessons;

    playFeedbackTone("complete");
    triggerHaptic("celebrate");

    setSummary({
      lessonTitle: session.lessonTitle,
      unitTitle: session.unitTitle,
      xpEarned,
      accuracyPercent,
      elapsedSeconds,
      crownEarned,
      addedToSrsCount,
    });
    setSession(null);
  };

  const filteredMyWords = useMemo(() => {
    const q = wordSearch.trim().toLowerCase();
    return ALL_VOCAB_WORDS.filter((w) => {
      const mastery = getWordMastery(state.vocab.wordStats[w.id]);
      if (masteryFilter !== "all" && mastery !== masteryFilter) return false;
      if (!q) return true;
      return (
        w.en.toLowerCase().includes(q) ||
        w.pt.toLowerCase().includes(q) ||
        w.exampleEn.toLowerCase().includes(q) ||
        w.examplePt.toLowerCase().includes(q)
      );
    });
  }, [wordSearch, masteryFilter, state.vocab.wordStats]);

  // ========== VIEW 1: LESSON CELEBRATION SUMMARY ==========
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
                ? `${summary.addedToSrsCount} palavras novas adicionadas automaticamente ao baralho de Revisão (SRS)!`
                : "Palavras sincronizadas com seu progresso e baralho de Revisão (SRS)!"}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => setSummary(null)}
              className="flex-1 min-h-[52px] px-6 py-3 rounded-2xl bg-amber-500 text-slate-950 font-bold text-base hover:bg-amber-400 active:scale-[0.98] transition"
            >
              Continuar trilha
            </button>
            <button
              type="button"
              onClick={() => {
                setSummary(null);
                onGoToSrs();
              }}
              className="flex-1 min-h-[52px] px-6 py-3 rounded-2xl bg-[#1F272D] border border-white/15 text-[#F2EDE4] font-semibold text-base hover:bg-[#283239] active:scale-[0.98] transition"
            >
              Abrir Revisão SRS
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ========== VIEW 2: ACTIVE LESSON RUNNER ==========
  if (session && currentExercise) {
    const progressPercent = Math.round(
      (session.currentIndex / Math.max(1, session.queue.length)) * 100
    );

    const canCheck =
      !feedback &&
      ((currentExercise.type === "listen_pick_en" ||
        currentExercise.type === "pick_pt" ||
        currentExercise.type === "fill_blank") &&
        Boolean(selectedOptionId) ||
        (currentExercise.type === "build_sentence" && chosenBlockIndices.length > 0) ||
        (currentExercise.type === "listen_type" && typedAnswer.trim().length > 0));

    return (
      <div className="max-w-2xl mx-auto pb-40 space-y-6 animate-page-enter">
        {/* Top bar */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              stopBrowserTts();
              stopMicRef.current?.();
              setSession(null);
            }}
            aria-label="Sair da lição"
            className="w-11 h-11 rounded-xl bg-[#161C20] border border-white/10 text-[#C7D0D4] hover:text-white flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex-1 space-y-1">
            <div className="flex items-center justify-between text-sm text-[#9AA6AC]">
              <span className="font-semibold text-[#F2EDE4] truncate">
                {session.lessonTitle}
              </span>
              <span className="font-mono-num shrink-0">
                {session.currentIndex + 1}/{session.queue.length}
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

        {/* Exercise Card */}
        <div className="rounded-3xl bg-[#161C20] border border-white/[0.08] p-5 sm:p-7 space-y-6 shadow-[0_14px_40px_-18px_rgba(0,0,0,0.75)]">
          <p className="text-base sm:text-lg font-bold text-[#F2EDE4]">
            {currentExercise.promptPt}
          </p>

          {/* Audio controls when applicable */}
          {currentExercise.audioText && (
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

          {/* Type 1 & 2: Multiple choice (listen_pick_en / pick_pt) */}
          {(currentExercise.type === "listen_pick_en" ||
            currentExercise.type === "pick_pt") && (
            <div className="space-y-4">
              {currentExercise.type === "pick_pt" && (
                <div className="rounded-2xl bg-[#0D1114] border border-white/10 p-5 text-center space-y-1">
                  <p className="text-sm text-[#9AA6AC]">Palavra / expressão:</p>
                  <p className="text-2xl sm:text-3xl font-bold text-amber-300">
                    {currentExercise.word.en}
                  </p>
                </div>
              )}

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
                        if (currentExercise.type === "listen_pick_en") {
                          speakBrowserEnglish(opt.label, 1);
                        }
                      }}
                      className={`min-h-[58px] px-5 py-3 rounded-2xl border text-left font-semibold text-base transition active:scale-[0.98] ${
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

          {/* Type 3: Match pairs */}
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

          {/* Type 4: Build sentence with word blocks */}
          {currentExercise.type === "build_sentence" && currentExercise.sentenceBlocks && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#0D1114] border border-white/10 p-4 space-y-1">
                <p className="text-sm text-[#9AA6AC]">Frase em português:</p>
                <p className="text-base sm:text-lg font-semibold text-[#F2EDE4]">
                  “{currentExercise.word.examplePt}”
                </p>
              </div>

              {/* Answer tray */}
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

              {/* Available blocks */}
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

          {/* Type 5: Fill in the blank */}
          {currentExercise.type === "fill_blank" && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#0D1114] border border-white/10 p-5 space-y-2">
                <p className="text-lg sm:text-xl font-bold text-[#F2EDE4] leading-relaxed">
                  {currentExercise.blankSentenceEn?.split("___").map((part, i, arr) => (
                    <React.Fragment key={i}>
                      {part}
                      {i < arr.length - 1 && (
                        <span className="inline-block min-w-[110px] mx-1 px-3 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-300 text-center">
                          {currentExercise.options?.find((o) => o.id === selectedOptionId)
                            ?.label || "______"}
                        </span>
                      )}
                    </React.Fragment>
                  ))}
                </p>
                <p className="text-sm text-[#9AA6AC]">
                  {currentExercise.word.examplePt}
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

          {/* Type 6: Speak word / phrase with browser SpeechRecognition */}
          {currentExercise.type === "speak_word" && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#0D1114] border border-white/10 p-5 text-center space-y-2">
                <p className="text-2xl sm:text-3xl font-bold text-amber-300">
                  {currentExercise.expectedText}
                </p>
                <p className="text-base text-[#C7D0D4]">
                  {currentExercise.word.pt}
                </p>
                <p className="text-sm text-[#9AA6AC] pt-1">
                  Exemplo: “{currentExercise.word.exampleEn}”
                </p>
              </div>

              {spokenTranscript && (
                <div className="rounded-xl bg-[#101519] border border-white/10 px-4 py-3 text-sm text-[#D2DBE0]">
                  Reconhecido: <strong className="text-[#F2EDE4]">“{spokenTranscript}”</strong>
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
                            : "Testar microfone"}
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

          {/* Type 7: Listen and type */}
          {currentExercise.type === "listen_type" && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-[#0D1114] border border-white/10 p-4 text-sm text-[#C7D0D4]">
                Dica em português: <strong className="text-[#F2EDE4]">{currentExercise.word.pt}</strong>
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

        {/* Sticky Bottom Feedback / Check Bar */}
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
            currentExercise.type !== "speak_word" && (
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
  }

  // ========== VIEW 3: MAIN HUB (TRILHA / MINHAS PALAVRAS) ==========
  return (
    <div className="space-y-6">
      {/* Header & Gamification Stats */}
      <div className="rounded-3xl bg-[#161C20] border border-white/[0.08] p-5 sm:p-6 space-y-5 shadow-[0_12px_36px_-18px_rgba(0,0,0,0.75)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#F2EDE4]">
              Palavras da Pousada
            </h1>
            <p className="text-sm sm:text-base text-[#B7C2C7]">
              Trilha de vocabulário essencial do atendimento. Sem limite de vidas — pratique no seu ritmo.
            </p>
          </div>

          <div className="flex items-center gap-2 bg-[#0D1114] p-1.5 rounded-2xl border border-white/10 shrink-0 self-start">
            <button
              type="button"
              onClick={() => {
                triggerHaptic("tap");
                setSubTab("path");
              }}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold transition ${
                subTab === "path"
                  ? "bg-amber-500 text-slate-950"
                  : "text-[#B7C2C7] hover:text-white"
              }`}
            >
              Trilha
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic("tap");
                setSubTab("my_words");
              }}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold transition ${
                subTab === "my_words"
                  ? "bg-amber-500 text-slate-950"
                  : "text-[#B7C2C7] hover:text-white"
              }`}
            >
              Minhas palavras ({ALL_VOCAB_WORDS.length})
            </button>
          </div>
        </div>

        {/* Metrics Row + Configurable Daily XP Goal */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          <div className="lg:col-span-7 rounded-2xl bg-[#0D1114] border border-white/10 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-[#F2EDE4] flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-400" />
                <span>
                  Meta diária: {state.vocab.xpToday} / {state.vocab.dailyXpGoal} XP
                </span>
              </span>
              <span className="font-mono-num font-bold text-amber-400">
                {xpGoalPercent}%
              </span>
            </div>

            <div className="h-3 w-full rounded-full bg-[#192025] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  xpGoalPercent >= 100
                    ? "bg-gradient-to-r from-amber-400 to-emerald-400"
                    : "bg-amber-500"
                }`}
                style={{ width: `${xpGoalPercent}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-sm text-[#9AA6AC]">Escolher meta de XP:</span>
              <div className="flex items-center gap-2">
                {([20, 50, 100] as DailyXpGoal[]).map((goal) => (
                  <button
                    key={goal}
                    type="button"
                    onClick={() => {
                      triggerHaptic("tap");
                      onUpdateDailyGoal(goal);
                    }}
                    className={`min-h-[36px] px-3 py-1 rounded-xl text-sm font-mono-num font-semibold border transition ${
                      state.vocab.dailyXpGoal === goal
                        ? "bg-amber-500/20 border-amber-400 text-amber-300"
                        : "bg-[#161C20] border-white/10 text-[#9AA6AC] hover:text-white"
                    }`}
                  >
                    {goal} XP
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-[#0D1114] border border-white/10 p-4 flex flex-col justify-between">
              <span className="text-sm text-[#9AA6AC] flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-amber-400 shrink-0" />
                Ofensiva
              </span>
              <p className="text-2xl font-bold font-mono-num text-[#F2EDE4] mt-2">
                {state.streakDays}d
              </p>
            </div>
            <div className="rounded-2xl bg-[#0D1114] border border-white/10 p-4 flex flex-col justify-between">
              <span className="text-sm text-[#9AA6AC] flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-emerald-400 shrink-0" />
                XP Total
              </span>
              <p className="text-2xl font-bold font-mono-num text-[#F2EDE4] mt-2">
                {state.vocab.totalXp}
              </p>
            </div>
            <div className="rounded-2xl bg-[#0D1114] border border-white/10 p-4 flex flex-col justify-between">
              <span className="text-sm text-[#9AA6AC] flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                Coroas
              </span>
              <p className="text-2xl font-bold font-mono-num text-[#F2EDE4] mt-2">
                {totalCrowns}
              </p>
            </div>
          </div>
        </div>
      </div>

      {subTab === "path" ? (
        <div className="space-y-6">
          {/* Weak words targeted CTA */}
          {weakWords.length > 0 && (
            <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-base font-bold text-rose-200">
                  Você tem {weakWords.length}{" "}
                  {weakWords.length === 1 ? "palavra fraca" : "palavras fracas"} para reforçar
                </p>
                <p className="text-sm text-rose-200/80">
                  Faça uma sessão rápida focada nas palavras que você errou antes.
                </p>
              </div>
              <button
                type="button"
                onClick={startWeakWordsPractice}
                className="min-h-[48px] px-5 py-3 rounded-xl bg-rose-500 text-white font-bold text-sm flex items-center justify-center gap-2 hover:bg-rose-400 active:scale-[0.98] transition shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Praticar palavras fracas</span>
              </button>
            </div>
          )}

          {/* 6 Thematic Units in Vertical Path */}
          <div className="space-y-8">
            {VOCAB_UNITS.map((unit) => {
              const lessons = getLessonsForUnit(unit);
              const completedInUnit = lessons.filter((l) =>
                state.vocab.completedLessonIds.includes(l.id)
              ).length;
              const crowns = state.vocab.unitCrowns[unit.id] || 0;

              return (
                <section
                  key={unit.id}
                  className={`rounded-3xl bg-gradient-to-br ${unit.bgTintClass} border border-white/[0.08] overflow-hidden shadow-[0_14px_40px_-20px_rgba(0,0,0,0.75)]`}
                >
                  {/* Unit Header with Real Pousada Photo */}
                  <div className="p-5 sm:p-6 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <img
                        src={unit.photo.src}
                        alt={unit.photo.alt}
                        loading="lazy"
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-white/15 shrink-0"
                      />
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-lg border text-sm font-bold ${unit.badgeClass}`}
                          >
                            Unidade {unit.number}
                          </span>
                          {crowns > 0 && (
                            <span className="inline-flex items-center gap-1 text-sm font-bold text-amber-300">
                              <Crown className="w-4 h-4 text-amber-400" />
                              {crowns}
                            </span>
                          )}
                        </div>
                        <h2 className="text-xl font-bold text-[#F2EDE4]">
                          {unit.title}
                        </h2>
                        <p className="text-sm text-[#C7D0D4]">{unit.subtitle}</p>
                      </div>
                    </div>

                    <div className="text-sm font-mono-num text-[#D2DBE0] shrink-0">
                      {completedInUnit}/{lessons.length} lições · {unit.words.length} palavras
                    </div>
                  </div>

                  {/* Vertical Zigzag Learning Path Nodes */}
                  <div className="py-7 px-5 flex flex-col items-center gap-6">
                    {lessons.map((lesson, idx) => {
                      const isDone = state.vocab.completedLessonIds.includes(lesson.id);
                      const prevDone =
                        idx === 0 ||
                        state.vocab.completedLessonIds.includes(lessons[idx - 1].id);
                      const isUnlocked = prevDone;
                      const isNext = isUnlocked && !isDone;
                      const offsetClass =
                        idx % 3 === 1
                          ? "sm:-translate-x-10"
                          : idx % 3 === 2
                            ? "sm:translate-x-10"
                            : "";

                      const previewWords = lesson.newWordIds
                        .map((id) => getVocabWordById(id)?.en)
                        .filter(Boolean)
                        .slice(0, 3)
                        .join(" · ");

                      return (
                        <div
                          key={lesson.id}
                          className={`flex flex-col items-center text-center gap-2.5 max-w-xs transition ${offsetClass}`}
                        >
                          <button
                            type="button"
                            disabled={!isUnlocked}
                            onClick={() => startLesson(unit, lesson)}
                            className={`w-20 h-20 rounded-full border-4 flex items-center justify-center shadow-lg transition ${
                              isDone
                                ? "bg-emerald-500 border-emerald-300 text-slate-950 hover:scale-105 active:scale-95"
                                : isNext
                                  ? `${unit.ringClass} hover:scale-105 active:scale-95 ring-4 ring-white/15`
                                  : "bg-[#1A2126] border-white/10 text-[#6B7880] cursor-not-allowed"
                            }`}
                          >
                            {isDone ? (
                              <Check className="w-8 h-8 stroke-[3]" />
                            ) : isUnlocked ? (
                              <Play className="w-8 h-8 fill-current ml-0.5" />
                            ) : (
                              <Lock className="w-7 h-7" />
                            )}
                          </button>

                          <div className="space-y-0.5">
                            <p className="text-base font-bold text-[#F2EDE4]">
                              {lesson.title}
                            </p>
                            <p className="text-sm text-[#B7C2C7]">
                              {isUnlocked
                                ? previewWords
                                : "Conclua a lição anterior para liberar"}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        /* ========== SUB-TAB: MINHAS PALAVRAS ========== */
        <div className="space-y-5">
          <div className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[#F2EDE4]">
                Treino focado nas palavras mais difíceis
              </h2>
              <p className="text-sm text-[#B7C2C7]">
                {weakWords.length > 0
                  ? `${weakWords.length} palavras marcadas como fracas até agora.`
                  : "Nenhuma palavra fraca registrada ainda — faça uma prática rápida para testar!"}
              </p>
            </div>
            <button
              type="button"
              onClick={startWeakWordsPractice}
              className="min-h-[48px] px-5 py-3 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 hover:bg-amber-400 active:scale-[0.98] transition shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Praticar palavras fracas</span>
            </button>
          </div>

          {/* Search and Filter Controls */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#9AA6AC] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={wordSearch}
                onChange={(e) => setWordSearch(e.target.value)}
                placeholder="Buscar palavra em inglês ou português..."
                className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-2xl bg-[#161C20] border border-white/10 text-[#F2EDE4] placeholder-[#7D8A91] text-sm focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: "all", label: "Todas" },
                  { id: "fraca", label: "Fracas" },
                  { id: "media", label: "Médias" },
                  { id: "forte", label: "Fortes" },
                  { id: "nova", label: "Novas" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic("tap");
                    setMasteryFilter(f.id);
                  }}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-semibold border transition ${
                    masteryFilter === f.id
                      ? "bg-amber-500 text-slate-950 border-amber-400"
                      : "bg-[#161C20] text-[#B7C2C7] border-white/10 hover:text-white"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Word Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredMyWords.map((word) => {
              const stat = state.vocab.wordStats[word.id];
              const mastery = getWordMastery(stat);
              const badgeMap: Record<
                MasteryLevel,
                { label: string; cls: string }
              > = {
                fraca: {
                  label: "fraca",
                  cls: "bg-rose-500/15 text-rose-300 border-rose-500/35",
                },
                media: {
                  label: "média",
                  cls: "bg-amber-500/15 text-amber-300 border-amber-500/35",
                },
                forte: {
                  label: "forte",
                  cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
                },
                nova: {
                  label: "nova",
                  cls: "bg-white/5 text-[#9AA6AC] border-white/15",
                },
              };

              return (
                <div
                  key={word.id}
                  className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-5 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="text-lg font-bold text-[#F2EDE4]">{word.en}</p>
                      <p className="text-base text-amber-300 font-medium">{word.pt}</p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg border text-sm font-semibold shrink-0 ${badgeMap[mastery].cls}`}
                    >
                      {badgeMap[mastery].label}
                    </span>
                  </div>

                  <div className="rounded-xl bg-[#0D1114] border border-white/[0.06] p-3 space-y-1">
                    <p className="text-sm text-[#E5E9EC] font-medium">
                      “{word.exampleEn}”
                    </p>
                    <p className="text-sm text-[#9AA6AC]">{word.examplePt}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleSpeakListWord(word.id, word.en, 1)}
                        className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border text-sm font-semibold flex items-center gap-1.5 transition ${
                          playingListId === `${word.id}-1`
                            ? "bg-amber-500 text-slate-950 border-amber-400"
                            : "bg-[#1F272D] text-[#F2EDE4] border-white/10 hover:bg-[#273138]"
                        }`}
                      >
                        <Volume2 className="w-4 h-4" />
                        <span>Ouvir</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSpeakListWord(word.id, word.en, 0.7)}
                        className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border text-sm font-semibold flex items-center gap-1.5 transition ${
                          playingListId === `${word.id}-0.7`
                            ? "bg-amber-500 text-slate-950 border-amber-400"
                            : "bg-[#1F272D] text-[#C7D0D4] border-white/10 hover:bg-[#273138]"
                        }`}
                      >
                        <span aria-hidden="true">🐢</span>
                        <span>Lento</span>
                      </button>
                    </div>

                    {stat && (
                      <span className="text-sm font-mono-num text-[#9AA6AC]">
                        {stat.correctCount}✓ · {stat.wrongCount}✕
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {filteredMyWords.length === 0 && (
            <div className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-8 text-center text-base text-[#9AA6AC]">
              Nenhuma palavra encontrada para este filtro.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
