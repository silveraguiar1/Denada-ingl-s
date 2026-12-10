import { POUSADA_PHOTOS, PousadaPhotoMeta } from "./pousadaPhotos";
import { ScenarioId } from "../types/app";

export interface VocabWord {
  id: string;
  unitId: string;
  en: string;
  pt: string;
  exampleEn: string;
  examplePt: string;
  blankSentenceEn: string;
  scenario: ScenarioId;
}

export interface VocabUnit {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  accentHex: string;
  badgeClass: string;
  ringClass: string;
  bgTintClass: string;
  photo: PousadaPhotoMeta;
  scenario: ScenarioId;
  words: VocabWord[];
}

export interface VocabLesson {
  id: string;
  unitId: string;
  lessonIndex: number;
  title: string;
  newWordIds: string[];
  reviewWordIds: string[];
}

export type ExerciseType =
  | "listen_pick_en"
  | "pick_pt"
  | "match_pairs"
  | "build_sentence"
  | "fill_blank"
  | "speak_word"
  | "listen_type";

export interface VocabExercise {
  id: string;
  type: ExerciseType;
  word: VocabWord;
  promptPt: string;
  audioText?: string;
  options?: Array<{ id: string; label: string; isCorrect: boolean }>;
  pairs?: Array<{ wordId: string; en: string; pt: string }>;
  sentenceBlocks?: string[];
  targetSentence?: string;
  blankSentenceEn?: string;
  expectedText?: string;
}

