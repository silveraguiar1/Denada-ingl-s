import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  Type,
} from "@google/genai";
import { POUSADA_KNOWLEDGE_PROMPT } from "../../src/data/pousadaKnowledge.js";

// Free-tier Gemini API models only (never use paid-only models or Google Search tool in Live API)
export const FREE_TEXT_MODEL = "gemini-4-hydrogen";
export const FREE_TRANSCRIBE_MODEL = "gemini-3.5-transcribe";
export const FREE_TTS_MODEL = "gemini-3.8-flash-lite-tts";
export const FREE_LIVE_MODEL = "gemini-4-live";

const MAX_AUDIO_BASE64_LENGTH = 12 * 1024 * 1024;
const ALLOWED_AUDIO_MIME_TYPES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/ogg",
  "audio/wav",
  "audio/mpeg",
  "audio/mp3",
]);

function getGeminiApiKey(): string {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    throw new Error(
      "GEMINI_API_KEY_MISSING: Chave GEMINI_API_KEY não configurada nas variáveis de ambiente."
    );
  }
  return key;
}

let cachedClients: {
  key: string;
  ai: GoogleGenAI;
  ttsAi: GoogleGenAI;
  ephemeralAi: GoogleGenAI;
} | null = null;

function getClients() {
  const key = getGeminiApiKey();
  if (cachedClients && cachedClients.key === key) {
    return cachedClients;
  }

  const headers = { "User-Agent": "aistudio-build" };
  cachedClients = {
    key,
    ai: new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers },
    }),
    ttsAi: new GoogleGenAI({
      apiKey: key,
      apiVersion: "v1beta",
      httpOptions: { headers },
    }),
    ephemeralAi: new GoogleGenAI({
      apiKey: key,
      apiVersion: "v1alpha",
      httpOptions: { headers },
    }),
  };
  return cachedClients;
}

export class ApiValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export async function parseJsonBody<T extends Record<string, unknown>>(
  request: Request
): Promise<T> {
  try {
    const body = (await request.json()) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new ApiValidationError("Formato JSON inválido na requisição.", 400);
    }
    return body as T;
  } catch (err) {
    if (err instanceof ApiValidationError) throw err;
    throw new ApiValidationError("Corpo da requisição JSON inválido.", 400);
  }
}

export function formatGeminiError(err: unknown): { status: number; message: string } {
  if (err instanceof ApiValidationError) {
    return { status: err.status, message: err.message };
  }
  const raw = err instanceof Error ? err.message : String(err);
  if (
    raw.includes("GEMINI_API_KEY") ||
    raw.includes("API_KEY_INVALID") ||
    raw.includes("PERMISSION_DENIED") ||
    raw.includes("403")
  ) {
    return {
      status: 403,
      message:
        "Chave da API Gemini inválida ou não configurada. Configure a variável GEMINI_API_KEY na Vercel.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message:
        "Limite temporário do nível gratuito da API Gemini atingido. Aguarde alguns segundos e tente novamente.",
    };
  }
  if (raw.includes("NOT_FOUND") || raw.includes("404")) {
    return {
      status: 404,
      message:
        "Modelo ou recurso da API Gemini não encontrado. Verifique se os modelos gratuitos estão habilitados na sua chave.",
    };
  }
  return {
    status: 500,
    message:
      "Erro ao comunicar com o serviço de IA. Verifique sua conexão e tente novamente.",
  };
}

