import React, { useEffect, useRef, useState } from "react";
import {
  BookmarkPlus,
  Check,
  Eye,
  EyeOff,
  HelpCircle,
  Loader2,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Shuffle,
  Volume2,
} from "lucide-react";
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { getPhotoForVoiceScenario } from "../data/pousadaPhotos";
import { postJsonApi } from "../services/api";
import { formatMicErrorPt, LiveAudioEngine, playGeminiTTS } from "../services/audio";
import {
  ACCENTS,
  AccentId,
  AppState,
  ConversationFeedback,
  ConversationRecord,
  PERSONALITIES,
  PersonalityId,
  ScenarioId,
  TranscriptEntry,
  VOICE_SCENARIOS,
  VoiceScenarioId,
} from "../types/app";
import { MicPermissionCard } from "./MicPermissionCard";

interface VoiceScreenProps {
  state: AppState;
  onSaveToSrs: (item: {
    ptPrompt: string;
    enSentence: string;
    scenario: ScenarioId;
    notesPt?: string;
    source: "voice_feedback";
  }) => boolean;
  onCompleteConversation: (record: ConversationRecord) => { leveledUpTo: number | null };
}

type CallStage = "setup" | "connecting" | "live" | "analyzing" | "feedback";

interface HelpHint {
  ptHint: string;
  suggestedEnglish: string;
}

