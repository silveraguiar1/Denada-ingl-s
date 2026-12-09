// Audio utilities for Android Chrome & Desktop:
// - Mic permission diagnostics in Portuguese
// - 16kHz PCM resampling & streaming + 24kHz gapless playback for Gemini Live API
// - MediaRecorder voice capture for Shadowing, SRS & "Como eu digo...?"
// - Gemini TTS WAV playback with memory cache and speed control (0.75x / 1x)

import { postJsonApi } from "./api";

export function formatMicErrorPt(err: unknown): string {
  const name = err instanceof DOMException ? err.name : "";
  const msg = err instanceof Error ? err.message : String(err);

  if (name === "NotAllowedError" || name === "PermissionDeniedError" || msg.includes("Permission")) {
    return "Permissão de microfone bloqueada. Toque no ícone de cadeado na barra do navegador e permita o uso do microfone.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "Nenhum microfone encontrado neste aparelho. Conecte um fone ou verifique o microfone do celular.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "O microfone está sendo usado por outro aplicativo. Feche outros apps de chamada e tente novamente.";
  }
  if (name === "OverconstrainedError") {
    return "Não foi possível configurar o microfone com os ajustes atuais. Tente novamente.";
  }
  return "Não foi possível acessar o microfone. Verifique as permissões do Chrome e tente de novo.";
}

export async function checkMicPermissionState(): Promise<"granted" | "denied" | "prompt" | "unknown"> {
  try {
    if (!navigator.permissions || !navigator.permissions.query) return "unknown";
    const status = await navigator.permissions.query({ name: "microphone" as PermissionName });
    return status.state;
  } catch {
    return "unknown";
  }
}

function floatTo16BitPCMBase64(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function downsampleBuffer(buffer: Float32Array, inputRate: number, outputRate = 16000): Float32Array {
  if (inputRate === outputRate) return buffer;
  const ratio = inputRate / outputRate;
  const newLength = Math.round(buffer.length / ratio);
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
      accum += buffer[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

export class LiveAudioEngine {
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private nextStartTime = 0;
  private activeSources = new Set<AudioBufferSourceNode>();
  private muted = false;

  async start(callbacks: {
    onAudioChunk: (base64Pcm16k: string, rmsLevel: number) => void;
  }): Promise<void> {
    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
    });

    // Separate contexts: input captures mic (resampled to 16kHz), output plays 24kHz Gemini audio
    this.inputCtx = new AudioContext();
    if (this.inputCtx.state === "suspended") {
      await this.inputCtx.resume();
    }

    this.outputCtx = new AudioContext({ sampleRate: 24000 });
    if (this.outputCtx.state === "suspended") {
      await this.outputCtx.resume();
    }
    this.nextStartTime = this.outputCtx.currentTime;

    this.sourceNode = this.inputCtx.createMediaStreamSource(this.mediaStream);
    this.processor = this.inputCtx.createScriptProcessor(4096, 1, 1);

    const nativeRate = this.inputCtx.sampleRate;
    this.processor.onaudioprocess = (event) => {
      if (this.muted) {
        callbacks.onAudioChunk("", 0);
        return;
      }
      const inputData = event.inputBuffer.getChannelData(0);
      let sumSquares = 0;
      for (let i = 0; i < inputData.length; i++) {
        sumSquares += inputData[i] * inputData[i];
      }
      const rms = Math.sqrt(sumSquares / inputData.length);
      const resampled = downsampleBuffer(inputData, nativeRate, 16000);
      const base64 = floatTo16BitPCMBase64(resampled);
      callbacks.onAudioChunk(base64, rms);
    };

    // Route through zero-gain node so mic doesn't echo back through speakers
    const silentGain = this.inputCtx.createGain();
    silentGain.gain.value = 0;
    this.sourceNode.connect(this.processor);
    this.processor.connect(silentGain);
    silentGain.connect(this.inputCtx.destination);
  }

  setMuted(mute: boolean): void {
    this.muted = mute;
  }

  playPcm24kChunk(base64Pcm: string): void {
    if (!this.outputCtx) return;
    if (this.outputCtx.state === "suspended") {
      void this.outputCtx.resume();
    }

    const binary = atob(base64Pcm);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    const sampleCount = Math.floor(bytes.length / 2);
    const float32 = new Float32Array(sampleCount);
    const view = new DataView(bytes.buffer);
    for (let i = 0; i < sampleCount; i++) {
      float32[i] = view.getInt16(i * 2, true) / 32768;
    }

    const audioBuffer = this.outputCtx.createBuffer(1, sampleCount, 24000);
    audioBuffer.copyToChannel(float32, 0);

    const source = this.outputCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.outputCtx.destination);

    const now = this.outputCtx.currentTime;
    if (this.nextStartTime < now) {
      this.nextStartTime = now + 0.02;
    }
    source.start(this.nextStartTime);
    this.nextStartTime += audioBuffer.duration;

    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
    };
  }

  isOutputPlaying(): boolean {
    if (!this.outputCtx) return false;
    return this.activeSources.size > 0 || this.nextStartTime > this.outputCtx.currentTime + 0.05;
  }

  clearPlaybackQueue(): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // ignore already stopped
      }
    }
    this.activeSources.clear();
    if (this.outputCtx) {
      this.nextStartTime = this.outputCtx.currentTime;
    }
  }

  stop(): void {
    this.clearPlaybackQueue();
    try {
      this.processor?.disconnect();
      this.sourceNode?.disconnect();
      this.mediaStream?.getTracks().forEach((t) => t.stop());
      void this.inputCtx?.close();
      void this.outputCtx?.close();
    } catch {
      // ignore cleanup errors
    }
    this.processor = null;
    this.sourceNode = null;
    this.mediaStream = null;
    this.inputCtx = null;
    this.outputCtx = null;
  }
}

