import React, { useMemo, useRef, useState } from "react";
import {
  BookmarkPlus,
  Check,
  Copy,
  FileText,
  Loader2,
  Mic,
  Search,
  Send,
  Square,
  User,
  Volume2,
  X,
} from "lucide-react";
import { MESSAGE_TEMPLATES } from "../data/pousadaKnowledge";
import { getPhotoForPhrase } from "../data/pousadaPhotos";
import { postJsonApi } from "../services/api";
import {
  formatMicErrorPt,
  playGeminiTTS,
  VoiceClipRecorder,
} from "../services/audio";
import { AppState, SCENARIOS, ScenarioId } from "../types/app";
import { triggerHaptic } from "../utils/haptics";
import { CategoryScroller } from "./CategoryScroller";
import { MicPermissionCard } from "./MicPermissionCard";
import { BlockSkeleton } from "./SkeletonCard";

interface QuickPhrasesScreenProps {
  state: AppState;
  onSaveToSrs: (item: {
    ptPrompt: string;
    enSentence: string;
    scenario: ScenarioId;
    notesPt?: string;
    source: "how_do_i_say";
  }) => boolean;
}

interface HowDoISayResult {
  ptRequest: string;
  politeEnglish: string;
  simplerEnglish: string;
  pronunciationHintPt: string;
  usageNotePt: string;
}

