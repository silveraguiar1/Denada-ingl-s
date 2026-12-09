import { ScenarioId, ShadowingPhrase, SrsCard } from "../types/app";

interface SeedEntry {
  id?: string;
  scenario: ScenarioId;
  level: number;
  ptPrompt: string;
  enSentence: string;
  notesPt: string;
}

// 24 Frases oficiais da Pousada Denada (Barra Grande, Bahia)
const DENADA_OFFICIAL_ENTRIES: SeedEntry[] = [
  // BOAS-VINDAS E REGRAS (10)
  {
    id: "denada-welcome-1",
    scenario: "welcome_rules",
    level: 1,
    ptPrompt: "Diga que o café da manhã é servido das 8h às 10h.",
    enSentence: "Breakfast is served from 8 to 10 a.m.",
    notesPt: "Horário oficial do café da manhã na Pousada Denada: 8:00 às 10:00.",
  },
  {
    id: "denada-welcome-2",
    scenario: "welcome_rules",
    level: 1,
    ptPrompt: "Diga que o restaurante abre para almoço e jantar do meio-dia às 21h.",
    enSentence: "The restaurant is open for lunch and dinner from noon to 9 p.m.",
    notesPt: "'Noon' = meio-dia (12:00). Evite dizer '12 p.m.' na fala quando 'noon' soa mais claro.",
  },
  {
    id: "denada-welcome-3",
    scenario: "welcome_rules",
    level: 1,
    ptPrompt: "Informe que a piscina fica aberta até as 20h.",
    enSentence: "The pool is open until 8 p.m.",
    notesPt: "Use 'until 8 p.m.' para indicar o horário limite.",
  },
  {
    id: "denada-welcome-4",
    scenario: "welcome_rules",
    level: 1,
    ptPrompt: "Explique que há toalhas de piscina disponíveis com taxa de higienização de R$ 4 por toalha.",
    enSentence: "We have pool towels. There's a cleaning fee of 4 reais per towel.",
    notesPt: "'Cleaning fee' = taxa de higienização.",
  },
  {
    id: "denada-welcome-5",
    scenario: "welcome_rules",
    level: 2,
    ptPrompt: "Avise que o frigobar vem vazio e o hóspede pode colocar itens pessoais.",
    enSentence: "The minibar is empty, so feel free to put your own things in it.",
    notesPt: "'Feel free to...' deixa o hóspede à vontade.",
  },
  {
    id: "denada-welcome-6",
    scenario: "welcome_rules",
    level: 2,
    ptPrompt: "Explique que na piscina as bebidas devem ser pedidas no bar da pousada.",
    enSentence: "By the pool, drinks have to be ordered from our bar.",
    notesPt: "'By the pool' = perto/na área da piscina.",
  },
  {
    id: "denada-welcome-7",
    scenario: "welcome_rules",
    level: 1,
    ptPrompt: "Passe o nome da rede Wi-Fi (Denada) e a senha (denada00).",
    enSentence: "The Wi-Fi network is Denada and the password is denada00.",
    notesPt: "Qualquer rede chamada Denada, senha denada00.",
  },
  {
    id: "denada-welcome-8",
    scenario: "welcome_rules",
    level: 2,
    ptPrompt: "Diga que a TV tem aplicativos de streaming como Netflix e Prime Video.",
    enSentence: "The TV has streaming apps like Netflix and Prime Video.",
    notesPt: "Canais abertos + Netflix, Amazon Prime, Disney+ etc.",
  },
  {
    id: "denada-welcome-9",
    scenario: "welcome_rules",
    level: 2,
    ptPrompt: "Peça com educação para não usar caixinha de som portátil para manter o silêncio.",
    enSentence: "I'm sorry, portable speakers aren't allowed. We like to keep it quiet.",
    notesPt: "'Portable speakers' = caixinha de som portátil.",
  },
  {
    id: "denada-welcome-10",
    scenario: "welcome_rules",
    level: 2,
    ptPrompt: "Tranquilize o hóspede dizendo que, se faltar luz, as luzes de emergência acendem sozinhas.",
    enSentence: "If the power goes out, the emergency lights turn on automatically.",
    notesPt: "'Power goes out' = falta energia.",
  },

  // MANUTENÇÃO (4)
  {
    id: "denada-maint-1",
    scenario: "maintenance",
    level: 1,
    ptPrompt: "Informe que a equipe de manutenção trabalha das 8h às 17h.",
    enSentence: "Our maintenance team works from 8 a.m. to 5 p.m.",
    notesPt: "Pronuncie 'maintenance' como 'mêin-tê-nâns'.",
  },
  {
    id: "denada-maint-2",
    scenario: "maintenance",
    level: 2,
    ptPrompt: "Peça desculpas pelo chuveiro à noite e diga que vai registrar para consertar logo cedo.",
    enSentence: "I'm sorry about the shower. I'll log it and we'll fix it first thing tomorrow morning.",
    notesPt: "'First thing tomorrow morning' = logo na primeira hora amanhã.",
  },
  {
    id: "denada-maint-3",
    scenario: "maintenance",
    level: 2,
    ptPrompt: "Pergunte se o ar-condicionado não está funcionando e diga que vai verificar.",
    enSentence: "Is the air conditioning not working? Let me check that for you.",
    notesPt: "Atendimento prestativo e rápido.",
  },
  {
    id: "denada-maint-4",
    scenario: "maintenance",
    level: 1,
    ptPrompt: "Avise que vai mandar alguém trocar a lâmpada.",
    enSentence: "I'll send someone to change the light bulb.",
    notesPt: "'Light bulb' = lâmpada.",
  },

  // PASSEIOS (3)
  {
    id: "denada-tours-1",
    scenario: "tours",
    level: 1,
    ptPrompt: "Indique a parceira Dia Feliz Turismo para passeios de lancha.",
    enSentence: "For boat tours, we recommend our partner, Dia Feliz Turismo.",
    notesPt: "Empresa parceira oficial de passeios de lancha em Barra Grande.",
  },
  {
    id: "denada-tours-2",
    scenario: "tours",
    level: 2,
    ptPrompt: "Explique que a Dia Feliz Turismo é uma empresa independente responsável pelo passeio e segurança.",
    enSentence: "They're an independent company, and they handle the tour and safety.",
    notesPt: "'Handle' = cuidam / são responsáveis por.",
  },
  {
    id: "denada-tours-3",
    scenario: "tours",
    level: 1,
    ptPrompt: "Diga que o hóspede pode mandar WhatsApp direto para eles e que você vai enviar o link.",
    enSentence: "You can message them directly on WhatsApp. I'll send you the link.",
    notesPt: "WhatsApp da Dia Feliz Turismo: +55 73 8171-3279.",
  },

  // CHECK-OUT OFICIAL (7)
  {
    id: "denada-checkout-1",
    scenario: "checkout",
    level: 1,
    ptPrompt: "Pergunte a que horas o hóspede planeja fazer o check-out amanhã.",
    enSentence: "What time are you planning to check out tomorrow?",
    notesPt: "Sempre pedir previsão na véspera para organizar a equipe.",
  },
  {
    id: "denada-checkout-2",
    scenario: "checkout",
    level: 1,
    ptPrompt: "Informe que o check-out é até as 12h (meio-dia).",
    enSentence: "Check-out is by 12 p.m.",
    notesPt: "'By 12 p.m.' = até meio-dia.",
  },
  {
    id: "denada-checkout-3",
    scenario: "checkout",
    level: 2,
    ptPrompt: "Diga que o hóspede pode acertar a conta do restaurante na recepção.",
    enSentence: "You can settle your restaurant bill at the front desk.",
    notesPt: "'Settle your bill' = acertar/pagar a conta.",
  },
  {
    id: "denada-checkout-4",
    scenario: "checkout",
    level: 2,
    ptPrompt: "Avise que quem sai antes do café da manhã deve pagar a conta na noite anterior.",
    enSentence: "If you're leaving before breakfast, please pay the bill the night before.",
    notesPt: "Regra essencial para check-outs de madrugada ou cedo.",
  },
  {
    id: "denada-checkout-5",
    scenario: "checkout",
    level: 1,
    ptPrompt: "Pergunte se o hóspede gostaria de ajuda com as malas.",
    enSentence: "Would you like help with your luggage?",
    notesPt: "'Luggage' não tem plural ('luggages' está errado).",
  },
  {
    id: "denada-checkout-6",
    scenario: "checkout",
    level: 2,
    ptPrompt: "Pergunte se deve chamar um táxi ou uma jardineira para o hóspede.",
    enSentence: "Should I call a taxi or a jardineira for you?",
    notesPt: "Se o estrangeiro não souber o que é jardineira, explique: 'local open-air shuttle'.",
  },
  {
    id: "denada-checkout-7",
    scenario: "checkout",
    level: 1,
    ptPrompt: "Agradeça pela hospedagem e deseje boa viagem.",
    enSentence: "Thank you for staying with us! Have a safe trip.",
    notesPt: "Despedida calorosa da Pousada Denada.",
  },
];

