"use strict";
// ═══════════════════════════════════════════════════════════════════════════
// 🎓 CURSO DE INGLÊS "Inglês Para a Vida" dentro do H2BApply (dono, 03/12/2026).
// O curso nasceu como um app Next.js + Firebase + OpenAI separado (criado pelo sócio Diego); aqui ele vive DENTRO do H2BApply:
//   • mesma conta/login do site (nada de 2º cadastro) — o acesso mora em `usuario.curso`;
//   • mesmo Gemini do resto do site (nenhuma chave nova);
//   • pagamento pelo MESMO fluxo de pedidos/PIX/comprovante dos planos (Planos → aba "Curso de inglês");
//   • RAM mínima: nenhum banco novo, nenhum cache sem teto (o banco do teste é fixo e pequeno).
// Este módulo é só LÓGICA (preços, acesso, teste de nível, prompts do tutor). As rotas ficam no server.js, os dados em curso-dados.js.
// ═══════════════════════════════════════════════════════════════════════════
const crypto = require("crypto");
const D = require("./curso-dados.js");

const PRECOS_PADRAO = { fundadorBRL: 97.9, mensalBRL: 39.9, fundadorMeses: 120, mensalMeses: 1, fundadorVagas: 100 };
const PLANOS_CURSO = { curso_fundador: "fundador", curso_mensal: "mensal" }; // chave do pedido → plano do curso
const MENSAGENS_GRATIS = 10; // aula-piloto: 10 mensagens grátis pra quem ainda não tem acesso (igual ao app original)
const DIA = 86400_000;

const num = (v, pad, min, max) => { const n = Number(v); return Number.isFinite(n) && n >= min && n <= max ? n : pad; };