export const QuickPhrasesScreen: React.FC<QuickPhrasesScreenProps> = ({
  state,
  onSaveToSrs,
}) => {
  const [subTab, setSubTab] = useState<"phrases" | "templates">("phrases");
  const [guestName, setGuestName] = useState("Maria");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [scenario, setScenario] = useState<ScenarioId | "all">("all");
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  // "Como eu digo...?" assistant
  const [ptQuery, setPtQuery] = useState("");
  const [recording, setRecording] = useState(false);
  const [loadingHowTo, setLoadingHowTo] = useState(false);
  const [howToResult, setHowToResult] = useState<HowDoISayResult | null>(null);
  const [savedHowTo, setSavedHowTo] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recorderRef = useRef<VoiceClipRecorder | null>(null);

  const categoryOptions = useMemo(
    () => [
      { id: "all", label: `Todas (${state.cards.length})` },
      ...SCENARIOS.map((sc) => ({ id: sc.id, label: sc.shortTitle })),
    ],
    [state.cards.length]
  );

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.cards.filter((card) => {
      if (scenario !== "all" && card.scenario !== scenario) return false;
      if (!q) return true;
      return (
        card.ptPrompt.toLowerCase().includes(q) ||
        card.enSentence.toLowerCase().includes(q) ||
        (card.notesPt && card.notesPt.toLowerCase().includes(q))
      );
    });
  }, [state.cards, scenario, search]);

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

  const askHowDoISayText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ptQuery.trim()) return;
    setLoadingHowTo(true);
    setErrorMsg(null);
    setSavedHowTo(false);
    try {
      const data = await postJsonApi<HowDoISayResult>("/api/gemini/how-do-i-say", {
        ptQuery: ptQuery.trim(),
        level: state.level,
      });
      setHowToResult(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro de conexão.");
    } finally {
      setLoadingHowTo(false);
    }
  };

  const toggleVoiceHowTo = async () => {
    setMicError(null);
    setErrorMsg(null);

    if (!recording) {
      const rec = new VoiceClipRecorder();
      recorderRef.current = rec;
      try {
        await rec.start();
        setRecording(true);
      } catch (err) {
        setMicError(formatMicErrorPt(err));
        recorderRef.current = null;
      }
      return;
    }

    setRecording(false);
    setLoadingHowTo(true);
    setSavedHowTo(false);
    try {
      const clip = await recorderRef.current?.stop();
      recorderRef.current = null;
      if (!clip) return;

      const data = await postJsonApi<HowDoISayResult>("/api/gemini/how-do-i-say", {
        audioBase64: clip.audioBase64,
        mimeType: clip.mimeType,
        level: state.level,
      });
      setPtQuery(data.ptRequest);
      setHowToResult(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao processar áudio.");
    } finally {
      setLoadingHowTo(false);
    }
  };

  const handleSaveHowTo = () => {
    if (!howToResult) return;
    onSaveToSrs({
      ptPrompt: howToResult.ptRequest,
      enSentence: howToResult.politeEnglish,
      scenario: scenario === "all" ? "welcome_rules" : scenario,
      notesPt: `${howToResult.pronunciationHintPt} · ${howToResult.usageNotePt}`,
      source: "how_do_i_say",
    });
    triggerHaptic("success");
    setSavedHowTo(true);
  };

  const handleSaveCard = (card: {
    id: string;
    ptPrompt: string;
    enSentence: string;
    scenario: ScenarioId;
    notesPt?: string;
  }) => {
    onSaveToSrs({
      ptPrompt: card.ptPrompt,
      enSentence: card.enSentence,
      scenario: card.scenario,
      notesPt: card.notesPt,
      source: "how_do_i_say",
    });
    triggerHaptic("success");
    setSavedIds((prev) => ({ ...prev, [card.id]: true }));
  };

  const formatTemplateText = (raw: string) => {
    const cleanName = guestName.trim() || "{name}";
    return raw.replace(/\{name\}/g, cleanName);
  };

  const handleCopyTemplate = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      triggerHaptic("success");
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2500);
    } catch {
      setErrorMsg("Não foi possível copiar automaticamente. Selecione o texto e copie.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-sm text-amber-400 font-semibold">
            Cola de bolso · Pousada Denada (Barra Grande)
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F2EDE4] mt-1 tracking-tight">
            Frases Rápidas
          </h1>
        </div>

        {/* Sub-tab Switcher: Frases vs Modelos */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#161C20] border border-white/[0.08] self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSubTab("phrases")}
            className={`min-h-[42px] px-4 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap transition active:scale-[0.97] ${
              subTab === "phrases"
                ? "bg-amber-500 text-slate-950"
                : "text-[#9AA6AC] hover:text-[#F2EDE4]"
            }`}
          >
            Frases &amp; Como digo
          </button>
          <button
            type="button"
            onClick={() => setSubTab("templates")}
            className={`min-h-[42px] px-4 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap flex items-center gap-1.5 transition active:scale-[0.97] ${
              subTab === "templates"
                ? "bg-amber-500 text-slate-950"
                : "text-[#9AA6AC] hover:text-[#F2EDE4]"
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Modelos (3)</span>
          </button>
        </div>
      </div>

      {subTab === "templates" ? (
        <div className="space-y-5">
          {/* Guest Name Editor */}
          <div className="rounded-2xl bg-[#161C20] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-[#F2EDE4] font-semibold">
              <User className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Nome do hóspede (substitui {"{name}"}):</span>
            </div>
            <input
              type="text"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Ex: Sarah, Thomas..."
              className="w-full sm:w-64 min-h-[44px] rounded-xl bg-[#0D1114] border border-white/15 px-3.5 text-sm text-[#F2EDE4] placeholder:text-[#6B777D] focus:outline-none focus:border-amber-500"
            />
          </div>

          {errorMsg && (
            <div role="alert" className="rounded-xl bg-rose-950/50 border border-rose-500/30 p-3 text-sm text-rose-100">
              {errorMsg}
            </div>
          )}

          {/* Templates List */}
          <div className="space-y-4">
            {MESSAGE_TEMPLATES.map((tpl) => {
              const renderedText = formatTemplateText(tpl.body);
              const isCopied = copiedId === tpl.id;
              return (
                <article
                  key={tpl.id}
                  className="rounded-3xl bg-[#161C20] border border-white/[0.08] shadow-lg shadow-black/20 p-5 space-y-4"
                >
                  <div>
                    <h2 className="text-lg font-bold text-[#F2EDE4]">{tpl.title}</h2>
                    <p className="text-sm text-[#B7C2C7] mt-1">{tpl.subtitle}</p>
                  </div>

                  <pre className="whitespace-pre-wrap font-sans text-sm text-[#E5E9EC] bg-[#0D1114] border border-white/10 rounded-2xl p-4 leading-relaxed">
                    {renderedText}
                  </pre>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyTemplate(tpl.id, renderedText)}
                      className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition active:scale-[0.97] ${
                        isCopied
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                          : "bg-amber-500 text-slate-950 hover:bg-amber-400"
                      }`}
                    >
                      {isCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                      <span>{isCopied ? "Copiado!" : "Copiar mensagem"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handlePlay(`tpl-${tpl.id}-n`, renderedText, 1)}
                      disabled={playingKey !== null}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1F272D] border border-white/10 text-sm font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] active:scale-[0.97] disabled:opacity-50"
                    >
                      {playingKey === `tpl-${tpl.id}-n` ? (
                        <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                      ) : (
                        <Volume2 className="w-4 h-4 text-amber-400" />
                      )}
                      <span>Ouvir</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handlePlay(`tpl-${tpl.id}-s`, renderedText, 0.7)}
                      disabled={playingKey !== null}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1F272D] border border-white/10 text-sm font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] active:scale-[0.97] disabled:opacity-50"
                    >
                      {playingKey === `tpl-${tpl.id}-s` ? (
                        <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                      ) : (
                        <span>🐢</span>
                      )}
                      <span>Lento</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          {loadingHowTo && (
            <BlockSkeleton lines={3} label="Traduzindo com os dados da Pousada Denada..." />
          )}

          {/* Highlighted Top Card for "Como eu digo...?" Result */}
          {!loadingHowTo && howToResult && (
            <section
              aria-live="polite"
              className="rounded-3xl bg-[#1A242B] border-2 border-amber-400/60 p-5 space-y-4 shadow-xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-amber-400">
                    Resposta pronta · &ldquo;{howToResult.ptRequest}&rdquo;
                  </p>
                  <p className="text-xl sm:text-2xl font-bold text-[#F2EDE4] leading-snug">
                    {howToResult.politeEnglish}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHowToResult(null)}
                  aria-label="Fechar resposta"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#9AA6AC] hover:text-white hover:bg-white/5 shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-1">
                <p className="text-sm text-[#9AA6AC]">Versão mais simples:</p>
                <p className="text-sm font-medium text-amber-200">
                  {howToResult.simplerEnglish}
                </p>
              </div>

              <p className="text-sm text-[#C7D0D4] leading-relaxed">
                <strong className="text-white">Pronúncia:</strong>{" "}
                {howToResult.pronunciationHintPt}
                {" · "}
                {howToResult.usageNotePt}
              </p>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    void handlePlay("howto-normal", howToResult.politeEnglish, 1)
                  }
                  disabled={playingKey !== null}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#24313A] text-sm font-semibold text-[#F2EDE4] flex items-center gap-2 hover:bg-[#2C3C47] active:scale-[0.97] disabled:opacity-50"
                >
                  {playingKey === "howto-normal" ? (
                    <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-amber-400" />
                  )}
                  <span>Ouvir</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void handlePlay("howto-slow", howToResult.politeEnglish, 0.7)
                  }
                  disabled={playingKey !== null}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#24313A] text-sm font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#2C3C47] active:scale-[0.97] disabled:opacity-50"
                >
                  {playingKey === "howto-slow" ? (
                    <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  ) : (
                    <span>🐢</span>
                  )}
                  <span>Lento</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveHowTo}
                  disabled={savedHowTo}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 transition active:scale-[0.97] ${
                    savedHowTo
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                      : "bg-amber-500 text-slate-950 hover:bg-amber-400"
                  }`}
                >
                  {savedHowTo ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <BookmarkPlus className="w-4 h-4" />
                  )}
                  <span>{savedHowTo ? "Salvo no SRS" : "Salvar no SRS"}</span>
                </button>
              </div>
            </section>
          )}

          {/* "Como eu digo...?" instant input */}
          <section className="rounded-3xl bg-[#161C20] border border-white/[0.08] shadow-lg shadow-black/20 p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-[#F2EDE4]">Como eu digo...?</h2>
              <p className="text-sm text-[#B7C2C7] mt-1">
                Fale ou digite em português usando os dados oficiais da Pousada Denada.
              </p>
            </div>

            <MicPermissionCard error={micError} compact />

            <form
              onSubmit={(e) => void askHowDoISayText(e)}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <div className="flex-1 flex gap-2">
                <input
                  type="text"
                  value={ptQuery}
                  onChange={(e) => setPtQuery(e.target.value)}
                  placeholder="Ex: Diga que a senha do Wi-Fi é denada00 e não pode caixinha de som..."
                  className="flex-1 min-h-[48px] rounded-xl bg-[#0D1114] border border-white/15 px-4 text-sm text-[#F2EDE4] placeholder:text-[#6B777D] focus:outline-none focus:border-amber-500"
                />
                <button
                  type="button"
                  onClick={() => void toggleVoiceHowTo()}
                  disabled={loadingHowTo}
                  aria-label={recording ? "Parar gravação" : "Falar em português"}
                  className={`min-h-[48px] min-w-[48px] rounded-xl flex items-center justify-center transition active:scale-[0.97] shrink-0 ${
                    recording
                      ? "bg-rose-600 text-white"
                      : "bg-[#1F272D] border border-white/15 text-amber-400 hover:bg-[#273138]"
                  }`}
                >
                  {recording ? (
                    <Square className="w-4 h-4 fill-current" />
                  ) : (
                    <Mic className="w-5 h-5" />
                  )}
                </button>
              </div>
              <button
                type="submit"
                disabled={loadingHowTo || !ptQuery.trim()}
                className="min-h-[48px] px-5 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 hover:bg-amber-400 active:scale-[0.97] transition disabled:opacity-50 shrink-0"
              >
                {loadingHowTo ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>Traduzir</span>
              </button>
            </form>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl bg-rose-950/50 border border-rose-500/30 p-3 text-sm text-rose-100"
              >
                {errorMsg}
              </div>
            )}
          </section>

          {/* Search & Edge-Faded Horizontal Categories */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#9AA6AC] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar situação (ex: Wi-Fi, toalha, lancha, jardineira, chuveiro...)"
                className="w-full min-h-[48px] rounded-2xl bg-[#161C20] border border-white/10 pl-11 pr-4 text-sm text-[#F2EDE4] placeholder:text-[#6B777D] focus:outline-none focus:border-amber-500"
              />
            </div>

            <CategoryScroller
              options={categoryOptions}
              selectedId={scenario}
              onSelect={(id) => setScenario(id as ScenarioId | "all")}
            />
          </div>

          {/* Phrases List */}
          <div className="space-y-3">
            {filteredCards.length === 0 ? (
              <div className="rounded-2xl bg-[#161C20] border border-white/10 p-6 text-center text-sm text-[#9AA6AC]">
                Nenhuma frase encontrada com esse filtro. Use o campo &ldquo;Como eu digo...?&rdquo; acima para criar uma na hora!
              </div>
            ) : (
              filteredCards.map((card) => {
                const isSaved =
                  !!savedIds[card.id] ||
                  card.source !== "seed" ||
                  card.lastReviewedAt !== undefined;
                const photo = getPhotoForPhrase(card.scenario, card.enSentence);
                return (
                  <div
                    key={card.id}
                    className="rounded-2xl bg-[#161C20] border border-white/[0.08] shadow-md shadow-black/15 p-4 space-y-3"
                  >
                    <div className="flex items-start gap-3">
                      <img
                        src={photo.src}
                        alt={photo.alt}
                        loading="lazy"
                        className="w-16 h-12 sm:w-20 sm:h-14 rounded-xl object-cover border border-white/10 shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm text-[#9AA6AC]">
                          {SCENARIOS.find((s) => s.id === card.scenario)?.shortTitle}
                        </p>
                        <p className="text-base font-bold text-[#F2EDE4] leading-snug">
                          {card.enSentence}
                        </p>
                        <p className="text-sm text-[#C7D0D4] leading-relaxed">
                          {card.ptPrompt}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          void handlePlay(`${card.id}-normal`, card.enSentence, 1)
                        }
                        disabled={playingKey !== null}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1F272D] border border-white/10 text-sm font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] active:scale-[0.97] transition disabled:opacity-50"
                      >
                        {playingKey === `${card.id}-normal` ? (
                          <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                        ) : (
                          <Volume2 className="w-4 h-4 text-amber-400" />
                        )}
                        <span>Ouvir</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void handlePlay(`${card.id}-slow`, card.enSentence, 0.7)
                        }
                        disabled={playingKey !== null}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1F272D] border border-white/10 text-sm font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] active:scale-[0.97] transition disabled:opacity-50"
                      >
                        {playingKey === `${card.id}-slow` ? (
                          <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                        ) : (
                          <span>🐢</span>
                        )}
                        <span>Lento</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSaveCard(card)}
                        disabled={isSaved}
                        className={`min-h-[44px] px-3.5 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 transition active:scale-[0.97] ml-auto ${
                          isSaved
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : "bg-amber-500 text-slate-950 hover:bg-amber-400"
                        }`}
                      >
                        {isSaved ? (
                          <Check className="w-4 h-4" />
                        ) : (
                          <BookmarkPlus className="w-4 h-4" />
                        )}
                        <span>{isSaved ? "No SRS" : "Salvar no SRS"}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
};
