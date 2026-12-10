import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Camera,
  Check,
  Clock,
  Crown,
  Flame,
  Lock,
  MessageCircle,
  Mic,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  Zap,
} from "lucide-react";
import {
  buildTrailNodeExercises,
  getNextActiveTrailTarget,
  isTrailNodeCompleted,
  isTrailNodeUnlocked,
  TRAIL_UNITS,
  TrailNode,
  TrailUnit,
} from "../data/trailUnits";
import {
  AppState,
  DailyXpGoal,
  TabId,
  VoiceScenarioId,
} from "../types/app";
import { triggerHaptic } from "../utils/haptics";
import {
  CompletedTrailLessonResult,
  TrailLessonRunner,
} from "./TrailLessonRunner";

interface TrailScreenProps {
  state: AppState;
  dueCount: number;
  onCompleteLesson: (payload: {
    lessonId: string;
    unitId: string;
    unitTotalLessons: number;
    xpEarned: number;
    elapsedSeconds: number;
    awardCrown?: boolean;
    results: CompletedTrailLessonResult[];
  }) => { addedToSrsCount: number };
  onUpdateDailyGoal: (goal: DailyXpGoal) => void;
  onStartVoiceChallenge: (scenarioId: VoiceScenarioId) => void;
  onNavigate: (tab: TabId) => void;
}

const ZIGZAG_OFFSETS = [
  "translate-x-0",
  "-translate-x-10 sm:-translate-x-14",
  "translate-x-0",
  "translate-x-10 sm:translate-x-14",
  "translate-x-0",
];

