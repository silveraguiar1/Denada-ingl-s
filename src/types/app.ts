export type TabId =
  | "today"
  | "voice"
  | "shadowing"
  | "srs"
  | "phrases"
  | "words"
  | "tour"
  | "progress";

export type ScenarioId =
  | "welcome_rules"
  | "maintenance"
  | "tours"
  | "tours_barra_grande"
  | "checkin"
  | "breakfast"
  | "room_issues"
  | "recommendations"
  | "payments"
  | "complaint"
  | "checkout"
  | "phone_quote"
  | "small_talk";

export type VoiceScenarioId =
  | ScenarioId
  | "first_night"
  | "pool_towels_drinks"
  | "portable_speaker"
  | "cold_shower_night"
  | "power_outage"
  | "boat_tour"
  | "checkout_eve"
  | "family_kids"
  | "pre_arrival"
  | "natural_pools_tide";

export type AccentId = "american" | "british" | "australian" | "european";
export type PersonalityId = "polite" | "rushed" | "confused" | "demanding";
export type GuestSpeedId = "very_slow" | "slow" | "normal" | "natural";

export const GUEST_SPEEDS: Array<{
  id: GuestSpeedId;
  label: string;
  detail: string;
}> = [
  {
    id: "very_slow",
    label: "Bem devagar",
    detail: "Palavra por palavra, pausas claras e frases curtas (até 10 palavras)",
  },
  {
    id: "slow",
    label: "Devagar",
    detail: "Ritmo calmo, pausado e vocabulário acessível",
  },
  {
    id: "normal",
    label: "Normal",
    detail: "Velocidade de conversa clara e confortável",
  },
  {
    id: "natural",
    label: "Natural",
    detail: "Ritmo real de hóspede nativo em hotelaria",
  },
];

export function getDefaultGuestSpeed(level: number): GuestSpeedId {
  if (level <= 1) return "very_slow";
  if (level <= 3) return "slow";
  if (level === 4) return "normal";
  return "natural";
}

export interface ScenarioMeta {
  id: ScenarioId;
  title: string;
  shortTitle: string;
  description: string;
}

export interface VoiceScenarioMeta {
  id: VoiceScenarioId;
  title: string;
  shortTitle: string;
  description: string;
  isDenadaFeatured?: boolean;
}

export const SCENARIOS: ScenarioMeta[] = [
  {
    id: "welcome_rules",
    title: "Boas-vindas e regras",
    shortTitle: "Boas-vindas e regras",
    description: "Horários do café/restaurante, piscina, toalhas, Wi-Fi, TV, som e luz de emergência.",
  },
  {
    id: "maintenance",
    title: "Manutenção",
    shortTitle: "Manutenção",
    description: "Horário da equipe (8h–17h), chuveiro, ar-condicionado e troca de lâmpadas.",
  },
  {
    id: "tours",
    title: "Passeios",
    shortTitle: "Passeios",
    description: "Indicar Dia Feliz Turismo, explicar parceria independente e enviar WhatsApp.",
  },
  {
    id: "tours_barra_grande",
    title: "Passeios em Barra Grande",
    shortTitle: "Passeios em Barra Grande",
    description: "Chegada por Camamu, lanchas, Taipu de Fora (maré baixa), Algodões, Baía de Camamu e Ponta do Mutá.",
  },
  {
    id: "checkout",
    title: "Check-out",
    shortTitle: "Check-out",
    description: "Previsão de saída, check-out até 12h, conta na véspera, malas e jardineira/táxi.",
  },
  {
    id: "checkin",
    title: "Check-in, reserva e documentos",
    shortTitle: "Check-in",
    description: "Receber hóspedes, conferir passaporte, entregar chaves e explicar a pousada.",
  },
  {
    id: "breakfast",
    title: "Café da manhã e horários",
    shortTitle: "Café da manhã",
    description: "Explicar horário (8h–10h), frutas, tapioca, café e restrições alimentares.",
  },
  {
    id: "room_issues",
    title: "Wi-Fi, quarto, ar e toalhas",
    shortTitle: "Quarto e Wi-Fi",
    description: "Rede Denada (denada00), toalhas (R$ 4), frigobar vazio e manutenção.",
  },
  {
    id: "recommendations",
    title: "Indicações em Barra Grande",
    shortTitle: "Indicações",
    description: "Recomendar praias, restaurantes, passeios de lancha, jardineira e táxi.",
  },
  {
    id: "payments",
    title: "Preços, pagamento e estender estadia",
    shortTitle: "Pagamentos",
    description: "Informar diárias, cartão, Pix, conta do restaurante e estender estadia.",
  },
  {
    id: "complaint",
    title: "Reclamação de hóspede insatisfeito",
    shortTitle: "Reclamações",
    description: "Ouvir com empatia sobre barulho ou problema no quarto e resolver com calma.",
  },
  {
    id: "phone_quote",
    title: "Ligação ou WhatsApp pedindo cotação",
    shortTitle: "Cotação",
    description: "Passar disponibilidade, valores, café incluso e informações de Barra Grande.",
  },
  {
    id: "small_talk",
    title: "Conversa livre (small talk)",
    shortTitle: "Small talk",
    description: "Puxar papo natural sobre Barra Grande, clima, praias e cultura baiana.",
  },
];

