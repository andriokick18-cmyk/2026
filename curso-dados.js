// 🎓 Curso de Inglês — dados do curso (módulos, níveis, banco do teste de nível). Conteúdo criado pelo sócio (Diego), portado do app
// Next.js original para dentro do H2BApply. Só DADOS — nenhuma lógica de servidor aqui (ver mod-curso.js).
"use strict";
// Módulos do curso (área do aluno). Cada módulo tem cenários de conversa que
// o tutor de IA encena como um bate-papo (ver app/api/chat e ChatPractice).
const MODULES = [
  {
    key: "do-zero",
    emoji: "🧱",
    title: "Aprendizado — Do Zero",
    description: "Não sabe nada de inglês? Comece aqui: cumprimentos, verbo to be, números, objetos e primeiras frases — sempre conversando.",
    lesson: true,
    level: "zero",
    scenarios: [
      { key: "cumprimentos", title: "Cumprimentos e despedidas", prompt: "Lesson: greetings and goodbyes (Hello, Hi, Good morning, How are you?, See you). Practice in a tiny dialogue." },
      { key: "alfabeto", title: "Alfabeto e soletrar o nome", prompt: "Lesson: the English alphabet and spelling your own name and email out loud. Practice spelling words in the conversation." },
      { key: "to-be", title: "Verbo to be (I am, you are...)", prompt: "Lesson: verb to be in affirmative, negative and questions (I am, you are, he is...). Practice by asking the student about themselves." },
      { key: "numeros-zero", title: "Números de 1 a 100", prompt: "Lesson: numbers 1-100, ages, phone numbers and prices. Practice with questions like How old are you? What is your phone number?" },
      { key: "objetos", title: "Objetos, cores e this/that", prompt: "Lesson: everyday objects, colors, this/that/these/those, a/an. Practice by pointing at imaginary objects." },
      { key: "familia", title: "Família e pessoas (have/has)", prompt: "Lesson: family members and the verb have/has. Practice talking about the student's family." },
      { key: "rotina-zero", title: "Rotina com verbos básicos", prompt: "Lesson: very common action verbs (eat, drink, work, sleep, go, like, want) in present simple with I/you. Practice describing a normal day." },
      { key: "pedir-ajuda", title: "Pedir as coisas (I want / I need)", prompt: "Lesson: polite requests (I want, I need, Can I have, please, thank you). Practice ordering simple things." },
    ],
  },
  {
    key: "basico",
    emoji: "🌱",
    title: "Aprendizado — Básico",
    description: "Presente simples, can/can't, there is/are, passado básico e perguntas do dia a dia.",
    lesson: true,
    level: "basico",
    scenarios: [
      { key: "present-simple", title: "Presente simples (rotina)", prompt: "Lesson: present simple with he/she/it (-s), do/does for questions and negatives. Practice talking about routines and habits." },
      { key: "present-continuous", title: "Presente contínuo (agora)", prompt: "Lesson: present continuous (I am working, she is eating) vs present simple. Practice describing what is happening now." },
      { key: "can-cant", title: "Can / Can't (habilidades)", prompt: "Lesson: can and can't for ability, permission and requests. Practice with job skills and favors." },
      { key: "there-is", title: "There is / There are", prompt: "Lesson: there is, there are, some, any, plus places in a town and house. Practice describing a neighborhood." },
      { key: "past-regular", title: "Passado: verbos regulares (-ed)", prompt: "Lesson: past simple of regular verbs (worked, played, watched), time words like yesterday. Practice talking about yesterday." },
      { key: "past-irregular", title: "Passado: verbos irregulares", prompt: "Lesson: the most useful irregular verbs in past simple (go-went, have-had, see-saw, eat-ate, make-made). Practice telling a weekend story." },
      { key: "questions", title: "Fazer perguntas (wh-questions)", prompt: "Lesson: question words (who, what, where, when, why, how, how much). Practice asking and answering real-life questions." },
      { key: "future-going-to", title: "Futuro com going to", prompt: "Lesson: future plans with going to. Practice talking about plans for the week and the trip to the U.S." },
    ],
  },
  {
    key: "intermediario",
    emoji: "🚀",
    title: "Aprendizado — Intermediário",
    description: "Present perfect, will vs going to, modais, comparações, condicionais simples e phrasal verbs comuns.",
    lesson: true,
    level: "intermediario",
    scenarios: [
      { key: "present-perfect", title: "Present perfect (have done)", prompt: "Lesson: present perfect (have/has + past participle) with ever, never, already, yet, for, since. Practice talking about life experiences." },
      { key: "past-continuous", title: "Past continuous e histórias", prompt: "Lesson: past continuous vs past simple (I was working when...). Practice telling short stories." },
      { key: "will-vs-going", title: "Will vs going to", prompt: "Lesson: difference between will (decisions, promises, predictions) and going to (plans). Practice making plans and offers." },
      { key: "modals", title: "Modais: should, must, have to, might", prompt: "Lesson: should, must, have to, might, could for advice, obligation and possibility. Practice giving and asking for advice." },
      { key: "comparatives", title: "Comparações e superlativos", prompt: "Lesson: comparatives and superlatives (bigger than, the best). Practice comparing places, jobs and prices." },
      { key: "conditionals-1", title: "Condicionais (if... will / would)", prompt: "Lesson: first and second conditional (If it rains, I will... / If I had..., I would...). Practice with what-if questions." },
      { key: "phrasal-basic", title: "Phrasal verbs do dia a dia", prompt: "Lesson: 10 common phrasal verbs (pick up, look for, turn on, give up, find out, get along). Practice using them in real situations." },
      { key: "opinions", title: "Dar opinião e concordar/discordar", prompt: "Lesson: expressing opinions, agreeing and disagreeing politely. Practice with light debate topics." },
    ],
  },
  {
    key: "avancado",
    emoji: "🏆",
    title: "Aprendizado — Avançado",
    description: "Voz passiva, condicionais complexos, discurso indireto, phrasal verbs avançados, debate e entonação natural.",
    lesson: true,
    level: "avancado",
    scenarios: [
      { key: "passive", title: "Voz passiva", prompt: "Lesson: passive voice in several tenses (is made, was built, has been done). Practice describing processes and rules at work." },
      { key: "conditionals-23", title: "Condicionais 2 e 3 e wishes", prompt: "Lesson: second and third conditional and wish/if only (If I had known... / I wish I could...). Practice with regrets and hypotheticals." },
      { key: "reported", title: "Discurso indireto", prompt: "Lesson: reported speech (She said that..., He asked me if...). Practice retelling conversations." },
      { key: "phrasal-advanced", title: "Phrasal verbs e expressões idiomáticas", prompt: "Lesson: advanced phrasal verbs and idioms used by native speakers at work and in daily life. Practice using them naturally." },
      { key: "debate", title: "Debate e argumentação", prompt: "Lesson: building arguments, linking words (however, although, therefore), giving examples. Hold a respectful debate on a topic of the student's choice." },
      { key: "intonation", title: "Entonação e fala natural", prompt: "Lesson: sentence stress, intonation, linking sounds and contractions (gonna, wanna, gotta) so the student sounds natural. Focus on rhythm while chatting." },
      { key: "small-talk", title: "Small talk e humor americano", prompt: "Lesson: American small talk, polite responses, humor and slang. Practice casual conversation with coworkers and neighbors." },
      { key: "storytelling", title: "Contar histórias e experiências", prompt: "Lesson: storytelling with narrative tenses and connectors. Let the student tell a longer story and ask follow-up questions." },
    ],
  },
  {
    key: "iniciante",
    emoji: "🌱",
    title: "Módulo Iniciante",
    description: "Primeiros passos: se apresentar, números, cumprimentos e frases de sobrevivência.",
    scenarios: [
      { key: "apresentacao", title: "Se apresentar", aluno: "a person introducing themselves (the student talks about themselves)", prompt: "Greet the student and help them introduce themselves: name, country, age, family." },
      { key: "numeros", title: "Números, horas e datas", aluno: "a person asking and answering about numbers, time and dates", prompt: "Practice numbers, telling time, days of the week and dates in natural small talk." },
      { key: "sobrevivencia", title: "Frases de sobrevivência", aluno: "a person who needs help and must say survival phrases (ask for help, say they do not understand)", prompt: "Practice survival phrases: asking for help, saying you don't understand, asking someone to speak slowly." },
    ],
  },
  {
    key: "entrevista",
    emoji: "🎤",
    title: "Módulo Entrevista",
    description: "Do consulado ao aeroporto, e a entrevista com o empregador.",
    scenarios: [
      { key: "consulado", title: "Entrevista no consulado", aluno: "the VISA APPLICANT (a worker applying for an H-2B/H-2A visa) being interviewed — NOT the officer", prompt: "Act as a U.S. consular officer interviewing a H-2B/H-2A visa applicant: purpose of trip, employer, job, return plans." },
      { key: "aeroporto", title: "Imigração no aeroporto", aluno: "the TRAVELER arriving in the U.S. who is questioned at immigration — NOT the officer", prompt: "Act as a U.S. CBP officer at the airport immigration booth asking about the visit, job, address and luggage." },
      { key: "empregador", title: "Entrevista com o empregador", aluno: "the JOB CANDIDATE being interviewed — NOT the employer", prompt: "Act as an American employer interviewing the student for a seasonal job: experience, skills, availability, safety." },
      { key: "primeiro-dia", title: "Primeiro dia de trabalho", aluno: "the NEW WORKER on the first day — NOT the supervisor", prompt: "Act as a supervisor receiving the student on their first day of work: tasks, schedule, safety rules, uniform." },
    ],
  },
  {
    key: "dia-a-dia",
    emoji: "🛒",
    title: "Módulo Dia a Dia",
    description: "Tudo o que você vai fazer no dia a dia: mercado, farmácia, padaria, posto e mais.",
    scenarios: [
      { key: "mercado", title: "No mercado", aluno: "the CUSTOMER shopping — NOT the clerk", prompt: "Act as a grocery store clerk and help the student find items, ask prices and pay at checkout." },
      { key: "farmacia", title: "Na farmácia", aluno: "the CUSTOMER/PATIENT asking for medicine — NOT the pharmacist", prompt: "Act as a pharmacist: the student describes a symptom, asks for medicine and how to take it." },
      { key: "padaria", title: "Na padaria / café", aluno: "the CUSTOMER ordering — NOT the cashier", prompt: "Act as a bakery/café cashier taking the student's order, sizes, extras and payment." },
      { key: "posto", title: "No posto de gasolina", aluno: "the DRIVER/CUSTOMER at the gas station — NOT the attendant", prompt: "Act as a gas station attendant: pump number, paying inside, asking for directions or a car wash." },
      { key: "loja", title: "Na loja de roupas", aluno: "the CUSTOMER buying clothes — NOT the employee", prompt: "Act as a clothing store employee: sizes, fitting room, returns, payment." },
      { key: "banco", title: "No banco", aluno: "the CUSTOMER of the bank — NOT the teller", prompt: "Act as a bank teller: opening an account, sending money home, asking about fees." },
      { key: "moradia", title: "Alugando um quarto", aluno: "the person who wants to RENT the room — NOT the landlord", prompt: "Act as a landlord showing a room for rent: price, rules, utilities, deposit." },
      { key: "restaurante", title: "No restaurante", aluno: "the CUSTOMER ordering food — NOT the waiter", prompt: "Act as a waiter taking the student's order: menu items, allergies, extras, the check and tipping (explain that tipping 15-20% is normal in the U.S.)." },
      { key: "medico", title: "No médico ou hospital", aluno: "the PATIENT describing symptoms — NOT the nurse/doctor", prompt: "Act as a nurse or doctor: the student describes pain, symptoms, allergies and medicines. Teach body parts and symptom phrases (I have a headache / my back hurts) and practice understanding simple instructions." },
      { key: "transporte", title: "Ônibus, carona e direções", aluno: "the PASSENGER/person asking for directions or a ride — NOT the driver or stranger who answers", prompt: "Act as a stranger or bus driver giving directions and helping with transportation (bus, ride-share, taxi): turn left/right, straight, next to, how far, how much. Practice asking for and understanding directions." },
      { key: "emergencia", title: "Emergência e ligar para o 911", aluno: "the CALLER reporting an emergency — NOT the 911 dispatcher", prompt: "Act as a 911 dispatcher in a calm practice drill: the student states the emergency, the address and their name, and answers short questions. Teach that 911 is the number for emergencies in the U.S. and drill the key phrases (I need help, there is a fire, someone is hurt, my address is...)." },
    ],
  },
  {
    key: "trabalho",
    emoji: "💼",
    title: "Módulo Inglês no Trabalho",
    description: "O inglês que você realmente usa no emprego H-2B/H-2A: segurança, ferramentas, horas e pagamento, pedir folga, resolver problemas e falar com o chefe.",
    scenarios: [
      { key: "seguranca", title: "Segurança e calor no trabalho", aluno: "the WORKER who receives safety instructions — NOT the supervisor", prompt: "Act as a supervisor giving safety instructions: protective equipment (gloves, helmet, boots), heat and water breaks, wet floors, reporting hazards. Teach the key words naturally and check that the student understands each instruction before moving on." },
      { key: "ferramentas", title: "Ferramentas e equipamentos", aluno: "the WORKER learning tool names and asking for items — NOT the coworker teaching", prompt: "Act as a coworker teaching tool and equipment names (shovel, rake, wheelbarrow, mower, ladder, hose, cart, mop) and simple commands (hand me, hold this, turn it off, be careful). Ask the student to name and request items." },
      { key: "horas-pagamento", title: "Horas, hora extra e pagamento", aluno: "the EMPLOYEE asking about hours and pay — NOT the payroll person", prompt: "Act as a payroll or office person explaining schedule, hourly wage, overtime, pay day, pay stub and deductions. Teach the vocabulary and let the student practice asking polite questions about their hours and pay." },
      { key: "pedir-folga", title: "Pedir folga ou avisar que está doente", aluno: "the EMPLOYEE asking for a day off or saying they are sick — NOT the supervisor", prompt: "Act as a supervisor: the student must ask for a day off, say they are sick, or tell the boss they will be late. Practice polite, clear phrases and the right tone for a boss." },
      { key: "problemas-direitos", title: "Relatar um problema ou acidente", aluno: "the EMPLOYEE reporting a problem or accident — NOT the supervisor", prompt: "Act as a supervisor: the student reports a problem (a tool is broken, an injury, an unsafe condition, a schedule or pay mistake). Practice describing what happened calmly and clearly. Do NOT give legal advice; if the student mentions serious issues, say that workers have rights and can contact the U.S. Department of Labor Wage and Hour Division or a local worker-rights organization." },
      { key: "hotelaria", title: "Hotel, restaurante e limpeza", aluno: "the NEW EMPLOYEE (housekeeper/waiter) of the hotel or restaurant — NOT the manager", prompt: "Act as a manager at a hotel or restaurant: housekeeping tasks, guest requests, table service, cleaning products, polite phrases for guests (How may I help you? Is everything OK?). Teach and practice those phrases." },
      { key: "paisagismo-obra", title: "Paisagismo, obra e frutos do mar", aluno: "the CREW MEMBER receiving tasks — NOT the crew leader", prompt: "Act as a crew leader on a landscaping, construction or seafood-processing job: tasks for the day, teamwork, speed and quality, breaks. Teach the key work verbs (dig, cut, lift, load, pack, clean) and practice following instructions." },
      { key: "fazenda", title: "Trabalho na fazenda (H-2A)", aluno: "the FARM WORKER receiving instructions — NOT the farm supervisor", prompt: "Act as a farm supervisor: planting, harvesting, buckets and crates, rows, irrigation, weather, housing and transportation to the field. Teach farm vocabulary and practice understanding instructions." },
      { key: "telefone-chefe", title: "Telefone e mensagens com o chefe", aluno: "the WORKER talking to the boss — NOT the boss", prompt: "Act as a boss on a phone call or text chat: confirming the schedule, saying you are on your way, asking someone to repeat, and spelling a name or address. Practice asking 'Could you repeat that, please?' and 'Could you speak more slowly?'." },
    ],
  },
];

