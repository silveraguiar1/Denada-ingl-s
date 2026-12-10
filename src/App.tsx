import React, { useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Camera,
  Compass,
  Mic,
  Sparkles,
} from "lucide-react";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { OnboardingModal } from "./components/OnboardingModal";
import { ProgressScreen } from "./components/ProgressScreen";
import { PWAInstallButton } from "./components/PWAInstallButton";
import { QuickPhrasesScreen } from "./components/QuickPhrasesScreen";
import { SplashScreen } from "./components/SplashScreen";
import { SrsReviewScreen } from "./components/SrsReviewScreen";
import { TourScreen } from "./components/TourScreen";
import { CompletedTrailLessonResult } from "./components/TrailLessonRunner";
import { TrailScreen } from "./components/TrailScreen";
import { VoiceScreen } from "./components/VoiceScreen";
import {
  addCardToSrs,
  countTodaySrsCards,
  createInitialState,
  loadAppState,
  recordCompletedConversation,
  recordVocabLessonCompletion,
  saveAppState,
  scheduleSrsCard,
  touchDailyActivity,
  updateVocabDailyGoal,
} from "./services/storage";
import {
  AppState,
  ConversationRecord,
  DailyXpGoal,
  ScenarioId,
  SrsRating,
  TabId,
  VoiceScenarioId,
} from "./types/app";
import { triggerHaptic } from "./utils/haptics";

const ONBOARDING_STORAGE_KEY = "denada_onboarding_done_v1";

const DESKTOP_NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "trail", label: "Trilha", icon: Compass },
  { id: "voice", label: "Voz", icon: Mic },
  { id: "srs", label: "Revisão", icon: Sparkles },
  { id: "phrases", label: "Frases / Cola", icon: BookOpen },
  { id: "tour", label: "Tour da pousada", icon: Camera },
  { id: "progress", label: "Progresso", icon: BarChart3 },
];

const MOBILE_NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "trail", label: "Trilha", icon: Compass },
  { id: "voice", label: "Voz", icon: Mic },
  { id: "srs", label: "Revisão", icon: Sparkles },
  { id: "phrases", label: "Cola", icon: BookOpen },
  { id: "progress", label: "Progresso", icon: BarChart3 },
];

