import React, { useEffect, useState } from "react";
import {
  BarChart3,
  BookOpen,
  Camera,
  Headphones,
  Home,
  Mic,
  Sparkles,
} from "lucide-react";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { ProgressScreen } from "./components/ProgressScreen";
import { PWAInstallButton } from "./components/PWAInstallButton";
import { QuickPhrasesScreen } from "./components/QuickPhrasesScreen";
import { ShadowingScreen } from "./components/ShadowingScreen";
import { SrsReviewScreen } from "./components/SrsReviewScreen";
import { TodayScreen } from "./components/TodayScreen";
import { TourScreen } from "./components/TourScreen";
import { VoiceScreen } from "./components/VoiceScreen";
import {
  addCardToSrs,
  countTodaySrsCards,
  createInitialState,
  loadAppState,
  recordCompletedConversation,
  saveAppState,
  scheduleSrsCard,
  touchDailyActivity,
} from "./services/storage";
import { AppState, ConversationRecord, ScenarioId, SrsRating, TabId } from "./types/app";

const NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "today", label: "Hoje", icon: Home },
  { id: "voice", label: "Voz", icon: Mic },
  { id: "shadowing", label: "Shadowing", icon: Headphones },
  { id: "srs", label: "Revisão", icon: Sparkles },
  { id: "phrases", label: "Frases", icon: BookOpen },
];

export default function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("today");

  useEffect(() => {
    void loadAppState().then((loaded) => {
      setState(loaded);
    });
  }, []);

  const updateState = (updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      const base = prev ?? createInitialState();
      const next = updater(base);
      void saveAppState(next);
      return next;
    });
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
    updateState((prev) => {
      const targetCard = prev.cards.find((c) => c.id === cardId);
      const isNewSeedIntro =
        !!targetCard && targetCard.lastReviewedAt === undefined && targetCard.source === "seed";

      const updatedCards = prev.cards.map((c) =>
        c.id === cardId ? scheduleSrsCard(c, rating) : c
      );
      const withActivity = touchDailyActivity(prev, {
        srsReviewedCount: 1,
        newCardsIntroducedToday: isNewSeedIntro ? 1 : 0,
      });
      return {
        ...withActivity,
        cards: updatedCards,
      };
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

  if (!state) {
    return (
      <div className="min-h-screen bg-[#0D1114] text-[#F2EDE4] flex items-center justify-center">
        <p className="text-sm text-[#9AA6AC]">Carregando Pousada Denada...</p>
      </div>
    );
  }

  const dueCount = countTodaySrsCards(state);

  return (
    <div className="min-h-screen bg-[#0D1114] text-[#F2EDE4] flex flex-col md:flex-row">
      {/* Tablet/Desktop Left Sidebar (>= 768px) */}
      <aside className="hidden md:flex md:flex-col md:w-60 lg:w-64 md:shrink-0 border-r border-white/10 bg-[#101518] p-5 justify-between sticky top-0 h-screen">
        <div className="space-y-8">
          <div className="px-2">
            <span className="text-lg font-extrabold tracking-tight text-[#F2EDE4] font-display">
              Denada English
            </span>
          </div>

          <nav aria-label="Navegação principal" className="space-y-1.5">
            {[
              ...NAV_ITEMS,
              { id: "tour" as TabId, label: "Tour da pousada", icon: Camera },
              { id: "progress" as TabId, label: "Progresso", icon: BarChart3 },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[46px] px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm font-semibold transition ${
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
                    <span className="font-mono-num text-xs text-amber-400">{dueCount}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-white/10">
          <div className="px-2 text-xs text-[#9AA6AC] space-y-1">
            <p className="font-semibold text-[#F2EDE4]">Nível {state.level} de 5</p>
            <p className="font-mono-num">
              {state.streakDays} dias · {Math.round(state.totalMinutesSpoken)} min
            </p>
          </div>
          <PWAInstallButton compact />
        </div>
      </aside>

      {/* Mobile Compact Sticky Top Bar (< 768px) */}
      <header className="md:hidden sticky top-0 z-30 h-[52px] px-4 bg-[#0D1114]/90 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setActiveTab("today")}
          className="text-base font-extrabold tracking-tight text-[#F2EDE4] font-display whitespace-nowrap shrink-0"
        >
          Denada English
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton compact />
          <span className="text-xs font-mono-num text-[#9AA6AC]">Nv {state.level}</span>
        </div>
      </header>

      {/* Main Content Area centered to the right of sidebar */}
      <main className="flex-1 min-w-0 pb-24 md:pb-12 flex justify-center">
        <div className="w-full max-w-[1100px] px-4 sm:px-6 lg:px-8 py-5 sm:py-8">
          {activeTab === "today" && (
            <TodayScreen state={state} dueCount={dueCount} onNavigate={setActiveTab} />
          )}
          {activeTab === "voice" && (
            <VoiceScreen
              state={state}
              onSaveToSrs={handleSaveToSrs}
              onCompleteConversation={handleCompleteConversation}
            />
          )}
          {activeTab === "shadowing" && (
            <ShadowingScreen
              state={state}
              onSaveToSrs={handleSaveToSrs}
              onTrackProgress={(sec, completed) =>
                updateState((prev) =>
                  touchDailyActivity(prev, {
                    shadowingSeconds: sec,
                    shadowingCount: completed ? 1 : 0,
                  })
                )
              }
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
                updateState((prev) => touchDailyActivity(prev, { srsSeconds: sec }))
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
                updateState((prev) => touchDailyActivity(prev, { shadowingSeconds: sec }))
              }
            />
          )}
          {activeTab === "progress" && (
            <ProgressScreen
              state={state}
              onImportState={(imported) => updateState(() => imported)}
              onSaveToSrs={handleSaveToSrs}
              onBackToToday={() => setActiveTab("today")}
            />
          )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Tab Bar (< 768px): Hoje, Voz, Shadowing, Revisão, Frases */}
      <nav
        aria-label="Menu inferior"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0D1114]/95 backdrop-blur-md border-t border-white/10 pb-safe"
      >
        <div className="grid grid-cols-5 items-center h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative min-h-[48px] flex flex-col items-center justify-center gap-1 transition ${
                  active ? "text-amber-400" : "text-[#9AA6AC] hover:text-[#F2EDE4]"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}