export const VOCAB_UNITS: VocabUnit[] = [
  {
    id: "u1_reception",
    number: 1,
    title: "Recepção",
    subtitle: "Check-in, chaves, documentos e conta na recepção",
    accentHex: "#F59E0B",
    badgeClass: "bg-amber-500/15 text-amber-300 border-amber-500/35",
    ringClass: "border-amber-400/60 bg-amber-500 text-slate-950",
    bgTintClass: "from-amber-500/20 to-[#161C20]",
    photo: POUSADA_PHOTOS.quartoBangalo,
    scenario: "checkin",
    words: [
      {
        id: "u1-reservation",
        unitId: "u1_reception",
        en: "reservation",
        pt: "reserva",
        exampleEn: "Welcome to Pousada Denada! Do you have a reservation?",
        examplePt: "Bem-vindo à Pousada Denada! Você tem uma reserva?",
        blankSentenceEn: "Welcome to Pousada Denada! Do you have a ___?",
        scenario: "checkin",
      },
      {
        id: "u1-front-desk",
        unitId: "u1_reception",
        en: "front desk",
        pt: "recepção",
        exampleEn: "You can settle your restaurant bill at the front desk.",
        examplePt: "Você pode acertar a conta do restaurante na recepção.",
        blankSentenceEn: "You can settle your restaurant bill at the ___.",
        scenario: "checkin",
      },
      {
        id: "u1-key",
        unitId: "u1_reception",
        en: "key",
        pt: "chave",
        exampleEn: "Your bungalow is ready. Here is your key.",
        examplePt: "Seu bangalô está pronto. Aqui está a sua chave.",
        blankSentenceEn: "Your bungalow is ready. Here is your ___.",
        scenario: "checkin",
      },
      {
        id: "u1-room",
        unitId: "u1_reception",
        en: "room",
        pt: "quarto",
        exampleEn: "Your room is upstairs, so please watch your step.",
        examplePt: "Seu quarto fica no andar de cima, então tenha cuidado na escada.",
        blankSentenceEn: "Your ___ is upstairs, so please watch your step.",
        scenario: "checkin",
      },
      {
        id: "u1-suite",
        unitId: "u1_reception",
        en: "suite",
        pt: "suíte",
        exampleEn: "This suite has a rustic style and a comfortable bed.",
        examplePt: "Esta suíte tem estilo rústico e uma cama confortável.",
        blankSentenceEn: "This ___ has a rustic style and a comfortable bed.",
        scenario: "checkin",
      },
      {
        id: "u1-bungalow",
        unitId: "u1_reception",
        en: "bungalow",
        pt: "bangalô",
        exampleEn: "Our bungalow has a wooden ceiling and handmade lamps.",
        examplePt: "Nosso bangalô tem teto de madeira e luminárias artesanais.",
        blankSentenceEn: "Our ___ has a wooden ceiling and handmade lamps.",
        scenario: "checkin",
      },
      {
        id: "u1-luggage",
        unitId: "u1_reception",
        en: "luggage",
        pt: "bagagem",
        exampleEn: "Would you like some help with your luggage?",
        examplePt: "Você gostaria de ajuda com a sua bagagem?",
        blankSentenceEn: "Would you like some help with your ___?",
        scenario: "checkin",
      },
      {
        id: "u1-passport",
        unitId: "u1_reception",
        en: "passport",
        pt: "passaporte",
        exampleEn: "May I see your passport for registration, please?",
        examplePt: "Posso ver o seu passaporte para o registro, por favor?",
        blankSentenceEn: "May I see your ___ for registration, please?",
        scenario: "checkin",
      },
      {
        id: "u1-bill",
        unitId: "u1_reception",
        en: "bill",
        pt: "conta",
        exampleEn: "If you leave before breakfast, please pay the bill the night before.",
        examplePt: "Se sair antes do café, por favor pague a conta na véspera.",
        blankSentenceEn: "If you leave before breakfast, please pay the ___ the night before.",
        scenario: "payments",
      },
      {
        id: "u1-receipt",
        unitId: "u1_reception",
        en: "receipt",
        pt: "recibo",
        exampleEn: "Here is your receipt. Thank you for staying with us!",
        examplePt: "Aqui está o seu recibo. Obrigado por se hospedar conosco!",
        blankSentenceEn: "Here is your ___. Thank you for staying with us!",
        scenario: "payments",
      },
      {
        id: "u1-checkin",
        unitId: "u1_reception",
        en: "check-in",
        pt: "check-in",
        exampleEn: "Let me finish your check-in and send our Welcome Guide.",
        examplePt: "Deixe-me finalizar seu check-in e enviar nosso Guia de Boas-Vindas.",
        blankSentenceEn: "Let me finish your ___ and send our Welcome Guide.",
        scenario: "checkin",
      },
      {
        id: "u1-checkout",
        unitId: "u1_reception",
        en: "check-out",
        pt: "check-out",
        exampleEn: "Check-out is by noon. What time do you plan to leave?",
        examplePt: "O check-out é até o meio-dia. Que horas você planeja sair?",
        blankSentenceEn: "___ is by noon. What time do you plan to leave?",
        scenario: "checkout",
      },
    ],
  },
  {
    id: "u2_room",
    number: 2,
    title: "Quarto",
    subtitle: "Conforto do bangalô, Wi-Fi, toalhas e manutenção",
    accentHex: "#10B981",
    badgeClass: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
    ringClass: "border-emerald-400/60 bg-emerald-500 text-slate-950",
    bgTintClass: "from-emerald-500/20 to-[#161C20]",
    photo: POUSADA_PHOTOS.quartoBangalo,
    scenario: "room_issues",
    words: [
      {
        id: "u2-bed",
        unitId: "u2_room",
        en: "bed",
        pt: "cama",
        exampleEn: "The bed is spacious and comfortable for a great night.",
        examplePt: "A cama é espaçosa e confortável para uma ótima noite.",
        blankSentenceEn: "The ___ is spacious and comfortable for a great night.",
        scenario: "room_issues",
      },
      {
        id: "u2-pillow",
        unitId: "u2_room",
        en: "pillow",
        pt: "travesseiro",
        exampleEn: "Let me know if you need an extra pillow.",
        examplePt: "Avise-me se você precisar de um travesseiro extra.",
        blankSentenceEn: "Let me know if you need an extra ___.",
        scenario: "room_issues",
      },
      {
        id: "u2-towel",
        unitId: "u2_room",
        en: "towel",
        pt: "toalha",
        exampleEn: "Pool towels have a cleaning fee of four reais per towel.",
        examplePt: "Toalhas de piscina têm taxa de higienização de quatro reais por toalha.",
        blankSentenceEn: "Pool towels have a cleaning fee of four reais per ___.",
        scenario: "room_issues",
      },
      {
        id: "u2-blanket",
        unitId: "u2_room",
        en: "blanket",
        pt: "cobertor",
        exampleEn: "There is an extra blanket inside the closet.",
        examplePt: "Há um cobertor extra dentro do armário.",
        blankSentenceEn: "There is an extra ___ inside the closet.",
        scenario: "room_issues",
      },
      {
        id: "u2-mosquito-net",
        unitId: "u2_room",
        en: "mosquito net",
        pt: "mosquiteiro",
        exampleEn: "The bed has a mosquito net so you can open the windows.",
        examplePt: "A cama tem mosquiteiro para você poder abrir as janelas.",
        blankSentenceEn: "The bed has a ___ so you can open the windows.",
        scenario: "room_issues",
      },
      {
        id: "u2-ac",
        unitId: "u2_room",
        en: "air conditioning",
        pt: "ar-condicionado",
        exampleEn: "Is the air conditioning cooling well in your room?",
        examplePt: "O ar-condicionado está gelando bem no seu quarto?",
        blankSentenceEn: "Is the ___ cooling well in your room?",
        scenario: "maintenance",
      },
      {
        id: "u2-shower",
        unitId: "u2_room",
        en: "shower",
        pt: "chuveiro",
        exampleEn: "I will log the shower issue for priority tomorrow at 8 a.m.",
        examplePt: "Vou registrar o problema do chuveiro como prioridade amanhã às 8h.",
        blankSentenceEn: "I will log the ___ issue for priority tomorrow at 8 a.m.",
        scenario: "maintenance",
      },
      {
        id: "u2-light-bulb",
        unitId: "u2_room",
        en: "light bulb",
        pt: "lâmpada",
        exampleEn: "Maintenance works until 5 p.m. to change a light bulb.",
        examplePt: "A manutenção trabalha até as 17h para trocar uma lâmpada.",
        blankSentenceEn: "Maintenance works until 5 p.m. to change a ___.",
        scenario: "maintenance",
      },
      {
        id: "u2-minibar",
        unitId: "u2_room",
        en: "minibar",
        pt: "frigobar",
        exampleEn: "The minibar is empty so you can put your own drinks inside.",
        examplePt: "O frigobar vem vazio para você colocar suas próprias bebidas.",
        blankSentenceEn: "The ___ is empty so you can put your own drinks inside.",
        scenario: "welcome_rules",
      },
      {
        id: "u2-hammock",
        unitId: "u2_room",
        en: "hammock",
        pt: "rede",
        exampleEn: "Feel free to relax in the hammock on your balcony.",
        examplePt: "Fique à vontade para relaxar na rede da sua varanda.",
        blankSentenceEn: "Feel free to relax in the ___ on your balcony.",
        scenario: "room_issues",
      },
      {
        id: "u2-remote-control",
        unitId: "u2_room",
        en: "remote control",
        pt: "controle remoto",
        exampleEn: "Use this remote control for Netflix and Prime Video on the TV.",
        examplePt: "Use este controle remoto para Netflix e Prime Video na TV.",
        blankSentenceEn: "Use this ___ for Netflix and Prime Video on the TV.",
        scenario: "room_issues",
      },
      {
        id: "u2-password",
        unitId: "u2_room",
        en: "password",
        pt: "senha",
        exampleEn: "Connect to any Denada Wi-Fi network with the password denada00.",
        examplePt: "Conecte-se em qualquer rede Wi-Fi Denada com a senha denada00.",
        blankSentenceEn: "Connect to any Denada Wi-Fi network with the ___ denada00.",
        scenario: "room_issues",
      },
    ],
  },
  {
    id: "u3_food",
    number: 3,
    title: "Café e restaurante",
    subtitle: "Bandeja do café da manhã (8h–10h) e restaurante (12h–21h)",
    accentHex: "#F97316",
    badgeClass: "bg-orange-500/15 text-orange-300 border-orange-500/35",
    ringClass: "border-orange-400/60 bg-orange-500 text-slate-950",
    bgTintClass: "from-orange-500/20 to-[#161C20]",
    photo: POUSADA_PHOTOS.cafeMesa,
    scenario: "breakfast",
    words: [
      {
        id: "u3-breakfast",
        unitId: "u3_food",
        en: "breakfast",
        pt: "café da manhã",
        exampleEn: "Breakfast is served from 8 to 10 a.m. in the restaurant.",
        examplePt: "O café da manhã é servido das 8h às 10h no restaurante.",
        blankSentenceEn: "___ is served from 8 to 10 a.m. in the restaurant.",
        scenario: "breakfast",
      },
      {
        id: "u3-lunch",
        unitId: "u3_food",
        en: "lunch",
        pt: "almoço",
        exampleEn: "Our restaurant opens for lunch at noon.",
        examplePt: "Nosso restaurante abre para o almoço ao meio-dia.",
        blankSentenceEn: "Our restaurant opens for ___ at noon.",
        scenario: "breakfast",
      },
      {
        id: "u3-dinner",
        unitId: "u3_food",
        en: "dinner",
        pt: "jantar",
        exampleEn: "You can have dinner here until 9 p.m.",
        examplePt: "Você pode jantar aqui até as 21h.",
        blankSentenceEn: "You can have ___ here until 9 p.m.",
        scenario: "breakfast",
      },
      {
        id: "u3-juice",
        unitId: "u3_food",
        en: "juice",
        pt: "suco",
        exampleEn: "Our tropical juice is freshly made every morning.",
        examplePt: "Nosso suco tropical é feito na hora todas as manhãs.",
        blankSentenceEn: "Our tropical ___ is freshly made every morning.",
        scenario: "breakfast",
      },
      {
        id: "u3-fruit",
        unitId: "u3_food",
        en: "fruit",
        pt: "fruta",
        exampleEn: "We serve fresh local fruit on your breakfast tray.",
        examplePt: "Servimos frutas frescas da região na sua bandeja de café.",
        blankSentenceEn: "We serve fresh local ___ on your breakfast tray.",
        scenario: "breakfast",
      },
      {
        id: "u3-bread",
        unitId: "u3_food",
        en: "bread",
        pt: "pão",
        exampleEn: "Try our warm homemade bread with butter!",
        examplePt: "Experimente nosso pão caseiro quentinho com manteiga!",
        blankSentenceEn: "Try our warm homemade ___ with butter!",
        scenario: "breakfast",
      },
      {
        id: "u3-cake",
        unitId: "u3_food",
        en: "cake",
        pt: "bolo",
        exampleEn: "There is delicious homemade cake ready in the restaurant.",
        examplePt: "Há um delicioso bolo caseiro pronto no restaurante.",
        blankSentenceEn: "There is delicious homemade ___ ready in the restaurant.",
        scenario: "breakfast",
      },
      {
        id: "u3-tray",
        unitId: "u3_food",
        en: "tray",
        pt: "bandeja",
        exampleEn: "Breakfast is served on a tray at our restaurant.",
        examplePt: "O café da manhã é servido em uma bandeja no nosso restaurante.",
        blankSentenceEn: "Breakfast is served on a ___ at our restaurant.",
        scenario: "breakfast",
      },
      {
        id: "u3-coffee",
        unitId: "u3_food",
        en: "coffee",
        pt: "café",
        exampleEn: "Would you like hot coffee with your breakfast?",
        examplePt: "Você gostaria de café quente no seu café da manhã?",
        blankSentenceEn: "Would you like hot ___ with your breakfast?",
        scenario: "breakfast",
      },
      {
        id: "u3-tea",
        unitId: "u3_food",
        en: "tea",
        pt: "chá",
        exampleEn: "We have hot tea as well if you prefer.",
        examplePt: "Também temos chá quente se você preferir.",
        blankSentenceEn: "We have hot ___ as well if you prefer.",
        scenario: "breakfast",
      },
      {
        id: "u3-fish",
        unitId: "u3_food",
        en: "fish",
        pt: "peixe",
        exampleEn: "Kids love watching the fish at Taipu de Fora.",
        examplePt: "As crianças adoram ver os peixes em Taipu de Fora.",
        blankSentenceEn: "Kids love watching the ___ at Taipu de Fora.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u3-drink",
        unitId: "u3_food",
        en: "drink",
        pt: "bebida",
        exampleEn: "Would you like a fresh drink from our bar?",
        examplePt: "Você gostaria de uma bebida fresca do nosso bar?",
        blankSentenceEn: "Would you like a fresh ___ from our bar?",
        scenario: "welcome_rules",
      },
    ],
  },
  {
    id: "u4_pool_beach",
    number: 4,
    title: "Piscina e praia",
    subtitle: "Piscina até 20h, espreguiçadeiras e praia tranquila",
    accentHex: "#06B6D4",
    badgeClass: "bg-cyan-500/15 text-cyan-300 border-cyan-500/35",
    ringClass: "border-cyan-400/60 bg-cyan-500 text-slate-950",
    bgTintClass: "from-cyan-500/20 to-[#161C20]",
    photo: POUSADA_PHOTOS.piscinaJardim,
    scenario: "welcome_rules",
    words: [
      {
        id: "u4-pool",
        unitId: "u4_pool_beach",
        en: "pool",
        pt: "piscina",
        exampleEn: "Our pool faces the beach and stays open until 8 p.m.",
        examplePt: "Nossa piscina fica de frente para a praia e abre até as 20h.",
        blankSentenceEn: "Our ___ faces the beach and stays open until 8 p.m.",
        scenario: "welcome_rules",
      },
      {
        id: "u4-sun-lounger",
        unitId: "u4_pool_beach",
        en: "sun lounger",
        pt: "espreguiçadeira",
        exampleEn: "You can relax on a sun lounger under the pergola.",
        examplePt: "Você pode relaxar em uma espreguiçadeira sob o pergolado.",
        blankSentenceEn: "You can relax on a ___ under the pergola.",
        scenario: "welcome_rules",
      },
      {
        id: "u4-beach-umbrella",
        unitId: "u4_pool_beach",
        en: "beach umbrella",
        pt: "guarda-sol",
        exampleEn: "Let me open a beach umbrella near the chairs for you.",
        examplePt: "Deixe-me abrir um guarda-sol perto das cadeiras para você.",
        blankSentenceEn: "Let me open a ___ near the chairs for you.",
        scenario: "welcome_rules",
      },
      {
        id: "u4-sunscreen",
        unitId: "u4_pool_beach",
        en: "sunscreen",
        pt: "protetor solar",
        exampleEn: "Don't forget to put on sunscreen before going to the beach.",
        examplePt: "Não esqueça de passar protetor solar antes de ir à praia.",
        blankSentenceEn: "Don't forget to put on ___ before going to the beach.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u4-beach",
        unitId: "u4_pool_beach",
        en: "beach",
        pt: "praia",
        exampleEn: "The beach next to the pier has calm, warm water.",
        examplePt: "A praia ao lado do píer tem água calma e morna.",
        blankSentenceEn: "The ___ next to the pier has calm, warm water.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u4-wave",
        unitId: "u4_pool_beach",
        en: "wave",
        pt: "onda",
        exampleEn: "There isn't a single big wave near the pier, so kids love it.",
        examplePt: "Não há nenhuma onda grande perto do píer, então as crianças adoram.",
        blankSentenceEn: "There isn't a single big ___ near the pier, so kids love it.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u4-sand",
        unitId: "u4_pool_beach",
        en: "sand",
        pt: "areia",
        exampleEn: "Please rinse the sand off your feet before the pool.",
        examplePt: "Por favor, tire a areia dos pés antes de entrar na piscina.",
        blankSentenceEn: "Please rinse the ___ off your feet before the pool.",
        scenario: "welcome_rules",
      },
      {
        id: "u4-to-swim",
        unitId: "u4_pool_beach",
        en: "to swim",
        pt: "nadar",
        exampleEn: "It is very safe to swim in the natural pools at low tide.",
        examplePt: "É muito seguro nadar nas piscinas naturais na maré baixa.",
        blankSentenceEn: "It is very safe ___ in the natural pools at low tide.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u4-shade",
        unitId: "u4_pool_beach",
        en: "shade",
        pt: "sombra",
        exampleEn: "Our lounge area is a quiet spot to read in the shade.",
        examplePt: "Nossa área de lounge é um lugar tranquilo para ler na sombra.",
        blankSentenceEn: "Our lounge area is a quiet spot to read in the ___.",
        scenario: "welcome_rules",
      },
      {
        id: "u4-palm-tree",
        unitId: "u4_pool_beach",
        en: "palm tree",
        pt: "coqueiro",
        exampleEn: "Look at that tall palm tree right beside the pool.",
        examplePt: "Olhe aquele coqueiro alto bem ao lado da piscina.",
        blankSentenceEn: "Look at that tall ___ right beside the pool.",
        scenario: "welcome_rules",
      },
    ],
  },
  {
    id: "u5_tours_bg",
    number: 5,
    title: "Passeios em Barra Grande",
    subtitle: "Maré baixa, lanchas, ilhas, Ponta do Mutá e segurança",
    accentHex: "#8B5CF6",
    badgeClass: "bg-violet-500/15 text-violet-300 border-violet-500/35",
    ringClass: "border-violet-400/60 bg-violet-500 text-slate-950",
    bgTintClass: "from-violet-500/20 to-[#161C20]",
    photo: POUSADA_PHOTOS.piscinaPraia,
    scenario: "tours_barra_grande",
    words: [
      {
        id: "u5-tide",
        unitId: "u5_tours_bg",
        en: "tide",
        pt: "maré",
        exampleEn: "Let me check the tide table before you go to Taipu de Fora.",
        examplePt: "Vou consultar a tábua de marés antes de você ir a Taipu de Fora.",
        blankSentenceEn: "Let me check the ___ table before you go to Taipu de Fora.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u5-low-tide",
        unitId: "u5_tours_bg",
        en: "low tide",
        pt: "maré baixa",
        exampleEn: "The natural pools only appear during low tide.",
        examplePt: "As piscinas naturais só aparecem durante a maré baixa.",
        blankSentenceEn: "The natural pools only appear during ___.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u5-high-tide",
        unitId: "u5_tours_bg",
        en: "high tide",
        pt: "maré alta",
        exampleEn: "Right now it is high tide, so let's wait until tomorrow.",
        examplePt: "Agora está maré alta, então vamos esperar até amanhã.",
        blankSentenceEn: "Right now it is ___, so let's wait until tomorrow.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u5-natural-pools",
        unitId: "u5_tours_bg",
        en: "natural pools",
        pt: "piscinas naturais",
        exampleEn: "The natural pools in Taipu de Fora are full of colorful fish.",
        examplePt: "As piscinas naturais em Taipu de Fora são cheias de peixes coloridos.",
        blankSentenceEn: "The ___ in Taipu de Fora are full of colorful fish.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u5-snorkel",
        unitId: "u5_tours_bg",
        en: "snorkel",
        pt: "snorkel",
        exampleEn: "Take a snorkel so your kids can see the fish clearly.",
        examplePt: "Leve um snorkel para as crianças verem os peixes bem de perto.",
        blankSentenceEn: "Take a ___ so your kids can see the fish clearly.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u5-mask",
        unitId: "u5_tours_bg",
        en: "mask",
        pt: "máscara",
        exampleEn: "Bring a mask and snorkel for the crystal-clear water.",
        examplePt: "Traga uma máscara e snorkel para a água cristalina.",
        blankSentenceEn: "Bring a ___ and snorkel for the crystal-clear water.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u5-boat",
        unitId: "u5_tours_bg",
        en: "boat",
        pt: "barco",
        exampleEn: "The boat tour leaves around 10 a.m. and returns at 4 p.m.",
        examplePt: "O passeio de barco sai por volta das 10h e volta às 16h.",
        blankSentenceEn: "The ___ tour leaves around 10 a.m. and returns at 4 p.m.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u5-speedboat",
        unitId: "u5_tours_bg",
        en: "speedboat",
        pt: "lancha",
        exampleEn: "The last speedboat from Camamu leaves at 5 p.m.",
        examplePt: "A última lancha de Camamu sai às 17h.",
        blankSentenceEn: "The last ___ from Camamu leaves at 5 p.m.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u5-schooner",
        unitId: "u5_tours_bg",
        en: "schooner",
        pt: "escuna",
        exampleEn: "With kids, a speedboat is faster and more fun than a schooner.",
        examplePt: "Com crianças, uma lancha é mais rápida e divertida que uma escuna.",
        blankSentenceEn: "With kids, a speedboat is faster and more fun than a ___.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u5-pier",
        unitId: "u5_tours_bg",
        en: "pier",
        pt: "píer",
        exampleEn: "Boats leave directly from the Barra Grande pier.",
        examplePt: "Os barcos saem diretamente do píer de Barra Grande.",
        blankSentenceEn: "Boats leave directly from the Barra Grande ___.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u5-sunset",
        unitId: "u5_tours_bg",
        en: "sunset",
        pt: "pôr do sol",
        exampleEn: "Ponta do Mutá has the most famous sunset in Barra Grande.",
        examplePt: "A Ponta do Mutá tem o pôr do sol mais famoso de Barra Grande.",
        blankSentenceEn: "Ponta do Mutá has the most famous ___ in Barra Grande.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u5-swallows",
        unitId: "u5_tours_bg",
        en: "swallows",
        pt: "andorinhas",
        exampleEn: "Around 5 p.m., thousands of swallows fly back to sleep at the pier.",
        examplePt: "Por volta das 17h, milhares de andorinhas voltam para dormir no píer.",
        blankSentenceEn: "Around 5 p.m., thousands of ___ fly back to sleep at the pier.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u5-trail",
        unitId: "u5_tours_bg",
        en: "trail",
        pt: "trilha",
        exampleEn: "There is an easy coastal trail to Ponta do Mutá.",
        examplePt: "Há uma trilha fácil pela costa até a Ponta do Mutá.",
        blankSentenceEn: "There is an easy coastal ___ to Ponta do Mutá.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u5-island",
        unitId: "u5_tours_bg",
        en: "island",
        pt: "ilha",
        exampleEn: "You will have lunch on Sapinho Island during the tour.",
        examplePt: "Você vai almoçar na Ilha do Sapinho durante o passeio.",
        blankSentenceEn: "You will have lunch on Sapinho ___ during the tour.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u5-bay",
        unitId: "u5_tours_bg",
        en: "bay",
        pt: "baía",
        exampleEn: "Most guests take a speedboat across Camamu Bay.",
        examplePt: "A maioria dos hóspedes atravessa a Baía de Camamu de lancha.",
        blankSentenceEn: "Most guests take a speedboat across Camamu ___.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u5-quad-bike",
        unitId: "u5_tours_bg",
        en: "quad bike",
        pt: "quadriciclo",
        exampleEn: "On a quad bike, children always sit between two adults.",
        examplePt: "No quadriciclo, as crianças vão sempre sentadas entre dois adultos.",
        blankSentenceEn: "On a ___, children always sit between two adults.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u5-repellent",
        unitId: "u5_tours_bg",
        en: "insect repellent",
        pt: "repelente",
        exampleEn: "Bring insect repellent for the late afternoon and evening.",
        examplePt: "Leve repelente para o fim de tarde e noite.",
        blankSentenceEn: "Bring ___ for the late afternoon and evening.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u5-cash",
        unitId: "u5_tours_bg",
        en: "cash",
        pt: "dinheiro em espécie",
        exampleEn: "Please bring cash or Pix for small shops on the islands.",
        examplePt: "Leve dinheiro em espécie ou Pix para as barracas nas ilhas.",
        blankSentenceEn: "Please bring ___ or Pix for small shops on the islands.",
        scenario: "tours_barra_grande",
      },
    ],
  },
  {
    id: "u6_verbs",
    number: 6,
    title: "Verbos do atendimento",
    subtitle: "Ações essenciais de Silvestre na recepção",
    accentHex: "#EC4899",
    badgeClass: "bg-pink-500/15 text-pink-300 border-pink-500/35",
    ringClass: "border-pink-400/60 bg-pink-500 text-slate-950",
    bgTintClass: "from-pink-500/20 to-[#161C20]",
    photo: POUSADA_PHOTOS.lounge,
    scenario: "checkin",
    words: [
      {
        id: "u6-to-book",
        unitId: "u6_verbs",
        en: "to book",
        pt: "reservar",
        exampleEn: "Would you like to book a boat tour for tomorrow?",
        examplePt: "Você gostaria de reservar um passeio de lancha para amanhã?",
        blankSentenceEn: "Would you like ___ a boat tour for tomorrow?",
        scenario: "tours",
      },
      {
        id: "u6-to-recommend",
        unitId: "u6_verbs",
        en: "to recommend",
        pt: "recomendar",
        exampleEn: "We love to recommend our partner Dia Feliz Turismo.",
        examplePt: "Gostamos de recomendar nossa parceira Dia Feliz Turismo.",
        blankSentenceEn: "We love ___ our partner Dia Feliz Turismo.",
        scenario: "tours",
      },
      {
        id: "u6-to-arrive",
        unitId: "u6_verbs",
        en: "to arrive",
        pt: "chegar",
        exampleEn: "Try to arrive in Camamu before 5 p.m. for the last boat.",
        examplePt: "Tente chegar a Camamu antes das 17h para a última lancha.",
        blankSentenceEn: "Try ___ in Camamu before 5 p.m. for the last boat.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u6-to-leave",
        unitId: "u6_verbs",
        en: "to leave",
        pt: "sair",
        exampleEn: "The last speedboat is about to leave at 5 p.m.",
        examplePt: "A última lancha está prestes a sair às 17h.",
        blankSentenceEn: "The last speedboat is about ___ at 5 p.m.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u6-to-pay",
        unitId: "u6_verbs",
        en: "to pay",
        pt: "pagar",
        exampleEn: "If you leave before breakfast, remember to pay the night before.",
        examplePt: "Se sair antes do café, lembre-se de pagar na noite anterior.",
        blankSentenceEn: "If you leave before breakfast, remember ___ the night before.",
        scenario: "checkout",
      },
      {
        id: "u6-to-fix",
        unitId: "u6_verbs",
        en: "to fix",
        pt: "consertar",
        exampleEn: "Our team comes at 8 a.m. to fix the shower heater.",
        examplePt: "Nossa equipe vem às 8h para consertar a resistência do chuveiro.",
        blankSentenceEn: "Our team comes at 8 a.m. ___ the shower heater.",
        scenario: "maintenance",
      },
      {
        id: "u6-to-help",
        unitId: "u6_verbs",
        en: "to help",
        pt: "ajudar",
        exampleEn: "I am Silvestre, and I am always here to help you.",
        examplePt: "Eu sou o Silvestre e estou sempre aqui para ajudar você.",
        blankSentenceEn: "I am Silvestre, and I am always here ___ you.",
        scenario: "checkin",
      },
      {
        id: "u6-to-call",
        unitId: "u6_verbs",
        en: "to call",
        pt: "ligar/chamar",
        exampleEn: "Would you like me to call a taxi or a jardineira?",
        examplePt: "Gostaria que eu chamasse um táxi ou uma jardineira?",
        blankSentenceEn: "Would you like me ___ a taxi or a jardineira?",
        scenario: "checkout",
      },
      {
        id: "u6-to-check",
        unitId: "u6_verbs",
        en: "to check",
        pt: "verificar",
        exampleEn: "Wait one moment, I am going to check the tide table.",
        examplePt: "Espere um instante, vou verificar a tábua de marés.",
        blankSentenceEn: "Wait one moment, I am going ___ the tide table.",
        scenario: "tours_barra_grande",
      },
      {
        id: "u6-to-wait",
        unitId: "u6_verbs",
        en: "to wait",
        pt: "esperar",
        exampleEn: "Feel free to wait in the lounge while we call your taxi.",
        examplePt: "Fique à vontade para esperar no lounge enquanto chamamos seu táxi.",
        blankSentenceEn: "Feel free ___ in the lounge while we call your taxi.",
        scenario: "checkout",
      },
    ],
  },
];