export const TrailScreen: React.FC<TrailScreenProps> = ({
  state,
  dueCount,
  onCompleteLesson,
  onUpdateDailyGoal,
  onStartVoiceChallenge,
  onNavigate,
}) => {
  const [activeLesson, setActiveLesson] = useState<{
    unit: TrailUnit;
    node: TrailNode;
    exercises: ReturnType<typeof buildTrailNodeExercises>;
  } | null>(null);
  const [showGoalPicker, setShowGoalPicker] = useState(false);
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);

  const nextNodeRef = useRef<HTMLDivElement | null>(null);
  const hasAutoScrolledRef = useRef(false);

  const nextTarget = useMemo(() => getNextActiveTrailTarget(state), [state]);

  const totalTodaySec =
    state.daily.srsSeconds +
    state.daily.shadowingSeconds +
    state.daily.voiceSeconds;
  const todayMinutes = Math.floor(totalTodaySec / 60);

  const xpGoalPercent = Math.min(
    100,
    Math.round(
      (state.vocab.xpToday / Math.max(1, state.vocab.dailyXpGoal)) * 100
    )
  );

  // Smoothly auto-scroll to the next active lesson node when entering the Trail
  useEffect(() => {
    if (activeLesson) return;
    if (hasAutoScrolledRef.current) return;
    hasAutoScrolledRef.current = true;

    const timer = window.setTimeout(() => {
      nextNodeRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [activeLesson]);

  const handleOpenNode = (unit: TrailUnit, node: TrailNode) => {
    triggerHaptic("tap");
    if (node.kind === "voice_challenge") {
      onStartVoiceChallenge(unit.voiceScenarioId);
      return;
    }
    const exercises = buildTrailNodeExercises(unit, node.kind, state.vocab);
    setActiveLesson({ unit, node, exercises });
  };

  if (activeLesson) {
    return (
      <TrailLessonRunner
        lessonId={activeLesson.node.id}
        unitId={activeLesson.unit.id}
        unitTitle={`U${activeLesson.unit.number}: ${activeLesson.unit.title}`}
        lessonTitle={activeLesson.node.title}
        unitTotalInteractiveLessons={4}
        exercises={activeLesson.exercises}
        prevUnitCrown={state.vocab.unitCrowns[activeLesson.unit.id] || 0}
        isReviewNode={activeLesson.node.kind === "unit_review"}
        onComplete={onCompleteLesson}
        onClose={() => setActiveLesson(null)}
        onGoToSrs={() => {
          setActiveLesson(null);
          onNavigate("srs");
        }}
      />
    );
  }

  const renderNodeIcon = (
    node: TrailNode,
    isCompleted: boolean,
    isUnlocked: boolean
  ) => {
    if (!isUnlocked) {
      return <Lock className="w-7 h-7" />;
    }
    if (node.kind === "voice_challenge") {
      return <Mic className="w-8 h-8" />;
    }
    if (isCompleted) {
      return <Check className="w-8 h-8 stroke-[3]" />;
    }
    switch (node.kind) {
      case "words":
        return <BookOpen className="w-7 h-7" />;
      case "phrases":
        return <Volume2 className="w-7 h-7" />;
      case "respond_guest":
        return <MessageCircle className="w-7 h-7" />;
      case "unit_review":
        return <RotateCcw className="w-7 h-7" />;
      default:
        return <Play className="w-7 h-7 fill-current ml-0.5" />;
    }
  };

  return (
    <div className="space-y-6 pb-28 md:pb-24">
      {/* Compact Day Summary Header */}
      <header className="rounded-3xl bg-[#161C20] border border-white/[0.08] p-4 sm:p-5 space-y-4 shadow-[0_12px_36px_-18px_rgba(0,0,0,0.75)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm text-amber-300 font-semibold">
              Pousada Denada · Nível {state.level} de 5
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2EDE4] tracking-tight">
              Trilha de Atendimento
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {dueCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("tap");
                  onNavigate("srs");
                }}
                className="min-h-[42px] px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-200 text-sm font-semibold flex items-center gap-2 hover:bg-amber-500/25 active:scale-95 transition whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Revisão: {dueCount}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerHaptic("tap");
                onNavigate("tour");
              }}
              className="md:hidden min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1F272D] border border-white/10 text-[#F2EDE4] text-sm font-semibold flex items-center gap-2 active:scale-95 transition whitespace-nowrap"
            >
              <Camera className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Tour</span>
            </button>
          </div>
        </div>

        {/* 3 Compact Daily Summary Metrics */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          {/* Streak */}
          <div className="rounded-2xl bg-[#0D1114] border border-white/10 p-3 sm:p-3.5 flex flex-col justify-between">
            <span className="text-sm text-[#9AA6AC] flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="truncate">Ofensiva</span>
            </span>
            <p className="text-xl sm:text-2xl font-bold font-mono-num text-[#F2EDE4] mt-1">
              {state.streakDays} {state.streakDays === 1 ? "dia" : "dias"}
            </p>
          </div>

          {/* XP today / goal */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic("tap");
              setShowGoalPicker((s) => !s);
            }}
            className="text-left rounded-2xl bg-[#0D1114] border border-white/10 hover:border-amber-400/40 p-3 sm:p-3.5 flex flex-col justify-between transition"
          >
            <span className="text-sm text-[#9AA6AC] flex items-center justify-between gap-1">
              <span className="flex items-center gap-1.5 truncate">
                <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                <span>XP hoje</span>
              </span>
              <span className="font-mono-num text-amber-300 font-semibold">
                {xpGoalPercent}%
              </span>
            </span>
            <p className="text-xl sm:text-2xl font-bold font-mono-num text-[#F2EDE4] mt-1">
              {state.vocab.xpToday}/{state.vocab.dailyXpGoal}
            </p>
          </button>

          {/* Minutes spoken */}
          <div className="rounded-2xl bg-[#0D1114] border border-white/10 p-3 sm:p-3.5 flex flex-col justify-between">
            <span className="text-sm text-[#9AA6AC] flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="truncate">Falados</span>
            </span>
            <p className="text-xl sm:text-2xl font-bold font-mono-num text-[#F2EDE4] mt-1">
              {Math.round(state.totalMinutesSpoken)} min
            </p>
            <p className="text-sm text-[#9AA6AC] font-mono-num">
              {todayMinutes} min hoje
            </p>
          </div>
        </div>

        {/* XP Goal Selector Drawer */}
        {showGoalPicker && (
          <div className="rounded-2xl bg-[#0D1114] border border-amber-500/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-semibold text-[#D2DBE0]">
              Meta diária de XP:
            </span>
            <div className="flex items-center gap-2">
              {([20, 50, 100] as DailyXpGoal[]).map((goal) => (
                <button
                  key={goal}
                  type="button"
                  onClick={() => {
                    triggerHaptic("tap");
                    onUpdateDailyGoal(goal);
                    setShowGoalPicker(false);
                  }}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-sm font-mono-num font-bold transition ${
                    state.vocab.dailyXpGoal === goal
                      ? "bg-amber-500 text-slate-950 border-amber-400"
                      : "bg-[#161C20] text-[#C7D0D4] border-white/10 hover:text-white"
                  }`}
                >
                  {goal} XP
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Locked feedback toast */}
      {lockedNotice && (
        <div className="rounded-2xl bg-[#1A2127] border border-amber-400/35 px-4 py-3 text-sm text-amber-200 text-center">
          {lockedNotice}
        </div>
      )}

      {/* 7 Units in Stay Order */}
      <div className="space-y-8">
        {TRAIL_UNITS.map((unit, unitIndex) => {
          const isCurrentUnit = unit.id === nextTarget.unit.id;
          const completedCount = unit.nodes.filter((n) =>
            isTrailNodeCompleted(state, unit, n)
          ).length;
          const crowns =
            state.vocab.unitCrowns[unit.id] ||
            (completedCount >= 4 ? 1 : 0);

          return (
            <section
              key={unit.id}
              className={`rounded-3xl bg-gradient-to-br ${unit.bgTintClass} overflow-hidden transition shadow-[0_14px_40px_-20px_rgba(0,0,0,0.75)] ${
                isCurrentUnit
                  ? "border-2 border-amber-400/55"
                  : "border border-white/[0.08]"
              }`}
            >
              {/* Unit Header with Real Pousada Photo */}
              <div className="p-5 sm:p-6 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <img
                    src={unit.photo.src}
                    alt={unit.photo.alt}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-white/15 shrink-0"
                  />
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span
                        className={`px-2.5 py-0.5 rounded-lg border font-bold ${unit.badgeClass}`}
                      >
                        Unidade {unit.number}
                      </span>
                      {isCurrentUnit && (
                        <span className="font-semibold text-amber-300">
                          · Unidade atual
                        </span>
                      )}
                      {crowns > 0 && (
                        <span className="inline-flex items-center gap-1 font-bold text-amber-300">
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
                  {completedCount}/{unit.nodes.length} nós
                </div>
              </div>

              {/* Vertical Zigzag Path of 3D Circular Nodes */}
              <div className="py-8 px-4 flex flex-col items-center gap-7">
                {unit.nodes.map((node, nodeIndex) => {
                  const isCompleted = isTrailNodeCompleted(state, unit, node);
                  const isUnlocked = isTrailNodeUnlocked(
                    state,
                    unitIndex,
                    nodeIndex
                  );
                  const isCurrentNode =
                    nextTarget.unit.id === unit.id &&
                    nextTarget.node.id === node.id;
                  const isVoice = node.kind === "voice_challenge";

                  const offsetClass =
                    ZIGZAG_OFFSETS[nodeIndex % ZIGZAG_OFFSETS.length];

                  // Determine 3D circular button styling
                  let circleStyle: React.CSSProperties;
                  let textColorClass = "text-slate-950";

                  if (!isUnlocked) {
                    circleStyle = {
                      backgroundColor: "#1D2429",
                      boxShadow: "0 7px 0 #0B0E11",
                    };
                    textColorClass = "text-[#6D7A82]";
                  } else if (isCompleted) {
                    circleStyle = {
                      background:
                        "linear-gradient(180deg, #FCD34D 0%, #F59E0B 100%)",
                      boxShadow: "0 7px 0 #B45309",
                    };
                    textColorClass = "text-slate-950";
                  } else {
                    circleStyle = {
                      backgroundColor: unit.accentHex,
                      boxShadow: `0 7px 0 ${unit.shadowHex}`,
                    };
                    textColorClass = "text-slate-950";
                  }

                  return (
                    <div
                      key={node.id}
                      ref={isCurrentNode ? nextNodeRef : undefined}
                      className={`relative flex flex-col items-center text-center gap-2.5 max-w-[230px] transition ${offsetClass}`}
                    >
                      {isCurrentNode && (
                        <div className="px-3.5 py-1 rounded-xl bg-[#0D1114] border border-amber-400/60 text-amber-300 text-sm font-bold shadow-md">
                          {isVoice ? "Desafio ao vivo" : "Próxima lição"}
                        </div>
                      )}

                      <div className="relative flex items-center justify-center">
                        {isCurrentNode && (
                          <span
                            aria-hidden="true"
                            className="absolute -inset-2.5 rounded-full border-4 border-amber-400/65 animate-pulse pointer-events-none"
                          />
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            if (!isUnlocked) {
                              triggerHaptic("tap");
                              setLockedNotice(
                                "Conclua a etapa anterior para liberar este nó!"
                              );
                              window.setTimeout(
                                () => setLockedNotice(null),
                                2800
                              );
                              return;
                            }
                            setLockedNotice(null);
                            handleOpenNode(unit, node);
                          }}
                          style={circleStyle}
                          aria-label={`${node.title}${
                            isCompleted
                              ? " (concluído)"
                              : !isUnlocked
                                ? " (bloqueado)"
                                : ""
                          }`}
                          className={`relative w-20 h-20 rounded-full flex items-center justify-center font-bold transition-transform duration-150 ${textColorClass} ${
                            isUnlocked
                              ? "hover:scale-105 active:translate-y-[4px] cursor-pointer"
                              : "cursor-not-allowed opacity-85"
                          }`}
                        >
                          {renderNodeIcon(node, isCompleted, isUnlocked)}

                          {isCompleted && isVoice && (
                            <span
                              aria-hidden="true"
                              className="absolute -top-1 -right-1 w-7 h-7 rounded-full bg-emerald-500 border-2 border-[#0D1114] text-slate-950 flex items-center justify-center"
                            >
                              <Check className="w-4 h-4 stroke-[3]" />
                            </span>
                          )}
                        </button>
                      </div>

                      <div className="space-y-0.5">
                        <p className="text-base font-bold text-[#F2EDE4]">
                          {node.title}
                        </p>
                        <p className="text-sm text-[#B7C2C7] leading-snug">
                          {node.subtitle}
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

      {/* Fixed Big "Continuar" CTA Button */}
      <div className="fixed bottom-[74px] md:bottom-6 left-4 right-4 md:left-72 md:right-8 z-30 pointer-events-none flex justify-center">
        <button
          type="button"
          onClick={() => handleOpenNode(nextTarget.unit, nextTarget.node)}
          className="pointer-events-auto w-full max-w-md min-h-[54px] px-6 py-3 rounded-2xl bg-amber-500 text-slate-950 font-bold text-base flex items-center justify-center gap-2.5 shadow-[0_6px_0_#B45309,0_16px_32px_-8px_rgba(0,0,0,0.8)] hover:bg-amber-400 active:translate-y-[3px] active:shadow-[0_3px_0_#B45309] transition"
        >
          <Play className="w-5 h-5 fill-current shrink-0" />
          <span className="truncate">
            Continuar · U{nextTarget.unit.number}: {nextTarget.node.title}
          </span>
        </button>
      </div>
    </div>
  );
};