export function handleRouteError(context: string, err: unknown): Response {
  console.error(`${context} error:`, err instanceof Error ? err.message : String(err));
  const formatted = formatGeminiError(err);
  return jsonResponse({ error: formatted.message }, formatted.status);
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function sanitizeAudioInput(
  audioBase64: unknown,
  mimeType: unknown
): { audioBase64: string; mimeType: string } {
  if (typeof audioBase64 !== "string" || !audioBase64.trim()) {
    throw new ApiValidationError("Áudio obrigatório para transcrição.", 400);
  }
  const cleaned = audioBase64.trim();
  if (cleaned.length > MAX_AUDIO_BASE64_LENGTH) {
    throw new ApiValidationError("O áudio enviado é muito grande. Grave um trecho mais curto.", 413);
  }
  const rawMime = typeof mimeType === "string" ? mimeType.split(";")[0].trim().toLowerCase() : "audio/webm";
  const safeMime = ALLOWED_AUDIO_MIME_TYPES.has(rawMime) ? rawMime : "audio/webm";
  return { audioBase64: cleaned, mimeType: safeMime };
}

export const SCENARIO_PROMPTS: Record<string, { title: string; context: string }> = {
  first_night: {
    title: "Primeira noite na Pousada Denada",
    context:
      "It is your first evening at Pousada Denada in Barra Grande, Bahia. Greet Silvestre at reception and ask: (1) what time breakfast is served tomorrow, (2) what the Wi-Fi network and password are, and (3) whether you can use the swimming pool late at night.",
  },
  pool_towels_drinks: {
    title: "Toalha e bebida na piscina",
    context:
      "You are heading to the swimming pool with a few beers you bought at a supermarket. Ask Silvestre for two pool towels and mention you are bringing your own beers to the pool area. React naturally when he explains the R$ 4.00 towel cleaning fee and the rule about drinks by the pool.",
  },
  portable_speaker: {
    title: "Caixinha de som na piscina",
    context:
      "You are relaxing by the pool playing music on your portable Bluetooth speaker. When Silvestre approaches and politely asks you to turn it off, respond naturally (maybe slightly surprised at first, then understanding the quiet/nature rule).",
  },
  cold_shower_night: {
    title: "Chuveiro frio às 22h",
    context:
      "It is 10:00 PM and the electric shower heater in your room just stopped working, so the water is cold. You come to reception/message Silvestre upset and asking for someone to fix it tonight. Expect him to apologize, explain maintenance works 8:00 AM to 5:00 PM, and log it as priority for tomorrow morning.",
  },
  power_outage: {
    title: "Falta de energia",
    context:
      "A local neighborhood power outage just happened at night in Barra Grande and you are startled/worried about being in the dark in your room. Talk to Silvestre asking what is happening and what to do.",
  },
  boat_tour: {
    title: "Passeio de lancha em Barra Grande",
    context:
      "You want to book a boat tour in Barra Grande tomorrow. Ask Silvestre if the pousada organizes boat tours, who operates them, how much it costs, and what time the boat leaves. See if he recommends Dia Feliz Turismo, clarifies they are an independent partner, sends their WhatsApp (+55 73 8171-3279), and avoids guessing prices he doesn't know.",
  },
  checkout_eve: {
    title: "Véspera do check-out (saída às 6h)",
    context:
      "Tomorrow is your last day and your flight forces you to leave the pousada very early at 6:00 AM (before breakfast). You had dinner at the pousada restaurant tonight. Talk to Silvestre to confirm your departure time, ask when to pay your restaurant bill, and ask how to get to the pier/bus with your bags (taxi or jardineira).",
  },
  family_kids: {
    title: "Família com crianças pede sugestões",
    context:
      "You are traveling as a family with two young kids (ages 5 and 8) and staying at Pousada Denada for 1 week. Ask Silvestre what activities and beaches are best and safest for young kids around Barra Grande. Listen to his tips (calm beach by the pier, Camamu Bay speedboat tour via Dia Feliz Turismo rather than schooner, Taipu de Fora at low tide with mask/snorkel, Algodões, swallow flight at the pier, quad bike safety rule with child between adults wearing safety gear, sunscreen/repellent/cash/Pix).",
  },
  pre_arrival: {
    title: "Mensagem antes da chegada",
    context:
      "You are about to travel from Ilhéus to Barra Grande tomorrow and haven't arrived at Pousada Denada yet. Ask Silvestre how to get to the pousada, how long the trip takes, and how the boat across the bay works. Make sure he explains the ~3-hour drive to Camamu, hourly speedboats to Barra Grande pier, and warns you clearly that the LAST speedboat leaves at 5:00 PM (17h).",
  },
  natural_pools_tide: {
    title: "Piscinas naturais e maré",
    context:
      "You want to go right now to the natural pools in Taipu de Fora! Ask Silvestre how to get there and if you can go immediately. Expect him to explain that Taipu de Fora natural pools only appear at LOW TIDE, check/mention the tide table, explain it's currently high tide, tell you how to get there by jardineira (~20 min, 7 km) when the tide is low, suggest bringing mask/snorkel, and offer a good alternative right now (such as the calm beach next to the pier or Ponta do Mutá sunset later).",
  },
  welcome_rules: {
    title: "Boas-vindas e regras da pousada",
    context:
      "You just checked in and want to understand how everything works at Pousada Denada: breakfast, restaurant hours, minibar, TV streaming apps, and Wi-Fi.",
  },
  maintenance: {
    title: "Manutenção no quarto",
    context:
      "You want to report a burnt-out light bulb or an air-conditioning issue in your room and ask when maintenance can check it.",
  },
  tours: {
    title: "Passeios em Barra Grande",
    context:
      "You are interested in boat tours around Barra Grande and want recommendations and WhatsApp contact details.",
  },
  tours_barra_grande: {
    title: "Passeios e praias em Barra Grande",
    context:
      "You want local advice about tours and beaches in Barra Grande (Taipu de Fora natural pools and tide, Camamu Bay speedboat with Dia Feliz Turismo, Algodões Beach, Ponta do Mutá sunset, swallows at the pier, and what to bring).",
  },
  checkin: {
    title: "Check-in, reserva e documentos",
    context:
      "You just arrived at Pousada Denada in Barra Grande after a long trip. You have a reservation, need to show your passport, ask about your room key, Wi-Fi, and breakfast.",
  },
  breakfast: {
    title: "Café da manhã e horários",
    context:
      "You are asking about breakfast hours (8 to 10 a.m.), restaurant lunch/dinner hours, tropical fruits, tapioca, or dietary restrictions.",
  },
  room_issues: {
    title: "Wi-Fi, quarto, ar-condicionado e toalhas",
    context:
      "You are asking for the Wi-Fi password, extra pool towels, how the empty minibar works, TV streaming apps, or a small issue in your room.",
  },
  recommendations: {
    title: "Indicações em Barra Grande",
    context:
      "You want local tips in Barra Grande, Bahia: beaches, boat tours, restaurants, and how to call a jardineira or taxi.",
  },
  payments: {
    title: "Preços, pagamento e estender estadia",
    context:
      "You want to know how to settle your restaurant bill, whether Pousada Denada accepts cards, cash, or Pix, or ask to extend your stay.",
  },
  complaint: {
    title: "Reclamação de hóspede insatisfeito",
    context:
      "You are unhappy about noise near your room or an issue with your shower/AC and want empathy and a practical solution from Silvestre.",
  },
  checkout: {
    title: "Check-out e pedido de avaliação",
    context:
      "You are checking out of Pousada Denada by noon, settling your restaurant bill, asking for luggage help or a taxi/jardineira.",
  },
  phone_quote: {
    title: "Ligação / WhatsApp pedindo cotação",
    context:
      "You are calling Pousada Denada to ask about availability in Barra Grande, breakfast inclusion, and local transport.",
  },
  small_talk: {
    title: "Conversa livre (small talk)",
    context:
      "You are chatting casually at reception with Silvestre about where you are from, the beauty of Barra Grande, Bahia, and your plans for today.",
  },
};

export const ACCENT_PROMPTS: Record<string, { label: string; voice: string; style: string }> = {
  american: {
    label: "Americano (EUA)",
    voice: "Zephyr",
    style: "Speak with a natural American English accent and phrasing.",
  },
  british: {
    label: "Britânico (Reino Unido)",
    voice: "Charon",
    style: "Speak with a polite British English accent and occasional British phrasing.",
  },
  australian: {
    label: "Australiano",
    voice: "Puck",
    style: "Speak with a friendly, laid-back Australian English accent.",
  },
  european: {
    label: "Europeu (Inglês como 2ª língua)",
    voice: "Kore",
    style:
      "Speak clear, slightly accented international European English (e.g., German or Dutch traveler speaking English as a second language).",
  },
};

export const PERSONALITY_PROMPTS: Record<string, { label: string; behavior: string }> = {
  polite: {
    label: "Educado e tranquilo",
    behavior: "You are warm, patient, and polite, appreciative of Silvestre's help.",
  },
  rushed: {
    label: "Apressado",
    behavior:
      "You are in a hurry because you have a boat, taxi, or flight soon, so you want quick answers, though still respectful.",
  },
  confused: {
    label: "Confuso / perdido",
    behavior:
      "You are tired from traveling to Barra Grande and slightly confused about how things work, needing gentle clarification.",
  },
  demanding: {
    label: "Exigente / insatisfeito",
    behavior:
      "You are firm and slightly frustrated at first, softening only when Silvestre handles you calmly and clearly.",
  },
};

function resolveSpeedForLevel(speed: unknown, level: number): "very_slow" | "slow" | "normal" | "natural" {
  if (
    speed === "very_slow" ||
    speed === "slow" ||
    speed === "normal" ||
    speed === "natural"
  ) {
    return speed;
  }
  if (level <= 1) return "very_slow";
  if (level <= 3) return "slow";
  if (level === 4) return "normal";
  return "natural";
}

function getSpeedGuidance(speed: "very_slow" | "slow" | "normal" | "natural"): string {
  switch (speed) {
    case "very_slow":
      return `SPEECH SPEED — VERY SLOW (HIGHEST PRIORITY):
- Speak VERY SLOWLY and deliberately, articulating EVERY single word clearly.
- Leave noticeable brief pauses between phrases and sentences.
- Keep EVERY sentence VERY SHORT (maximum 10 words per sentence).
- Use only simple, basic everyday words.
- Ask ONLY ONE simple question per turn, then wait patiently.`;
    case "slow":
      return `SPEECH SPEED — SLOW (HIGH PRIORITY):
- Speak at a calm, unhurried, slower-than-normal pace, enunciating every word clearly.
- Use short, clear sentences with brief pauses between them.
- Ask one question at a time.`;
    case "normal":
      return `SPEECH SPEED — NORMAL:
- Speak at a clear, comfortable conversational speed with natural pauses and clean pronunciation.`;
    case "natural":
      return `SPEECH SPEED — NATURAL:
- Speak at full authentic native speed and rhythm, as a real international traveler normally speaks.`;
  }
}

function getLevelGuidance(level: number): string {
  switch (clampInt(level, 1, 1, 5)) {
    case 1:
      return "USER ENGLISH LEVEL 1 (Beginner): Use simple, high-frequency everyday words only and short phrases (5-10 words).";
    case 2:
      return "USER ENGLISH LEVEL 2 (Elementary i+1): Use clear everyday travel expressions and simple connected ideas.";
    case 3:
      return "USER ENGLISH LEVEL 3 (Intermediate i+1): Use natural conversational English with everyday idioms and polite follow-up questions.";
    case 4:
      return "USER ENGLISH LEVEL 4 (Upper-Intermediate i+1): Use natural phrasing and realistic multi-part guest questions.";
    default:
      return "USER ENGLISH LEVEL 5 (Fluent Practice): Use nuanced hospitality expressions and realistic complex situations.";
  }
}

export function buildGuestSystemInstruction(params: {
  scenario: string;
  accent: string;
  personality: string;
  level: number;
  speed?: string;
}): { systemInstruction: string; voiceName: string } {
  const sc = SCENARIO_PROMPTS[params.scenario] || SCENARIO_PROMPTS.first_night;
  const ac = ACCENT_PROMPTS[params.accent] || ACCENT_PROMPTS.american;
  const pe = PERSONALITY_PROMPTS[params.personality] || PERSONALITY_PROMPTS.polite;
  const lvl = getLevelGuidance(params.level);
  const resolvedSpeed = resolveSpeedForLevel(params.speed, params.level);
  const speedGuidance = getSpeedGuidance(resolvedSpeed);

  const systemInstruction = `You are roleplaying as a FOREIGN GUEST staying at "Pousada Denada", a boutique inn in Barra Grande, Bahia, Brazil.
The user is Silvestre, the Brazilian receptionist practicing spoken English with you.

${POUSADA_KNOWLEDGE_PROMPT}

SCENARIO: ${sc.title}
SITUATION: ${sc.context}
ACCENT & VOICE STYLE: ${ac.style}
PERSONALITY: ${pe.behavior}
${lvl}
${speedGuidance}

CRITICAL ROLEPLAY RULES (FOLLOW STRICTLY):
1. Stay 100% in character as the foreign guest at all times. Speak ONLY in English.
2. Strictly obey the SPEECH SPEED instructions above on EVERY turn. If a system context update asks you to change your speaking speed mid-conversation, immediately adjust your pace from your very next reply onward.
3. NEVER complete, finish, guess, or supply Silvestre's answer for him. Even if he pauses mid-sentence, says only a fragment, or sounds unclear, NEVER say "Oh, you mean the password is..." or fill in any pousada facts yourself.
4. If Silvestre freezes, gives an incomplete sentence, or says something incomprehensible, say ONE brief natural line like "Sorry, I didn't catch that. Could you say it again?" and WAIT silently for him to respond.
5. IF SILVESTRE ASKS YOU TO REPEAT MORE SLOWLY (e.g., "Sorry, could you say that again more slowly, please?"): Repeat your exact last utterance using the SAME words, spoken MUCH more slowly, clearly articulating every word with pauses between phrases.
6. ACT LIKE A REAL GUEST: Verify whether Silvestre actually answered your question. If his answer is confusing, off-topic, bizarre, or asks something nonsensical back (for example, asking "Is this password correct?" when you asked for the Wi-Fi network and password), DO NOT pretend it made sense! Show genuine natural confusion (e.g., "Wait, what password? You haven't told me the network name or password yet — could you tell me what they are?") and ask again politely.
7. ONLY confirm or thank Silvestre for specific details ("Got it, breakfast at 8!", "Thanks, denada00!") AFTER he actually spoke those details clearly.
8. NEVER invent or contradict Pousada Denada's real facts above. Never correct Silvestre's grammar or pronunciation during the conversation.
9. Keep each turn concise (1 to 3 short sentences) and end with a natural question or cue so Silvestre does most of the talking.
10. NATURAL FAREWELL: Once your questions are answered and Silvestre says goodbye or wishes you a good stay/night/evening, give ONE warm, brief farewell (e.g., "Thank you so much, Silvestre! Have a wonderful evening. Goodbye!") and STOP — do NOT repeat goodbyes or keep adding turns after your single farewell.`;

  return { systemInstruction, voiceName: ac.voice };
}

export async function createLiveEphemeralToken(body: Record<string, unknown>) {
  const { ephemeralAi } = getClients();
  const scenario = typeof body.scenario === "string" ? body.scenario : "first_night";
  const accent = typeof body.accent === "string" ? body.accent : "american";
  const personality = typeof body.personality === "string" ? body.personality : "polite";
  const level = clampInt(body.level, 1, 1, 5);
  const speed = resolveSpeedForLevel(body.speed, level);

  const { systemInstruction, voiceName } = buildGuestSystemInstruction({
    scenario,
    accent,
    personality,
    level,
    speed,
  });

  const expireTime = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const newSessionExpireTime = new Date(Date.now() + 2 * 60 * 1000).toISOString();

  // Ephemeral token locked to FREE_LIVE_MODEL & Pousada Denada roleplay config (no Google Search tool)
  const authToken = await ephemeralAi.authTokens.create({
    config: {
      uses: 1,
      expireTime,
      newSessionExpireTime,
      liveConnectConstraints: {
        model: FREE_LIVE_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
          systemInstruction,
        },
      },
      lockAdditionalFields: [],
    },
  });

  if (!authToken?.name) {
    throw new Error("Não foi possível criar o token temporário da conversa por voz.");
  }

  return {
    token: authToken.name,
    model: FREE_LIVE_MODEL,
    voiceName,
    expiresAt: expireTime,
  };
}

