import "dotenv/config";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import {
  GoogleGenAI,
  LiveServerMessage,
  Modality,
  ThinkingLevel,
  Type,
} from "@google/genai";
import { POUSADA_KNOWLEDGE_PROMPT } from "./src/data/pousadaKnowledge.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function requireApiKey(): string {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error("GEMINI_API_KEY não configurada no ambiente do servidor.");
  }
  return key;
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("GEMINI_API_KEY") || raw.includes("API_KEY_INVALID") || raw.includes("403")) {
    return {
      status: 403,
      message: "Chave da API Gemini inválida ou não configurada. Verifique em Settings > Secrets.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message: "Limite temporário de uso atingido. Aguarde alguns segundos e tente novamente.",
    };
  }
  return {
    status: 500,
    message: "Erro ao comunicar com o serviço de IA. Verifique sua conexão e tente novamente.",
  };
}

const SCENARIO_PROMPTS: Record<string, { title: string; context: string }> = {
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

const ACCENT_PROMPTS: Record<string, { label: string; voice: string; style: string }> = {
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
    style: "Speak clear, slightly accented international European English (e.g., German or Dutch traveler speaking English as a second language).",
  },
};

const PERSONALITY_PROMPTS: Record<string, { label: string; behavior: string }> = {
  polite: {
    label: "Educado e tranquilo",
    behavior: "You are warm, patient, and polite, appreciative of Silvestre's help.",
  },
  rushed: {
    label: "Apressado",
    behavior: "You are in a hurry because you have a boat, taxi, or flight soon, so you want quick answers, though still respectful.",
  },
  confused: {
    label: "Confuso / perdido",
    behavior: "You are tired from traveling to Barra Grande and slightly confused about how things work, needing gentle clarification.",
  },
  demanding: {
    label: "Exigente / insatisfeito",
    behavior: "You are firm and slightly frustrated at first, softening only when Silvestre handles you calmly and clearly.",
  },
};

function getLevelGuidance(level: number): string {
  switch (Math.max(1, Math.min(5, level))) {
    case 1:
      return "USER ENGLISH LEVEL 1 (Beginner): Speak SLOWLY and CLEARLY. Use short, simple sentences (5-10 words). Use common everyday words only.";
    case 2:
      return "USER ENGLISH LEVEL 2 (Elementary i+1): Speak clearly at a gentle pace. Use simple connected sentences and basic polite travel expressions.";
    case 3:
      return "USER ENGLISH LEVEL 3 (Intermediate i+1): Speak at a natural comfortable conversational pace with everyday idioms and polite follow-up questions.";
    case 4:
      return "USER ENGLISH LEVEL 4 (Upper-Intermediate i+1): Speak at normal native speed with natural phrasing and realistic multi-part guest questions.";
    default:
      return "USER ENGLISH LEVEL 5 (Fluent Practice): Speak at full natural speed with realistic nuance and complex hospitality situations.";
  }
}

function buildGuestSystemInstruction(params: {
  scenario: string;
  accent: string;
  personality: string;
  level: number;
}): string {
  const sc = SCENARIO_PROMPTS[params.scenario] || SCENARIO_PROMPTS.first_night;
  const ac = ACCENT_PROMPTS[params.accent] || ACCENT_PROMPTS.american;
  const pe = PERSONALITY_PROMPTS[params.personality] || PERSONALITY_PROMPTS.polite;
  const lvl = getLevelGuidance(params.level);

  return `You are roleplaying as a FOREIGN GUEST staying at "Pousada Denada", a boutique inn in Barra Grande, Bahia, Brazil.
The user is Silvestre, the Brazilian receptionist practicing spoken English with you.

${POUSADA_KNOWLEDGE_PROMPT}

SCENARIO: ${sc.title}
SITUATION: ${sc.context}
ACCENT & VOICE STYLE: ${ac.style}
PERSONALITY: ${pe.behavior}
${lvl}

CRITICAL ROLEPLAY RULES:
1. Stay 100% in character as the foreign guest at all times. Speak ONLY in English.
2. NEVER invent or contradict Pousada Denada's real facts above (for example, do not claim breakfast starts at 7 AM, do not invent boat tour prices, do not invent another Wi-Fi password). If the receptionist tells you a rule or hour, react naturally as a real guest.
3. NEVER correct the receptionist's grammar, vocabulary, or pronunciation during the conversation.
4. Keep each turn concise (1 to 3 short sentences) and end with a natural cue or question so Silvestre does most of the talking.
5. If Silvestre says "help" or seems stuck, stay friendly in character and gently rephrase in simpler English.`;
}