export const VOICE_SCENARIOS: VoiceScenarioMeta[] = [
  {
    id: "first_night",
    title: "Primeira noite",
    shortTitle: "Primeira noite",
    description: "Hóspede pergunta horário do café, senha do Wi-Fi e se pode usar a piscina à noite.",
    isDenadaFeatured: true,
  },
  {
    id: "pool_towels_drinks",
    title: "Toalha e bebida na piscina",
    shortTitle: "Toalha e piscina",
    description: "Hóspede quer levar cerveja própria para a piscina e pede toalhas (taxa R$ 4).",
    isDenadaFeatured: true,
  },
  {
    id: "portable_speaker",
    title: "Caixinha de som",
    shortTitle: "Caixinha de som",
    description: "Hóspede está ouvindo música alta na piscina; peça com educação para desligar.",
    isDenadaFeatured: true,
  },
  {
    id: "cold_shower_night",
    title: "Chuveiro frio às 22h",
    shortTitle: "Chuveiro às 22h",
    description: "Hóspede reclama que o chuveiro queimou à noite; explique manutenção (8h–17h) e prioridade.",
    isDenadaFeatured: true,
  },
  {
    id: "power_outage",
    title: "Falta de energia",
    shortTitle: "Falta de energia",
    description: "Hóspede assustado porque a luz caiu; tranquilize sobre as luzes de emergência automáticas.",
    isDenadaFeatured: true,
  },
  {
    id: "boat_tour",
    title: "Passeio de lancha",
    shortTitle: "Passeio de lancha",
    description: "Hóspede quer passeio de barco; indique a Dia Feliz Turismo (parceira) e envie WhatsApp.",
    isDenadaFeatured: true,
  },
  {
    id: "checkout_eve",
    title: "Véspera do check-out",
    shortTitle: "Véspera check-out",
    description: "Hóspede sai às 6h para voo; oriente pagar restaurante na véspera e ofereça táxi/jardineira.",
    isDenadaFeatured: true,
  },
  {
    id: "family_kids",
    title: "Família com crianças pede sugestões",
    shortTitle: "Família com crianças",
    description: "Pais com filhos de 5 e 8 anos perguntam o que fazer durante uma semana em Barra Grande.",
    isDenadaFeatured: true,
  },
  {
    id: "pre_arrival",
    title: "Mensagem antes da chegada",
    shortTitle: "Antes da chegada",
    description: "Hóspede vem de Ilhéus; oriente o trajeto via Camamu e avise que a última lancha sai às 17h.",
    isDenadaFeatured: true,
  },
  {
    id: "natural_pools_tide",
    title: "Piscinas naturais e maré",
    shortTitle: "Piscinas e maré",
    description: "Hóspede quer ir para Taipu de Fora agora, mas está maré alta — consulte a tábua e sugira alternativa.",
    isDenadaFeatured: true,
  },
  ...SCENARIOS.map((s) => ({ ...s, isDenadaFeatured: false })),
];