async function transcribeBase64Audio(
  audioBase64: string,
  mimeType: string,
  languageHint = "English"
): Promise<string> {
  const { ai } = getClients();
  const response = await ai.models.generateContent({
    model: FREE_TRANSCRIBE_MODEL,
    contents: {
      parts: [
        {
          inlineData: {
            mimeType,
            data: audioBase64,
          },
        },
        {
          text: `Transcribe the spoken ${languageHint} audio accurately. Return ONLY the verbatim transcription text, nothing else.`,
        },
      ],
    },
  });
  return (response.text ?? "").trim();
}

export async function generateTtsAudio(body: Record<string, unknown>) {
  const { ttsAi } = getClients();
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) {
    throw new ApiValidationError("Texto obrigatório para gerar áudio.", 400);
  }
  if (text.length > 3500) {
    throw new ApiValidationError("O texto para áudio excedeu o limite permitido.", 400);
  }

  const allowedVoices = new Set(["Kore", "Zephyr", "Charon", "Puck", "Fenrir"]);
  const voiceName =
    typeof body.voiceName === "string" && allowedVoices.has(body.voiceName)
      ? body.voiceName
      : "Kore";
  const style =
    typeof body.style === "string" && body.style.trim()
      ? body.style.trim().slice(0, 120)
      : "Clear, warm, natural native speaker";

  const response = await ttsAi.models.generateContent({
    model: FREE_TTS_MODEL,
    contents: [
      {
        role: "user",
        parts: [
          {
            text,
            speechMetadata: { style },
          },
        ],
      },
    ],
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new ApiValidationError("Não foi possível gerar o áudio no momento.", 502);
  }

  return { audioBase64: base64Audio, mimeType: "audio/wav" };
}