export const VoiceScreen: React.FC<VoiceScreenProps> = ({
  state,
  onSaveToSrs,
  onCompleteConversation,
}) => {
  const [stage, setStage] = useState<CallStage>("setup");
  const [scenario, setScenario] = useState<VoiceScenarioId>("first_night");
  const [accent, setAccent] = useState<AccentId>("american");
  const [personality, setPersonality] = useState<PersonalityId>("polite");

  const [micError, setMicError] = useState<string | null>(null);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [showTranscript, setShowTranscript] = useState(true);
  const [micLevel, setMicLevel] = useState(0);
  const [guestSpeaking, setGuestSpeaking] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [helpHint, setHelpHint] = useState<HelpHint | null>(null);
  const [loadingHint, setLoadingHint] = useState(false);

  const [feedback, setFeedback] = useState<ConversationFeedback | null>(null);
  const [leveledUpTo, setLeveledUpTo] = useState<number | null>(null);
  const [savedKeys, setSavedKeys] = useState<Record<string, boolean>>({});
  const [playingAudioKey, setPlayingAudioKey] = useState<string | null>(null);

  type LiveSession = Awaited<ReturnType<GoogleGenAI["live"]["connect"]>>;
  const liveSessionRef = useRef<LiveSession | null>(null);
  const closingCallRef = useRef<boolean>(false);
  const audioEngineRef = useRef<LiveAudioEngine | null>(null);
  const transcriptRef = useRef<TranscriptEntry[]>([]);
  const lastActivityAtRef = useRef<number>(Date.now());
  const hintTriggeredForTurnRef = useRef<boolean>(false);
  const callStartAtRef = useRef<number>(Date.now());
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const selectedScenarioMeta =
    VOICE_SCENARIOS.find((s) => s.id === scenario) || VOICE_SCENARIOS[0];
  const selectedAccentMeta = ACCENTS.find((a) => a.id === accent) || ACCENTS[0];
  const selectedPersonalityMeta =
    PERSONALITIES.find((p) => p.id === personality) || PERSONALITIES[0];

  const mapVoiceScenarioToSrsScenario = (id: VoiceScenarioId): ScenarioId => {
    switch (id) {
      case "first_night":
      case "pool_towels_drinks":
      case "portable_speaker":
      case "power_outage":
        return "welcome_rules";
      case "cold_shower_night":
        return "maintenance";
      case "boat_tour":
        return "tours";
      case "checkout_eve":
        return "checkout";
      default:
        return id;
    }
  };

  useEffect(() => {
    transcriptRef.current = transcript;
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      closingCallRef.current = true;
      try {
        liveSessionRef.current?.close();
      } catch {
        // ignore close errors
      }
      liveSessionRef.current = null;
      audioEngineRef.current?.stop();
      audioEngineRef.current = null;
    };
  }, []);

  // Call timer & 5-second stuck detector during active live call
  useEffect(() => {
    if (stage !== "live") return;

    const interval = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - callStartAtRef.current) / 1000));

      const engine = audioEngineRef.current;
      const isGuestAudioPlaying = engine?.isOutputPlaying() ?? false;
      setGuestSpeaking(isGuestAudioPlaying);

      const silentMs = Date.now() - lastActivityAtRef.current;
      const hasGuestSpoken = transcriptRef.current.some((t) => t.role === "guest");
      if (
        !isGuestAudioPlaying &&
        hasGuestSpoken &&
        silentMs > 5200 &&
        !hintTriggeredForTurnRef.current &&
        !loadingHint
      ) {
        hintTriggeredForTurnRef.current = true;
        void requestHelpHint();
      }
    }, 500);

    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, loadingHint]);

  const appendTranscriptChunk = (role: "guest" | "user", chunk: string) => {
    const clean = chunk.trim();
    if (!clean) return;
    setTranscript((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role) {
        const separator =
          last.text.endsWith(" ") || clean.startsWith(",") || clean.startsWith(".") ? "" : " ";
        const updated = [...prev];
        updated[updated.length - 1] = {
          ...last,
          text: `${last.text}${separator}${clean}`,
        };
        return updated;
      }
      return [...prev, { role, text: clean, timestamp: Date.now() }];
    });
  };

  const requestHelpHint = async () => {
    setLoadingHint(true);
    try {
      const lastGuestEntry = [...transcriptRef.current]
        .reverse()
        .find((t) => t.role === "guest");
      const data = await postJsonApi<HelpHint>("/api/gemini/help-hint", {
        scenarioTitle: selectedScenarioMeta.title,
        lastGuestLine: lastGuestEntry?.text || "Hello! Welcome.",
        level: state.level,
      });
      setHelpHint(data);
    } catch {
      // Non-fatal helper error
    } finally {
      setLoadingHint(false);
    }
  };

  const handleRandomGuest = () => {
    const nextAcc = ACCENTS[Math.floor(Math.random() * ACCENTS.length)].id;
    const nextPers = PERSONALITIES[Math.floor(Math.random() * PERSONALITIES.length)].id;
    setAccent(nextAcc);
    setPersonality(nextPers);
  };

  const startCall = async () => {
    setMicError(null);
    setNetworkError(null);
    setTranscript([]);
    setHelpHint(null);
    setFeedback(null);
    setLeveledUpTo(null);
    setSavedKeys({});
    setMuted(false);
    setElapsedSeconds(0);
    hintTriggeredForTurnRef.current = false;
    closingCallRef.current = false;
    setStage("connecting");

    const engine = new LiveAudioEngine();
    audioEngineRef.current = engine;

    try {
      await engine.start({
        onAudioChunk: (base64Pcm16k, rms) => {
          setMicLevel(Math.min(1, rms * 10));
          if (rms > 0.018) {
            lastActivityAtRef.current = Date.now();
            hintTriggeredForTurnRef.current = false;
          }
          if (base64Pcm16k && liveSessionRef.current && !closingCallRef.current) {
            try {
              liveSessionRef.current.sendRealtimeInput({
                audio: { data: base64Pcm16k, mimeType: "audio/pcm;rate=16000" },
              });
            } catch {
              // ignore send error if session already closed
            }
          }
        },
      });
    } catch (err) {
      engine.stop();
      audioEngineRef.current = null;
      setMicError(formatMicErrorPt(err));
      setStage("setup");
      return;
    }

    try {
      const tokenData = await postJsonApi<{
        token: string;
        model: string;
        voiceName: string;
        expiresAt: string;
      }>("/api/live-token", {
        scenario,
        accent,
        personality,
        level: state.level,
      });

      // Connect browser directly to Gemini Live API using only the short-lived ephemeral token
      const liveClient = new GoogleGenAI({
        apiKey: tokenData.token,
        apiVersion: "v1alpha",
      });

      const session = await liveClient.live.connect({
        model: tokenData.model,
        config: {
          responseModalities: [Modality.AUDIO],
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              appendTranscriptChunk("user", content.inputTranscription.text);
              lastActivityAtRef.current = Date.now();
              hintTriggeredForTurnRef.current = false;
              if (content.inputTranscription.text.toLowerCase().includes("help")) {
                void requestHelpHint();
              }
            }
            if (content?.outputTranscription?.text) {
              appendTranscriptChunk("guest", content.outputTranscription.text);
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                engine.playPcm24kChunk(part.inlineData.data);
                lastActivityAtRef.current = Date.now();
              }
            }
            if (content?.interrupted) {
              engine.clearPlaybackQueue();
            }
            if (content?.turnComplete) {
              lastActivityAtRef.current = Date.now();
              hintTriggeredForTurnRef.current = false;
            }
          },
          onerror: () => {
            if (closingCallRef.current) return;
            closingCallRef.current = true;
            liveSessionRef.current = null;
            engine.stop();
            audioEngineRef.current = null;
            setNetworkError(
              "Falha na conexão de voz em tempo real. Verifique sua internet e tente novamente."
            );
            setStage("setup");
          },
          onclose: () => {
            if (closingCallRef.current) return;
            if (liveSessionRef.current) {
              liveSessionRef.current = null;
              engine.stop();
              audioEngineRef.current = null;
              setNetworkError(
                "A conversa por voz foi encerrada. Clique em iniciar para começar um novo atendimento."
              );
              setStage("setup");
            }
          },
        },
      });

      if (closingCallRef.current) {
        try {
          session.close();
        } catch {
          // ignore
        }
        return;
      }

      liveSessionRef.current = session;
      callStartAtRef.current = Date.now();
      lastActivityAtRef.current = Date.now();
      setStage("live");

      session.sendRealtimeInput({
        text: "Greet Silvestre at Pousada Denada reception and start the scenario naturally.",
      });
    } catch (err) {
      closingCallRef.current = true;
      liveSessionRef.current = null;
      engine.stop();
      audioEngineRef.current = null;
      const rawMsg = err instanceof Error ? err.message : "";
      const friendlyPt =
        rawMsg &&
        (rawMsg.includes("Chave") ||
          rawMsg.includes("Limite") ||
          rawMsg.includes("internet") ||
          rawMsg.includes("servidor") ||
          rawMsg.includes("Modelo"))
          ? rawMsg
          : "Não foi possível conectar à conversa por voz. Verifique sua internet e tente novamente.";
      setNetworkError(friendlyPt);
      setStage("setup");
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    audioEngineRef.current?.setMuted(next);
  };

  const endCallAndAnalyze = async () => {
    const duration = Math.max(5, Math.floor((Date.now() - callStartAtRef.current) / 1000));
    closingCallRef.current = true;
    try {
      liveSessionRef.current?.close();
    } catch {
      // ignore close errors
    }
    liveSessionRef.current = null;
    audioEngineRef.current?.stop();
    audioEngineRef.current = null;

    setStage("analyzing");
    setNetworkError(null);

    try {
      const data = await postJsonApi<ConversationFeedback>(
        "/api/gemini/conversation-feedback",
        {
          scenarioTitle: selectedScenarioMeta.title,
          accentLabel: selectedAccentMeta.label,
          personalityLabel: selectedPersonalityMeta.label,
          level: state.level,
          transcript: transcriptRef.current.map((t) => ({ role: t.role, text: t.text })),
        }
      );

      setFeedback(data);
      const record: ConversationRecord = {
        id: `conv-${Date.now()}`,
        createdAt: Date.now(),
        scenario,
        accent,
        personality,
        level: state.level,
        durationSeconds: duration,
        transcript: transcriptRef.current,
        feedback: data,
      };
      const outcome = onCompleteConversation(record);
      setLeveledUpTo(outcome.leveledUpTo);
      setStage("feedback");
    } catch (err) {
      setNetworkError(
        err instanceof Error ? err.message : "Erro ao gerar feedback da conversa."
      );
      setStage("setup");
    }
  };

  const handleSavePhrase = (key: string, ptPrompt: string, enSentence: string, notesPt: string) => {
    onSaveToSrs({
      ptPrompt,
      enSentence,
      scenario: mapVoiceScenarioToSrsScenario(scenario),
      notesPt,
      source: "voice_feedback",
    });
    setSavedKeys((prev) => ({ ...prev, [key]: true }));
  };

  const handlePlayPhrase = async (key: string, text: string, rate = 1) => {
    setPlayingAudioKey(key);
    try {
      await playGeminiTTS(text, { rate });
    } catch {
      // handled gracefully
    } finally {
      setPlayingAudioKey(null);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  // --- STAGE: SETUP ---
  if (stage === "setup") {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs text-amber-400 font-semibold">
              Simulador em tempo real · Nível {state.level} de 5
            </p>
            <h1 className="text-2xl font-bold text-[#F2EDE4] mt-1">
              Conversa por Voz com Hóspede
            </h1>
            <p className="text-sm text-[#9AA6AC] mt-1">
              Você é o recepcionista da Pousada Denada. O hóspede não interrompe sua fala — os ajustes ficam para o final.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRandomGuest}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#161C20] border border-white/10 text-xs font-semibold text-[#F2EDE4] flex items-center justify-center gap-2 hover:bg-[#1E262C] transition shrink-0"
          >
            <Shuffle className="w-4 h-4 text-amber-400" />
            <span>Sortear hóspede</span>
          </button>
        </div>

        {networkError && (
          <div role="alert" className="rounded-2xl bg-rose-950/50 border border-rose-500/30 p-4 text-sm text-rose-100">
            {networkError}
          </div>
        )}

        <MicPermissionCard error={micError} onRetry={() => void startCall()} />

        {/* Scenario Selector */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-[#F2EDE4]">
            1. Cenários reais da Pousada Denada (Barra Grande)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {VOICE_SCENARIOS.filter((s) => s.isDenadaFeatured).map((sc) => {
              const active = scenario === sc.id;
              const bgPhoto = getPhotoForVoiceScenario(sc.id);
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setScenario(sc.id)}
                  className={`relative overflow-hidden text-left rounded-2xl p-4 border transition min-h-[104px] ${
                    active
                      ? "border-amber-400/80 ring-1 ring-amber-400/50 text-[#F2EDE4]"
                      : "border-white/10 text-[#C7D0D4] hover:border-white/25"
                  }`}
                >
                  <img
                    src={bgPhoto.src}
                    alt=""
                    loading="lazy"
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover opacity-30"
                  />
                  <div
                    aria-hidden="true"
                    className={`absolute inset-0 ${
                      active
                        ? "bg-gradient-to-t from-[#18120B]/95 via-[#18120B]/80 to-[#18120B]/65"
                        : "bg-gradient-to-t from-[#0D1114]/95 via-[#0D1114]/82 to-[#0D1114]/70"
                    }`}
                  />
                  <div className="relative">
                    <p className="text-sm font-bold text-[#F2EDE4]">{sc.title}</p>
                    <p className="text-[13px] text-[#D2DBE0] mt-1.5 leading-relaxed">
                      {sc.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <h3 className="text-xs font-semibold text-[#9AA6AC] pt-2">
            Outros cenários de recepção
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {VOICE_SCENARIOS.filter((s) => !s.isDenadaFeatured).map((sc) => {
              const active = scenario === sc.id;
              const bgPhoto = getPhotoForVoiceScenario(sc.id);
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setScenario(sc.id)}
                  className={`relative overflow-hidden text-left rounded-2xl p-4 border transition min-h-[104px] ${
                    active
                      ? "border-amber-400/80 ring-1 ring-amber-400/50 text-[#F2EDE4]"
                      : "border-white/10 text-[#C7D0D4] hover:border-white/25"
                  }`}
                >
                  <img
                    src={bgPhoto.src}
                    alt=""
                    loading="lazy"
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover opacity-30"
                  />
                  <div
                    aria-hidden="true"
                    className={`absolute inset-0 ${
                      active
                        ? "bg-gradient-to-t from-[#18120B]/95 via-[#18120B]/80 to-[#18120B]/65"
                        : "bg-gradient-to-t from-[#0D1114]/95 via-[#0D1114]/82 to-[#0D1114]/70"
                    }`}
                  />
                  <div className="relative">
                    <p className="text-sm font-bold text-[#F2EDE4]">{sc.title}</p>
                    <p className="text-[13px] text-[#D2DBE0] mt-1.5 leading-relaxed">
                      {sc.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Accent & Personality */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="space-y-3">
            <h2 className="text-sm font-bold text-[#F2EDE4]">2. Sotaque do hóspede</h2>
            <div className="grid grid-cols-2 gap-2.5">
              {ACCENTS.map((ac) => {
                const active = accent === ac.id;
                return (
                  <button
                    key={ac.id}
                    type="button"
                    onClick={() => setAccent(ac.id)}
                    className={`text-left rounded-xl p-3.5 border transition min-h-[64px] ${
                      active
                        ? "bg-amber-500/15 border-amber-500/60"
                        : "bg-[#161C20] border-white/10 hover:border-white/25"
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#F2EDE4]">{ac.label}</p>
                    <p className="text-[13px] text-[#9AA6AC] mt-1">{ac.detail}</p>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-bold text-[#F2EDE4]">3. Perfil / humor do hóspede</h2>
            <div className="grid grid-cols-2 gap-2.5">
              {PERSONALITIES.map((p) => {
                const active = personality === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPersonality(p.id)}
                    className={`text-left rounded-xl p-3.5 border transition min-h-[64px] ${
                      active
                        ? "bg-amber-500/15 border-amber-500/60"
                        : "bg-[#161C20] border-white/10 hover:border-white/25"
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#F2EDE4]">{p.label}</p>
                    <p className="text-[13px] text-[#9AA6AC] mt-1">{p.detail}</p>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Sticky/Thumb Start CTA */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => void startCall()}
            className="w-full sm:w-auto min-h-[56px] px-8 py-4 rounded-2xl bg-amber-500 text-slate-950 font-bold text-base flex items-center justify-center gap-3 hover:bg-amber-400 active:scale-[0.98] transition shadow-lg shadow-amber-500/15"
          >
            <PhoneCall className="w-5 h-5" />
            <span>Iniciar conversa com hóspede</span>
          </button>
        </div>
      </div>
    );
  }

  // --- STAGE: CONNECTING / ANALYZING ---
  if (stage === "connecting" || stage === "analyzing") {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center space-y-4 px-4">
        <div className="w-16 h-16 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
        </div>
        <h2 className="text-xl font-bold text-[#F2EDE4]">
          {stage === "connecting"
            ? "Chamando hóspede na recepção..."
            : "Analisando sua conversa..."}
        </h2>
        <p className="text-sm text-[#9AA6AC] max-w-sm">
          {stage === "connecting"
            ? "Conectando microfone e áudio em tempo real. Assim que conectar, o hóspede vai falar primeiro."
            : "Preparando suas notas de fluência, clareza, cordialidade e sugestões para salvar no SRS."}
        </p>
      </div>
    );
  }

  // --- STAGE: LIVE CALL ---
  if (stage === "live") {
    return (
      <div className="space-y-5">
        {/* Top Live Header */}
        <div className="rounded-2xl bg-[#161C20] border border-white/10 p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-emerald-400 font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Chamada ao vivo</span>
              <span className="text-[#9AA6AC]">·</span>
              <span className="font-mono-num text-[#F2EDE4]">{formatTimer(elapsedSeconds)}</span>
            </div>
            <p className="text-sm font-bold text-[#F2EDE4] truncate mt-1">
              {selectedScenarioMeta.title}
            </p>
            <p className="text-xs text-[#9AA6AC] truncate">
              {selectedAccentMeta.label} · {selectedPersonalityMeta.label} · Nível {state.level}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowTranscript((v) => !v)}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-[#1E262C] text-xs font-medium text-[#C7D0D4] flex items-center gap-1.5 shrink-0"
          >
            {showTranscript ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            <span className="hidden sm:inline">{showTranscript ? "Ocultar texto" : "Ver texto"}</span>
          </button>
        </div>

        {/* Voice Activity Visualizer */}
        <div className="rounded-3xl bg-[#141A1E] border border-white/10 p-6 flex flex-col items-center justify-center text-center space-y-4">
          <div
            className={`w-24 h-24 rounded-full flex items-center justify-center border-2 transition-transform duration-150 ${
              guestSpeaking
                ? "bg-amber-500/20 border-amber-400 scale-105"
                : muted
                  ? "bg-slate-800 border-white/15"
                  : "bg-emerald-500/15 border-emerald-400/60"
            }`}
            style={{
              transform: !guestSpeaking && !muted ? `scale(${1 + micLevel * 0.16})` : undefined,
            }}
          >
            {guestSpeaking ? (
              <Volume2 className="w-10 h-10 text-amber-400" />
            ) : muted ? (
              <MicOff className="w-10 h-10 text-[#9AA6AC]" />
            ) : (
              <Mic className="w-10 h-10 text-emerald-400" />
            )}
          </div>

          <div>
            <p className="text-base font-bold text-[#F2EDE4]">
              {guestSpeaking
                ? "Hóspede está falando..."
                : muted
                  ? "Seu microfone está mudo"
                  : "Sua vez — responda em inglês"}
            </p>
            <p className="text-xs text-[#9AA6AC] mt-1">
              Se travar por mais de 5 segundos ou pedir &ldquo;help&rdquo;, aparece uma ajuda em português abaixo.
            </p>
          </div>
        </div>

        {/* Stuck Help Hint Card */}
        {(helpHint || loadingHint) && (
          <div className="rounded-2xl bg-amber-500/10 border border-amber-500/40 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4" />
                Sugestão para destravar
              </span>
              {helpHint && (
                <button
                  type="button"
                  onClick={() => setHelpHint(null)}
                  className="text-xs text-[#9AA6AC] hover:text-white"
                >
                  Fechar
                </button>
              )}
            </div>
            {loadingHint ? (
              <p className="text-sm text-[#C7D0D4]">Pensando em uma resposta natural...</p>
            ) : (
              helpHint && (
                <>
                  <p className="text-xs text-[#C7D0D4]">{helpHint.ptHint}</p>
                  <p className="text-base font-bold text-[#F2EDE4]">
                    &ldquo;{helpHint.suggestedEnglish}&rdquo;
                  </p>
                </>
              )
            )}
          </div>
        )}

        {/* Live Transcript */}
        {showTranscript && (
          <div className="rounded-2xl bg-[#161C20] border border-white/10 p-4 max-h-60 overflow-y-auto space-y-3">
            {transcript.length === 0 ? (
              <p className="text-xs text-[#9AA6AC] text-center py-4">
                A transcrição aparece aqui conforme vocês conversam...
              </p>
            ) : (
              transcript.map((item, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${
                    item.role === "user" ? "items-end" : "items-start"
                  }`}
                >
                  <span className="text-[11px] text-[#9AA6AC] mb-1">
                    {item.role === "user" ? "Você (Recepção)" : "Hóspede"}
                  </span>
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 text-sm max-w-[88%] leading-relaxed ${
                      item.role === "user"
                        ? "bg-amber-500/20 text-[#F2EDE4] border border-amber-500/30"
                        : "bg-[#1E262B] text-[#E5E9EC] border border-white/10"
                    }`}
                  >
                    {item.text}
                  </div>
                </div>
              ))
            )}
            <div ref={transcriptEndRef} />
          </div>
        )}

        {/* Thumb-Zone Call Controls */}
        <div className="grid grid-cols-3 gap-3 pt-1">
          <button
            type="button"
            onClick={toggleMute}
            className={`min-h-[56px] rounded-2xl border font-semibold text-xs sm:text-sm flex flex-col sm:flex-row items-center justify-center gap-1.5 px-3 py-2 transition ${
              muted
                ? "bg-rose-500/20 border-rose-500/40 text-rose-200"
                : "bg-[#161C20] border-white/15 text-[#F2EDE4] hover:bg-[#1E262C]"
            }`}
          >
            {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5 text-emerald-400" />}
            <span>{muted ? "Sem som" : "Mutar"}</span>
          </button>

          <button
            type="button"
            onClick={() => void requestHelpHint()}
            disabled={loadingHint}
            className="min-h-[56px] rounded-2xl bg-[#161C20] border border-amber-500/40 text-amber-300 font-semibold text-xs sm:text-sm flex flex-col sm:flex-row items-center justify-center gap-1.5 px-3 py-2 hover:bg-amber-500/10 transition disabled:opacity-60"
          >
            <HelpCircle className="w-5 h-5" />
            <span>Me ajuda</span>
          </button>

          <button
            type="button"
            onClick={() => void endCallAndAnalyze()}
            className="min-h-[56px] rounded-2xl bg-rose-600 text-white font-bold text-xs sm:text-sm flex flex-col sm:flex-row items-center justify-center gap-1.5 px-3 py-2 hover:bg-rose-500 active:scale-[0.98] transition"
          >
            <PhoneOff className="w-5 h-5" />
            <span>Encerrar</span>
          </button>
        </div>
      </div>
    );
  }

  // --- STAGE: FEEDBACK ---
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-amber-400 font-semibold">
            Feedback da conversa · {selectedScenarioMeta.shortTitle}
          </p>
          <h1 className="text-2xl font-bold text-[#F2EDE4] mt-1">
            Resultado do Atendimento
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setStage("setup")}
          className="min-h-[48px] px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm hover:bg-amber-400 transition shrink-0"
        >
          Nova conversa
        </button>
      </div>

      {leveledUpTo && (
        <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/40 p-4 text-sm text-emerald-200 font-semibold">
          Parabéns! Suas notas recentes subiram você automaticamente para o Nível {leveledUpTo} de 5!
        </div>
      )}

      {feedback && (
        <>
          {/* 3 Scores (1 to 5) */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: "Fluência", score: feedback.fluencyScore },
              { label: "Clareza", score: feedback.clarityScore },
              { label: "Cordialidade", score: feedback.warmthScore },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl bg-[#161C20] border border-white/10 p-4 text-center"
              >
                <p className="text-xs text-[#9AA6AC]">{item.label}</p>
                <p className="text-2xl sm:text-3xl font-bold text-amber-400 font-mono-num mt-1">
                  {item.score}/5
                </p>
              </div>
            ))}
          </div>

          {feedback.pousadaAccuracyPt && (
            <div
              className={`rounded-2xl p-4 border space-y-1 ${
                feedback.pousadaInfoAccurate
                  ? "bg-emerald-500/10 border-emerald-500/30"
                  : "bg-amber-500/10 border-amber-500/35"
              }`}
            >
              <p
                className={`text-xs font-bold ${
                  feedback.pousadaInfoAccurate ? "text-emerald-300" : "text-amber-300"
                }`}
              >
                {feedback.pousadaInfoAccurate
                  ? "Dados da Pousada Denada conferidos ✓"
                  : "Atenção aos dados oficiais da Pousada Denada"}
              </p>
              <p className="text-sm text-[#E5E9EC] leading-relaxed">
                {feedback.pousadaAccuracyPt}
              </p>
            </div>
          )}

          <div className="rounded-2xl bg-[#161C20] border border-white/10 p-5">
            <h2 className="text-sm font-bold text-[#F2EDE4]">Resumo geral</h2>
            <p className="text-sm text-[#C7D0D4] mt-2 leading-relaxed">{feedback.summaryPt}</p>
          </div>

          {/* Errors + Save to SRS */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-[#F2EDE4]">
              Ajustes e forma natural ({feedback.errors.length})
            </h2>
            <div className="space-y-3">
              {feedback.errors.map((err, i) => {
                const key = `err-${i}`;
                const isSaved = !!savedKeys[key];
                return (
                  <div
                    key={key}
                    className="rounded-2xl bg-[#161C20] border border-white/10 p-4 space-y-2.5"
                  >
                    <p className="text-xs text-[#9AA6AC]">{err.errorCategory}</p>
                    <div className="space-y-1">
                      <p className="text-xs text-rose-300/90 line-through">{err.userSaid}</p>
                      <p className="text-base font-bold text-emerald-300">{err.corrected}</p>
                    </div>
                    <p className="text-xs text-[#C7D0D4] leading-relaxed">{err.explanationPt}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handlePlayPhrase(`${key}-n`, err.corrected, 1)}
                        disabled={playingAudioKey !== null}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1F272D] text-xs font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] disabled:opacity-50"
                      >
                        <Volume2 className="w-4 h-4 text-amber-400" />
                        <span>Ouvir</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handlePlayPhrase(`${key}-s`, err.corrected, 0.7)}
                        disabled={playingAudioKey !== null}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1F272D] text-xs font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] disabled:opacity-50"
                      >
                        <span>🐢</span>
                        <span>Lento</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleSavePhrase(key, err.ptPrompt, err.corrected, err.explanationPt)
                        }
                        disabled={isSaved}
                        className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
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

          {/* Hospitality Upgrades */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-[#F2EDE4]">
              Frases mais educadas para hotelaria
            </h2>
            <div className="space-y-3">
              {feedback.hospitalityUpgrades.map((up, i) => {
                const key = `up-${i}`;
                const isSaved = !!savedKeys[key];
                return (
                  <div
                    key={key}
                    className="rounded-2xl bg-[#161C20] border border-white/10 p-4 space-y-2.5"
                  >
                    <p className="text-xs text-[#9AA6AC]">{up.ptPrompt}</p>
                    <p className="text-base font-bold text-[#F2EDE4]">{up.naturalPhrase}</p>
                    <p className="text-xs text-[#C7D0D4]">{up.contextPt}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handlePlayPhrase(`${key}-n`, up.naturalPhrase, 1)}
                        disabled={playingAudioKey !== null}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1F272D] text-xs font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] disabled:opacity-50"
                      >
                        <Volume2 className="w-4 h-4 text-amber-400" />
                        <span>Ouvir</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handlePlayPhrase(`${key}-s`, up.naturalPhrase, 0.7)}
                        disabled={playingAudioKey !== null}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1F272D] text-xs font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] disabled:opacity-50"
                      >
                        <span>🐢</span>
                        <span>Lento</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleSavePhrase(key, up.ptPrompt, up.naturalPhrase, up.contextPt)
                        }
                        disabled={isSaved}
                        className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                          isSaved
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                            : "bg-[#222B31] border border-white/15 text-[#F2EDE4] hover:bg-[#2B363E]"
                        }`}
                      >
                        {isSaved ? <Check className="w-4 h-4" /> : <BookmarkPlus className="w-4 h-4 text-amber-400" />}
                        <span>{isSaved ? "Salvo no SRS" : "Salvar no SRS"}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Transcript Review */}
          {transcript.length > 0 && (
            <section className="rounded-2xl bg-[#161C20] border border-white/10 p-4 space-y-3">
              <h2 className="text-sm font-bold text-[#F2EDE4]">Transcrição completa</h2>
              <div className="space-y-2 text-sm">
                {transcript.map((item, idx) => (
                  <p key={idx} className="text-[#C7D0D4] leading-relaxed">
                    <strong className={item.role === "user" ? "text-amber-300" : "text-white"}>
                      {item.role === "user" ? "Você: " : "Hóspede: "}
                    </strong>
                    {item.text}
                  </p>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
