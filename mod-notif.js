/* ═══════════════════════════════════════════════════════════════════════
   📧 mod-notif.js — E-MAILS DO SISTEMA + CÓDIGOS DE VERIFICAÇÃO (v175, 13/09/2026)
   Ordem do dono: "SuporteH2bapply@gmail.com vai ser o e-mail do site que
   envia os códigos para os usuários... eu vou na página adm, aba
   Notificações, e logo o Google pra usar esse e-mail".

   O que este módulo faz (e SÓ isso):
   • CONTA DE NOTIFICAÇÕES: uma conta Google conectada pelo admin (OAuth,
     escopo gmail.send — nunca lê caixa de entrada) fica guardada em
     DATA_DIR/notif_account.json com o refresh_token CIFRADO (mesma cifra
     dos tokens dos usuários). Só existe UMA conta; conectar outra troca.
   • ENVIO: sendMail() renova o access token sozinho e manda pela API do
     Gmail (users/me/messages/send) com o MIME da casa (buildMime). No
     npm test (isTest) NUNCA chama o Google — grava em notif_outbox.json,
     que o smoke lê pra pegar o código e provar o pipeline inteiro.
   • CÓDIGOS (OTP): 6 dígitos aleatórios (crypto), válidos por 5 minutos,
     guardados só como HASH (HMAC com a chave do servidor) — na memória e,
     desde o v965, num arquivo (notif_codes.json) pra sobreviver ao restart/
     deploy; máx. 5 tentativas erradas (aí o
     código morre), reenvio com espera de 60s e no máx. 3 envios por
     e-mail a cada 15 min — padrão do mercado (NIST SP 800-63B: código
     curto exige limite de tentativas; expiração 5-10 min).
   • TOKEN DE E-MAIL VERIFICADO: depois de confirmar o código, o cliente
     recebe um token HMAC (e-mail + finalidade + validade 30 min) que o
     /api/cadastro exige — sem estado no servidor, sobrevive a restart.
   Erro de envio nunca derruba nada: fica em lastError pro painel.
   ═══════════════════════════════════════════════════════════════════════ */
"use strict";
const crypto = require("crypto");