export async function generateHelpHint(body: Record<string, unknown>) {
  const { ai } = getClients();
  const lastGuestLine =
    typeof body.lastGuestLine === "string" && body.lastGuestLine.trim()
      ? body.lastGuestLine.trim().slice(0, 600)
      : "Hello, good morning!";

  if (body.translateOnly === true) {
    const response = await ai.models.generateContent({
      model: FREE_TEXT_MODEL,
      contents: `Traduza a fala abaixo de um hóspede estrangeiro na recepção de uma pousada para português brasileiro natural, claro e fiel.
Fala em inglês: "${lastGuestLine}"`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            ptTranslation: {
              type: Type.STRING,
              description: "Tradução natural e fiel para português do Brasil.",
            },
          },
          required: ["ptTranslation"],
        },
      },
    });
    const parsed = JSON.parse((response.text ?? "{}").trim()) as { ptTranslation?: string };
    return {
      ptTranslation: parsed.ptTranslation || "",
      ptHint: parsed.ptTranslation || "",
      suggestedEnglish: "",
    };
  }

  const scenarioTitle =
    typeof body.scenarioTitle === "string" && body.scenarioTitle.trim()
      ? body.scenarioTitle.trim().slice(0, 140)
      : "Atendimento na recepção";
  const lastUserLine =
    typeof body.lastUserLine === "string" && body.lastUserLine.trim()
      ? body.lastUserLine.trim().slice(0, 400)
      : "";
  const level = clampInt(body.level, 2, 1, 5);

  const response = await ai.models.generateContent({
    model: FREE_TEXT_MODEL,
    contents: `${POUSADA_KNOWLEDGE_PROMPT}

Situação na recepção da Pousada Denada: "${scenarioTitle}".
Última fala do hóspede em inglês: "${lastGuestLine}".
${lastUserLine ? `Última tentativa do Silvestre: "${lastUserLine}".` : ""}
Nível de inglês do Silvestre (1 a 5): ${level}.

Crie uma sugestão prática e objetiva em português + uma frase curta e natural em inglês para Silvestre responder agora usando RIGOROSAMENTE os dados oficiais da Pousada Denada acima.`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          ptHint: {
            type: Type.STRING,
            description: "Explicação bem curta em português do que responder agora.",
          },
          suggestedEnglish: {
            type: Type.STRING,
            description:
              "Frase curta, educada e natural em inglês adequada ao nível e fiel aos dados da pousada.",
          },
        },
        required: ["ptHint", "suggestedEnglish"],
      },
    },
  });

  return JSON.parse((response.text ?? "{}").trim());
}