export const ALL_VOCAB_WORDS: VocabWord[] = VOCAB_UNITS.flatMap((u) => u.words);

export function getVocabWordById(id: string): VocabWord | undefined {
  return ALL_VOCAB_WORDS.find((w) => w.id === id);
}

export function getLessonsForUnit(unit: VocabUnit): VocabLesson[] {
  const words = unit.words;
  // Divide unit words into lessons of ~5 new words (max 5, min 4 unless remainder is 3)
  const chunks: VocabWord[][] = [];
  if (words.length === 12) {
    chunks.push(words.slice(0, 4), words.slice(4, 8), words.slice(8, 12));
  } else if (words.length === 10) {
    chunks.push(words.slice(0, 5), words.slice(5, 10));
  } else if (words.length === 18) {
    chunks.push(
      words.slice(0, 5),
      words.slice(5, 10),
      words.slice(10, 14),
      words.slice(14, 18)
    );
  } else {
    for (let i = 0; i < words.length; i += 5) {
      chunks.push(words.slice(i, i + 5));
    }
  }

  return chunks.map((chunk, idx) => {
    // Review prior words from earlier lessons in this unit (or previous unit if idx === 0 and number > 1)
    const unitIndex = VOCAB_UNITS.findIndex((u) => u.id === unit.id);
    const prevUnitWords = unitIndex > 0 ? VOCAB_UNITS[unitIndex - 1].words.slice(-2) : [];
    const earlierInUnit = words.slice(0, words.indexOf(chunk[0]));
    const reviewPool = [...earlierInUnit, ...prevUnitWords].slice(-4);

    return {
      id: `${unit.id}__l${idx + 1}`,
      unitId: unit.id,
      lessonIndex: idx,
      title: `Lição ${idx + 1} de ${chunks.length}`,
      newWordIds: chunk.map((w) => w.id),
      reviewWordIds: reviewPool.map((w) => w.id),
    };
  });
}