function createNotif(deps) {
  const { fs, path, DATA_DIR, httpsReq, buildMime, encStr, decStr, getClientId, getClientSecret, isTest, hmacSecret, appUrl } = deps;
  const FILE = path.join(DATA_DIR, "notif_account.json");
  const OUTBOX = path.join(DATA_DIR, "notif_outbox.json");
  const APP_NAME = "H2BApply";
  const hoje = () => new Date().toISOString().slice(0, 10);

  // ── estado da conta ──────────────────────────────────────────────────
  let acc = null;
  try { const raw = JSON.parse(fs.readFileSync(FILE, "utf8")); if (raw && raw.email) acc = { ...raw, refresh_token: decStr(raw.refresh_token) || null }; } catch { acc = null; }
  if (acc && !acc.refresh_token) { console.warn("[notif] ⚠️ conta de notificações no disco sem refresh_token legível (DATA_ENC_KEY mudou?) — precisa reconectar no painel"); acc.rtInvalid = true; }
  const saveAcc = () => {
    try {
      if (!acc) { try { fs.unlinkSync(FILE); } catch { } return; }
      fs.writeFileSync(FILE, JSON.stringify({ ...acc, refresh_token: acc.refresh_token ? encStr(acc.refresh_token) : null, cached_access_token: undefined, cached_expiry: undefined }, null, 2));
    } catch (e) { console.warn("[notif] gravar conta:", e.message); }
  };
  const conectada = () => !!(acc && acc.email && acc.refresh_token && !acc.rtInvalid);

  function status() {
    const t = acc && acc.sentToday && acc.sentToday.dia === hoje() ? acc.sentToday.n : 0;
    return {
      conectada: conectada(), email: acc ? acc.email : null, connectedAt: acc ? acc.connectedAt : null, connectedBy: acc ? acc.connectedBy : null,
      rtInvalid: !!(acc && acc.rtInvalid), sentToday: t, sentTotal: acc ? (acc.sentTotal || 0) : 0, lastSendAt: acc ? acc.lastSendAt || null : null,
      lastError: acc ? acc.lastError || null : null, lastErrorAt: acc ? acc.lastErrorAt || null : null,
      avisoPedidos: acc ? acc.avisoPedidos !== false : true, modoTeste: !!isTest, limiteDiario: 500,
    };
  }
  function conectar({ email, refresh_token, connectedBy }) {
    acc = { email: String(email || "").toLowerCase().trim(), refresh_token, connectedAt: Date.now(), connectedBy: connectedBy || null,
      sentToday: { dia: hoje(), n: 0 }, sentTotal: (acc && acc.email === email ? acc.sentTotal : 0) || 0, lastError: null, lastErrorAt: null, avisoPedidos: acc ? acc.avisoPedidos !== false : true, rtInvalid: false };
    saveAcc();
    console.log(`[notif] ✅ conta de notificações conectada: ${acc.email} (por ${connectedBy || "?"})`);
  }
  async function desconectar() {
    if (!acc) return { ok: true, jaEstava: true };
    const tok = acc.refresh_token || acc.cached_access_token;
    if (tok && !isTest) {
      try { const b = "token=" + encodeURIComponent(tok); await httpsReq({ hostname: "oauth2.googleapis.com", path: "/revoke", method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", "Content-Length": Buffer.byteLength(b) } }, b); }
      catch (e) { console.warn("[notif] revoke falhou (segue desconectando):", e.message); }
    }
    const email = acc.email; acc = null; saveAcc();
    console.log(`[notif] 🔌 conta de notificações desconectada: ${email}`);
    return { ok: true, email };
  }
  // 🚨 v177-FIX (auditoria 14/09/2026): devolvia `false` tanto pra "desliguei
  // com sucesso" quanto pra "não tem conta conectada, nada foi salvo" — o
  // chamador não tinha como distinguir os dois, então o painel achava que o
  // toggle tinha funcionado quando na verdade não fez nada. Agora `null`
  // significa especificamente "sem conta conectada".
  function setAvisoPedidos(on) { if (!acc) return null; acc.avisoPedidos = !!on; saveAcc(); return acc.avisoPedidos; }

  // ── token de acesso (renova sozinho) ─────────────────────────────────
  async function accessToken() {
    if (!conectada()) throw new Error("Conta de notificações não conectada — conecte em Admin → Notificações.");
    if (acc.cached_access_token && acc.cached_expiry && Date.now() < acc.cached_expiry - 60_000) return acc.cached_access_token;
    const b = new URLSearchParams({ client_id: getClientId(), client_secret: getClientSecret(), refresh_token: acc.refresh_token, grant_type: "refresh_token" }).toString();
    const { body: r } = await httpsReq({ hostname: "oauth2.googleapis.com", path: "/token", method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", "Content-Length": Buffer.byteLength(b) } }, b);
    if (!r || r.error) {
      const msg = String((r && (r.error_description || r.error)) || "token não renovado");
      if (/invalid_grant|revoked|expired/i.test(msg)) { acc.rtInvalid = true; acc.lastError = "Google derrubou a permissão (" + msg + ") — reconecte a conta no painel."; acc.lastErrorAt = Date.now(); saveAcc(); }
      throw new Error(msg);
    }
    acc.cached_access_token = r.access_token; acc.cached_expiry = Date.now() + (r.expires_in || 3600) * 1000;
    return r.access_token;
  }

  // ── envio ────────────────────────────────────────────────────────────
  function _contabiliza(ok, err) {
    if (!acc) return;
    if (ok) { if (!acc.sentToday || acc.sentToday.dia !== hoje()) acc.sentToday = { dia: hoje(), n: 0 }; acc.sentToday.n++; acc.sentTotal = (acc.sentTotal || 0) + 1; acc.lastSendAt = Date.now(); }
    else { acc.lastError = String(err || "?").slice(0, 300); acc.lastErrorAt = Date.now(); }
    saveAcc();
  }
  async function sendMail({ to, subject, text, attachments, tipo }) {
    const dest = String(to || "").trim().toLowerCase();
    if (!dest.includes("@")) throw new Error("destinatário inválido");
    if (isTest) {
      // 🧪 npm test: nada sai pra internet — o outbox é a prova do pipeline
      let box = []; try { box = JSON.parse(fs.readFileSync(OUTBOX, "utf8")) || []; } catch { }
      box.push({ ts: Date.now(), to: dest, subject, text, tipo: tipo || "?", attachments: (attachments || []).map(a => ({ name: a.name, mime: a.mime, bytes: a.data ? a.data.length : 0 })), from: acc ? acc.email : "(sem conta)" });
      fs.writeFileSync(OUTBOX, JSON.stringify(box.slice(-200), null, 2));
      _contabiliza(true);
      return { ok: true, teste: true };
    }
    try {
      const token = await accessToken();
      const raw = buildMime({ to: dest, subject, text, fromName: APP_NAME, fromEmail: acc.email, attachments: attachments || [] });
      const { status: st, body } = await httpsReq({ hostname: "gmail.googleapis.com", path: "/gmail/v1/users/me/messages/send", method: "POST", headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json" } }, { raw });
      if (body && body.error) throw new Error(body.error.message || JSON.stringify(body.error));
      if (st !== 200) throw new Error("Gmail HTTP " + st);
      _contabiliza(true);
      return { ok: true, id: body && body.id };
    } catch (e) { _contabiliza(false, e.message); throw e; }
  }

  // ── códigos de verificação (OTP) ─────────────────────────────────────
  const CODIGO_TTL_MS = 5 * 60_000, MAX_TENTATIVAS = 5, REENVIO_MS = 60_000, MAX_ENVIOS = 3, JANELA_ENVIOS_MS = 15 * 60_000;
  const pend = new Map(); // `${finalidade}:${email}` → { hash, exp, tentativas }
  // Histórico de ENVIOS por destino, SEPARADO do código: cancelar (5 erros), usar ou expirar o
  // código nunca apaga o teto de 60s / 3 em 15min — senão "errar 5 vezes" zerava o limite e
  // dava pra bombardear a caixa de alguém (achado da revisão do v965).
  const envHist = new Map(); // `${finalidade}:${email}` → [ts, ts, ...] (só os últimos 15 min)
  const key = (f, e) => `${f}:${String(e || "").toLowerCase().trim()}`;
  // Chave do HMAC: a mesma do token "e-mail verificado" (abaixo). Hash COM chave —
  // 6 dígitos em sha256 puro caem num dicionário de 1 milhão de entradas; com HMAC
  // o arquivo em disco não entrega o código a ninguém sem a chave do servidor.
  const secret = crypto.createHash("sha256").update(String(hmacSecret || crypto.randomBytes(32).toString("hex"))).digest();
  const hashCode = (k, c) => crypto.createHmac("sha256", secret).update(k + "|" + String(c)).digest("hex");
  // Impressão digital da chave: sem DATA_ENC_KEY a chave nasce aleatória a cada boot e os hashes
  // gravados antes nunca validariam (e queimariam tentativas à toa) — o arquivo só é aceito se a
  // impressão bater; senão começa vazio, caindo no aviso honesto de "peça outro código".
  const fp = crypto.createHmac("sha256", secret).update("notif-codes-v965").digest("hex").slice(0, 16);
  // 📦 v965 (caso real, 10/10/2026 — "usuários não conseguem recuperar a conta"):
  // os códigos viviam SÓ na memória, e este repo faz deploy a cada commit (o
  // Render também acorda do zero no plano free): quem pedia o código e, nos 5
  // minutos de validade, pegava um restart levava "peça um código novo" sem
  // entender nada. Agora o estado dos códigos (hash, validade, tentativas) e dos envios
  // vai pra disco (gravação adiada 300ms) e volta no boot — restart no meio do
  // caminho deixa de quebrar cadastro e recuperação de senha.
  const CODES_FILE = path.join(DATA_DIR, "notif_codes.json");
  const MAX_ENTRADAS = 5000; // teto: pedidos anônimos com identificador inventado criam entradas de mentira
  let _codesTimer = null;
  const salvarCodigos = () => {
    if (_codesTimer) return;
    _codesTimer = setTimeout(() => {
      _codesTimer = null;
      try {
        const lim = Date.now() - JANELA_ENVIOS_MS;
        let codes = [...pend].filter(([, v]) => v.exp > lim);
        if (codes.length > MAX_ENTRADAS) codes = codes.sort((x, y) => y[1].exp - x[1].exp).slice(0, MAX_ENTRADAS);
        const envios = [...envHist].map(([k, a]) => [k, a.filter(t => t > lim)]).filter(([, a]) => a.length);
        fs.writeFileSync(CODES_FILE, JSON.stringify({ fp, codes: Object.fromEntries(codes), envios: Object.fromEntries(envios) }));
      } catch (e) { console.warn("[notif] gravar códigos:", e.message); }
    }, 300);
    _codesTimer.unref?.();
  };
  try {
    const raw = JSON.parse(fs.readFileSync(CODES_FILE, "utf8")), lim = Date.now() - JANELA_ENVIOS_MS;
    if (raw && raw.fp === fp) {
      for (const [k, v] of Object.entries(raw.codes || {})) if (v && typeof v.hash === "string" && Number(v.exp) > lim) pend.set(k, v);
      for (const [k, a] of Object.entries(raw.envios || {})) if (Array.isArray(a)) { const r = a.filter(t => Number(t) > lim); if (r.length) envHist.set(k, r); }
    }
  } catch { /* sem arquivo (1º boot) ou ilegível: começa vazio */ }
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of pend) if (v.exp < now - JANELA_ENVIOS_MS) pend.delete(k);
    for (const [k, a] of envHist) { const r = a.filter(t => now - t < JANELA_ENVIOS_MS); if (r.length) envHist.set(k, r); else envHist.delete(k); }
  }, 60_000).unref?.();

  function podeEnviar(finalidade, email) {
    const a = envHist.get(key(finalidade, email)); if (!a || !a.length) return { ok: true };
    const now = Date.now(), ultimo = a[a.length - 1];
    if (now - ultimo < REENVIO_MS) return { ok: false, motivo: "aguarde", segundos: Math.ceil((REENVIO_MS - (now - ultimo)) / 1000) };
    const recentes = a.filter(t => now - t < JANELA_ENVIOS_MS);
    if (recentes.length >= MAX_ENVIOS) return { ok: false, motivo: "limite", segundos: Math.ceil((JANELA_ENVIOS_MS - (now - recentes[0])) / 1000) };
    return { ok: true };
  }
  function gerarCodigo(finalidade, email) {
    const k = key(finalidade, email);
    const codigo = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
    const now = Date.now();
    pend.set(k, { hash: hashCode(k, codigo), exp: now + CODIGO_TTL_MS, tentativas: 0 });
    envHist.set(k, [...(envHist.get(k) || []).filter(t => now - t < JANELA_ENVIOS_MS), now]);
    salvarCodigos();
    return { codigo, expiraEm: CODIGO_TTL_MS / 1000, reenvioEm: REENVIO_MS / 1000 };
  }
  // 🔒 v965 (revisão): na finalidade "senha" TODA falha devolve a MESMA frase, sem contagem de
  // tentativas — o contador é por e-mail de destino (compartilhado por usuário/e-mail/variantes da
  // mesma conta) e mostrá-lo deixava descobrir que dois identificadores são da mesma conta.
  // O orçamento real (5 tentativas por código) continua valendo, só deixou de ser visível.
  const FALHA_SENHA = "código incorreto ou expirado — confira os 6 dígitos ou toque em “Enviar de novo” pra receber outro";
  function confirmarCodigo(finalidade, email, codigo, opts) {
    const k = key(finalidade, email); let v = pend.get(k);
    // 01/12/2026 (ordem do dono — "tem que avisar o usuário que ele errou"): opts.detalhado (recuperação de senha) devolve mensagens
    // ESPECÍFICAS — código incorreto com tentativas restantes, expirado, cancelado, nunca pedido — em vez da frase única v965. A recuperação
    // agora diz se a conta existe (server.js), então a frase única não protege mais nada e só confundia quem digitou o código errado.
    const senha = finalidade === "senha" && !(opts && opts.detalhado);
    const detalhaSenha = finalidade === "senha" && !!(opts && opts.detalhado);
    // 🚨 v177-FIX7 (auditoria 14/09/2026): quem estava no meio do cadastro levava um "peça um código
    // novo" sem nunca entender o porquê — a mensagem NOMEIA a causa (cadastro). Desde o v965 o
    // estado sobrevive a restart, então esse caso virou raro.
    if (!v) {
      // 🔒 v335 (achado de auditoria contínua, SEGURANÇA): opts.simularSeAusente
      // fecha um vazamento de enumeração de e-mail em /api/senha/redefinir — a
      // entrada em `pend` só nasce pra CONTA REAL (gerarCodigo só roda dentro do
      // `if(u&&...)` de /senha/enviar-codigo), então "nenhum código pedido" só
      // acontecia pra e-mail SEM conta, enquanto "código incorreto" só acontecia
      // pra e-mail COM conta — 2 mensagens diferentes revelavam a existência da
      // conta em 2 requisições, sem medir tempo nenhum (o oposto do que v237m/
      // v237q já tinham fechado na rota de ENVIO, mas nunca tocaram a de
      // REDEFINIR). Com o opt-in, uma entrada FAKE (hash impossível de acertar)
      // nasce na hora e segue o MESMO caminho de "código incorreto" até o
      // cancelamento na 5ª tentativa — byte a byte igual a uma conta real. Só a
      // finalidade "senha" usa isso (server.js passa a opção); "cadastro" já
      // revela existência de conta de propósito em outro ponto do fluxo
      // (/api/email/enviar-codigo 409), então continua com a mensagem antiga.
      if (opts && opts.simularSeAusente) {
        v = { hash: hashCode(k, crypto.randomBytes(4).toString("hex")), exp: Date.now() + CODIGO_TTL_MS, tentativas: 0 };
        pend.set(k, v); salvarCodigos();
      } else {
        if (detalhaSenha) return { ok: false, motivo: "Não há código válido para essa conta — ele pode ter expirado (vale 5 minutos) ou você ainda não pediu. Volte e toque em “Enviar código”.", expirado: true };
        return { ok: false, motivo: senha ? FALHA_SENHA : "nenhum código pedido pra esse e-mail — clique em Enviar verificação. (Se você acabou de pedir um, o site foi reiniciado no meio do cadastro: peça outro código, o formulário continua preenchido.)" };
      }
    }
    if (Date.now() > v.exp) { pend.delete(k); salvarCodigos(); return { ok: false, motivo: senha ? FALHA_SENHA : (detalhaSenha ? "O código expirou (vale 5 minutos). Volte e toque em “Enviar código” pra receber um novo." : "código expirado (vale 5 minutos) — peça um novo"), expirado: true }; }
    const c = String(codigo || "").replace(/\D/g, "");
    if (c.length !== 6 || hashCode(k, c) !== v.hash) {
      v.tentativas++;
      if (v.tentativas >= MAX_TENTATIVAS) { pend.delete(k); salvarCodigos(); return { ok: false, motivo: senha ? FALHA_SENHA : (detalhaSenha ? "Você errou o código 5 vezes, então ele foi cancelado por segurança. Volte e toque em “Enviar código” pra receber um novo." : "5 tentativas erradas — o código foi cancelado, peça um novo"), cancelado: true }; }
      salvarCodigos();
      const rest = MAX_TENTATIVAS - v.tentativas;
      return { ok: false, motivo: senha ? FALHA_SENHA : (detalhaSenha ? `Código incorreto — confira os 6 dígitos que chegaram no e-mail. Restam ${rest} tentativa${rest === 1 ? "" : "s"}.` : `código incorreto (${rest} tentativa${rest === 1 ? "" : "s"} restante${rest === 1 ? "" : "s"})`), restantes: rest };
    }
    pend.delete(k); salvarCodigos();
    return { ok: true, token: tokenVerificado(finalidade, email) };
  }
  // ── token "e-mail verificado" (HMAC, 30 min) ──────────────────────────
  const TOKEN_TTL_MS = 30 * 60_000;
  function tokenVerificado(finalidade, email) {
    const payload = Buffer.from(JSON.stringify({ e: String(email).toLowerCase().trim(), f: finalidade, x: Date.now() + TOKEN_TTL_MS })).toString("base64url");
    const mac = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
    return payload + "." + mac;
  }
  function validarToken(token, finalidade, email) {
    try {
      const [payload, mac] = String(token || "").split(".");
      if (!payload || !mac) return false;
      const esperado = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
      if (mac.length !== esperado.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(esperado))) return false;
      const d = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
      return d.f === finalidade && d.e === String(email || "").toLowerCase().trim() && Date.now() < d.x;
    } catch { return false; }
  }

  // ── templates (PT-BR, texto puro — chega em qualquer cliente de e-mail) ──
  // 🚨 v237q (URGENTE, ordem do dono, 20/09/2026 — "diminua o texto da msg
  // pra não cair em spam"): os textos antigos eram longos, com ALL CAPS
  // ("IMPORTANTE") e boilerplate de segurança ("nunca vai pedir por telefone
  // ou WhatsApp") — exatamente o tipo de frase que filtro de spam pontua mal.
  // Curtos, sem caixa alta, só o essencial: código + validade + "se não foi
  // você, ignore". O código já vai no ASSUNTO (bom pra abertura rápida).
  function templateCodigoCadastro({ codigo }) {
    return {
      subject: `${codigo} é o seu código de confirmação — ${APP_NAME}`,
      text: `Seu código de confirmação do ${APP_NAME}:\n\n${codigo}\n\nVale 5 minutos. Se você não pediu, ignore este e-mail.`,
    };
  }
  function templateCodigoSenha({ codigo }) {
    return {
      subject: `${codigo} é o seu código pra redefinir a senha — ${APP_NAME}`,
      text: `Seu código pra redefinir a senha do ${APP_NAME}:\n\n${codigo}\n\nVale 5 minutos. Se você não pediu, ignore este e-mail.`,
    };
  }

  // 📧 Plano ativado (ordem do dono, 12/11/2026): sai pela conta de suporte pro Gmail cadastrado de quem comprou, na hora
  // em que o admin confirma o pedido. Curto e sem caixa alta (anti-spam, mesma lição do v237q).
  function templatePlanoAtivado({ nome, plano, dias, ate }) {
    const oi = nome ? `Olá, ${nome}!` : "Olá!";
    return {
      subject: `Seu plano ${plano} está ativo — ${APP_NAME}`,
      text: `${oi}\n\nSeu plano ${plano} (${dias} dias) foi ativado e vale até ${ate}.\n\nÉ só abrir o ${APP_NAME}: https://h2bapply.com\n\nQualquer dúvida, responda este e-mail.`,
    };
  }

  return { status, conectar, desconectar, setAvisoPedidos, conectada, sendMail, accessToken, podeEnviar, gerarCodigo, confirmarCodigo, tokenVerificado, validarToken, templatePlanoAtivado, templateCodigoCadastro, templateCodigoSenha, OUTBOX_FILE: OUTBOX, limites: { CODIGO_TTL_MS, MAX_TENTATIVAS, REENVIO_MS, MAX_ENVIOS, JANELA_ENVIOS_MS, TOKEN_TTL_MS } };
}

module.exports = { createNotif };