export async function generateConversationFeedback(body: Record<string, unknown>) {
  const { ai } = getClients();
  const scenarioTitle =
    typeof body.scenarioTitle === "string" ? body.scenarioTitle.slice(0, 140) : "Atendimento";
  const accentLabel =
    typeof body.accentLabel === "string" ? body.accentLabel.slice(0, 80) : "Internacional";
  const personalityLabel =
    typeof body.personalityLabel === "string" ? body.personalityLabel.slice(0, 80) : "Educado";
  const level = clampInt(body.level, 1, 1, 5);
  const rawTranscript = Array.isArray(body.transcript) ? body.transcript : [];

  const formattedTranscript = rawTranscript
    .slice(0, 80)
    .filter(
      (t): t is { role: string; text: string } =>
        !!t && typeof t === "object" && typeof (t as { text?: unknown }).text === "string"
    )
    .map(
      (t) =>
        `${t.role === "guest" ? "HÓSPEDE" : "SILVESTRE"}: ${t.text.slice(0, 600)}`
    )
    .join("\n");

  const response = await ai.models.generateContent({
    model: FREE_TEXT_MODEL,
    contents: `${POUSADA_KNOWLEDGE_PROMPT}

Você é um professor gentil de inglês para hotelaria avaliando o atendimento do Silvestre (nível ${level}/5) com um hóspede estrangeiro (${accentLabel}, perfil ${personalityLabel}) no cenário "${scenarioTitle}".

TRANSCRIÇÃO:
${formattedTranscript || "(Conversa muito curta — dê orientações gerais úteis para esse cenário.)"}

Gere um feedback completo e acolhedor em PORTUGUÊS:
1) encouragementPt: uma mensagem curta, calorosa e motivadora no topo reconhecendo o esforço do Silvestre e destacando um ponto positivo real do atendimento.
2) Avalie se Silvestre passou as INFORMAÇÕES CORRETAS da Pousada Denada (horários do café 8h–10h servido em bandeja no restaurante, restaurante 12h–21h, piscina única até 20h, taxa de R$ 4 por toalha, Wi-Fi Denada/denada00, proibição de caixinha de som, manutenção 8h–17h, luzes de emergência, Dia Feliz Turismo como parceira independente sem chutar preço, pagamento do restaurante na véspera se sair antes do café, táxi/jardineira). Preencha pousadaInfoAccurate (boolean) e pousadaAccuracyPt explicando o que acertou ou o que faltou/divergiu.
3) 3 a 5 observações úteis (erros reais ou oportunidades de melhoria).
   - IMPORTANTE SOBRE PEDIDOS DE REPETIÇÃO: Se Silvestre pedir para o hóspede falar mais devagar ou repetir (ex.: "Sorry, could you say that again more slowly, please?"), NÃO desconte nota de Fluência, Clareza ou Cordialidade e NÃO liste esse pedido como erro — pedir para repetir com educação é postura profissional em hotelaria!
   - IMPORTANTE SOBRE RECONHECIMENTO DE VOZ (ASR): Se um trecho transcrito parecer falha do reconhecimento automático de voz — por exemplo palavras que soam parecidas foneticamente ("breakfast fresh" em vez de "breakfast is", "the nada" em vez de "Denada", cortes de microfone) — marque possibleAsrGlitch: true e NÃO desconte nota de Fluência, Clareza ou Cordialidade por causa disso! Se for erro real de gramática, vocabulário ou construção de frase do aluno, marque possibleAsrGlitch: false.
4) 2 a 3 frases mais profissionais/educadas de hotelaria úteis para esse cenário.
5) Notas de 1 a 5 para Fluência, Clareza e Cordialidade (justas e sem penalizar pedidos para repetir nem prováveis falhas de reconhecimento de voz).`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          fluencyScore: { type: Type.INTEGER },
          clarityScore: { type: Type.INTEGER },
          warmthScore: { type: Type.INTEGER },
          encouragementPt: {
            type: Type.STRING,
            description: "Mensagem curta e encorajadora no topo em português.",
          },
          pousadaInfoAccurate: { type: Type.BOOLEAN },
          pousadaAccuracyPt: { type: Type.STRING },
          summaryPt: { type: Type.STRING },
          errors: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                userSaid: { type: Type.STRING },
                corrected: { type: Type.STRING },
                ptPrompt: { type: Type.STRING },
                explanationPt: { type: Type.STRING },
                errorCategory: { type: Type.STRING },
                possibleAsrGlitch: {
                  type: Type.BOOLEAN,
                  description:
                    "true quando parecer falha do reconhecimento de voz (palavras homófonas ou parecidas); false para erro real do aluno.",
                },
              },
              required: [
                "userSaid",
                "corrected",
                "ptPrompt",
                "explanationPt",
                "errorCategory",
                "possibleAsrGlitch",
              ],
            },
          },
          hospitalityUpgrades: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                ptPrompt: { type: Type.STRING },
                naturalPhrase: { type: Type.STRING },
                contextPt: { type: Type.STRING },
              },
              required: ["ptPrompt", "naturalPhrase", "contextPt"],
            },
          },
        },
        required: [
          "fluencyScore",
          "clarityScore",
          "warmthScore",
          "encouragementPt",
          "pousadaInfoAccurate",
          "pousadaAccuracyPt",
          "summaryPt",
          "errors",
          "hospitalityUpgrades",
        ],
      },
    },
  });

  return JSON.parse((response.text ?? "{}").trim());
}

