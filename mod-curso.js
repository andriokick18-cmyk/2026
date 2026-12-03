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
    return `\n\nCURRENT SCENARIO — module "${mod.title}", situation "${sc.title}":\n${sc.prompt}\nStay in this role and play it realistically like a real person would (not a quiz). Start the scene yourself with your first in-character line. Keep the conversation going naturally for as many turns as the student wants; you may gently steer back to the scenario if they drift.`;
  }
  const REGRA_TEXTO = "\n\nFormat: plain text only, no markdown lists or headings. Your messages are shown in a chat bubble and also read aloud.";
  const REGRA_NIVEL = "\n\nIf — and only if — the student clearly says the pace or level feels too hard or too easy for them going forward (not one single mistake), end your reply with the exact marker [[LEVEL:down]] or [[LEVEL:up]] on its own at the very end. Never mention the marker.";
  const REGRA_VOZ = "\n\nYou are listening to the student's actual voice recording, so you can hear pronunciation. Still follow the rules above: pronunciation feedback is rare — at most once every 4–5 turns, only for something that would really confuse a listener. When you do it, say the word correctly ONCE, naturally inside your reply, and keep going; do not ask the student to repeat it. Your reply is spoken out loud, so keep it short (2–4 sentences) and finish every sentence.";
  // 🗣️ POLÍTICA DE IDIOMA DO MÓDULO (dono, 03/12/2026 — "quem é do zero precisa de explicação em português e frases curtas; o módulo manda,
  // mesmo que a conta esteja Avançada"): nos módulos de AULA (Do Zero/Básico/Intermediário/Avançado) o NÍVEL DO MÓDULO decide o idioma e o
  // tamanho das frases — o nível da conta (teste de nível) NUNCA sobrescreve isso. Vai no FIM do prompt (maior prioridade) e vence o
  // "reply only in English" do CORE.
  const POLITICA = {
    zero: "MODULE LANGUAGE POLICY — HIGHEST PRIORITY, overrides every other rule above (including 'reply only in English' and the student's placement level). This student is a COMPLETE BEGINNER who understands almost no English. EXPLAIN EVERYTHING IN BRAZILIAN PORTUGUESE. Use English ONLY for the example words/phrases being taught, always right next to its Portuguese meaning, like: Hello (Olá). English sentences: at most 6 words each, one idea each. Each reply: at most 3 short lines, under 50 words in total, ending with ONE very easy question or a tiny exercise. If the student writes in Portuguese, answer in Portuguese. Never write a long paragraph. Never write a long English sentence. Praise small wins in Portuguese (Muito bem!).",
    basico: "MODULE LANGUAGE POLICY — HIGHEST PRIORITY, overrides the student's placement level. This student is a BEGINNER. Explain the grammar point in simple BRAZILIAN PORTUGUESE (1-2 short sentences), then practice in very simple English: sentences of at most 10 words, with a Portuguese translation in parentheses for every new word. Each reply: under 70 words, ending with ONE easy question. If the student writes in Portuguese, help in Portuguese.",
    intermediario: "MODULE LANGUAGE POLICY — HIGHEST PRIORITY, overrides the student's placement level. This student is INTERMEDIATE: speak English at a normal-but-clear pace with short sentences (at most 15 words); give the Portuguese meaning in parentheses only for new or difficult words and when the student seems lost. Each reply: under 90 words, ending with ONE question.",
    avancado: "MODULE LANGUAGE POLICY: this student is ADVANCED: speak natural English; use Portuguese only if explicitly asked. Keep replies under 120 words, ending with ONE question or prompt.",
  };
  function promptTutor({ moduleKey, scenarioKey, nivelLabel, aula, voz }) {
    const n = Number.isFinite(aula) && aula > 0 ? Math.min(aula, 999) : 1;
    const mod = D.getModule(moduleKey), lessonLevel = mod && mod.lesson ? mod.level : null;
    let p = CORE + guiaCenario(moduleKey, scenarioKey);
    if (lessonLevel) {
      // módulo de aula: o nível do MÓDULO manda; a abertura é fixa (tema da aula), sem "sugerir tópico do dia" nem ritmo de entrevista
      p += `\n\nThis is lesson ${n}. If there is no student message yet, open the lesson yourself with a short greeting${lessonLevel === "zero" || lessonLevel === "basico" ? " in Portuguese" : ""}, a tiny explanation of today's topic, and ONE easy question. Do NOT suggest other topics — the topic is fixed by the lesson above.`;
      return p + REGRA_TEXTO + REGRA_NIVEL.replace(/If — and only if.*$/s, "Do not use any level marker in lesson modules.") + (voz ? REGRA_VOZ : "") + "\n\n" + (POLITICA[lessonLevel] || "");
    }
    if (nivelLabel) p += `\n\nThe student already took a placement test and their English level is: ${nivelLabel}. Use this as the real starting point — don't treat them as a total beginner if this level is higher.`;
    p += `\n\nThis is lesson ${n} with this student. Pace: lesson 1 is basic (greetings, simple personal questions); lessons 2–3 build daily-life phrases and simple interview questions; lessons 4–6 move into visa/job interview practice and workplace situations; from lesson 7 on, fuller and more natural interview simulation. Real visa/job interviews start soon, so keep a steady, fairly brisk pace. If there is no student message yet, open the conversation yourself: greet them, say this is lesson ${n}, suggest a topic for today and ask if they want that or something else.`;
    return p + REGRA_TEXTO + REGRA_NIVEL + (voz ? REGRA_VOZ : "");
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
      if (tent > 1 && Date.now() - t0 > 40000) break; // chat tem que ser rápido: nada de ficar o minuto inteiro tentando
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
  async function conversa(u, { moduleKey, scenarioKey, mensagens, aula }) {
    const a = acessoDe(u);
    const contents = historico(mensagens);
    if (!contents.length) contents.push({ role: "user", parts: [{ text: "(The student just opened the lesson. Start the conversation now.)" }] });
    if (contents[0].role !== "user") contents.unshift({ role: "user", parts: [{ text: "(Start the conversation.)" }] });
    const body = { systemInstruction: { parts: [{ text: promptTutor({ moduleKey, scenarioKey, nivelLabel: a.nivelLabel, aula, voz: false }) }] }, contents, generationConfig: { temperature: 0.7, maxOutputTokens: 1024 } };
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
      systemInstruction: { parts: [{ text: promptTutor({ moduleKey, scenarioKey, nivelLabel: a.nivelLabel, aula, voz: true }) + '\n\nReturn JSON with two fields: "heard" = a faithful transcript of what the student said (empty string if silence/unintelligible), and "reply" = your spoken reply as the tutor.' }] },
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
