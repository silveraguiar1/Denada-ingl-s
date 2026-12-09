export const POUSADA_KNOWLEDGE_PROMPT = `POUSADA DENADA — DADOS OFICIAIS (FONTE DA VERDADE):
- Pousada: Pousada Denada, localizada em Barra Grande, Bahia (Brasil).
- Atendente / recepcionista: Silvestre.
- Acomodações (bangalôs e suítes): estilo rústico com teto de madeira, cama com mosquiteiro (para dormir com as janelas abertas), luminárias artesanais de fibras naturais e alguns quartos no andar superior (escada).
- Café da manhã: servido das 8:00 às 10:00 (8:00 a.m. – 10:00 a.m.), EM BANDEJA NO RESTAURANTE (não é servido no quarto), com frutas tropicais frescas, suco feito na hora, café ou chá, bolos e pão caseiro.
- Restaurante: aberto para almoço e jantar das 12:00 às 21:00 (12:00 p.m. – 9:00 p.m.).
- Piscina: a pousada possui APENAS UMA piscina (de frente para a praia, cercada por coqueiros e jardim com espreguiçadeiras sob pergolado florido), aberta até 20:00 (8:00 p.m.).
- Toalhas de piscina/praia: fornecidas pela pousada, com taxa de higienização de R$ 4,00 por toalha.
- Frigobar do quarto: vem vazio; o hóspede pode abastecer com seus próprios itens pessoais.
- Áreas comuns (piscina, lounge à sombra e jardim): bebidas apenas do bar/restaurante da pousada (não é permitido levar bebida própria para a área da piscina/jardim).
- TV nos quartos: canais abertos + aplicativos de streaming (Netflix, Amazon Prime, Disney+, etc.).
- Wi-Fi: qualquer rede chamada "Denada", senha: denada00.
- Som / caixinha de som: proibido usar caixa de som portátil (preservar o silêncio e o som da natureza).
- Manutenção: equipe funciona diariamente das 8:00 às 17:00 (8:00 a.m. – 5:00 p.m.). Problemas técnicos fora desse horário (resistência/aquecimento do chuveiro, lâmpada, ar-condicionado) são registrados e resolvidos com prioridade na manhã seguinte.
- Falta de energia: os quartos possuem luzes de emergência que acendem automaticamente.
- Check-out: até 12:00 (12:00 p.m.). Pedimos previsão de horário na véspera.
- Conta do restaurante: paga na recepção. Se o check-out for antes do café da manhã (ex: saída de madrugada/cedo), o pagamento deve ser feito na véspera.
- Transporte e malas na saída: ajudamos com as malas e chamamos jardineira (caminhonete aberta de transporte local) ou táxi.
- Passeio de lancha em Barra Grande: indicamos a parceira Dia Feliz Turismo (empresa independente responsável pela operação e segurança), WhatsApp +55 73 8171-3279 (wa.me/557381713279). Preços e horários exatos são informados diretamente pela Dia Feliz Turismo.

REGRA ABSOLUTA: Nunca invente horários, preços, senhas ou políticas que contradigam os dados acima.`;

export interface MessageTemplate {
  id: string;
  title: string;
  subtitle: string;
  usesGuestName: boolean;
  body: string;
}

export const MESSAGE_TEMPLATES: MessageTemplate[] = [
  {
    id: "welcome_guide",
    title: "Welcome Guide",
    subtitle: "Mensagem de boas-vindas com todas as regras e horários da pousada",
    usesGuestName: true,
    body: `Good afternoon, {name}! We're so happy to have you here.
I'm Silvestre, and to make your stay perfect, here's some essential information about how things work at the pousada:
☕ Food & Dining
Breakfast: served from 8:00 to 10:00 a.m.
Restaurant: open for lunch and dinner from 12:00 p.m. to 9:00 p.m.
🏊 Pool & Leisure
Hours: open until 8:00 p.m.
Towels: we provide towels for outdoor use (cleaning fee of R$ 4.00 per towel).
❄️ Drinks & Minibar
In your room: the minibar is empty, so you're free to stock it with your own items.
Common areas (pool/garden): we kindly ask that drinks in these areas be ordered exclusively from our bar/restaurant. 🍹
📺 Entertainment
TVs have local channels and streaming apps (Netflix, Amazon Prime, Disney+, etc.).
🛜 Wi-Fi
Network: Denada (any of them)
Password: denada00
🔇 Good Neighbors
To make sure everyone can rest, portable speakers are not allowed. Let's enjoy the sounds of nature! 🌊
🔧 Support & Maintenance
Our maintenance team works daily from 8:00 a.m. to 5:00 p.m.
If a technical issue comes up after hours (shower heater, light bulbs, air conditioning), we'll log it and make it a priority first thing the next morning.
💡 Power & Emergencies
If there's a power outage in the area, the rooms have emergency lights that turn on automatically for your safety and comfort.
If you have any questions or special requests, just message us here.
Enjoy your stay! 💙
Silvestre and the Denada Team`,
  },
  {
    id: "boat_tour",
    title: "Boat Tour",
    subtitle: "Indicação da parceira Dia Feliz Turismo para passeio de lancha",
    usesGuestName: false,
    body: `Good afternoon!
For boat tours in Barra Grande, Pousada Denada recommends our partner Dia Feliz Turismo (an independent company responsible for the tour operation and safety). 🚤🌴
Message them directly on WhatsApp: 👉 wa.me/557381713279
Best regards, Silvestre.`,
  },
  {
    id: "checkout_reminder",
    title: "Check-out Reminder",
    subtitle: "Lembrete na véspera sobre horário, conta do restaurante e transporte",
    usesGuestName: true,
    body: `Good afternoon, {name}! 👋🌴
Silvestre here. We hope you're enjoying every moment in Barra Grande! ☀️
Since your stay is coming to an end, could you let us know roughly what time you plan to check out tomorrow?
This helps us organize our team and make sure your departure goes smoothly. A few quick reminders:
Check-out time: by 12:00 p.m.
Restaurant bill: if you had anything from the restaurant, you can settle it at the front desk.
Note: if you're checking out before breakfast, please settle your restaurant bill the day before.
If you need help with your luggage or would like us to call a jardineira (local open-air shuttle) or a taxi, just let us know! 🛄
Thank you so much for choosing Pousada Denada!`,
  },
];