function getModule(key) {
  return MODULES.find((m) => m.key === key) || null;
}

// Tipos de material que o professor pode publicar (por módulo ou geral).
const MATERIAL_MODULES = [
  { key: "geral", label: "Geral (todos os módulos)" },
  ...MODULES.map((m) => ({ key: m.key, label: m.title })),
];

// Níveis usados tanto no teste de nível (components/LevelQuiz.js) quanto no
// progresso salvo por aluno (coleção course_access/{email} no Firestore) e
// nos prompts da IA tutora (app/api/chat e app/api/voice-message). As
// chaves abaixo precisam ficar em sincronia com os `key` usados em
// LevelQuiz.js.

const LEVEL_ORDER = ["iniciante", "basico", "intermediario", "avancado"];

const LEVEL_LABELS = {
  iniciante: "Iniciante (A1–A2)",
  basico: "Básico (A2–B1)",
  intermediario: "Intermediário (B1–B2)",
  avancado: "Avançado (B2–C1)",
};

// Sobe (direction="up") ou desce (direction="down") um nível na escala,
// sem passar dos limites. Usado quando a IA percebe (ou o próprio aluno
// avisa) que o nível atual está fácil ou difícil demais.
function stepLevel(levelKey, direction) {
  const idx = LEVEL_ORDER.indexOf(levelKey);
  const base = idx === -1 ? 0 : idx;
  const next = direction === "up" ? base + 1 : base - 1;
  const clamped = Math.max(0, Math.min(LEVEL_ORDER.length - 1, next));
  return LEVEL_ORDER[clamped];
}