// Frases complementares alinhadas com Barra Grande & Pousada Denada
const RAW_COMPLEMENTARY_ENTRIES: SeedEntry[] = [
  // CHECK-IN
  {
    scenario: "checkin",
    level: 1,
    ptPrompt: "Dê as boas-vindas em nome do Silvestre na Pousada Denada e pergunte se há reserva.",
    enSentence: "Welcome to Pousada Denada! I'm Silvestre. Do you have a reservation?",
    notesPt: "Abertura simpática no balcão apresentando seu nome.",
  },
  {
    scenario: "checkin",
    level: 1,
    ptPrompt: "Peça o passaporte ou documento de identidade do hóspede, por favor.",
    enSentence: "May I see your passport or ID, please?",
    notesPt: "'May I see...' é mais educado que 'Give me...'.",
  },
  {
    scenario: "checkin",
    level: 1,
    ptPrompt: "Avise ao hóspede que o quarto dele já está pronto e entregue a chave.",
    enSentence: "Your room is ready. Here is your key.",
    notesPt: "Curta, clara e simpática para entregar a chave.",
  },
  {
    scenario: "checkin",
    level: 1,
    ptPrompt: "Diga que vocês podem guardar as malas enquanto o quarto fica pronto.",
    enSentence: "We can store your luggage at the reception until your room is ready.",
    notesPt: "'Store your luggage' significa guardar as malas com segurança.",
  },
  {
    scenario: "checkin",
    level: 2,
    ptPrompt: "Peça para o hóspede preencher a ficha de registro rapidamente.",
    enSentence: "Could you please fill out this quick registration form?",
    notesPt: "'Fill out' = preencher um formulário ou ficha.",
  },
  {
    scenario: "checkin",
    level: 2,
    ptPrompt: "Pergunte em qual nome está feita a reserva.",
    enSentence: "Under what name is the reservation, please?",
    notesPt: "Use 'Under what name...' em vez de 'Who reserved?'.",
  },
  {
    scenario: "checkin",
    level: 3,
    ptPrompt: "Avise que vai mandar o Guia de Boas-Vindas pelo WhatsApp para o hóspede.",
    enSentence: "I'll send you our Welcome Guide on WhatsApp with all the pousada details.",
    notesPt: "Liga o atendimento presencial com o modelo de mensagem do WhatsApp.",
  },
  {
    scenario: "checkin",
    level: 3,
    ptPrompt: "Confirme as datas da reserva: três noites, com saída na sexta-feira.",
    enSentence: "Let me confirm your stay: three nights, checking out on Friday, correct?",
    notesPt: "'Checking out on Friday' evita confusão com datas.",
  },

  // CAFÉ DA MANHÃ & RESTAURANTE
  {
    scenario: "breakfast",
    level: 1,
    ptPrompt: "Informe que o café da manhã das 8h às 10h já está incluído na diária.",
    enSentence: "Breakfast is served from 8 to 10 a.m. and is included in your stay.",
    notesPt: "Sempre reforce o horário correto: 8:00 às 10:00.",
  },
  {
    scenario: "breakfast",
    level: 2,
    ptPrompt: "Pergunte se o hóspede gostaria de tapioca feita na hora ou ovos mexidos.",
    enSentence: "Would you like freshly made tapioca or scrambled eggs?",
    notesPt: "'Freshly made' valoriza o preparo artesanal da pousada.",
  },
  {
    scenario: "breakfast",
    level: 2,
    ptPrompt: "Pergunte se alguém tem alergia alimentar ou restrição como glúten ou lactose.",
    enSentence: "Do you have any food allergies or dietary restrictions?",
    notesPt: "Muito importante perguntar no check-in ou no café.",
  },
  {
    scenario: "breakfast",
    level: 2,
    ptPrompt: "Avise que o restaurante também serve almoço e jantar até as 21h.",
    enSentence: "Our restaurant also serves lunch and dinner from 12 to 9 p.m.",
    notesPt: "Horário oficial do restaurante: 12:00 às 21:00.",
  },
  {
    scenario: "breakfast",
    level: 3,
    ptPrompt: "Explique que todas as manhãs há frutas tropicais, pão de queijo e suco natural.",
    enSentence: "Every morning we have fresh tropical fruit, Brazilian cheese bread, and natural juice.",
    notesPt: "Pão de queijo costuma ser chamado de 'Brazilian cheese bread'.",
  },

  // QUARTO, WI-FI E MANUTENÇÃO
  {
    scenario: "room_issues",
    level: 1,
    ptPrompt: "Diga que a senha do Wi-Fi é denada00 em qualquer rede chamada Denada.",
    enSentence: "You can connect to any Denada Wi-Fi network using the password denada00.",
    notesPt: "Rede: Denada · Senha: denada00.",
  },
  {
    scenario: "room_issues",
    level: 1,
    ptPrompt: "Explique a taxa de R$ 4,00 ao entregar toalhas extras de piscina/praia.",
    enSentence: "Here are your pool towels. Just a reminder, there's a 4 reais cleaning fee per towel.",
    notesPt: "Sempre informe a taxa de R$ 4,00 de forma leve e clara.",
  },
  {
    scenario: "room_issues",
    level: 2,
    ptPrompt: "Explique que a TV tem canais abertos e apps como Netflix, Prime e Disney+.",
    enSentence: "Our TVs have local channels as well as Netflix, Amazon Prime, and Disney+.",
    notesPt: "Confirme se o hóspede precisa de ajuda com o controle remoto.",
  },
  {
    scenario: "room_issues",
    level: 2,
    ptPrompt: "Peça para não jogar papel higiênico no vaso sanitário, e sim no cesto de lixo.",
    enSentence: "Please throw toilet paper in the trash bin, not in the toilet.",
    notesPt: "Aviso essencial em pousadas no Brasil para turistas estrangeiros.",
  },
  {
    scenario: "room_issues",
    level: 3,
    ptPrompt: "Explique que a energia caiu na região, mas as luzes de emergência do quarto ligam sozinhas.",
    enSentence: "There's a local power outage, but the emergency lights in your room turn on automatically.",
    notesPt: "Passa tranquilidade imediata ao hóspede.",
  },
  {
    scenario: "room_issues",
    level: 3,
    ptPrompt: "Explique que às 22h a manutenção já encerrou (8h–17h), mas será prioridade amanhã cedo.",
    enSentence: "Our maintenance team works from 8 a.m. to 5 p.m., so I'll log this as top priority for tomorrow morning.",
    notesPt: "'Top priority' = prioridade máxima.",
  },

  // INDICAÇÕES (BARRA GRANDE)
  {
    scenario: "recommendations",
    level: 1,
    ptPrompt: "Diga que você pode chamar uma jardineira ou um táxi para o hóspede.",
    enSentence: "I can call a taxi or a jardineira for you whenever you need.",
    notesPt: "Jardineira = caminhonete aberta tradicional de transporte na Península de Maraú.",
  },
  {
    scenario: "recommendations",
    level: 2,
    ptPrompt: "Explique que a jardineira é o transporte local aberto típico de Barra Grande.",
    enSentence: "A jardineira is our local open-air shuttle—it's the easiest way to get around Barra Grande.",
    notesPt: "Ajuda o turista estrangeiro a entender o que é a jardineira.",
  },
  {
    scenario: "recommendations",
    level: 2,
    ptPrompt: "Explique que para preços e horários da lancha, a Dia Feliz Turismo responde direto no WhatsApp.",
    enSentence: "Since Dia Feliz Turismo operates the boat tours independently, they can give you exact prices and times on WhatsApp.",
    notesPt: "Não chute preços de passeios de terceiros!",
  },
  {
    scenario: "recommendations",
    level: 3,
    ptPrompt: "Sugira ir à praia na maré baixa para aproveitar as piscinas naturais.",
    enSentence: "I'd suggest visiting the beach at low tide to enjoy the natural pools in Barra Grande.",
    notesPt: "'Low tide' = maré baixa.",
  },
  {
    scenario: "recommendations",
    level: 3,
    ptPrompt: "Ofereça mandar a localização exata e dicas de Barra Grande pelo WhatsApp.",
    enSentence: "I can send you the exact pin and my favorite spots in Barra Grande on WhatsApp.",
    notesPt: "'Pin' = localização no mapa.",
  },

  // PAGAMENTOS
  {
    scenario: "payments",
    level: 1,
    ptPrompt: "Diga que aceitam cartão de crédito, débito, dinheiro e Pix.",
    enSentence: "We accept credit cards, debit cards, cash, and Pix.",
    notesPt: "Direta e clara.",
  },
  {
    scenario: "payments",
    level: 2,
    ptPrompt: "Avise que o consumo do restaurante é pago direto na recepção.",
    enSentence: "Any restaurant orders can be settled directly at the front desk.",
    notesPt: "Reforça a regra do restaurante da Pousada Denada.",
  },
  {
    scenario: "payments",
    level: 2,
    ptPrompt: "Diga que precisa conferir a disponibilidade antes de estender a estadia.",
    enSentence: "Let me check our availability so we can extend your stay.",
    notesPt: "'Extend your stay' = estender a estadia.",
  },
  {
    scenario: "payments",
    level: 3,
    ptPrompt: "Explique que Pix é uma transferência instantânea brasileira, mas estrangeiros costumam pagar no cartão.",
    enSentence: "Pix is a Brazilian instant bank transfer, so international guests usually pay by card or cash.",
    notesPt: "Esclarece rápido sem confundir o turista.",
  },

  // RECLAMAÇÕES
  {
    scenario: "complaint",
    level: 1,
    ptPrompt: "Peça desculpas sinceras pelo transtorno no quarto.",
    enSentence: "I am really sorry about the trouble in your room.",
    notesPt: "Valide o incômodo antes de explicar.",
  },
  {
    scenario: "complaint",
    level: 2,
    ptPrompt: "Peça com gentileza para abaixar/desligar a caixinha de som na piscina.",
    enSentence: "Excuse me, portable speakers aren't allowed in the common areas so everyone can relax to the sound of nature.",
    notesPt: "Firmeza com educação e foco no bem-estar de todos.",
  },
  {
    scenario: "complaint",
    level: 3,
    ptPrompt: "Explique com calma que bebidas próprias ficam no frigobar do quarto, e na piscina só do bar.",
    enSentence: "You're welcome to enjoy your own drinks inside your room, while by the pool we only serve drinks from our bar.",
    notesPt: "Mostra o que É permitido antes de dizer o que não é.",
  },
  {
    scenario: "complaint",
    level: 4,
    ptPrompt: "Ofereça trocar o hóspede de quarto ou enviar manutenção logo às 8h da manhã.",
    enSentence: "If another room is available I can move you now, or I'll send maintenance at 8 a.m. sharp.",
    notesPt: "'At 8 a.m. sharp' = às 8h em ponto.",
  },

  // CHECK-OUT EXTRA
  {
    scenario: "checkout",
    level: 2,
    ptPrompt: "Avise que o hóspede pode deixar as malas na recepção enquanto espera a jardineira ou táxi.",
    enSentence: "You can leave your bags here at reception while we wait for your taxi or jardineira.",
    notesPt: "Prático para saídas após as 12h.",
  },
  {
    scenario: "checkout",
    level: 3,
    ptPrompt: "Peça uma avaliação sincera se o hóspede gostou da Pousada Denada.",
    enSentence: "If you enjoyed your stay at Pousada Denada, we'd really appreciate a quick review.",
    notesPt: "Educado e sem pressionar.",
  },

  // LIGAÇÃO / WHATSAPP COTAÇÃO
  {
    scenario: "phone_quote",
    level: 1,
    ptPrompt: "Atenda dizendo 'Pousada Denada, Silvestre falando, como posso ajudar?'",
    enSentence: "Pousada Denada, Silvestre speaking! How can I help you?",
    notesPt: "Atendimento profissional e caloroso.",
  },
  {
    scenario: "phone_quote",
    level: 2,
    ptPrompt: "Pergunte para quais datas e para quantas pessoas é a cotação.",
    enSentence: "What dates are you looking at, and for how many guests?",
    notesPt: "Primeiras duas perguntas de qualquer cotação.",
  },
  {
    scenario: "phone_quote",
    level: 2,
    ptPrompt: "Peça para falar um pouco mais devagar porque a ligação está falhando.",
    enSentence: "Could you speak a little more slowly, please? The connection is breaking up.",
    notesPt: "Muito útil em ligações de celular na praia.",
  },

  // SMALL TALK
  {
    scenario: "small_talk",
    level: 1,
    ptPrompt: "Pergunte de onde o hóspede é e se é a primeira vez dele em Barra Grande.",
    enSentence: "Where are you from? Is this your first time in Barra Grande?",
    notesPt: "Quebra-gelo perfeito na Pousada Denada.",
  },
  {
    scenario: "small_talk",
    level: 2,
    ptPrompt: "Ensine ao hóspede o que significa 'De nada' em português.",
    enSentence: "In Portuguese, 'De nada' means 'You're welcome'—that's the name of our pousada!",
    notesPt: "Os hóspedes estrangeiros adoram saber o significado do nome.",
  },
  {
    scenario: "small_talk",
    level: 3,
    ptPrompt: "Diga que Barra Grande é famosa pelo pôr do sol e pelo som tranquilo da natureza.",
    enSentence: "Barra Grande is famous for its sunset and peaceful sounds of nature.",
    notesPt: "Conecta naturalmente com a cultura da pousada.",
  },

  // NOVAS FRASES DOS AMBIENTES REAIS DA POUSADA DENADA
  // [Quarto]
  {
    id: "denada-quarto-1",
    scenario: "checkin",
    level: 2,
    ptPrompt: "Descreva que os bangalôs e suítes têm um charme rústico.",
    enSentence: "Our bungalows and suites have a rustic charm.",
    notesPt: "'Rustic charm' valoriza o estilo natural dos bangalôs.",
  },
  {
    id: "denada-quarto-2",
    scenario: "room_issues",
    level: 2,
    ptPrompt: "Explique que a cama tem mosquiteiro para poder dormir com as janelas abertas.",
    enSentence: "The bed has a mosquito net, so you can sleep with the windows open.",
    notesPt: "'Mosquito net' = mosquiteiro.",
  },
  {
    id: "denada-quarto-3",
    scenario: "room_issues",
    level: 2,
    ptPrompt: "Conte que as luminárias são feitas à mão com fibras naturais.",
    enSentence: "The lamps are handmade from natural fibers.",
    notesPt: "'Handmade from natural fibers' = artesanais de fibras naturais.",
  },
  {
    id: "denada-quarto-4",
    scenario: "checkin",
    level: 1,
    ptPrompt: "Avise que o quarto fica no andar de cima e peça cuidado com a escada.",
    enSentence: "Your room is upstairs. Please watch your step on the stairs.",
    notesPt: "'Watch your step' = tenha cuidado onde pisa.",
  },

  // [Piscina]
  {
    id: "denada-piscina-1",
    scenario: "welcome_rules",
    level: 1,
    ptPrompt: "Diga que a piscina fica de frente para a praia e é um ótimo lugar para relaxar.",
    enSentence: "The pool faces the beach. It's a great spot to relax.",
    notesPt: "A Pousada Denada tem apenas uma piscina, de frente para o mar.",
  },
  {
    id: "denada-piscina-2",
    scenario: "welcome_rules",
    level: 1,
    ptPrompt: "Explique que nossa piscina é cercada por jardins.",
    enSentence: "Our pool is surrounded by gardens.",
    notesPt: "'Surrounded by' = cercada por.",
  },
  {
    id: "denada-piscina-3",
    scenario: "welcome_rules",
    level: 1,
    ptPrompt: "Convide o hóspede a usar as espreguiçadeiras à vontade.",
    enSentence: "Feel free to use the sun loungers.",
    notesPt: "'Sun loungers' = espreguiçadeiras.",
  },
  {
    id: "denada-piscina-4",
    scenario: "room_issues",
    level: 1,
    ptPrompt: "Pergunte se o hóspede gostaria de uma toalha para a piscina.",
    enSentence: "Would you like a towel for the pool?",
    notesPt: "Lembre de avisar da taxa de higienização de R$ 4,00 por toalha.",
  },

  // [Café da manhã]
  {
    id: "denada-cafe-1",
    scenario: "breakfast",
    level: 2,
    ptPrompt: "Explique que o café da manhã inclui frutas tropicais frescas, suco, bolos e pão caseiro.",
    enSentence: "Breakfast includes fresh tropical fruit, juice, cakes and homemade bread.",
    notesPt: "'Homemade bread' = pão feito na casa.",
  },
  {
    id: "denada-cafe-2",
    scenario: "breakfast",
    level: 1,
    ptPrompt: "Informe que o café da manhã é servido em uma bandeja no restaurante (não no quarto).",
    enSentence: "Breakfast is served on a tray in our restaurant.",
    notesPt: "'On a tray' = em uma bandeja.",
  },
  {
    id: "denada-cafe-3",
    scenario: "breakfast",
    level: 1,
    ptPrompt: "Pergunte se o hóspede prefere café ou chá.",
    enSentence: "Would you like coffee or tea?",
    notesPt: "Pergunta básica e gentil na hora de servir a bandeja.",
  },
  {
    id: "denada-cafe-4",
    scenario: "breakfast",
    level: 2,
    ptPrompt: "Diga que o suco é feito na hora todas as manhãs.",
    enSentence: "The juice is freshly made every morning.",
    notesPt: "'Freshly made' = espremido/feito na hora.",
  },

  // [Áreas comuns e bar]
  {
    id: "denada-comum-1",
    scenario: "welcome_rules",
    level: 2,
    ptPrompt: "Apresente a área de lounge como um bom lugar para ler ou descansar à sombra.",
    enSentence: "Our lounge area is a nice place to read or relax in the shade.",
    notesPt: "'In the shade' = na sombra.",
  },
  {
    id: "denada-comum-2",
    scenario: "welcome_rules",
    level: 1,
    ptPrompt: "Diga que o restaurante abre para almoço e jantar, do meio-dia às 21h.",
    enSentence: "The restaurant is open for lunch and dinner, from noon to 9 p.m.",
    notesPt: "Horário oficial do restaurante: 12:00 às 21:00.",
  },
  {
    id: "denada-comum-3",
    scenario: "small_talk",
    level: 1,
    ptPrompt: "Ofereça um drink fresco do bar da pousada.",
    enSentence: "Would you like a fresh drink from our bar?",
    notesPt: "Ótimo para oferecer na piscina ou no lounge.",
  },
  {
    id: "denada-comum-4",
    scenario: "recommendations",
    level: 1,
    ptPrompt: "Conte que à noite a praia fica bem calma e bonita.",
    enSentence: "At night, the beach is very calm and beautiful.",
    notesPt: "'At night' = à noite.",
  },
];

const ALL_ENTRIES = [...DENADA_OFFICIAL_ENTRIES, ...RAW_COMPLEMENTARY_ENTRIES];

export function createSeedSrsCards(): SrsCard[] {
  const now = Date.now();
  return ALL_ENTRIES.map((item, idx) => ({
    id: item.id || `seed-${item.scenario}-${idx + 1}`,
    ptPrompt: item.ptPrompt,
    enSentence: item.enSentence,
    scenario: item.scenario,
    level: item.level,
    notesPt: item.notesPt,
    intervalDays: 0,
    easeFactor: 2.5,
    repetitions: 0,
    nextReviewAt: now,
    createdAt: now,
    source: "seed",
  }));
}

export const STARTER_SHADOWING_PHRASES: ShadowingPhrase[] = ALL_ENTRIES.map((item, idx) => ({
  id: item.id ? `shad-${item.id}` : `shad-${item.scenario}-${idx + 1}`,
  scenario: item.scenario,
  level: item.level,
  enSentence: item.enSentence,
  ptTranslation: item.ptPrompt,
  focusSoundPt: item.notesPt,
}));