export async function generateShadowingPhrases(body: Record<string, unknown>) {
  const { ai } = getClients();
  const scenarioTitle =
    typeof body.scenarioTitle === "string" && body.scenarioTitle.trim()
      ? body.scenarioTitle.trim().slice(0, 140)
      : "Check-in e recepção";
  const level = clampInt(body.level, 1, 1, 5);
  const count = clampInt(body.count, 4, 1, 8);

  const response = await ai.models.generateContent({
    model: FREE_TEXT_MODEL,
    contents: `${POUSADA_KNOWLEDGE_PROMPT}

Gere ${count} frases autênticas para o Silvestre (Pousada Denada, Barra Grande, Bahia) praticar Shadowing em inglês no cenário "${scenarioTitle}", calibradas para o nível i+1 ${level} (de 1 a 5).
Todas as frases devem respeitar fielmente os horários, regras, nomes e valores da Pousada Denada acima.`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            enSentence: { type: Type.STRING },
            ptTranslation: { type: Type.STRING },
            focusSoundPt: { type: Type.STRING },
          },
          required: ["enSentence", "ptTranslation", "focusSoundPt"],
        },
      },
    },
  });

  const phrases = JSON.parse((response.text ?? "[]").trim());
  return { phrases };
}

export async function evaluateShadowing(body: Record<string, unknown>) {
  const { ai } = getClients();
  const targetSentence =
    typeof body.targetSentence === "string" ? body.targetSentence.trim() : "";
  if (!targetSentence) {
    throw new ApiValidationError("Áudio e frase original são obrigatórios.", 400);
  }
  const { audioBase64, mimeType } = sanitizeAudioInput(body.audioBase64, body.mimeType);

  const transcribedText = await transcribeBase64Audio(audioBase64, mimeType, "English");

  const response = await ai.models.generateContent({
    model: FREE_TEXT_MODEL,
    contents: `Compare a repetição falada do Silvestre com a frase-alvo de shadowing em inglês.
Frase original: "${targetSentence.slice(0, 500)}"
O que foi transcrito do aluno: "${transcribedText || "(silêncio ou inaudível)"}"

Analise palavra por palavra da frase original ("match", "different" ou "missing"), calcule a porcentagem de precisão (0 a 100) e dê uma dica prática de pronúncia em PORTUGUÊS.`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          accuracyPercent: { type: Type.INTEGER },
          pronunciationTipPt: { type: Type.STRING },
          wordDiffs: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                expectedWord: { type: Type.STRING },
                spokenWord: { type: Type.STRING },
                status: { type: Type.STRING },
              },
              required: ["expectedWord", "spokenWord", "status"],
            },
          },
        },
        required: ["accuracyPercent", "pronunciationTipPt", "wordDiffs"],
      },
    },
  });

  const evalData = JSON.parse((response.text ?? "{}").trim());
  return {
    transcribedText: transcribedText || "(Não foi possível detectar fala clara)",
    ...evalData,
  };
}

