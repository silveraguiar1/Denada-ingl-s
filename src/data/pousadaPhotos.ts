import { ScenarioId, VoiceScenarioId } from "../types/app";

export interface PousadaPhotoMeta {
  id: string;
  src: string;
  alt: string;
  isLowRes: boolean;
}

export const POUSADA_PHOTOS = {
  quartoBangalo: {
    id: "quarto-bangalo",
    src: "/fotos/quarto-bangalo.webp",
    alt: "Bangalô da Pousada Denada com estilo rústico, teto de madeira, mosquiteiro e luminárias artesanais",
    isLowRes: false,
  },
  piscinaPraia: {
    id: "piscina-praia",
    src: "/fotos/piscina-praia.webp",
    alt: "Piscina única da Pousada Denada de frente para a praia de Barra Grande",
    isLowRes: false,
  },
  piscinaJardim: {
    id: "piscina-jardim",
    src: "/fotos/piscina-jardim.webp",
    alt: "Outro ângulo da piscina da Pousada Denada junto ao jardim e espreguiçadeiras sob pergolado florido",
    isLowRes: false,
  },
  cafeMesa: {
    id: "cafe-da-manha-mesa",
    src: "/fotos/cafe-da-manha-mesa.webp",
    alt: "Café da manhã da Pousada Denada com frutas tropicais, suco natural, bolos e pães caseiros",
    isLowRes: false,
  },
  cafeBandeja: {
    id: "cafe-da-manha-bandeja",
    src: "/fotos/cafe-da-manha-bandeja.webp",
    alt: "Café da manhã servido em bandeja no restaurante da Pousada Denada",
    isLowRes: false,
  },
  praiaNoite: {
    id: "praia-noite",
    src: "/fotos/praia-noite.webp",
    alt: "Praia tranquila à noite em frente à Pousada Denada em Barra Grande",
    isLowRes: true,
  },
  barDrink: {
    id: "bar-drink",
    src: "/fotos/bar-drink.webp",
    alt: "Drink fresco do bar da Pousada Denada",
    isLowRes: true,
  },
  lounge: {
    id: "lounge",
    src: "/fotos/lounge.webp",
    alt: "Área de lounge à sombra na Pousada Denada para ler e descansar",
    isLowRes: true,
  },
  restaurante: {
    id: "restaurante",
    src: "/fotos/restaurante.webp",
    alt: "Restaurante da Pousada Denada em Barra Grande",
    isLowRes: true,
  },
} as const satisfies Record<string, PousadaPhotoMeta>;

export interface TourStop {
  id: string;
  titlePt: string;
  subtitlePt: string;
  photo: PousadaPhotoMeta;
  promptPt: string;
  focusPointsPt: string[];
  modelDescription: string;
  scenario: ScenarioId;
}

export const TOUR_STOPS: TourStop[] = [
  {
    id: "quarto-bangalo",
    titlePt: "Bangalôs e Quartos",
    subtitlePt: "Estilo rústico, teto de madeira, mosquiteiro e luminárias artesanais",
    photo: POUSADA_PHOTOS.quartoBangalo,
    promptPt:
      "Mostre este bangalô a um hóspede que acabou de chegar. Fale por 30 a 60 segundos em inglês destacando o estilo rústico, teto de madeira, cama confortável com mosquiteiro, luminárias artesanais e Wi-Fi (rede Denada, senha denada00).",
    focusPointsPt: [
      "Estilo rústico e teto de madeira",
      "Cama confortável com mosquiteiro",
      "Luminárias artesanais feitas de fibras naturais",
      "Wi-Fi rede Denada / senha denada00",
    ],
    modelDescription:
      "This is one of our bungalows. It has a rustic style, with a wooden ceiling, a comfortable bed with a mosquito net, and handmade lamps.",
    scenario: "checkin",
  },
  {
    id: "piscina-praia",
    titlePt: "Piscina de Frente para a Praia",
    subtitlePt: "A piscina única da pousada vista do lado do mar",
    photo: POUSADA_PHOTOS.piscinaPraia,
    promptPt:
      "Apresente a piscina principal (única piscina da pousada) de frente para a praia. Fale por 30 a 60 segundos mencionando que fica diante do mar, cercada por coqueiros, aberta até as 20h e com toalhas disponíveis (taxa de higienização de R$ 4).",
    focusPointsPt: [
      "Nossa única piscina fica de frente para a praia",
      "Cercada por coqueiros com vista para o mar",
      "Aberta até 20h, sem caixinha de som",
      "Bebidas na área da piscina somente do nosso bar",
    ],
    modelDescription:
      "This is our pool. It's right in front of the beach, surrounded by palm trees. You can swim and enjoy the ocean view.",
    scenario: "welcome_rules",
  },
  {
    id: "piscina-jardim",
    titlePt: "Piscina e Jardim com Pergolado",
    subtitlePt: "Outro ângulo da mesma piscina, com espreguiçadeiras e flores",
    photo: POUSADA_PHOTOS.piscinaJardim,
    promptPt:
      "Mostre este outro ângulo da mesma piscina ao lado do jardim. Fale por 30 a 60 segundos sobre as espreguiçadeiras sob o pergolado cheio de flores e convide o hóspede para relaxar em silêncio.",
    focusPointsPt: [
      "Outro ângulo da nossa única piscina, junto ao jardim",
      "Espreguiçadeiras sob um pergolado florido",
      "Ambiente silencioso e tranquilo para descansar",
    ],
    modelDescription:
      "This is another view of our pool, next to the garden. There are sun loungers under a pergola full of flowers. It's a quiet place to relax.",
    scenario: "welcome_rules",
  },
  {
    id: "cafe-da-manha-mesa",
    titlePt: "Café da Manhã da Pousada",
    subtitlePt: "Frutas frescas, suco de laranja, pães e bolos caseiros",
    photo: POUSADA_PHOTOS.cafeMesa,
    promptPt:
      "Apresente o café da manhã da Pousada Denada em inglês (30 a 60 s): diga o que servimos (frutas frescas, suco feito na hora, pão e bolos caseiros) e o horário correto (8h às 10h, servido no restaurante).",
    focusPointsPt: [
      "Horário oficial: 8:00 às 10:00",
      "Frutas tropicais frescas, suco natural, pães e bolos caseiros",
      "Servido no restaurante (não no quarto)",
    ],
    modelDescription:
      "This is our breakfast. We serve fresh fruit, orange juice, homemade bread and cakes, from 8 to 10 a.m.",
    scenario: "breakfast",
  },
  {
    id: "cafe-da-manha-bandeja",
    titlePt: "Serviço em Bandeja no Restaurante",
    subtitlePt: "Como o café da manhã é servido todas as manhãs",
    photo: POUSADA_PHOTOS.cafeBandeja,
    promptPt:
      "Explique ao hóspede em inglês (30 a 60 s) como funciona o serviço de café da manhã em bandeja no restaurante da pousada, e lembre que o restaurante também abre para almoço e jantar das 12h às 21h.",
    focusPointsPt: [
      "Servido em bandeja no nosso restaurante (não há serviço no quarto)",
      "Inclui frutas, petiscos/lanches, suco e café ou chá",
      "Restaurante aberto para almoço e jantar das 12h às 21h",
    ],
    modelDescription:
      "Breakfast is served on a tray in our restaurant, with fruit, snacks, juice and coffee.",
    scenario: "breakfast",
  },
];