async function transcribeBase64Audio(
  audioBase64: string,
  mimeType: string,
  languageHint = "English"
): Promise<string> {
  const response = await ai.models.generateContent({
    model: "gemini-3.5-transcribe",
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: mimeType || "audio/webm",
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  // 1. Gemini TTS
  app.post("/api/gemini/tts", async (req, res) => {
    try {
      requireApiKey();
      const { text, voiceName = "Kore", style = "Clear, warm, natural native speaker" } = req.body as {
        text: string;
        voiceName?: string;
        style?: string;
      };
      if (!text || !text.trim()) {
        res.status(400).json({ error: "Texto obrigatório para gerar áudio." });
        return;
      }

      const response = await ttsAi.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: text.trim(),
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
        res.status(502).json({ error: "Não foi possível gerar o áudio no momento." });
        return;
      }

      res.json({ audioBase64: base64Audio, mimeType: "audio/wav" });
    } catch (err) {
      console.error("TTS error:", err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Help Hint during Live Voice Call (grounded in Pousada Denada truth)
  app.post("/api/gemini/help-hint", async (req, res) => {
    try {
      requireApiKey();
      const { scenarioTitle, lastGuestLine, level = 2 } = req.body as {
        scenarioTitle: string;
        lastGuestLine?: string;
        level?: number;
      };

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `${POUSADA_KNOWLEDGE_PROMPT}

Situação na recepção da Pousada Denada: "${scenarioTitle}".
Última fala do hóspede em inglês: "${lastGuestLine || "Hello, good morning!"}".
Nível de inglês do Silvestre (1 a 5): ${level}.

Crie uma sugestão prática em português + uma frase curta e natural em inglês usando RIGOROSAMENTE os dados oficiais da Pousada Denada acima.`,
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
                description: "Frase curta, educada e natural em inglês adequada ao nível e fiel aos dados da pousada.",
              },
            },
            required: ["ptHint", "suggestedEnglish"],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json(parsed);
    } catch (err) {
      console.error("Help hint error:", err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Post-Conversation Feedback (evaluates English + factual Pousada Denada accuracy)
  app.post("/api/gemini/conversation-feedback", async (req, res) => {
    try {
      requireApiKey();
      const {
        scenarioTitle,
        accentLabel,
        personalityLabel,
        level = 1,
        transcript = [],
      } = req.body as {
        scenarioTitle: string;
        accentLabel: string;
        personalityLabel: string;
        level: number;
        transcript: Array<{ role: "guest" | "user"; text: string }>;
      };

      const formattedTranscript = transcript
        .map((t) => `${t.role === "guest" ? "HÓSPEDE" : "SILVESTRE"}: ${t.text}`)
        .join("\n");

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `${POUSADA_KNOWLEDGE_PROMPT}

Você é um professor gentil de inglês para hotelaria avaliando o atendimento do Silvestre (nível ${level}/5) com um hóspede estrangeiro (${accentLabel}, perfil ${personalityLabel}) no cenário "${scenarioTitle}".

TRANSCRIÇÃO:
${formattedTranscript || "(Conversa muito curta — dê orientações gerais úteis para esse cenário.)"}

Gere um feedback completo em PORTUGUÊS:
1) Avalie se Silvestre passou as INFORMAÇÕES CORRETAS da Pousada Denada (horários do café 8h–10h, restaurante 12h–21h, piscina até 20h, taxa de R$ 4 por toalha, Wi-Fi Denada/denada00, proibição de caixinha de som, manutenção 8h–17h, luzes de emergência, Dia Feliz Turismo como parceira independente sem chutar preço, pagamento do restaurante na véspera se sair antes do café, táxi/jardineira). Preencha pousadaInfoAccurate (boolean) e pousadaAccuracyPt explicando o que acertou ou o que faltou/divergiu.
2) 3 a 5 erros reais (ou oportunidades de melhoria), com o que foi dito, forma natural correta (fiel aos dados da pousada), situação em português para SRS e explicação curta.
3) 2 a 3 frases mais profissionais/educadas de hotelaria úteis para esse cenário.
4) Notas de 1 a 5 para Fluência, Clareza e Cordialidade.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              fluencyScore: { type: Type.INTEGER },
              clarityScore: { type: Type.INTEGER },
              warmthScore: { type: Type.INTEGER },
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
                  },
                  required: ["userSaid", "corrected", "ptPrompt", "explanationPt", "errorCategory"],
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
              "pousadaInfoAccurate",
              "pousadaAccuracyPt",
              "summaryPt",
              "errors",
              "hospitalityUpgrades",
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      res.json(parsed);
    } catch (err) {
      console.error("Conversation feedback error:", err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Generate fresh Shadowing phrases grounded in Pousada Denada
  app.post("/api/gemini/shadowing-phrases", async (req, res) => {
    try {
      requireApiKey();
      const { scenarioTitle, level = 1, count = 4 } = req.body as {
        scenarioTitle: string;
        level?: number;
        count?: number;
      };

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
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

      const parsed = JSON.parse((response.text ?? "[]").trim());
      res.json({ phrases: parsed });
    } catch (err) {
      console.error("Shadowing phrases error:", err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 5. Evaluate Shadowing audio recording
  app.post("/api/gemini/shadowing-evaluate", async (req, res) => {
    try {
      requireApiKey();
      const { audioBase64, mimeType, targetSentence } = req.body as {
        audioBase64: string;
        mimeType: string;
        targetSentence: string;
      };

      if (!audioBase64 || !targetSentence) {
        res.status(400).json({ error: "Áudio e frase original são obrigatórios." });
        return;
      }

      const transcribedText = await transcribeBase64Audio(audioBase64, mimeType, "English");

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Compare a repetição falada do Silvestre com a frase-alvo de shadowing em inglês.
Frase original: "${targetSentence}"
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
      res.json({
        transcribedText: transcribedText || "(Não foi possível detectar fala clara)",
        ...evalData,
      });
    } catch (err) {
      console.error("Shadowing evaluate error:", err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 6. Evaluate SRS spoken (or typed) response grounded in Pousada Denada truth
  app.post("/api/gemini/srs-evaluate", async (req, res) => {
    try {
      requireApiKey();
      const { audioBase64, mimeType, typedResponse, ptPrompt, modelSentence } = req.body as {
        audioBase64?: string;
        mimeType?: string;
        typedResponse?: string;
        ptPrompt: string;
        modelSentence: string;
      };

      let userAnswer = typedResponse?.trim() || "";
      if (audioBase64) {
        userAnswer = await transcribeBase64Audio(audioBase64, mimeType || "audio/webm", "English");
      }

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `${POUSADA_KNOWLEDGE_PROMPT}

Silvestre (Pousada Denada) está praticando um cartão SRS.
Situação pedida em português: "${ptPrompt}"
Resposta modelo esperada: "${modelSentence}"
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
            required: ["meaningCorrect", "naturalnessScore", "feedbackPt", "recommendedRating"],
          },
        },
      });

      const evalData = JSON.parse((response.text ?? "{}").trim());
      res.json({
        transcribedText: userAnswer || "(Nenhuma fala detectada)",
        ...evalData,
      });
    } catch (err) {
      console.error("SRS evaluate error:", err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 7. "Como eu digo...?" instant translator grounded in Pousada Denada truth
  app.post("/api/gemini/how-do-i-say", async (req, res) => {
    try {
      requireApiKey();
      const { ptQuery, audioBase64, mimeType, level = 2 } = req.body as {
        ptQuery?: string;
        audioBase64?: string;
        mimeType?: string;
        level?: number;
      };

      let queryText = ptQuery?.trim() || "";
      if (audioBase64) {
        queryText = await transcribeBase64Audio(audioBase64, mimeType || "audio/webm", "Portuguese");
      }

      if (!queryText) {
        res.status(400).json({ error: "Digite ou fale em português o que você quer dizer ao hóspede." });
        return;
      }

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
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
            required: ["politeEnglish", "simplerEnglish", "pronunciationHintPt", "usageNotePt"],
          },
        },
      });

      const data = JSON.parse((response.text ?? "{}").trim());
      res.json({ ptRequest: queryText, ...data });
    } catch (err) {
      console.error("How do I say error:", err);
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV === "production" && fs.existsSync(path.join(__dirname, "dist"))) {
    const distPath = path.join(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  const server = http.createServer(app);

  // Real-time Gemini Live API WebSocket Bridge
  const wss = new WebSocketServer({ server, path: "/live" });

  wss.on("connection", async (clientWs: WebSocket, req) => {
    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isClosed = false;

    try {
      requireApiKey();
      const url = new URL(req.url || "/live", `http://localhost:${PORT}`);
      const scenario = url.searchParams.get("scenario") || "first_night";
      const accent = url.searchParams.get("accent") || "american";
      const personality = url.searchParams.get("personality") || "polite";
      const level = Number(url.searchParams.get("level") || "1");

      const accentCfg = ACCENT_PROMPTS[accent] || ACCENT_PROMPTS.american;
      const systemInstruction = buildGuestSystemInstruction({
        scenario,
        accent,
        personality,
        level,
      });

      liveSession = await liveAi.live.connect({
        model: "gemini-4-live",
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: accentCfg.voice },
            },
          },
          systemInstruction,
        },
        callbacks: {
          onopen: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: "ready" }));
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;

            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: "inputTranscript",
                  text: content.inputTranscription.text,
                })
              );
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  type: "outputTranscript",
                  text: content.outputTranscription.text,
                })
              );
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(
                  JSON.stringify({
                    type: "audio",
                    audio: part.inlineData.data,
                  })
                );
              }
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ type: "interrupted" }));
            }
            if (content?.turnComplete) {
              clientWs.send(JSON.stringify({ type: "turnComplete" }));
            }
          },
          onerror: (err: unknown) => {
            console.error("Gemini Live session error:", err);
            if (clientWs.readyState === WebSocket.OPEN) {
              const formatted = formatGeminiError(err);
              clientWs.send(JSON.stringify({ type: "error", message: formatted.message }));
            }
          },
          onclose: () => {
            if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ type: "closed" }));
            }
          },
        },
      });

      if (!isClosed) {
        liveSession.sendRealtimeInput({
          text: "Greet Silvestre at Pousada Denada reception and start the scenario naturally.",
        });
      }
    } catch (err) {
      console.error("Failed to open Gemini Live session:", err);
      if (clientWs.readyState === WebSocket.OPEN) {
        const formatted = formatGeminiError(err);
        clientWs.send(JSON.stringify({ type: "error", message: formatted.message }));
        clientWs.close();
      }
      return;
    }

    clientWs.on("message", (raw) => {
      if (!liveSession || isClosed) return;
      try {
        const msg = JSON.parse(raw.toString()) as { audio?: string; text?: string };
        if (msg.audio) {
          liveSession.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: "audio/pcm;rate=16000" },
          });
        } else if (msg.text) {
          liveSession.sendRealtimeInput({ text: msg.text });
        }
      } catch (e) {
        console.error("WS client message parse error:", e);
      }
    });

    clientWs.on("close", () => {
      isClosed = true;
      try {
        liveSession?.close();
      } catch {
        // ignore close errors
      }
    });
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Denada English server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