export const ACCENTS: Array<{ id: AccentId; label: string; detail: string }> = [
  { id: "american", label: "Americano (EUA)", detail: "Inglês dos Estados Unidos" },
  { id: "british", label: "Britânico", detail: "Sotaque do Reino Unido" },
  { id: "australian", label: "Australiano", detail: "Sotaque descontraído da Austrália" },
  { id: "european", label: "Europeu (2ª língua)", detail: "Turista europeu falando inglês" },
];

export const PERSONALITIES: Array<{ id: PersonalityId; label: string; detail: string }> = [
  { id: "polite", label: "Educado", detail: "Paciente, simpático e tranquilo" },
  { id: "rushed", label: "Apressado", detail: "Com pressa para passeio ou táxi" },
  { id: "confused", label: "Confuso", detail: "Cansado da viagem ou com dúvidas" },
  { id: "demanding", label: "Insatisfeito", detail: "Exigente, precisa de acolhimento" },
];

export type SrsRating = "again" | "hard" | "good" | "easy";

export interface SrsCard {
  id: string;
  ptPrompt: string;
  enSentence: string;
  scenario: ScenarioId;
  level: number;
  notesPt?: string;
  intervalDays: number;
  easeFactor: number;
  repetitions: number;
  nextReviewAt: number;
  lastReviewedAt?: number;
  createdAt: number;
  source: "seed" | "voice_feedback" | "how_do_i_say" | "custom" | "vocab";
}

export interface ShadowingPhrase {
  id: string;
  scenario: ScenarioId;
  level: number;
  enSentence: string;
  ptTranslation: string;
  focusSoundPt: string;
}

export interface TranscriptEntry {
  role: "guest" | "user";
  text: string;
  timestamp: number;
}

export interface FeedbackErrorItem {
  userSaid: string;
  corrected: string;
  ptPrompt: string;
  explanationPt: string;
  errorCategory: string;
  possibleAsrGlitch?: boolean;
}

export interface FeedbackUpgradeItem {
  ptPrompt: string;
  naturalPhrase: string;
  contextPt: string;
}

export interface ConversationFeedback {
  fluencyScore: number;
  clarityScore: number;
  warmthScore: number;
  encouragementPt?: string;
  pousadaInfoAccurate?: boolean;
  pousadaAccuracyPt?: string;
  summaryPt: string;
  errors: FeedbackErrorItem[];
  hospitalityUpgrades: FeedbackUpgradeItem[];
}

export interface ConversationRecord {
  id: string;
  createdAt: number;
  scenario: VoiceScenarioId;
  accent: AccentId;
  personality: PersonalityId;
  level: number;
  durationSeconds: number;
  transcript: TranscriptEntry[];
  feedback: ConversationFeedback;
}

export interface FrequentErrorRecord {
  id: string;
  category: string;
  userSaid: string;
  corrected: string;
  explanationPt: string;
  count: number;
  lastSeenAt: number;
}

export interface DailyProgress {
  dateKey: string; // YYYY-MM-DD
  srsSeconds: number;
  shadowingSeconds: number;
  voiceSeconds: number;
  srsReviewedCount: number;
  newCardsIntroducedToday: number;
  shadowingCount: number;
  voiceCallsCount: number;
}

export type DailyXpGoal = 20 | 50 | 100;

export interface VocabWordStat {
  wordId: string;
  correctCount: number;
  wrongCount: number;
  lastPracticedAt: number;
}

export interface VocabProgressState {
  dailyXpGoal: DailyXpGoal;
  xpToday: number;
  xpDateKey: string;
  totalXp: number;
  completedLessonIds: string[];
  unitCrowns: Record<string, number>;
  wordStats: Record<string, VocabWordStat>;
  lessonsCompletedToday: number;
}

export interface AppState {
  version: number;
  level: number; // 1 to 5
  dailyNewCardLimit: 5 | 10 | 20;
  totalMinutesSpoken: number;
  streakDays: number;
  lastActiveDate: string | null;
  daily: DailyProgress;
  cards: SrsCard[];
  conversations: ConversationRecord[];
  frequentErrors: FrequentErrorRecord[];
  practicedScenarios: VoiceScenarioId[];
  vocab: VocabProgressState;
}
