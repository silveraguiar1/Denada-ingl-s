import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Gauge,
  HelpCircle,
  Languages,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Rewind,
  RotateCcw,
  Shuffle,
  Volume2,
} from "lucide-react";
import { GoogleGenAI, LiveServerMessage, Modality } from "@google/genai";
import { getPhotoForVoiceScenario } from "../data/pousadaPhotos";
import { postJsonApi } from "../services/api";
import {
  formatMicErrorPt,
  LiveAudioEngine,
  playGeminiTTS,
  stopTTSPlayback,
} from "../services/audio";
import { loadGuestSpeed, saveGuestSpeed } from "../services/storage";
import { triggerHaptic } from "../utils/haptics";
import {
  ACCENTS,
  AccentId,
  AppState,
  ConversationFeedback,
  ConversationRecord,
  GUEST_SPEEDS,
  GuestSpeedId,
  PERSONALITIES,
  PersonalityId,
  ScenarioId,
  TranscriptEntry,
  VOICE_SCENARIOS,
  VoiceScenarioId,
} from "../types/app";
import { MicPermissionCard } from "./MicPermissionCard";
import { ScoreRing } from "./ScoreRing";
import { BlockSkeleton, FeedbackSkeleton } from "./SkeletonCard";
import { VoiceOrb, VoiceOrbMode } from "./VoiceOrb";

interface VoiceScreenProps {
  state: AppState;
  initialScenario?: VoiceScenarioId | null;
  onClearInitialScenario?: () => void;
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

interface GuestPersona {
  name: string;
  country: string;
  flag: string;
}

const GUEST_PERSONAS: Record<AccentId, Record<PersonalityId, GuestPersona>> = {
  american: {
    polite: { name: "Emily Carter", country: "Estados Unidos", flag: "🇺🇸" },
    rushed: { name: "Jake Miller", country: "Estados Unidos", flag: "🇺🇸" },
    confused: { name: "Hannah Brooks", country: "Estados Unidos", flag: "🇺🇸" },
    demanding: { name: "Richard Hayes", country: "Estados Unidos", flag: "🇺🇸" },
  },
  british: {
    polite: { name: "Oliver Bennett", country: "Reino Unido", flag: "🇬🇧" },
    rushed: { name: "Charlotte Hughes", country: "Reino Unido", flag: "🇬🇧" },
    confused: { name: "Arthur Davies", country: "Reino Unido", flag: "🇬🇧" },
    demanding: { name: "Victoria Evans", country: "Reino Unido", flag: "🇬🇧" },
  },
  australian: {
    polite: { name: "Liam Cooper", country: "Austrália", flag: "🇦🇺" },
    rushed: { name: "Chloe Walker", country: "Austrália", flag: "🇦🇺" },
    confused: { name: "Noah Mitchell", country: "Austrália", flag: "🇦🇺" },
    demanding: { name: "Grace Turner", country: "Austrália", flag: "🇦🇺" },
  },
  european: {
    polite: { name: "Lukas Weber", country: "Alemanha", flag: "🇩🇪" },
    rushed: { name: "Sofia Lindqvist", country: "Suécia", flag: "🇸🇪" },
    confused: { name: "Claire Dubois", country: "França", flag: "🇫🇷" },
    demanding: { name: "Marco Rossi", country: "Itália", flag: "🇮🇹" },
  },
};

const FAREWELL_REGEX =
  /\b(goodbye|good\s*bye|bye-bye|bye\s*now|see\s+you(?:\s+later|\s+tomorrow|\s+soon)?|have\s+a\s+(?:great|good|nice|wonderful|lovely)\s+(?:stay|night|evening|day|rest|trip|time)|good\s*night|take\s+care|enjoy\s+your\s+stay)\b|\bbye[.!]?$/i;

const GUEST_RETRY_REGEX =
  /\b(didn't catch|did not catch|say it again|say that again|could you repeat|can you repeat|didn't understand|don't understand|not sure what you mean|what did you say|what password|haven't told me|tell me again)\b/i;

function computeWordHighlights(userSaid: string, corrected: string) {
  const userTokens = userSaid.trim().split(/\s+/).filter(Boolean);
  const correctedTokens = corrected.trim().split(/\s+/).filter(Boolean);

  const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/gi, "");
  const correctedSet = new Set(correctedTokens.map(norm).filter(Boolean));
  const userSet = new Set(userTokens.map(norm).filter(Boolean));

  return {
    userParts: userTokens.map((w) => ({
      word: w,
      changed: !!norm(w) && !correctedSet.has(norm(w)),
    })),
    correctedParts: correctedTokens.map((w) => ({
      word: w,
      addedOrFixed: !!norm(w) && !userSet.has(norm(w)),
    })),
  };
}

function buildMidCallSpeedContext(speed: GuestSpeedId): string {
  switch (speed) {
    case "very_slow":
      return "[SYSTEM INSTRUCTION UPDATE: The receptionist changed speed to VERY SLOW. From your VERY NEXT reply onward, speak VERY SLOWLY, articulating every word clearly with brief pauses between phrases, keep sentences under 10 words, use simple everyday vocabulary, and ask only one question at a time.]";
    case "slow":
      return "[SYSTEM INSTRUCTION UPDATE: The receptionist changed speed to SLOW. From your VERY NEXT reply onward, speak at a calm, slow, unhurried pace with clear articulation and short sentences.]";
    case "normal":
      return "[SYSTEM INSTRUCTION UPDATE: The receptionist changed speed to NORMAL. From your VERY NEXT reply onward, speak at a clear, comfortable conversational speed.]";
    case "natural":
      return "[SYSTEM INSTRUCTION UPDATE: The receptionist changed speed to NATURAL. From your VERY NEXT reply onward, speak at full authentic native speed and rhythm.]";
  }
}