export default function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("trail");
  const [voiceChallengeScenario, setVoiceChallengeScenario] =
    useState<VoiceScenarioId | null>(null);
  const [splashTimerDone, setSplashTimerDone] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(() => {
    try {
      return !localStorage.getItem(ONBOARDING_STORAGE_KEY);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const timer = window.setTimeout(() => setSplashTimerDone(true), 650);
    void loadAppState().then((loaded) => {
      setState(loaded);
    });
    return () => window.clearTimeout(timer);
  }, []);

  const updateState = (updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      const base = prev ?? createInitialState();
      const prevTotalToday =
        base.daily.srsSeconds +
        base.daily.shadowingSeconds +
        base.daily.voiceSeconds;
      const next = updater(base);
      const nextTotalToday =
        next.daily.srsSeconds +
        next.daily.shadowingSeconds +
        next.daily.voiceSeconds;

      // Vibrate discretely when reaching the 15-minute (900s) daily goal
      if (prevTotalToday < 900 && nextTotalToday >= 900) {
        triggerHaptic("celebrate");
      }

      void saveAppState(next);
      return next;
    });
  };

  const handleCompleteOnboarding = () => {
    try {
      localStorage.setItem(ONBOARDING_STORAGE_KEY, "1");
    } catch {
      // ignore storage errors
    }
    setShowOnboarding(false);
  };

  const handleSaveToSrs = (item: {
    ptPrompt: string;
    enSentence: string;
    scenario: ScenarioId;
    notesPt?: string;
    source: "voice_feedback" | "how_do_i_say" | "custom";
  }): boolean => {
    let added = false;
    updateState((prev) => {
      const res = addCardToSrs(prev, item);
      added = res.added;
      return res.state;
    });
    return added;
  };

  const handleRateSrsCard = (cardId: string, rating: SrsRating) => {
    if (rating === "good" || rating === "easy") {
      triggerHaptic("success");
    } else {
      triggerHaptic("tap");
    }

    updateState((prev) => {
      const targetCard = prev.cards.find((c) => c.id === cardId);
      const isNewSeedIntro =
        !!targetCard &&
        targetCard.lastReviewedAt === undefined &&
        targetCard.source === "seed";

      const updatedCards = prev.cards.map((c) =>
        c.id === cardId ? scheduleSrsCard(c, rating) : c
      );
      const withActivity = touchDailyActivity(prev, {
        srsReviewedCount: 1,
        newCardsIntroducedToday: isNewSeedIntro ? 1 : 0,
      });
      const nextState: AppState = {
        ...withActivity,
        cards: updatedCards,
      };
      if (countTodaySrsCards(nextState) === 0) {
        triggerHaptic("celebrate");
      }
      return nextState;
    });
  };

  const handleCompleteConversation = (record: ConversationRecord) => {
    let leveledUpTo: number | null = null;
    updateState((prev) => {
      const res = recordCompletedConversation(prev, record);
      leveledUpTo = res.leveledUpTo;
      return res.nextState;
    });
    return { leveledUpTo };
  };

  const handleTabSwitch = (nextTab: TabId) => {
    if (nextTab !== activeTab) {
      triggerHaptic("tap");
      setActiveTab(nextTab);
    }
  };

  const handleStartVoiceChallenge = (scenarioId: VoiceScenarioId) => {
    triggerHaptic("tap");
    setVoiceChallengeScenario(scenarioId);
    setActiveTab("voice");
  };

  const handleCompleteTrailLesson = (payload: {
    lessonId: string;
    unitId: string;
    unitTotalLessons: number;
    xpEarned: number;
    elapsedSeconds: number;
    awardCrown?: boolean;
    results: CompletedTrailLessonResult[];
  }): { addedToSrsCount: number } => {
    let addedToSrsCount = 0;
    updateState((prev) => {
      const res = recordVocabLessonCompletion(prev, payload);
      addedToSrsCount = res.addedToSrsCount;
      return res.nextState;
    });
    return { addedToSrsCount };
  };

  const handleUpdateDailyXpGoal = (goal: DailyXpGoal) => {
    updateState((prev) => updateVocabDailyGoal(prev, goal));
  };

  if (!state || !splashTimerDone) {
    return <SplashScreen visible />;
  }

  const dueCount = countTodaySrsCards(state);

  return (
    <div className="min-h-screen bg-[#0D1114] text-[#F2EDE4] flex flex-col md:flex-row">
      {showOnboarding && <OnboardingModal onFinish={handleCompleteOnboarding} />}

      {/* Tablet/Desktop Left Sidebar (>= 768px) */}
      <aside className="hidden md:flex md:flex-col md:w-64 lg:w-68 md:shrink-0 border-r border-white/[0.08] bg-[#101518] p-5 justify-between sticky top-0 h-screen">
        <div className="space-y-8">
          <div className="px-2">
            <span className="font-display text-xl font-bold tracking-tight bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500 bg-clip-text text-transparent">
              Denada English
            </span>
          </div>

          <nav aria-label="Navegação principal" className="space-y-1.5">
            {DESKTOP_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabSwitch(item.id)}
                  className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm font-semibold active:scale-[0.98] transition ${
                    active
                      ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                      : "text-[#9AA6AC] hover:text-[#F2EDE4] hover:bg-white/5"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === "srs" && dueCount > 0 && (
                    <span className="font-mono-num text-sm text-amber-400">
                      {dueCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-white/[0.08]">
          <div className="px-2 text-sm text-[#9AA6AC] space-y-1">
            <p className="font-semibold text-[#F2EDE4]">
              Nível {state.level} de 5
            </p>
            <p className="font-mono-num">
              {state.streakDays} dias · {Math.round(state.totalMinutesSpoken)} min
            </p>
          </div>
          <PWAInstallButton compact />
        </div>
      </aside>

      {/* Mobile Compact Sticky Top Bar (< 768px) */}
      <header className="md:hidden sticky top-0 z-30 pt-safe bg-[#0D1114]/90 backdrop-blur-md border-b border-white/[0.08]">
        <div className="h-[54px] px-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleTabSwitch("trail")}
            className="font-display text-lg font-bold tracking-tight bg-gradient-to-r from-amber-200 via-amber-400 to-amber-500 bg-clip-text text-transparent whitespace-nowrap shrink-0"
          >
            Denada English
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <span className="text-sm font-mono-num font-semibold text-[#B7C2C7]">
              Nv {state.level}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 pb-28 md:pb-12 flex justify-center">
        <div
          key={activeTab}
          className="w-full max-w-[1100px] px-4 sm:px-6 lg:px-8 py-6 sm:py-8 animate-page-enter"
        >
          {activeTab === "trail" && (
            <TrailScreen
              state={state}
              dueCount={dueCount}
              onCompleteLesson={handleCompleteTrailLesson}
              onUpdateDailyGoal={handleUpdateDailyXpGoal}
              onStartVoiceChallenge={handleStartVoiceChallenge}
              onNavigate={handleTabSwitch}
            />
          )}
          {activeTab === "voice" && (
            <VoiceScreen
              state={state}
              initialScenario={voiceChallengeScenario}
              onClearInitialScenario={() => setVoiceChallengeScenario(null)}
              onSaveToSrs={handleSaveToSrs}
              onCompleteConversation={handleCompleteConversation}
            />
          )}
          {activeTab === "srs" && (
            <SrsReviewScreen
              state={state}
              dueTodayCount={dueCount}
              onRateCard={handleRateSrsCard}
              onAddCustomCard={handleSaveToSrs}
              onSetDailyLimit={(limit) =>
                updateState((prev) => ({ ...prev, dailyNewCardLimit: limit }))
              }
              onTrackSeconds={(sec) =>
                updateState((prev) =>
                  touchDailyActivity(prev, { srsSeconds: sec })
                )
              }
            />
          )}
          {activeTab === "phrases" && (
            <QuickPhrasesScreen state={state} onSaveToSrs={handleSaveToSrs} />
          )}
          {activeTab === "tour" && (
            <TourScreen
              state={state}
              onSaveToSrs={handleSaveToSrs}
              onTrackSeconds={(sec) =>
                updateState((prev) =>
                  touchDailyActivity(prev, { shadowingSeconds: sec })
                )
              }
            />
          )}
          {activeTab === "progress" && (
            <ProgressScreen
              state={state}
              onImportState={(imported) => updateState(() => imported)}
              onSaveToSrs={handleSaveToSrs}
              onCompleteVocabPractice={handleCompleteTrailLesson}
              onNavigate={handleTabSwitch}
            />
          )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Tab Bar (< 768px): Trilha, Voz, Revisão, Cola, Progresso */}
      <nav
        aria-label="Menu inferior"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0D1114]/95 backdrop-blur-md border-t border-white/10 pb-safe shadow-[0_-10px_30px_-10px_rgba(0,0,0,0.75)]"
      >
        <div className="grid grid-cols-[0.95fr_0.75fr_1.05fr_0.8fr_1.15fr] items-center h-[64px] px-1">
          {MOBILE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabSwitch(item.id)}
                className={`relative min-h-[52px] flex flex-col items-center justify-center gap-0.5 rounded-xl active:scale-95 transition ${
                  active ? "text-amber-400" : "text-[#9AA6AC] hover:text-[#F2EDE4]"
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="text-sm font-semibold tracking-[-0.03em] leading-none whitespace-nowrap">
                  {item.label}
                </span>
                {item.id === "srs" && dueCount > 0 && (
                  <span className="sr-only">({dueCount} devidos)</span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}
