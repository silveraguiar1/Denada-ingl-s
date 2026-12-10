import { MESSAGE_TEMPLATES } from "./pousadaKnowledge";
import { POUSADA_PHOTOS, PousadaPhotoMeta } from "./pousadaPhotos";
import { STARTER_SHADOWING_PHRASES } from "./seedPhrases";
import { ALL_VOCAB_WORDS, getVocabWordById, VocabWord } from "./vocabUnits";
import {
  AppState,
  ScenarioId,
  ShadowingPhrase,
  VocabProgressState,
  VoiceScenarioId,
} from "../types/app";

export type TrailNodeKind =
  | "words"
  | "phrases"
  | "respond_guest"
  | "unit_review"
  | "voice_challenge";

export interface TrailNode {
  id: string;
  unitId: string;
  index: number;
  kind: TrailNodeKind;
  title: string;
  subtitle: string;
}

export interface GuestRoundPrompt {
  id: string;
  guestEn: string;
  guestPt: string;
  correctReplyEn: string;
  replyPt: string;
  wrongRepliesEn: [string, string];
  scenario: ScenarioId;
}

export interface TrailUnit {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  photo: PousadaPhotoMeta;
  accentHex: string;
  shadowHex: string;
  badgeClass: string;
  bgTintClass: string;
  voiceScenarioId: VoiceScenarioId;
  voiceScenarioLabel: string;
  wordIds: string[];
  phrases: ShadowingPhrase[];
  guestRounds: GuestRoundPrompt[];
  nodes: TrailNode[];
}

export type TrailExerciseType =
  | "listen_pick_en"
  | "pick_pt"
  | "match_pairs"
  | "build_sentence"
  | "fill_blank"
  | "speak_word"
  | "shadowing_speak"
  | "listen_type"
  | "respond_pick"
  | "respond_build"
  | "respond_speak";

export interface TrailExercise {
  id: string;
  type: TrailExerciseType;
  itemId: string;
  en: string;
  pt: string;
  exampleEn: string;
  examplePt: string;
  scenario: ScenarioId;
  promptPt: string;
  audioText?: string;
  guestQuestionEn?: string;
  guestQuestionPt?: string;
  options?: Array<{ id: string; label: string; isCorrect: boolean }>;
  pairs?: Array<{ wordId: string; en: string; pt: string }>;
  sentenceBlocks?: string[];
  targetSentence?: string;
  blankSentenceEn?: string;
  expectedText?: string;
}

function getMessageSnippetPhrases(
  templateId: string,
  scenario: ScenarioId
): ShadowingPhrase[] {
  const tpl = MESSAGE_TEMPLATES.find((t) => t.id === templateId);
  if (!tpl) return [];
  if (templateId === "welcome_guide") {
    return [
      {
        id: "tpl-welcome-1",
        scenario,
        level: 1,
        enSentence: "If you have any questions or special requests, just message us here.",
        ptTranslation: "Se tiver qualquer dúvida ou pedido especial, é só mandar mensagem aqui.",
        focusSoundPt: "Frase do Welcome Guide oficial do WhatsApp.",
      },
    ];
  }
  if (templateId === "boat_tour") {
    return [
      {
        id: "tpl-boat-1",
        scenario,
        level: 1,
        enSentence:
          "For boat tours in Barra Grande, Pousada Denada recommends our partner Dia Feliz Turismo.",
        ptTranslation:
          "Para passeios de lancha em Barra Grande, a Pousada Denada indica nossa parceira Dia Feliz Turismo.",
        focusSoundPt: "Frase oficial do modelo Boat Tour.",
      },
    ];
  }
  return [
    {
      id: "tpl-checkout-1",
      scenario,
      level: 1,
      enSentence: "Thank you so much for choosing Pousada Denada!",
      ptTranslation: "Muito obrigado por escolher a Pousada Denada!",
      focusSoundPt: "Fechamento oficial do lembrete de check-out.",
    },
  ];
}