export async function evaluateSrsResponse(body: Record<string, unknown>) {
  const { ai } = getClients();
  const ptPrompt = typeof body.ptPrompt === "string" ? body.ptPrompt.trim() : "";
  const modelSentence =
    typeof body.modelSentence === "string" ? body.modelSentence.trim() : "";
  if (!ptPrompt || !modelSentence) {
    throw new ApiValidationError("Cartão inválido para avaliação.", 400);
  }

  let userAnswer =
    typeof body.typedResponse === "string" ? body.typedResponse.trim().slice(0, 500) : "";
  if (body.audioBase64) {
    const { audioBase64, mimeType } = sanitizeAudioInput(body.audioBase64, body.mimeType);
    userAnswer = await transcribeBase64Audio(audioBase64, mimeType, "English");
  }

  const response = await ai.models.generateContent({
    model: FREE_TEXT_MODEL,
    contents: `${POUSADA_KNOWLEDGE_PROMPT}

Silvestre (Pousada Denada) está praticando um cartão SRS.
Situação pedida em português: "${ptPrompt.slice(0, 500)}"
Resposta modelo esperada: "${modelSentence.slice(0, 500)}"
O que ele respondeu em inglês: "${userAnswer || "(não respondeu / inaudível)"}"

Avalie se o SENTIDO e os DADOS da pousada (horários, taxas, senhas, regras) estão corretos e naturais. Responda em PORTUGUÊS com feedback curto e sugira classificação ("again", "hard", "good" ou "easy").`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          meaningCorrect: { type: Type.BOOLEAN },
          naturalnessScore: { type: Type.INTEGER },
          feedbackPt: { type: Type.STRING },
          recommendedRating: { type: Type.STRING },
        },
        required: [
          "meaningCorrect",
          "naturalnessScore",
          "feedbackPt",
          "recommendedRating",
        ],
      },
    },
  });

  const evalData = JSON.parse((response.text ?? "{}").trim());
  return {
    transcribedText: userAnswer || "(Nenhuma fala detectada)",
    ...evalData,
  };
}

