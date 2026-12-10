import React, { useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookmarkPlus,
  Camera,
  Check,
  CheckCircle2,
  Download,
  Mic,
  RotateCcw,
  Search,
  Upload,
  Volume2,
} from "lucide-react";
import { TRAIL_UNITS, TrailExercise } from "../data/trailUnits";
import { ALL_VOCAB_WORDS, VocabWord } from "../data/vocabUnits";
import { checkMicPermissionState, formatMicErrorPt } from "../services/audio";
import { speakBrowserEnglish } from "../services/browserSpeech";
import { exportStateJson, parseImportedStateJson } from "../services/storage";
import {
  AppState,
  ScenarioId,
  TabId,
  VOICE_SCENARIOS,
  VocabWordStat,
} from "../types/app";
import { triggerHaptic } from "../utils/haptics";
import { PWAInstallButton } from "./PWAInstallButton";
import {
  CompletedTrailLessonResult,
  TrailLessonRunner,
} from "./TrailLessonRunner";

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
  onCompleteVocabPractice: (payload: {
    lessonId: string;
    unitId: string;
    unitTotalLessons: number;
    xpEarned: number;
    elapsedSeconds: number;
    awardCrown?: boolean;
    results: CompletedTrailLessonResult[];
  }) => { addedToSrsCount: number };
  onNavigate: (tab: TabId) => void;
}

const LEVEL_DESCRIPTIONS: Record<number, string> = {
  1: "Hóspede fala devagar com frases curtas e vocabulário essencial.",
  2: "Ritmo claro com frases simples conectadas e expressões comuns de viagem.",
  3: "Ritmo natural de conversa com perguntas indiretas e situações variadas.",
  4: "Velocidade nativa com expressões idiomáticas leves e pedidos detalhados.",
  5: "Conversa totalmente natural, rápida e com situações complexas de recepção.",
};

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

function buildWeakPracticeExercises(words: VocabWord[]): TrailExercise[] {
  const pool = words.slice(0, 6);
  const exercises: TrailExercise[] = [];

  pool.forEach((w, idx) => {
    const distractors = ALL_VOCAB_WORDS.filter((o) => o.id !== w.id).slice(
      idx * 3,
      idx * 3 + 3
    );
    exercises.push({
      id: `weak-pick-${idx}-${w.id}`,
      type: idx % 2 === 0 ? "listen_pick_en" : "pick_pt",
      itemId: w.id,
      en: w.en,
      pt: w.pt,
      exampleEn: w.exampleEn,
      examplePt: w.examplePt,
      scenario: w.scenario,
      promptPt:
        idx % 2 === 0
          ? "Ouça e toque na palavra correta em inglês:"
          : "Qual é o significado em português?",
      audioText: w.en,
      options: [
        {
          id: w.id,
          label: idx % 2 === 0 ? w.en : w.pt,
          isCorrect: true,
        },
        ...distractors.map((d) => ({
          id: d.id,
          label: idx % 2 === 0 ? d.en : d.pt,
          isCorrect: false,
        })),
      ].sort((a, b) => a.label.localeCompare(b.label)),
    });
  });

  // Always include at least 2 spoken exercises
  pool.slice(0, 2).forEach((w, idx) => {
    exercises.push({
      id: `weak-speak-${idx}-${w.id}`,
      type: "speak_word",
      itemId: w.id,
      en: w.en,
      pt: w.pt,
      exampleEn: w.exampleEn,
      examplePt: w.examplePt,
      scenario: w.scenario,
      promptPt: "Pratique falando esta palavra ou frase em voz alta:",
      audioText: w.exampleEn,
      expectedText: w.exampleEn,
    });
  });

  return exercises;
}