export const VoiceScreen: React.FC<VoiceScreenProps> = ({
  state,
  initialScenario,
  onClearInitialScenario,
  onSaveToSrs,
  onCompleteConversation,
}) => {
  const [stage, setStage] = useState<CallStage>("setup");
  const [scenario, setScenario] = useState<VoiceScenarioId>(
    initialScenario || "first_night"
  );
  const [accent, setAccent] = useState<AccentId>("american");
  const [personality, setPersonality] = useState<PersonalityId>("polite");
  const [guestSpeed, setGuestSpeed] = useState<GuestSpeedId>(() =>
    loadGuestSpeed(state.level)
  );

  const [micError, setMicError] = useState<string | null>(null);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showSpeedPickerLive, setShowSpeedPickerLive] = useState(false);
  const [speedChangedNotice, setSpeedChangedNotice] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [guestSpeaking, setGuestSpeaking] = useState(false);
  const [guestThinking, setGuestThinking] = useState(false);
  const [autoEndingNotice, setAutoEndingNotice] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [helpHint, setHelpHint] = useState<HelpHint | null>(null);
  const [loadingHint, setLoadingHint] = useState(false);

  const [replayingGuestAudio, setReplayingGuestAudio] = useState(false);
  const [translatingGuest, setTranslatingGuest] = useState(false);
  const [translationCache, setTranslationCache] = useState<Record<string, string>>({});
  const [translatedGuestText, setTranslatedGuestText] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<ConversationFeedback | null>(null);
  const [leveledUpTo, setLeveledUpTo] = useState<number | null>(null);
  const [savedKeys, setSavedKeys] = useState<Record<string, boolean>>({});
  const [playingAudioKey, setPlayingAudioKey] = useState<string | null>(null);

  type LiveSession = Awaited<ReturnType<GoogleGenAI["live"]["connect"]>>;
  const liveSessionRef = useRef<LiveSession | null>(null);
  const closingCallRef = useRef<boolean>(false);
  const autoEndingRef = useRef<boolean>(false);
  const audioEngineRef = useRef<LiveAudioEngine | null>(null);
  const transcriptRef = useRef<TranscriptEntry[]>([]);
  const lastActivityAtRef = useRef<number>(Date.now());
  const lastUserSpeechAtRef = useRef<number>(0);
  const hintTriggeredForTurnRef = useRef<boolean>(false);
  const replayingTtsRef = useRef<boolean>(false);
  const activeVoiceNameRef = useRef<string>("Zephyr");
  const speedNoticeTimerRef = useRef<number | null>(null);
  const callStartAtRef = useRef<number>(Date.now());
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  // Turn/farewell state refs
  const guestTurnCountRef = useRef<number>(0);
  const currentGuestTurnTextRef = useRef<string>("");
  const currentUserTurnTextRef = useRef<string>("");
  const userSaidFarewellRef = useRef<boolean>(false);
  const guestSaidFarewellRef = useRef<boolean>(false);
  const farewellPendingCloseRef = useRef<boolean>(false);
  const farewellTimerRef = useRef<number | null>(null);

  const selectedScenarioMeta =
    VOICE_SCENARIOS.find((s) => s.id === scenario) || VOICE_SCENARIOS[0];
  const selectedAccentMeta = ACCENTS.find((a) => a.id === accent) || ACCENTS[0];
  const selectedPersonalityMeta =
    PERSONALITIES.find((p) => p.id === personality) || PERSONALITIES[0];
  const selectedSpeedMeta =
    GUEST_SPEEDS.find((sp) => sp.id === guestSpeed) || GUEST_SPEEDS[0];
  const guestPersona = GUEST_PERSONAS[accent][personality];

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
      case "family_kids":
      case "pre_arrival":
      case "natural_pools_tide":
        return "tours_barra_grande";
      case "checkout_eve":
        return "checkout";
      default:
        return id;
    }
  };

  useEffect(() => {
    if (initialScenario && stage === "setup") {
      setScenario(initialScenario);
      onClearInitialScenario?.();
    }
  }, [initialScenario, stage, onClearInitialScenario]);

  useEffect(() => {
    transcriptRef.current = transcript;
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      closingCallRef.current = true;
      stopTTSPlayback();
      if (farewellTimerRef.current) window.clearTimeout(farewellTimerRef.current);
      if (speedNoticeTimerRef.current) window.clearTimeout(speedNoticeTimerRef.current);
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

  // Call timer, orb thinking indicator, 5s stuck detector, and single-farewell auto-end
  useEffect(() => {
    if (stage !== "live") return;

    const interval = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - callStartAtRef.current) / 1000));

      const engine = audioEngineRef.current;
      const isGuestAudioPlaying = engine?.isOutputPlaying() ?? false;
      setGuestSpeaking(isGuestAudioPlaying);

      const sinceUserSpoke = Date.now() - lastUserSpeechAtRef.current;
      const isThinkingNow =
        !isGuestAudioPlaying &&
        lastUserSpeechAtRef.current > 0 &&
        sinceUserSpoke > 900 &&
        sinceUserSpoke < 4500 &&
        !farewellPendingCloseRef.current;
      setGuestThinking(isThinkingNow);

      // End cleanly once both said farewell and audio playback finished
      if (
        farewellPendingCloseRef.current &&
        !isGuestAudioPlaying &&
        !autoEndingRef.current
      ) {
        autoEndingRef.current = true;
        setAutoEndingNotice(true);
        if (farewellTimerRef.current) window.clearTimeout(farewellTimerRef.current);
        farewellTimerRef.current = window.setTimeout(() => {
          void endCallAndAnalyze();
        }, 850);
        return;
      }

      const silentMs = Date.now() - lastActivityAtRef.current;
      const hasGuestSpoken = transcriptRef.current.some((t) => t.role === "guest");
      if (
        !isGuestAudioPlaying &&
        !farewellPendingCloseRef.current &&
        !userSaidFarewellRef.current &&
        hasGuestSpoken &&
        silentMs > 5200 &&
        !hintTriggeredForTurnRef.current &&
        !loadingHint
      ) {
        hintTriggeredForTurnRef.current = true;
        void requestHelpHint();
      }
    }, 350);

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
          last.text.endsWith(" ") || clean.startsWith(",") || clean.startsWith(".")
            ? ""
            : " ";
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
    if (loadingHint) return;
    setLoadingHint(true);
    try {
      const lastGuestEntry = [...transcriptRef.current]
        .reverse()
        .find((t) => t.role === "guest");
      const lastUserEntry = [...transcriptRef.current]
        .reverse()
        .find((t) => t.role === "user");
      const data = await postJsonApi<HelpHint>("/api/gemini/help-hint", {
        scenarioTitle: selectedScenarioMeta.title,
        lastGuestLine: lastGuestEntry?.text || "Hello! Welcome.",
        lastUserLine: lastUserEntry?.text || "",
        level: state.level,
      });
      setHelpHint(data);
    } catch {
      // Non-fatal helper error
    } finally {
      setLoadingHint(false);
    }
  };

  const handleSelectGuestSpeed = (nextSpeed: GuestSpeedId) => {
    triggerHaptic("tap");
    setGuestSpeed(nextSpeed);
    saveGuestSpeed(nextSpeed);

    if (stage === "live" && liveSessionRef.current && !closingCallRef.current) {
      const label = GUEST_SPEEDS.find((s) => s.id === nextSpeed)?.label || nextSpeed;
      try {
        liveSessionRef.current.sendClientContent({
          turns: [
            {
              role: "user",
              parts: [{ text: buildMidCallSpeedContext(nextSpeed) }],
            },
          ],
          turnComplete: false,
        });
        setSpeedChangedNotice(`Ritmo ajustado para "${label}" a partir da próxima fala.`);
        if (speedNoticeTimerRef.current) window.clearTimeout(speedNoticeTimerRef.current);
        speedNoticeTimerRef.current = window.setTimeout(() => {
          setSpeedChangedNotice(null);
        }, 3500);
      } catch {
        // ignore if closing
      }
      setShowSpeedPickerLive(false);
    }
  };

  const handleRequestRepeatSlower = () => {
    if (stage !== "live" || !liveSessionRef.current || closingCallRef.current) return;
    triggerHaptic("tap");
    audioEngineRef.current?.clearPlaybackQueue();
    stopTTSPlayback();

    const promptText = "Sorry, could you say that again more slowly, please?";
    currentGuestTurnTextRef.current = "";
    hintTriggeredForTurnRef.current = true;
    lastActivityAtRef.current = Date.now();
    lastUserSpeechAtRef.current = Date.now();
    appendTranscriptChunk("user", promptText);

    try {
      liveSessionRef.current.sendRealtimeInput({
        text: promptText,
      });
    } catch {
      // ignore if closing
    }
  };

  const handleReplayLastGuestTts = async (text: string) => {
    if (!text.trim() || replayingGuestAudio) return;
    triggerHaptic("tap");
    audioEngineRef.current?.clearPlaybackQueue();
    stopTTSPlayback();
    replayingTtsRef.current = true;
    setReplayingGuestAudio(true);

    try {
      await playGeminiTTS(text, {
        rate: 0.75,
        voiceName: activeVoiceNameRef.current || undefined,
        style: "Speak clearly and calmly, enunciating every word",
      });
    } catch {
      // ignore non-fatal replay error
    } finally {
      replayingTtsRef.current = false;
      setReplayingGuestAudio(false);
      lastActivityAtRef.current = Date.now();
    }
  };

  const handleTranslateLastGuest = async (guestText: string) => {
    const clean = guestText.trim();
    if (!clean || translatingGuest) return;
    triggerHaptic("tap");

    if (translatedGuestText === clean && translationCache[clean]) {
      setTranslatedGuestText(null);
      return;
    }
    if (translationCache[clean]) {
      setTranslatedGuestText(clean);
      return;
    }

    setTranslatingGuest(true);
    try {
      const data = await postJsonApi<{ ptTranslation?: string; ptHint?: string }>(
        "/api/gemini/help-hint",
        {
          translateOnly: true,
          lastGuestLine: clean,
        }
      );
      const translated = (data.ptTranslation || data.ptHint || "").trim();
      if (translated) {
        setTranslationCache((prev) => ({ ...prev, [clean]: translated }));
        setTranslatedGuestText(clean);
      }
    } catch {
      // non-fatal helper error
    } finally {
      setTranslatingGuest(false);
    }
  };

  const handleRandomGuest = () => {
    triggerHaptic("tap");
    const nextAcc = ACCENTS[Math.floor(Math.random() * ACCENTS.length)].id;
    const nextPers = PERSONALITIES[Math.floor(Math.random() * PERSONALITIES.length)].id;
    setAccent(nextAcc);
    setPersonality(nextPers);
  };

  const startCall = async () => {
    triggerHaptic("tap");
    stopTTSPlayback();
    setMicError(null);
    setNetworkError(null);
    setTranscript([]);
    setHelpHint(null);
    setFeedback(null);
    setLeveledUpTo(null);
    setSavedKeys({});
    setMuted(false);
    setShowSpeedPickerLive(false);
    setSpeedChangedNotice(null);
    setTranslatedGuestText(null);
    setGuestSpeaking(false);
    setGuestThinking(false);
    setAutoEndingNotice(false);
    setElapsedSeconds(0);

    replayingTtsRef.current = false;
    hintTriggeredForTurnRef.current = false;
    closingCallRef.current = false;
    autoEndingRef.current = false;
    guestTurnCountRef.current = 0;
    currentGuestTurnTextRef.current = "";
    currentUserTurnTextRef.current = "";
    userSaidFarewellRef.current = false;
    guestSaidFarewellRef.current = false;
    farewellPendingCloseRef.current = false;
    lastUserSpeechAtRef.current = 0;
    if (farewellTimerRef.current) window.clearTimeout(farewellTimerRef.current);
    if (speedNoticeTimerRef.current) window.clearTimeout(speedNoticeTimerRef.current);

    setStage("connecting");

    const engine = new LiveAudioEngine();
    audioEngineRef.current = engine;

    try {
      await engine.start({
        onAudioChunk: (base64Pcm16k, rms) => {
          if (replayingTtsRef.current) {
            setMicLevel(0);
            return;
          }
          setMicLevel(Math.min(1, rms * 10));
          if (rms > 0.018) {
            lastActivityAtRef.current = Date.now();
            lastUserSpeechAtRef.current = Date.now();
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
        speed: guestSpeed,
      });
      activeVoiceNameRef.current = tokenData.voiceName || "Zephyr";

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
              const userText = content.inputTranscription.text;
              currentUserTurnTextRef.current = `${currentUserTurnTextRef.current} ${userText}`.trim();
              currentGuestTurnTextRef.current = "";
              appendTranscriptChunk("user", userText);
              lastActivityAtRef.current = Date.now();
              lastUserSpeechAtRef.current = Date.now();
              hintTriggeredForTurnRef.current = false;

              if (userText.toLowerCase().includes("help")) {
                void requestHelpHint();
              }

              if (
                guestTurnCountRef.current >= 2 &&
                FAREWELL_REGEX.test(currentUserTurnTextRef.current)
              ) {
                userSaidFarewellRef.current = true;
                if (guestSaidFarewellRef.current) {
                  farewellPendingCloseRef.current = true;
                }
              }
            }

            if (content?.outputTranscription?.text) {
              const guestChunk = content.outputTranscription.text;
              currentGuestTurnTextRef.current = `${currentGuestTurnTextRef.current} ${guestChunk}`.trim();
              currentUserTurnTextRef.current = "";
              appendTranscriptChunk("guest", guestChunk);

              if (
                GUEST_RETRY_REGEX.test(currentGuestTurnTextRef.current) &&
                !hintTriggeredForTurnRef.current
              ) {
                hintTriggeredForTurnRef.current = true;
                void requestHelpHint();
              }

              if (
                guestTurnCountRef.current >= 1 &&
                FAREWELL_REGEX.test(currentGuestTurnTextRef.current)
              ) {
                guestSaidFarewellRef.current = true;
              }
            }

            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                engine.playPcm24kChunk(part.inlineData.data);
                lastActivityAtRef.current = Date.now();
                lastUserSpeechAtRef.current = 0;
              }
            }

            if (content?.interrupted) {
              engine.clearPlaybackQueue();
            }

            if (content?.turnComplete) {
              guestTurnCountRef.current += 1;
              lastActivityAtRef.current = Date.now();
              lastUserSpeechAtRef.current = 0;
              hintTriggeredForTurnRef.current = false;

              const guestLine = currentGuestTurnTextRef.current;
              if (
                userSaidFarewellRef.current &&
                (guestSaidFarewellRef.current ||
                  FAREWELL_REGEX.test(guestLine) ||
                  (!guestLine.includes("?") && guestTurnCountRef.current >= 2))
              ) {
                guestSaidFarewellRef.current = true;
                farewellPendingCloseRef.current = true;
              }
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
        text: `Greet Silvestre at Pousada Denada reception and start the scenario naturally as ${guestPersona.name}.`,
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
    triggerHaptic("tap");
    const next = !muted;
    setMuted(next);
    audioEngineRef.current?.setMuted(next);
  };

  const endCallAndAnalyze = async () => {
    stopTTSPlayback();
    replayingTtsRef.current = false;
    if (farewellTimerRef.current) {
      window.clearTimeout(farewellTimerRef.current);
      farewellTimerRef.current = null;
    }
    if (speedNoticeTimerRef.current) {
      window.clearTimeout(speedNoticeTimerRef.current);
      speedNoticeTimerRef.current = null;
    }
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
      triggerHaptic("success");
      setStage("feedback");
    } catch (err) {
      setNetworkError(
        err instanceof Error ? err.message : "Erro ao gerar feedback da conversa."
      );
      setStage("setup");
    }
  };

  const handleSavePhrase = (key: string, ptPrompt: string, enSentence: string, notesPt: string) => {
    triggerHaptic("success");
    onSaveToSrs({
      ptPrompt,
      enSentence,
      scenario: mapVoiceScenarioToSrsScenario(scenario),
      notesPt,
      source: "voice_feedback",
    });
    setSavedKeys((prev) => ({ ...prev, [key]: true }));
  };

  const handleSaveAllToSrs = () => {
    if (!feedback) return;
    triggerHaptic("celebrate");
    const nextKeys: Record<string, boolean> = { ...savedKeys };
    const targetScenario = mapVoiceScenarioToSrsScenario(scenario);

    feedback.errors.forEach((err, i) => {
      const key = `err-${i}`;
      nextKeys[key] = true;
      onSaveToSrs({
        ptPrompt: err.ptPrompt,
        enSentence: err.corrected,
        scenario: targetScenario,
        notesPt: err.explanationPt,
        source: "voice_feedback",
      });
    });

    feedback.hospitalityUpgrades.forEach((up, i) => {
      const key = `up-${i}`;
      nextKeys[key] = true;
      onSaveToSrs({
        ptPrompt: up.ptPrompt,
        enSentence: up.naturalPhrase,
        scenario: targetScenario,
        notesPt: up.contextPt,
        source: "voice_feedback",
      });
    });

    setSavedKeys(nextKeys);
  };

  const allFeedbackSaved = useMemo(() => {
    if (!feedback) return false;
    const totalItems = feedback.errors.length + feedback.hospitalityUpgrades.length;
    if (totalItems === 0) return true;
    const allErrorsSaved = feedback.errors.every((_, i) => !!savedKeys[`err-${i}`]);
    const allUpgradesSaved = feedback.hospitalityUpgrades.every((_, i) => !!savedKeys[`up-${i}`]);
    return allErrorsSaved && allUpgradesSaved;
  }, [feedback, savedKeys]);

  const handlePlayPhrase = async (key: string, text: string, rate = 1) => {
    triggerHaptic("tap");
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

  const liveOrbMode: VoiceOrbMode =
    stage === "connecting"
      ? "connecting"
      : muted
        ? "muted"
        : guestSpeaking || replayingGuestAudio
          ? "guest"
          : guestThinking
            ? "thinking"
            : "listening";

  const lastGuestEntry = useMemo(() => {
    return [...transcript].reverse().find((t) => t.role === "guest") || null;
  }, [transcript]);

  const lastUserEntry = useMemo(() => {
    return [...transcript].reverse().find((t) => t.role === "user") || null;
  }, [transcript]);

  const activeTranslation =
    lastGuestEntry && translatedGuestText === lastGuestEntry.text
      ? translationCache[lastGuestEntry.text]
      : null;

  // --- STAGE: SETUP ---
  if (stage === "setup") {
    return (
      <div className="space-y-8 animate-page-enter">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-sm text-amber-400 font-semibold">
              Simulador em tempo real · Nível {state.level} de 5
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#F2EDE4] mt-1">
              Conversa por Voz com Hóspede
            </h1>
            <p className="text-sm sm:text-base text-[#B7C2C7] mt-1.5 leading-relaxed max-w-2xl">
              Você atende na recepção da Pousada Denada. O hóspede espera seu ritmo e nunca completa sua resposta.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRandomGuest}
            className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#161C20] border border-white/10 text-sm font-semibold text-[#F2EDE4] flex items-center justify-center gap-2 hover:bg-[#1E262C] active:scale-[0.97] transition shrink-0 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.6)]"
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

        {/* Selected Guest Preview Card */}
        <section className="rounded-2xl bg-[#151B1F] border border-white/[0.08] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_12px_36px_-18px_rgba(0,0,0,0.7)]">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/12 border border-amber-400/30 flex items-center justify-center text-3xl shrink-0">
              <span role="img" aria-label={guestPersona.country}>
                {guestPersona.flag}
              </span>
            </div>
            <div>
              <p className="text-sm text-amber-300 font-semibold">
                Hóspede selecionado agora
              </p>
              <p className="font-display text-lg font-bold text-[#F2EDE4]">
                {guestPersona.name}
              </p>
              <p className="text-sm text-[#9AA6AC]">
                {guestPersona.country} · Humor {selectedPersonalityMeta.label} · Ritmo {selectedSpeedMeta.label}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void startCall()}
            className="w-full sm:w-auto min-h-[52px] px-7 py-3 rounded-2xl bg-amber-500 text-slate-950 font-bold text-base flex items-center justify-center gap-2.5 hover:bg-amber-400 active:scale-[0.97] transition shadow-[0_10px_28px_-8px_rgba(245,158,11,0.45)] shrink-0"
          >
            <PhoneCall className="w-5 h-5" />
            <span>Iniciar conversa</span>
          </button>
        </section>

        {/* Scenario Selector */}
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-[#F2EDE4]">
            1. Cenários reais da Pousada Denada (Barra Grande)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {VOICE_SCENARIOS.filter((s) => s.isDenadaFeatured).map((sc) => {
              const active = scenario === sc.id;
              const bgPhoto = getPhotoForVoiceScenario(sc.id);
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic("tap");
                    setScenario(sc.id);
                  }}
                  className={`relative overflow-hidden text-left rounded-2xl p-4 sm:p-5 border transition active:scale-[0.98] min-h-[120px] flex flex-col justify-end shadow-[0_10px_30px_-16px_rgba(0,0,0,0.65)] ${
                    active
                      ? "border-amber-400/80 ring-1 ring-amber-400/45 text-[#F2EDE4]"
                      : "border-white/10 text-[#D2DBE0] hover:border-white/25"
                  }`}
                >
                  <img
                    src={bgPhoto.src}
                    alt=""
                    loading="lazy"
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover opacity-35"
                  />
                  <div
                    aria-hidden="true"
                    className={`absolute inset-0 ${
                      active
                        ? "bg-gradient-to-t from-[#18120B]/95 via-[#18120B]/80 to-[#18120B]/60"
                        : "bg-gradient-to-t from-[#0D1114]/95 via-[#0D1114]/82 to-[#0D1114]/65"
                    }`}
                  />
                  <div className="relative rounded-xl bg-[#0D1114]/45 backdrop-blur-[6px] border border-white/10 p-3 space-y-1">
                    <p className="text-base font-bold text-[#F2EDE4]">{sc.title}</p>
                    <p className="text-sm text-[#D2DBE0] leading-relaxed">
                      {sc.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <h3 className="text-base font-semibold text-[#C7D0D4] pt-2">
            Outros cenários de recepção
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {VOICE_SCENARIOS.filter((s) => !s.isDenadaFeatured).map((sc) => {
              const active = scenario === sc.id;
              const bgPhoto = getPhotoForVoiceScenario(sc.id);
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic("tap");
                    setScenario(sc.id);
                  }}
                  className={`relative overflow-hidden text-left rounded-2xl p-4 sm:p-5 border transition active:scale-[0.98] min-h-[116px] flex flex-col justify-end shadow-[0_10px_30px_-16px_rgba(0,0,0,0.65)] ${
                    active
                      ? "border-amber-400/80 ring-1 ring-amber-400/45 text-[#F2EDE4]"
                      : "border-white/10 text-[#D2DBE0] hover:border-white/25"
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
                        ? "bg-gradient-to-t from-[#18120B]/95 via-[#18120B]/82 to-[#18120B]/65"
                        : "bg-gradient-to-t from-[#0D1114]/95 via-[#0D1114]/84 to-[#0D1114]/68"
                    }`}
                  />
                  <div className="relative rounded-xl bg-[#0D1114]/45 backdrop-blur-[6px] border border-white/10 p-3 space-y-1">
                    <p className="text-base font-bold text-[#F2EDE4]">{sc.title}</p>
                    <p className="text-sm text-[#D2DBE0] leading-relaxed">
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
            <h2 className="text-lg font-bold text-[#F2EDE4]">2. Sotaque do hóspede</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ACCENTS.map((ac) => {
                const active = accent === ac.id;
                return (
                  <button
                    key={ac.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic("tap");
                      setAccent(ac.id);
                    }}
                    className={`text-left rounded-2xl p-4 border transition active:scale-[0.98] min-h-[72px] ${
                      active
                        ? "bg-amber-500/15 border-amber-500/60 shadow-[0_8px_24px_-12px_rgba(245,158,11,0.3)]"
                        : "bg-[#161C20] border-white/[0.08] hover:border-white/25"
                    }`}
                  >
                    <p className="text-sm font-bold text-[#F2EDE4]">{ac.label}</p>
                    <p className="text-sm text-[#9AA6AC] mt-1">{ac.detail}</p>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-[#F2EDE4]">3. Perfil / humor do hóspede</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PERSONALITIES.map((p) => {
                const active = personality === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic("tap");
                      setPersonality(p.id);
                    }}
                    className={`text-left rounded-2xl p-4 border transition active:scale-[0.98] min-h-[72px] ${
                      active
                        ? "bg-amber-500/15 border-amber-500/60 shadow-[0_8px_24px_-12px_rgba(245,158,11,0.3)]"
                        : "bg-[#161C20] border-white/[0.08] hover:border-white/25"
                    }`}
                  >
                    <p className="text-sm font-bold text-[#F2EDE4]">{p.label}</p>
                    <p className="text-sm text-[#9AA6AC] mt-1">{p.detail}</p>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* 4. Velocidade do hóspede */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold text-[#F2EDE4]">4. Velocidade do hóspede</h2>
            <span className="text-sm text-[#9AA6AC]">
              Padrão recomendado no Nível {state.level}:{" "}
              <strong className="text-amber-300">
                {state.level <= 1 ? "Bem devagar" : state.level <= 3 ? "Devagar" : "Normal"}
              </strong>
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {GUEST_SPEEDS.map((sp) => {
              const active = guestSpeed === sp.id;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => handleSelectGuestSpeed(sp.id)}
                  className={`text-left rounded-2xl p-4 border transition active:scale-[0.98] min-h-[76px] ${
                    active
                      ? "bg-amber-500/15 border-amber-500/60 shadow-[0_8px_24px_-12px_rgba(245,158,11,0.3)]"
                      : "bg-[#161C20] border-white/[0.08] hover:border-white/25"
                  }`}
                >
                  <p className="text-sm font-bold text-[#F2EDE4]">{sp.label}</p>
                  <p className="text-sm text-[#9AA6AC] mt-1 leading-snug">{sp.detail}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Sticky/Thumb Start CTA */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => void startCall()}
            className="w-full sm:w-auto min-h-[56px] px-8 py-4 rounded-2xl bg-amber-500 text-slate-950 font-bold text-base flex items-center justify-center gap-3 hover:bg-amber-400 active:scale-[0.97] transition shadow-[0_12px_30px_-8px_rgba(245,158,11,0.4)]"
          >
            <PhoneCall className="w-5 h-5" />
            <span>Iniciar conversa com {guestPersona.name}</span>
          </button>
        </div>
      </div>
    );
  }

  // --- STAGE: ANALYZING (Skeleton loader instead of spinner) ---
  if (stage === "analyzing") {
    return (
      <div className="space-y-5 animate-page-enter">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-amber-400">
            Atendimento encerrado · {selectedScenarioMeta.shortTitle}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F2EDE4]">
            Analisando sua conversa...
          </h1>
          <p className="text-sm text-[#B7C2C7]">
            Avaliando fluência, clareza, cordialidade e conferindo as informações da Pousada Denada.
          </p>
        </div>
        <FeedbackSkeleton />
      </div>
    );
  }

  // --- STAGE: CONNECTING OR LIVE CALL ---
  if (stage === "connecting" || stage === "live") {
    return (
      <div className="space-y-4 animate-page-enter">
        {/* Guest Card + Live Telemetry Header + Quick Speed Toggle */}
        <div className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-4 sm:p-5 space-y-3 shadow-[0_12px_34px_-16px_rgba(0,0,0,0.75)]">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/12 border border-amber-400/30 flex items-center justify-center text-2xl shrink-0">
                <span role="img" aria-label={guestPersona.country}>
                  {guestPersona.flag}
                </span>
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-sm text-emerald-400 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>{stage === "connecting" ? "Chamando" : "Ao vivo"}</span>
                  <span className="text-[#9AA6AC]">·</span>
                  <span className="font-mono-num text-[#F2EDE4]">
                    {formatTimer(elapsedSeconds)}
                  </span>
                </div>
                <p className="font-display text-base sm:text-lg font-bold text-[#F2EDE4] truncate mt-0.5">
                  {guestPersona.name} · {guestPersona.country}
                </p>
                <p className="text-sm text-[#9AA6AC] truncate">
                  {selectedPersonalityMeta.label} · {selectedScenarioMeta.shortTitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic("tap");
                setShowSpeedPickerLive((v) => !v);
              }}
              aria-expanded={showSpeedPickerLive}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1E262C] border border-amber-400/35 text-sm font-semibold text-amber-200 flex items-center gap-1.5 shrink-0 hover:bg-[#253038] active:scale-[0.97] transition"
            >
              <Gauge className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{selectedSpeedMeta.label}</span>
              {showSpeedPickerLive ? (
                <ChevronUp className="w-4 h-4 text-[#9AA6AC]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#9AA6AC]" />
              )}
            </button>
          </div>

          {showSpeedPickerLive && (
            <div className="pt-2 border-t border-white/[0.08] space-y-2 animate-page-enter">
              <p className="text-sm font-medium text-[#B7C2C7]">
                Velocidade do hóspede (vale a partir da próxima fala):
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {GUEST_SPEEDS.map((sp) => {
                  const active = guestSpeed === sp.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => handleSelectGuestSpeed(sp.id)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-sm font-semibold transition active:scale-[0.97] ${
                        active
                          ? "bg-amber-500 text-slate-950 border-amber-400"
                          : "bg-[#11161A] text-[#E5E9EC] border-white/10 hover:border-white/25"
                      }`}
                    >
                      {sp.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {speedChangedNotice && (
            <p className="text-sm text-amber-300 font-medium">{speedChangedNotice}</p>
          )}
        </div>

        {/* Animated Reactive Orb + Always-Visible English Guest Caption */}
        <div className="rounded-3xl bg-[#13191D] border border-white/[0.08] p-5 sm:p-7 space-y-5 shadow-[0_16px_44px_-20px_rgba(0,0,0,0.85)]">
          <VoiceOrb
            mode={liveOrbMode}
            micLevel={micLevel}
            guestName={guestPersona.name}
          />

          {autoEndingNotice && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/35 px-4 py-3 text-center text-sm font-semibold text-emerald-200">
              Despedida concluída. Preparando seu feedback agora...
            </div>
          )}

          {/* Always-Visible English Guest Subtitle + Traduzir Button */}
          <div className="border-t border-white/[0.08] pt-4 space-y-3">
            <div className="rounded-2xl bg-[#1A2227] border border-white/10 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-amber-300">
                  Legenda do hóspede (inglês)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    lastGuestEntry && void handleTranslateLastGuest(lastGuestEntry.text)
                  }
                  disabled={!lastGuestEntry || translatingGuest}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#253038] border border-white/15 text-sm font-semibold text-[#F2EDE4] flex items-center gap-2 hover:bg-[#2E3C46] active:scale-[0.97] transition disabled:opacity-50"
                >
                  <Languages className="w-4 h-4 text-amber-400" />
                  <span>{activeTranslation ? "Ocultar tradução" : "Traduzir"}</span>
                </button>
              </div>

              <p className="text-base sm:text-lg font-medium text-[#F2EDE4] leading-relaxed">
                {lastGuestEntry
                  ? lastGuestEntry.text
                  : stage === "connecting"
                    ? "Conectando áudio com o hóspede..."
                    : "Aguardando o hóspede falar..."}
              </p>

              {translatingGuest && (
                <BlockSkeleton lines={1} label="Traduzindo fala do hóspede..." />
              )}

              {!translatingGuest && activeTranslation && (
                <div className="rounded-xl bg-[#11161A] border border-amber-400/25 px-3.5 py-2.5 text-sm sm:text-base text-amber-200 leading-relaxed">
                  <strong className="text-amber-300">Em português:</strong>{" "}
                  {activeTranslation}
                </div>
              )}
            </div>

            {/* Latest Receptionist Speech + Optional Full History Toggle */}
            {lastUserEntry && (
              <div className="rounded-xl bg-amber-500/12 border border-amber-500/25 px-4 py-2.5 text-sm text-[#F2EDE4]">
                <span className="font-semibold text-amber-300">Você disse: </span>
                <span>{lastUserEntry.text}</span>
              </div>
            )}

            {transcript.length > 2 && (
              <div>
                <button
                  type="button"
                  onClick={() => setShowHistory((v) => !v)}
                  className="min-h-[44px] text-sm font-medium text-[#9AA6AC] hover:text-[#F2EDE4] flex items-center gap-1.5"
                >
                  {showHistory ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                  <span>
                    {showHistory
                      ? "Ocultar falas anteriores"
                      : `Ver falas anteriores (${transcript.length})`}
                  </span>
                </button>

                {showHistory && (
                  <div className="mt-2 max-h-44 overflow-y-auto space-y-2 pr-1">
                    {transcript.map((item, idx) => (
                      <div
                        key={`${item.timestamp}-${idx}`}
                        className="rounded-xl bg-[#11161A] border border-white/[0.06] px-3.5 py-2 text-sm text-[#D2DBE0]"
                      >
                        <strong
                          className={
                            item.role === "user" ? "text-amber-300" : "text-white"
                          }
                        >
                          {item.role === "user" ? "Você: " : `${guestPersona.name}: `}
                        </strong>
                        {item.text}
                      </div>
                    ))}
                    <div ref={transcriptEndRef} />
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Always-Visible Large Speed & Comprehension Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleRequestRepeatSlower}
            disabled={stage === "connecting" || !lastGuestEntry}
            className="min-h-[56px] px-4 py-3 rounded-2xl bg-[#1A242B] border border-amber-400/45 text-[#F2EDE4] font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 hover:bg-[#223039] active:scale-[0.97] transition disabled:opacity-50 shadow-[0_8px_24px_-12px_rgba(245,158,11,0.28)]"
          >
            <Rewind className="w-5 h-5 text-amber-400 shrink-0" />
            <span>Repetir mais devagar</span>
          </button>

          <button
            type="button"
            onClick={() =>
              lastGuestEntry && void handleReplayLastGuestTts(lastGuestEntry.text)
            }
            disabled={!lastGuestEntry || replayingGuestAudio}
            className="min-h-[56px] px-4 py-3 rounded-2xl bg-[#1A242B] border border-white/15 text-[#F2EDE4] font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 hover:bg-[#223039] active:scale-[0.97] transition disabled:opacity-50"
          >
            <Volume2
              className={`w-5 h-5 shrink-0 ${
                replayingGuestAudio ? "text-emerald-400 animate-pulse" : "text-amber-400"
              }`}
            />
            <span>
              {replayingGuestAudio ? "Tocando a 0,75x..." : "Ouvir de novo (0,75x)"}
            </span>
          </button>
        </div>

        {/* Stuck / Help Hint Card */}
        {loadingHint ? (
          <BlockSkeleton lines={2} label="Preparando sugestão de resposta em inglês..." />
        ) : (
          helpHint && (
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/40 p-4 sm:p-5 space-y-2.5 animate-page-enter">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-amber-300 flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 shrink-0" />
                  <span>Sugestão para responder agora</span>
                </span>
                <button
                  type="button"
                  onClick={() => setHelpHint(null)}
                  className="min-h-[36px] px-2 text-sm text-[#B7C2C7] hover:text-white"
                >
                  Fechar
                </button>
              </div>
              <p className="text-sm text-[#D6DEE2] leading-relaxed">{helpHint.ptHint}</p>
              <p className="text-base sm:text-lg font-bold text-[#F2EDE4] leading-snug">
                &ldquo;{helpHint.suggestedEnglish}&rdquo;
              </p>
            </div>
          )
        )}

        {/* Thumb-Zone Call Controls */}
        <div className="grid grid-cols-3 gap-3 pt-1">
          <button
            type="button"
            onClick={toggleMute}
            disabled={stage === "connecting"}
            className={`min-h-[58px] rounded-2xl border font-semibold text-sm flex flex-col sm:flex-row items-center justify-center gap-1.5 px-3 py-2 active:scale-[0.97] transition disabled:opacity-50 ${
              muted
                ? "bg-rose-500/20 border-rose-500/40 text-rose-200"
                : "bg-[#161C20] border-white/15 text-[#F2EDE4] hover:bg-[#1E262C]"
            }`}
          >
            {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5 text-emerald-400" />}
            <span>{muted ? "Ativar som" : "Mutar"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic("tap");
              void requestHelpHint();
            }}
            disabled={loadingHint || stage === "connecting"}
            className="min-h-[58px] rounded-2xl bg-[#161C20] border border-amber-500/45 text-amber-300 font-semibold text-sm flex flex-col sm:flex-row items-center justify-center gap-1.5 px-2.5 py-2 hover:bg-amber-500/10 active:scale-[0.97] transition disabled:opacity-60 text-center leading-tight"
          >
            <HelpCircle className="w-5 h-5 shrink-0" />
            <span>Preciso de ajuda</span>
          </button>

          <button
            type="button"
            onClick={() => void endCallAndAnalyze()}
            className="min-h-[58px] rounded-2xl bg-rose-600 text-white font-bold text-sm flex flex-col sm:flex-row items-center justify-center gap-1.5 px-3 py-2 hover:bg-rose-500 active:scale-[0.97] transition"
          >
            <PhoneOff className="w-5 h-5" />
            <span>Encerrar</span>
          </button>
        </div>
      </div>
    );
  }

  // --- STAGE: FEEDBACK ---
  const avgScore = feedback
    ? (feedback.fluencyScore + feedback.clarityScore + feedback.warmthScore) / 3
    : 0;
  const fallbackEncouragement =
    avgScore >= 4
      ? `Excelente atendimento com ${guestPersona.name}! Você acolheu com naturalidade e passou segurança na recepção.`
      : "Ótima prática! Cada conversa real deixa seu inglês mais solto para atender na Pousada Denada.";

  return (
    <div className="space-y-6 animate-page-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm text-amber-400 font-semibold">
            Feedback da conversa · {selectedScenarioMeta.shortTitle}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F2EDE4] mt-1">
            Resultado do Atendimento
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void startCall()}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#1C2328] border border-white/15 text-sm font-semibold text-[#F2EDE4] flex items-center gap-2 hover:bg-[#242D34] active:scale-[0.97] transition"
          >
            <RotateCcw className="w-4 h-4 text-amber-400" />
            <span>Repetir este cenário</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic("tap");
              setStage("setup");
            }}
            className="min-h-[48px] px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm hover:bg-amber-400 active:scale-[0.97] transition"
          >
            Nova conversa
          </button>
        </div>
      </div>

      {leveledUpTo && (
        <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/40 p-4 text-sm sm:text-base text-emerald-200 font-semibold">
          Parabéns! Suas notas recentes subiram você automaticamente para o Nível {leveledUpTo} de 5!
        </div>
      )}

      {feedback && (
        <>
          {/* Top Encouragement Banner */}
          <div className="rounded-2xl bg-gradient-to-br from-amber-500/14 via-[#161C20] to-[#161C20] border border-amber-400/30 p-5 shadow-[0_12px_36px_-18px_rgba(245,158,11,0.35)]">
            <p className="text-sm font-semibold text-amber-300">
              {guestPersona.flag} Atendimento para {guestPersona.name}
            </p>
            <p className="font-display text-lg sm:text-xl font-semibold text-[#F2EDE4] mt-1.5 leading-snug">
              {feedback.encouragementPt || fallbackEncouragement}
            </p>
          </div>

          {/* 3 Animated Circular Score Rings */}
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <ScoreRing label="Fluência" score={feedback.fluencyScore} />
            <ScoreRing label="Clareza" score={feedback.clarityScore} />
            <ScoreRing label="Cordialidade" score={feedback.warmthScore} />
          </div>

          {feedback.pousadaAccuracyPt && (
            <div
              className={`rounded-2xl p-4 sm:p-5 border space-y-1.5 ${
                feedback.pousadaInfoAccurate
                  ? "bg-emerald-500/10 border-emerald-500/30"
                  : "bg-amber-500/10 border-amber-500/35"
              }`}
            >
              <p
                className={`text-sm font-bold ${
                  feedback.pousadaInfoAccurate ? "text-emerald-300" : "text-amber-300"
                }`}
              >
                {feedback.pousadaInfoAccurate
                  ? "Dados da Pousada Denada conferidos ✓"
                  : "Atenção aos dados oficiais da Pousada Denada"}
              </p>
              <p className="text-sm sm:text-base text-[#E5E9EC] leading-relaxed">
                {feedback.pousadaAccuracyPt}
              </p>
            </div>
          )}

          <div className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-5 shadow-[0_10px_30px_-16px_rgba(0,0,0,0.65)]">
            <h2 className="text-base font-bold text-[#F2EDE4]">Resumo geral</h2>
            <p className="text-sm sm:text-base text-[#C7D0D4] mt-2 leading-relaxed">
              {feedback.summaryPt}
            </p>
          </div>

          {/* Bulk Save Action Header + Side-by-Side Diff Cards */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#F2EDE4]">
                Ajustes e forma natural ({feedback.errors.length})
              </h2>

              {(feedback.errors.length > 0 || feedback.hospitalityUpgrades.length > 0) && (
                <button
                  type="button"
                  onClick={handleSaveAllToSrs}
                  disabled={allFeedbackSaved}
                  className={`min-h-[46px] px-4 py-2 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition active:scale-[0.97] ${
                    allFeedbackSaved
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                      : "bg-amber-500 text-slate-950 hover:bg-amber-400"
                  }`}
                >
                  {allFeedbackSaved ? (
                    <BookmarkCheck className="w-4 h-4" />
                  ) : (
                    <BookmarkPlus className="w-4 h-4" />
                  )}
                  <span>
                    {allFeedbackSaved ? "Todas salvas no SRS" : "Salvar todas no SRS"}
                  </span>
                </button>
              )}
            </div>

            <div className="space-y-4">
              {feedback.errors.map((err, i) => {
                const key = `err-${i}`;
                const isSaved = !!savedKeys[key];
                const diff = computeWordHighlights(err.userSaid, err.corrected);

                return (
                  <div
                    key={key}
                    className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-4 sm:p-5 space-y-3.5 shadow-[0_10px_30px_-16px_rgba(0,0,0,0.65)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#9AA6AC]">
                        {err.errorCategory}
                      </span>

                      {err.possibleAsrGlitch && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/12 border border-sky-400/30 px-2.5 py-1 text-sm font-medium text-sky-200">
                          <AlertCircle className="w-4 h-4 text-sky-300 shrink-0" />
                          <span>Pode ter sido o reconhecimento de voz</span>
                        </span>
                      )}
                    </div>

                    {/* Side-by-side "Você disse" x "Forma natural" */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="rounded-xl bg-[#11161A] border border-white/[0.06] p-3.5 space-y-1">
                        <p className="text-sm font-semibold text-rose-300">Você disse</p>
                        <p className="text-sm sm:text-base leading-relaxed text-[#D6DEE2]">
                          {diff.userParts.map((part, pIdx) => (
                            <React.Fragment key={pIdx}>
                              <span
                                className={
                                  part.changed
                                    ? "bg-rose-500/20 text-rose-200 px-1 rounded underline decoration-rose-400/70"
                                    : ""
                                }
                              >
                                {part.word}
                              </span>
                              {pIdx < diff.userParts.length - 1 ? " " : ""}
                            </React.Fragment>
                          ))}
                        </p>
                      </div>

                      <div className="rounded-xl bg-emerald-950/20 border border-emerald-500/25 p-3.5 space-y-1">
                        <p className="text-sm font-semibold text-emerald-300">Forma natural</p>
                        <p className="text-sm sm:text-base font-semibold leading-relaxed text-[#F2EDE4]">
                          {diff.correctedParts.map((part, pIdx) => (
                            <React.Fragment key={pIdx}>
                              <span
                                className={
                                  part.addedOrFixed
                                    ? "bg-emerald-500/25 text-emerald-200 px-1 rounded"
                                    : ""
                                }
                              >
                                {part.word}
                              </span>
                              {pIdx < diff.correctedParts.length - 1 ? " " : ""}
                            </React.Fragment>
                          ))}
                        </p>
                      </div>
                    </div>

                    <p className="text-sm text-[#C7D0D4] leading-relaxed">
                      {err.explanationPt}
                    </p>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handlePlayPhrase(`${key}-n`, err.corrected, 1)}
                        disabled={playingAudioKey !== null}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1F272D] text-sm font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] active:scale-[0.97] transition disabled:opacity-50"
                      >
                        <Volume2 className="w-4 h-4 text-amber-400" />
                        <span>Ouvir</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handlePlayPhrase(`${key}-s`, err.corrected, 0.7)}
                        disabled={playingAudioKey !== null}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1F272D] text-sm font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] active:scale-[0.97] transition disabled:opacity-50"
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
                        className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 active:scale-[0.97] transition ${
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
            <h2 className="text-lg font-bold text-[#F2EDE4]">
              Frases mais educadas para hotelaria
            </h2>
            <div className="space-y-3">
              {feedback.hospitalityUpgrades.map((up, i) => {
                const key = `up-${i}`;
                const isSaved = !!savedKeys[key];
                return (
                  <div
                    key={key}
                    className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-4 sm:p-5 space-y-2.5 shadow-[0_10px_30px_-16px_rgba(0,0,0,0.65)]"
                  >
                    <p className="text-sm text-[#9AA6AC]">{up.ptPrompt}</p>
                    <p className="text-base sm:text-lg font-bold text-[#F2EDE4]">
                      {up.naturalPhrase}
                    </p>
                    <p className="text-sm text-[#C7D0D4] leading-relaxed">{up.contextPt}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handlePlayPhrase(`${key}-n`, up.naturalPhrase, 1)}
                        disabled={playingAudioKey !== null}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1F272D] text-sm font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] active:scale-[0.97] transition disabled:opacity-50"
                      >
                        <Volume2 className="w-4 h-4 text-amber-400" />
                        <span>Ouvir</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handlePlayPhrase(`${key}-s`, up.naturalPhrase, 0.7)}
                        disabled={playingAudioKey !== null}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1F272D] text-sm font-semibold text-[#F2EDE4] flex items-center gap-1.5 hover:bg-[#273138] active:scale-[0.97] transition disabled:opacity-50"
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
                        className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 active:scale-[0.97] transition ${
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

          {/* Transcript Review */}
          {transcript.length > 0 && (
            <section className="rounded-2xl bg-[#161C20] border border-white/[0.08] p-4 sm:p-5 space-y-3">
              <h2 className="text-base font-bold text-[#F2EDE4]">Transcrição completa</h2>
              <div className="space-y-2 text-sm sm:text-base">
                {transcript.map((item, idx) => (
                  <p key={idx} className="text-[#C7D0D4] leading-relaxed">
                    <strong className={item.role === "user" ? "text-amber-300" : "text-white"}>
                      {item.role === "user" ? "Você: " : `${guestPersona.name}: `}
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