export const ALL_VOCAB_LESSONS: VocabLesson[] = VOCAB_UNITS.flatMap((u) =>
  getLessonsForUnit(u)
);

function shuffleWithSeed<T>(items: T[], seedOffset = 0): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(((Math.sin(i * 9301 + seedOffset * 49297 + 233) + 1) / 2) * (i + 1)) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickDistractors(
  target: VocabWord,
  count: number,
  seed: number
): VocabWord[] {
  const sameUnit = ALL_VOCAB_WORDS.filter(
    (w) => w.id !== target.id && w.unitId === target.unitId
  );
  const otherUnits = ALL_VOCAB_WORDS.filter(
    (w) => w.id !== target.id && w.unitId !== target.unitId
  );
  const pool = [...shuffleWithSeed(sameUnit, seed), ...shuffleWithSeed(otherUnits, seed + 7)];
  const unique: VocabWord[] = [];
  const usedLabels = new Set<string>([target.en.toLowerCase(), target.pt.toLowerCase()]);
  for (const w of pool) {
    if (unique.length >= count) break;
    if (!usedLabels.has(w.en.toLowerCase()) && !usedLabels.has(w.pt.toLowerCase())) {
      usedLabels.add(w.en.toLowerCase());
      usedLabels.add(w.pt.toLowerCase());
      unique.push(w);
    }
  }
  return unique;
}