// Velocidade de fala pro endpoint de texto-pra-voz (gpt-4o-mini-tts, que
// aceita um "speed" numérico de verdade — ver app/api/speak/route.js):
// mais devagar pra quem está começando, ritmo normal pra quem já está mais
// avançado. Sem nível salvo ainda, usa o ritmo normal por padrão.
function speechSpeedForLevel(levelKey) {
  if (levelKey === "iniciante") return 0.8;
  if (levelKey === "basico") return 0.9;
  return 1.0;
}

// Os avatares dos tutores (ver components/ChatPractice.js) têm uma versão
// pra cada "faixa" de nível — iniciante, intermediário e avançado — pra dar
// uma sensação visual de progresso. O nível salvo tem 4 graus (ver
// LEVEL_ORDER acima), então agrupamos "básico" junto com "iniciante" pra
// caber nas 3 faixas de avatar. Sem nível salvo ainda, usa a faixa
// iniciante (é como todo aluno começa, antes do teste de nível).
function avatarTierForLevel(levelKey) {
  if (levelKey === "intermediario") return "intermediario";
  if (levelKey === "avancado") return "avancado";
  return "iniciante";
}

// Banco de perguntas do teste de nível. A cada teste, sorteamos perguntas
// novas deste banco (ver components/LevelQuiz.js). "correct" = índice da
// resposta certa em "options". As opções são embaralhadas na hora de
// mostrar, então a ordem aqui não importa.
const q = (level, weight, prompt, options, correct) => ({ level, weight, prompt, options, correct });