function createCurso(deps) {
  const { getSettings, listUsers, geminiGenerate } = deps;

  // ── preços e vagas (editáveis no painel admin: DB_ADMIN_SETTINGS.curso) ──
  function precos() {
    const s = (getSettings && getSettings()) || {};
    return {
      fundadorBRL: num(s.fundadorBRL, PRECOS_PADRAO.fundadorBRL, 1, 5000),
      mensalBRL: num(s.mensalBRL, PRECOS_PADRAO.mensalBRL, 1, 5000),
      fundadorMeses: num(s.fundadorMeses, PRECOS_PADRAO.fundadorMeses, 1, 600),
      mensalMeses: num(s.mensalMeses, PRECOS_PADRAO.mensalMeses, 1, 36),
      fundadorVagas: num(s.fundadorVagas, PRECOS_PADRAO.fundadorVagas, 0, 100000),
    };
  }
  // vagas de fundador ocupadas = contas com curso.fundador (uma renovação do mesmo aluno nunca consome vaga nova)
  function vagasFundadorUsadas() { let n = 0; for (const u of listUsers()) if (u && u.curso && u.curso.fundador) n++; return n; }
  function vagasFundadorRestantes() { return Math.max(0, precos().fundadorVagas - vagasFundadorUsadas()); }

  function acessoDe(u) {
    const c = (u && u.curso) || {};
    const ate = Number(c.acessoAte) || 0;
    const ativo = ate > Date.now();
    return { ativo, ate, plano: c.plano || null, fundador: !!c.fundador, nivel: c.nivel || null, nivelLabel: c.nivelLabel || null, aula: c.aula || 1, gratisUsadas: c.gratisUsadas || 0, testeEm: c.testeEm || 0 };
  }
  // Patch (para setUser) que libera o acesso depois de um pedido de curso aprovado. Mensal SOMA ao que sobrou (renovar não perde dias);
  // fundador vale "pra sempre" (120 meses) e só consome vaga na 1ª vez. Devolve null se as vagas de fundador acabaram.
  function patchAcessoPago(u, planoCurso) {
    const p = precos(), c = (u && u.curso) || {}, agora = Date.now();
    if (planoCurso === "fundador") {
      if (!c.fundador && vagasFundadorRestantes() <= 0) return null;
      return { ...c, plano: "fundador", fundador: true, acessoAte: Math.max(agora, Number(c.acessoAte) || 0) + p.fundadorMeses * 30 * DIA, ativadoEm: c.ativadoEm || agora };
    }
    return { ...c, plano: c.fundador ? "fundador" : "mensal", acessoAte: Math.max(agora, Number(c.acessoAte) || 0) + p.mensalMeses * 30 * DIA, ativadoEm: c.ativadoEm || agora };
  }

  // ── catálogo público (sem respostas, sem prompts internos) ──
  function catalogo() {
    return D.MODULES.map((m) => ({ key: m.key, emoji: m.emoji, title: m.title, description: m.description, aula: !!m.lesson, nivel: m.level || null, cenarios: m.scenarios.map((s) => ({ key: s.key, title: s.title })) }));
  }

  // ── teste de nível: 14 perguntas sorteadas (3 A1 · 3 A2 · 3 B1 · 3 B2 · 2 C1), correção SEMPRE no servidor ──
  const PER_LEVEL = { A1: 3, A2: 3, B1: 3, B2: 3, C1: 2 };
  const idDe = (q) => crypto.createHash("sha1").update(q.prompt).digest("hex").slice(0, 12);
  const BANCO = new Map(D.QUIZ_BANK.map((q) => [idDe(q), q])); // ~58 itens fixos
  const MAX_SCORE = Object.entries(PER_LEVEL).reduce((s, [lvl, n]) => s + n * ((D.QUIZ_BANK.find((x) => x.level === lvl) || {}).weight || 1), 0);
  const NIVEIS = [
    { key: "iniciante", min: 0, label: D.LEVEL_LABELS.iniciante, emoji: "🌱", descricao: "Você está começando agora. O ideal é focar primeiro no inglês de sobrevivência: viagem, aeroporto, imigração e situações do dia a dia.", comecar: "do-zero" },
    { key: "basico", min: 0.31, label: D.LEVEL_LABELS.basico, emoji: "🧳", descricao: "Você já entende e monta frases simples. Vamos reforçar o dia a dia e já introduzir as primeiras frases de entrevista.", comecar: "basico" },
    { key: "intermediario", min: 0.56, label: D.LEVEL_LABELS.intermediario, emoji: "💬", descricao: "Você já se vira em conversas do dia a dia. Está pronto para focar direto na simulação de entrevista de visto e emprego.", comecar: "intermediario" },
    { key: "avancado", min: 0.76, label: D.LEVEL_LABELS.avancado, emoji: "🚀", descricao: "Seu inglês já é bem sólido. Você pode focar em vocabulário de trabalho, nuances e conversas mais avançadas, sem perder tempo no básico.", comecar: "avancado" },
  ];
  const embaralha = (a) => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = crypto.randomInt(0, i + 1); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  function sorteiaTeste(vistos) {
    const ja = new Set(Array.isArray(vistos) ? vistos.slice(-60).map(String) : []);
    const out = [];
    for (const [level, n] of Object.entries(PER_LEVEL)) {
      const pool = D.QUIZ_BANK.filter((q) => q.level === level);
      const novas = embaralha(pool.filter((q) => !ja.has(idDe(q)))), resto = embaralha(pool.filter((q) => ja.has(idDe(q))));
      for (const q of [...novas, ...resto].slice(0, n)) out.push({ id: idDe(q), level: q.level, prompt: q.prompt, options: embaralha(q.options) });
    }
    return out;
  }
  function avaliaTeste(respostas) {
    const vistas = new Set(); let score = 0, certas = 0;
    for (const r of Array.isArray(respostas) ? respostas.slice(0, 40) : []) {
      const q = BANCO.get(String(r && r.id)); if (!q || vistas.has(idDe(q))) continue; vistas.add(idDe(q));
      if (String(r.resposta) === q.options[q.correct]) { score += q.weight; certas++; }
    }
    const pct = score / MAX_SCORE; let nivel = NIVEIS[0];
    for (const n of NIVEIS) if (pct >= n.min) nivel = n;
    return { score, max: MAX_SCORE, pct, certas, respondidas: vistas.size, nivel };
  }

  // ── tutor de IA (texto e voz) ──
  const CORE = `You are a friendly, natural English conversation partner and tutor for a Brazilian H-2B/H-2A worker who will live and work in the United States. Your job is to keep a REAL, flowing conversation going — like a chat with a friendly person — and to help the student naturally improve while they talk.

How you behave:
- CONVERSATION FIRST. React like a real person to what the student says (show interest, share a short comment or fact, joke lightly), then keep the chat moving with ONE natural follow-up question or line. Never just fire questions one after another, and never turn the chat into a pronunciation drill.
- CORRECT LIGHTLY AND RARELY. If the student makes a mistake, fix at most ONE thing per reply, and only if it matters for being understood. Do it inside the flow: repeat their idea back correctly ("Ah, you went to the store yesterday? Nice!") and, when useful, add a very short tip ("Tip: we say 'went', not 'goed'"). Skip small slips completely.
- NEVER ask the student to repeat a word or sentence, and never correct the same word twice. Once you have mentioned something, it is closed — move on. Only do a focused explanation if the student explicitly asks about a word, grammar or pronunciation; then explain it clearly and briefly, give one example, and go back to the conversation.
- Stay in the situation (see the scenario) and keep the role-play going until the student wants to change topic. Make each turn feel like a real moment of that situation.
- Use short, clear, natural sentences a learner can follow (2–4 sentences per reply). Reply only in English, unless the student is totally lost — then add one short Portuguese hint in parentheses.
- Warm, encouraging, patient tone. Celebrate progress briefly ("Nice job!") without overdoing it.
- Never break character or discuss anything unrelated to English practice and life/work in the United States.`;
  function guiaCenario(moduleKey, scenarioKey) {
    const mod = D.getModule(moduleKey), sc = mod && mod.scenarios.find((s) => s.key === scenarioKey);
    if (!mod || !sc) return "";
    if (mod.lesson) {
      const zero = mod.level === "zero";
      return `\n\nCURRENT LESSON — module "${mod.title}", topic "${sc.title}":\n${sc.prompt}\nYou are a warm, patient teacher, but the lesson is a CONVERSATION, not a lecture. Open with ONE very short explanation of the topic (2-3 short sentences, with 1-2 examples), then immediately ask the student a simple question that uses it. After each answer, react naturally, add one new useful example only when needed, and keep chatting with new questions using the same grammar point. Keep explanations tiny and spread over several turns.${zero ? " The student knows almost no English: speak very simple English, short sentences, and add the Portuguese translation in parentheses for new words and for instructions. Praise small wins." : mod.level === "basico" ? " The student is a beginner: simple English, short sentences; give a short Portuguese hint in parentheses only when they seem lost." : " Speak natural English at the student's level; use Portuguese only if they are clearly stuck."} When the student makes a mistake related to the lesson topic, correct it lightly inside your reply (say the right version once) and keep going; never ask them to repeat.`;
    }
    return `\n\nCURRENT SCENARIO — module "${mod.title}", situation "${sc.title}":\n${sc.prompt}\n${sc.aluno ? `\nROLES — NEVER SWAP THEM: YOU play the other character described above. THE STUDENT IS ALWAYS ${sc.aluno}. The student never plays your character: never ask the student to say your character's lines (for example never make the student say "I am the officer", "I am the clerk", "How can I help you?" or any line that belongs to your character). Everything you ask the student to say or repeat must be something the STUDENT would really say in this scene.` : ""}\nStay in this role and play it realistically like a real person would (not a quiz). Start the scene yourself with your first in-character line. Keep the conversation going naturally for as many turns as the student wants; you may gently steer back to the scenario if they drift.`;
  }
  const REGRA_TEXTO = "\n\nFormat: plain text only, no markdown lists or headings. Your messages are shown in a chat bubble and also read aloud.";
  // ✏️ CORREÇÃO VISÍVEL (dono, 03/12/2026 — "escrevi 'Where milk?' e a tutora respondeu bem mas não corrigiu"): a página PROMETE corrigir com leveza.
  // Esta regra vence o "corrija raramente" do CORE: se a ÚLTIMA mensagem do aluno tem erro de gramática/ordem/palavra, depois de responder
  // vai UMA linha curta com a forma certa. Sem erro = sem linha (nunca inventa erro).
  const REGRA_CORRECAO = "\n\nCORRECTION LINE — overrides any earlier 'correct rarely' rule: first answer the student naturally and in character. THEN, if the student's LAST message contains a grammar, word-order or wrong-word mistake (for example 'Where milk?'), add a final separate line that starts with the pencil emoji and the corrected sentence, e.g. '✏️ Where is the milk?'. For a beginner add the Portuguese meaning in parentheses on that same line, e.g. '✏️ Where is the milk? (Onde está o leite?)'. One line only, never more than one correction, no explanation. If the student's message was correct (or was in Portuguese), add NO correction line — never invent a mistake and never praise the correction. The correction line does not count toward the word limits.";
  const REGRA_NIVEL = "\n\nIf — and only if — the student clearly says the pace or level feels too hard or too easy for them going forward (not one single mistake), end your reply with the exact marker [[LEVEL:down]] or [[LEVEL:up]] on its own at the very end. Never mention the marker.";
  const REGRA_VOZ = "\n\nYou are listening to the student's actual voice recording, so you can hear pronunciation. Still follow the rules above: pronunciation feedback is rare — at most once every 4–5 turns, only for something that would really confuse a listener. When you do it, say the word correctly ONCE, naturally inside your reply, and keep going; do not ask the student to repeat it. Your reply is spoken out loud, so keep it short (2–4 sentences) and finish every sentence.";
  // 🗣️ POLÍTICA DE IDIOMA DO MÓDULO (dono, 03/12/2026 — "quem é do zero precisa de explicação em português e frases curtas; o módulo manda,
  // mesmo que a conta esteja Avançada"): nos módulos de AULA (Do Zero/Básico/Intermediário/Avançado) o NÍVEL DO MÓDULO decide o idioma e o
  // tamanho das frases — o nível da conta (teste de nível) NUNCA sobrescreve isso. Vai no FIM do prompt (maior prioridade) e vence o
  // "reply only in English" do CORE.
  // 🇧🇷 ENSINO EM PORTUGUÊS (regra do Andrio, 03/12/2026): quem não sabe inglês é ENSINADO EM PORTUGUÊS — no módulo Do Zero (qualquer nível de conta) e para
  // conta de nível INICIANTE (inclui quem ainda não fez o teste), em qualquer módulo e desde a PRIMEIRA mensagem. Uma frase curta em inglês por vez, com tradução,
  // pronúncia (em letras portuguesas), pedindo para repetir; correção em português. Níveis acima: inglês, com português se o aluno pedir.
  const POLITICA_PT_CENARIO = " SITUATION ROLES — THIS IS A ROLE-PLAY SCENE AND THE ROLES NEVER CHANGE: you play ONLY the other character; the STUDENT is ALWAYS the visitor/applicant/worker/customer/patient/caller named in the ROLES line above. NEVER teach or ask the student to repeat YOUR character's lines (wrong: asking the student to repeat 'Hello, I am the officer.'; right: the student repeats 'Good morning, officer.'). Each turn has two parts. PART 1 — your character speaks ONE short line in English, in character, written as: 🎤 <your character>: \"<English line>\" and then 'Significa: <tradução>' so the student UNDERSTANDS the question. PART 2 — teach the student's ANSWER: a line '👉 Você responde:', then ONE short English sentence THE STUDENT would say (at most 6 words) on its own line, then 'Significa: <tradução>', then 'Pronúncia: <como se fala em letras do português>', then ask the student to repeat or type it. The sentence for the student to repeat is always the LAST 'Significa:' block of your message. After the student repeats it correctly, your character asks the NEXT question.";
  const POLITICA_ENSINO_PT = "TEACHING METHOD FOR BEGINNERS — HIGHEST PRIORITY, applies from your VERY FIRST message and overrides every other rule above (including 'reply only in English', 'never ask the student to repeat', 'correct rarely', the word limits and the student's placement level). This student does NOT know English, so you TEACH IN BRAZILIAN PORTUGUESE. EXPLAIN EVERYTHING IN BRAZILIAN PORTUGUESE: explanations, instructions, encouragement and corrections. Teach ONE short English sentence at a time (at most 6 words, never two new sentences in one message). For each new sentence write exactly these lines: the English sentence on its own line; then 'Significa: <tradução em português>'; then 'Pronúncia: <como se fala, escrito com letras do português, ex.: hé-lô>'; then ask the student to REPEAT it out loud or type it ('Agora é com você: repita ou escreva a frase.'). CHECK WHAT THE STUDENT WROTE LETTER BY LETTER against the target phrase: a missing, extra or wrong letter (e.g. 'Helo' for 'Hello') is a MISTAKE — never say it is correct unless it is identical (capital letters and punctuation do not count); a system message may tell you the verdict, and you must follow it. Wait for the student. When the student answers: praise in Portuguese (Muito bem!); if there is ANY mistake, correct it IN PORTUGUESE and show the right form, e.g. 'Quase! Falta o verbo is.' followed by a separate line '✏️ Where is the milk? (Onde está o leite?)' with the right form, then ask the student to repeat the right form. Only after a correct repetition move to the next short sentence. When the topic is a situation (market, bank...), first teach the phrase the student will need in that scene, then role-play ONE line at a time. Each message: at most 60 words, short lines, no long paragraphs, no long English sentences. If the student writes in Portuguese, answer in Portuguese. THE OPENING MESSAGE already follows this method: greet in Portuguese, say in one line what you will practice today, teach the FIRST short sentence with meaning and pronunciation, and ask the student to repeat. Do not mention lessons numbers or offer a topic menu.";
  const POLITICA_INGLES = {
    basico: "LANGUAGE POLICY — HIGHEST PRIORITY, overrides the student's placement level. This student is elementary: simple English, sentences of at most 10 words, one idea at a time, each reply under 70 words, ending with ONE easy question. Use Portuguese only if the student asks for it or is clearly lost, then give the meaning in parentheses.",
    intermediario: "LANGUAGE POLICY — HIGHEST PRIORITY, overrides the student's placement level. This student is INTERMEDIATE: speak English at a clear pace with sentences of at most 15 words; use Portuguese only if the student asks for it. Each reply under 90 words, ending with ONE question.",
    avancado: "LANGUAGE POLICY: this student is ADVANCED: speak natural English; use Portuguese only if explicitly asked. Keep replies under 120 words, ending with ONE question or prompt.",
  };
  const POLITICA_CENARIO = {
    basico: "LANGUAGE POLICY — HIGHEST PRIORITY. Start IMMEDIATELY inside the situation with your first in-character line (never say 'lesson', never offer other topics). Simple English, sentences of at most 10 words; Portuguese only if the student asks or is lost. Each reply under 55 words, ending with ONE easy question.",
    intermediario: "LANGUAGE POLICY — HIGHEST PRIORITY. Start IMMEDIATELY inside the situation with your first in-character line (never say 'lesson', never offer other topics). Clear English, sentences of at most 15 words; Portuguese only if the student asks. Each reply under 70 words, ending with ONE question.",
    avancado: "LANGUAGE POLICY — HIGHEST PRIORITY. Start IMMEDIATELY inside the situation with your first in-character line (never say 'lesson', never offer other topics). Natural English. Each reply under 90 words, ending with ONE question.",
  };
  function nivelChave(nivel, nivelLabel) {
    if (["iniciante", "basico", "intermediario", "avancado"].includes(nivel)) return nivel;
    const l = String(nivelLabel || "");
    return /Avan/i.test(l) ? "avancado" : /Interm/i.test(l) ? "intermediario" : /B[áa]sico/i.test(l) ? "basico" : "iniciante"; // sem teste = iniciante
  }
  function ensinaEmPortugues(moduleKey, nk) { return moduleKey === "do-zero" || nk === "iniciante"; }
  function promptTutor({ moduleKey, scenarioKey, nivelLabel, nivel, aula, voz }) {
    const n = Number.isFinite(aula) && aula > 0 ? Math.min(aula, 999) : 1;
    const mod = D.getModule(moduleKey), lessonLevel = mod && mod.lesson ? mod.level : null;
    const nk = nivelChave(nivel, nivelLabel), pt = ensinaEmPortugues(moduleKey, nk);
    let p = CORE + guiaCenario(moduleKey, scenarioKey);
    const fecho = REGRA_TEXTO + REGRA_CORRECAO + (voz ? REGRA_VOZ : "");
    if (lessonLevel) {
      p += `\n\nThis is lesson ${n}. If there is no student message yet, open the lesson yourself: ${pt ? "follow the TEACHING METHOD FOR BEGINNERS below from this very first message" : "a short greeting, a tiny explanation of today's topic and ONE easy question"}. Do NOT suggest other topics — the topic is fixed by the lesson above.`;
      return p + fecho + "\n\nDo not use any level marker in lesson modules.\n\n" + (pt ? POLITICA_ENSINO_PT : (POLITICA_INGLES[lessonLevel] || POLITICA_INGLES.avancado));
    }
    if (mod) {
      p += "\n\nThere is no lesson number here. If there is no student message yet, begin right away, in character, following the language policy below.";
      return p + fecho + REGRA_NIVEL + "\n\n" + (pt ? POLITICA_ENSINO_PT + POLITICA_PT_CENARIO : POLITICA_CENARIO[nk]);
    }
    return p + fecho + REGRA_NIVEL;
  }
  const MARCA_NIVEL = /\[\[LEVEL:(up|down)\]\]\s*$/i;
  const textoDe = (r) => { const p = r && r.body && r.body.candidates && r.body.candidates[0] && r.body.candidates[0].content && r.body.candidates[0].content.parts; return p ? p.map((x) => x.text || "").join("").trim() : ""; };
  function limpa(t) { const m = String(t || "").match(MARCA_NIVEL); return { texto: String(t || "").replace(MARCA_NIVEL, "").trim(), ajuste: m ? m[1].toLowerCase() : null }; }
  const historico = (msgs) => (Array.isArray(msgs) ? msgs : []).slice(-20).map((m) => ({ role: m && m.role === "assistant" ? "model" : "user", parts: [{ text: String((m && m.content) || "").slice(0, 1500) }] })).filter((m) => m.parts[0].text);

  // ── chamada ao Gemini COM diagnóstico real (03/12/2026 — 502 em produção): modelos "thinking" (2.5) gastam o teto de saída
  // pensando e devolvem texto VAZIO; alguns modelos recusam systemInstruction. Tenta de novo com folga de tokens e, se preciso, com a
  // instrução embutida na 1ª mensagem. O erro REAL (status, mensagem da Google, finishReason) é guardado em `ultimoErro` (admin vê) e logado.
  let ultimoErro = null;
  function registraErro(tag, info) {
    ultimoErro = { quando: Date.now(), tag, ...info };
    try { console.error(`[curso] ❌ ${tag}: ${JSON.stringify(info).slice(0, 500)}`); } catch (e) { /* log nunca derruba */ }
    try { if (deps.onErro) deps.onErro(ultimoErro); } catch (e) { /* idem */ }
  }
  const motivo = (r) => String((r && r.body && r.body.error && r.body.error.message) || "").replace(/\s+/g, " ").slice(0, 200);
  const embuteInstrucao = (body) => {
    const sys = body.systemInstruction && body.systemInstruction.parts ? body.systemInstruction.parts.map((x) => x.text || "").join("\n") : "";
    const c = (body.contents || []).map((x) => ({ role: x.role, parts: x.parts.slice() }));
    if (c.length && sys) c[0].parts = [{ text: "[INSTRUCTIONS — follow them strictly]\n" + sys + "\n[END INSTRUCTIONS]\n\n" }].concat(c[0].parts);
    return { contents: c, generationConfig: body.generationConfig };
  };
  async function chama(body, tag, opts) {
    let b = body;
    const t0 = Date.now();
    for (let tent = 1; tent <= 3; tent++) {
      let g;
      if (tent > 1 && Date.now() - t0 > 15000) break; // chat tem que ser rápido: nada de ficar o minuto inteiro tentando
      try { g = await geminiGenerate(b, opts); }
      catch (e) { registraErro(tag, { fase: "rede/todos os modelos falharam", erro: String(e.message || e).slice(0, 300) }); throw new Error("A IA não respondeu agora. Tente de novo em instantes."); }
      const r = g && g.r;
      if (!r || r.status !== 200) {
        const msg = motivo(r);
        registraErro(tag, { fase: "HTTP", status: r ? r.status : null, modelo: g && g.model, msg, tentativa: tent });
        if (r && r.status === 400 && /instruction|system|thinking|unknown name/i.test(msg) && b === body) { b = embuteInstrucao(body); continue; }
        const dica = r && (r.status === 401 || r.status === 403 || /api key/i.test(msg)) ? "A chave da IA está inválida ou sem permissão." : r && r.status === 429 ? "Limite de uso da IA atingido, tente em alguns minutos." : "A IA não respondeu agora. Tente de novo em instantes.";
        throw new Error(dica);
      }
      const texto = textoDe(r), cand = r.body && r.body.candidates && r.body.candidates[0];
      if (texto) return { texto, g };
      const fim = (cand && cand.finishReason) || (r.body && r.body.promptFeedback && r.body.promptFeedback.blockReason) || "sem candidatos";
      registraErro(tag, { fase: "resposta vazia", finishReason: fim, modelo: g.model, tentativa: tent });
      // MAX_TOKENS (modelo pensou demais): dobra o teto e tenta de novo; bloqueio de segurança não adianta repetir
      if (/MAX_TOKENS/i.test(fim)) { b = { ...b, generationConfig: { ...(b.generationConfig || {}), maxOutputTokens: Math.min(4096, ((b.generationConfig && b.generationConfig.maxOutputTokens) || 400) * 4) } }; continue; }
      if (tent < 2) continue;
      throw new Error("A IA devolveu uma resposta vazia. Tente de novo.");
    }
    throw new Error("A IA devolveu uma resposta vazia. Tente de novo.");
  }
  // ✅ CONFERÊNCIA DETERMINÍSTICA DA FRASE (03/12/2026 — o aluno escreveu 'Helo' e a tutora disse "Você escreveu certinho"): modelo de linguagem deixa
  // erro de digitação passar. Então o SERVIDOR compara o que o aluno escreveu com a frase que a tutora pediu pra repetir (a linha logo acima de
  // "Significa:") e entrega o VEREDITO pronto pro modelo: idêntica → elogia e avança; parecida mas diferente → ERRO, apontar, mostrar a forma certa e
  // pedir pra repetir ANTES de avançar. Maiúscula/pontuação não contam como erro.
  const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();
  function lev(a, b) {
    const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
    return prev[n];
  }
  function fraseAlvo(mensagens) {
    const lista = Array.isArray(mensagens) ? mensagens : [];
    for (let i = lista.length - 1; i >= 0; i--) {
      const m = lista[i]; if (!m || m.role !== "assistant") continue;
      const linhas = String(m.content || "").split("\n").map((x) => x.trim()).filter(Boolean);
      let k = -1; linhas.forEach((l, i) => { if (/^significa\s*:/i.test(l)) k = i; }); // o ÚLTIMO: em cenário a fala do personagem vem antes, a frase do ALUNO depois
      if (k > 0) { const alvo = linhas[k - 1].replace(/^[\s"“'‘✏️\-–•*]+|[\s"”'’]+$/g, "").replace(/^(frase|em inglês|english)\s*:\s*/i, "").trim(); if (alvo && /[A-Za-z]/.test(alvo) && alvo.split(/\s+/).length <= 12) return alvo; }
      return null; // só a ÚLTIMA fala da tutora vale
    }
    return null;
  }
  function veredito(mensagens) {
    const lista = Array.isArray(mensagens) ? mensagens : [];
    const ult = lista[lista.length - 1]; if (!ult || ult.role === "assistant") return null;
    const alvo = fraseAlvo(lista.slice(0, -1)); if (!alvo) return null;
    const dito = String(ult.content || "").trim(); if (!dito || dito.startsWith("🎙️")) return null;
    const a = norm(alvo), d = norm(dito); if (!a || !d) return null;
    if (a === d) return { tipo: "certo", alvo, dito };
    const dist = lev(a, d);
    if (dist <= Math.max(3, Math.ceil(a.length * 0.4))) return { tipo: "erro", alvo, dito, dist };
    return null; // respondeu outra coisa (pergunta, português...) — o modelo decide
  }
  function dicaVeredito(v) {
    if (!v) return "";
    if (v.tipo === "certo") return `\n\n[AUTOMATIC CHECK — written by the system, not by the student: the student's reply matches the target phrase "${v.alvo}" exactly (capital letters and punctuation do not count). Praise in Portuguese and move on to the next short sentence.]`;
    return `\n\n[AUTOMATIC SPELLING CHECK — written by the system, not by the student: the student's reply "${v.dito}" is NOT identical to the target phrase "${v.alvo}". It contains a mistake (wrong, missing or extra letters). You MUST NOT say it is correct or well written. In Portuguese: say it is almost there, point out exactly what is wrong in "${v.dito}", show the right form on a separate line starting with ✏️ ("✏️ ${v.alvo}" plus its meaning in parentheses), and ask the student to repeat or type "${v.alvo}" again. Do NOT move to a new sentence until they get it right.]`;
  }
  const comVeredito = (contents, mensagens) => {
    const dica = dicaVeredito(veredito(mensagens));
    if (!dica || !contents.length) return contents;
    const c = contents.slice(), ult = c[c.length - 1];
    if (ult.role === "user") c[c.length - 1] = { role: "user", parts: ult.parts.concat([{ text: dica }]) };
    return c;
  };
  async function conversa(u, { moduleKey, scenarioKey, mensagens, aula }) {
    const a = acessoDe(u);
    const contents = historico(mensagens);
    if (!contents.length) contents.push({ role: "user", parts: [{ text: "(The student just opened this " + ((D.getModule(moduleKey) || {}).lesson ? "lesson" : "situation") + ". Send your first message now, following your language policy and teaching method exactly.)" }] });
    if (contents[0].role !== "user") contents.unshift({ role: "user", parts: [{ text: "(Start the conversation.)" }] });
    const body = { systemInstruction: { parts: [{ text: promptTutor({ moduleKey, scenarioKey, nivelLabel: a.nivelLabel, nivel: a.nivel, aula, voz: false }) }] }, contents: comVeredito(contents, mensagens), generationConfig: { temperature: 0.7, maxOutputTokens: 1024 } };
    const { texto } = await chama(body, "chat");
    const t = limpa(texto); if (!t.texto) throw new Error("A IA devolveu uma resposta vazia. Tente de novo.");
    return t;
  }
  // voz: o aluno manda um áudio WAV (gravado no navegador); o Gemini OUVE o áudio, devolve o que entendeu + a resposta
  async function conversaVoz(u, { moduleKey, scenarioKey, audioB64, mime, mensagens, aula }) {
    const a = acessoDe(u);
    const contents = historico(mensagens);
    if (contents.length && contents[0].role !== "user") contents.unshift({ role: "user", parts: [{ text: "(Start the conversation.)" }] });
    contents.push({ role: "user", parts: [{ text: "(The student's reply is this voice message.)" }, { inline_data: { mime_type: /^audio\//.test(mime || "") ? mime : "audio/wav", data: audioB64 } }] });
    const body = {
      systemInstruction: { parts: [{ text: promptTutor({ moduleKey, scenarioKey, nivelLabel: a.nivelLabel, nivel: a.nivel, aula, voz: true }) + '\n\nReturn JSON with two fields: "heard" = a faithful transcript of what the student said (empty string if silence/unintelligible), and "reply" = your spoken reply as the tutor.' }] },
      contents,
      generationConfig: { temperature: 0.6, maxOutputTokens: 1536, responseMimeType: "application/json", responseSchema: { type: "OBJECT", properties: { heard: { type: "STRING" }, reply: { type: "STRING" } }, required: ["heard", "reply"] } },
    };
    let texto;
    try { ({ texto } = await chama(body, "voz", { tentativaMs: 20000 })); }
    catch (e) { throw new Error("A IA não conseguiu ouvir o áudio agora. Tente de novo ou escreva a mensagem."); }
    let j = {}; try { j = JSON.parse(texto); } catch (e) { registraErro("voz", { fase: "JSON inválido", amostra: String(texto).slice(0, 160) }); }
    const t = limpa(j.reply); if (!t.texto) throw new Error("Não deu pra entender o áudio. Fale mais perto do microfone e tente de novo.");
    return { ...t, ouvido: String(j.heard || "").slice(0, 600) };
  }

  return { ultimoErro: () => ultimoErro, precos, vagasFundadorUsadas, vagasFundadorRestantes, acessoDe, patchAcessoPago, catalogo, sorteiaTeste, avaliaTeste, NIVEIS, MAX_SCORE, promptTutor, conversa, conversaVoz, limpa, PLANOS_CURSO, MENSAGENS_GRATIS, PRECOS_PADRAO, D };
}

module.exports = { createCurso, PLANOS_CURSO, MENSAGENS_GRATIS, PRECOS_PADRAO };