export function buildLessonExercises(
  targetWords: VocabWord[],
  reviewWords: VocabWord[] = [],
  seedBase = Date.now() % 1000
): VocabExercise[] {
  const combined = [...targetWords, ...reviewWords];
  if (combined.length === 0) return [];

  const getWord = (idx: number) => combined[idx % combined.length];
  const exercises: VocabExercise[] = [];

  // 1. Ouvir áudio e escolher palavra (2 questões)
  for (let i = 0; i < 2; i++) {
    const word = getWord(i);
    const distractors = pickDistractors(word, 3, seedBase + i * 11);
    const options = shuffleWithSeed(
      [
        { id: word.id, label: word.en, isCorrect: true },
        ...distractors.map((d) => ({ id: d.id, label: d.en, isCorrect: false })),
      ],
      seedBase + i + 3
    );
    exercises.push({
      id: `ex-listen-en-${i}-${word.id}`,
      type: "listen_pick_en",
      word,
      promptPt: "Ouça o áudio e toque na palavra em inglês correta:",
      audioText: word.en,
      options,
    });
  }

  // 2. Escolher a tradução em português (4 opções) (2 questões)
  for (let i = 0; i < 2; i++) {
    const word = getWord(i + 1);
    const distractors = pickDistractors(word, 3, seedBase + i * 19 + 5);
    const options = shuffleWithSeed(
      [
        { id: word.id, label: word.pt, isCorrect: true },
        ...distractors.map((d) => ({ id: d.id, label: d.pt, isCorrect: false })),
      ],
      seedBase + i + 9
    );
    exercises.push({
      id: `ex-pick-pt-${i}-${word.id}`,
      type: "pick_pt",
      word,
      promptPt: "Qual é o significado desta palavra em português?",
      audioText: word.en,
      options,
    });
  }

  // 3. Relacionar pares inglês-português (1 questão com 4 pares)
  const pairWords: VocabWord[] = [];
  for (let i = 0; i < combined.length && pairWords.length < 4; i++) {
    const candidate = combined[i];
    if (!pairWords.some((p) => p.id === candidate.id)) {
      pairWords.push(candidate);
    }
  }
  if (pairWords.length < 4) {
    for (const extra of pickDistractors(getWord(0), 4 - pairWords.length, seedBase + 31)) {
      pairWords.push(extra);
    }
  }
  exercises.push({
    id: `ex-match-${pairWords.map((p) => p.id).join("-")}`,
    type: "match_pairs",
    word: pairWords[0],
    promptPt: "Relacione os pares em inglês e português:",
    pairs: pairWords.map((w) => ({ wordId: w.id, en: w.en, pt: w.pt })),
  });

  // 4. Montar frase de atendimento com blocos de palavras (2 questões)
  for (let i = 0; i < 2; i++) {
    const word = getWord(i + 2);
    const cleanTokens = word.exampleEn.split(/\s+/).filter(Boolean);
    const extraDistractorWords = ["hotel", "tonight", "maybe"].filter(
      (w) => !word.exampleEn.toLowerCase().includes(w)
    );
    const blocks = shuffleWithSeed(
      [...cleanTokens, ...extraDistractorWords.slice(0, 1)],
      seedBase + i * 29 + 13
    );
    exercises.push({
      id: `ex-build-${i}-${word.id}`,
      type: "build_sentence",
      word,
      promptPt: "Monte a frase de atendimento em inglês usando os blocos:",
      audioText: word.exampleEn,
      sentenceBlocks: blocks,
      targetSentence: word.exampleEn,
    });
  }

  // 5. Completar a lacuna da frase (1 questão)
  {
    const word = getWord(3);
    const distractors = pickDistractors(word, 3, seedBase + 41);
    const options = shuffleWithSeed(
      [
        { id: word.id, label: word.en, isCorrect: true },
        ...distractors.map((d) => ({ id: d.id, label: d.en, isCorrect: false })),
      ],
      seedBase + 43
    );
    exercises.push({
      id: `ex-blank-${word.id}`,
      type: "fill_blank",
      word,
      promptPt: "Complete a frase de atendimento com a palavra certa:",
      audioText: word.exampleEn,
      blankSentenceEn: word.blankSentenceEn,
      options,
    });
  }

  // 6. Falar a palavra/frase no microfone (1 questão, com botão 'Não posso falar agora')
  {
    const word = getWord(0);
    exercises.push({
      id: `ex-speak-${word.id}`,
      type: "speak_word",
      word,
      promptPt: "Fale em inglês no microfone (ou toque em 'Não posso falar agora'):",
      audioText: word.en,
      expectedText: word.en,
    });
  }

  // 7. Ouvir e digitar (1 questão)
  {
    const word = getWord(Math.min(4, combined.length - 1));
    exercises.push({
      id: `ex-type-${word.id}`,
      type: "listen_type",
      word,
      promptPt: "Ouça com atenção e digite a palavra ou expressão em inglês:",
      audioText: word.en,
      expectedText: word.en,
    });
  }

  // Reorder slightly so similar exercise types aren't back-to-back
  return [
    exercises[0], // listen_pick_en #1
    exercises[2], // pick_pt #1
    exercises[4], // match_pairs
    exercises[5], // build_sentence #1
    exercises[7], // fill_blank
    exercises[1], // listen_pick_en #2
    exercises[8], // speak_word
    exercises[3], // pick_pt #2
    exercises[6], // build_sentence #2
    exercises[9], // listen_type
  ].filter(Boolean);
}