const QUIZ_BANK = [
  // ---------------- A1 (peso 1) ----------------
  q("A1", 1, 'Complete: "How ___ you?"', ["is", "are", "am", "be"], 1),
  q("A1", 1, 'Complete: "I ___ from Brazil."', ["is", "are", "am", "be"], 2),
  q("A1", 1, 'Complete: "She ___ a teacher."', ["am", "are", "is", "be"], 2),
  q("A1", 1, 'Complete: "They ___ my friends."', ["is", "are", "am", "be"], 1),
  q("A1", 1, 'Como se diz "obrigado" em inglês?', ["Please", "Sorry", "Thank you", "Hello"], 2),
  q("A1", 1, 'Complete: "My name ___ Carlos."', ["are", "is", "am", "be"], 1),
  q("A1", 1, 'Qual palavra significa "água"?', ["Water", "Bread", "Milk", "Rice"], 0),
  q("A1", 1, 'Complete: "I ___ two brothers."', ["has", "have", "am", "is"], 1),
  q("A1", 1, 'Qual é o número "fifteen"?', ["50", "5", "15", "105"], 2),
  q("A1", 1, 'Complete: "Good ___! (de manhã)"', ["night", "morning", "afternoon", "evening"], 1),
  q("A1", 1, 'Complete: "What ___ your name?"', ["is", "are", "do", "does"], 0),
  q("A1", 1, 'Complete: "He ___ coffee every day."', ["drink", "drinks", "drinking", "to drink"], 1),

  // ---------------- A2 (peso 1) ----------------
  q("A2", 1, 'No controle de imigração: "What is the purpose of your ___?"', ["trip", "cook", "sleep", "color"], 0),
  q("A2", 1, 'Pedindo ajuda: "Excuse me, can you ___ me, please?"', ["help", "helping", "helped", "helps"], 0),
  q("A2", 1, 'Complete: "Yesterday I ___ to the store."', ["go", "goes", "went", "going"], 2),
  q("A2", 1, 'No restaurante: "I would ___ a glass of water, please."', ["like", "likes", "liking", "to like"], 0),
  q("A2", 1, 'Complete: "There ___ two bags on the table."', ["is", "are", "be", "am"], 1),
  q("A2", 1, 'No ônibus: "Where ___ this bus go?"', ["do", "does", "is", "are"], 1),
  q("A2", 1, 'Complete: "I am ___ than my brother." (mais alto)', ["tall", "taller", "tallest", "more tall"], 1),
  q("A2", 1, 'Complete: "We ___ watching TV right now."', ["is", "am", "are", "be"], 2),
  q("A2", 1, 'No hotel: "What time is ___?" (o check-out)', ["check-out", "checks-out", "checking out", "check out it"], 0),
  q("A2", 1, 'Complete: "Can I ___ your phone, please?"', ["borrow", "lend", "lending", "borrowing"], 0),
  q("A2", 1, 'Complete: "She doesn\'t ___ spicy food."', ["likes", "like", "liking", "liked"], 1),
  q("A2", 1, 'Qual frase está CORRETA?', ["He don't work here.", "He doesn't work here.", "He not work here.", "He doesn't works here."], 1),

  // ---------------- B1 (peso 2) ----------------
  q("B1", 2, 'No mercado: "How much does it ___?"', ["cost", "costs", "costing", "to cost"], 0),
  q("B1", 2, 'Complete: "I have been working here ___ two years."', ["since", "for", "during", "at"], 1),
  q("B1", 2, 'Resposta correta para "Nice to meet you":', ["Nice to meet you, too.", "I meet you too.", "You too nice.", "Meet nice too."], 0),
  q("B1", 2, 'Complete: "I have lived here ___ 2019."', ["for", "since", "from", "during"], 1),
  q("B1", 2, 'Complete: "If it rains, we ___ stay home."', ["will", "would", "are", "did"], 0),
  q("B1", 2, 'Complete: "You ___ wear a helmet at the construction site." (é obrigatório)', ["must", "might", "can", "may"], 0),
  q("B1", 2, 'Complete: "I\'m not used to ___ so early."', ["wake up", "waking up", "woke up", "wakes up"], 1),
  q("B1", 2, 'Na farmácia: "Do you have anything ___ a headache?"', ["for", "of", "to", "with"], 0),
  q("B1", 2, 'Complete: "The manager asked me ___ I had experience."', ["that", "if", "what", "than"], 1),
  q("B1", 2, 'Complete: "I haven\'t seen him ___ last week."', ["for", "since", "from", "in"], 1),
  q("B1", 2, 'Complete: "How long ___ you been in the U.S.?"', ["did", "have", "are", "do"], 1),
  q("B1", 2, 'Qual frase está CORRETA?', ["I am agree with you.", "I agree with you.", "I agree to you.", "I am agreeing you."], 1),

  // ---------------- B2 (peso 3) ----------------
  q("B2", 3, '"To cancel a plan" em inglês informal é "to call ___":', ["up", "off", "on", "out"], 1),
  q("B2", 3, 'Complete: "If I ___ more time, I would travel more."', ["have", "had", "has", "having"], 1),
  q("B2", 3, '"It\'s a piece of ___" significa que algo é muito fácil.', ["bread", "pie", "cake", "toast"], 2),
  q("B2", 3, 'Complete: "By the time you arrive, I ___ finished the report."', ["will have", "would", "am", "had"], 0),
  q("B2", 3, 'Complete: "I wish I ___ speak English better."', ["can", "could", "will", "may"], 1),
  q("B2", 3, '"To run out of" significa:', ["correr para fora", "ficar sem (acabar)", "encontrar", "sair correndo"], 1),
  q("B2", 3, 'Complete: "He suggested ___ a different route."', ["to take", "taking", "take", "took"], 1),
  q("B2", 3, 'Complete: "Hardly ___ I sat down when the phone rang."', ["had", "have", "did", "was"], 0),
  q("B2", 3, 'Complete: "She is the woman ___ car was stolen."', ["who", "whose", "which", "whom"], 1),
  q("B2", 3, '"To put up with" significa:', ["suportar / aguentar", "colocar em cima", "desistir", "inventar"], 0),
  q("B2", 3, 'Complete: "I\'d rather you ___ smoke here."', ["don't", "didn't", "won't", "not"], 1),
  q("B2", 3, 'Complete: "Despite ___ tired, he kept working."', ["he was", "being", "to be", "was"], 1),

  // ---------------- C1 (peso 4) ----------------
  q("C1", 4, 'Complete: "I ___ already finished my shift when the manager arrived."', ["have", "had", "was", "did"], 1),
  q("C1", 4, 'Numa entrevista de emprego: "I am very ___ about this opportunity."', ["enthusiastic", "enthusiasm", "enthusiastically", "enthuse"], 0),
  q("C1", 4, 'Complete: "Not only ___ late, but he also forgot the documents."', ["he was", "was he", "he is", "is he"], 1),
  q("C1", 4, '"To get the hang of something" significa:', ["pegar o jeito", "pendurar algo", "ficar bravo", "desistir"], 0),
  q("C1", 4, 'Complete: "Had I known about the delay, I ___ left earlier."', ["would have", "will have", "had", "would"], 0),
  q("C1", 4, 'Qual palavra é a mais formal para "ask for"?', ["request", "beg", "want", "grab"], 0),
  q("C1", 4, 'Complete: "The proposal was met ___ skepticism."', ["by", "with", "for", "to"], 1),
  q("C1", 4, '"Under the weather" significa:', ["debaixo do tempo", "levemente doente", "muito feliz", "atrasado"], 1),
  q("C1", 4, 'Complete: "It\'s high time we ___ the issue."', ["address", "addressed", "will address", "addressing"], 1),
  q("C1", 4, '"The ball is in your court" significa:', ["É a sua vez de agir", "Você ganhou o jogo", "A bola é sua", "Você está errado"], 0),

  // ---- Perguntas extras do contexto de trabalho/vida nos EUA ----
  q("A1", 1, 'Complete: "I ___ a worker."', ["is", "are", "am", "be"], 2),
  q("A1", 1, 'Como se diz "ajuda" em inglês?', ["Help", "Hello", "Home", "Hot"], 0),
  q("A1", 1, 'O que significa "Where is the bathroom?"', ["Onde fica o banheiro?", "Que horas são?", "Quanto custa?", "Como você está?"], 0),
  q("A2", 1, 'No trabalho: "I ___ start at 7 a.m. every day."', ["does", "do", "am", "is"], 1),
  q("A2", 1, 'Complete: "Please ___ your gloves." (coloque/use)', ["wear", "wears", "wearing", "worn"], 0),
  q("A2", 1, 'Complete: "How many hours ___ you work today?"', ["are", "do", "does", "is"], 1),
  q("A2", 1, 'Em uma emergência nos EUA, você liga para:', ["911", "190", "112", "100"], 0),
  q("B1", 2, 'Complete: "I\'m sorry I\'m late. I got stuck in traffic ___ I was coming to work."', ["while", "during", "for", "since"], 0),
  q("B1", 2, 'Complete: "Could you ___ that again, please?"', ["repeat", "repeated", "repeating", "repeats"], 0),
  q("B1", 2, 'Complete: "I didn\'t understand. Could you speak more ___?"', ["slow", "slowly", "slower than", "slowing"], 1),
  q("B1", 2, 'Complete: "Overtime is paid ___ one and a half times the normal rate."', ["at", "in", "on", "by"], 0),
  q("B2", 3, 'Complete: "I would appreciate it ___ you could send me my schedule."', ["if", "that", "when", "unless"], 0),
  q("B2", 3, 'Complete: "He hurt his back ___ he was lifting a heavy box."', ["while", "during", "for", "since"], 0),
  q("B2", 3, '"I\'m swamped at work" significa:', ["Estou atolado de trabalho", "Estou nadando", "Estou feliz", "Estou de folga"], 0),
  q("C1", 4, 'Complete: "I would have asked for help if I ___ how dangerous it was."', ["knew", "had known", "have known", "would know"], 1),
  q("C1", 4, '"To call it a day" significa:', ["parar de trabalhar por hoje", "ligar para alguém", "chamar o dia", "trabalhar mais"], 0),
];

module.exports = { MODULES, getModule, MATERIAL_MODULES, LEVEL_ORDER, LEVEL_LABELS, stepLevel, speechSpeedForLevel, avatarTierForLevel, QUIZ_BANK };