export class VoiceClipRecorder {
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private stream: MediaStream | null = null;
  private mimeType = "audio/webm";

  async start(): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
      },
    });

    const preferredTypes = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
    this.mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || "";

    this.chunks = [];
    this.recorder = this.mimeType
      ? new MediaRecorder(this.stream, { mimeType: this.mimeType })
      : new MediaRecorder(this.stream);

    this.recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        this.chunks.push(e.data);
      }
    };
    this.recorder.start(200);
  }

  async stop(): Promise<{ audioBase64: string; mimeType: string }> {
    const rec = this.recorder;
    if (!rec) {
      throw new Error("Gravação não iniciada.");
    }

    const blob = await new Promise<Blob>((resolve) => {
      rec.onstop = () => {
        resolve(new Blob(this.chunks, { type: rec.mimeType || this.mimeType || "audio/webm" }));
      };
      rec.stop();
    });

    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.recorder = null;

    const arrayBuffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const cleanMime = (blob.type || "audio/webm").split(";")[0];
    return {
      audioBase64: btoa(binary),
      mimeType: cleanMime,
    };
  }

  cancel(): void {
    try {
      if (this.recorder && this.recorder.state !== "inactive") {
        this.recorder.stop();
      }
    } catch {
      // ignore
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.recorder = null;
  }
}

// In-memory TTS cache to avoid redundant server calls on replays
const ttsAudioCache = new Map<string, string>();
let activeAudioEl: HTMLAudioElement | null = null;

export function stopTTSPlayback(): void {
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export async function playGeminiTTS(
  text: string,
  options?: { rate?: number; voiceName?: string; style?: string }
): Promise<{ usedFallback: boolean }> {
  stopTTSPlayback();
  const rate = options?.rate ?? 1;
  const voiceName = options?.voiceName ?? "Kore";
  const cacheKey = `${voiceName}::${text.trim()}`;

  let base64Wav = ttsAudioCache.get(cacheKey);
  if (!base64Wav) {
    try {
      const data = await postJsonApi<{ audioBase64: string }>("/api/gemini/tts", {
        text,
        voiceName,
        style: options?.style || "Warm, clear native hospitality English speaker",
      });
      base64Wav = data.audioBase64;
      ttsAudioCache.set(cacheKey, base64Wav);
    } catch (err) {
      const isOffline = typeof navigator !== "undefined" && !navigator.onLine;
      if (isOffline && typeof window !== "undefined" && "speechSynthesis" in window) {
        await new Promise<void>((resolve) => {
          const utt = new SpeechSynthesisUtterance(text);
          utt.lang = "en-US";
          utt.rate = rate;
          utt.onend = () => resolve();
          utt.onerror = () => resolve();
          window.speechSynthesis.speak(utt);
        });
        return { usedFallback: true };
      }
      throw err instanceof Error ? err : new Error("Erro ao gerar áudio em inglês.");
    }
  }

  await new Promise<void>((resolve, reject) => {
    const audio = new Audio(`data:audio/wav;base64,${base64Wav}`);
    const pitchAudio = audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    pitchAudio.preservesPitch = true;
    pitchAudio.mozPreservesPitch = true;
    pitchAudio.webkitPreservesPitch = true;
    audio.playbackRate = rate;
    activeAudioEl = audio;
    audio.onended = () => {
      if (activeAudioEl === audio) activeAudioEl = null;
      resolve();
    };
    audio.onerror = () => {
      if (activeAudioEl === audio) activeAudioEl = null;
      reject(new Error("Não foi possível reproduzir o áudio."));
    };
    void audio.play().catch(reject);
  });

  return { usedFallback: false };
}