export function getPhotoForPhrase(scenario: ScenarioId, enSentence = ""): PousadaPhotoMeta {
  const lower = enSentence.toLowerCase();

  if (lower.includes("lounge") || lower.includes("shade")) {
    return POUSADA_PHOTOS.lounge;
  }
  if (lower.includes("drink") && lower.includes("bar")) {
    return POUSADA_PHOTOS.barDrink;
  }
  if (lower.includes("at night") || lower.includes("low tide") || lower.includes("sunset")) {
    return POUSADA_PHOTOS.praiaNoite;
  }
  if (lower.includes("restaurant") && !lower.includes("tray")) {
    return POUSADA_PHOTOS.restaurante;
  }
  if (lower.includes("tray")) {
    return POUSADA_PHOTOS.cafeBandeja;
  }
  if (lower.includes("breakfast") || lower.includes("tapioca") || lower.includes("coffee") || lower.includes("juice")) {
    return POUSADA_PHOTOS.cafeMesa;
  }
  if (lower.includes("garden") || lower.includes("sun loungers")) {
    return POUSADA_PHOTOS.piscinaJardim;
  }
  if (lower.includes("pool") || lower.includes("beach")) {
    return POUSADA_PHOTOS.piscinaPraia;
  }

  switch (scenario) {
    case "checkin":
    case "room_issues":
    case "maintenance":
    case "phone_quote":
      return POUSADA_PHOTOS.quartoBangalo;
    case "breakfast":
      return POUSADA_PHOTOS.cafeMesa;
    case "welcome_rules":
    case "complaint":
      return POUSADA_PHOTOS.piscinaJardim;
    case "tours":
    case "tours_barra_grande":
      return POUSADA_PHOTOS.piscinaPraia;
    case "recommendations":
      return POUSADA_PHOTOS.praiaNoite;
    case "payments":
      return POUSADA_PHOTOS.restaurante;
    case "checkout":
      return POUSADA_PHOTOS.lounge;
    case "small_talk":
      return POUSADA_PHOTOS.barDrink;
    default:
      return POUSADA_PHOTOS.quartoBangalo;
  }
}

export function getPhotoForVoiceScenario(scenario: VoiceScenarioId): PousadaPhotoMeta {
  switch (scenario) {
    case "first_night":
    case "portable_speaker":
    case "boat_tour":
    case "tours":
    case "tours_barra_grande":
    case "family_kids":
      return POUSADA_PHOTOS.piscinaPraia;
    case "pool_towels_drinks":
    case "welcome_rules":
    case "complaint":
      return POUSADA_PHOTOS.piscinaJardim;
    case "cold_shower_night":
    case "power_outage":
    case "checkin":
    case "room_issues":
    case "maintenance":
    case "phone_quote":
    case "pre_arrival":
      return POUSADA_PHOTOS.quartoBangalo;
    case "checkout_eve":
      return POUSADA_PHOTOS.cafeBandeja;
    case "breakfast":
      return POUSADA_PHOTOS.cafeMesa;
    case "recommendations":
    case "natural_pools_tide":
      return POUSADA_PHOTOS.praiaNoite;
    case "payments":
      return POUSADA_PHOTOS.restaurante;
    case "checkout":
      return POUSADA_PHOTOS.lounge;
    case "small_talk":
      return POUSADA_PHOTOS.barDrink;
    default:
      return POUSADA_PHOTOS.piscinaPraia;
  }
}
