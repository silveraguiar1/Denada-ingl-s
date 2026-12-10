// Navegador puro (Web Speech API + Web Audio API) — ZERO chamadas Gemini no módulo Palavras

let sharedToneCtx: AudioContext | null = null;

function getToneAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedToneCtx || sharedToneCtx.state === "closed") {
    sharedToneCtx = new Ctor();
  }
  if (sharedToneCtx.state === "suspended") {
    void sharedToneCtx.resume().catch(() => {});
  }
  return sharedToneCtx;
}

export function playFeedbackTone(kind: "correct" | "wrong" | "complete"): void {
  try {
    const ctx = getToneAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const scheduleNote = (freq: number, startOffset: number, dur: number, gainVal: number, type: OscillatorType = "triangle") => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + dur + 0.02);
    };

    if (kind === "correct") {
      scheduleNote(523.25, 0, 0.12, 0.14, "triangle"); // C5
      scheduleNote(659.25, 0.09, 0.18, 0.16, "triangle"); // E5
    } else if (kind === "complete") {
      scheduleNote(523.25, 0, 0.12, 0.14, "triangle"); // C5
      scheduleNote(659.25, 0.1, 0.12, 0.15, "triangle"); // E5
      scheduleNote(783.99, 0.2, 0.26, 0.17, "triangle"); // G5
    } else {
      scheduleNote(240, 0, 0.14, 0.12, "sine");
      scheduleNote(195, 0.11, 0.18, 0.12, "sine");
    }
  } catch {
    // ignore Web Audio errors on restricted devices
  }
}

export function isBrowserTtsSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function stopBrowserTts(): void {
  try {
    if (isBrowserTtsSupported()) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore
  }
}

function pickEnglishVoice(): SpeechSynthesisVoice | null {
  if (!isBrowserTtsSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  return (
    voices.find((v) => v.lang.toLowerCase() === "en-us" && !v.localService) ||
    voices.find((v) => v.lang.toLowerCase() === "en-us") ||
    voices.find((v) => v.lang.toLowerCase().startsWith("en-")) ||
    null
  );
}

export function speakBrowserEnglish(
  text: string,
  rate: 1 | 0.7 = 1,
  onDone?: () => void
): boolean {
  if (!isBrowserTtsSupported() || !text.trim()) {
    onDone?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = rate;
    utterance.pitch = 1;

    const voice = pickEnglishVoice();
    if (voice) {
      utterance.voice = voice;
    }

    let finished = false;
    const finishOnce = () => {
      if (finished) return;
      finished = true;
      onDone?.();
    };

    utterance.onend = finishOnce;
    utterance.onerror = finishOnce;
    window.speechSynthesis.speak(utterance);

    // Failsafe timeout in case browser speechSynthesis stalls without firing onend
    const maxMs = Math.max(2500, Math.round((text.length * 110) / rate) + 1500);
    window.setTimeout(finishOnce, maxMs);
    return true;
  } catch {
    onDone?.();
    return false;
  }
}

interface BrowserSpeechRecognitionEvent {
  results: ArrayLike<ArrayLike<{ transcript: string; confidence?: number }>>;
}

interface BrowserSpeechRecognitionErrorEvent {
  error?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

function getSpeechRecognitionCtor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isBrowserSpeechRecSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function normalizeEnglishAnswer(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/['’]/g, "'")
    .replace(/[^a-z0-9'\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isMatchingSpokenOrTyped(userInput: string, target: string): boolean {
  const normUser = normalizeEnglishAnswer(userInput);
  const normTarget = normalizeEnglishAnswer(target);
  if (!normUser || !normTarget) return false;
  if (normUser === normTarget) return true;

  // Accept verb without leading "to " (e.g., target "to swim", user says/types "swim")
  if (normTarget.startsWith("to ") && normUser === normTarget.slice(3)) {
    return true;
  }
  // Accept minor punctuation/hyphens collapsed (e.g. "check in" vs "check-in")
  const flatUser = normUser.replace(/-/g, " ").replace(/\s+/g, " ").trim();
  const flatTarget = normTarget.replace(/-/g, " ").replace(/\s+/g, " ").trim();
  if (flatUser === flatTarget) return true;
  if (flatTarget.startsWith("to ") && flatUser === flatTarget.slice(3)) return true;

  // For full spoken sentences, accept >= 75% word overlap
  const targetWords = flatTarget.split(" ").filter(Boolean);
  if (targetWords.length >= 3) {
    const userWords = new Set(flatUser.split(" ").filter(Boolean));
    const matches = targetWords.filter((w) => userWords.has(w)).length;
    if (matches / targetWords.length >= 0.75) return true;
  }

  // Or if target word appears inside short spoken phrase
  if (targetWords.length <= 2 && flatUser.includes(flatTarget)) {
    return true;
  }

  return false;
}

export function startBrowserSpeechRecognition(callbacks: {
  onResult: (transcript: string) => void;
  onError: (messagePt: string) => void;
  onEnd: () => void;
}): (() => void) | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    callbacks.onError(
      "Seu navegador não suporta reconhecimento de voz aqui. Use 'Não posso falar agora' para continuar."
    );
    callbacks.onEnd();
    return null;
  }

  try {
    const rec = new Ctor();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 3;
    rec.continuous = false;

    let gotResult = false;
    rec.onresult = (event) => {
      gotResult = true;
      const first = event.results?.[0]?.[0]?.transcript || "";
      callbacks.onResult(first);
    };
    rec.onerror = (ev) => {
      const code = ev?.error || "";
      if (code === "not-allowed" || code === "service-not-allowed") {
        callbacks.onError(
          "Permissão de microfone bloqueada. Você pode liberar ou tocar em 'Não posso falar agora'."
        );
      } else if (code === "no-speech") {
        callbacks.onError("Não detectamos sua voz. Tente falar mais perto ou toque em 'Não posso falar agora'.");
      } else if (code !== "aborted") {
        callbacks.onError("Falha ao captar a fala. Tente novamente ou use 'Não posso falar agora'.");
      }
    };
    rec.onend = () => {
      if (!gotResult) {
        // onError may already have fired or user stopped silently
      }
      callbacks.onEnd();
    };

    rec.start();
    return () => {
      try {
        rec.stop();
      } catch {
        // ignore stop errors
      }
    };
  } catch {
    callbacks.onError("Não foi possível iniciar o microfone neste aparelho.");
    callbacks.onEnd();
    return null;
  }
}