export const ProgressScreen: React.FC<ProgressScreenProps> = ({
  state,
  onImportState,
  onSaveToSrs,
  onCompleteVocabPractice,
  onNavigate,
}) => {
  const [subTab, setSubTab] = useState<"overview" | "my_words">("overview");
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [micTestMsg, setMicTestMsg] = useState<string | null>(null);
  const [savedErrIds, setSavedErrIds] = useState<Record<string, boolean>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // "Minhas palavras" filters & weak practice
  const [wordSearch, setWordSearch] = useState("");
  const [masteryFilter, setMasteryFilter] = useState<"all" | MasteryLevel>("all");
  const [playingWordKey, setPlayingWordKey] = useState<string | null>(null);
  const [weakSessionExercises, setWeakSessionExercises] = useState<
    TrailExercise[] | null
  >(null);

  const masteredCount = state.cards.filter(
    (c) => c.repetitions >= 3 || c.intervalDays >= 7
  ).length;

  const weakWords = useMemo(() => {
    return ALL_VOCAB_WORDS.filter(
      (w) => getWordMastery(state.vocab.wordStats[w.id]) === "fraca"
    );
  }, [state.vocab.wordStats]);

  const filteredWords = useMemo(() => {
    const q = wordSearch.trim().toLowerCase();
    return ALL_VOCAB_WORDS.filter((w) => {
      const m = getWordMastery(state.vocab.wordStats[w.id]);
      if (masteryFilter !== "all" && m !== masteryFilter) return false;
      if (!q) return true;
      return (
        w.en.toLowerCase().includes(q) ||
        w.pt.toLowerCase().includes(q) ||
        w.exampleEn.toLowerCase().includes(q) ||
        w.examplePt.toLowerCase().includes(q)
      );
    });
  }, [wordSearch, masteryFilter, state.vocab.wordStats]);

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
        err instanceof Error
          ? err.message
          : "Não foi possível ler este arquivo JSON."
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

  if (weakSessionExercises) {
    return (
      <TrailLessonRunner
        lessonId={`weak-practice-${Date.now()}`}
        unitId={TRAIL_UNITS[0].id}
        unitTitle="Minhas palavras"
        lessonTitle={
          weakWords.length > 0
            ? "Prática de palavras fracas"
            : "Prática rápida de vocabulário"
        }
        unitTotalInteractiveLessons={1}
        exercises={weakSessionExercises}
        prevUnitCrown={1}
        onComplete={onCompleteVocabPractice}
        onClose={() => setWeakSessionExercises(null)}
        onGoToSrs={() => {
          setWeakSessionExercises(null);
          onNavigate("srs");
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => onNavigate("trail")}
          className="md:hidden min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold text-amber-400 hover:text-amber-300 active:scale-[0.97]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar para a Trilha</span>
        </button>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-sm text-amber-400 font-semibold">
              Evolução na Pousada Denada
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2EDE4] mt-1 tracking-tight">
              Progresso e Minhas Palavras
            </h1>
          </div>

          <div className="flex items-center gap-1.5 bg-[#161C20] p-1.5 rounded-2xl border border-white/10 self-start">
            <button
              type="button"
              onClick={() => {
                triggerHaptic("tap");
                setSubTab("overview");
              }}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold transition ${
                subTab === "overview"
                  ? "bg-amber-500 text-slate-950"
                  : "text-[#B7C2C7] hover:text-white"
              }`}
            >
              Resumo & Backup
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
      </div>

      {subTab === "my_words" ? (
        <div className="space-y-5">
          <div className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[#F2EDE4]">
                Treino focado nas palavras mais difíceis
              </h2>
              <p className="text-sm text-[#B7C2C7]">
                {weakWords.length > 0
                  ? `${weakWords.length} palavras marcadas como fracas até agora.`
                  : "Nenhuma palavra fraca marcada ainda — faça uma prática rápida para revisar!"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                triggerHaptic("tap");
                const pool =
                  weakWords.length > 0
                    ? weakWords
                    : ALL_VOCAB_WORDS.slice(0, 6);
                setWeakSessionExercises(buildWeakPracticeExercises(pool));
              }}
              className="min-h-[48px] px-5 py-3 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 hover:bg-amber-400 active:scale-[0.98] transition shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Praticar palavras fracas</span>
            </button>
          </div>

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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredWords.map((word) => {
              const stat = state.vocab.wordStats[word.id];
              const mastery = getWordMastery(stat);
              const badgeMap: Record<MasteryLevel, { label: string; cls: string }> = {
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
                        onClick={() => {
                          triggerHaptic("tap");
                          setPlayingWordKey(`${word.id}-1`);
                          speakBrowserEnglish(word.en, 1, () =>
                            setPlayingWordKey(null)
                          );
                        }}
                        className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border text-sm font-semibold flex items-center gap-1.5 transition ${
                          playingWordKey === `${word.id}-1`
                            ? "bg-amber-500 text-slate-950 border-amber-400"
                            : "bg-[#1F272D] text-[#F2EDE4] border-white/10 hover:bg-[#273138]"
                        }`}
                      >
                        <Volume2 className="w-4 h-4" />
                        <span>Ouvir</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic("tap");
                          setPlayingWordKey(`${word.id}-0.7`);
                          speakBrowserEnglish(word.en, 0.7, () =>
                            setPlayingWordKey(null)
                          );
                        }}
                        className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border text-sm font-semibold flex items-center gap-1.5 transition ${
                          playingWordKey === `${word.id}-0.7`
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
        </div>
      ) : (
        <>
          {/* Level Banner */}
          <section className="rounded-3xl bg-[#161C20] border border-white/[0.08] shadow-xl shadow-black/25 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-[#9AA6AC]">
                  Nível atual (sobe pelas notas das conversas)
                </p>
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
              { label: "XP Total na Trilha", value: state.vocab.totalXp },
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

          {/* Tour da pousada quick access (especially handy on mobile) */}
          <section className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-[#F2EDE4]">
                Tour da pousada (com fotos reais)
              </h2>
              <p className="text-sm text-[#B7C2C7]">
                Veja fotos da Pousada Denada e apresente cada espaço em inglês com 3 correções.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("tour")}
              className="min-h-[48px] px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 hover:bg-amber-400 active:scale-[0.98] transition shrink-0"
            >
              <Camera className="w-4 h-4" />
              <span>Abrir Tour da pousada</span>
            </button>
          </section>

          {/* Practiced Scenarios Checklist */}
          <section className="rounded-2xl bg-[#161C20] border border-white/[0.08] shadow-lg shadow-black/20 p-5 space-y-3">
            <h2 className="text-base font-bold text-[#F2EDE4]">
              Cenários da pousada
            </h2>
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
                        <p className="text-sm font-bold text-emerald-300">
                          {err.corrected}
                        </p>
                        <p className="text-sm text-[#C7D0D4]">
                          {err.explanationPt}
                        </p>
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
                          setSavedErrIds((prev) => ({
                            ...prev,
                            [err.id]: true,
                          }));
                        }}
                        className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 shrink-0 transition active:scale-[0.97] ${
                          saved
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-[#1F272D] text-[#F2EDE4] hover:bg-[#28323A]"
                        }`}
                      >
                        {saved ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <BookmarkPlus className="w-4 h-4 text-amber-400" />
                        )}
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
              <h2 className="text-base font-bold text-[#F2EDE4]">
                Últimas conversas
              </h2>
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
        </>
      )}
    </div>
  );
};