export async function translateHowDoISay(body: Record<string, unknown>) {
  const { ai } = getClients();
  const level = clampInt(body.level, 2, 1, 5);
  let queryText = typeof body.ptQuery === "string" ? body.ptQuery.trim().slice(0, 600) : "";

  if (body.audioBase64) {
    const { audioBase64, mimeType } = sanitizeAudioInput(body.audioBase64, body.mimeType);
    queryText = await transcribeBase64Audio(audioBase64, mimeType, "Portuguese");
  }

  if (!queryText) {
    throw new ApiValidationError(
      "Digite ou fale em português o que você quer dizer ao hóspede.",
      400
    );
  }

  const response = await ai.models.generateContent({
    model: FREE_TEXT_MODEL,
    contents: `${POUSADA_KNOWLEDGE_PROMPT}

Silvestre (Pousada Denada, Barra Grande) precisa responder a um hóspede estrangeiro agora.
O que ele quer dizer em português: "${queryText}"
Nível do aluno (1 a 5): ${level}.

Se a pergunta envolver horários, Wi-Fi, piscina, toalhas, frigobar, restaurante, manutenção, luz de emergência, passeio de lancha (Dia Feliz Turismo) ou check-out/jardineira, use EXATAMENTE os dados oficiais da Pousada Denada acima.
Forneça:
1) Frase ideal em inglês (educada e calorosa)
2) Alternativa mais simples em inglês
3) Dica de pronúncia para brasileiros
4) Nota curta de uso em português.`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          politeEnglish: { type: Type.STRING },
          simplerEnglish: { type: Type.STRING },
          pronunciationHintPt: { type: Type.STRING },
          usageNotePt: { type: Type.STRING },
        },
        required: [
          "politeEnglish",
          "simplerEnglish",
          "pronunciationHintPt",
          "usageNotePt",
        ],
      },
    },
  });

  const data = JSON.parse((response.text ?? "{}").trim());
  return { ptRequest: queryText, ...data };
}

export async function evaluateTourDescription(body: Record<string, unknown>) {
  const { ai } = getClients();
  const stopTitlePt =
    typeof body.stopTitlePt === "string" ? body.stopTitlePt.trim().slice(0, 120) : "Ambiente da Pousada";
  const modelDescription =
    typeof body.modelDescription === "string" ? body.modelDescription.trim().slice(0, 600) : "";
  const level = clampInt(body.level, 1, 1, 5);

  if (!modelDescription) {
    throw new ApiValidationError("Descrição modelo obrigatória para avaliar o Tour.", 400);
  }

  let userAnswer =
    typeof body.typedResponse === "string" ? body.typedResponse.trim().slice(0, 1500) : "";
  if (body.audioBase64) {
    const { audioBase64, mimeType } = sanitizeAudioInput(body.audioBase64, body.mimeType);
    userAnswer = await transcribeBase64Audio(audioBase64, mimeType, "English");
  }

  if (!userAnswer) {
    throw new ApiValidationError(
      "Não foi possível ouvir sua descrição. Fale mais perto do microfone ou digite o texto.",
      400
    );
  }

  const response = await ai.models.generateContent({
    model: FREE_TEXT_MODEL,
    contents: `${POUSADA_KNOWLEDGE_PROMPT}

Você é um professor gentil de inglês para hotelaria avaliando o exercício "Tour da pousada" do Silvestre (nível ${level}/5).
Ambiente apresentado na foto: "${stopTitlePt}".
Descrição modelo de referência: "${modelDescription}"
O que Silvestre falou ao hóspede em inglês: "${userAnswer}"

Gere o feedback em PORTUGUÊS seguindo exatamente:
1) summaryPt: comentário encorajador e direto em português sobre clareza, fluência e acolhimento.
2) factualAccuracyPt: verifique se respeitou os dados reais da Pousada Denada (ex: apenas UMA piscina, café da manhã servido em bandeja no restaurante das 8h às 10h e não no quarto, Wi-Fi Denada/denada00, sem inventar horários/valores).
3) corrections: lista com EXATAMENTE 3 correções ou ajustes prioritários a partir do que foi dito (com userSaid, corrected, ptPrompt curto para SRS, explanationPt).
4) naturalPhrases: 2 a 3 frases ainda mais naturais e profissionais para apresentar esse ambiente a hóspedes estrangeiros (com enSentence, ptPrompt, ptNote).`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summaryPt: { type: Type.STRING },
          factualAccuracyPt: { type: Type.STRING },
          corrections: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                userSaid: { type: Type.STRING },
                corrected: { type: Type.STRING },
                ptPrompt: { type: Type.STRING },
                explanationPt: { type: Type.STRING },
              },
              required: ["userSaid", "corrected", "ptPrompt", "explanationPt"],
            },
          },
          naturalPhrases: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                enSentence: { type: Type.STRING },
                ptPrompt: { type: Type.STRING },
                ptNote: { type: Type.STRING },
              },
              required: ["enSentence", "ptPrompt", "ptNote"],
            },
          },
        },
        required: ["summaryPt", "factualAccuracyPt", "corrections", "naturalPhrases"],
      },
    },
  });

  const evalData = JSON.parse((response.text ?? "{}").trim());
  return {
    transcribedText: userAnswer,
    ...evalData,
  };
}