function pickPhrasesByFilter(
  predicate: (p: ShadowingPhrase) => boolean,
  extras: ShadowingPhrase[] = []
): ShadowingPhrase[] {
  const list = [...STARTER_SHADOWING_PHRASES.filter(predicate), ...extras];
  const seen = new Set<string>();
  return list.filter((item) => {
    const key = item.enSentence.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function makeUnitNodes(
  unitNumber: number,
  unitId: string,
  voiceLabel: string
): TrailNode[] {
  return [
    {
      id: `trail-u${unitNumber}-words`,
      unitId,
      index: 0,
      kind: "words",
      title: "Lição de palavras",
      subtitle: "Vocabulário com áudio, pares e fala",
    },
    {
      id: `trail-u${unitNumber}-phrases`,
      unitId,
      index: 1,
      kind: "phrases",
      title: "Lição de frases",
      subtitle: "Ouvir, montar blocos, lacuna e repetir",
    },
    {
      id: `trail-u${unitNumber}-respond`,
      unitId,
      index: 2,
      kind: "respond_guest",
      title: "Responda ao hóspede",
      subtitle: "Ouça a pergunta, responda e fale em voz alta",
    },
    {
      id: `trail-u${unitNumber}-review`,
      unitId,
      index: 3,
      kind: "unit_review",
      title: "Revisão da unidade",
      subtitle: "Mistura tudo e reforça o que errou",
    },
    {
      id: `trail-u${unitNumber}-voice`,
      unitId,
      index: 4,
      kind: "voice_challenge",
      title: "Desafio de voz",
      subtitle: voiceLabel,
    },
  ];
}

export const TRAIL_UNITS: TrailUnit[] = [
  {
    id: "trail_u1",
    number: 1,
    title: "Chegada e check-in",
    subtitle: "Receber o hóspede, documentos, chaves e bagagem",
    photo: POUSADA_PHOTOS.quartoBangalo,
    accentHex: "#F59E0B",
    shadowHex: "#B45309",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/35",
    bgTintClass: "from-amber-500/20 to-[#161C20]",
    voiceScenarioId: "checkin",
    voiceScenarioLabel: "Check-in com hóspede ao vivo",
    wordIds: [
      "u1-reservation",
      "u1-front-desk",
      "u1-key",
      "u1-room",
      "u1-suite",
      "u1-bungalow",
      "u1-luggage",
      "u1-passport",
      "u1-checkin",
      "u6-to-help",
    ],
    phrases: pickPhrasesByFilter(
      (p) => p.scenario === "checkin" || p.scenario === "phone_quote",
      getMessageSnippetPhrases("welcome_guide", "checkin")
    ),
    guestRounds: [
      {
        id: "guest-u1-1",
        guestEn: "Hi! I have a reservation under Sarah Miller. Is my room ready?",
        guestPt: "Oi! Tenho uma reserva em nome de Sarah Miller. Meu quarto já está pronto?",
        correctReplyEn: "Welcome to Pousada Denada! Your room is ready. Here is your key.",
        replyPt: "Bem-vinda à Pousada Denada! Seu quarto está pronto. Aqui está sua chave.",
        wrongRepliesEn: [
          "Check-out is by 12 p.m. and portable speakers aren't allowed.",
          "The pool is closed now, please pay the restaurant bill tomorrow.",
        ],
        scenario: "checkin",
      },
      {
        id: "guest-u1-2",
        guestEn: "Do you need to see my passport for check-in?",
        guestPt: "Você precisa ver meu passaporte para o check-in?",
        correctReplyEn: "May I see your passport or ID, please?",
        replyPt: "Posso ver seu passaporte ou documento de identidade, por favor?",
        wrongRepliesEn: [
          "No, just throw toilet paper in the trash bin.",
          "Breakfast is served from 8 to 10 a.m.",
        ],
        scenario: "checkin",
      },
      {
        id: "guest-u1-3",
        guestEn: "We arrived early and have heavy bags. Can we leave them here?",
        guestPt: "Chegamos cedo e temos malas pesadas. Podemos deixar aqui?",
        correctReplyEn:
          "We can store your luggage at the reception until your room is ready.",
        replyPt: "Podemos guardar suas malas na recepção até seu quarto ficar pronto.",
        wrongRepliesEn: [
          "Our maintenance team works from 8 a.m. to 5 p.m.",
          "Please bring cash or Pix for the boat tour.",
        ],
        scenario: "checkin",
      },
    ],
    nodes: makeUnitNodes(1, "trail_u1", "Check-in na recepção"),
  },
  {
    id: "trail_u2",
    number: 2,
    title: "Quarto e Wi-Fi",
    subtitle: "Rede Denada (denada00), mosquiteiro, TV e frigobar",
    photo: POUSADA_PHOTOS.quartoBangalo,
    accentHex: "#10B981",
    shadowHex: "#047857",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
    bgTintClass: "from-emerald-500/20 to-[#161C20]",
    voiceScenarioId: "first_night",
    voiceScenarioLabel: "Primeira noite e dúvidas do quarto",
    wordIds: [
      "u2-bed",
      "u2-pillow",
      "u2-towel",
      "u2-blanket",
      "u2-mosquito-net",
      "u2-ac",
      "u2-minibar",
      "u2-hammock",
      "u2-remote-control",
      "u2-password",
    ],
    phrases: pickPhrasesByFilter(
      (p) =>
        (p.scenario === "room_issues" &&
          !p.enSentence.toLowerCase().includes("maintenance") &&
          !p.enSentence.toLowerCase().includes("power outage")) ||
        p.id === "shad-denada-welcome-5" ||
        p.id === "shad-denada-welcome-7" ||
        p.id === "shad-denada-welcome-8"
    ),
    guestRounds: [
      {
        id: "guest-u2-1",
        guestEn: "Excuse me, what is the Wi-Fi network and password?",
        guestPt: "Com licença, qual é a rede Wi-Fi e a senha?",
        correctReplyEn: "The Wi-Fi network is Denada and the password is denada00.",
        replyPt: "A rede Wi-Fi é Denada e a senha é denada00.",
        wrongRepliesEn: [
          "The Wi-Fi is only available at the restaurant until noon.",
          "You need to pay 4 reais for the Wi-Fi password.",
        ],
        scenario: "room_issues",
      },
      {
        id: "guest-u2-2",
        guestEn: "The minibar in our bungalow is empty. Can we put our own water inside?",
        guestPt: "O frigobar do nosso bangalô está vazio. Podemos colocar nossa própria água?",
        correctReplyEn:
          "The minibar is empty, so feel free to put your own things in it.",
        replyPt: "O frigobar vem vazio, fique à vontade para colocar suas coisas nele.",
        wrongRepliesEn: [
          "No, outside water is forbidden inside your bedroom.",
          "Maintenance will fill the minibar at 8 a.m.",
        ],
        scenario: "welcome_rules",
      },
      {
        id: "guest-u2-3",
        guestEn: "Does the TV in the room have Netflix or streaming apps?",
        guestPt: "A TV do quarto tem Netflix ou aplicativos de streaming?",
        correctReplyEn: "The TV has streaming apps like Netflix and Prime Video.",
        replyPt: "A TV tem aplicativos de streaming como Netflix e Prime Video.",
        wrongRepliesEn: [
          "Sorry, we don't have TVs in the bungalows.",
          "You can only watch TV in the pool area until 8 p.m.",
        ],
        scenario: "welcome_rules",
      },
    ],
    nodes: makeUnitNodes(2, "trail_u2", "Primeira noite no quarto"),
  },
  {
    id: "trail_u3",
    number: 3,
    title: "Café da manhã e restaurante",
    subtitle: "Café 8h–10h em bandeja e restaurante 12h–21h",
    photo: POUSADA_PHOTOS.cafeMesa,
    accentHex: "#F97316",
    shadowHex: "#C2410C",
    badgeClass: "bg-orange-500/15 text-orange-300 border-orange-500/35",
    bgTintClass: "from-orange-500/20 to-[#161C20]",
    voiceScenarioId: "breakfast",
    voiceScenarioLabel: "Café da manhã e restaurante",
    wordIds: [
      "u3-breakfast",
      "u3-lunch",
      "u3-dinner",
      "u3-juice",
      "u3-fruit",
      "u3-bread",
      "u3-cake",
      "u3-tray",
      "u3-coffee",
      "u3-tea",
      "u3-drink",
    ],
    phrases: pickPhrasesByFilter(
      (p) =>
        p.scenario === "breakfast" ||
        p.id === "shad-denada-welcome-1" ||
        p.id === "shad-denada-welcome-2" ||
        p.id === "shad-denada-comum-2"
    ),
    guestRounds: [
      {
        id: "guest-u3-1",
        guestEn: "What time is breakfast served, and can we have it in our room?",
        guestPt: "Que horas é o café da manhã e podemos tomar no quarto?",
        correctReplyEn:
          "Breakfast is served from 8 to 10 a.m. on a tray in our restaurant.",
        replyPt: "O café da manhã é servido das 8h às 10h em bandeja no nosso restaurante.",
        wrongRepliesEn: [
          "Breakfast starts at 6 a.m. and is always delivered to your bed.",
          "Breakfast is from 7 to 10 a.m. by the pool.",
        ],
        scenario: "breakfast",
      },
      {
        id: "guest-u3-2",
        guestEn: "Is the restaurant open for lunch and dinner?",
        guestPt: "O restaurante abre para almoço e jantar?",
        correctReplyEn:
          "The restaurant is open for lunch and dinner from noon to 9 p.m.",
        replyPt: "O restaurante abre para almoço e jantar do meio-dia às 21h.",
        wrongRepliesEn: [
          "The restaurant closes at 5 p.m. with the maintenance team.",
          "We only serve breakfast, no lunch or dinner.",
        ],
        scenario: "welcome_rules",
      },
      {
        id: "guest-u3-3",
        guestEn: "What kind of food do you serve for breakfast?",
        guestPt: "Que tipo de comida vocês servem no café da manhã?",
        correctReplyEn:
          "Breakfast includes fresh tropical fruit, juice, cakes and homemade bread.",
        replyPt: "O café inclui frutas tropicais frescas, suco, bolos e pão caseiro.",
        wrongRepliesEn: [
          "Please bring your own fruit from the supermarket.",
          "Only coffee and water are included in your stay.",
        ],
        scenario: "breakfast",
      },
    ],
    nodes: makeUnitNodes(3, "trail_u3", "Atendimento no café e restaurante"),
  },
  {
    id: "trail_u4",
    number: 4,
    title: "Piscina e boa convivência",
    subtitle: "Piscina até 20h, toalhas R$ 4, bebidas do bar e silêncio",
    photo: POUSADA_PHOTOS.piscinaJardim,
    accentHex: "#06B6D4",
    shadowHex: "#0E7490",
    badgeClass: "bg-cyan-500/15 text-cyan-300 border-cyan-500/35",
    bgTintClass: "from-cyan-500/20 to-[#161C20]",
    voiceScenarioId: "pool_towels_drinks",
    voiceScenarioLabel: "Toalhas, bebidas e silêncio na piscina",
    wordIds: [
      "u4-pool",
      "u4-sun-lounger",
      "u4-beach-umbrella",
      "u4-sunscreen",
      "u4-beach",
      "u4-wave",
      "u4-sand",
      "u4-to-swim",
      "u4-shade",
      "u4-palm-tree",
    ],
    phrases: pickPhrasesByFilter(
      (p) =>
        p.id === "shad-denada-welcome-3" ||
        p.id === "shad-denada-welcome-4" ||
        p.id === "shad-denada-welcome-6" ||
        p.id === "shad-denada-welcome-9" ||
        p.id.startsWith("shad-denada-piscina-") ||
        p.id === "shad-denada-comum-1" ||
        p.id === "shad-denada-comum-3" ||
        (p.scenario === "complaint" &&
          (p.enSentence.toLowerCase().includes("speaker") ||
            p.enSentence.toLowerCase().includes("pool")))
    ),
    guestRounds: [
      {
        id: "guest-u4-1",
        guestEn: "Can I get two pool towels? Are they free?",
        guestPt: "Posso pegar duas toalhas de piscina? Elas são gratuitas?",
        correctReplyEn:
          "We have pool towels. There's a cleaning fee of 4 reais per towel.",
        replyPt: "Temos toalhas de piscina. Há uma taxa de higienização de 4 reais por toalha.",
        wrongRepliesEn: [
          "Pool towels cost 20 reais and can only be used inside the room.",
          "We don't provide towels for the pool or the beach.",
        ],
        scenario: "welcome_rules",
      },
      {
        id: "guest-u4-2",
        guestEn: "Can we bring our own cooler with beers to the pool?",
        guestPt: "Podemos levar nosso próprio cooler com cervejas para a piscina?",
        correctReplyEn: "By the pool, drinks have to be ordered from our bar.",
        replyPt: "Na piscina, as bebidas precisam ser pedidas no nosso bar.",
        wrongRepliesEn: [
          "Yes, you can bring any drinks from the supermarket to the pool.",
          "The pool closes at 5 p.m. and has no bar service.",
        ],
        scenario: "welcome_rules",
      },
      {
        id: "guest-u4-3",
        guestEn: "Is it okay if I play music on my Bluetooth speaker by the pool?",
        guestPt: "Tudo bem se eu colocar música na minha caixinha Bluetooth na piscina?",
        correctReplyEn:
          "I'm sorry, portable speakers aren't allowed. We like to keep it quiet.",
        replyPt: "Desculpe, caixinhas de som não são permitidas. Gostamos de manter o silêncio.",
        wrongRepliesEn: [
          "Sure, you can play loud music until 10 p.m.",
          "Yes, as long as you pay a 4 reais fee.",
        ],
        scenario: "welcome_rules",
      },
    ],
    nodes: makeUnitNodes(4, "trail_u4", "Regras de convivência na piscina"),
  },
  {
    id: "trail_u5",
    number: 5,
    title: "Manutenção e imprevistos",
    subtitle: "Equipe 8h–17h, prioridade pela manhã e luz de emergência",
    photo: POUSADA_PHOTOS.quartoBangalo,
    accentHex: "#F43F5E",
    shadowHex: "#BE123C",
    badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/35",
    bgTintClass: "from-rose-500/20 to-[#161C20]",
    voiceScenarioId: "cold_shower_night",
    voiceScenarioLabel: "Chuveiro frio às 22h e imprevistos",
    wordIds: [
      "u2-shower",
      "u2-light-bulb",
      "u6-to-fix",
      "u6-to-check",
      "u6-to-wait",
      "u2-ac",
      "u6-to-help",
    ],
    phrases: pickPhrasesByFilter(
      (p) =>
        p.scenario === "maintenance" ||
        p.id === "shad-denada-welcome-10" ||
        (p.scenario === "room_issues" &&
          (p.enSentence.toLowerCase().includes("maintenance") ||
            p.enSentence.toLowerCase().includes("power outage") ||
            p.enSentence.toLowerCase().includes("trash bin"))) ||
        (p.scenario === "complaint" &&
          !p.enSentence.toLowerCase().includes("speaker") &&
          !p.enSentence.toLowerCase().includes("pool"))
    ),
    guestRounds: [
      {
        id: "guest-u5-1",
        guestEn: "It's 10 p.m. and my shower water is completely cold! Can someone fix it now?",
        guestPt: "São 22h e a água do meu chuveiro está gelada! Alguém pode consertar agora?",
        correctReplyEn:
          "I'm sorry about the shower. I'll log it and we'll fix it first thing tomorrow morning.",
        replyPt: "Sinto muito pelo chuveiro. Vou registrar e vamos consertar logo cedo amanhã.",
        wrongRepliesEn: [
          "Our maintenance team works 24 hours, wait five minutes.",
          "Cold showers are normal here, please buy a heater.",
        ],
        scenario: "maintenance",
      },
      {
        id: "guest-u5-2",
        guestEn: "The power just went out in our room! What should we do?",
        guestPt: "A energia acabou de cair no nosso quarto! O que devemos fazer?",
        correctReplyEn:
          "If the power goes out, the emergency lights turn on automatically.",
        replyPt: "Se faltar energia, as luzes de emergência acendem automaticamente.",
        wrongRepliesEn: [
          "Leave your room immediately and wait at the pier.",
          "Use your portable speaker light until morning.",
        ],
        scenario: "welcome_rules",
      },
      {
        id: "guest-u5-3",
        guestEn: "When does your maintenance team work? A light bulb burnt out.",
        guestPt: "Que horas a equipe de manutenção trabalha? Uma lâmpada queimou.",
        correctReplyEn: "Our maintenance team works from 8 a.m. to 5 p.m.",
        replyPt: "Nossa equipe de manutenção trabalha das 8h às 17h.",
        wrongRepliesEn: [
          "Maintenance only works on Mondays from noon to 9 p.m.",
          "You can change the light bulb yourself with the remote control.",
        ],
        scenario: "maintenance",
      },
    ],
    nodes: makeUnitNodes(5, "trail_u5", "Atender problema de manutenção à noite"),
  },
  {
    id: "trail_u6",
    number: 6,
    title: "Passeios em Barra Grande",
    subtitle: "Camamu, maré baixa em Taipu, Dia Feliz Turismo e pôr do sol",
    photo: POUSADA_PHOTOS.piscinaPraia,
    accentHex: "#8B5CF6",
    shadowHex: "#6D28D9",
    badgeClass: "bg-violet-500/15 text-violet-300 border-violet-500/35",
    bgTintClass: "from-violet-500/20 to-[#161C20]",
    voiceScenarioId: "family_kids",
    voiceScenarioLabel: "Sugerir passeios para família e crianças",
    wordIds: [
      "u5-tide",
      "u5-low-tide",
      "u5-high-tide",
      "u5-natural-pools",
      "u5-snorkel",
      "u5-mask",
      "u5-boat",
      "u5-speedboat",
      "u5-schooner",
      "u5-pier",
      "u5-sunset",
      "u5-swallows",
      "u5-trail",
      "u5-island",
      "u5-bay",
      "u5-quad-bike",
      "u5-repellent",
      "u5-cash",
      "u3-fish",
      "u6-to-book",
      "u6-to-recommend",
      "u6-to-arrive",
    ],
    phrases: pickPhrasesByFilter(
      (p) =>
        p.scenario === "tours_barra_grande" ||
        p.scenario === "tours" ||
        p.scenario === "recommendations" ||
        p.id === "shad-denada-comum-4",
      getMessageSnippetPhrases("boat_tour", "tours")
    ),
    guestRounds: [
      {
        id: "guest-u6-1",
        guestEn: "We're coming from Ilhéus tomorrow. When is the last boat from Camamu?",
        guestPt: "Viemos de Ilhéus amanhã. Que horas sai a última lancha de Camamu?",
        correctReplyEn:
          "Speedboats leave every hour, and the last one leaves at 5 p.m.",
        replyPt: "As lanchas saem de hora em hora e a última sai às 17h.",
        wrongRepliesEn: [
          "Speedboats run all night until midnight.",
          "The last speedboat leaves at 9 p.m. after dinner.",
        ],
        scenario: "tours_barra_grande",
      },
      {
        id: "guest-u6-2",
        guestEn: "Can we go to the Taipu de Fora natural pools right now at high tide?",
        guestPt: "Podemos ir às piscinas naturais de Taipu de Fora agora na maré alta?",
        correctReplyEn:
          "The natural pools in Taipu de Fora depend on low tide. Let me check the tide table for you.",
        replyPt:
          "As piscinas naturais de Taipu de Fora dependem da maré baixa. Vou ver a tábua de marés.",
        wrongRepliesEn: [
          "Yes, high tide is the best time to watch the fish.",
          "No, Taipu de Fora is closed on weekends.",
        ],
        scenario: "tours_barra_grande",
      },
      {
        id: "guest-u6-3",
        guestEn: "Who operates boat tours in Camamu Bay? Should we book a schooner with kids?",
        guestPt: "Quem opera os passeios de barco na Baía de Camamu? Melhor escuna com crianças?",
        correctReplyEn:
          "For boat tours, we recommend our partner, Dia Feliz Turismo. For families with kids, a speedboat tour is more fun than a schooner.",
        replyPt:
          "Para passeios de barco indicamos nossa parceira Dia Feliz Turismo. Para famílias com crianças, a lancha é mais divertida que a escuna.",
        wrongRepliesEn: [
          "A schooner is always faster and Pousada Denada operates the boats directly.",
          "Any random boat at the pier is fine, we don't have a partner.",
        ],
        scenario: "tours_barra_grande",
      },
    ],
    nodes: makeUnitNodes(6, "trail_u6", "Passeios e família em Barra Grande"),
  },
  {
    id: "trail_u7",
    number: 7,
    title: "Check-out e despedida",
    subtitle: "Saída até 12h, conta do restaurante, malas e jardineira",
    photo: POUSADA_PHOTOS.cafeBandeja,
    accentHex: "#EC4899",
    shadowHex: "#BE185D",
    badgeClass: "bg-pink-500/15 text-pink-300 border-pink-500/35",
    bgTintClass: "from-pink-500/20 to-[#161C20]",
    voiceScenarioId: "checkout_eve",
    voiceScenarioLabel: "Véspera do check-out e transporte",
    wordIds: [
      "u1-bill",
      "u1-receipt",
      "u1-checkout",
      "u6-to-leave",
      "u6-to-pay",
      "u6-to-call",
    ],
    phrases: pickPhrasesByFilter(
      (p) =>
        p.scenario === "checkout" ||
        p.scenario === "payments" ||
        p.scenario === "small_talk",
      getMessageSnippetPhrases("checkout_reminder", "checkout")
    ),
    guestRounds: [
      {
        id: "guest-u7-1",
        guestEn: "We are leaving tomorrow at 6 a.m. before breakfast. When should we pay our restaurant bill?",
        guestPt: "Vamos sair amanhã às 6h antes do café. Quando devemos pagar a conta do restaurante?",
        correctReplyEn:
          "If you're leaving before breakfast, please pay the bill the night before.",
        replyPt: "Se for sair antes do café da manhã, por favor pague a conta na noite anterior.",
        wrongRepliesEn: [
          "Just pay at 6 a.m. at the restaurant table.",
          "Check-out is always at 5 p.m. and bills are free.",
        ],
        scenario: "checkout",
      },
      {
        id: "guest-u7-2",
        guestEn: "What time is check-out tomorrow, and can you call transport to the pier?",
        guestPt: "Que horas é o check-out amanhã e vocês chamam transporte até o píer?",
        correctReplyEn:
          "Check-out is by 12 p.m. Should I call a taxi or a jardineira for you?",
        replyPt: "O check-out é até as 12h. Devo chamar um táxi ou uma jardineira para você?",
        wrongRepliesEn: [
          "Check-out is by 8 a.m. and you have to walk with your luggage.",
          "Speedboats come directly to the pool.",
        ],
        scenario: "checkout",
      },
      {
        id: "guest-u7-3",
        guestEn: "Thank you for everything, Silvestre! We loved Pousada Denada.",
        guestPt: "Obrigado por tudo, Silvestre! Nós amamos a Pousada Denada.",
        correctReplyEn: "Thank you for staying with us! Have a safe trip.",
        replyPt: "Obrigado por se hospedar conosco! Tenha uma ótima viagem.",
        wrongRepliesEn: [
          "Your passport is still at the restaurant.",
          "Remember portable speakers are not allowed.",
        ],
        scenario: "checkout",
      },
    ],
    nodes: makeUnitNodes(7, "trail_u7", "Véspera de check-out e despedida"),
  },
];

export const ALL_TRAIL_NODES: TrailNode[] = TRAIL_UNITS.flatMap((u) => u.nodes);

export function isTrailNodeCompleted(
  state: AppState,
  unit: TrailUnit,
  node: TrailNode
): boolean {
  if (node.kind === "voice_challenge") {
    return (
      state.practicedScenarios.includes(unit.voiceScenarioId) ||
      state.vocab.completedLessonIds.includes(node.id)
    );
  }
  return state.vocab.completedLessonIds.includes(node.id);
}

export function isTrailNodeUnlocked(
  state: AppState,
  unitIndex: number,
  nodeIndex: number
): boolean {
  const unit = TRAIL_UNITS[unitIndex];
  if (!unit) return false;

  if (nodeIndex === 0) {
    if (unitIndex === 0) return true;
    const prevUnit = TRAIL_UNITS[unitIndex - 1];
    // IMPORTANT (Etapa 1): Voice Challenge (index 4) does NOT block advancing to the next unit!
    // Finishing Revisão da unidade (index 3) unlocks the next unit.
    const prevReviewNode = prevUnit.nodes[3];
    return isTrailNodeCompleted(state, prevUnit, prevReviewNode);
  }

  const prevNodeInUnit = unit.nodes[nodeIndex - 1];
  return isTrailNodeCompleted(state, unit, prevNodeInUnit);
}

export function getNextActiveTrailTarget(state: AppState): {
  unit: TrailUnit;
  node: TrailNode;
  unitIndex: number;
  nodeIndex: number;
} {
  // First look for the first unlocked, incomplete interactive lesson (0..3)
  for (let u = 0; u < TRAIL_UNITS.length; u++) {
    const unit = TRAIL_UNITS[u];
    for (let n = 0; n < unit.nodes.length - 1; n++) {
      const node = unit.nodes[n];
      if (
        isTrailNodeUnlocked(state, u, n) &&
        !isTrailNodeCompleted(state, unit, node)
      ) {
        return { unit, node, unitIndex: u, nodeIndex: n };
      }
    }
  }
  // If all interactive lessons are done, check voice challenges
  for (let u = 0; u < TRAIL_UNITS.length; u++) {
    const unit = TRAIL_UNITS[u];
    const n = unit.nodes.length - 1;
    const node = unit.nodes[n];
    if (isTrailNodeUnlocked(state, u, n) && !isTrailNodeCompleted(state, unit, node)) {
      return { unit, node, unitIndex: u, nodeIndex: n };
    }
  }
  // Everything complete: return U1 words for replay
  return {
    unit: TRAIL_UNITS[0],
    node: TRAIL_UNITS[0].nodes[0],
    unitIndex: 0,
    nodeIndex: 0,
  };
}

function shuffleDet<T>(items: T[], seedOffset = 0): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j =
      Math.floor(
        ((Math.sin(i * 9301 + seedOffset * 49297 + 233) + 1) / 2) * (i + 1)
      ) %
      (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickWordDistractors(
  target: VocabWord,
  count: number,
  seed: number
): VocabWord[] {
  const sameUnit = ALL_VOCAB_WORDS.filter(
    (w) => w.id !== target.id && w.unitId === target.unitId
  );
  const other = ALL_VOCAB_WORDS.filter(
    (w) => w.id !== target.id && w.unitId !== target.unitId
  );
  const pool = [...shuffleDet(sameUnit, seed), ...shuffleDet(other, seed + 5)];
  const chosen: VocabWord[] = [];
  const used = new Set<string>([target.en.toLowerCase(), target.pt.toLowerCase()]);
  for (const cand of pool) {
    if (chosen.length >= count) break;
    if (!used.has(cand.en.toLowerCase()) && !used.has(cand.pt.toLowerCase())) {
      used.add(cand.en.toLowerCase());
      used.add(cand.pt.toLowerCase());
      chosen.push(cand);
    }
  }
  return chosen;
}

function createBlankForPhrase(
  phrase: ShadowingPhrase,
  unitWords: VocabWord[]
): { blankSentenceEn: string; answer: string; distractors: string[] } {
  const lower = phrase.enSentence.toLowerCase();
  for (const w of unitWords) {
    const term = w.en.replace(/^to\s+/i, "");
    const regex = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    if (regex.test(lower)) {
      const match = phrase.enSentence.match(regex);
      if (match) {
        const blanked = phrase.enSentence.replace(regex, "___");
        const distractors = pickWordDistractors(w, 3, term.length * 13).map((d) =>
          d.en.replace(/^to\s+/i, "")
        );
        return { blankSentenceEn: blanked, answer: match[0], distractors };
      }
    }
  }

  // Fallback: blank the longest meaningful word in the sentence
  const words = phrase.enSentence
    .split(/\s+/)
    .map((tok) => tok.replace(/[^a-zA-Z0-9-]/g, ""))
    .filter((tok) => tok.length >= 4);
  const chosen = words[words.length - 1] || "Denada";
  const regex = new RegExp(`\\b${chosen}\\b`);
  const blanked = phrase.enSentence.replace(regex, "___");
  const fallbackDistractors = ["breakfast", "towels", "airport", "tomorrow"]
    .filter((d) => d.toLowerCase() !== chosen.toLowerCase())
    .slice(0, 3);
  return {
    blankSentenceEn: blanked.includes("___") ? blanked : `${phrase.enSentence} (___)`,
    answer: chosen,
    distractors: fallbackDistractors,
  };
}

export function buildTrailNodeExercises(
  unit: TrailUnit,
  nodeKind: Exclude<TrailNodeKind, "voice_challenge">,
  vocab: VocabProgressState
): TrailExercise[] {
  const unitWords = unit.wordIds
    .map((id) => getVocabWordById(id))
    .filter((w): w is VocabWord => Boolean(w));

  const unitPhrases =
    unit.phrases.length > 0 ? unit.phrases : STARTER_SHADOWING_PHRASES.slice(0, 6);

  const wrongSet = new Set(vocab.wrongItemIds || []);
  const sortByErrorPriority = <T extends { id: string }>(items: T[]): T[] => {
    return [...items].sort((a, b) => {
      const aErr =
        (wrongSet.has(a.id) ? 10 : 0) + (vocab.wordStats[a.id]?.wrongCount || 0);
      const bErr =
        (wrongSet.has(b.id) ? 10 : 0) + (vocab.wordStats[b.id]?.wrongCount || 0);
      return bErr - aErr;
    });
  };

  const seedBase = unit.number * 131 + (vocab.lessonsCompletedToday + 1) * 19;

  // ---------- 1. LIÇÃO DE PALAVRAS ----------
  if (nodeKind === "words") {
    const words = unitWords.length > 0 ? unitWords : ALL_VOCAB_WORDS.slice(0, 8);
    const getW = (i: number) => words[i % words.length];
    const ex: TrailExercise[] = [];

    const addListenEn = (idx: number) => {
      const w = getW(idx);
      const dist = pickWordDistractors(w, 3, seedBase + idx * 7);
      ex.push({
        id: `w-listen-${idx}-${w.id}`,
        type: "listen_pick_en",
        itemId: w.id,
        en: w.en,
        pt: w.pt,
        exampleEn: w.exampleEn,
        examplePt: w.examplePt,
        scenario: w.scenario,
        promptPt: "Ouça o áudio e toque na palavra correta em inglês:",
        audioText: w.en,
        options: shuffleDet(
          [
            { id: w.id, label: w.en, isCorrect: true },
            ...dist.map((d) => ({ id: d.id, label: d.en, isCorrect: false })),
          ],
          seedBase + idx
        ),
      });
    };

    const addPickPt = (idx: number) => {
      const w = getW(idx);
      const dist = pickWordDistractors(w, 3, seedBase + idx * 11);
      ex.push({
        id: `w-pt-${idx}-${w.id}`,
        type: "pick_pt",
        itemId: w.id,
        en: w.en,
        pt: w.pt,
        exampleEn: w.exampleEn,
        examplePt: w.examplePt,
        scenario: w.scenario,
        promptPt: "Qual é a tradução em português?",
        audioText: w.en,
        options: shuffleDet(
          [
            { id: w.id, label: w.pt, isCorrect: true },
            ...dist.map((d) => ({ id: d.id, label: d.pt, isCorrect: false })),
          ],
          seedBase + idx + 2
        ),
      });
    };

    const addSpeak = (idx: number, useSentence = false) => {
      const w = getW(idx);
      const target = useSentence ? w.exampleEn : w.en;
      ex.push({
        id: `w-speak-${idx}-${w.id}`,
        type: "speak_word",
        itemId: w.id,
        en: w.en,
        pt: w.pt,
        exampleEn: w.exampleEn,
        examplePt: w.examplePt,
        scenario: w.scenario,
        promptPt: useSentence
          ? "Agora fale esta frase útil do atendimento em voz alta:"
          : "Pronuncie esta palavra em inglês no microfone:",
        audioText: target,
        expectedText: target,
      });
    };

    addListenEn(0);
    addPickPt(1);
    addSpeak(0, false); // Spoken #1

    const pairSlice = words.slice(0, 4);
    ex.push({
      id: `w-match-${unit.id}`,
      type: "match_pairs",
      itemId: pairSlice[0].id,
      en: pairSlice[0].en,
      pt: pairSlice[0].pt,
      exampleEn: pairSlice[0].exampleEn,
      examplePt: pairSlice[0].examplePt,
      scenario: pairSlice[0].scenario,
      promptPt: "Relacione os pares em inglês e português:",
      pairs: pairSlice.map((w) => ({ wordId: w.id, en: w.en, pt: w.pt })),
    });

    {
      const w = getW(2);
      const tokens = w.exampleEn.split(/\s+/).filter(Boolean);
      const extra = ["today", "always"].filter(
        (x) => !w.exampleEn.toLowerCase().includes(x)
      );
      ex.push({
        id: `w-build-${w.id}`,
        type: "build_sentence",
        itemId: w.id,
        en: w.en,
        pt: w.pt,
        exampleEn: w.exampleEn,
        examplePt: w.examplePt,
        scenario: w.scenario,
        promptPt: "Monte a frase de atendimento com os blocos:",
        audioText: w.exampleEn,
        sentenceBlocks: shuffleDet([...tokens, ...extra.slice(0, 1)], seedBase + 21),
        targetSentence: w.exampleEn,
      });
    }

    {
      const w = getW(3);
      const dist = pickWordDistractors(w, 3, seedBase + 33);
      ex.push({
        id: `w-blank-${w.id}`,
        type: "fill_blank",
        itemId: w.id,
        en: w.en,
        pt: w.pt,
        exampleEn: w.exampleEn,
        examplePt: w.examplePt,
        scenario: w.scenario,
        promptPt: "Complete a frase com a palavra certa:",
        audioText: w.exampleEn,
        blankSentenceEn: w.blankSentenceEn,
        options: shuffleDet(
          [
            { id: w.id, label: w.en, isCorrect: true },
            ...dist.map((d) => ({ id: d.id, label: d.en, isCorrect: false })),
          ],
          seedBase + 35
        ),
      });
    }

    addListenEn(4);
    addSpeak(5, true); // Spoken #2 (full sentence)
    addPickPt(6);

    {
      const w = getW(7);
      ex.push({
        id: `w-type-${w.id}`,
        type: "listen_type",
        itemId: w.id,
        en: w.en,
        pt: w.pt,
        exampleEn: w.exampleEn,
        examplePt: w.examplePt,
        scenario: w.scenario,
        promptPt: "Ouça e digite em inglês:",
        audioText: w.en,
        expectedText: w.en,
      });
    }

    return ex;
  }

  // ---------- 2. LIÇÃO DE FRASES ----------
  if (nodeKind === "phrases") {
    const phrases = shuffleDet(unitPhrases, seedBase).slice(0, 6);
    const getP = (i: number) => phrases[i % phrases.length];
    const ex: TrailExercise[] = [];

    const addPhraseListen = (idx: number) => {
      const p = getP(idx);
      const others = STARTER_SHADOWING_PHRASES.filter((o) => o.id !== p.id).slice(
        idx * 3,
        idx * 3 + 3
      );
      ex.push({
        id: `ph-listen-${idx}-${p.id}`,
        type: "listen_pick_en",
        itemId: `phrase-${p.id}`,
        en: p.enSentence,
        pt: p.ptTranslation,
        exampleEn: p.enSentence,
        examplePt: p.ptTranslation,
        scenario: p.scenario,
        promptPt: "Ouça a frase e toque no que ela significa em português:",
        audioText: p.enSentence,
        options: shuffleDet(
          [
            { id: p.id, label: p.ptTranslation, isCorrect: true },
            ...others.map((o) => ({
              id: o.id,
              label: o.ptTranslation,
              isCorrect: false,
            })),
          ],
          seedBase + idx * 5
        ),
      });
    };

    const addPhraseBuild = (idx: number) => {
      const p = getP(idx);
      const tokens = p.enSentence.split(/\s+/).filter(Boolean);
      ex.push({
        id: `ph-build-${idx}-${p.id}`,
        type: "build_sentence",
        itemId: `phrase-${p.id}`,
        en: p.enSentence,
        pt: p.ptTranslation,
        exampleEn: p.enSentence,
        examplePt: p.ptTranslation,
        scenario: p.scenario,
        promptPt: "Monte a frase oficial da Pousada Denada com os blocos:",
        audioText: p.enSentence,
        sentenceBlocks: shuffleDet(tokens, seedBase + idx * 17),
        targetSentence: p.enSentence,
      });
    };

    const addPhraseBlank = (idx: number) => {
      const p = getP(idx);
      const blanked = createBlankForPhrase(p, unitWords);
      ex.push({
        id: `ph-blank-${idx}-${p.id}`,
        type: "fill_blank",
        itemId: `phrase-${p.id}`,
        en: blanked.answer,
        pt: p.ptTranslation,
        exampleEn: p.enSentence,
        examplePt: p.ptTranslation,
        scenario: p.scenario,
        promptPt: "Complete a lacuna desta frase da recepção:",
        audioText: p.enSentence,
        blankSentenceEn: blanked.blankSentenceEn,
        options: shuffleDet(
          [
            { id: "ans", label: blanked.answer, isCorrect: true },
            ...blanked.distractors.map((d, di) => ({
              id: `d-${di}`,
              label: d,
              isCorrect: false,
            })),
          ],
          seedBase + idx * 23
        ),
      });
    };

    const addShadowing = (idx: number) => {
      const p = getP(idx);
      ex.push({
        id: `ph-shad-${idx}-${p.id}`,
        type: "shadowing_speak",
        itemId: `phrase-${p.id}`,
        en: p.enSentence,
        pt: p.ptTranslation,
        exampleEn: p.enSentence,
        examplePt: p.ptTranslation,
        scenario: p.scenario,
        promptPt: "Shadowing: ouça com atenção e repita a frase falando em voz alta:",
        audioText: p.enSentence,
        expectedText: p.enSentence,
      });
    };

    addPhraseListen(0);
    addPhraseBuild(1);
    addShadowing(0); // Spoken #1
    addPhraseBlank(2);
    addPhraseListen(3);
    addPhraseBuild(4);
    addShadowing(1); // Spoken #2
    addPhraseBlank(5);

    return ex;
  }

  // ---------- 3. RESPONDA AO HÓSPEDE ----------
  if (nodeKind === "respond_guest") {
    const rounds = unit.guestRounds;
    const ex: TrailExercise[] = [];

    rounds.forEach((round, idx) => {
      const useBlocks = idx === 1;
      if (useBlocks) {
        const tokens = round.correctReplyEn.split(/\s+/).filter(Boolean);
        ex.push({
          id: `rg-build-${round.id}`,
          type: "respond_build",
          itemId: round.id,
          en: round.correctReplyEn,
          pt: round.replyPt,
          exampleEn: round.correctReplyEn,
          examplePt: round.replyPt,
          scenario: round.scenario,
          promptPt: "Ouça a pergunta do hóspede e monte sua resposta com os blocos:",
          audioText: round.guestEn,
          guestQuestionEn: round.guestEn,
          guestQuestionPt: round.guestPt,
          sentenceBlocks: shuffleDet(tokens, seedBase + idx * 13),
          targetSentence: round.correctReplyEn,
        });
      } else {
        ex.push({
          id: `rg-pick-${round.id}`,
          type: "respond_pick",
          itemId: round.id,
          en: round.correctReplyEn,
          pt: round.replyPt,
          exampleEn: round.correctReplyEn,
          examplePt: round.replyPt,
          scenario: round.scenario,
          promptPt: "Ouça a pergunta do hóspede e escolha a melhor resposta da Pousada Denada:",
          audioText: round.guestEn,
          guestQuestionEn: round.guestEn,
          guestQuestionPt: round.guestPt,
          options: shuffleDet(
            [
              { id: "ok", label: round.correctReplyEn, isCorrect: true },
              { id: "w1", label: round.wrongRepliesEn[0], isCorrect: false },
              { id: "w2", label: round.wrongRepliesEn[1], isCorrect: false },
            ],
            seedBase + idx * 17
          ),
        });
      }

      // Immediately ask Silvestre to speak that reply out loud (>= 3 spoken exercises!)
      ex.push({
        id: `rg-speak-${round.id}`,
        type: "respond_speak",
        itemId: round.id,
        en: round.correctReplyEn,
        pt: round.replyPt,
        exampleEn: round.correctReplyEn,
        examplePt: round.replyPt,
        scenario: round.scenario,
        promptPt: "Agora responda ao hóspede falando essa frase em voz alta:",
        audioText: round.correctReplyEn,
        guestQuestionEn: round.guestEn,
        guestQuestionPt: round.guestPt,
        expectedText: round.correctReplyEn,
      });
    });

    return ex;
  }

  // ---------- 4. REVISÃO DA UNIDADE (prioriza o que errou!) ----------
  const prioritizedWords = sortByErrorPriority(
    unitWords.length > 0 ? unitWords : ALL_VOCAB_WORDS.slice(0, 6)
  );
  const prioritizedPhrases = sortByErrorPriority(unitPhrases);
  const firstWord = prioritizedWords[0];
  const secondWord = prioritizedWords[1 % prioritizedWords.length];
  const firstPhrase = prioritizedPhrases[0];
  const secondPhrase = prioritizedPhrases[1 % prioritizedPhrases.length];
  const guestRound = unit.guestRounds[0];

  const reviewEx: TrailExercise[] = [];

  // 1. Weakest word listen
  {
    const dist = pickWordDistractors(firstWord, 3, seedBase + 1);
    reviewEx.push({
      id: `rev-listen-${firstWord.id}`,
      type: "listen_pick_en",
      itemId: firstWord.id,
      en: firstWord.en,
      pt: firstWord.pt,
      exampleEn: firstWord.exampleEn,
      examplePt: firstWord.examplePt,
      scenario: firstWord.scenario,
      promptPt: "Revisão rápida: ouça e toque na palavra correta:",
      audioText: firstWord.en,
      options: shuffleDet(
        [
          { id: firstWord.id, label: firstWord.en, isCorrect: true },
          ...dist.map((d) => ({ id: d.id, label: d.en, isCorrect: false })),
        ],
        seedBase + 3
      ),
    });
  }

  // 2. Weakest phrase build
  {
    const tokens = firstPhrase.enSentence.split(/\s+/).filter(Boolean);
    reviewEx.push({
      id: `rev-build-${firstPhrase.id}`,
      type: "build_sentence",
      itemId: `phrase-${firstPhrase.id}`,
      en: firstPhrase.enSentence,
      pt: firstPhrase.ptTranslation,
      exampleEn: firstPhrase.enSentence,
      examplePt: firstPhrase.ptTranslation,
      scenario: firstPhrase.scenario,
      promptPt: "Monte a frase da unidade:",
      audioText: firstPhrase.enSentence,
      sentenceBlocks: shuffleDet(tokens, seedBase + 7),
      targetSentence: firstPhrase.enSentence,
    });
  }

  // 3. Spoken #1: shadowing phrase
  reviewEx.push({
    id: `rev-shad-${firstPhrase.id}`,
    type: "shadowing_speak",
    itemId: `phrase-${firstPhrase.id}`,
    en: firstPhrase.enSentence,
    pt: firstPhrase.ptTranslation,
    exampleEn: firstPhrase.enSentence,
    examplePt: firstPhrase.ptTranslation,
    scenario: firstPhrase.scenario,
    promptPt: "Fale a frase da unidade em voz alta:",
    audioText: firstPhrase.enSentence,
    expectedText: firstPhrase.enSentence,
  });

  // 4. Guest question pick
  reviewEx.push({
    id: `rev-rg-pick-${guestRound.id}`,
    type: "respond_pick",
    itemId: guestRound.id,
    en: guestRound.correctReplyEn,
    pt: guestRound.replyPt,
    exampleEn: guestRound.correctReplyEn,
    examplePt: guestRound.replyPt,
    scenario: guestRound.scenario,
    promptPt: "Como você responderia a este hóspede?",
    audioText: guestRound.guestEn,
    guestQuestionEn: guestRound.guestEn,
    guestQuestionPt: guestRound.guestPt,
    options: shuffleDet(
      [
        { id: "ok", label: guestRound.correctReplyEn, isCorrect: true },
        { id: "w1", label: guestRound.wrongRepliesEn[0], isCorrect: false },
        { id: "w2", label: guestRound.wrongRepliesEn[1], isCorrect: false },
      ],
      seedBase + 19
    ),
  });

  // 5. Spoken #2: speak guest answer
  reviewEx.push({
    id: `rev-rg-speak-${guestRound.id}`,
    type: "respond_speak",
    itemId: guestRound.id,
    en: guestRound.correctReplyEn,
    pt: guestRound.replyPt,
    exampleEn: guestRound.correctReplyEn,
    examplePt: guestRound.replyPt,
    scenario: guestRound.scenario,
    promptPt: "Responda falando em inglês para o hóspede:",
    audioText: guestRound.correctReplyEn,
    guestQuestionEn: guestRound.guestEn,
    guestQuestionPt: guestRound.guestPt,
    expectedText: guestRound.correctReplyEn,
  });

  // 6. Match pairs
  {
    const pairSlice = prioritizedWords.slice(0, 4);
    reviewEx.push({
      id: `rev-match-${unit.id}`,
      type: "match_pairs",
      itemId: pairSlice[0].id,
      en: pairSlice[0].en,
      pt: pairSlice[0].pt,
      exampleEn: pairSlice[0].exampleEn,
      examplePt: pairSlice[0].examplePt,
      scenario: pairSlice[0].scenario,
      promptPt: "Combine os pares da unidade:",
      pairs: pairSlice.map((w) => ({ wordId: w.id, en: w.en, pt: w.pt })),
    });
  }

  // 7. Phrase fill blank
  {
    const blanked = createBlankForPhrase(secondPhrase, unitWords);
    reviewEx.push({
      id: `rev-blank-${secondPhrase.id}`,
      type: "fill_blank",
      itemId: `phrase-${secondPhrase.id}`,
      en: blanked.answer,
      pt: secondPhrase.ptTranslation,
      exampleEn: secondPhrase.enSentence,
      examplePt: secondPhrase.ptTranslation,
      scenario: secondPhrase.scenario,
      promptPt: "Complete a frase da unidade:",
      audioText: secondPhrase.enSentence,
      blankSentenceEn: blanked.blankSentenceEn,
      options: shuffleDet(
        [
          { id: "ans", label: blanked.answer, isCorrect: true },
          ...blanked.distractors.map((d, di) => ({
            id: `d-${di}`,
            label: d,
            isCorrect: false,
          })),
        ],
        seedBase + 29
      ),
    });
  }

  // 8. Spoken #3: word/sentence speak
  reviewEx.push({
    id: `rev-speak-word-${secondWord.id}`,
    type: "speak_word",
    itemId: secondWord.id,
    en: secondWord.en,
    pt: secondWord.pt,
    exampleEn: secondWord.exampleEn,
    examplePt: secondWord.examplePt,
    scenario: secondWord.scenario,
    promptPt: "Fale em voz alta para fechar a revisão:",
    audioText: secondWord.exampleEn,
    expectedText: secondWord.exampleEn,
  });

  // 9. Listen & type
  reviewEx.push({
    id: `rev-type-${secondWord.id}`,
    type: "listen_type",
    itemId: secondWord.id,
    en: secondWord.en,
    pt: secondWord.pt,
    exampleEn: secondWord.exampleEn,
    examplePt: secondWord.examplePt,
    scenario: secondWord.scenario,
    promptPt: "Ouça e digite em inglês:",
    audioText: secondWord.en,
    expectedText: secondWord.en,
  });

  return reviewEx;
}
