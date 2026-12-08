/* H2BApply app.js — v116: todo o JS do corpo do index.html extraído pra cá.
   MOTIVO (medido): 1,3MB de JS inline eram re-interpretados A CADA abertura
   (HTML nunca é cacheado por causa do cookie de sessão) = ~14s de tela
   travada em celular mediano. Externo + defer: pinta rápido e o navegador
   cacheia/valida por ETag. A ORDEM dos blocos é a mesma do HTML original. */

/* ═══ bloco extraído ═══ */

function esc(s){if(!s&&s!==0)return"";return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");}
// v168 (bug real, auditoria 08/09/2026): valor em reais formatado com toFixed(2)
// puro (ponto decimal, "R$ 150.00") em 2 telas de doação (card Minha Conta,
// lista Minhas doações) — inconsistente com o resto do MESMO fluxo (a
// calculadora de doação já formatava certo com .replace('.',',')). Helper
// único pra nunca mais divergir.
const brl=n=>(+n||0).toFixed(2).replace('.',',');

// ═══════════════════════════════════════════
//  ESTADO
// ═══════════════════════════════════════════
const g = s => document.querySelector(s);

let U={connected:false,email:"",name:"",picture:"",isAdmin:false,plan:"free",vip:null,todaySentManual:0,manualLimit:20,manualRemaining:20,todaySentAuto:0,autoLimit:10,autoRemaining:10,autoEnabled:true,autoJob:null,autoStats:{sent:0,failed:0},onboarded:false};
let CFG={name:"",country:"Brazil",phone:"",city:"",subject:"",body:""};
let DOCS=[],activeResIdx=null,activeCovIdx=null;
// v27: EMPREGADORES BLOQUEADOS (enviados + fila do robô) — fonte única pro
// front inteiro saber se uma vaga é nova de verdade. Regra do dono: usuário
// nunca se preocupa com duplicado; a vaga se identifica sozinha.
let _empSent=new Set(),_empQueued=new Set();
async function loadEmpregadoresBloqueados(){
  try{
    const d=await fetch("/api/sent-emails",{credentials:"include"}).then(r=>r.json());
    if(d.ok){_empSent=new Set(d.sent||[]);_empQueued=new Set(d.queued||[]);}
  }catch(e){}
}
// null = livre | "sent" = já enviada | "queued" = na fila do robô
function empregadorStatus(email){
  const e=String(email||"").toLowerCase().trim();
  if(!e)return null;
  if(_empSent.has(e))return "sent";
  if(_empQueued.has(e))return "queued";
  return null;
}
let HIST=[],APPLIED=new Set();

// ── Sistema de filtro de vagas ──
var _sentJan=new Set(),_sentJul=new Set(),_sentAll=new Set(),_sentLoaded=false;

async function _loadSentIds(){
  try{
    var r=await fetch("/api/sent-ids",{credentials:"include"});
    if(!r.ok)return;
    var d=await r.json();
    _sentJan=new Set(d.jan2026||[]);
    _sentJul=new Set(d.jul2025||[]);
    // FIX "volta pra estaca zero": conjunto GLOBAL por case number — vale para
    // TODA planilha (H-2A, jul2026 futura...). Antes só jan2026/jul2025 escondiam
    // enviadas; nas outras abas a vaga reaparecia e o clique dava "já enviada".
    _sentAll=new Set(d.all||[]);
    if(!_sentAll.size){[..._sentJan,..._sentJul].forEach(function(c){_sentAll.add(c);});} // compat servidor antigo
    _sentLoaded=true;
  }catch(e){}
}
function _isSent(cn,sheet){
  if(!cn)return false;
  if(_sentAll.has(cn))return true; // case number é único — enviado é enviado em qualquer aba
  if(sheet==="jan2026")return _sentJan.has(cn);
  if(sheet==="jul2025")return _sentJul.has(cn);
  return false;
}
function _inAuto(cn){
  return _autoQueueIds.has(cn)||_autoQueueIds.has("s_"+cn)||
         [..._autoQueueIds].some(function(id){return id===cn;});
}

let _autoQueueIds=new Set(); // IDs de vagas na fila automática (ocultas do manual)
let selJob=null,curJob=null;
let _currentModalJob=null; // alias para curJob — atualizado por openModal
let _modalFoco=null; // ♿ v279 — elemento que abriu #modal, pra devolver foco ao fechar
let tab="jan2026"; // v223: aba "Vagas ao Vivo" removida (ordem do dono) — só planilhas
let sJobs=[],sTotal=0,sTrueTotal=0,sSkip=0,sDone=false,sLoading=false;
// 🚨 v237 (achado de auditoria — Alta, race de loadSheetMeta): contador de
// contexto — toda troca de aba/busca/ordenação/filtro que reseta sJobs deve
// chamar loadSheetMeta(true), que incrementa sCtxSeq. Um fetch antigo ainda
// em voo, ao resolver, compara sua cópia do contador com o atual: se mudou,
// descarta a resposta em silêncio em vez de misturar vagas da aba/filtro
// ERRADO na lista da aba/filtro atual (mesma classe do bug já corrigido em
// vfFetch no v224, só que aqui não tinha proteção nenhuma).
let sCtxSeq=0;
let sCache={};
let fQ="",fSort="random"; // v173: todo o resto dos filtros vive em VF.st (bloco "FILTROS DE VAGAS")
// 🔀 Listas randomizadas (dono, 03/11/2026): cada vez que a pessoa ABRE a aba
// (ou clica em "Aleatório") nasce uma semente nova e o servidor embaralha a
// lista com ela — a 1ª vaga nunca é igual pra todo mundo. As páginas
// seguintes (carregar mais) usam a MESMA semente, então nada duplica nem some.
function _newSeed(){return (Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4)).replace(/[^A-Za-z0-9]/g,"")||"semente01";}
let fSeed=_newSeed();
let autoSelectedProfileId=null; // perfil/currículo escolhido no Passo 3
let curView="jobs"; // (v198 LOTE 16: o global `histTab` era escrito e nunca lido — quem manda é _histTab)
let autoInterval=null;
let _autoCountdown=null;
let autoResIdx=null,autoCovIdx=null;
let autoSelectedSrc=null;
// Logs
let logSkip=0,logTotal=0,logDone=false;
const LOG_PAGE=50;

// ═══════════════════════════════════════════
//  BOOT
// ═══════════════════════════════════════════
addEventListener("DOMContentLoaded",async()=>{
  // Injeta planilhas extras publicadas (H-2A, Julho...) nos seletores.
  setTimeout(()=>{ try{ loadDynamicSheets(); }catch(e){} }, 1500);
  // ── Banner offline ─────────────────────────────────────────
  const _offBanner=g("#offline-banner");
  function _updateOnlineStatus(){
    if(_offBanner){_offBanner.style.display=navigator.onLine?"none":"flex";}
    if(!navigator.onLine)toast("📶 Sem conexão com a internet","r");
  }
  window.addEventListener("online",()=>{_updateOnlineStatus();toast("✅ Conexão restaurada","g");});
  window.addEventListener("offline",_updateOnlineStatus);
  if(!navigator.onLine&&_offBanner)_offBanner.style.display="flex";
  const ps=new URLSearchParams(location.search);
  const err=ps.get("err");
  // v157: os erros multi-servidor (conta_outro_srv/srv_lotado) morreram no
  // v156 — o servidor nunca mais os emite; sobrou só o tratamento genérico.
  if(err){
    const el=g("#login-err");
    if(el){
      el.style.display="block";
      el.style.padding="10px 14px";
      el.style.background="rgba(239,68,68,.15)";
      el.style.border="1px solid rgba(239,68,68,.4)";
      el.style.borderRadius="10px";
      el.style.fontWeight="600";
      el.textContent="⚠️ "+err;
      setTimeout(()=>el.scrollIntoView({behavior:"smooth",block:"center"}),300);
    }
    // FIX (2026-07-09): #login-err só existe na tela de LOGIN. Usuário logado
    // (ex.: erro ao conectar Gmail Extra) voltava do Google e não via NADA —
    // parecia que o botão simplesmente não funcionava. Guarda a mensagem pra
    // mostrar como alerta dentro do app assim que ele carregar.
    window._pendingErrMsg=err;
    history.replaceState({},"","/");
  }
  if(ps.get("ok"))history.replaceState({},"","/");
  // 🎓 Vindo da página pública /curso: lembra o destino (sobrevive ao login Google na mesma aba) e abre a aba Curso depois de entrar.
  if(ps.get("curso")==="1"){try{sessionStorage.setItem("h2bGoCurso","1");}catch(e){}if(ps.get("cadastro")!=="1"){try{history.replaceState({},"","/");}catch(e){}}}
  // 🔒 v172 (ORDEM DO DONO, 11/09/2026): volta do /oauth/connect-send (sucesso
  // ou erro) sempre carrega &tab=, pra devolver a pessoa exatamente onde ela
  // estava tentando enviar (Automático/Manual/Planos), nunca perdida na Home.
  const _csTab=ps.get("tab");
  const _gmailConnected=ps.get("gmailConnected")==="1";
  // 🔌 v195 LOTE 13: o servidor marca quando o robô parado por autenticação
  // voltou SOZINHO na reconexão — retomar em silêncio confunde tanto quanto
  // parar em silêncio.
  const _autoRetomado=ps.get("autoRetomado")==="1";
  if(_csTab||_gmailConnected){
    history.replaceState({},"","/");
    window._pendingTab=_csTab||null;
    window._pendingGmailConnected=_gmailConnected;
    window._pendingAutoRetomado=_autoRetomado;
  }
  try{promoLoad();}catch(e){}
  await checkStatus();
  setInterval(function(){fetch("/api/warmup",{credentials:"include"}).catch(function(){});},4*60*1000);
});

// ── 🔁 v185 LOTE 3: applyStatus(d) — FONTE ÚNICA do "o que o servidor diz
// sobre esta conta". Antes só o checkStatus() do boot montava o U inteiro; o
// syncData() (chamado depois de comprar, de conectar Gmail, de voltar pra
// Home) atualizava só manualLimit/autoLimit/remaining. Resultado real: a
// ATIVAÇÃO PROVISÓRIA (intencional desde 21/07 — comprovante que confere
// libera o plano NA HORA) existia no servidor e era INVISÍVEL na tela: a
// pessoa clicava em "Ir para Envio Automático" logo após comprar e batia no
// cartão vermelho "Plano necessário", porque U.needsPlan/U.vip continuavam
// os do boot. Só um F5 resolvia, e ninguém sabia disso.
// ⚠️ Esta função NÃO mexe em tela nenhuma (nada de showApp/sv) — senão
// chamá-la no meio do checkout jogaria a pessoa pra Home.
function applyStatus(d){
  if(!d||!d.connected)return;
  const _antes=U&&U.connected?{needsPlan:!!U.needsPlan,plan:U.plan,gmail:!!U.gmailConnected}:null;
  U={...U,connected:true,email:d.email,name:d.name||d.email,picture:d.picture||"",isAdmin:!!d.isAdmin,plan:d.plan||"free",vip:d.vip||null,todaySentManual:d.todaySentManual||0,manualLimit:d.manualLimit??0,manualRemaining:(d.manualRemaining??0),todaySentAuto:d.todaySentAuto||0,autoLimit:d.autoLimit??0,autoRemaining:(d.autoRemaining??0),autoEnabled:true,autoJob:d.autoJob||null,autoStats:d.autoStats||{sent:0,failed:0},onboarded:!!d.onboarded,profiles:d.profiles||[],senderEmails:d.senderEmails||[],senderMax:d.senderMax||1,primaryWarmup:d.primaryWarmup||null,adminSettings:d.adminSettings||null,totalSent:d.totalSent||0,totalManual:d.totalManual||0,totalAutoHist:d.totalAutoHist||0,
  // Novos campos
  emailContato:d.emailContato||"",whatsapp:d.whatsapp||"",rankName:d.rankName||"",appAvatarId:d.appAvatarId||"",phone:d.phone||"",serverId:d.serverId||1,publicProfile:d.publicProfile||{},
  // 🔒 v172 (ORDEM DO DONO, 11/09/2026): gate de envio — plano pago ativo E
  // Gmail conectado (/oauth/connect-send), nunca antes disso.
  // 🐛 v172c: gmailEmail é o Gmail REAL de envio (null se ainda não conectou)
  // — email é só a identidade de login (username sem @ pra conta nova).
  // 📧 v964: "tem refresh_token" não basta — se o Google derrubou a autorização (gmailNeedsReconnect), o Gmail NÃO está conectado de verdade: todos os botões de conectar precisam aparecer.
  gmailConnected:!!d.gmailConnected&&!d.gmailNeedsReconnect,gmailNeedsReconnect:!!d.gmailNeedsReconnect,gmailEmail:d.gmailEmail||null,needsPlan:!!d.needsPlan,
  // 💳 v187: {pedidoId,ref} quando a janela provisória de 3 dias venceu e o
  // pedido AINDA está com o admin — é o que impede a tela de mandar quem já
  // pagou "assinar de novo" (ver _planGateSubTxt).
  provisorioPendente:d.provisorioPendente||null,
  lrAck:(d.lrAck&&typeof d.lrAck==='object')?d.lrAck:{},
  // 🚧 Migração de domínio: banner na aba Planos em vez do seletor de compra
  // (ver loadPlanos()). Nunca decidido no front — sempre o que o servidor manda.
  newPurchasesBlocked:!!d.newPurchasesBlocked};
  UPROFILES=d.profiles||[];U.profiles=UPROFILES;
  // Pedido pendente na Home: se o plano/gate mudou, o card em cache virou
  // mentira — força uma releitura na próxima renderização.
  if(_antes&&_antes.needsPlan!==!!U.needsPlan)_adsSt=null; // virou/deixou de ser grátis → recarrega o estado do anúncio
  if(_isFreeApplier())adsCarrega();
  if(_antes&&(_antes.needsPlan!==!!U.needsPlan||_antes.plan!==U.plan||_antes.gmail!==!!U.gmailConnected))_pendingOrderCache=undefined;
  _planWatchSig=_planSig(d); // base de comparação do "plano ao vivo"
  try{updateGmailPrompts();}catch(e){}
}

// 🔄 PLANO AO VIVO (12/11/2026 — "ativei o plano e ele continua sem, só funciona se deslogar e logar"): o app só lia o plano ao abrir.
// Agora confere a cada 20s (aba visível) e ao voltar pra aba; se plano/dias/limites mudaram, atualiza a tela na hora e avisa.
let _planWatchBusy=false,_planWatchSig=null,_planWatchTmr=null;
function _planSig(d){return [d.plan,(d.vip&&d.vip.manualExpires)||0,(d.vip&&d.vip.autoExpires)||0,!!d.needsPlan,d.manualLimit??0,d.autoLimit??0,!!d.gmailNeedsReconnect].join("|");}
async function planWatchTick(){
  if(_planWatchBusy||!U||!U.connected)return;
  _planWatchBusy=true;
  try{
    const r=await fetch("/api/status",{credentials:"include"});const d=await jsonSafe(r);
    if(d&&d.connected&&_planWatchSig!==null&&_planSig(d)!==_planWatchSig){
      const tinhaGate=!!U.needsPlan;
      applyStatus(d); // atualiza U e a assinatura
      try{renderHdr();renderSidebar();}catch(e){}
      try{
        if(curView==="plans")loadPlanos();
        else if(curView==="home")renderHome();
        else if(curView==="auto")updateAutoUI();
      }catch(e){}
      try{updateGmailPrompts();}catch(e){}
      if(tinhaGate&&!U.needsPlan)toast("🎉 "+t("pw_ativo"),"g",8000);
      else toast("🔄 "+t("pw_atual"),"g",5000);
    }
  }catch(e){}
  _planWatchBusy=false;
}
function startPlanWatch(){
  if(_planWatchTmr)return;
  _planWatchTmr=setInterval(()=>{if(!document.hidden)planWatchTick();},20000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)planWatchTick();});
  window.addEventListener("focus",()=>planWatchTick());
}
async function checkStatus(){
  // Esconde landing enquanto verifica sessão (evita flash para usuário já logado)
  const _land=g("#landing");if(_land)_land.style.visibility="hidden";
  // 🚨 v236 (achado de auditoria — Crítica): esta é a PRIMEIRA coisa que roda
  // ao abrir/recarregar o site inteiro — diferente das 6 funções do portão de
  // autenticação (_agReadJson, v225) e de loadPlanos() (retry, v227b), ela
  // nunca tratava resposta não-JSON (deploy reiniciando: o proxy devolve HTML
  // de erro) como uma falha TRANSIENTE. Um usuário PAGANTE com sessão válida
  // que desse F5 bem nessa janela via a tela de cadastro/login como se nunca
  // tivesse tido conta — sem nenhum aviso de "servidor reiniciando". Agora
  // tenta até 3x (mesmo padrão do v227b) ANTES de desistir e mostrar a
  // landing — uma resposta de verdade dizendo "não logado" não é retentada.
  let d=null;
  for(let _t=0;_t<3;_t++){
    try{
      const r=await fetch("/api/status",{credentials:"include"});
      d=await jsonSafe(r);
      break;
    }catch(e){
      d=null;
      if(_t<2)await new Promise(res=>setTimeout(res,400+_t*500));
    }
  }
  if(_land)_land.style.visibility="";
  if(!d){showLanding();return;}
  try{
    if(d.connected){
      applyStatus(d);
      // 🌐 v149c (dono, 20/08: "tira aquele negócio de qual servidor você
      // está, agora só tem 1 server!") — os selos "Servidor N" do drawer e
      // do perfil foram removidos junto com a era multi-servidor.
      // v55 — MODO SÓ-ENVIO (Servidor 3): este servidor só pede o escopo de
      // ENVIAR do Gmail — não lê caixa de entrada de ninguém. A aba Respostas
      // (e todo atalho pra ela) some, e se ela estiver aberta, volta pra Home.
      if(d.sendOnly){
        U.sendOnly=true;
        try{
          document.querySelectorAll("[onclick*=\"sv('respostas')\"]").forEach(el=>{el.style.display='none';});
          if(typeof curView!=="undefined"&&curView==="respostas")sv("home");
        }catch(e){}
      }
      UPROFILES=d.profiles||[];if(U)U.profiles=UPROFILES;
      // v185 LOTE 3: `estado` passou a viajar no /api/status (o cadastro v175 já
      // obriga o campo) — é o que deixa o passo 2 da compra confirmar os dados
      // em vez de pedir tudo de novo.
      CFG={name:d.name||"",country:d.country||"Brazil",phone:d.phone||"",whatsapp:d.whatsapp||"",city:d.city||"",estado:d.estado||"",subject:d.settings?.subject||"",body:d.settings?.body||""};
      DOCS=d.cvs||[];
      // Só redefine activeResIdx se ainda não foi definido (evita sobrescrever seleção do usuário)
      if(activeResIdx===null) activeResIdx=DOCS.filter(c=>(c.cvType||"resume")==="resume").slice(-1)[0]?.idx||null;
      showApp();syncData();checkAdminMsg();_loadSentIds();
      try{if(sessionStorage.getItem("h2bGoCurso")==="1"){sessionStorage.removeItem("h2bGoCurso");setTimeout(()=>sv("curso"),500);}}catch(e){}
      // Verificar se veio do add-sender (admin) e ir para aba admin
      const _senderAdded=sessionStorage.getItem("senderAdded");
      if(_senderAdded){sessionStorage.removeItem("senderAdded");setTimeout(()=>{sv("profile");switchProfileTab("admin");toast("Gmail "+_senderAdded+" conectado ✓","g");},400);}
      const _senderReauthed=sessionStorage.getItem("senderReauthed");
      if(_senderReauthed){sessionStorage.removeItem("senderReauthed");setTimeout(()=>{sv("profile");switchProfileTab("admin");toast("Gmail "+_senderReauthed+" reconectado e reativado ✓","g");},400);}
      // Erro que voltou por ?err= com o usuário LOGADO (ex.: falha ao conectar
      // Gmail Extra) — mostra com destaque e leva pra tela certa. Antes o erro
      // ia parar num elemento da tela de login que o logado nunca vê.
      if(window._pendingErrMsg){
        const _pe=window._pendingErrMsg; window._pendingErrMsg=null;
        const _isSender=/gmail|email|sender|limite de \d+ e?-?mails/i.test(_pe);
        setTimeout(()=>{
          if(window._pendingTab){sv(window._pendingTab);window._pendingTab=null;}
          else if(_isSender){sv("profile");}
          toast("⚠️ "+_pe,"r",9000);
          try{alert("⚠️ "+_pe);}catch(e){}
        },600);
      }
      // 🔒 v172: voltou de /oauth/connect-send com sucesso — devolve a pessoa
      // pra aba de onde ela tentou enviar, já pronta pra mandar candidaturas.
      if(window._pendingGmailConnected){
        window._pendingGmailConnected=false;
        const _pt=window._pendingTab;window._pendingTab=null;
        const _ar=window._pendingAutoRetomado===true;window._pendingAutoRetomado=false;
        setTimeout(()=>{
          if(_pt)sv(_pt);
          toast(_ar
            ?"✅ Gmail conectado — seu envio automático voltou sozinho, de onde parou."
            :"✅ Gmail conectado — já pode enviar candidaturas!","g",_ar?9000:6000);
        },600);
      }
      // Apply language AFTER showApp so all elements exist
      setTimeout(applyLang, 100);
    }else{showLanding();}
  }catch(e){console.warn("[boot]",e);showLanding();}
}
function showLanding(){const ld=g("#landing");ld.style.visibility="";ld.style.display="flex";g("#app").style.display="none";const sf=g("#site-footer");if(sf)sf.style.display="flex";try{maybeShowServerSelect();}catch(e){}}

// ═══════════════════════════════════════════
//  ENTRADA NA LANDING (v157: era de 1 servidor só — o seletor de servidores,
//  os cards de bloqueio "conta em outro servidor"/"lotado" e o atalho
//  multi-servidor do admin foram REMOVIDOS; sobrou só o realce do CTA)
// ═══════════════════════════════════════════
function maybeShowServerSelect(){
  // Link antigo com ?entrar=1: NÃO abre o login sozinho (v949) — a landing
  // SEMPRE aparece; só rola até o botão de entrada e o destaca.
  try{
    const ps=new URLSearchParams(location.search);
    // 🔗 v172j (auditoria 12/09/2026): as páginas públicas de SEO
    // (/h2bapply-funciona, /h2b-e-golpe, /vagas-h2b-*) mandavam o botão
    // "Criar conta grátis" pra /oauth/google — rota que não existe desde o
    // v172c (404 seco pra quem chegava do Google). Agora apontam pra
    // /?cadastro=1: a landing aparece normalmente por trás e o card de
    // cadastro já abre no passo certo — a pessoa acabou de CLICAR em
    // "criar conta", fazer ela clicar de novo é fricção pura.
    if(ps.get("cadastro")==="1"){
      try{history.replaceState({},"","/");}catch(e){}
      setTimeout(()=>{try{openAuthGate("signup","signup");}catch(e){}},300);
      return;
    }
    if(ps.get("entrar")==="1"){
      try{sessionStorage.setItem("h2bSrvSeen","1");}catch(e){}
      try{history.replaceState({},"","/");}catch(e){}
      setTimeout(()=>{try{_pulseLandingCTA();}catch(e){}},600);
      return;
    }
  }catch(e){}
  // v949 (ordem do dono): visitante deslogado VÊ A LANDING PAGE.
  // Nada de card de login automático por cima — a pessoa conhece o produto
  // e clica ELA MESMA em "Entrar" ou "Criar conta" quando quiser.
}
// Destaca o botão principal de entrada da landing (usado no ?entrar=1)
function _pulseLandingCTA(){
  const btn=document.querySelector(".ln-cta-btn");
  if(!btn) return;
  btn.scrollIntoView({behavior:"smooth",block:"center"});
  btn.style.transition="box-shadow .3s";
  let n=0;const iv=setInterval(()=>{
    btn.style.boxShadow=(n%2===0)?"0 0 0 6px rgba(59,130,246,.45),0 16px 50px rgba(59,130,246,.5)":"";
    if(++n>=6){clearInterval(iv);btn.style.boxShadow="";}
  },450);
}
// ═══════════════════════════════════════════
//  CARD DE ENTRADA (auth gate) — Login / Criar conta por cima da landing
// ═══════════════════════════════════════════
let _agIntent="login",_agUser="",_agBusy=false;
// 📧 v175: estado da verificação de e-mail no cadastro + recuperação de senha
let _agEmailToken="",_agEmailOk=false,_agEmailSentTo="",_agResendUntil=0,_agCodeUntil=0,_agResendTimer=null,_agRecId="",_agRecDestino="",_agRecMsg="";
function openAuthGate(step,intent){
  const ov=g("#auth-gate"); if(!ov) return;
  // FIX mobile: o gate precisa ser filho direto do <body> — dentro do #landing
  // o position:fixed quebra em alguns navegadores e o card não cobre a tela.
  if(ov.parentElement!==document.body)document.body.appendChild(ov);
  ov.classList.add("open");
  document.documentElement.classList.add("ag-lock"); // trava a rolagem da página atrás
  if(intent){_agIntent=intent;gaEvent(intent==="signup"?"sign_up_intent":"login_intent",{method:"password"});}
  agRender(step||"choice");
}
// 🚨 v237 (achado de auditoria — Alta): #auth-gate não tinha NENHUM jeito de
// fechar (sem botão X, sem clique-fora, sem Escape) — quem abria o card e
// mudava de ideia (queria só ver preços/FAQ antes) ficava preso na tela até
// dar F5 ou sair do site. agBack() só alternava de tela pra "choice", nunca
// fechava o overlay.
function closeAuthGate(){
  const ov=g("#auth-gate"); if(!ov) return;
  ov.classList.remove("open");
  document.documentElement.classList.remove("ag-lock");
}
function agBack(){ agRender("choice"); }
function agRender(step,data){
  const body=g("#ag-body"),back=g("#ag-back"); if(!body) return;
  if(back)back.style.display=step==="choice"?"none":"flex";
  if(step==="choice"){
    body.innerHTML=`
      <div class="ag-title">Bem-vindo(a)! 👋</div>
      <div class="ag-sub">Candidate-se automaticamente a centenas de vagas H-2B e H-2A nos Estados Unidos.</div>
      <button class="ag-btn verde" onclick="_agIntent='signup';agRender('signup')"><i class="ti ti-user-plus"></i> Criar conta grátis</button>
      <button class="ag-btn fantasma" onclick="_agIntent='login';agRender('login')"><i class="ti ti-login"></i> Já tenho conta — Entrar</button>`;
    return;
  }
  // 🔒 ordem do dono, 12/09/2026: login/cadastro viraram usuário+senha —
  // zero ligação com Google na landing (login normal nunca fez sentido
  // consumir 1 das 100 vagas de teste do OAuth só pra "olhar o site").
  if(step==="login"){
    let _savedUser=""; try{ _savedUser=localStorage.getItem("h2bLastUser")||""; }catch(e){}
    if(!_agUser && _savedUser) _agUser=_savedUser;
    body.innerHTML=`
      <div class="ag-title">Entrar na sua conta</div>
      <div class="ag-sub">Digite seu nome de usuário (ou o e-mail cadastrado) e a senha.</div>
      <label class="ag-lbl" for="ag-l-user">Nome de usuário ou e-mail</label>
      <input class="ag-input" id="ag-l-user" type="text" inputmode="email" autocapitalize="off" autocomplete="username" placeholder="Nome de usuário ou e-mail" value="${esc(_agUser)}" onkeydown="if(event.key==='Enter'){const p=g('#ag-l-pass');if(p)p.focus();}">
      <label class="ag-lbl" for="ag-l-pass">Senha</label>
      <input class="ag-input" id="ag-l-pass" type="password" autocomplete="current-password" placeholder="Senha" onkeydown="if(event.key==='Enter')agSubmitLogin()">
      <div style="text-align:right;margin:-6px 0 10px"><button type="button" class="ag-link" onclick="agIrRecuperar()">Esqueci minha senha</button></div>
      <div class="ag-err" id="ag-err"></div>
      <button class="ag-btn primario" id="ag-submit" onclick="agSubmitLogin()">Entrar <i class="ti ti-arrow-right"></i></button>
      <button class="ag-btn fantasma" onclick="_agIntent='signup';agRender('signup')"><i class="ti ti-user-plus"></i> Não tenho conta — Criar agora</button>`;
    setTimeout(()=>{const i=g(_agUser?"#ag-l-pass":"#ag-l-user");if(i)i.focus();},150);
    return;
  }
  // 🔑 v175 (ordem do dono, 13/09/2026): recuperar a senha pelo e-mail
  // cadastrado — código de 6 dígitos (5 min) → nova senha.
  if(step==="recuperar"){
    const fase=(data&&data.fase)||"email";
    // 🆘 v965: "falar com o suporte" SEMPRE à mão nas 2 telas — quem perdeu o
    // acesso ao e-mail do cadastro (ou tem conta de antes do e-mail existir) não
    // tem como receber código; o admin destrava pelo 🔑 em Usuários.
    if(fase==="email"){
      body.innerHTML=`
      <div class="ag-title">Recuperar senha</div>
      <div class="ag-sub">Digite o seu <strong style="color:#fff">nome de usuário</strong> ou o <strong style="color:#fff">e-mail que você cadastrou</strong>. Vamos mandar um código de 6 dígitos pro e-mail da conta (vale 5 minutos).</div>
      <label class="ag-lbl" for="ag-r-email">Nome de usuário ou e-mail</label>
      <input class="ag-input" id="ag-r-email" type="text" inputmode="email" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="username" placeholder="usuário ou seunome@gmail.com" value="${esc(_agRecId)}" onkeydown="if(event.key==='Enter')agRecEnviar()">
      <div class="ag-err" id="ag-err"></div>
      <button class="ag-btn primario" id="ag-submit" onclick="agRecEnviar()">Enviar código <i class="ti ti-send"></i></button>
      <button class="ag-btn fantasma" onclick="agRender('login')"><i class="ti ti-arrow-left"></i> Voltar pro login</button>
      ${_agSuporteBtn()}`;
      setTimeout(()=>{const i=g("#ag-r-email");if(i)i.focus();},150);
    } else {
      body.innerHTML=`
      <div class="ag-title">Digite o código</div>
      <div class="ag-sub">${_agRecMsg?esc(_agRecMsg):`Enviamos um código de 6 dígitos para ${_agRecDestino?`<strong style="color:#fff">${esc(_agRecDestino)}</strong>`:"o e-mail cadastrado na sua conta"}. Vale 5 minutos — olhe também Spam e Promoções.`} <b style="color:#fcd34d">Não é o seu e-mail?</b> Fale com o suporte abaixo.</div>
      <label class="ag-lbl" for="ag-r-code">Código de 6 dígitos</label>
      <input class="ag-input ag-code" id="ag-r-code" type="text" inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="one-time-code" oninput="this.value=this.value.replace(/\\D/g,'').slice(0,6)">
      <label class="ag-lbl" for="ag-r-pass">Nova senha</label>
      <input class="ag-input" id="ag-r-pass" type="password" autocomplete="new-password" placeholder="Mínimo 8 caracteres" onkeydown="if(event.key==='Enter'){const p=g('#ag-r-pass2');if(p)p.focus();}">
      <label class="ag-lbl" for="ag-r-pass2">Repita a nova senha</label>
      <input class="ag-input" id="ag-r-pass2" type="password" autocomplete="new-password" placeholder="Digite a mesma senha de novo" onkeydown="if(event.key==='Enter')agRecRedefinir()">
      <div class="ag-err" id="ag-err"></div>
      <button class="ag-btn verde" id="ag-submit" onclick="agRecRedefinir()">Redefinir senha <i class="ti ti-check"></i></button>
      <button type="button" class="ag-link" onclick="agRender('recuperar')">Não chegou? Enviar de novo</button>
      ${_agSuporteBtn()}`;
      setTimeout(()=>{const i=g("#ag-r-code");if(i)i.focus();},150);
    }
    return;
  }
  // 📝 v175 (ordem do dono, 13/09/2026): cadastro COMPLETO e obrigatório, 1
  // só WhatsApp, e-mail Gmail confirmado por código ANTES de concluir.
  if(step==="signup"){
    _agEmailToken="";_agEmailOk=false;_agEmailSentTo="";clearTimeout(_agResendTimer);
    body.innerHTML=`
      <div class="ag-title">Criar conta grátis</div>
      <div class="ag-sub">Sem cartão e leva 1 minuto: seu nome, onde você mora, WhatsApp, Gmail com código de confirmação, usuário e senha. O resto você completa depois, no seu perfil.</div>
      <div class="ag-grid2">
        <div><label class="ag-lbl" for="ag-s-nome">Nome <b>*</b></label><input class="ag-input" id="ag-s-nome" type="text" placeholder="Seu nome" autocomplete="given-name"></div>
        <div><label class="ag-lbl" for="ag-s-sobrenome">Sobrenome <b>*</b></label><input class="ag-input" id="ag-s-sobrenome" type="text" placeholder="Sobrenome" autocomplete="family-name"></div>
      </div>
      <div class="ag-grid2">
        <div><label class="ag-lbl" for="ag-s-cidade">Cidade <b>*</b></label><input class="ag-input" id="ag-s-cidade" type="text" placeholder="Sua cidade" autocomplete="address-level2"></div>
        <div><label class="ag-lbl" for="ag-s-estado">Estado <b>*</b></label><input class="ag-input" id="ag-s-estado" type="text" placeholder="Ex.: SP" autocomplete="address-level1"></div>
      </div>
      <label class="ag-lbl" for="ag-s-pais">País <b>*</b></label>
      <input class="ag-input" id="ag-s-pais" type="text" placeholder="País" autocomplete="country-name" value="Brasil">
      <label class="ag-lbl" for="ag-s-whats">WhatsApp com DDD <b>*</b></label>
      <input class="ag-input" id="ag-s-whats" type="tel" inputmode="tel" placeholder="Ex.: 11999999999" autocomplete="tel">
      <div class="ag-hint">Só números, com DDD (e DDI se não for do Brasil). É por ele que o suporte fala com você.</div>
      <div class="ag-box">
        <label class="ag-lbl" for="ag-s-email">Seu Gmail <b>*</b></label>
        <div class="ag-row" id="ag-s-email-row">
          <input class="ag-input" id="ag-s-email" type="email" inputmode="email" autocapitalize="off" placeholder="seunome@gmail.com" autocomplete="email" oninput="agEmailChanged()" onblur="agEmailBlur()">
          <button type="button" class="ag-btn-sm" id="ag-s-email-btn" onclick="agEnviarCodigo()">Enviar verificação</button>
        </div>
        <div class="ag-hint" id="ag-s-email-msg" style="display:none;margin:6px 0 0"></div>
        <div class="ag-hint" id="ag-s-email-hint" style="margin:0">Vamos mandar um código de 6 dígitos pra esse e-mail. <strong style="color:#fcd34d">Atenção:</strong> esse mesmo Gmail vai ser o que envia suas candidaturas (manual e automático) — use o seu de verdade.</div>
        <div id="ag-s-code-box" style="display:none;margin-top:10px">
          <div class="ag-hint" id="ag-s-code-msg" style="margin:0 0 8px;color:#6ee7b7;font-weight:700"></div>
          <div class="ag-row" style="margin-bottom:6px">
            <input class="ag-input ag-code" id="ag-s-code" type="text" inputmode="numeric" maxlength="6" placeholder="000000" autocomplete="one-time-code" oninput="this.value=this.value.replace(/\\D/g,'').slice(0,6)" onkeydown="if(event.key==='Enter')agConfirmarCodigo()">
            <button type="button" class="ag-btn-sm" id="ag-s-code-btn" onclick="agConfirmarCodigo()">Confirmar</button>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <span class="ag-hint" id="ag-s-code-timer" style="margin:0"></span>
            <button type="button" class="ag-link" id="ag-s-resend" onclick="agEnviarCodigo()" disabled>Reenviar código</button>
          </div>
          <div style="margin-top:8px"><button type="button" class="ag-link" onclick="agTrocarEmail()">✏️ Digitei o e-mail errado — corrigir</button></div>
        </div>
        <div class="ag-ok" id="ag-s-email-ok" style="display:none;margin:10px 0 0"><span class="ag-ok-ico">✔</span><span><span id="ag-s-email-ok-txt">E-mail confirmado!</span><small id="ag-s-email-ok-mail"></small></span><button type="button" class="ag-link" style="margin-left:auto" onclick="agTrocarEmail()">Trocar</button></div>
      </div>
      <div style="height:1px;background:rgba(255,255,255,.12);margin:4px 0 12px"></div>
      <label class="ag-lbl" for="ag-s-user">Nome de usuário <b>*</b></label>
      <input class="ag-input" id="ag-s-user" type="text" autocapitalize="off" placeholder="Ex.: joaosilva (sem espaço, sem @)" autocomplete="username" oninput="agUserChanged()" onblur="agUserCheck()" onkeydown="if(event.key==='Enter'){const p=g('#ag-s-pass');if(p)p.focus();}">
      <div class="ag-hint" id="ag-s-user-msg" style="display:none;margin:4px 0 0"></div>
      <label class="ag-lbl" for="ag-s-pass">Senha <b>*</b></label>
      <input class="ag-input" id="ag-s-pass" type="password" placeholder="Mínimo 8 caracteres (pode ser só números)" autocomplete="new-password" onkeydown="if(event.key==='Enter'){const p=g('#ag-s-pass2');if(p)p.focus();}">
      <label class="ag-lbl" for="ag-s-pass2">Repita a senha <b>*</b></label>
      <input class="ag-input" id="ag-s-pass2" type="password" placeholder="Digite a mesma senha de novo" autocomplete="new-password" oninput="agPassCheck()" onkeydown="if(event.key==='Enter')agSubmitSignup()">
      <div class="ag-hint" id="ag-s-pass-msg" style="display:none;margin:4px 0 0"></div>
      <div class="ag-err" id="ag-err"></div>
      <button class="ag-btn verde" id="ag-submit" onclick="agSubmitSignup()">Criar minha conta <i class="ti ti-arrow-right"></i></button>
      <button class="ag-btn fantasma" onclick="_agIntent='login';agRender('login')"><i class="ti ti-login"></i> Já tenho conta — Entrar</button>`;
    setTimeout(()=>{const i=g("#ag-s-nome");if(i)i.focus();},150);
    return;
  }
}
// ── 📧 v175: verificação do e-mail no cadastro ────────────────────────────
// 📮 MESMA análise do servidor (_analisaGmail em server.js — um teste confere que as duas dão o mesmo resultado): diz O QUE a pessoa errou
// no e-mail, em vez de só "inválido". Gmail real: 6–30 caracteres, só letras/números/pontos (ponto não no começo/fim/duplo); "+tag" vale.
const _AG_TYPOS_GMAIL=new Set(["gmial.com","gmai.com","gmal.com","gmail.co","gmail.con","gmail.cm","gmail.om","gmaill.com","gamil.com","gnail.com","gmail.com.br","gmailcom","gmeil.com","gmail.comm","gmail.coom","gmaul.com","gimail.com","hmail.com","gmail.vom","gmail.xom","gmail.cim","gmil.com","gemail.com","gmail.ccom","gmail.copm"]);
function _agAnalisaGmail(raw){
  const e=String(raw||"").trim().toLowerCase();
  if(!e)return{ok:false,codigo:"vazio",motivo:"Digite o seu Gmail."};
  if(/\s/.test(e))return{ok:false,codigo:"espaco",motivo:"O e-mail não pode ter espaço. Confira o que você digitou."};
  const p=e.split("@");
  if(p.length<2)return{ok:false,codigo:"formato",motivo:"Faltou o @ no e-mail (ex.: seunome@gmail.com)."};
  if(p.length>2||!p[0]||!p[1])return{ok:false,codigo:"formato",motivo:"Esse e-mail está com o formato errado (ex.: seunome@gmail.com)."};
  const loc=p[0],dom=p[1];
  if(dom!=="gmail.com"&&dom!=="googlemail.com"){
    if(_AG_TYPOS_GMAIL.has(dom))return{ok:false,codigo:"typo",sugestao:loc+"@gmail.com",motivo:"“@"+dom+"” parece erro de digitação. Você quis dizer "+loc+"@gmail.com?"};
    return{ok:false,codigo:"dominio",motivo:"O H2BApply só aceita Gmail (…@gmail.com) e você digitou @"+dom.slice(0,40)+". É pelo Gmail que o site envia suas candidaturas — se ainda não tem um, crie grátis em gmail.com."};
  }
  const base=loc.split("+")[0];
  if(base.length<6||base.length>30)return{ok:false,codigo:"tamanho",motivo:"Esse Gmail não existe: o Gmail tem de 6 a 30 caracteres antes do @. Confira se digitou certo."};
  if(!/^[a-z0-9.]+$/.test(base))return{ok:false,codigo:"caracteres",motivo:"Esse Gmail não existe: o Gmail só aceita letras, números e pontos (sem _ , - ou acentos). Confira se digitou certo."};
  if(base.startsWith(".")||base.endsWith(".")||base.includes(".."))return{ok:false,codigo:"pontos",motivo:"Esse Gmail não existe: o ponto não pode ficar no começo, no fim nem aparecer dois seguidos. Confira se digitou certo."};
  return{ok:true,email:e};
}
// mensagem de campo (verde = ok, vermelho = erro, âmbar = dica) sob o input
function _agCampoMsg(id,txt,tipo,acaoTxt,acaoFn){
  const el=g("#"+id);if(!el)return;
  if(!txt){el.style.display="none";el.textContent="";return;}
  el.style.display="block";el.style.color=tipo==="ok"?"#6ee7b7":tipo==="dica"?"#fcd34d":"#fca5a5";
  el.textContent=txt;
  if(acaoTxt&&acaoFn){const b=document.createElement("button");b.type="button";b.className="ag-link";b.style.marginLeft="8px";b.textContent=acaoTxt;b.onclick=acaoFn;el.appendChild(b);}
}
function _agMarcaCampo(sel,erro){const e=g(sel);if(e)e.style.borderColor=erro?"#f87171":"";}
function agEmailBlur(){
  const inp=g("#ag-s-email");if(!inp||inp.readOnly)return;const v=inp.value.trim();
  if(!v){_agCampoMsg("ag-s-email-msg","");_agMarcaCampo("#ag-s-email",false);return;}
  const a=_agAnalisaGmail(v);
  _agMarcaCampo("#ag-s-email",!a.ok);
  if(a.ok)_agCampoMsg("ag-s-email-msg","Gmail com formato válido ✔ — toque em “Enviar verificação” pra receber o código.","ok");
  else _agCampoMsg("ag-s-email-msg",a.motivo,"erro",a.sugestao?"Usar "+a.sugestao:"",a.sugestao?()=>{inp.value=a.sugestao;agEmailBlur();}:null);
}
let _agUserTimer=null,_agUserOk=null;
function agUserChanged(){_agUserOk=null;_agMarcaCampo("#ag-s-user",false);_agCampoMsg("ag-s-user-msg","");clearTimeout(_agUserTimer);_agUserTimer=setTimeout(agUserCheck,700);}
async function agUserCheck(){
  clearTimeout(_agUserTimer);
  const v=(g("#ag-s-user")?.value||"").trim().toLowerCase();if(!v)return;
  try{
    const r=await fetch("/api/cadastro/usuario-disponivel?u="+encodeURIComponent(v),{credentials:"include"});
    if(!r.ok)return; // checagem é só conforto: o servidor confere de novo ao criar a conta
    const d=await r.json();if((g("#ag-s-user")?.value||"").trim().toLowerCase()!==v)return;
    _agUserOk=!!d.disponivel;_agMarcaCampo("#ag-s-user",!d.disponivel);_agCampoMsg("ag-s-user-msg",d.msg||"",d.disponivel?"ok":"erro");
  }catch(e){}
}
function agPassCheck(){
  const a=(g("#ag-s-pass")?.value||""),b=(g("#ag-s-pass2")?.value||"");if(!b){_agCampoMsg("ag-s-pass-msg","");return;}
  if(a!==b){_agMarcaCampo("#ag-s-pass2",true);_agCampoMsg("ag-s-pass-msg","As duas senhas ainda não são iguais.","erro");}
  else{_agMarcaCampo("#ag-s-pass2",false);_agCampoMsg("ag-s-pass-msg","As senhas conferem ✔","ok");}
}
// O servidor devolve `campo` no erro: destaca e foca o campo certo do cadastro/login/recuperação
function _agFocaCampo(campo,mapa){const sel=(mapa||{})[campo];if(!sel)return;const e=g(sel);if(e){_agMarcaCampo(sel,true);try{e.focus();e.scrollIntoView({block:"center",behavior:"smooth"});}catch(x){}}}
// 🐛 v225 (achado do dono, teste ao vivo logo depois de um deploy): durante
// o restart do servidor no Render, a API pode responder com a página de
// erro HTML do proxy em vez de JSON — `r.json()` cru lançava "Unexpected
// token '<', '<!DOCTYPE'... is not valid JSON" e esse erro técnico
// aparecia direto pro usuário. Função ÚNICA usada por TODA leitura de
// resposta do portão de autenticação (login/cadastro/recuperação de
// senha): distingue "a resposta nem é JSON de verdade" (deploy/restart —
// mensagem amigável e honesta) de "JSON de erro normal do servidor" (ex.:
// senha errada, código inválido — segue pro `d.error` de sempre).
async function _agReadJson(r){
  try{ return await r.json(); }
  catch(e){ throw new Error("O servidor está reiniciando (isso acontece logo depois de um deploy) — espere alguns segundos e tente de novo."); }
}
function agEmailChanged(){
  // trocou o e-mail depois de confirmar → a confirmação some (o token era daquele e-mail)
  const v=(g("#ag-s-email")?.value||"").trim().toLowerCase();
  if(_agEmailOk&&v!==_agEmailSentTo)agTrocarEmail(false);
}
async function agEnviarCodigo(){
  const inp=g("#ag-s-email"),btn=g("#ag-s-email-btn"),err=g("#ag-err"),hint=g("#ag-s-email-hint"),rs=g("#ag-s-resend");
  const email=(inp?inp.value:"").trim().toLowerCase();
  const showErr=m=>{if(err){err.style.display="block";err.textContent=m;}};
  if(err)err.style.display="none";
  const _an=_agAnalisaGmail(email);
  if(!_an.ok){agEmailBlur();showErr("⚠️ "+_an.motivo);_agMarcaCampo("#ag-s-email",true);if(inp)inp.focus();return;}
  _agMarcaCampo("#ag-s-email",false);_agCampoMsg("ag-s-email-msg","");
  if(btn){btn.disabled=true;btn.textContent="Enviando…";}
  if(rs)rs.disabled=true;
  try{
    const r=await fetch("/api/email/enviar-codigo",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({email})});
    const d=await _agReadJson(r);
    if(!r.ok){const er=new Error(d.error||"Não foi possível enviar o código agora.");er.status=r.status;er.sugestao=d.sugestao||null;throw er;}
    _agEmailSentTo=email;
    // 🔐 v176 (dono, 13/09/2026): e-mail de admin — o servidor já devolve o
    // token confirmado, sem código nenhum pra digitar (ver server.js
    // /api/email/enviar-codigo). Pula reto pro estado "e-mail confirmado",
    // deixando claro que a confirmação foi automática (nunca esconder).
    if(d.autoVerificado){
      _agEmailToken=d.token||"";_agEmailOk=true;clearTimeout(_agResendTimer);
      const box2=g("#ag-s-code-box");if(box2)box2.style.display="none";
      const row2=g("#ag-s-email-row");if(row2)row2.style.display="none";
      const ok2=g("#ag-s-email-ok");if(ok2)ok2.style.display="flex";
      const okt2=g("#ag-s-email-ok-txt");if(okt2)okt2.textContent="🔐 E-mail de administrador reconhecido — confirmado automaticamente!";
      const okm2=g("#ag-s-email-ok-mail");if(okm2)okm2.textContent=email;
      gaEvent("email_verified",{method:"admin_auto"});
      const uu=g("#ag-s-user");if(uu)uu.focus();
      return;
    }
    const box=g("#ag-s-code-box");if(box)box.style.display="block";
    const msg=g("#ag-s-code-msg");if(msg)msg.textContent="📩 Enviamos o código para "+email+". Confira se esse é o seu e-mail — se não for, corrija abaixo. Digite o código de 6 dígitos (olhe também Spam e Promoções).";
    if(hint)hint.style.display="none";
    if(inp)inp.readOnly=true;
    if(btn)btn.textContent="Enviado ✓";
    _agResendUntil=Date.now()+(d.reenvioEm||60)*1000;_agCodeUntil=Date.now()+(d.expiraEm||300)*1000;
    _agResendTick();
    const c=g("#ag-s-code");if(c){c.value="";c.focus();}
    gaEvent("email_code_sent",{});
  }catch(e){
    showErr("⚠️ "+e.message);
    if(e.sugestao)_agCampoMsg("ag-s-email-msg","Sugestão: "+e.sugestao,"dica","Usar este",()=>{if(inp){inp.value=e.sugestao;agEmailBlur();}});
    // 🔑 v965: "já existe conta com esse e-mail" era beco sem saída pra quem perdeu o acesso e tentou criar
    // outra — agora o próprio aviso traz os 2 caminhos (recuperar a senha / entrar com este e-mail).
    if(e.status===409&&err)err.innerHTML=`${esc("⚠️ "+e.message)}<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px"><button type="button" class="ag-link" onclick="agJaTemConta('rec')">Recuperar meu acesso</button><button type="button" class="ag-link" onclick="agJaTemConta('login')">Entrar com este e-mail</button></div>`;
    if(btn){btn.disabled=false;btn.textContent="Enviar verificação";}
    if(rs)rs.disabled=false;
  }
}
function agJaTemConta(modo){
  const em=(g("#ag-s-email")?.value||"").trim().toLowerCase();
  if(modo==="rec"){_agRecId=em;agRender("recuperar");}
  else{_agUser=em;agRender("login");}
}
function _agResendTick(){
  clearTimeout(_agResendTimer);
  const rs=g("#ag-s-resend"),tm=g("#ag-s-code-timer");if(!rs&&!tm)return;
  const now=Date.now();
  const rest=Math.max(0,Math.ceil((_agResendUntil-now)/1000));
  const val=Math.max(0,Math.ceil((_agCodeUntil-now)/1000));
  if(rs){rs.disabled=rest>0;rs.textContent=rest>0?"Reenviar código em "+rest+"s":"Reenviar código";}
  if(tm)tm.textContent=val>0?"⏱️ O código vale por "+Math.floor(val/60)+":"+String(val%60).padStart(2,"0"):"⏱️ O código expirou — peça um novo.";
  if((rest>0||val>0)&&!_agEmailOk)_agResendTimer=setTimeout(_agResendTick,1000);
}
async function agConfirmarCodigo(){
  const c=g("#ag-s-code"),btn=g("#ag-s-code-btn"),err=g("#ag-err");
  const codigo=(c?c.value:"").replace(/\D/g,"");
  const showErr=m=>{if(err){err.style.display="block";err.textContent=m;}};
  if(err)err.style.display="none";
  if(codigo.length!==6){showErr("⚠️ Digite os 6 dígitos do código que chegou no seu e-mail.");if(c)c.focus();return;}
  if(btn){btn.disabled=true;btn.textContent="Conferindo…";}
  try{
    const r=await fetch("/api/email/confirmar",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:_agEmailSentTo,codigo})});
    const d=await _agReadJson(r);
    if(!r.ok)throw new Error(d.error||"Código inválido.");
    _agEmailToken=d.token||"";_agEmailOk=true;clearTimeout(_agResendTimer);
    const box=g("#ag-s-code-box");if(box)box.style.display="none";
    const row=g("#ag-s-email-row");if(row)row.style.display="none";
    const ok=g("#ag-s-email-ok");if(ok)ok.style.display="flex";
    const okt=g("#ag-s-email-ok-txt");if(okt)okt.textContent="E-mail confirmado!";
    const okm=g("#ag-s-email-ok-mail");if(okm)okm.textContent=_agEmailSentTo;
    gaEvent("email_verified",{method:"code"});
    const u=g("#ag-s-user");if(u)u.focus();
  }catch(e){
    showErr("⚠️ "+e.message);
    if(btn){btn.disabled=false;btn.textContent="Confirmar";}
    if(c)c.select();
  }
}
function agTrocarEmail(limpar){
  _agEmailOk=false;_agEmailToken="";_agEmailSentTo="";clearTimeout(_agResendTimer);
  const ok=g("#ag-s-email-ok");if(ok)ok.style.display="none";
  const row=g("#ag-s-email-row");if(row)row.style.display="flex";
  const inp=g("#ag-s-email");if(inp){inp.readOnly=false;if(limpar!==false){inp.value="";inp.focus();}}
  const btn=g("#ag-s-email-btn");if(btn){btn.disabled=false;btn.textContent="Enviar verificação";}
  const hint=g("#ag-s-email-hint");if(hint)hint.style.display="";
  const box=g("#ag-s-code-box");if(box)box.style.display="none";
}
// 🆘 v965: botão "falar com o suporte" das telas de recuperação — HTML fixo e a
// URL do WhatsApp passa por esc() (registrada no SAFE_FNS do check-xss-guard).
function _agSuporteBtn(){return`<a class="ag-btn fantasma" href="${esc(WA_SUPORTE)}" target="_blank" rel="noopener noreferrer" style="text-decoration:none;justify-content:center"><i class="ti ti-brand-whatsapp"></i> Não consigo — falar com o suporte</a>`;}
// 🔑 v965: o campo aceita USUÁRIO ou E-MAIL (o servidor resolve a conta —
// _findUserByLogin); antes exigia "@" e barrava quem só lembrava o usuário.
function agIrRecuperar(){
  const v=(g("#ag-l-user")?.value||"").trim();
  if(v)_agRecId=v;
  agRender("recuperar");
}
async function agRecEnviar(){
  const inp=g("#ag-r-email"),btn=g("#ag-submit"),err=g("#ag-err");
  const ident=(inp?inp.value:"").trim().toLowerCase().replace(/\s+/g,"").replace(/^@+(?=[^@]+$)/,"");
  const showErr=m=>{if(err){err.style.display="block";err.textContent=m;}};
  if(err)err.style.display="none";
  _agMarcaCampo("#ag-r-email",false);
  if(ident.length<3){showErr("⚠️ Digite o seu nome de usuário ou o e-mail que você cadastrou.");_agMarcaCampo("#ag-r-email",true);return;}
  _agRecId=ident;
  if(btn){btn.disabled=true;btn.innerHTML='<span class="spin"></span> Enviando…';}
  try{
    const r=await fetch("/api/senha/enviar-codigo",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({identificador:ident})});
    const d=await _agReadJson(r);
    if(!r.ok){const er=new Error(d.error||"Não foi possível enviar o código agora.");er.motivo=d.motivo||"";er.suporte=!!d.suporte;er.sugestao=d.sugestao||null;throw er;}
    // 🔎 (ordem do dono, 01/12/2026) a tela do código mostra PRA ONDE foi (e-mail mascarado) — quem cadastrou o e-mail errado percebe na hora.
    // Pedir de novo rápido demais (cooldown) leva pra mesma tela dizendo que o código já foi mandado (v237q: nunca fingir envio novo).
    _agRecDestino=d.destino||"";_agRecMsg=d.cooldown&&d.msg?d.msg:"";
    agRender("recuperar",{fase:"codigo"});
  }catch(e){
    showErr("⚠️ "+e.message);
    if(btn){btn.disabled=false;btn.innerHTML='Enviar código <i class="ti ti-send"></i>';}
    // cada erro já indica o próximo passo: conta que não existe → criar conta / sem e-mail ou falha de envio → suporte
    if(err&&e.motivo){
      _agMarcaCampo("#ag-r-email",["conta_inexistente","vazio","typo","formato","espaco"].includes(e.motivo));
      const row=document.createElement("div");row.style.cssText="display:flex;gap:12px;flex-wrap:wrap;margin-top:8px";
      const add=(t,fn)=>{const b=document.createElement("button");b.type="button";b.className="ag-link";b.textContent=t;b.onclick=fn;row.appendChild(b);};
      if(e.motivo==="conta_inexistente")add("Criar minha conta grátis",()=>{_agIntent='signup';agRender('signup');});
      if(e.sugestao)add("Usar "+e.sugestao,()=>{if(inp){inp.value=e.sugestao;agRecEnviar();}});
      if(e.suporte)add("Falar com o suporte no WhatsApp",()=>window.open(WA_SUPORTE,"_blank","noopener"));
      if(row.childNodes.length)err.appendChild(row);
    }
  }
}
async function agRecRedefinir(){
  const c=g("#ag-r-code"),p=g("#ag-r-pass"),btn=g("#ag-submit"),err=g("#ag-err");
  const codigo=(c?c.value:"").replace(/\D/g,""),nova=p?p.value:"";
  const showErr=m=>{if(err){err.style.display="block";err.textContent=m;}};
  if(err)err.style.display="none";
  const nova2=(g("#ag-r-pass2")||{}).value||"";
  ["#ag-r-code","#ag-r-pass","#ag-r-pass2"].forEach(s=>_agMarcaCampo(s,false));
  if(codigo.length!==6){showErr("⚠️ Digite os 6 dígitos do código que chegou no seu e-mail.");_agMarcaCampo("#ag-r-code",true);if(c)c.focus();return;}
  if(nova.length<8){showErr("⚠️ A nova senha precisa ter pelo menos 8 caracteres.");_agMarcaCampo("#ag-r-pass",true);if(p)p.focus();return;}
  if(nova!==nova2){showErr("⚠️ As duas senhas não são iguais. Digite de novo.");_agMarcaCampo("#ag-r-pass2",true);const p2=g("#ag-r-pass2");if(p2)p2.focus();return;}
  if(btn){btn.disabled=true;btn.innerHTML='<span class="spin"></span> Redefinindo…';}
  try{
    const r=await fetch("/api/senha/redefinir",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({identificador:_agRecId,codigo,novaSenha:nova,confirmaSenha:nova2})});
    const d=await _agReadJson(r);
    if(!r.ok){const er=new Error(d.error||"Não foi possível redefinir.");er.campo=d.campo||"";er.motivo=d.motivo||"";er.suporte=!!d.suporte;throw er;}
    _agUser=d.username||_agUser;
    agRender("login");
    const e2=g("#ag-err");if(e2){e2.style.display="block";e2.style.background="rgba(16,185,129,.12)";e2.style.borderColor="rgba(16,185,129,.4)";e2.style.color="#6ee7b7";e2.textContent="✅ Senha redefinida! Seu usuário é "+(d.username||_agUser)+". Entre com a senha nova.";}
  }catch(e){
    showErr("⚠️ "+e.message);
    if(btn){btn.disabled=false;btn.innerHTML='Redefinir senha <i class="ti ti-check"></i>';}
    _agFocaCampo(e.campo,{codigo:"#ag-r-code",novaSenha:"#ag-r-pass",confirmaSenha:"#ag-r-pass2"});
    // código expirado/cancelado/inexistente: o próximo passo é pedir outro — 1 toque
    if(err&&(e.motivo==="codigo_expirado"||e.motivo==="codigo_cancelado")){
      const b=document.createElement("button");b.type="button";b.className="ag-link";b.style.cssText="display:block;margin-top:8px";b.textContent="Enviar um código novo";b.onclick=()=>agRender("recuperar");err.appendChild(b);
    }
  }
}
async function agSubmitLogin(){
  if(_agBusy)return;
  const uEl=g("#ag-l-user"),pEl=g("#ag-l-pass"),err=g("#ag-err"),btn=g("#ag-submit");
  const username=(uEl?uEl.value:"").toLowerCase().trim(),senha=pEl?pEl.value:"";
  const showErr=m=>{if(err){err.style.display="block";err.textContent=m;}};
  if(err)err.style.display="none";
  if(!username||!senha){showErr("⚠️ Preencha usuário e senha.");return;}
  _agUser=username;_agBusy=true;
  try{ localStorage.setItem("h2bLastUser",username); }catch(e){}
  if(btn){btn.disabled=true;btn.innerHTML='<span class="spin"></span> Entrando…';}
  try{
    const r=await fetch("/api/login",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({username,password:senha})});
    const d=await _agReadJson(r);
    if(!r.ok){const er=new Error(d.error||"Não foi possível entrar. Tente de novo.");er.motivo=d.motivo||"";throw er;}
    gaEvent("login",{method:"password"});
    location.reload();
  }catch(e){
    _agBusy=false;
    if(btn){btn.disabled=false;btn.innerHTML='Entrar <i class="ti ti-arrow-right"></i>';}
    // 🔎 (ordem do dono, 01/12/2026) o servidor agora diz QUAL foi o erro: conta que não existe × senha incorreta — e a tela leva
    // a pessoa direto pro caminho certo (criar conta / recuperar senha), com o campo errado destacado.
    const _m=e.message||"Não foi possível entrar. Tente de novo.";
    showErr("⚠️ "+_m);
    _agMarcaCampo("#ag-l-user",e.motivo==="conta_inexistente");_agMarcaCampo("#ag-l-pass",e.motivo==="senha_incorreta");
    if(err&&(e.motivo==="conta_inexistente"||e.motivo==="senha_incorreta")){
      const row=document.createElement("div");row.style.cssText="display:flex;gap:12px;flex-wrap:wrap;margin-top:8px";
      const add=(t,fn)=>{const b=document.createElement("button");b.type="button";b.className="ag-link";b.textContent=t;b.onclick=fn;row.appendChild(b);};
      if(e.motivo==="conta_inexistente"){add("Criar minha conta grátis",()=>{_agIntent='signup';agRender('signup');});add("Esqueci meu usuário — entrar com o Gmail",()=>{const i=g("#ag-l-user");if(i){i.value="";i.focus();}});}
      else add("Esqueci minha senha",()=>agIrRecuperar());
      err.appendChild(row);
    }
    if(e.motivo==="senha_incorreta"&&pEl){pEl.select();pEl.focus();}else if(e.motivo==="conta_inexistente"&&uEl){uEl.focus();}
  }
}
function agSubmitSignup(){
  if(_agBusy)return;
  const val=sel=>{const e=g(sel);return e?e.value.trim():"";};
  const nome=val("#ag-s-nome"),sobrenome=val("#ag-s-sobrenome"),cidade=val("#ag-s-cidade"),estado=val("#ag-s-estado"),pais=val("#ag-s-pais");
  const whatsapp=val("#ag-s-whats").replace(/[^\d+]/g,""),email=val("#ag-s-email").toLowerCase();
  const username=val("#ag-s-user").toLowerCase(),senha=(g("#ag-s-pass")||{}).value||"";
  const err=g("#ag-err");
  const showErr=(m,sel)=>{if(err){err.style.display="block";err.textContent=m;}const e=sel?g(sel):null;if(e){e.focus();try{e.scrollIntoView({block:"center",behavior:"smooth"});}catch(x){}}};
  if(err)err.style.display="none";
  ["#ag-s-nome","#ag-s-sobrenome","#ag-s-cidade","#ag-s-estado","#ag-s-pais","#ag-s-whats","#ag-s-email","#ag-s-user","#ag-s-pass","#ag-s-pass2"].forEach(s=>_agMarcaCampo(s,false));
  const falha=(m,sel)=>{_agMarcaCampo(sel,true);showErr("⚠️ "+m,sel);};
  if(!nome){falha("Preencha o seu nome.","#ag-s-nome");return;}
  if(!sobrenome){falha("Preencha o seu sobrenome.","#ag-s-sobrenome");return;}
  if(!cidade){falha("Preencha a sua cidade.","#ag-s-cidade");return;}
  if(!estado){falha("Preencha o seu estado (ex.: SP).","#ag-s-estado");return;}
  if(!pais){falha("Preencha o seu país.","#ag-s-pais");return;}
  if(whatsapp.replace(/\D/g,"").length<10){falha("WhatsApp inválido: informe com DDD, só números (ex.: 11999999999) — faltam dígitos.","#ag-s-whats");return;}
  const _an=_agAnalisaGmail(email);
  if(!_an.ok){agEmailBlur();falha(_an.motivo,"#ag-s-email");return;}
  if(!_agEmailOk||email!==_agEmailSentTo||!_agEmailToken){falha("Confirme seu e-mail primeiro: clique em \"Enviar verificação\" e digite o código que chegou no seu Gmail.","#ag-s-email");return;}
  if(!/^[a-z0-9_.]{3,30}$/.test(username)){
    const m=username.length<3?"O nome de usuário precisa ter pelo menos 3 caracteres.":username.length>30?"O nome de usuário pode ter no máximo 30 caracteres.":username.includes("@")?"O nome de usuário não pode ter @ — ele é diferente do e-mail (ex.: joaosilva).":/\s/.test(username)?"O nome de usuário não pode ter espaço (use ponto ou underline, ex.: joao.silva).":"Use só letras minúsculas, números, ponto ou underline no nome de usuário (sem acento nem símbolo).";
    falha(m,"#ag-s-user");return;
  }
  if(_agUserOk===false){falha("Esse nome de usuário não está disponível. Escolha outro.","#ag-s-user");return;}
  if(senha.length<8){falha("A senha precisa ter pelo menos 8 caracteres.","#ag-s-pass");return;}
  const senha2=(g("#ag-s-pass2")||{}).value||"";
  if(senha!==senha2){falha("As duas senhas não são iguais. Digite de novo.","#ag-s-pass2");return;}
  const payload={username,password:senha,confirmaSenha:senha2,nome,sobrenome,cidade,estado,pais,whatsapp,email,emailToken:_agEmailToken};
  const btn=g("#ag-submit");
  const doSubmit=async()=>{
    _agBusy=true;
    if(btn){btn.disabled=true;btn.innerHTML='<span class="spin"></span> Criando conta…';}
    try{
      const r=await fetch("/api/cadastro",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const d=await _agReadJson(r);
      if(!r.ok){const er=new Error(d.error||"Erro ao criar conta.");er.campo=d.campo||"";throw er;}
      try{ localStorage.setItem("h2bLastUser",username); sessionStorage.setItem("h2bNovaConta","1"); }catch(e){}
      gaEvent("sign_up",{method:"password"});
      location.reload();
    }catch(e){
      _agBusy=false;
      if(btn){btn.disabled=false;btn.innerHTML='Criar minha conta <i class="ti ti-arrow-right"></i>';}
      showErr("⚠️ "+(e.message||"Não foi possível criar a conta. Tente de novo."));
      _agFocaCampo(e.campo,{nome:"#ag-s-nome",sobrenome:"#ag-s-sobrenome",cidade:"#ag-s-cidade",estado:"#ag-s-estado",pais:"#ag-s-pais",whatsapp:"#ag-s-whats",email:"#ag-s-email",username:"#ag-s-user",password:"#ag-s-pass",confirmaSenha:"#ag-s-pass2"});
    }
  };
  showTerms(doSubmit);
}

// Chamada a cada vez que perfis ou docs mudarem — garante que o checklist some imediatamente
function refreshOnboardChecklist(){/* removido */}
// 🛡️ ANÚNCIO "ALERTA CONTRA GOLPES" (ordem do dono, 12/11/2026): 1x por DIA por aparelho, tela cheia que trava o resto do site,
// contador verde de 10s e botão X redondo branco que só libera no fim. Só vira "visto" quando a pessoa FECHA (recarregar antes não conta).
const SCAM_AD_KEY="h2bAdGolpes", SCAM_AD_SECS=10;
let _scamAdAberto=false;
function _scamAdHoje(){const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function _scamAdVisto(){try{return localStorage.getItem(SCAM_AD_KEY)===_scamAdHoje();}catch(e){try{return sessionStorage.getItem(SCAM_AD_KEY)===_scamAdHoje();}catch(e2){return false;}}}
function _scamAdMarca(){try{localStorage.setItem(SCAM_AD_KEY,_scamAdHoje());}catch(e){try{sessionStorage.setItem(SCAM_AD_KEY,_scamAdHoje());}catch(e2){}}}
function maybeShowScamAd(){
  try{
    if(_scamAdAberto||_scamAdVisto())return;
    const ov=document.getElementById("scam-ad");if(!ov)return;
    _scamAdAberto=true;
    const pt=_curLang==="pt";
    const img=document.getElementById("sa-img"),card=document.getElementById("sa-card");
    if(img)img.style.display=pt?"block":"none";
    if(card)card.style.display=pt?"none":"block";
    const x=document.getElementById("sa-x"),wait=document.getElementById("sa-wait"),bar=document.getElementById("sa-bar");
    const fim=Date.now()+SCAM_AD_SECS*1000;let pronto=false,tmr=null;
    ov.style.display="flex";document.body.style.overflow="hidden";
    ["app","landing"].forEach(id=>{const e=document.getElementById(id);if(e)try{e.inert=true;}catch(_){}});
    x.disabled=true;x.classList.remove("ok");x.setAttribute("aria-label",t("sa_wait_aria"));
    const fechar=()=>{
      if(!pronto)return;
      clearInterval(tmr);_scamAdMarca();ov.style.display="none";document.body.style.overflow="";
      ["app","landing"].forEach(id=>{const e=document.getElementById(id);if(e)try{e.inert=false;}catch(_){}});
      document.removeEventListener("keydown",teclas,true);_scamAdAberto=false;
    };
    const teclas=(ev)=>{
      if(ev.key==="Escape"){ev.preventDefault();ev.stopPropagation();if(pronto)fechar();return;}
      if(ev.key==="Tab"){ev.preventDefault();if(pronto)x.focus();}
    };
    document.addEventListener("keydown",teclas,true);
    x.onclick=fechar;
    const tick=()=>{
      const resta=Math.max(0,Math.ceil((fim-Date.now())/1000));
      if(bar)bar.style.width=Math.min(100,Math.round(((SCAM_AD_SECS*1000-(fim-Date.now()))/(SCAM_AD_SECS*1000))*100))+"%";
      if(resta>0){x.textContent=String(resta);wait.textContent=t("sa_wait").replace("{s}",String(resta));return;}
      pronto=true;clearInterval(tmr);x.disabled=false;x.classList.add("ok");x.textContent="✕";x.setAttribute("aria-label",t("sa_close"));
      wait.textContent=t("sa_done");if(bar)bar.style.width="100%";try{x.focus();}catch(_){}
    };
    tick();tmr=setInterval(tick,200);
  }catch(e){_scamAdAberto=false;try{document.body.style.overflow="";}catch(_){}}
}
function showApp(){
  g("#landing").style.display="none";g("#app").style.display="flex";
  // Oculta footer da landing ao logar (bottom-nav substitui)
  const sf=g("#site-footer");if(sf)sf.style.display="none";
  renderHdr();renderSidebar();
  if(U.isAdmin){const e=g("#sb-admin-sec");if(e)e.style.display="block";const da=g("#d-admin");if(da)da.style.display="block";const mm=g("#mm-admin-link");if(mm)mm.style.display="flex";}
  _initAdminTab();
  loadTabCounts();
  startPlanWatch(); // plano ao vivo: ativou no admin, aparece sem deslogar
  setTimeout(maybeShowScamAd,500); // anúncio "alerta contra golpes": 1x por dia, trava a tela até o contador zerar
  // Abre na HOME após login (não direto em Vagas)
  history.replaceState({view:"home"},"",location.pathname+location.search);
  sv("home");
  // v27: carrega o conjunto de empregadores bloqueados (enviados + fila)
  setTimeout(loadEmpregadoresBloqueados,800);
  // Mensagem de boas-vindas: APENAS no primeiro login verdadeiro (onboarded===false)
  // Após configurar perfil + upload de CV, o servidor persiste onboarded=true e nunca mais exibe
  // Mensagem de boas-vindas removida
  if(U.autoJob?.active){
    startAutoPolling();updateAutoDot(true);
    // FIX: carrega IDs da fila automática para ocultar vagas do manual ao abrir o app
    fetch("/api/auto/status",{credentials:"include"}).then(r=>r.json()).then(d=>{
      _autoQueueIds=new Set(d.autoQueueIds||[]);
      _syncAutoQueueVisibility();
    }).catch(()=>{});
  }
  // Profile subtab counts (600ms delay)
  setTimeout(()=>{
    const cnt=(UPROFILES.length?UPROFILES:U.profiles||[]).filter(p=>p.active!==false).length;
    const b=g("#ptab-profiles-cnt");if(b){b.style.display=cnt?"":"none";b.textContent=cnt;}
  },600);
  // Onboarding check (1.5s delay)
  setTimeout(checkShowCvPrompt, 1500);
  // WhatsApp obrigatório: verificar após 2s (depois do onboarding)
  // Só mostra se o usuário JÁ passou pelo onboarding mas não tem número
  setTimeout(()=>{
    // Não mostrar se o onboarding estiver aberto
    const cvOv = g('#cv-prompt-overlay');
    if(cvOv && cvOv.style.display === 'flex') return;
    checkWppRequired();
  }, 2500);
  // Mostra checklist de onboarding se incompleto
  
  // Intercepta botão Voltar Android — nunca vai para landing
  window.addEventListener("popstate",(e)=>{
    if(!U.connected){return;}// sessão encerrada, não interfere
    // Se o modal do Automático estiver aberto, o botão Voltar só fecha o modal
    // (não navega pra outra tela nem sai do app).
    const autoOv=g("#auto-modal-overlay");
    if(autoOv && autoOv.style.display==="block"){
      if(typeof closeAutoModal==="function")closeAutoModal(true);
      return;
    }
    let v=e.state?.view||"home";
    if(v==="aprenda")v="tutorial";   // v989: entrada de histórico da aba antiga
    if(v==="home"){
      // Impede sair do app ao pressionar Voltar na Home
      history.pushState({view:"home"},"",location.pathname+location.search);
    }
    // Navega para a view correta sem empurrar novo estado
    curView=v;
    if(v!=="tutorial"){try{tvPararTodos();}catch(e){}}   // v988: botão Voltar também para o vídeo (a view some com .gone, mas o áudio do iframe continuaria)
    VIEWS.forEach(id=>{const ve=g("#v-"+id);if(ve)ve.classList.toggle("gone",id!==v);const si=g("#si-"+id);if(si)si.classList.toggle("active",id===v);const bn=g("#bn-"+id);if(bn)bn.classList.toggle("active",id===v);});const bnMore=g("#bn-more");if(bnMore)bnMore.classList.toggle("active",BN_MORE_VIEWS.includes(v));
    if(v==="home")renderHome();
    if(v!=="jobs")closeMobDetail();
  });
}

async function checkAdminMsg(){
  try{const r=await fetch("/api/my-message",{credentials:"include"});const d=await r.json();if(d.message){const bar=g("#admin-msg-bar");const txt=g("#admin-msg-text");if(bar&&txt){txt.textContent="💬 "+d.message.text;bar.classList.remove("gone");}}}catch{}
}
function dismissAdminMsg(){g("#admin-msg-bar")?.classList.add("gone");}

// ═══════════════════════════════════════════
//  HEADER / SIDEBAR
// ═══════════════════════════════════════════

// ── Dias restantes a partir de um timestamp ──────
// 📅 v237p (achado de auditoria — Média, admin): Math.ceil((ts-Date.now())/
// 86400000) mudava de valor conforme a HORA em que a pessoa olhava a tela
// (ts guarda a hora exata da ativação — uma fração de dia arredondava PRA
// CIMA, +1 dia fantasma). Espelho do diasRestantesCanonico() do servidor
// (mod-engine-core.js) — MESMA conta: diferença de DATAS de calendário em
// BRT (UTC-3 fixo), nunca divisão bruta de milissegundos. Público 100%
// brasileiro (regra 6f) — usa BRT sempre, não o fuso do navegador.
function daysLeft(ts){
  if(!ts)return-1;
  const diaCivilBRT=ms=>Math.floor((ms-3*60*60*1000)/86400000);
  return Math.max(0,diaCivilBRT(ts)-diaCivilBRT(Date.now()));
}

// 🏷️ v198 LOTE 16 — NOME DE PLANO: UMA CONSTANTE SÓ.
// Havia 8 grafias divergentes espalhadas ("⭐ VIP"/"⭐VIP"/"VIP Manual",
// "🤖 Turbo"/"⭐Pro"/"Turbo"...). PLAN_NAMES só vale onde o rótulo se refere
// a um PEDIDO/plano COMPRADO (o que a pessoa escolheu pagar) — nunca pra
// dizer o que a conta pode fazer HOJE: isso é planLabelAtivo/planBadgeHTML.
// v218 (reestruturação de Planos, 20/09/2026): nomes públicos novos — a
// CHAVE interna (vip/vipro/doublepro) não mudou, só o que a pessoa lê.
const PLAN_NAMES={vip:"✋ Manual",vipro:"⚡ Turbo",doublepro:"🚀 Máximo",curso_fundador:"🎓 Inglês Para a Vida · Aluno Fundador",curso_mensal:"🎓 Inglês Para a Vida · Mensal"};
const planNomePedido=k=>PLAN_NAMES[k]||String(k||"").toUpperCase()||"?";

// 🏷️ v198 LOTE 16 — rótulo do que está ATIVO AGORA, derivado dos DOIS
// relógios (vip.manualExpires/autoExpires), nunca de um mapa por nome de
// plano. É a mesma armadilha do v177-FIX8: getPlan() devolve "vipro" pra quem
// só tem o automático, então o header mostrava o nome errado pra uma conta
// com 0 manuais/dia. Aqui, quem só tem o manual é "✋ Manual", quem só tem o
// robô é "🤖 Automático", quem tem os dois é "⚡ Turbo" (ou "🚀 Máximo", se
// for o caso) e quem não tem nada é "Grátis". v218: nomes atualizados pra
// Manual/Turbo/Máximo — PLAN_NAMES é a fonte única dos 3.
function planLabelAtivo(){
  const v=U.vip,now=Date.now();
  const m=!!(v?.manualExpires&&v.manualExpires>now);
  const a=!!(v?.autoExpires&&v.autoExpires>now);
  // v209 (bug real, achado na Bíblia de Testes: admin via "Grátis"/"Sem
  // plano ativo" no Perfil enquanto o Admin→Usuários mostrava doublepro):
  // admin tem acesso total por isAdminVip() no servidor, SEM depender de
  // vip.manualExpires/autoExpires — o rótulo precisa dizer isso, não ler os
  // dois relógios como se fosse conta comum e concluir "Grátis" por engano.
  if(U.isAdmin)return"👑 Admin";
  if(!m&&!a)return"Grátis";
  if(m&&a)return String(U.plan||"")==="doublepro"?PLAN_NAMES.doublepro:"✋⚡ Turbo";
  return m?PLAN_NAMES.vip:"🤖 Pro";
}

// ── Gera HTML do badge com dias restantes ────────
function planBadgeHTML(){
  const v=U.vip;
  const now=Date.now();
  const hasManual=v?.manualExpires&&v.manualExpires>now;
  const hasAuto=v?.autoExpires&&v.autoExpires>now;
  // v209: admin não passa por vip.manualExpires/autoExpires (isAdminVip()
  // já libera tudo no servidor) — badge "Grátis" pro próprio admin é o bug
  // real que a Bíblia de Testes flagrou.
  if(!hasManual&&!hasAuto&&U.isAdmin)return`<span class="tag" style="font-size:10px;background:rgba(124,58,237,.12);color:#7c3aed;border-color:rgba(124,58,237,.3)">👑 Admin</span>`;
  if(!hasManual&&!hasAuto)return`<span class="tag tgr" style="font-size:10px">Grátis</span>`;
  const ml=hasManual?daysLeft(v.manualExpires):-1;
  const al=hasAuto?daysLeft(v.autoExpires):-1;
  const urgent=d=>d>=0&&d<=5;
  const col=d=>urgent(d)?"var(--red)":d<=14?"var(--amber)":"var(--green)";
  let html="";
  if(hasManual)html+=`<span class="tag" style="background:var(--bluel);color:${col(ml)};border-color:${col(ml)};font-size:10px;white-space:nowrap">✋ Manual ${ml} dia${ml===1?"":"s"}</span> `;
  if(hasAuto)html+=`<span class="tag" style="background:var(--purplel);color:${col(al)};border-color:${col(al)};font-size:10px;white-space:nowrap">🤖 Pro ${al} dia${al===1?"":"s"}</span>`;
  return html;
}

// ── Renderiza card de status completo na tela Planos ──
function renderPlanStatusCard(){
  const el=g("#plan-status-card");if(!el)return;
  const v=U.vip;const now=Date.now();
  const hasManual=v?.manualExpires&&v.manualExpires>now;
  const hasAuto=v?.autoExpires&&v.autoExpires>now;
  // 👤 2.0-P6 ("minha conta em 5 segundos"): o card aparece pra TODO MUNDO —
  // usuário Grátis antes não via NADA aqui e ficava sem saber onde está.
  const ml=hasManual?daysLeft(v.manualExpires):-1;
  const al=hasAuto?daysLeft(v.autoExpires):-1;
  const urgent=d=>d>=0&&d<=5;
  const warn=d=>d>=0&&d<=14;
  // v962: a barra é "quanto ainda falta do que você tem" — o total é o
  // intervalo REAL (ativação → vencimento) de cada relógio, nunca 30 fixo (um
  // plano de 15 dias recém-ativado nascia já pela metade e um de 60 passava de
  // 100%). vip.days é só fallback: ele guarda os dias SOMADOS na última ação
  // (um "somar 5 dias" do admin gravaria 5), não o período inteiro.
  const totalDias=Math.max(1,parseInt(v?.days,10)||30);
  const _ativEm=(typeof v?.activatedAt==='number')?v.activatedAt:Date.parse(v?.activatedAt||'');
  const totalPara=(expires)=>{const span=(Number.isFinite(_ativEm)&&_ativEm>0)?Math.round((expires-_ativEm)/86400000):0;return span>0?span:totalDias;};
  function row(icon,label,days,expires){
    const pct=Math.min(100,Math.max(4,Math.round(days/Math.max(totalPara(expires),days)*100)));
    const clr=urgent(days)?"var(--red)":warn(days)?"var(--amber)":"var(--green)";
    const bg=urgent(days)?"var(--redl)":warn(days)?"var(--amberl)":"var(--greenl)";
    const border=urgent(days)?"var(--redb)":warn(days)?"var(--amberb)":"var(--greenb)";
    const urgentBanner=urgent(days)?`<div style="font-size:11px;font-weight:700;color:var(--red);margin-top:4px;animation:pulse 1s ease-in-out infinite">⚠️ ${esc(t('mc_15'))} ${days} dia${days===1?"":"s"}! ${esc(t('mc_14'))}</div>`:"";
    return`<div style="background:${bg};border:1.5px solid ${border};border-radius:var(--r);padding:12px 14px;margin-bottom:8px">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
        <div style="font-weight:800;font-size:13px">${icon} ${label}</div>
        <div style="font-size:22px;font-weight:900;color:${clr};line-height:1">${days}<span style="font-size:12px;font-weight:600"> dia${days===1?"":"s"}</span></div>
      </div>
      <div style="background:rgba(0,0,0,.08);border-radius:20px;height:6px;overflow:hidden;margin-bottom:4px">
        <div style="width:${pct}%;height:100%;background:${clr};border-radius:20px;transition:width .4s"></div>
      </div>
      <div style="font-size:11px;color:var(--t2)">Expira em: <strong>${new Date(expires).toLocaleDateString("pt-BR",{day:"2-digit",month:"long",year:"numeric"})}</strong></div>
      ${urgentBanner}
    </div>`;
  }
  let html=`<div style="background:var(--surface);border:1.5px solid var(--border);border-radius:var(--rl);padding:16px">
    <div style="font-size:11px;font-weight:700;color:var(--t3);text-transform:uppercase;margin-bottom:10px;letter-spacing:.5px">👤 ${esc(t('mc_1'))}</div>`;
  if(hasManual)html+=row("✋","Manual",ml,v.manualExpires);
  if(hasAuto)html+=row("🤖","Automático",al,v.autoExpires);
  if(!hasManual&&!hasAuto&&U.isAdmin){
    // v209: admin não tem (nem precisa ter) vip.manualExpires/autoExpires —
    // o acesso vem de isAdminVip() no servidor. Mostrar a mesma caixa
    // vermelha de "sem plano ativo" faz o próprio admin achar que precisa
    // comprar um plano (achado real testando ao vivo).
    html+=`<div style="background:var(--purplel,rgba(124,58,237,.08));border:1.5px solid var(--purpleb,rgba(124,58,237,.3));border-radius:var(--r);padding:12px 14px;margin-bottom:8px">
      <div style="font-weight:800;font-size:13px;color:#7c3aed">👑 Conta admin</div>
      <div style="font-size:11px;color:var(--t2);margin-top:3px">Acesso total ao envio (manual e automático) por ser admin — não depende de plano/dias VIP. Este card não mostra dias porque não há vencimento.</div>
    </div>`;
  } else if(!hasManual&&!hasAuto){
    // 🔒 (ordem do dono, 12/09/2026 — "nenhum usuário vai ter envio grátis"):
    // conta sem plano tem manualLimit/autoLimit = 0 de verdade (v172).
    // Mostrar "0 envios manuais por dia" (ou pior, o `||10` antigo que
    // escondia o zero e MENTIA um limite grátis que não existe mais) é
    // confuso — a mensagem certa é "sem plano ativo" + CTA direto pra Planos.
    html+=`<div style="background:var(--redl);border:1.5px solid var(--redb);border-radius:var(--r);padding:12px 14px;margin-bottom:8px">
      <div style="font-weight:800;font-size:13px;color:var(--red)">🔒 ${esc(t('mc_2'))}</div>
      <div style="font-size:11px;color:var(--t2);margin-top:3px">${esc(t('mc_12'))}</div>
      <button class="btn btn-primary btn-sm w100" style="margin-top:10px;justify-content:center" onclick="sv('plans')">${esc(t('ns4_c'))} <i class="ti ti-arrow-right"></i></button>
    </div>`;
  }
  if((hasManual||hasAuto||U.isAdmin)&&!U.gmailConnected)html+=`<div style="background:rgba(245,158,11,.12);border:1.5px solid rgba(245,158,11,.4);border-radius:var(--r);padding:12px 14px;margin-top:4px">${_gmailCardHTML('plans')}</div>`; // v964
  html+=`<div id="mc-pedido" style="font-size:11.5px;color:var(--t3);margin-top:8px"></div>
  </div>`;
  el.innerHTML=html;
  el.style.display="block";
  _mcUltimoPedido();
}
// 👤 2.0-P6: status do ÚLTIMO pedido direto no card — a pessoa sabe na hora
// se está aguardando o admin, se o plano já foi ativado ou se foi cancelado.
// v170 (retirada do sistema de diamantes): vocabulário 100% de PEDIDO DE
// PLANO — nunca mais "doação"/"💎 na conta".
async function _mcUltimoPedido(){
  const box=g("#mc-pedido");if(!box)return;
  try{
    const d=await fetch("/api/pedidos",{credentials:"include"}).then(r=>r.json());
    // admin recebe a lista completa — filtra pros pedidos DELE mesmo
    // 💼 MC5-P2: o campo do pedido é createdAt (criadoEm não existia — a
    // data nunca aparecia); e 'pago' NÃO é 'plano ativo' (a ativação só
    // roda no 'ativo') — status honesto próprio pra não mentir pro usuário.
    const meus=(d.pedidos||[]).filter(p=>p.userEmail===U.email).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
    if(!meus.length){box.textContent=t('mc_11');return;}
    const p=meus[0];
    const stMap={pendente:["🕐",t('mc_8'),"var(--amber)"],pago:["💰",t('mc_13'),"#2563eb"],ativo:["✅",t('mc_9'),"var(--green)"],cancelado:["❌",t('mc_10'),"var(--red)"]};
    const st2=stMap[String(p.status||"").toLowerCase()]||["ℹ️",String(p.status||"?"),"var(--t3)"];
    box.innerHTML=`${esc(t('mc_7'))} <strong>R$ ${brl(p.valorTotal)}</strong> · <span style="color:${esc(st2[2])};font-weight:700">${esc(st2[0])} ${esc(st2[1])}</span>${p.createdAt?` · ${new Date(p.createdAt).toLocaleDateString('pt-BR')}`:''}`;
  }catch(e){box.textContent="";}
}

function renderHdr(){
  // Avatar no header
  const av=g("#hdr-av");
  if(av){
    if(U.picture)av.innerHTML=`<img alt="" referrerpolicy="no-referrer" src="${esc(U.picture)}" style="width:100%;height:100%;border-radius:50%;object-fit:cover"><span id="hdr-av-dot" style="display:none;position:absolute;bottom:0;right:0;width:10px;height:10px;background:#4ade80;border:2px solid var(--surface);border-radius:50%"></span>`;
    else av.textContent=(U.name||"?")[0].toUpperCase();
  }
  // Avatar no bottom nav
  const bnAv=g("#bn-av");
  if(bnAv){
    if(U.picture)bnAv.innerHTML=`<img alt="" referrerpolicy="no-referrer" src="${esc(U.picture)}" style="width:100%;height:100%;border-radius:50%;object-fit:cover">`;
    else bnAv.innerHTML=`<i class="ti ti-user-circle"></i>`;
  }
  // Botão Planos no header
  const plansBtn=g("#hdr-plans-btn");
  if(plansBtn){
    plansBtn.style.display="flex";
    // v198 LOTE 16: o botão do header dizia o NOME do plano (mesma armadilha
    // do v177-FIX8) — agora diz o que está ATIVO de verdade nos 2 relógios.
    const _lblAtivo=planLabelAtivo();
    if(_lblAtivo!=="Grátis"){
      g("#hdr-plans-label").textContent=_lblAtivo;
      plansBtn.style.background="linear-gradient(135deg,#059669,#10b981)";
    } else {
      g("#hdr-plans-label").textContent="💎 Planos";
      plansBtn.style.background="linear-gradient(135deg,#4f46e5,#7c3aed)";
    }
  }
  try{renderHdrGmailBtn();}catch(e){}
}
// v198 LOTE 16: updateLimChip() REMOVIDA (e as 10 chamadas junto). Ela
// pintava um chip #hdr-lim que não existe no HTML há tempos — g() é null-safe,
// então nunca dava erro: só rodava 10x por sessão pra nada. De quebra, tinha
// o 8º mapa divergente de nome de plano ("⭐Pro" pro vipro), e rotulava pelo
// NOME do plano, a mesma armadilha que o v177-FIX8 corrigiu no Perfil.
function updateAutoDot(on){
  // v171: os alvos de #bnd-auto/#bn-auto/#sb-auto-dot (botão central
  // "Automático" elevado no bottom nav antigo + um dot decorativo na
  // sidebar) já não existem no HTML há tempos — nunca davam erro (g() é
  // null-safe) mas eram 3 linhas mortas; a nav mobile hoje só abre o
  // Automático pelo item "Mais" (openAutoModal()), e o destaque na
  // sidebar já é 100% coberto por .is-active (texto+ícone verde) abaixo.
  const sba=g("#sb-auto-btn");if(sba)sba.classList.toggle("is-active",on);
  // Dot verde no avatar do header quando automático ligado
  const hdrDot=g("#hdr-av-dot");if(hdrDot)hdrDot.style.display=on?"block":"none";
}
function renderSidebar(){
  const sbp=g("#sb-prof");if(sbp)sbp.style.display="block";
  const sba=g("#sb-av");if(sba){if(U.picture)sba.innerHTML=`<img alt="" referrerpolicy="no-referrer" src="${esc(U.picture)}" style="width:100%;height:100%;border-radius:50%;object-fit:cover">`;else sba.textContent=(U.name||"?")[0].toUpperCase();}
  if(g("#sb-name"))g("#sb-name").textContent=U.name;if(g("#sb-email"))g("#sb-email").textContent=U.email;
  const spb=g("#sb-plan-badge");if(spb)spb.innerHTML=planBadgeHTML();
  // Card "Seja VIP" no rodapé da sidebar — só pra quem ainda é free (layout do print)
  const vipCard=g("#sb-vip-card");if(vipCard)vipCard.style.display=(U.plan==="free"||!U.plan)?"block":"none";
}
function toggleTheme(){
  var root = document.documentElement;
  var isDark = root.getAttribute('data-theme') === 'dark';
  var newTheme = isDark ? 'light' : 'dark';
  root.setAttribute('data-theme', newTheme);
  localStorage.setItem('h2b_theme', newTheme);
  updateThemeUI();
}

function updateThemeUI(){
  var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  // Update drawer button
  var icon = document.getElementById('theme-icon');
  var label = document.getElementById('theme-label');
  var iconSb = document.getElementById('theme-icon-sidebar');
  var labelSb = document.getElementById('theme-label-sidebar');
  var iconClass = isDark ? 'ti ti-sun' : 'ti ti-moon-stars';
  var labelText = isDark ? 'Modo claro' : 'Modo escuro';
  if(icon) icon.className = iconClass;
  if(label) label.textContent = labelText;
  if(iconSb) iconSb.className = iconClass;
  if(labelSb) labelSb.textContent = labelText;
  // Update meta theme-color
  var meta = document.querySelector('meta[name="theme-color"]');
  if(meta) meta.content = isDark ? '#0d0f1a' : '#4f46e5';
}

// v118: aviso das regras novas pros CONTRATOS ANTIGOS (1x por sessão)
function _avisoRegrasPlanos(){
  try{
    if(!U||!U.planRulesNotice)return;
    if(sessionStorage.getItem('h2b_prn'))return;
    sessionStorage.setItem('h2b_prn','1');
    toast(U.planRulesNotice,'g');
  }catch(e){}
}
setInterval(_avisoRegrasPlanos,7000);
// v984: texto antigo que tinha curinga {…} foi limpo pelo servidor — avisa a pessoa (1x por sessão, até ela salvar o perfil)
function _avisoCuringas(){
  try{
    if(!U||!U.curingasNotice)return;
    if(sessionStorage.getItem('h2b_cur'))return;
    sessionStorage.setItem('h2b_cur','1');
    toast(U.curingasNotice,'r');
  }catch(e){}
}
setInterval(_avisoCuringas,9000);
// Initialize UI after DOM ready
document.addEventListener('DOMContentLoaded', function(){updateThemeUI();});

// ═══════════════════════════════════════════
//  NAVIGATION
// ═══════════════════════════════════════════
const VIEWS=["home","jobs","logs","profile","auto","plans","tutorial","curso","settings","hist"];   // v989: "aprenda" saiu — virou o BLOCO 0 da aba tutorial (sv("aprenda") redireciona)
// v171: views que só existem dentro do sheet "Mais" (sem botão #bn-<id> próprio
// no bottom-nav de 5 itens) — o loop de destaque abaixo precisa acender #bn-more
// pra elas, senão o bottom-nav inteiro fica sem nenhum ícone ativo.
const BN_MORE_VIEWS=["plans","tutorial","curso","settings"];
function sv(v,...args){
  // 🎓 v989 — a aba separada "Aprenda H-2B/H-2A" não existe mais: o guia mora na aba "TUDO QUE AGÊNCIAS COBRAM" (Aprenda lendo → BLOCO 0).
  // Links/atalhos/estado de histórico antigos (?tab=aprenda, sv("aprenda")) continuam funcionando e caem no lugar novo.
  if(v==="aprenda"){v="tutorial";window._tutIrApr=true;}
  // ── "auto" abre modal em vez da view ──
  if(v==="auto"){if(typeof openAutoModal==="function"){openAutoModal();return;}}
  // 🚨 v237o (achado de auditoria — Média, admin/PWA): um `v` que não é
  // nenhuma VIEWS conhecida (atalho do manifest.json apontando pra uma aba
  // removida/renomeada, link antigo em cache, ?tab= digitado errado) fazia
  // o loop abaixo comparar "id!==v" pra TODAS as views — nenhuma bate,
  // TODAS ganham `.gone`, o app inteiro some da tela sem erro nenhum. Cai
  // pra "home" em vez de deixar a pessoa numa tela em branco.
  if(!VIEWS.includes(v)){console.warn(`[sv] view desconhecida "${v}" — voltando pra home`);v="home";}
  const _prevV=curView;curView=v;
  // Scroll to top ao mudar de aba
  const appEl=g("#app");if(appEl)appEl.scrollTop=0;window.scrollTo(0,0);
  // v166: #bn-profile virou o botão real "Meu Perfil" do bottom-nav (era o
  // botão do drawer/menu removido em reconstrução anterior, por isso antes
  // NUNCA podia ficar "active" — forçar isso agora apagaria o destaque do
  // item certo assim que o loop abaixo o marcasse ativo).
  VIEWS.forEach(id=>{const ve=g("#v-"+id);if(ve)ve.classList.toggle("gone",id!==v);const si=g("#si-"+id);if(si)si.classList.toggle("active",id===v);const bn=g("#bn-"+id);if(bn)bn.classList.toggle("active",id===v);});const bnMore=g("#bn-more");if(bnMore)bnMore.classList.toggle("active",BN_MORE_VIEWS.includes(v));
  try{_lrFab(v==="jobs");}catch(e){}
  if(v==="jobs"){setTimeout(loadLugares,400);updateManualSendGate();setTimeout(lrPrimeiraVez,350);
    // 🔀 voltou pra aba vindo de OUTRA tela → lista embaralhada de novo (nova semente)
    if(_prevV!=="jobs"&&fSort==="random"&&sJobs.length&&!sLoading){fSeed=_newSeed();sSkip=0;sDone=false;sJobs=[];g("#jlist").innerHTML=mkSkels(6);loadSheetMeta(true);}
  }if(v==="plans"){try{loadPlanos();}catch(e){}}if(v==="profile"){loadProfile();loadProfilesView();}

  if(v==="auto"){loadAutoView();if(U.autoJob?.active)startAutoPolling();}
  if(v==="logs"){logSkip=0;logTotal=0;logDone=false;loadLogs();}
  if(v==="plans"){renderPlanStatusCard();try{if(typeof cursoPlanosInit==="function")cursoPlanosInit();}catch(e){}}
  if(v==="curso"){try{if(typeof cursoOpen==="function")cursoOpen();}catch(e){}}else{try{if(typeof cursoPararVoz==="function")cursoPararVoz();}catch(e){}}
  if(v==="home")renderHome();
  if(v==="hist"){renderHist();}
  if(v==="tutorial"){
    loadTutorial();loadAprenda();
    if(window._tutIrApr){window._tutIrApr=false;tutAba("aulas");setTimeout(()=>{const e=document.getElementById("v-aprenda");if(e)e.scrollIntoView({behavior:"smooth",block:"start"});},500);}
  }else{try{tvPararTodos();}catch(e){}}
  if(v==="settings"){_populateSettingsView();}
  if(v!=="jobs")closeMobDetail();
  // ── Popula campos da aba "Eu" ao abrir perfil ──
  if(v==="profile"){
    setTimeout(()=>{
      const nameEl=g("#cfg-name");if(nameEl&&!nameEl.value)nameEl.value=CFG.name||U.name||"";
      const countryEl=g("#cfg-country");if(countryEl&&!countryEl.value)countryEl.value=CFG.country||U.country||"Brazil";
      const phoneEl=g("#cfg-phone");if(phoneEl&&!phoneEl.value)phoneEl.value=CFG.phone||U.phone||"";
      const cityEl=g("#cfg-city");if(cityEl&&!cityEl.value)cityEl.value=CFG.city||U.city||"";
      
      switchProfileTab("me");
      _updateProfileTabCount();
    },50);
  }
  // Empurra estado no histórico do browser para o botão Voltar funcionar
  if(v!=="home")history.pushState({view:v},"",location.pathname+location.search);
}

// ═══════════════════════════════════════════
//  SOURCE TABS + DYNAMIC CATEGORIES
// ═══════════════════════════════════════════
function setTab(t){
  tab=t;
  // v173: filtros por planilha (VF) — carrega o que a pessoa tinha nesta aba
  vfLoad("manual");vfRenderChips("manual");
  Promise.resolve(_ensureCatLabels()).then(()=>vfRenderChips("manual"));
  setTimeout(loadLugares,250); // v114: recarrega sugestões da planilha nova
  // v22: planilhas suportam ordenação real (random/desc/wage/start via modal de filtros)
  if(!["random","desc","wage","start"].includes(fSort)){setSort("random");}
  document.querySelectorAll(".stab").forEach(b=>b.classList.remove("active"));
  g("#stab-"+t)?.classList.add("active");
  renderH2aUpdCard();
  g("#jlist").innerHTML="";g("#lmore").innerHTML="";
  const _existing=document.getElementById("sheet-filter-warn");if(_existing)_existing.remove();
  g("#jd-empty")?.classList.remove("gone");g("#jd-content").style.display="none";closeMobDetail();
  sSkip=0;sTotal=0;sTrueTotal=0;sDone=false;sJobs=[];sLoading=false;
  g("#jlist").innerHTML=mkSkels(6);
  vfCountManual();
  // Sincronizar autoQueueIds e sentIds ANTES de carregar vagas
  var _doLoad=function(){loadSheetMeta(true);};
  var _pending=2;
  var _done=function(){if(--_pending===0)_doLoad();};
  // Carregar IDs do automático
  if(U&&U.autoJob&&U.autoJob.active){
    fetch("/api/auto/status",{credentials:"include"})
      .then(function(r){return r.json();})
      .then(function(d){_autoQueueIds=new Set(d.autoQueueIds||[]);_done();})
      .catch(_done);
  } else {_autoQueueIds=new Set();_done();}
  // Carregar IDs enviados
  if(!_sentLoaded){
    _loadSentIds().then(_done).catch(_done);
  } else {_done();}
}

// v167 (revisão 07/09/2026): dicionário COMPLETO de categorias (CATEGORY_LABELS
// do servidor, ~30 chaves incl. H-2A) — antes só era buscado dentro do wizard
// do automático, então quem nunca abria o automático nunca
// tinha window._catLabels preenchido e getOccupationCategoryByKey caía sempre
// no fallback parcial. Agora também carrega ao trocar de aba de planilha
// (uso normal da lista manual). Idempotente — só busca 1x por sessão.
let _catLabelsLoading=null;
function _ensureCatLabels(){
  if(window._catLabels||_catLabelsLoading)return _catLabelsLoading;
  _catLabelsLoading=fetch("/api/category-groups",{credentials:"include"})
    .then(r=>r.json())
    .then(d=>{window._catLabels=d.labels||{};})
    .catch(()=>{window._catLabels=window._catLabels||{};});
  return _catLabelsLoading;
}


// ═══════════════════════════════════════════════════════════════════════
//  🔍 v173 — FILTROS DE VAGAS: SISTEMA NOVO, ÚNICO (Envio Manual + Automático)
//  Ordem do dono (13/09/2026, reafirmada): apagar o sistema antigo e criar um
//  novo pesquisando o mercado (site oficial do DOL, Indeed/LinkedIn, boards
//  sazonais, Baymard/NN-g). Regras inegociáveis que este bloco cumpre:
//  • um filtro NUNCA elimina o outro: E entre dimensões, OU dentro da mesma
//    (Flórida OU Texas) — marcar uma 2ª opção do mesmo grupo sempre SOMA;
//  • contagem AO VIVO em 2 lugares: ao lado de CADA opção (calculada no
//    servidor com todos os OUTROS filtros aplicados — /api/vagas/filtros) e
//    no botão fixo "Ver N vagas"; a contagem é a verdade pós-filtro (já sem
//    as vagas enviadas/na fila — regra 8);
//  • opção que daria 0 fica cinza (não clicável); dimensão que a planilha
//    não tem (sem salário/data/e-mail publicado) some com aviso honesto;
//  • mobile-first: bottom sheet com rodapé fixo, chips removíveis fora do
//    painel, "Limpar tudo", alvos ≥44px, tudo via LANG_DICT (regra 6f).
//  O MESMO estado/painel serve os 2 contextos ("manual" = lista de vagas,
//  "auto" = passo 2 do robô); o objeto de filtros do automático viaja no
//  /api/auto/start e o servidor usa o MESMO motor no refill (regra 13).
// ═══════════════════════════════════════════════════════════════════════
// ⏳ v181 LOTE 6 (decisão do dono): o estado PADRÃO esconde a vaga cuja
// temporada JÁ TERMINOU (220 na H-2A hoje) — a pessoa gastava envio e limite
// diário com vaga que não existe mais. Não é um filtro escondido: um chip
// permanente sobre a lista diz quantas estão escondidas e mostra todas em 1
// clique. Vale igual pro robô (o Passo 2 nasce com o mesmo padrão).
function _vfEmpty(){return{q:"",estado:[],cidade:[],categoria:[],cargo:[],salarioMin:0,vagasMin:0,inicio:[],exp:[],temporada:[],visa:[],ocultarEncerradas:false,grupo:[],email:false,tipo:"all",ativa:false};}

const VF={ctx:"manual",st:{manual:_vfEmpty(),auto:_vfEmpty()},fac:{manual:null,auto:null},draft:null,seq:0,seqAplicado:0,timer:null,busca:{estado:"",cidade:"",cargo:""},mais:{},secs:[],facDraft:null};
const _VF_ESTADO_PT={FLORIDA:"Flórida","NEW YORK":"Nova York",CALIFORNIA:"Califórnia",PENNSYLVANIA:"Pensilvânia","NEW JERSEY":"Nova Jersey","NORTH CAROLINA":"Carolina do Norte","SOUTH CAROLINA":"Carolina do Sul",VIRGINIA:"Virgínia","WEST VIRGINIA":"Virgínia Ocidental","NEW MEXICO":"Novo México","NEW HAMPSHIRE":"Nova Hampshire",LOUISIANA:"Luisiana",HAWAII:"Havaí","NORTH DAKOTA":"Dakota do Norte","SOUTH DAKOTA":"Dakota do Sul",GEORGIA:"Geórgia","DISTRICT OF COLUMBIA":"Washington D.C.","PUERTO RICO":"Porto Rico"};
function _vfEstadoNome(v){const u=String(v||"").toUpperCase();if(_curLang==="pt"&&_VF_ESTADO_PT[u])return _VF_ESTADO_PT[u];return u.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());}
function _vfMeses(){return String(t('vf_meses')).split(",");}
// v181: rótulos das dimensões novas — sempre pelo dicionário (regra 6f)
function _vfExpLabel(v){return v===0?t('vf_exp_0'):t('vf_exp_ate').replace("{n}",v);}
function _vfTempLabel(v){return v==="futura"?t('vf_temp_futura'):v==="aberta"?t('vf_temp_aberta'):v==="encerrada"?t('vf_temp_encerrada'):t('vf_temp_semdata');}
// "2026-03" → "Mar/26". Aceita também o formato antigo (número 1-12), que
// ainda pode estar salvo no aparelho ou num job.filters de robô rodando.
function _vfMesLabel(x){
  const M=_vfMeses();
  if(x&&typeof x==="object"&&x.mes)return M[x.mes-1]+"/"+String(x.ano).slice(2);
  const s=String((x&&x.v!==undefined?x.v:x)||"");
  const am=s.match(/^(\d{4})-(\d{1,2})$/);
  if(am)return M[parseInt(am[2],10)-1]+"/"+am[1].slice(2);
  const m=parseInt(s,10);
  return (m>=1&&m<=12)?M[m-1]:s;
}

function _vfSheet(ctx){return ctx==="auto"?(autoSelectedSrc||""):tab;}
function _vfKey(ctx){return "h2b_vf_"+ctx+"_"+(_vfSheet(ctx)||"x");}
function _vfClone(st){return JSON.parse(JSON.stringify(st));}
function vfSave(ctx){try{localStorage.setItem(_vfKey(ctx),JSON.stringify(VF.st[ctx]));}catch(e){}}
// 🔎 v181 LOTE 5: a busca da barra (#q) É o filtro `q` do motor — uma verdade
// só. Antes ela vivia solta em `fQ` e o painel nem sabia que existia (o dono
// viu "TEXAS 821" no painel com a lista em 21). `fQ` continua como espelho
// da aba "Vagas ao Vivo" (a API do DOL não passa pelo motor de filtros).
function _vfSetQ(v){const q=String(v||"").trim();fQ=q;if(VF.st.manual)VF.st.manual.q=q;vfSave("manual");}
function _vfSyncQInput(){const el=g("#q");const q=(VF.st.manual&&VF.st.manual.q)||"";if(el&&el.value!==q)el.value=q;_vfSyncQClear();}
// 🔎 v182 LOTE 9: o × do campo de busca (o campo irmão da aba Enviadas já
// tinha) — a pessoa filtrava, saía da tela, voltava e não tinha onde clicar
// pra desfazer. Ele aparece só quando há texto, e limpar é UM clique.
function _vfSyncQClear(){const b=g("#q-clear");const has=!!(g("#q")&&g("#q").value);if(b)b.style.display=has?"flex":"none";if(has)g("#search-bar")?.classList.add("q-open");}
function qOpen(){g("#search-bar")?.classList.add("q-open");setTimeout(()=>g("#q")?.focus(),30);}
function qMaybeClose(){const q=g("#q");if(q&&!q.value.trim())g("#search-bar")?.classList.remove("q-open");}
function sortToggle(){const b=g("#search-bar");if(!b)return;const o=b.classList.toggle("sort-open");g("#btn-sort-open")?.setAttribute("aria-expanded",o?"true":"false");}
function limparBusca(){const el=g("#q");if(el)el.value="";_vfSetQ("");qSugClose();_vfSyncQClear();vfAfterChange("manual");el&&el.focus();}
// A fileira de filtros/ordenação rola na horizontal: a borda apagada só liga
// enquanto ainda há botão fora da tela (nunca mente dizendo que tem mais).
function _vfSyncScrollHint(){
  const r=g("#filters-row");if(!r)return;
  r.classList.toggle("has-more",r.scrollWidth-r.clientWidth-r.scrollLeft>6);
}

// Estado por planilha sobrevive a trocar de aba/voltar da vaga/recarregar
// (padrão LinkedIn f_* + lição do 13t: nunca perder o trabalho da pessoa).
function vfLoad(ctx){
  let st=null;try{const raw=localStorage.getItem(_vfKey(ctx));st=raw?JSON.parse(raw):null;}catch(e){st=null;}
  VF.st[ctx]=Object.assign(_vfEmpty(),st&&typeof st==="object"?st:{});
  if(ctx==="manual")VF.st[ctx].email=false; // v-LR4: o filtro 'só com e-mail' não existe mais (estado antigo do aparelho é ignorado)
  VF.fac[ctx]=null;
}
// 🔍 v181 LOTE 5 — o badge "🔍 N filtros" contava o que a tela NUNCA envia
// (tipo/ativa são decorativos fora da aba ao vivo) e ignorava a busca do
// manual, que agora vive em VF.st.manual.q. Agora espelha EXATAMENTE o
// `ativos()` do motor (mod-filtros.js) pros mesmos filtros que vão na query.
// 🛡️ v276: `email` NÃO conta — virou padrão PROTETOR do app (esconder vaga
// sem e-mail, impossível de aplicar), com chip próprio e permanente na
// tela, igual `ocultarEncerradas` — não é mais uma "escolha" do usuário.
function vfAtivos(st,ctx){
  let n=0;if(!st)return 0;
  for(const k of ["estado","cidade","categoria","cargo","inicio","grupo"])if((st[k]||[]).length)n++;
  if(st.salarioMin>0)n++;if(st.vagasMin>0)n++;
  if(st.q)n++;
  return n;
}

// Query string pro servidor — a MESMA pra lista (/api/sheet-meta), pra
// contagem (/api/vagas/filtros) e pra montar a fila do robô.
function vfParams(ctx,st){
  st=st||VF.st[ctx];const p=new URLSearchParams();
  for(const k of ["estado","cidade","categoria","cargo","grupo","temporada","visa"])(st[k]||[]).forEach(v=>p.append(k,v));
  (st.inicio||[]).forEach(m=>p.append("inicio",String(m)));
  (st.exp||[]).forEach(v=>p.append("exp",String(v)));
  // padrão do app (esconder temporada encerrada) — declarado por chip próprio
  if(st.ocultarEncerradas&&!(st.temporada||[]).length)p.set("ocultarEncerradas","1");

  if(st.salarioMin>0)p.set("salarioMin",String(st.salarioMin));
  if(st.vagasMin>0)p.set("vagasMin",String(st.vagasMin));
  // 🛡️ v276: SEMPRE explícito (nunca omitido) — o robô só manda pra quem tem
  // e-mail (auto=sempre 1); no manual, "0" é a única forma de o usuário ver
  // de propósito vaga sem e-mail (o servidor agora protege por padrão
  // quando o parâmetro nem chega, então depender de omissão não abre mais
  // essa porta).
  p.set("email",(ctx==="auto"||st.email)?"1":"0");
  // 🔎 v181 LOTE 5 (bug real do dono): o painel dizia "TEXAS 821" enquanto a
  // lista, com a MESMA busca, tinha 21 — `q` só era enviado no contexto
  // "auto", então o rodapé "Ver N vagas", a contagem de CADA opção e os chips
  // ignoravam por completo o que a pessoa digitou. O motor nunca teve essa
  // limitação; era a tela que não mandava. Agora vai nos DOIS contextos.
  if(st.q)p.set("q",st.q);
  return p;
}

async function vfFetch(ctx,st){
  const sheet=_vfSheet(ctx);if(!sheet)return null;
  // 🐛 v224: `st` só vem preenchido quando quem chama é o PAINEL (vfRefresh,
  // com VF.draft) — a contagem do que já está APLICADO (vfCountManual/
  // vfAutoCount, fora do painel) chama sem 2º argumento. As duas dividiam UM
  // seq só: abrir o painel e mexer num filtro enquanto uma contagem do
  // aplicado terminava (ou vice-versa) fazia a resposta CERTA do painel ser
  // descartada como "antiga" só porque uma chamada de OUTRO motivo tinha
  // incrementado o contador — o painel ficava preso mostrando o número
  // anterior (caso real: limpar tudo depois de escolher um estado, e o
  // painel continuar contando como se o estado ainda estivesse marcado).
  // Agora cada motivo tem o seu contador — só compete com ele mesmo.
  const painel=!!st;
  st=st||VF.st[ctx];
  const p=vfParams(ctx,st);p.set("sheet",sheet);p.set("hideSent","1");
  if(VF.busca.cargo)p.set("cargoBusca",VF.busca.cargo);
  if(VF.busca.cidade)p.set("cidadeBusca",VF.busca.cidade);
  const chave=painel?"seq":"seqAplicado";
  const seq=++VF[chave];
  // ⏱️ v181 LOTE 5: TODAS as opções do painel vêm desta rota — no celular em
  // rede ruim a promessa ficava pendurada e o painel abria vazio com spinner
  // eterno. 8s e o erro aparece clicável, igual a lista já fazia.
  const ctl=(typeof AbortController!=="undefined")?new AbortController():null;
  const tmr=ctl?setTimeout(()=>{try{ctl.abort();}catch(e){}},8000):null;
  let d=null;
  try{
    const r=await fetch("/api/vagas/filtros?"+p,{credentials:"include",signal:ctl?ctl.signal:undefined});
    d=await r.json();
  }finally{if(tmr)clearTimeout(tmr);}
  if(seq!==VF[chave])return null; // resposta antiga (do MESMO motivo) — descarta
  return d&&d.ok?d:null;
}

// ── Painel (bottom sheet) ────────────────────────────────────────────────
function vfOpen(ctx){
  ctx=ctx==="auto"?"auto":"manual";
  if(ctx==="auto"&&!autoSelectedSrc){toast(t('vf_pick_source'),"r");return;}
  const ov=g("#vf-overlay");if(!ov)return;
  VF.ctx=ctx;VF.draft=_vfClone(VF.st[ctx]);VF.busca={estado:"",cidade:"",cargo:""};VF.mais={};VF.facDraft=null;
  g("#vf-title").textContent=ctx==="auto"?t('vf_title_auto'):t('vf_title');
  ov.classList.remove("gone");
  _vfBuildSecs();
  vfRefresh(true);
  // ♿ v182 LOTE 9: o painel tinha role=dialog mas o foco continuava no body —
  // o Tab passeava pela página de trás e o Escape não fechava nada. Agora o
  // foco entra no painel ao abrir e VOLTA pro botão que o abriu ao fechar.
  VF.foco=document.activeElement;
  setTimeout(()=>{const alvo=ov.querySelector("#vf-body input,#vf-body button,#vf-clear");if(alvo&&typeof alvo.focus==="function")alvo.focus();},60);
}
function vfClose(){
  const ov=g("#vf-overlay");if(ov)ov.classList.add("gone");
  VF.draft=null;
  const voltar=VF.foco;VF.foco=null;
  if(voltar&&typeof voltar.focus==="function"&&document.contains(voltar))try{voltar.focus();}catch(e){}
}
// 🐛 v224: "Limpar tudo" existia em 2 lugares (cabeçalho do painel = mexe só
// no RASCUNHO; chip fora do painel/tela vazia = mexe só no filtro JÁ
// APLICADO) sem nenhuma ponte entre os dois — limpar por um nunca refletia
// no outro. Reaplicar depois de "limpar" pelo cabeçalho sem querer trazia
// de volta o filtro antigo (o aplicado nunca tinha sido tocado), e limpar
// pelo chip de fora enquanto o painel estava aberto editando outro filtro
// não desmarcava as opções na tela (o rascunho nunca tinha sido tocado).
// As duas agora sempre zeram OS DOIS estados — o rascunho só quando o
// painel está mesmo aberto neste contexto.
function vfClearDraft(){
  VF.draft=_vfEmpty();if(VF.ctx==="auto")VF.draft.email=true;
  _vfBuildSecs();vfRefresh(true);
  const ctx=VF.ctx;VF.st[ctx]=_vfEmpty();vfSave(ctx);vfAfterChange(ctx);
}
function vfApply(){
  if(!VF.draft)return vfClose();
  const ctx=VF.ctx;VF.st[ctx]=_vfClone(VF.draft);vfSave(ctx);
  vfClose();vfAfterChange(ctx);
}
// Toda mudança no painel → estado do rascunho + contagens novas (debounce
// curto; nunca recarrega a lista por trás — "frozen filters" é proibido).
function vfRefresh(imediato){
  clearTimeout(VF.timer);
  VF.timer=setTimeout(async()=>{
    _vfRenderSecs(VF.facDraft); // re-pinta a seleção na hora (otimista)
    const foot=g("#vf-apply");if(foot)foot.classList.add("vf-wait");
    try{const d=await vfFetch(VF.ctx,VF.draft);if(!d||!VF.draft)return;VF.facDraft=d;_vfRenderSecs(d);_vfRenderFoot(d);}
    // 🛑 v181 LOTE 5: o catch só trocava o rodapé e o corpo ficava vazio, mudo
    // e com spinner PRA SEMPRE — o usuário concluía que o site não tem filtro.
    // Mesmo padrão que a lista já usava: erro honesto e clicável.
    catch(e){_vfRenderErro();_vfRenderFoot(null);}
    finally{const f2=g("#vf-apply");if(f2)f2.classList.remove("vf-wait");}

  },imediato?0:180);
}
// Seções (ordem = prioridade da pesquisa: tipo de trabalho, estado, salário,
// mês de início, cidade/região, cargo, vagas abertas, e-mail, Double Pro).
const VF_SECS=[
  {k:"q",ico:"🔎"}, // v181: também no manual — a busca da barra é o MESMO filtro `q`

  {k:"categoria",ico:"📂"},
  {k:"exp",ico:"🧰"},        // v181: "não exige experiência" é a 1ª pergunta de quem nunca foi
  {k:"estado",ico:"📍",busca:"estado"},
  {k:"salario",ico:"💰"},
  {k:"temporada",ico:"🗓️"},  // v181: "ainda vai começar / já começou / encerrada"
  {k:"inicio",ico:"📅"},
  {k:"visa",ico:"🛂"},       // v181: só aparece em planilha com os 2 vistos misturados

  {k:"cidade",ico:"🏙️",busca:"cidade"},
  {k:"cargo",ico:"🏷️",busca:"cargo"},
  {k:"vagas",ico:"👥"},
  {k:"email",ico:"✉️",manual:true},
  {k:"grupo",ico:"🎟️",dp:true},
];
function _vfBuildSecs(){
  const body=g("#vf-body");if(!body)return;
  const secs=VF_SECS.filter(s=>{
    if(s.auto&&VF.ctx!=="auto")return false;
    if(s.manual&&VF.ctx!=="manual")return false;
    return true;
  });
  VF.secs=secs;
  body.innerHTML=secs.map(s=>`
    <section class="vf-sec" id="vf-sec-${esc(s.k)}">
      <div class="vf-sec-hd"><span>${esc(s.ico)} ${esc(t('vf_sec_'+s.k))}</span><span class="vf-sec-n" id="vf-secn-${esc(s.k)}"></span></div>
      ${s.k==="q"?`<input class="vf-search" id="vf-q" type="search" value="${esc(VF.draft.q||"")}" placeholder="${esc(t('vf_q_ph'))}" oninput="VF.draft.q=this.value.trim();vfRefresh()">`:""}
      ${s.busca?`<input class="vf-search" id="vf-busca-${esc(s.busca)}" type="search" placeholder="${esc(t('vf_search_'+s.busca))}" oninput="vfBusca('${esc(s.busca)}',this.value)">`:""}
      <div class="vf-opts" id="vf-opts-${esc(s.k)}"></div>
    </section>`).join("");
}
// ⌨️ v182 LOTE 9: Escape fecha o painel (reaproveitando vfClose, que já devolve
// o foco pro botão) e a fileira de filtros avisa que ainda tem botão fora da
// tela. Um listener só, registrado no carregamento.
document.addEventListener("DOMContentLoaded",()=>{
  document.addEventListener("keydown",(e)=>{
    // 🦯 v257 (achado de auditoria — Média): <div role="button" tabindex="0">
    // (cards da Home, incl. #home-auto-card) ficava FOCÁVEL por Tab mas Enter/
    // Espaço não ativavam nada — diferente de um <button> nativo, um <div> não
    // dispara onclick nessas teclas sozinho. Delegado aqui (1 listener só, o
    // mesmo já usado pro Escape) pra valer pra qualquer role="button" atual ou
    // futuro, sem precisar de onkeydown repetido em cada card.
    if((e.key==="Enter"||e.key===" ")&&e.target?.getAttribute?.("role")==="button"){
      e.preventDefault();e.target.click();return;
    }
    if(e.key!=="Escape")return;
    const ov=g("#vf-overlay");
    if(ov&&!ov.classList.contains("gone")){e.preventDefault();vfClose();return;}
    // ♿ v279: mesma proteção pro #modal (Enviar Candidatura) — não fechava
    // no Escape, só clicando fora ou no X.
    const md=g("#modal");
    if(md&&!md.classList.contains("gone")){e.preventDefault();closeModal();return;}
    // ♿ v281 (achado de auditoria — Alta): mesma proteção pros overlays que
    // JÁ fecham no clique-fora mas nunca tiveram Escape — extensão do MESMO
    // listener global (v182 LOTE 9), nunca um 2º listener. Ficam de fora de
    // propósito os overlays sem clique-fora (#wpp-required-overlay,
    // #terms-overlay, #cv-prompt-overlay, #success-overlay) — não têm X nem
    // fecham clicando fora porque são gates obrigatórios ou confirmações
    // com fluxo próprio; Escape neles seria abrir uma saída que o produto
    // nunca ofereceu.
    const pe=g("#profile-editor-overlay");
    if(pe&&!pe.classList.contains("gone")){e.preventDefault();closeProfileEditor();return;}
    const pf=g("#pf-overlay");
    if(pf&&!pf.classList.contains("gone")){e.preventDefault();closePreflight();return;}
    if(_isAutoModalOpen()){e.preventDefault();closeAutoModal();return;}
    const ld=g("#log-detail-overlay");
    if(ld&&ld.style.display==="flex"){e.preventDefault();closeLogDetail();return;}
    const tro=g("#tour-overlay");
    if(tro&&!tro.classList.contains("gone")){e.preventDefault();closeTour();return;}
    const mm=g("#more-menu-overlay");
    if(mm&&!mm.classList.contains("gone")){e.preventDefault();mm.classList.add("gone");return;}
    const da=g("#del-acc-m");
    if(da&&!da.classList.contains("gone")){e.preventDefault();closeDeleteAccountModal();return;}
    // ♿ v286 (achado de auditoria contínua — Alta, ARMADILHA de teclado):
    // #mob-detail (painel full-screen de detalhe de vaga no mobile) só
    // fechava pelo clique no .mob-back — sem Escape e (até o v285-anterior
    // deste mesmo achado) sem tabindex nele. Como o .jcard já é focável
    // (v278/#164), um usuário de teclado conseguia ABRIR esse painel mas
    // ficava PRESO dentro dele.
    const mdt=g("#mob-detail");
    if(mdt&&mdt.classList.contains("show")){e.preventDefault();closeMobDetail();return;}
    // 🚨 v237: mesma proteção pro #auth-gate (achado de auditoria — Alta,
    // não tinha NENHUM jeito de fechar antes deste commit).
    const ag=g("#auth-gate");
    if(ag&&ag.classList.contains("open")){e.preventDefault();closeAuthGate();}
  });
  const fr=g("#filters-row");
  if(fr){fr.addEventListener("scroll",_vfSyncScrollHint,{passive:true});window.addEventListener("resize",_vfSyncScrollHint);setTimeout(_vfSyncScrollHint,300);}
  _vfSyncQClear();
});
function vfBusca(dim,v){
  VF.busca[dim]=String(v||"").trim();
  if(dim==="estado"){_vfRenderSecs(VF.facDraft);return;} // lista de estados já veio inteira — filtra local
  vfRefresh(); // cidade/cargo: busca no servidor (listas longas)
}
function vfMais(k){VF.mais[k]=!VF.mais[k];_vfRenderSecs(VF.facDraft);}
// Alterna uma opção (multi) / define valor (limiar) no RASCUNHO
function vfSet(dim,v){
  const d=VF.draft;if(!d)return;
  if(dim==="salarioMin"||dim==="vagasMin"){d[dim]=(d[dim]===+v)?0:+v;}
  else if(dim==="email"||dim==="ativa"){d[dim]=!d[dim];}
  else if(dim==="tipo"){d.tipo=v;}
  else if(dim==="inicio"){const i=d.inicio.indexOf(v);if(i>=0)d.inicio.splice(i,1);else d.inicio.push(v);d.inicio.sort();}
  else if(dim==="exp"){const m=+v;const arr=d.exp||(d.exp=[]);const i=arr.indexOf(m);if(i>=0)arr.splice(i,1);else arr.push(m);arr.sort((a,b)=>a-b);}

  else{const arr=d[dim]||(d[dim]=[]);const i=arr.indexOf(v);if(i>=0)arr.splice(i,1);else{ arr.push(v);} }
  vfRefresh();
}
const _vfAttr=v=>JSON.stringify(String(v)).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
const _vfOpt=(dim,v,label,n,on,disp)=>{
  const off=(n===0&&!on);
  const cnt=(typeof n==="number")?`<span class="n">${n.toLocaleString("pt-BR")}</span>`:"";
  // v182 LOTE 9: `aria-pressed` — a seleção era comunicada SÓ por cor, então
  // quem usa leitor de tela não tinha como saber o que já está marcado.
  return `<button type="button" class="vf-opt${on?" on":""}${off?" off":""}" aria-pressed="${on?"true":"false"}" ${off?'disabled aria-disabled="true"':""} onclick="vfSet('${dim}',${_vfAttr(v)})">${esc(label)}${cnt}</button>`;
};
function _vfRenderSecs(d){
  const st=VF.draft;if(!st)return;
  if(d){const er=g("#vf-erro");if(er)er.remove();} // v181: chegou dado → some o aviso de erro

  const fac=d?d.facetas:null,disp=d?d.disponibilidade:null;
  const setN=(k,txt)=>{const el=g("#vf-secn-"+k);if(el)el.textContent=txt||"";};
  const show=(k,vis)=>{const el=g("#vf-sec-"+k);if(el)el.style.display=vis?"":"none";};
  const opts=(k,html)=>{const el=g("#vf-opts-"+k);if(el)el.innerHTML=html;};
  const maisBtn=(k,resto)=>resto>0?`<button type="button" class="vf-more" onclick="vfMais('${k}')">${VF.mais[k]?esc(t('vf_less')):esc(t('vf_more')).replace("{n}",resto)}</button>`:"";
  const lim=(k,arr,base)=>VF.mais[k]?arr:arr.slice(0,base);
  // 🙈 v181 LOTE 6 — REGRA ÚNICA: dimensão com menos de 2 valores distintos
  // não separa NADA (marcar a única opção não muda uma vaga sequer). Antes só
  // o status tinha essa proteção, e as outras sumiam caladas quando a planilha
  // não tinha o dado. Agora a régua é a mesma pra todas — e a seção explica o
  // motivo em vez de desaparecer sem dizer nada.
  // ⏳ v182 LOTE 9 — DIMENSÃO SEM DADO FALA, NÃO SOME. Salário e e-mail já
  // avisavam em âmbar ("o governo ainda não publicou") desde o v173; cidade,
  // mês de início, cargo, vagas abertas, experiência e temporada simplesmente
  // DESAPARECIAM. Em jan2026/jul2025 isso apagava seções inteiras do painel e
  // quem vinha da H-2A concluía que o filtro quebrou. Mesmo aviso pra todas.
  const _semDado=(k,chave)=>{show(k,true);setN(k,"");opts(k,`<div class="vf-note vf-note-warn">⏳ ${esc(t(chave))}</div>`);};
  const _soUmValor=(k,sel,rotulo)=>{
    const dn=disp?disp[k+"Distintos"]:undefined;
    // v182 LOTE 9 (achado na revisão real no Chromium): com ZERO valor distinto
    // isto escondia a seção CALADA — e era justamente o caso de "a planilha não
    // tem esse dado", que agora tem aviso próprio. Só 1 valor distinto continua
    // sendo assunto desta função.
    if(dn===undefined||dn===0||dn>=2||(sel&&sel.length))return false;
    if(dn===1&&rotulo){show(k,true);setN(k,"");
      opts(k,`<div class="vf-note">${esc(t('vf_um_valor').replace("{v}",rotulo))}</div>`);}
    else show(k,false);
    return true;
  };

  // 🔎 palavra-chave (só automático — no manual a busca mora na barra)
  setN("q",st.q?"1":"");
  // 📂 tipo de trabalho
  {
    const list=fac?fac.categoria:[];
    const sel=st.categoria;
    if(!fac||!_soUmValor("categoria",sel,(list[0]&&(list[0].label||list[0].v))||"")){
      const ordered=[...list.filter(x=>sel.includes(x.v)),...list.filter(x=>!sel.includes(x.v))];
      const vis=lim("categoria",ordered,8);
      opts("categoria",vis.map(x=>_vfOpt("categoria",x.v,x.label||x.v,x.n,sel.includes(x.v))).join("")+maisBtn("categoria",ordered.length-vis.length));
      setN("categoria",sel.length?String(sel.length):"");
      show("categoria",!disp||disp.categoria>0||sel.length);
    }
  }
  // 🧰 v181: experiência exigida (meses) — "não exige experiência" é o maior
  // filtro que os dados já sustentavam e o site não tinha.
  {
    const sel=st.exp||[];
    if(!fac){show("exp",false);}
    else if(disp.exp===0&&!sel.length){_semDado("exp",'vf_no_exp');} // planilha sem o dado
    else if(!_soUmValor("exp",sel,(fac.exp&&fac.exp.length?_vfExpLabel(fac.exp[0].v):""))){
      show("exp",true);
      const lst=(fac.exp||[]).filter(x=>x.n>0||sel.includes(x.v));
      opts("exp",lst.map(x=>_vfOpt("exp",x.v,_vfExpLabel(x.v),x.n,sel.includes(x.v))).join("")+
        (fac.expSemDado>0?`<div class="vf-note">${esc(t('vf_exp_sem').replace("{n}",Number(fac.expSemDado).toLocaleString("pt-BR")))}</div>`:""));
      setN("exp",sel.length?String(sel.length):"");
    }
  }
  // 🗓️ v181: temporada (ainda vai começar / já começou / encerrada)
  {
    const sel=st.temporada||[];
    if(!fac){show("temporada",false);}
    else if(disp.temporada===0&&!sel.length){_semDado("temporada",'vf_no_temporada');} // planilha sem data
    else if(!_soUmValor("temporada",sel,(fac.temporada||[]).filter(x=>x.n>0).map(x=>_vfTempLabel(x.v))[0]||"")){
      show("temporada",true);
      const lst=(fac.temporada||[]).filter(x=>x.n>0||sel.includes(x.v));
      opts("temporada",lst.map(x=>_vfOpt("temporada",x.v,_vfTempLabel(x.v),x.n,sel.includes(x.v))).join("")+
        (st.ocultarEncerradas&&!sel.length?`<div class="vf-note">${esc(t('vf_temp_nota'))}</div>`:""));
      setN("temporada",sel.length?String(sel.length):"");
    }
  }

  // 📍 estado
  {
    const sel=st.estado;const list=fac?fac.estado:[];
    if(!fac||!_soUmValor("estado",sel,list[0]?_vfEstadoNome(list[0].v):"")){
      show("estado",true);
      const q=VF.busca.estado.toLowerCase();
      const ordered=[...list.filter(x=>sel.includes(x.v)),...list.filter(x=>!sel.includes(x.v))].filter(x=>!q||x.v.toLowerCase().includes(q)||_vfEstadoNome(x.v).toLowerCase().includes(q));
      const vis=q?ordered:lim("estado",ordered,8);
      opts("estado",vis.map(x=>_vfOpt("estado",x.v,_vfEstadoNome(x.v),x.n,sel.includes(x.v))).join("")+(q?"":maisBtn("estado",ordered.length-vis.length)));
      setN("estado",sel.length?String(sel.length):"");
    }
  }
  // 🛂 v181: tipo de visto — só aparece quando a planilha tem os DOIS
  {
    const sel=st.visa||[];
    if(!fac){show("visa",false);}
    else if(!_soUmValor("visa",sel,(fac.visa&&fac.visa[0]&&fac.visa[0].v)||"")){
      show("visa",true);
      opts("visa",(fac.visa||[]).map(x=>_vfOpt("visa",x.v,(x.v==="H-2A"?"🌾 ":"🔧 ")+x.v,x.n,sel.includes(x.v))).join(""));
      setN("visa",sel.length?String(sel.length):"");
    }
  }

  // 💰 salário mínimo por hora
  {
    const el=g("#vf-opts-salario");
    if(fac){
      if(disp.salario===0&&!st.salarioMin){opts("salario",`<div class="vf-note vf-note-warn">⏳ ${esc(t('vf_no_salary'))}</div>`);}
      else{
        const lims=fac.salario.limiares.filter(l=>l.n>0||st.salarioMin===l.v);
        // v179: $12 e $15 entram na régua preferida — na H-2A são 4.405 e
        // 2.604 vagas e nenhuma delas era marcável (a lista cortava os dois).
        const pref=[12,14,15,16,18,20,22,25,28,30];
        let chosen=lims.filter(l=>pref.includes(l.v));if(chosen.length<3)chosen=lims;
        chosen=chosen.slice(0,8);
        const faixa=fac.salario.comSalario?`<div class="vf-note">${esc(t('vf_faixa').replace("{min}",fac.salario.min).replace("{max}",fac.salario.max).replace("{med}",fac.salario.mediana))}</div>`:"";
        opts("salario",chosen.map(l=>_vfOpt("salarioMin",l.v,t('vf_wage_more').replace("{v}",l.v),l.n,st.salarioMin===l.v)).join("")+faixa);
      }
    } else if(el&&!el.innerHTML)opts("salario",`<span class="spin spin-sm"></span>`);
    setN("salario",st.salarioMin>0?"$"+st.salarioMin+"+":"");
  }
  // 📅 mês de início — v181: COM ANO ("Mar/26"). Sem o ano, "Mar 1.114" na
  // H-2A fazia a pessoa entender "vou começar em março" quando estava
  // filtrando contratos que COMEÇARAM em março. Os meses inteiramente no
  // passado ficam agrupados no fim (visíveis, nunca escondidos).
  {
    const sel=st.inicio||[];
    if(!fac){show("inicio",false);}
    else if(!(disp.inicio>0||sel.length)){_semDado("inicio",'vf_no_inicio');}
    else if(!_soUmValor("inicio",sel,fac.inicio&&fac.inicio[0]?_vfMesLabel(fac.inicio[0]):"")){
      show("inicio",true);
      const list=fac.inicio||[];
      const fut=list.filter(x=>!x.passado),pas=list.filter(x=>x.passado).reverse();
      const selecionados=list.filter(x=>sel.includes(x.v)&&x.passado);
      const vis=VF.mais.inicio?[...fut,...pas]:(fut.length?[...fut,...selecionados]:pas.slice(0,8));
      const resto=VF.mais.inicio?0:(fut.length?pas.length-selecionados.length:pas.length-vis.length);
      opts("inicio",vis.map(x=>_vfOpt("inicio",x.v,_vfMesLabel(x),x.n,sel.includes(x.v))).join("")+
        (resto>0?`<button type="button" class="vf-more" onclick="vfMais('inicio')">${esc(t('vf_meses_passados').replace("{n}",resto))}</button>`:"")+
        (VF.mais.inicio?`<button type="button" class="vf-more" onclick="vfMais('inicio')">${esc(t('vf_less'))}</button>`:""));
      setN("inicio",sel.length?String(sel.length):"");
    }
  }

  // 🏙️ cidade / região
  {
    const sel=st.cidade;
    if(fac&&!VF.busca.cidade&&_soUmValor("cidade",sel,(fac.cidade&&fac.cidade[0])?_vfCidadeLabel(fac.cidade[0].v,fac.cidade[0].label,fac.cidade[0].estado):"")){/* 1 cidade só: a seção explica */}
    else if(fac){
      const has=disp.cidade>0||sel.length;
      if(!has){_semDado("cidade",'vf_no_cidade');}else show("cidade",has);
      if(has){

        const regs=(fac.regiao||[]).filter(r=>r.n>0||sel.includes(r.v));
        const cities=fac.cidade||[];
        const ordered=[...cities.filter(x=>sel.includes(x.v)),...cities.filter(x=>!sel.includes(x.v))];
        const vis=VF.busca.cidade?ordered:lim("cidade",ordered,8);
        let html="";
        if(regs.length&&!VF.busca.cidade)html+=`<div class="vf-sub">${esc(t('vf_regions'))}</div>`+regs.slice(0,8).map(r=>_vfOpt("cidade",r.v,r.v.replace(/\b\w/g,c=>c.toUpperCase()),r.n,sel.includes(r.v))).join("");
        html+=(regs.length&&!VF.busca.cidade?`<div class="vf-sub">${esc(t('vf_cities'))}</div>`:"")+vis.map(x=>_vfOpt("cidade",x.v,_vfCidadeLabel(x.v,x.label,x.estado),x.n,sel.includes(x.v))).join("")+(VF.busca.cidade?"":maisBtn("cidade",ordered.length-vis.length));
        if(!vis.length&&!regs.length)html+=`<div class="vf-note">${esc(t('vf_nothing'))}</div>`;
        opts("cidade",html);
      }
    } else show("cidade",false);
    setN("cidade",sel.length?String(sel.length):"");
  }
  // 🏷️ cargo específico
  {
    const sel=st.cargo;
    if(fac&&!VF.busca.cargo&&_soUmValor("cargo",sel,(fac.cargo&&fac.cargo[0])?(fac.cargo[0].label||fac.cargo[0].v):"")){/* 1 cargo só: a seção explica */}
    else if(fac){
      const has=disp.cargo>0||sel.length;
      if(!has){_semDado("cargo",'vf_no_cargo');}else show("cargo",has);
      if(has){

        const list=fac.cargo||[];
        const ordered=[...list.filter(x=>sel.includes(x.v)),...list.filter(x=>!sel.includes(x.v))];
        const vis=VF.busca.cargo?ordered:lim("cargo",ordered,8);
        opts("cargo",vis.map(x=>_vfOpt("cargo",x.v,x.label||x.v,x.n,sel.includes(x.v))).join("")+(VF.busca.cargo?"":maisBtn("cargo",ordered.length-vis.length))+(!vis.length?`<div class="vf-note">${esc(t('vf_nothing'))}</div>`:""));
      }
    } else show("cargo",false);
    setN("cargo",sel.length?String(sel.length):"");
  }
  // 👥 vagas abertas na empresa (trabalhadores solicitados)
  {
    if(fac){
      const has=disp.vagas>0||st.vagasMin>0;
      if(!has){_semDado("vagas",'vf_no_vagas');}else show("vagas",has);
      if(has)opts("vagas",fac.vagas.limiares.filter(l=>l.v>1&&(l.n>0||st.vagasMin===l.v)).map(l=>_vfOpt("vagasMin",l.v,t('vf_workers_more').replace("{v}",l.v),l.n,st.vagasMin===l.v)).join(""));
    } else show("vagas",false);
    setN("vagas",st.vagasMin>0?st.vagasMin+"+":"");
  }
  // ✉️ v-LR4 (dono, 07/11/2026): o filtro "só com e-mail" NÃO existe mais.
  // Vaga sem e-mail continua na lista, sempre no FINAL (o servidor ordena),
  // com o aviso "contate pelo telefone ou site" — e nunca entra na fila.
  show("email",false);
  // 💎 Double Pro: grupo da loteria — só quando a planilha tem o dado
  // v209/v210: a seção "status no DOL" (Certified/Pending/Withdrawn/Denied/
  // Expired) foi REMOVIDA — regra 0.2 (nenhum status de vaga pro usuário,
  // "expirada" citada nominalmente) cobre isso tanto quanto o badge ativa/
  // inativa; era dado real do governo, mas a regra é sobre nunca comunicar
  // esse conceito, não sobre a veracidade do dado.
  {
    const isDP=!!(d&&d.isDP);
    for(const k of ["grupo"]){
      const sel=st[k];
      if(!fac){show(k,false);continue;}
      const list=fac[k]||[];
      // v181: pra quem é DP, a seção só aparece se houver opção DE VERDADE
      // com os outros filtros aplicados — em jul2026 (0 e-mail) o grupo
      // abria VAZIO, sem nenhuma opção clicável, porque nenhuma vaga passa
      // no "só com e-mail".
      const has=(((disp[k+"Distintos"]||0)>1)||sel.length)&&(!isDP||list.length>0);
      show(k,has);

      if(!has)continue;
      if(!isDP){opts(k,`<div class="vf-note vf-note-lock">🔒 ${esc(t('vf_dp_lock'))} <span class="vf-link" onclick="vfClose();sv('plans')">${esc(t('vf_see_plans'))}</span></div>`);continue;}
      // v181: "Grupo A" não explica NADA pra um leigo — e é justamente um
      // filtro de plano pago (argumento de venda). Uma linha em PT claro.
      opts(k,list.map(x=>_vfOpt(k,x.v,t('vf_grupo_lbl').replace("{g}",x.v),x.n,sel.includes(x.v))).join("")+
        `<div class="vf-note">${esc(t('vf_grupo_expl'))}</div>`);

      setN(k,sel.length?String(sel.length):"");
    }
  }
}
// 🛑 v181 LOTE 5: painel sem opção nenhuma porque a rede falhou → mensagem
// honesta e clicável no CORPO do painel (não só no rodapé), matando o
// spinner do salário que ficava girando pra sempre.
function _vfRenderErro(){
  const body=g("#vf-body");if(!body)return;
  const antiga=g("#vf-erro");if(antiga)antiga.remove();
  const div=document.createElement("div");
  div.id="vf-erro";div.className="vf-note vf-note-warn";
  div.innerHTML=esc(t('vf_erro'))+' <span class="vf-link" onclick="vfRefresh(true)">'+esc(t('vf_erro_btn'))+'</span>';
  body.insertBefore(div,body.firstChild);
  const sp=g("#vf-opts-salario");if(sp&&sp.innerHTML.includes("spin"))sp.innerHTML="";
}
// 🗓️ v181 LOTE 5: "Começa logo" e "Recentes" ordenam por DATA — em planilha
// sem data nenhuma (jan2026/jul2025: 11.446 vagas) o botão acendia e não
// fazia nada. Some quando a planilha não tem data, e a ordenação volta pro
// padrão se era uma dessas.
function _vfSyncSortBtns(){
  const d=VF.fac.manual;const semData=!!(d&&d.disponibilidade&&d.disponibilidade.inicio===0);
  for(const id of ["so-start","so-desc"]){const b=g("#"+id);if(b)b.style.display=semData?"none":"";}
  if(semData&&(fSort==="start"||fSort==="desc"))setSort("random");
}
function _vfRenderFoot(d){

  const btn=g("#vf-apply");if(!btn)return;
  const clear=g("#vf-clear");if(clear)clear.style.display=vfAtivos(VF.draft)?"":"none";
  if(!d){btn.innerHTML=`<span>${esc(t('vf_apply_simple'))}</span>`;btn.classList.remove("vf-zero-btn");return;}
  const n=d.total||0;
  const txt=(VF.ctx==="auto"?t('vf_apply_auto'):t('vf_apply')).replace("{n}",n.toLocaleString("pt-BR"));
  const de=d.totalBase>n?` <small>${esc(t('vf_of').replace("{m}",d.totalBase.toLocaleString("pt-BR")))}</small>`:"";
  btn.innerHTML=`<span>${esc(txt)}</span>${de}`;
  btn.classList.toggle("vf-zero-btn",n===0);
  const zero=g("#vf-zero");if(zero){zero.style.display=(n===0&&vfAtivos(VF.draft))?"":"none";zero.textContent=t('vf_zero');}
}
// ── Fora do painel: chips removíveis + badge + efeitos ───────────────────
function _vfChipList(ctx){return _vfChipsDe(VF.st[ctx],ctx);}
// v182 LOTE 9: os rótulos dos chips passaram a sair de um estado QUALQUER (não
// só do VF.st) — o rótulo sai das mesmas palavras da tela, de qualquer estado de filtro.
function _vfChipsDe(st,ctx){
  const M=_vfMeses();const c=[];
  if(!st)return c;
  const push=(dim,v,lbl,cor)=>c.push({dim,v,lbl,cor});
  if(st.q)push("q","","🔎 "+st.q,"var(--purple)"); // v181: também no manual (a busca é um filtro como outro qualquer)

  st.categoria.forEach(v=>push("categoria",v,"📂 "+_vfCatLabel(v),"var(--purple)"));
  st.estado.forEach(v=>push("estado",v,"📍 "+_vfEstadoNome(v),"var(--blue)"));
  if(st.salarioMin>0)push("salarioMin","","💰 "+t('vf_wage_more').replace("{v}",st.salarioMin),"var(--green)");
  if((st.exp||[]).length)push("exp","","🧰 "+_vfExpLabel(Math.max.apply(null,st.exp)),"var(--green)");
  if((st.temporada||[]).length)push("temporada","","🗓️ "+st.temporada.map(v=>_vfTempLabel(v)).join(", "),"var(--blue)");
  if((st.visa||[]).length)push("visa","","🛂 "+st.visa.join(", "),"var(--blue)");
  if(st.inicio.length)push("inicio","","📅 "+st.inicio.map(m=>_vfMesLabel(m)).join(", "),"var(--blue)");

  st.cidade.forEach(v=>push("cidade",v,"🏙️ "+_vfCidadeLabel(v),"var(--blue)"));
  if(st.cargo.length)push("cargo","","🏷️ "+(st.cargo.length===1?_vfCargoLabel(st.cargo[0],ctx):t('vf_n_cargos').replace("{n}",st.cargo.length)),"var(--purple)");

  if(st.vagasMin>0)push("vagasMin","","👥 "+t('vf_workers_more').replace("{v}",st.vagasMin),"var(--green)");

  if(st.grupo.length)push("grupo","","🎟️ "+st.grupo.join(","),"#d97706");
  // v181: o "só com e-mail" DESLIGADO é o filtro mais consequente da tela
  // (a lista passa a incluir vaga em que é impossível se candidatar) e não
  // deixava rastro nenhum — sem chip, sem badge, sem "Limpar tudo".

  // ⏳ v181 (decisão do dono): chip PERMANENTE e honesto do padrão que esconde
  // a temporada encerrada — com o número REAL vindo da faceta (que é calculada
  // sem o próprio filtro) e "mostrar" em 1 clique. Só aparece quando há de
  // fato vaga escondida; transparência total, nunca um corte silencioso.
  if(st.ocultarEncerradas&&!(st.temporada||[]).length){
    const fc=VF.fac[ctx];
    const enc=fc&&fc.facetas&&fc.facetas.temporada?(fc.facetas.temporada.find(x=>x.v==="encerrada")||{}).n||0:0;
    if(enc>0)push("ocultarEncerradas","","⏳ "+t('vf_chip_encerradas').replace("{n}",Number(enc).toLocaleString("pt-BR")),"#d97706");
  }
  return c;

}
function _vfTitleCase(s){return String(s||"").replace(/\b\w/g,c=>c.toUpperCase());}
// v179: a opção de cidade que o servidor emite é a CHAVE canônica
// ("labelle|FLORIDA") — o rótulo humano vem do `label` da faceta (a grafia
// mais frequente da planilha) + o estado. Valor sem "|" (região turística ou
// cidade salva no aparelho antes do v179) continua sendo mostrado como antes.
function _vfCidadeLabel(v,label,estado){
  const s=String(v||"");const i=s.lastIndexOf("|");
  let nome=label||"",est=estado||"";
  if(i>=0){if(!nome)nome=_vfTitleCase(s.slice(0,i));if(!est)est=s.slice(i+1);}
  else if(!nome)nome=_vfTitleCase(s);
  return nome+(est?" · "+_vfEstadoNome(est):"");
}
function _vfCatLabel(k){const l=window._catLabels&&window._catLabels[k]&&window._catLabels[k].label;return l||k;}
// v181 LOTE 7: a opção de cargo que o servidor emite é a chave de FAMÍLIA
// ("laborer landscape") — quem tem o rótulo humano ("Landscape Laborer", a
// grafia mais frequente da planilha) é a faceta. Sem faceta carregada, cai
// no próprio texto em Title Case (nunca fica em branco).
function _vfCargoLabel(v,ctx){
  const fc=VF.fac[ctx||"manual"];
  const l=fc&&fc.facetas&&(fc.facetas.cargo||[]).find(x=>x.v===v);
  return _vfTitleCase((l&&l.label)||String(v||"").replace(/^soc:/,""));
}

function vfRenderChips(ctx){
  if(ctx==="manual")setTimeout(_vfSyncScrollHint,0); // a fileira só tem largura depois que a aba aparece
  const box=g(ctx==="auto"?"#vf-chips-auto":"#vf-chips-manual");if(!box)return;
  const chips=_vfChipList(ctx);
  if(!chips.length){box.style.display="none";box.innerHTML="";}
  else{
    box.style.display="flex";
    box.innerHTML=chips.map(c=>`<span class="vf-chip" style="--c:${esc(c.cor)}">${esc(c.lbl)}<button type="button" aria-label="${esc(t('vf_remove'))}" onclick="vfRemove('${esc(ctx)}','${esc(c.dim)}',${_vfAttr(c.v)})">×</button></span>`).join("")+
      `<button type="button" class="vf-chip vf-chip-clear" onclick="vfClear('${ctx}')">${esc(t('vf_clear'))}</button>`;
  }
  const n=vfAtivos(VF.st[ctx]);
  const b=g(ctx==="auto"?"#vf-badge-auto":"#vf-badge-manual");
  if(b){b.style.display=n?"":"none";b.textContent=String(n);}
}
function vfRemove(ctx,dim,v){
  const st=VF.st[ctx];if(!st)return;
  if(Array.isArray(st[dim])){ if(v&&dim!=="inicio"&&dim!=="cargo"&&dim!=="grupo")st[dim]=st[dim].filter(x=>x!==v);else st[dim]=[]; }
  else if(dim==="salarioMin"||dim==="vagasMin")st[dim]=0;
  // v181: o e-mail tem chip nos DOIS estados (ligado = "só com e-mail",
  // desligado = "incluindo vagas sem e-mail") — tirar o chip volta ao outro.
  else if(dim==="email")st.email=!st.email;
  else if(dim==="ocultarEncerradas")st.ocultarEncerradas=false; // "mostrar as encerradas"
  else if(dim==="ativa")st[dim]=false;


  else if(dim==="tipo")st.tipo="all";
  else if(dim==="q")st.q="";
  vfSave(ctx);vfAfterChange(ctx);
}
function vfClear(ctx){
  VF.st[ctx]=_vfEmpty();vfSave(ctx);
  if(VF.draft&&VF.ctx===ctx){VF.draft=_vfEmpty();if(ctx==="auto")VF.draft.email=true;_vfBuildSecs();vfRefresh(true);}
  vfAfterChange(ctx);
}
// Depois de aplicar/remover: manual → recarrega a lista; auto → contagem do robô
// 🔎 v179: a busca textual passou a devolver SÓ quem casa de verdade
// (q=welder devolvia 4.002 vagas de construção com 13 contendo a palavra).
// A categoria "parecida" vira SUGESTÃO visível e OPCIONAL — quem decide
// incluir é o usuário, e aí ela entra em TODOS os números (padrão Indeed).
function _vfRenderSugestoes(sugs,q){
  const antiga=document.getElementById("vf-sug-bar");if(antiga)antiga.remove();
  const s=(sugs||[])[0];if(!s||!s.n)return;
  const jl=g("#jlist");if(!jl||!jl.parentElement)return;
  const bar=document.createElement("div");
  bar.id="vf-sug-bar";
  bar.style.cssText="background:#eff6ff;border:1.5px solid #bfdbfe;border-radius:10px;padding:10px 14px;margin:10px 14px 0;font-size:12.5px;color:#1e40af;display:flex;gap:8px;align-items:center;flex-wrap:wrap";
  // 🚨 v315 (achado de auditoria contínua — mesma classe do v314): {q} aqui é
  // o texto LIVRE que o usuário digitou — replace com string interpretaria
  // $&/$`/$'/$$ como diretiva. {n}/{cat} continuam seguros (número formatado
  // e rótulo fixo de categoria, nunca texto livre) — só {q} precisa do fix.
  bar.innerHTML="<i class='ti ti-bulb' style='font-size:15px;flex-shrink:0'></i><span>"+
    t('vf_sug').replace("{n}",Number(s.n).toLocaleString("pt-BR")).replace("{cat}",esc(s.label||s.categoria)).replace("{q}",()=>esc(q||""))+
    "</span><button type='button' class='btn btn-secondary btn-sm' style='margin-left:auto' onclick=\"vfIncluirSugestao('"+esc(s.categoria)+"')\">"+esc(t('vf_sug_btn'))+"</button>";
  jl.parentElement.insertBefore(bar,jl);
}
function vfIncluirSugestao(cat){
  const st=VF.st.manual;if(!st)return;
  if(!st.categoria.includes(cat))st.categoria.push(cat);
  _vfSetQ("");const cx=g("#q");if(cx)cx.value="";
  vfSave("manual");vfAfterChange("manual");

}
function vfAfterChange(ctx){
  vfRenderChips(ctx);
  if(ctx==="manual"){
    // v181: painel e barra de busca são o MESMO filtro — aplicar/remover/limpar
    // no painel tem que aparecer na barra (e vice-versa), nunca dois estados.
    fQ=(VF.st.manual&&VF.st.manual.q)||"";_vfSyncQInput();

    sSkip=0;sDone=false;sJobs=[];const jl=g("#jlist");if(jl)jl.innerHTML=mkSkels(6);loadSheetMeta(true);
    vfCountManual();
  } else vfAutoCount();
}
// Contagem ao vivo do manual (pra chips/badge e pro "✉️ Só com e-mail" saber se esconde algo)
async function vfCountManual(){
  // v181: o catch era LITERALMENTE vazio — falha de rede sumia sem rastro e a
  // tela seguia mostrando contagem velha (ou nenhuma).
  try{const d=await vfFetch("manual");if(d){VF.fac.manual=d;vfRenderChips("manual");_vfSyncSortBtns();}}
  catch(e){console.warn("[vf] contagem do manual falhou:",e&&e.message);if(!g("#vf-overlay")?.classList.contains("gone"))_vfRenderErro();}
}

// Passo 2 do robô: "N vagas com e-mail prontas" — honesto sobre planilha sem e-mail
let _vfAutoSeq=0;
async function vfAutoCount(){
  const box=g("#vf-count-auto");if(!box)return;
  if(!autoSelectedSrc){box.style.display="none";return;}
  const seq=++_vfAutoSeq;
  box.style.display="block";box.innerHTML=`<span class="spin spin-sm"></span> ${esc(t('vf_counting'))}`;
  try{
    const d=await vfFetch("auto");if(!d||seq!==_vfAutoSeq)return;
    VF.fac.auto=d;
    const n=d.total||0;
    if(d.disponibilidade.email===0){box.className="vf-count vf-count-warn";box.innerHTML=`⏳ ${esc(t('vf_no_email_auto'))}`;}
    else if(n===0){box.className="vf-count vf-count-warn";box.innerHTML=`⚠️ ${esc(vfAtivos(VF.st.auto)?t('vf_zero'):t('vf_all_sent'))}`;}
    else{box.className="vf-count";box.innerHTML=`✅ <strong>${n.toLocaleString("pt-BR")}</strong> ${esc(t('vf_count_auto'))}${d.totalBase>n?` <span class="vf-dim">${esc(t('vf_of').replace("{m}",d.totalBase.toLocaleString("pt-BR")))}</span>`:""}`;}
    _vfWs2Sub(d);vfPonteSync();
    const pf=g("#pf-count");if(pf)pf.textContent=n.toLocaleString("pt-BR");
  }catch(e){if(seq===_vfAutoSeq)box.style.display="none";}
}
// Resumo curto pro contador da lista ("· 🔍 3 filtros")
function vfResumoCurto(ctx){const n=vfAtivos(VF.st[ctx]);return n?` · <span style="font-size:11px;color:var(--purple);font-weight:700">🔍 ${n} ${n===1?t('vf_filtro'):t('vf_filtros')}</span>`:"";}
// Snapshot dos filtros de um contexto — FONTE ÚNICA. O robô usa com
// email:true forçado (só manda pra quem tem e-mail; regra 13 "se realimenta
// com os mesmos filtros").
function vfSnapshot(ctx,extra){return Object.assign({},VF.st[ctx==="auto"?"auto":"manual"],extra||{});}
function vfSnapshotAuto(extra){return vfSnapshot("auto",Object.assign({email:true},extra||{}));}
// 🌉 v182 LOTE 9: quem montou "Flórida + Alimentação + $18+/h" na busca manual
// chegava no Passo 2 do robô com o painel ZERADO e tinha que repetir tudo —
// contra a régua da casa de reduzir cliques. O botão só aparece quando há
// filtro montado do outro lado.
function vfUsarFiltrosDaBusca(){
  const st=VF.st.manual;if(!st)return;
  VF.st.auto=Object.assign(_vfClone(st),{email:true}); // o robô só envia pra vaga com e-mail
  vfSave("auto");vfAfterChange("auto");vfPonteSync();
  toast(t('vf_ponte_ok'),"g");
}
function vfPonteSync(){
  const b=g("#btn-vf-ponte");if(!b)return;
  const n=vfAtivos(VF.st.manual,"manual");
  b.style.display=n?"":"none";
}
// O subtítulo do Passo 2 prometia "mês de início" — dimensão que NÃO existe
// nas duas fontes H-2B do robô (disponibilidade.inicio === 0 em jan2026 e
// jul2025). Agora ele cita só o que a fonte escolhida tem de verdade.
function _vfWs2Sub(d){
  const el=document.querySelector('[data-i18n="vf_ws2_sub"]');if(!el)return;
  const disp=d&&d.disponibilidade;
  if(!disp){el.textContent=t('vf_ws2_sub');return;}
  const dims=[["categoria","vf_sec_categoria"],["estado","vf_sec_estado"],["salario","vf_sec_salario"],["exp","vf_sec_exp"],
    ["temporada","vf_sec_temporada"],["inicio","vf_sec_inicio"],["cidade","vf_sec_cidade"],["cargo","vf_sec_cargo"],["vagas","vf_sec_vagas"]]
    .filter(([k])=>(disp[k]||0)>0&&(disp[k+"Distintos"]===undefined||disp[k+"Distintos"]>=2))
    .map(([,chave])=>t(chave).toLowerCase());
  el.textContent=dims.length?t('vf_ws2_dyn').replace("{d}",dims.join(", ")):t('vf_ws2_sub');
}

// ═══════════════════════════════════════════════════════════════
//  PASSO 3 DO WIZARD — escolha do currículo (perfil)
// ═══════════════════════════════════════════════════════════════
// v19 (dono, 15/07): tipo de visto da vaga no frontend — espelho do servidor
function _jobVisaTypeFront(jOrSrc){
  if(typeof jOrSrc==="string"){const s=jOrSrc.toLowerCase();if(s.includes("h2a"))return"h2a";if(s&&s!=="manual")return"h2b";return null;}
  const v=String(jOrSrc?.visa||jOrSrc?.visaType||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
  if(v.includes("H2A"))return"h2a";
  if(v.includes("H2B"))return"h2b";
  return null;
}
function renderAutoProfileCards(){
  const el=g("#auto-profile-cards");if(!el)return;
  const profiles=(UPROFILES.length?UPROFILES:U.profiles||[]).filter(p=>p.active!==false&&p.allowAuto!==false);
  if(!profiles.length){
    el.innerHTML=`<div style="font-size:12px;color:var(--t3);padding:8px 0">Nenhum perfil disponível para o automático. <span style="color:var(--blue);cursor:pointer;font-weight:700" onclick="sv('profile');setTimeout(()=>{switchProfileTab('profiles');setTimeout(openProfileEditor,200)},100)">Criar perfil →</span></div>`;
    autoSelectedProfileId=null;return;
  }
  // v19: a fonte escolhida no Passo 1 define o tipo — planilha H-2A usa o
  // perfil H-2A; H-2B usa o H-2B. Pré-seleciona o do tipo certo.
  const srcVt=_jobVisaTypeFront(autoSelectedSrc||"");
  const matching=srcVt?profiles.find(p=>(p.visaType||"h2b")===srcVt):null;
  const last=localStorage.getItem("h2b_lastAutoProfile");
  if(matching){
    autoSelectedProfileId=matching.id;
  } else if(!autoSelectedProfileId||!profiles.some(p=>p.id===autoSelectedProfileId)){
    autoSelectedProfileId=(profiles.find(p=>p.id===last)||profiles.find(p=>p.isFavorite)||profiles[0]).id;
  }
  const _warnMissing=(srcVt&&!matching)
    ?`<div style="font-size:11px;color:var(--amber);background:var(--amberl);border:1px solid var(--amberb);border-radius:8px;padding:7px 10px;margin-bottom:4px">⚠️ Essas vagas são <strong>${srcVt==="h2a"?"H-2A":"H-2B"}</strong> e você ainda não tem um perfil ${srcVt==="h2a"?"H-2A":"H-2B"} — vai usar o perfil existente. <span style="color:var(--blue);cursor:pointer;font-weight:700" onclick="sv('profile');setTimeout(()=>{switchProfileTab('profiles');setTimeout(()=>openProfileEditor(null,'${srcVt}'),200)},100)">Criar perfil ${srcVt==="h2a"?"H-2A":"H-2B"} →</span></div>`:"";
  el.innerHTML=_warnMissing+profiles.map(p=>{
    const sel=p.id===autoSelectedProfileId;
    const vt=(p.visaType||"h2b");
    const vtTag=vt==="h2a"?'<span style="font-size:9px;font-weight:800;padding:1px 6px;border-radius:5px;background:rgba(16,185,129,.15);color:#059669;margin-left:4px">H-2A</span>':'<span style="font-size:9px;font-weight:800;padding:1px 6px;border-radius:5px;background:rgba(37,99,235,.12);color:#2563eb;margin-left:4px">H-2B</span>';
    const _mismatch=srcVt&&vt!==srcVt&&matching; // existe o perfil do tipo certo, este é do outro tipo
    const nSubj=(p.subjects||[p.subject]).filter(Boolean).length;
    const nBody=(p.emailBodies||[p.body]).filter(Boolean).length;
    const hasPdf=!!(p.pdfName||p.resumeIdx!=null);
    const pdf=p.pdfName?esc(p.pdfName):(p.resumeIdx!=null?"currículo vinculado":`<span style="color:var(--red)">sem currículo!</span>`);
    return `<label style="display:flex;align-items:center;gap:10px;padding:10px 12px;border:2px solid ${sel?"var(--purple)":"var(--border2)"};border-radius:10px;cursor:${_mismatch?"not-allowed":"pointer"};background:${sel?"var(--purplel)":"var(--sf2)"};transition:all .15s;${_mismatch?"opacity:.45":""}" ${_mismatch?`title="Essas vagas são ${srcVt==="h2a"?"H-2A":"H-2B"} — o sistema usa o perfil ${srcVt==="h2a"?"H-2A":"H-2B"} automaticamente"`:`onclick="selectAutoProfile('${p.id}')"`}>
      <input type="radio" name="auto-prf" value="${p.id}" ${sel?"checked":""} ${_mismatch?"disabled":""} style="accent-color:var(--purple);pointer-events:none">
      <span style="font-size:20px">${esc(p.icon||"🎯")}</span>
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.name)}${vtTag}${p.isFavorite?" ⭐":""}</div>
        <div style="font-size:10.5px;color:var(--t3);margin-top:1px">📄 ${pdf} · ${nSubj} assunto(s) · ${nBody} corpo(s)${!hasPdf?"":""}</div>
      </div>
      ${sel?'<i class="ti ti-circle-check-filled" style="color:var(--purple);font-size:18px"></i>':""}
    </label>`;
  }).join("");
}
function selectAutoProfile(id){
  autoSelectedProfileId=id;
  try{localStorage.setItem("h2b_lastAutoProfile",id);}catch{}
  renderAutoProfileCards();
}


async function loadTabCounts(){
  for(const sh of["jan2026","jul2025","h2a-jun2026"]){
    const scId = sh==="jan2026"?"jan":sh==="jul2025"?"jul":"h2a";
    try{const r=await fetch(`/api/sheet-meta?sheet=${sh}&skip=0&top=1`,{credentials:"include"});const d=await r.json();const el=g("#sc-"+scId);if(el&&d.total)el.textContent=d.total>999?Math.round(d.total/1000)+"k":String(d.total);}catch{}
  }
}

// ═══════════════════════════════════════════
//  JOBS (Seasonal)
// ═══════════════════════════════════════════
let stmr;
function onSearch(){_vfSyncQClear();clearTimeout(stmr);stmr=setTimeout(()=>{const q=g("#q").value.trim();if(q!==fQ){_vfSetQ(q);sSkip=0;sDone=false;sJobs=[];loadSheetMeta(true);vfCountManual();}},350);}

/* v114/v173: índice de lugares/empresas/cargos REAIS da planilha atual
   (/api/lugares) — alimenta as sugestões instantâneas da busca (#q-sug).
   Escolheu estado/cidade na sugestão → vira filtro do VF na hora. */
let _lugaresTab=null,_lugaresData=null;
async function loadLugares(){
  try{
    if(_lugaresTab===tab)return;
    const d=await fetch("/api/lugares?sheet="+encodeURIComponent(tab),{credentials:"include"}).then(r=>r.json());
    if(!d.ok)return;
    _lugaresTab=tab;
    _lugaresData=d; // v119: alimenta as sugestões instantâneas da busca (#q-sug)
  }catch(e){}
}
function qEstadoPick(v){
  v=String(v||"").trim().toUpperCase();if(!v)return;
  const st=VF.st.manual;if(!st.estado.includes(v))st.estado.push(v);
  vfSave("manual");vfAfterChange("manual");
  toast("📍 "+_vfEstadoNome(v)+" "+t('vf_filtered'),"g");
}
function qCidadePick(v){
  v=String(v||"").trim();if(!v)return;
  const st=VF.st.manual;if(!st.cidade.includes(v))st.cidade.push(v);
  vfSave("manual");vfAfterChange("manual");
  toast("🏙️ "+v,"g");
}
/* ═══ 🔎 v119: SUGESTÕES INSTANTÂNEAS ao digitar na busca de vagas ═══
   Padrão de mercado (Indeed/LinkedIn, guias Baymard/UX Mag): dropdown
   agrupado com rótulos, no máx ~9 itens, trecho digitado em destaque,
   navegação por setas + Enter, Esc fecha. Dados 100% locais (o índice
   já veio no /api/lugares — zero requisição por tecla). */
const _normSug=s=>String(s||"").toLowerCase()
  .normalize("NFD").replace(/[\u0300-\u036f]/g,"")
  .replace(/["'‘’`´]/g,"").replace(/[^a-z0-9@.\s]+/g," ").replace(/\s+/g," ").trim();
let _sugIdx=-1,_sugItems=[];
function _sugHi(nome,ql){
  const n=_normSug(nome);const i=n.indexOf(ql);
  if(i<0)return esc(nome);
  // mapeia o trecho normalizado de volta pro texto original (mesmo tamanho aprox.)
  return esc(nome.slice(0,i))+"<b>"+esc(nome.slice(i,i+ql.length))+"</b>"+esc(nome.slice(i+ql.length));
}
function qSugInput(){
  const box=g("#q-sug");if(!box)return;
  const ql=_normSug(g("#q")?.value||"");
  if(ql.length<2||!_lugaresData){qSugClose();return;}
  const d=_lugaresData;
  const pick=(arr,cap)=>{
    const st=[],inc=[];
    for(const it of (arr||[])){
      const n=_normSug(it.n||it);
      if(n.startsWith(ql))st.push(it);else if(n.includes(ql))inc.push(it);
      if(st.length>=cap)break;
    }
    return st.concat(inc).slice(0,cap);
  };
  const grupos=[
    {lbl:t('sug_companies'),ico:"ti-building",kind:"empresa",itens:pick(d.empresas,3)},
    {lbl:t('sug_roles'),ico:"ti-briefcase",kind:"cargo",itens:pick(d.cargos,2)},
    {lbl:t('sug_cities'),ico:"ti-map-pin",kind:"cidade",itens:pick(d.cidades,2)},
    {lbl:t('sug_regions'),ico:"ti-beach",kind:"cidade",itens:pick((d.regioes||[]).map(r=>({n:r})),1)},
    {lbl:t('sug_states'),ico:"ti-map",kind:"estado",itens:pick(d.estados,1)},
  ].filter(gp=>gp.itens.length);
  _sugItems=[];_sugIdx=-1;
  if(!grupos.length){qSugClose();return;}
  let html="";
  for(const gp of grupos){
    html+=`<div class="q-sug-grp">${esc(gp.lbl)}</div>`;
    for(const it of gp.itens){
      const idx=_sugItems.length;
      _sugItems.push({kind:gp.kind,v:it.n});
      const meta=it.q?`${Number(it.q).toLocaleString("pt-BR")} ${t('sug_jobs')}`+(it.e?` · ${esc(it.e)}`:""):(it.e?esc(it.e):"");
      html+=`<div class="q-sug-it" data-i="${idx}" role="option" onmousedown="event.preventDefault();qSugPick(${idx})"><i class="ti ${gp.ico}"></i><span>${_sugHi(it.n,ql)}</span>${meta?`<span class="q-sug-meta">${meta}</span>`:""}</div>`;
    }
  }
  box.innerHTML=html;box.classList.add("open");
  g("#q")?.setAttribute("aria-expanded","true");
}
function qSugPick(i){
  const it=_sugItems[i];if(!it)return;
  qSugClose();
  if(it.kind==="estado"){const el=g("#q");if(el)el.value="";_vfSetQ("");qEstadoPick(it.v);return;}
  if(it.kind==="cidade"){const el=g("#q");if(el)el.value="";_vfSetQ("");qCidadePick(it.v);return;}

  // empresa/cargo → vira a própria busca, na hora (sem esperar o debounce)
  const el=g("#q");if(el)el.value=it.v;
  clearTimeout(stmr);_vfSetQ(it.v);
  sSkip=0;sDone=false;sJobs=[];loadSheetMeta(true);vfCountManual();
}
function qSugKey(ev){
  const box=g("#q-sug");if(!box||!box.classList.contains("open")){if(ev.key==="Escape")qSugClose();return;}
  if(ev.key==="ArrowDown"||ev.key==="ArrowUp"){
    ev.preventDefault();
    _sugIdx+=(ev.key==="ArrowDown"?1:-1);
    if(_sugIdx<0)_sugIdx=_sugItems.length-1;
    if(_sugIdx>=_sugItems.length)_sugIdx=0;
    [...box.querySelectorAll(".q-sug-it")].forEach(el=>el.classList.toggle("on",+el.dataset.i===_sugIdx));
    box.querySelector(".q-sug-it.on")?.scrollIntoView({block:"nearest"});
  }else if(ev.key==="Enter"&&_sugIdx>=0){ev.preventDefault();qSugPick(_sugIdx);}
  else if(ev.key==="Escape"){qSugClose();}
}
function qSugClose(){const box=g("#q-sug");if(box){box.classList.remove("open");box.innerHTML="";}_sugIdx=-1;_sugItems=[];g("#q")?.setAttribute("aria-expanded","false");}
function qSugBlur(){setTimeout(qSugClose,160);}

/* ⭐ v134: FUNIL — limite diário atingido = mostrar o que ele está perdendo
   e o link pra assinar um plano a 1 clique. No máx 1x por dia (não vira
   perseguição). v170: linguagem de assinatura direta, sem diamante.
   💳 v197 LOTE 15: quem JÁ PAGA lia "Assine um plano" e "Continuar amanhã de
   graça" ao bater o próprio limite — texto de conta grátis na cara de
   cliente. Agora a mensagem ramifica pelo estado REAL das DUAS dimensões que
   o /api/status manda (manualLimit/autoLimit são 0 quando aquele lado não
   está ativo — v172i), nunca por "tem plano":
     · sem nada ativo   → convite pra assinar (o de sempre);
     · só manual ativo  → Turbo/Máximo somam o robô ao que ele já tem;
     · só o automático  → o manual dele venceu: a data é o que importa, não
                          um upgrade de tier;
     · Máximo (topo) → NENHUM upsell: não existe pra onde subir. */
function limitUpsell(){
  const _manualOn=(U.manualLimit||0)>0, _autoOn=(U.autoLimit||0)>0;
  const _topo=String(U.plan||"")==="doublepro"&&_manualOn&&_autoOn;
  if(_topo||U.isAdmin)return; // nada a oferecer — seria só barulho
  try{const day=new Date().toISOString().slice(0,10);if(localStorage.getItem("h2b_upsell")===day)return;localStorage.setItem("h2b_upsell",day);}catch(e){}
  const rest=(typeof sTotal!=="undefined"&&sTotal>1)?sTotal:null;
  let _titulo,_corpo,_cta;
  if(!_manualOn&&!_autoOn){
    _titulo=t('upsell_title');
    _corpo=rest?esc(t('upsell_left')).replace("{n}",rest.toLocaleString("pt-BR")):esc(t('upsell_left_generic'));
    _cta=t('upsell_cta');
  } else if(_manualOn&&!_autoOn){
    _titulo="Seu limite de hoje acabou";
    _corpo=esc(`Você usou os ${U.manualLimit} envios manuais de hoje. Os planos com robô (Turbo e Máximo) seguem enviando por você 24h, sem você precisar abrir o app.`);
    _cta="Ver planos com envio automático";
  } else {
    const _venc=_planVenceuTxt();
    _titulo="Seu limite de hoje acabou";
    _corpo=esc(`O envio automático continua ativo (${U.autoLimit}/dia), mas o seu envio manual${_venc?` venceu em ${_venc}`:" não está ativo"}. Renovando o manual, você volta a se candidatar você mesmo, além do robô.`);
    _cta="Ver planos";
  }
  const ov=document.createElement("div");
  ov.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:500;display:flex;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(4px)";
  ov.innerHTML=`<div style="background:var(--sf);border-radius:18px;padding:24px;max-width:380px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.25);text-align:center">
    <div style="font-size:40px;margin-bottom:6px">⭐</div>
    <div style="font-size:17px;font-weight:800;margin-bottom:8px">${esc(_titulo)}</div>
    <div style="font-size:13.5px;color:var(--t2);line-height:1.55;margin-bottom:16px">${_corpo}</div>
    <button class="btn btn-primary" style="width:100%" onclick="this.closest('div[style*=fixed]').remove();sv('plans')">⭐ ${esc(_cta)}</button>
    <button class="btn btn-secondary" style="width:100%;margin-top:8px" onclick="this.closest('div[style*=fixed]').remove()">${esc(t('upsell_later'))}</button>
  </div>`;
  ov.addEventListener("click",e=>{if(e.target===ov)ov.remove();});
  document.body.appendChild(ov);
}

function setSort(s){fSort=s;if(s==="random")fSeed=_newSeed();["rand:random","wage:wage","start:start","desc:desc"].forEach(p=>{const[i,v]=p.split(":");g("#so-"+i)?.classList.toggle("on",s===v);});sSkip=0;sDone=false;sJobs=[];loadSheetMeta(true);}

const PAGE=25;

// 🕳️ v181 LOTE 5 — LISTA VAZIA HONESTA. Antes a tela dizia só "Nenhuma vaga
// encontrada." (sem dizer QUAL filtro esvaziou, sem botão pra remover, sem
// link pro painel) e o contador imprimia "0 vagas" numa planilha de 2.625 —
// o caso real da aba Julho 2026, onde o governo não publicou e-mail nenhum e
// o filtro "só com e-mail" é o padrão. Agora a frase diz a CAUSA e o que
// fazer, com o número saindo da faceta que o painel já buscou.
// Quanto sobraria SEM um filtro: calculado só onde a faceta dá o número
// EXATO (nunca "chutar" um número pro usuário).
function _vfSemFiltro(dim,d){
  const f=d&&d.facetas,disp=d&&d.disponibilidade;if(!f||!disp)return 0;
  if(dim==="salarioMin")return (f.salario?(f.salario.comSalario||0)+(f.salario.semSalario||0):0);
  if(dim==="vagasMin")return (f.vagas&&f.vagas.limiares&&f.vagas.limiares[0]?f.vagas.limiares[0].n:0)+((f.vagas&&f.vagas.semDado)||0);
  if(dim==="email")return f.email?(f.email.com||0)+(f.email.sem||0):0;
  if(dim==="inicio")return (f.inicio||[]).reduce((a,x)=>a+(x.n||0),0)+((f.inicioSemData)||0);
  if(dim==="estado")return (f.estado||[]).length<60&&disp.estado===d.totalBase?(f.estado||[]).reduce((a,x)=>a+(x.n||0),0):0;
  if(dim==="categoria")return (f.categoria||[]).length<40?(f.categoria||[]).reduce((a,x)=>a+(x.n||0),0):0;
  return 0; // cidade/cargo/status/grupo/q: a faceta é um top-N — nunca afirmar um total
}
function _vfVazioHtml(d){
  const st=VF.st.manual||_vfEmpty();
  const fac=VF.fac.manual;
  const cx="text-align:center;padding:26px 18px;font-size:13.5px;color:var(--t2);line-height:1.6";
  const btn=(txt,call,cor)=>`<button type="button" class="btn btn-sm" style="margin:6px 4px 0;background:${cor||"var(--purple)"};color:#fff;border:none">${esc(txt)}</button>`.replace("<button ",`<button onclick="${call}" `);
  // (1) planilha que o governo ainda não liberou contato nenhum
  const semEmailNaPlanilha=!!(fac&&fac.disponibilidade&&fac.disponibilidade.email===0)||(!!st.email&&(d.remainingTotal||0)>0&&(d.total||0)===0&&!vfAtivos(Object.assign({},st,{email:false}),"manual"));
  if(semEmailNaPlanilha){
    const n=(d.remainingTotal||0).toLocaleString("pt-BR");
    const outra=window._sheetLatestKey&&window._sheetLatestKey!==tab
      ? btn(t('vf_vazio_outra'),`setTab('${window._sheetLatestKey}')`,"var(--green)") : "";
    return `<div style="${cx}"><div style="font-size:34px">⏳</div>`+
      `<div style="font-weight:800;margin:6px 0 4px;color:var(--t1)">${esc(t('vf_vazio_sem_email_t'))}</div>`+
      `<div>${esc(t('vf_vazio_sem_email').replace("{n}",n))}</div>${outra}</div>`;
  }
  // (2) filtros demais — diz quais estão ativos e aponta o culpado
  const chips=_vfChipList("manual");
  const lista=chips.length?`<div style="margin-top:10px;font-size:12.5px;color:var(--t3)">${esc(t('vf_vazio_ativos'))} <b>${chips.map(c=>esc(c.lbl)).join(" · ")}</b></div>`:"";
  let dica="";
  let melhor=null;
  for(const c of chips){const n=_vfSemFiltro(c.dim,fac);if(n>0&&(!melhor||n>melhor.n))melhor={dim:c.dim,v:c.v,lbl:c.lbl,n};}
  if(melhor){
    dica=`<div style="margin-top:12px;font-size:13px;color:var(--t1)">${esc(t('vf_vazio_tirando').replace("{f}",melhor.lbl).replace("{n}",melhor.n.toLocaleString("pt-BR")))}</div>`+
      btn(t('vf_vazio_tirar'),`vfRemove('manual','${melhor.dim}',${_vfAttr(melhor.v)})`,"var(--green)");
  }
  // 🚨 v315 (achado de auditoria contínua — mesma classe do v314): st.q é o
  // texto LIVRE que o usuário digitou na busca — .replace("{q}", string)
  // deixaria o JS interpretar $&/$`/$'/$$ dentro dele como diretiva de
  // replace (mesmo spec do v314), corrompendo a mensagem "sem resultados"
  // na cara do usuário. Função como 2º argumento nunca interpreta nada.
  const busca=st.q?`<div style="margin-top:6px">${esc(t('vf_vazio_busca').replace("{q}",()=>st.q))}</div>`:"";
  return `<div style="${cx}"><div style="font-size:34px">🔍</div>`+
    `<div style="font-weight:800;margin:6px 0 4px;color:var(--t1)">${esc(t('vf_vazio_t'))}</div>`+
    `${busca}${lista}${dica}<div style="margin-top:10px">`+
    btn(t('vf_vazio_ajustar'),"vfOpen('manual')")+btn(t('vf_clear'),"vfClear('manual')","var(--t3)")+`</div></div>`;
}
// ═══════════════════════════════════════════
//  SHEET JOBS
// ═══════════════════════════════════════════

async function loadSheetMeta(reset=false){
  // 🚨 v237: reset=true (trocar aba/busca/ordenação/filtro) SEMPRE passa —
  // nunca fica preso atrás de um "carregar mais" antigo ainda em voo — e
  // invalida esse fetch antigo bumpando sCtxSeq ANTES de checar sLoading;
  // só "carregar mais" (reset=false, scroll infinito) respeita o gate.
  if(sLoading&&!reset)return;
  if(reset)sCtxSeq++;
  const mySeq=sCtxSeq;
  sLoading=true;if(!reset)g("#lmore").innerHTML=`<div style="padding:14px;text-align:center"><span class="spin"></span></div>`;
  try{
    // v173: TODOS os filtros vêm do VF — a MESMA query da contagem ao vivo
    // (/api/vagas/filtros), então "Ver N vagas" bate com a lista
    // v181: `q` já vai dentro do vfParams (a MESMA query da contagem ao vivo)
    const p=vfParams("manual");p.set("sheet",tab);p.set("skip",String(sSkip));p.set("top",String(PAGE));p.set("sort",fSort);p.set("hideSent","1");if(fSort==="random")p.set("seed",fSeed);

    // Retry automático com espera crescente (2/4/8/15s): o Render reinicia o serviço de tempos em tempos e a aba
    // principal NUNCA pode parecer quebrada — mostra "reiniciando, tentando de novo" em vez de "Erro" seco.
    let r,d,_tn=0;
    for(;;){
      try{r=await fetch("/api/sheet-meta?"+p,{credentials:"include"});if(r.status>=500)throw new Error("http "+r.status);d=await jsonSafe(r);break;}
      catch(_e){
        if(mySeq!==sCtxSeq)return;
        if(++_tn>4)throw _e;
        g("#lmore").innerHTML=`<div style="padding:14px;text-align:center;font-size:13px;color:var(--t3)"><span class="spin"></span> ${t("sm_retry")}</div>`;
        await new Promise(res=>setTimeout(res,[2000,4000,8000,15000][_tn-1]));
        if(mySeq!==sCtxSeq)return;
      }
    }
    // 🚨 v237: uma troca de aba/busca/filtro MAIS NOVA já rodou enquanto esse
    // fetch estava em voo — descarta a resposta velha em silêncio (nunca
    // mistura vagas da aba/filtro ERRADO na lista da aba/filtro atual).
    if(mySeq!==sCtxSeq)return;
    if(reset)g("#jlist").innerHTML="";
    // 🕳️ v181 LOTE 5: o "de Y vagas" (última pista de que a planilha TEM
    // conteúdo) só era atribuído dentro do else — com zero resultados ficava
    // no 0 do reset e a tela imprimia "0 vagas" numa planilha de 2.625.
    sTrueTotal=d.remainingTotal||sTrueTotal||0;
    if(!d.jobs?.length){sDone=true;
      if(sJobs.length)g("#lmore").innerHTML=`<div style="padding:14px;text-align:center;font-size:13px;color:var(--t3)">Sem mais vagas.</div>`;
      else{g("#lmore").innerHTML="";g("#jlist").innerHTML=_vfVazioHtml(d);}
      if(reset)_vfRenderSugestoes(d.sugestoes,(VF.st.manual&&VF.st.manual.q)||"");}

    else{
      // Filtrar vagas já enviadas e as que estão no automático — por NÚMERO
      // e também por E-MAIL do empregador (v38: a regra do dono é por e-mail;
      // o servidor já corta via hideSent, esta é a cinta local)
      var _fj=d.jobs.filter(function(j){
        var cn=j.caseNum||j.id||"";
        if(_isSent(cn,tab)||_inAuto(cn))return false;
        // v182 LOTE 10: sem plano ativo o endereço vem MASCARADO — comparar
        // máscara com máscara daria falso "já contatado". O corte de verdade
        // (regra 8) roda no servidor, sobre a linha real, e continua valendo.
        if(j.email&&!j.emailBloqueado&&typeof empregadorStatus==="function"&&empregadorStatus(j.email))return false;
        return true;
      });
      var _removed=d.jobs.length-_fj.length;
      if(_removed>0&&reset){
        // Mostrar aviso de vagas removidas
        var _existing=document.getElementById("sheet-filter-warn");
        if(_existing)_existing.remove();
        var _bar=document.createElement("div");
        _bar.id="sheet-filter-warn";
        _bar.style.cssText="background:#fffbeb;border:1.5px solid #fde68a;border-radius:10px;padding:10px 14px;margin:10px 14px 0;font-size:12px;color:#92400e;display:flex;gap:8px;align-items:center";
        var _inAutoCount=[..._autoQueueIds].filter(function(id){return id&&id.length>3;}).length;
        var _msg=_inAutoCount>0
          ? _inAutoCount+" vaga"+(_inAutoCount!==1?"s":"")+" na fila do automático foram removidas desta listagem para evitar duplicatas."
          : _removed+" vaga"+(_removed!==1?"s enviadas foram removidas":' enviada foi removida')+" desta listagem.";
        _bar.innerHTML="<i class='ti ti-info-circle' style='font-size:15px;color:#f59e0b;flex-shrink:0'></i><span>"+_msg+"</span><button onclick='this.parentElement.remove()' style='background:none;border:none;cursor:pointer;color:#92400e;font-size:18px;padding:0;margin-left:auto;flex-shrink:0'>×</button>";
        var _jl=document.getElementById("jlist");if(_jl&&_jl.parentElement)_jl.parentElement.insertBefore(_bar,_jl);
      }
      _fj.forEach(function(j){sJobs.push(j);g("#jlist").insertAdjacentHTML("beforeend",mkSheetCard(j));});
      if(reset)_vfRenderSugestoes(d.sugestoes,(VF.st.manual&&VF.st.manual.q)||"");
      // 🐛 v172e (auditoria, 12/09/2026): d.total já vem do servidor SEM os

      // enviados/fila (hideSent=1 filtra ANTES de contar — server.js
      // "total já é o total filtrado"). d.remainingTotal é o bruto da
      // planilha inteira, sem esse corte — usado só pro "de Y" abaixo.
      sSkip+=d.jobs.length;sTotal=d.total||sJobs.length;sTrueTotal=d.remainingTotal||sTotal;
      if(d.jobs.length<PAGE){sDone=true;g("#lmore").innerHTML="";}else g("#lmore").innerHTML=`<div style="padding:14px;text-align:center"><button class="btn btn-secondary btn-sm" onclick="loadSheetMeta()">Carregar mais</button></div>`;
    }
    const cnt=g("#jcount");if(cnt){
      const sentInSheet=HIST.filter(h=>h.sheetSource===tab||h.source===tab).length;
      const inAutoQueue=[..._autoQueueIds].length;
      // 🐛 v172e: sTotal JÁ exclui enviados/fila (vem filtrado do servidor) —
      // subtrair sentInSheet de novo dobrava o desconto e zerava "restantes"
      // bem antes da planilha esgotar de verdade (achado real, planilhas
      // grandes com centenas de envios). "restantes" É o próprio sTotal.
      const remaining=sTotal;
      // v90: nome REAL da planilha ativa (antes: ternário fixo que mostrava
      // "Jul 2025" pra qualquer outra planilha, e com as estações invertidas)
      const sheetLabel=_sheetLabelFor(tab);
      const filtrosLbl=vfResumoCurto("manual");
      cnt.innerHTML=`<strong>${remaining.toLocaleString("pt-BR")}</strong> restantes${sentInSheet>0?` · <span style="font-size:11px;color:var(--t3)"><span style="color:var(--green)">✅ ${sentInSheet} enviadas</span> de ${sTrueTotal.toLocaleString("pt-BR")}</span>`:(remaining===sTrueTotal?``:` · <span style="font-size:11px;color:var(--t3)">${sTrueTotal.toLocaleString("pt-BR")} vagas</span>`)} · <span style="font-size:11px;color:var(--blue)">${esc(sheetLabel)}</span>${filtrosLbl}`;
    }
    const sib=g("#sib-jobs");if(sib){sib.style.display="";sib.textContent=sTotal>999?"999+":String(sTotal);}
  }catch(e){if(mySeq===sCtxSeq)g("#lmore").innerHTML=`<div style="padding:14px;text-align:center;font-size:13px;color:var(--red)">${t("sm_fail")} <span style="cursor:pointer;text-decoration:underline" onclick="loadSheetMeta()">${t("sm_again")}</span></div>`;}
  finally{
    // FIX: always libera o lock — evita loading infinito em caso de erro ou timeout
    // 🚨 v237: só libera se AINDA for o contexto atual — um fetch velho que
    // termina depois de já ter sido superado não pode destravar o gate por
    // cima do fetch novo que está rodando de verdade (deixaria passar um 2º
    // "carregar mais" concorrente usando o mesmo sSkip do que já está em voo).
    if(mySeq===sCtxSeq)sLoading=false;
  }
}

// Atualiza o contador de vagas restantes na aba ativa (chama após envio)
function updSheetCounter(){
  const cnt=g("#jcount");if(!cnt||!sTotal)return;
  // 🐛 v172e: mesma dupla-subtração do loadSheetMeta (sTotal já vem sem os
  // enviados/fila) + faltava h.source===tab (envio AUTOMÁTICO grava só
  // "source", nunca "sheetSource" — ficava de fora desta contagem).
  const sentInSheet=HIST.filter(h=>h.sheetSource===tab||h.source===tab).length;
  const remaining=sTotal;
  const trueTotal=sTrueTotal||sTotal;
  const sheetLabel=_sheetLabelFor(tab); // v90: nome real da planilha ativa
  cnt.innerHTML=`<strong>${remaining.toLocaleString("pt-BR")}</strong> restantes${sentInSheet>0?` · <span style="font-size:11px;color:var(--t3)"><span style="color:var(--green)">${sentInSheet} enviadas</span> de ${trueTotal.toLocaleString("pt-BR")}</span>`:(remaining===trueTotal?``:` · <span style="font-size:11px;color:var(--t3)">${trueTotal.toLocaleString("pt-BR")} total</span>`)} · <span style="font-size:11px;color:var(--blue)">${esc(sheetLabel)}</span>`;
}

// ═══════════════════════════════════════════════════════════════════════
//  ✅ LISTAS RANDOMIZADAS — envio GRÁTIS por cópia de e-mail
//  (dono, 03/11/2026). Quem não tem plano copia o e-mail da vaga, cola no
//  próprio Gmail, envia e marca "Já enviei": a vaga some da lista DELA
//  (mesma anti-duplicata por e-mail do empregador, regra 8). Nada disso
//  passa pelo Google do site — free nunca autentica Gmail (regra ZERO envio
//  pelo app). Quem tem plano continua com "Candidatar-se" de 1 clique.
// ═══════════════════════════════════════════════════════════════════════
function _isFreeApplier(){return !!U&&!U.isAdmin&&!!U.needsPlan;}

// 💰 Anúncio a cada N cópias (dono, 13/11/2026): SÓ conta grátis (plano pago nunca vê). O servidor conta e decide; aqui só
// guardamos o último estado. A cópia acontece NA HORA (clipboard exige o gesto do clique); na cópia N+1 abre o anúncio e,
// terminado o tempo, libera mais N. Qualquer falha de rede = deixa copiar (fail-open) — o anúncio nunca trava o site.
let _adsSt=null; // {enabled,every,secs,pending,sponsor}
function _adsAplica(){return _isFreeApplier()&&_adsSt&&_adsSt.enabled;}
async function adsCarrega(){
  if(!_isFreeApplier()||_adsSt!==null)return;
  _adsSt=false;
  try{const r=await fetch("/api/ads/status",{credentials:"include"});if(r.ok)_adsSt=await r.json();}catch(e){}
}
function _adsAbre(email){
  const sp=(_adsSt&&_adsSt.sponsor)||{};
  let ov=document.getElementById("ads-ov");if(ov)ov.remove();
  ov=document.createElement("div");ov.id="ads-ov";ov.setAttribute("role","dialog");ov.setAttribute("aria-modal","true");
  ov.style.cssText="position:fixed;inset:0;z-index:99998;background:rgba(2,6,12,.88);display:flex;align-items:center;justify-content:center;padding:16px";
  ov.innerHTML=`<div style="background:var(--s1,#0f1720);color:var(--t1,#fff);border:1px solid var(--border,#243040);border-radius:16px;max-width:420px;width:100%;padding:18px;text-align:center">
    <div style="font-size:12px;color:var(--t3,#94a3b8);margin-bottom:8px">Anúncio · ajuda a manter o H2BApply grátis</div>
    <div id="ads-img"></div>
    ${sp.title?`<div style="font-weight:700;font-size:17px;margin-bottom:6px">${esc(sp.title)}</div>`:""}
    ${sp.text?`<div style="font-size:14px;color:var(--t2,#cbd5e1);margin-bottom:12px">${esc(sp.text)}</div>`:""}
    ${sp.url?`<a href="${esc(sp.url)}" target="_blank" rel="sponsored noopener noreferrer" class="btn btn-secondary" style="display:inline-flex;margin-bottom:12px">${esc(sp.cta||"Saiba mais")}</a>`:""}
    <div id="ads-wait" style="font-size:13px;color:var(--t3,#94a3b8);margin-bottom:10px"></div>
    <button type="button" id="ads-go" class="btn btn-primary w100" disabled style="justify-content:center;padding:12px">Copiar e-mail</button>
    <button type="button" id="ads-no" class="btn btn-ghost" style="margin-top:8px;font-size:12px">Agora não</button>
  </div>`;
  document.body.appendChild(ov);
  if(sp.img){const im=document.createElement("img");im.src=sp.img;im.alt="";im.loading="lazy";im.style.cssText="width:100%;max-height:220px;object-fit:cover;border-radius:10px;margin-bottom:12px";ov.querySelector("#ads-img").appendChild(im);}
  const wait=ov.querySelector("#ads-wait"),go=ov.querySelector("#ads-go");
  const secs=Math.max(3,parseInt(_adsSt.secs)||10);let left=secs,tmr=null;
  const fecha=()=>{clearInterval(tmr);ov.remove();};
  ov.querySelector("#ads-no").onclick=fecha;
  fetch("/api/ads/start",{method:"POST",credentials:"include"}).catch(()=>{});
  const tick=()=>{
    if(left>0){wait.textContent="Liberando em "+left+"s…";left--;return;}
    clearInterval(tmr);wait.textContent="Pronto! Seu próximo bloco de e-mails está liberado.";go.disabled=false;
  };
  tick();tmr=setInterval(tick,1000);
  go.onclick=async()=>{
    go.disabled=true;
    try{
      const r=await fetch("/api/ads/done",{method:"POST",credentials:"include"});
      if(r.status===409){toast("Assista o anúncio até o fim.","r");go.disabled=false;return;}
      if(r.ok){const d=await r.json();_adsSt.pending=!!d.pending;}
    }catch(e){}
    fecha();_lrCopiarAgora(email);
  };
}
function _lrCopiarAgora(email){
  const em=String(email||"").trim();if(!em)return;
  const ok=()=>toast("📋 E-mail copiado — cole no seu Gmail e envie.","g");
  const fb=()=>{try{const ta=document.createElement("textarea");ta.value=em;ta.setAttribute("readonly","");ta.style.cssText="position:fixed;top:-100px;opacity:0";document.body.appendChild(ta);ta.select();const r=document.execCommand("copy");ta.remove();r?ok():toast("Não deu pra copiar sozinho. Selecione o e-mail e copie.","r");}catch(e){toast("Não deu pra copiar sozinho. Selecione o e-mail e copie.","r");}};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(em).then(ok).catch(fb);else fb();
}
function lrCopiar(email){
  const em=String(email||"").trim();if(!em)return;
  if(_adsAplica()&&_adsSt.pending){_adsAbre(em);return;}
  _lrCopiarAgora(em);
  if(_adsAplica()){
    fetch("/api/ads/copy",{method:"POST",credentials:"include"}).then(r=>r.ok?r.json():null).then(d=>{if(d&&_adsSt)_adsSt.pending=!!d.gate;}).catch(()=>{});
  }else if(_isFreeApplier()&&_adsSt===null){adsCarrega();}
}

// Linha extra do CARD da lista (só quem não tem plano): e-mail + copiar + caixinha
function _lrCardRow(j){
  // Caixinha "Já enviei" pra QUALQUER conta logada (grátis, plano ou admin):
  // quem copia o e-mail e envia pelo próprio Gmail precisa poder marcar a vaga.
  if(!U)return "";
  if(!j.hasEmail||!j.email||j.emailBloqueado)return `<div style="margin-top:6px;font-size:11px;color:var(--t3)"><i class="ti ti-mail-off" style="font-size:11px"></i> Essa vaga não contém e-mail. Contate pelo telefone ou site.</div>`;
  return `<div style="margin-top:6px;padding-top:6px;border-top:1px dashed var(--border)">
    <div style="font-size:11.5px;font-weight:700;word-break:break-all;color:var(--t2);margin-bottom:5px"><i class="ti ti-mail" style="font-size:12px"></i> ${esc(j.email)}</div>
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
      <button type="button" class="btn btn-secondary btn-sm" data-em="${esc(j.email)}" onclick="event.stopPropagation();lrCopiar(this.dataset.em)"><i class="ti ti-copy"></i> Copiar e-mail</button>
      <label onclick="event.stopPropagation()" style="display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:800;cursor:pointer;color:var(--text)"><input type="checkbox" aria-label="Já enviei para esta vaga" data-id="${esc(j.id)}" onchange="lrMarcar(this.dataset.id,this)" style="width:19px;height:19px;accent-color:#16a34a;cursor:pointer"> Já enviei</label>
    </div>
  </div>`;
}

// Botões do DETALHE da vaga (só quem não tem plano)
function _lrDetailActs(j){
  return `<div style="width:100%;display:flex;flex-direction:column;gap:10px">
    <button type="button" class="btn btn-primary" data-em="${esc(j.email)}" onclick="lrCopiar(this.dataset.em)" style="justify-content:center;padding:12px"><i class="ti ti-copy"></i> Copiar e-mail da vaga</button>
    <label style="display:flex;align-items:center;gap:9px;font-size:13.5px;font-weight:800;cursor:pointer;padding:11px 13px;border:1.5px solid rgba(22,163,74,.4);background:rgba(22,163,74,.08);border-radius:12px;color:var(--text)"><input type="checkbox" data-id="${esc(j.id)}" onchange="lrMarcar(this.dataset.id,this)" style="width:20px;height:20px;accent-color:#16a34a;cursor:pointer"> Já enviei para esta vaga</label>
    <div style="font-size:11.5px;color:var(--t3);line-height:1.5">Copie, abra o seu Gmail, cole o e-mail, envie o seu currículo e volte aqui pra marcar. A vaga sai da sua lista e você não manda duas vezes pro mesmo empregador.</div>
  </div>`;
}

// Marca/desmarca "já enviei". Servidor é quem decide (anti-duplicata por e-mail
// do empregador); aqui só tira a vaga da tela e oferece DESFAZER por 7s.
async function lrMarcar(id,box){
  if(!id)return;
  const marcar=!box||box.checked!==false;
  if(box)box.disabled=true;
  try{
    const r=await fetch("/api/free-sent",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({caseNum:id,sheet:tab,sent:marcar})});
    const d=await jsonSafe(r);
    if(!r.ok||!d||d.ok!==true){if(box){box.checked=!marcar;box.disabled=false;}toast((d&&d.error)||"Não consegui marcar agora. Tente de novo.","r");return;}
    if(!marcar){await Promise.all([_loadSentIds(),loadEmpregadoresBloqueados(),_lrRecarregarHist()]);sSkip=0;sDone=false;sJobs=[];g("#jlist").innerHTML=mkSkels(6);loadSheetMeta(true);return;}
    const j=sJobs.find(x=>x.id===id||x.caseNum===id)||sCache[id]||null;
    if(j&&j.email)_empSent.add(String(j.email).toLowerCase().trim());
    _sentAll.add(id);
    sJobs=sJobs.filter(x=>x.id!==id&&x.caseNum!==id);
    const iid="s_"+String(id).replace(/[^a-zA-Z0-9]/g,"_");
    g("#jcard-"+iid)?.remove();
    sTotal=Math.max(0,sTotal-1);try{updSheetCounter();}catch(e){}
    g("#jd-empty")?.classList.remove("gone");const dc=g("#jd-content");if(dc)dc.style.display="none";closeMobDetail();
    _lrToastDesfazer(id);_lrRecarregarHist();
  }catch(e){if(box){box.checked=!marcar;box.disabled=false;}toast("Sem conexão. Tente de novo.","r");}
}
function _lrToastDesfazer(id){
  try{document.getElementById("lr-undo")?.remove();}catch(e){}
  const el=document.createElement("div");el.id="lr-undo";
  el.style.cssText="position:fixed;left:50%;bottom:84px;transform:translateX(-50%);z-index:9999;background:#14532d;color:#fff;border-radius:14px;padding:11px 14px;font-size:13px;font-weight:700;display:flex;align-items:center;gap:12px;box-shadow:0 10px 30px rgba(0,0,0,.35);max-width:92vw";
  el.innerHTML='<span>✅ Marcada como enviada — saiu da sua lista.</span><button type="button" style="background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.4);color:#fff;border-radius:9px;padding:6px 11px;font-weight:800;cursor:pointer;font-family:inherit">Desfazer</button>';
  el.querySelector("button").onclick=()=>{el.remove();lrMarcar(id,{checked:false});};
  document.body.appendChild(el);setTimeout(()=>el.remove(),7000);
}

async function _lrRecarregarHist(){
  try{const r=await fetch("/api/history",{credentials:"include"});if(!r.ok)return;const d=await r.json();
    HIST=d.history||[];APPLIED=new Set();HIST.forEach(h=>{if(h.jobId)APPLIED.add(h.jobId);});updHistBadge();
    if(curView==="hist")renderHist();}catch(e){}
}
// Aba Enviadas: devolve UMA vaga marcada grátis pra lista (e a tira do histórico)
async function lrDesfazerHist(id,sheet){
  if(!id)return;
  try{
    const r=await fetch("/api/free-sent",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({caseNum:id,sheet:sheet||undefined,sent:false})});
    const d=await jsonSafe(r);if(!r.ok||!d||d.ok!==true){toast((d&&d.error)||"Não consegui desfazer agora.","r");return;}
    _sentLoaded=false;await _loadSentIds();await loadEmpregadoresBloqueados();await _lrRecarregarHist();
    toast("↩️ Vaga devolvida pra sua lista.","g");
  }catch(e){toast("Sem conexão. Tente de novo.","r");}
}
// Aba Enviadas: desmarca TODAS as marcadas grátis (pra enviar tudo de novo)
async function lrDesmarcarTodas(){
  if(!confirm("Desmarcar todas as vagas que você marcou como enviadas de graça?\nElas voltam pra sua lista e você pode enviar de novo."))return;
  try{
    const r=await fetch("/api/free-sent",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({all:true,sent:false})});
    const d=await jsonSafe(r);if(!r.ok||!d||d.ok!==true){toast((d&&d.error)||"Não consegui desmarcar agora.","r");return;}
    _sentLoaded=false;await _loadSentIds();await loadEmpregadoresBloqueados();await _lrRecarregarHist();
    toast(`↩️ ${d.removed||0} vaga${(d.removed||0)!==1?"s":""} voltou${(d.removed||0)!==1?"ram":""} pra sua lista.`,"g");
  }catch(e){toast("Sem conexão. Tente de novo.","r");}
}

// ── Memória local por aparelho/usuário (try/catch: storage pode falhar) ──
function _lrKey(p){return "h2b_lr_"+p+"_"+String((U&&(U.email||U.name))||"u");}
function _lrLer(p){
  try{const v=localStorage.getItem(_lrKey(p));if(v!==null)return v;}catch(e){}
  // v-LR4: o "entendi" também vive na CONTA (servidor) — aparelho novo / cache limpo não pedem de novo.
  if((p==="intro"||p==="ajuda"||p==="tutorial"||p==="passos")&&U&&U.lrAck&&U.lrAck[p])return "1";
  return null;
}
function _lrGravar(p,v){
  try{localStorage.setItem(_lrKey(p),v);}catch(e){}
  if((p==="intro"||p==="ajuda"||p==="tutorial"||p==="passos")&&v==="1"){
    try{if(U){U.lrAck=Object.assign({},U.lrAck,{[p]:Date.now()});}
      fetch("/api/lr-ack",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({k:p})}).catch(()=>{});}catch(e){}
  }
}

// Painel fixo no topo da aba (grátis e admin): como enviar de graça + planos.
// MINIMIZA pra liberar a tela pra lista; minimizado vira 2 botões bonitos
// (envio automático/plano pago e "nossa lista × SeasonalJobs") + setinha pra abrir.
function _lrAvisoGratisHTML(){
  const min=_lrLer("guia_min")==="1";
  if(min){
    return `<div style="display:flex;gap:6px;align-items:stretch;width:100%">
      <button type="button" onclick="sv('plans')" style="flex:1;min-width:0;display:flex;align-items:center;gap:8px;padding:6px 10px;min-height:44px;border:0;border-radius:12px;cursor:pointer;font-family:inherit;text-align:left;color:#fff;background:linear-gradient(135deg,#7c3aed,#4f46e5);box-shadow:0 2px 8px rgba(99,102,241,.3)"><i class="ti ti-robot" style="font-size:19px;flex-shrink:0"></i><span style="min-width:0;line-height:1.15"><span style="display:block;font-size:12px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Envio automático</span><span style="display:block;font-size:10px;font-weight:700;opacity:.92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">💎 plano pago</span></span></button>
      <button type="button" onclick="lrAbrirIntro(false)" style="flex:1;min-width:0;display:flex;align-items:center;gap:8px;padding:6px 10px;min-height:44px;border:0;border-radius:12px;cursor:pointer;font-family:inherit;text-align:left;color:#fff;background:linear-gradient(135deg,#16a34a,#0d9488);box-shadow:0 2px 8px rgba(22,163,74,.28)"><i class="ti ti-target-arrow" style="font-size:19px;flex-shrink:0"></i><span style="min-width:0;line-height:1.15"><span style="display:block;font-size:12px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Nossa lista × Seasonal</span><span style="display:block;font-size:10px;font-weight:700;opacity:.92;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">entenda a diferença</span></span></button>
      <button type="button" onclick="lrGuiaToggle()" aria-label="Abrir: como enviar de graça" title="Abrir: como enviar de graça" style="width:44px;flex-shrink:0;border:1.5px solid rgba(22,163,74,.45);background:rgba(22,163,74,.1);color:#16a34a;border-radius:12px;cursor:pointer;font-size:20px;display:flex;align-items:center;justify-content:center"><i class="ti ti-chevron-down"></i></button>
    </div>`;
  }
  const passo=(n,t)=>`<div style="display:flex;gap:10px;align-items:flex-start"><div style="width:24px;height:24px;border-radius:50%;background:#16a34a;color:#fff;font-weight:900;font-size:13px;display:flex;align-items:center;justify-content:center;flex-shrink:0">${n}</div><div style="font-size:13px;line-height:1.45;color:var(--text)">${t}</div></div>`;
  return `<div style="display:flex;flex-direction:column;gap:10px;width:100%">
    <div style="display:flex;align-items:center;gap:10px"><div style="width:40px;height:40px;border-radius:12px;background:rgba(22,163,74,.15);display:flex;align-items:center;justify-content:center;flex-shrink:0"><i class="ti ti-gift" style="font-size:21px;color:#16a34a"></i></div>
      <div style="flex:1;min-width:0"><div style="font-size:14.5px;font-weight:900;color:#15803d">Aplicando de graça? É assim:</div><div style="font-size:12px;color:var(--t2);margin-top:1px">Você não paga nada e não precisa conectar o Google.</div></div>
      <button type="button" onclick="lrGuiaToggle()" aria-label="Minimizar este aviso" title="Minimizar" style="flex-shrink:0;display:flex;align-items:center;gap:5px;padding:8px 11px;border:1.5px solid rgba(22,163,74,.45);background:rgba(22,163,74,.1);color:#15803d;border-radius:11px;cursor:pointer;font-family:inherit;font-size:12px;font-weight:800"><i class="ti ti-chevron-up" style="font-size:16px"></i> Minimizar</button></div>
    ${passo(1,"<b>Copie o e-mail</b> de cada vaga (botão “Copiar e-mail”).")}
    ${passo(2,"Vá no <b>seu Gmail</b>, cole o e-mail, escreva e envie o seu currículo.")}
    ${passo(3,"Volte aqui e marque a caixinha <b>“Já enviei”</b>. A vaga vai pra aba <b>Enviadas</b> e some da sua lista. Quando terminar todas, você pode zerar a aba Enviadas e enviar de novo.")}
    <div style="font-size:11.5px;color:var(--t3);line-height:1.5">🔀 A ordem muda toda vez que você abre a lista, pra ninguém mandar sempre pros mesmos empregadores. Se você filtrar ou ordenar (ex.: maior salário), a ordem segue o filtro.</div>
    <div style="border:1.5px solid rgba(124,58,237,.45);background:rgba(124,58,237,.07);border-radius:14px;padding:11px 12px">
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><span style="font-size:10.5px;font-weight:900;letter-spacing:.5px;color:#fff;background:#7c3aed;border-radius:99px;padding:3px 9px">💎 PLANO PAGO</span><span style="font-size:12px;font-weight:800;color:var(--text)">Quer enviar mais rápido?</span></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" onclick="sv('plans')" style="flex:1;min-width:140px;display:flex;align-items:center;gap:8px;padding:10px 12px;border:1.5px solid rgba(124,58,237,.5);background:var(--sf2);color:var(--text);border-radius:12px;cursor:pointer;font-family:inherit;text-align:left"><i class="ti ti-click" style="font-size:22px;color:#7c3aed"></i><span><span style="display:block;font-size:12.5px;font-weight:900">Envio de 1 clique</span><span style="display:block;font-size:11px;color:var(--t2)">Abre a vaga e envia</span></span></button>
        <button type="button" onclick="sv('plans')" style="flex:1;min-width:140px;display:flex;align-items:center;gap:8px;padding:10px 12px;border:1.5px solid rgba(124,58,237,.5);background:var(--sf2);color:var(--text);border-radius:12px;cursor:pointer;font-family:inherit;text-align:left"><i class="ti ti-robot" style="font-size:22px;color:#7c3aed"></i><span><span style="display:block;font-size:12.5px;font-weight:900">Envio automático</span><span style="display:block;font-size:11px;color:var(--t2)">Envia sozinho, até com você fora</span></span></button>
      </div>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button type="button" class="btn btn-secondary btn-sm" onclick="lrAbrirIntro(false)"><i class="ti ti-target-arrow"></i> Nossa lista × SeasonalJobs: qual a diferença?</button>
    </div>
  </div>`;
}
function renderLrGuia(){
  const el=g("#lr-guia");if(!el)return;
  if(!U||(!U.isAdmin&&!U.needsPlan)){el.style.display="none";el.innerHTML="";return;}
  const min=_lrLer("guia_min")==="1";
  el.style.display="flex";el.style.flexWrap="wrap";
  el.style.padding=min?"0":"14px 16px";
  el.style.background=min?"transparent":"rgba(22,163,74,.08)";
  el.style.border=min?"none":"1.5px solid rgba(22,163,74,.4)";
  el.innerHTML=_lrAvisoGratisHTML();
}
function lrGuiaToggle(){_lrGravar("guia_min",_lrLer("guia_min")==="1"?"0":"1");renderLrGuia();}

// Detalhe da vaga pra quem TEM plano / admin: o "Candidatar-se" continua, e a
// caixinha "Já enviei" fica logo abaixo (pra quem copiou o e-mail e mandou pelo Gmail).
function _lrDetailMarcar(j){
  return `<div style="margin-top:10px;display:flex;flex-direction:column;gap:8px;padding:11px 12px;border:1.5px dashed rgba(22,163,74,.45);border-radius:12px">
    <div style="font-size:11.5px;color:var(--t2);line-height:1.5">Mandou pelo <b>seu Gmail</b> (fora do site)? Marque pra essa vaga ir pra aba Enviadas e não aparecer de novo.</div>
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
      <button type="button" class="btn btn-secondary btn-sm" data-em="${esc(j.email)}" onclick="lrCopiar(this.dataset.em)"><i class="ti ti-copy"></i> Copiar e-mail</button>
      <label style="display:inline-flex;align-items:center;gap:8px;font-size:13px;font-weight:800;cursor:pointer;color:var(--text)"><input type="checkbox" data-id="${esc(j.id)}" onchange="lrMarcar(this.dataset.id,this)" style="width:20px;height:20px;accent-color:#16a34a;cursor:pointer"> Já enviei para esta vaga</label>
    </div>
  </div>`;
}

// Explicação completa (boas-vindas + janela "Como funciona"). Texto único,
// usado na Home (1ª visita) e no botão do aviso. Só afirma o que é
// verificável: o que a lista oficial NÃO traz (e-mail) e o que a nossa traz.
function _lrExplicacaoHTML(){
  const bloco=(ic,tit,txt,cor)=>`<div style="display:flex;gap:12px;align-items:flex-start;padding:12px 13px;border:1.5px solid var(--border);border-radius:14px;background:var(--sf2)"><div style="width:36px;height:36px;border-radius:11px;background:${cor||"rgba(99,102,241,.14)"};display:flex;align-items:center;justify-content:center;flex-shrink:0"><i class="ti ${ic}" style="font-size:19px"></i></div><div style="min-width:0"><div style="font-size:13.5px;font-weight:900;color:var(--text);margin-bottom:3px">${tit}</div><div style="font-size:12.5px;line-height:1.55;color:var(--t2)">${txt}</div></div></div>`;
  return `<div style="display:flex;flex-direction:column;gap:10px">
    ${bloco("ti-alert-triangle","No SeasonalJobs as vagas vêm todas misturadas","O site oficial mistura todas as vagas H-2B. Muitas são de empresas que <b>não contratam de fora do país</b> (só extensão de visto ou outros tipos). Quem envia por lá acaba mandando currículo pra vaga que não vai responder, e perde tempo.","rgba(245,158,11,.18)")}
    ${bloco("ti-target-arrow","Na lista randomizada do H2BApply é direto ao ponto","A nossa lista randomizada é tratada: só tem <b>empresas que abriram petição pra contratar fora do país</b>. Você vai direto na empresa certa.","rgba(22,163,74,.16)")}
    ${bloco("ti-clock-bolt","Sem perder até 10 minutos por vaga","A lista randomizada oficial <b>não traz o e-mail</b>: você copia o ETA Case Number, procura no SeasonalJobs, acha a vaga e só então copia o e-mail. Aqui, quando sai a lista nova, o site já busca tudo e deixa a vaga completa. Você copia o e-mail, envia e marca.","rgba(59,130,246,.16)")}
    <div style="font-size:14px;font-weight:900;color:var(--text);margin:6px 2px 0">Três jeitos de enviar</div>
    ${bloco("ti-gift","1. Grátis — copiar e colar","Na aba Listas randomizadas você copia o e-mail da vaga, cola no seu Gmail, envia e marca “Já enviei”. <b>Não custa nada</b> e não usa a conexão do Google do site.","rgba(22,163,74,.16)")}
    ${bloco("ti-click","2. Pago — envio manual de 1 clique","Você abre a vaga e clica em enviar. O site manda pelo seu Gmail conectado.","rgba(99,102,241,.16)")}
    ${bloco("ti-robot","3. Pago — envio automático","Você escolhe as vagas, cadastra currículo, título e corpo do e-mail e liga. Ele envia até 100 e-mails por dia (300 no plano Máximo) <b>sem você estar no computador</b>, e continua mesmo se você sair da conta. Sua única tarefa é olhar o seu e-mail pra ver as respostas dos empregadores.","rgba(124,58,237,.16)")}
  </div>`;
}
// Explicação ilustrada (card obrigatório na 1ª abertura + botão "Nossa lista × SeasonalJobs").
// Só afirma o que é verificável; os pontinhos são DESENHO ilustrativo, sem percentual.
function _lrIntroHTML(){
  const dot=c=>`<span style="width:15px;height:15px;border-radius:50%;background:${c};display:inline-block"></span>`;
  const V="#16a34a",C="#9ca3af";
  const caixa=(tit,dots,sub,cor)=>`<div style="flex:1;min-width:120px;border:2px solid ${cor};border-radius:14px;padding:10px 8px;text-align:center;background:var(--sf2)"><div style="font-size:13px;font-weight:900;margin-bottom:7px;color:var(--text)">${tit}</div><div style="display:flex;flex-wrap:wrap;gap:5px;justify-content:center;margin-bottom:7px">${dots}</div><div style="font-size:11.5px;line-height:1.35;color:var(--t2)">${sub}</div></div>`;
  const sec=(ico,tit,corpo,cor)=>`<div style="border:1.5px solid ${cor||"var(--border)"};border-radius:16px;padding:14px;background:var(--sf2)"><div style="font-size:16px;font-weight:900;color:var(--text);margin-bottom:8px">${ico} ${tit}</div>${corpo}</div>`;
  const p=t=>`<div style="font-size:14px;line-height:1.55;color:var(--text)">${t}</div>`;
  const mistura=[V,C,C,V,C,V,C,C,V,C].map(dot).join("");
  const boas=[V,V,V,V,V].map(dot).join("");
  const mes=(m,quando,cor)=>`<div style="flex:1;min-width:130px;border-radius:14px;padding:12px;text-align:center;background:${cor};color:#fff"><div style="font-size:12px;font-weight:800;opacity:.9">Lista sai em</div><div style="font-size:22px;font-weight:900;line-height:1.1;margin:2px 0 6px">${m}</div><div style="font-size:12px;font-weight:700;opacity:.95">vagas começam em</div><div style="font-size:17px;font-weight:900">${quando}</div></div>`;
  return `<div style="display:flex;flex-direction:column;gap:12px">
    ${sec("🔎","De onde vêm as vagas?",
      `<div style="display:flex;align-items:center;gap:6px;margin-bottom:10px"><div style="flex:1">${caixa("SeasonalJobs",mistura,"Tudo misturado","#9ca3af")}</div><div style="font-size:20px;color:var(--t2);flex-shrink:0">➜</div><div style="flex:1">${caixa("H2BApply",boas,"Só quem contrata de fora","#16a34a")}</div></div>
       <div style="font-size:11.5px;color:var(--t3);margin-bottom:8px;line-height:1.5"><span style="color:${V}">●</span> empresa que pode contratar de fora do país &nbsp; <span style="color:${C}">●</span> empresa que só estende visto de quem já está nos EUA, ou outro tipo. <i>(Desenho só pra ilustrar.)</i></div>
       ${p("<b>Todas as vagas daqui são do SeasonalJobs</b> (site do governo dos EUA). Todas têm o link oficial. Nenhuma vaga é inventada.")}
       <div style="height:6px"></div>
       ${p("A diferença: <b>nós separamos</b> as empresas que podem contratar <b>de fora do país</b>. Esta é a <b>lista randomizada</b>. No SeasonalJobs tudo vem misturado, e muito currículo vai pra empresa que não contrata de fora.")}`,"rgba(22,163,74,.4)")}
    ${sec("🇧🇷","Está no Brasil?",
      p("Então aplique <b>pela lista randomizada</b> daqui. Assim seu currículo vai pra empresa certa, sem perder tempo."),"rgba(59,130,246,.4)")}
    ${sec("📅","Quando sai a lista nova?",
      `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">${mes("JANEIRO","1º de ABRIL","linear-gradient(135deg,#f59e0b,#ea580c)")}${mes("JULHO","1º de OUTUBRO","linear-gradient(135deg,#3b82f6,#4f46e5)")}</div>
       ${p("A lista nova aparece <b>direto aqui no site</b>, já com e-mail e informações da empresa. No SeasonalJobs a lista não traz e-mail nem dados do empregador, e fica bem mais difícil de acompanhar.")}`)}
    ${sec("♻️","Lista antiga ainda vale!",
      p("Agora (novembro e dezembro), aplique na lista de <b>Jan 2026</b>. Muitas empresas pedem de novo em janeiro, pra começar em <b>1º de abril</b>. A data de início que aparece é da lista anterior, e <b>tudo bem</b>: você está aplicando pensando na próxima temporada."),"rgba(245,158,11,.45)")}
    ${sec("🎁","Como enviar de graça",
      p("<b>1.</b> Copie o e-mail da vaga.<br><b>2.</b> Cole no <b>seu Gmail</b> e envie o currículo.<br><b>3.</b> Volte aqui e marque <b>“Já enviei”</b>. A vaga vai pra aba Enviadas.")+
      `<div style="font-size:12.5px;color:var(--t2);margin-top:8px;line-height:1.5"><b>Não custa nada.</b> Envio de 1 clique e envio automático são <b>planos pagos</b>, só se você quiser mais rapidez.</div>`,"rgba(22,163,74,.4)")}
  </div>`;
}
function lrAbrirIntro(obrigatorio){
  try{document.getElementById("lr-intro")?.remove();}catch(e){}
  const ov=document.createElement("div");ov.id="lr-intro";ov.className="overlay";ov.style.zIndex="9998";
  const rodape=obrigatorio
    ?`<label style="display:flex;align-items:center;gap:10px;font-size:14px;font-weight:800;cursor:pointer;color:var(--text);margin-bottom:10px"><input type="checkbox" id="lr-intro-ck" onchange="lrIntroCk(this)" style="width:22px;height:22px;accent-color:#16a34a;cursor:pointer;flex-shrink:0"> Li tudo e entendi a diferença</label>
       <button type="button" id="lr-intro-ok" class="btn btn-primary" disabled onclick="lrFecharIntro()" style="width:100%;justify-content:center;padding:13px;opacity:.5">Entendi, ver as vagas</button>`
    :`<button type="button" class="btn btn-primary" onclick="document.getElementById('lr-intro')?.remove()" style="width:100%;justify-content:center;padding:13px">Fechar</button>`;
  ov.innerHTML=`<div class="modal" style="max-width:600px"><div class="mhandle"></div><div class="mhdr"><div class="mttl">${obrigatorio?"Antes de começar: entenda em 1 minuto":"Nossa lista × SeasonalJobs"}</div>${obrigatorio?"":'<button aria-label="Fechar" title="Fechar" class="mx" type="button"><i class="ti ti-x"></i></button>'}</div><div class="mbody" style="max-height:62vh;overflow-y:auto">${_lrIntroHTML()}</div><div style="padding:12px 16px 16px;border-top:1px solid var(--border)">${rodape}</div></div>`;
  if(!obrigatorio){
    ov.addEventListener("click",e=>{if(e.target===ov)ov.remove();});
    const x=ov.querySelector(".mx");if(x)x.onclick=()=>ov.remove();
  }
  document.body.appendChild(ov);
}
function lrIntroCk(cb){const b=g("#lr-intro-ok");if(!b)return;b.disabled=!cb.checked;b.style.opacity=cb.checked?"1":".5";}
function lrFecharIntro(){
  _lrGravar("intro","1");_lrGravar("guia_min","1");
  try{_lrFecharWelcome();}catch(e){}
  try{document.getElementById("lr-intro")?.remove();}catch(e){}
  try{renderLrGuia();}catch(e){}
  if(_lrLer("ajuda")!=="1")setTimeout(()=>{try{lrAbrirAjuda(true);}catch(e){}},250);
}
// 1ª vez que a pessoa abre "Listas randomizadas": card obrigatório com "entendi"
function lrPrimeiraVez(){
  if(!U||curView!=="jobs"||document.getElementById("lr-intro")||document.getElementById("lr-ajuda"))return;
  if(_lrLer("intro")!=="1"){lrAbrirIntro(true);return;}
  if(_lrLer("ajuda")!=="1")lrAbrirAjuda(true);
}

// ❓ v-LR4 (dono, 07/11/2026): botão "?" dourado, sempre à mão na aba. Abre um
// cartão curto com mini calendário: a lista é antiga, a nova sai em janeiro,
// e lista antiga ainda serve (o e-mail é da EMPRESA). Na 1ª vez exige o
// "entendi" (a pessoa precisa saber a hora do visto); depois é só abrir e fechar.
function _lrFab(mostrar){
  let b=document.getElementById("lr-fab");
  let off=false;try{off=localStorage.getItem("h2b_lr_fab_off")===new Date().toISOString().slice(0,10);}catch(e){}
  if(!mostrar||!U||off){if(b)b.remove();document.getElementById("lr-fab-x")?.remove();return;}
  if(b)return;
  b=document.createElement("button");b.id="lr-fab";b.type="button";
  b.setAttribute("aria-label","Ajuda: quando sai a lista nova");b.title="Quando sai a lista nova?";
  b.style.cssText="position:fixed;right:14px;bottom:calc(86px + env(safe-area-inset-bottom,0px));z-index:900;width:52px;height:52px;border-radius:50%;border:2px solid #fff7d6;background:linear-gradient(135deg,#fde68a,#f59e0b 55%,#d97706);color:#4a2c00;font-size:26px;font-weight:900;box-shadow:0 6px 18px rgba(217,119,6,.55);cursor:pointer;display:flex;align-items:center;justify-content:center;line-height:1";
  b.textContent="?";b.onclick=()=>lrAbrirAjuda(false);
  document.body.appendChild(b);
  const x=document.createElement("button");x.id="lr-fab-x";x.type="button";x.setAttribute("aria-label","Fechar o botão de ajuda por hoje");x.title="Fechar por hoje";x.textContent="✕";
  x.style.cssText="position:fixed;right:6px;bottom:calc(132px + env(safe-area-inset-bottom,0px));z-index:901;width:34px;height:34px;border-radius:50%;border:1.5px solid #fff;background:#475569;color:#fff;font-size:12px;font-weight:900;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,.3);padding:0";
  x.onclick=()=>{try{localStorage.setItem("h2b_lr_fab_off",new Date().toISOString().slice(0,10));}catch(e){}b.remove();x.remove();};
  document.body.appendChild(x);
}
function _lrAjudaHTML(){
  const MES=["JAN","FEV","MAR","ABR","MAI","JUN","JUL","AGO","SET","OUT","NOV","DEZ"];
  const mc=(i)=>{
    const lista=(i===0||i===6),inicio=(i===3||i===9);
    const bg=lista?"linear-gradient(135deg,#f59e0b,#d97706)":inicio?"linear-gradient(135deg,#3b82f6,#4f46e5)":"var(--sf2)";
    const cor=(lista||inicio)?"#fff":"var(--t2)";
    const sub=lista?"lista nova":inicio?"vagas começam":"";
    return `<div style="border-radius:10px;padding:7px 2px;text-align:center;background:${bg};color:${cor};border:1.5px solid ${(lista||inicio)?"transparent":"var(--border)"};min-height:48px"><div style="font-size:12px;font-weight:900">${MES[i]}</div><div style="font-size:9px;font-weight:700;line-height:1.15;margin-top:3px">${sub}</div></div>`;
  };
  const li=t=>`<div style="font-size:14px;line-height:1.5;color:var(--text);margin-top:8px">${t}</div>`;
  return `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">${MES.map((_,i)=>mc(i)).join("")}</div>
    <div style="font-size:11.5px;color:var(--t3);margin-top:6px"><span style="color:#d97706">●</span> a lista nova sai &nbsp; <span style="color:#4f46e5">●</span> o trabalho começa</div>
    ${li("📋 <b>As listas randomizadas daqui são as antigas.</b> A próxima sai <b>em janeiro</b>.")}
    ${li("✅ Isso <b>não impede</b> você de falar com as mesmas empresas do ano passado: o e-mail é da <b>empresa</b>, e muita empresa pede de novo.")}
    ${li("🕐 <b>Antes da lista nova sair, use a do ano passado.</b> Lista de janeiro → trabalho começa em abril. Lista de julho → trabalho começa em outubro.")}
    ${li("🆕 <b>Quando a nova sair, passe a usar a nova.</b>")}`;
}
function lrAbrirAjuda(obrigatorio){
  try{document.getElementById("lr-ajuda")?.remove();}catch(e){}
  const ov=document.createElement("div");ov.id="lr-ajuda";ov.className="overlay";ov.style.zIndex="9997";
  const rodape=obrigatorio
    ?`<label style="display:flex;align-items:center;gap:10px;font-size:14px;font-weight:800;cursor:pointer;color:var(--text);margin:14px 0 10px"><input type="checkbox" id="lr-ajuda-ck" onchange="lrAjudaCk(this)" style="width:22px;height:22px;accent-color:#16a34a;flex-shrink:0"> Entendi: a lista é antiga e a nova sai em janeiro</label>
       <button type="button" id="lr-ajuda-ok" class="btn btn-primary" disabled onclick="lrAjudaFechar(true)" style="width:100%;justify-content:center;padding:13px;opacity:.5">Entendi, ver as vagas</button>`
    :`<button type="button" class="btn btn-primary" onclick="lrAjudaFechar(false)" style="width:100%;justify-content:center;padding:13px;margin-top:14px">Fechar</button>`;
  ov.innerHTML=`<div class="modal" style="max-width:520px"><div class="mhandle"></div><div class="mhdr"><div class="mttl">📅 Quando sai a lista nova?</div>${obrigatorio?"":'<button aria-label="Fechar" class="mx" type="button">✕</button>'}</div><div class="mbody" style="padding:4px 16px 16px">${_lrAjudaHTML()}<button type="button" onclick="lrAjudaFechar(false);window._aprSubPend='jornada';sv('aprenda')" style="width:100%;display:flex;align-items:center;gap:11px;padding:12px 14px;margin-top:14px;border:0;border-radius:14px;cursor:pointer;font-family:inherit;text-align:left;color:#fff;background:linear-gradient(135deg,#0ea5e9,#4f46e5);box-shadow:0 4px 14px rgba(79,70,229,.3)"><span style="font-size:26px;flex-shrink:0">🧭</span><span style="min-width:0;line-height:1.25"><span style="display:block;font-size:14px;font-weight:900">Quer aprender tudo sobre os vistos de trabalho nos EUA?</span><span style="display:block;font-size:12px;font-weight:700;opacity:.92">Abrir o guia H-2B e H-2A, do zero ao embarque</span></span></button>${rodape}</div></div>`;
  if(!obrigatorio){
    ov.addEventListener("click",e=>{if(e.target===ov)lrAjudaFechar(false);});
    const x=ov.querySelector(".mx");if(x)x.onclick=()=>lrAjudaFechar(false);
  }
  document.body.appendChild(ov);
}
function lrAjudaCk(cb){const b=g("#lr-ajuda-ok");if(!b)return;b.disabled=!cb.checked;b.style.opacity=cb.checked?"1":".5";}
function lrAjudaFechar(gravar){
  if(gravar)_lrGravar("ajuda","1");
  try{document.getElementById("lr-ajuda")?.remove();}catch(e){}
}

// Boas-vindas na Home: aparece na 1ª visita de quem não tem plano e some no "Entendi"
function _lrWelcomeKey(){return "h2b_lr_boasvindas_v1_"+String((U&&(U.email||U.name))||"u");}
function _lrRenderWelcome(){
  const slot=g("#lr-welcome-slot");if(!slot)return;
  let visto=false;try{visto=localStorage.getItem(_lrWelcomeKey())==="1";}catch(e){}
  if(!visto&&_lrLer("tutorial")==="1")visto=true; // v-LR4: já aceitou antes (guardado na conta)
  if(!U||U.isAdmin||!U.needsPlan||visto){slot.innerHTML="";return;}
  slot.innerHTML=`<div style="padding:12px 14px 0"><div style="border:1.5px solid rgba(22,163,74,.35);background:rgba(22,163,74,.07);border-radius:18px;padding:16px">
    <div style="font-size:16px;font-weight:900;color:var(--text);margin-bottom:4px">👋 Bem-vindo ao H2BApply</div>
    <div style="font-size:12.5px;color:var(--t2);line-height:1.5;margin-bottom:12px">Entenda em 1 minuto a diferença pro site oficial e como enviar de graça.</div>
    ${_lrExplicacaoHTML()}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
      <button type="button" class="btn btn-primary" onclick="sv('jobs')"><i class="ti ti-list-details"></i> Abrir as Listas randomizadas</button>
      <button type="button" class="btn btn-secondary" onclick="_lrFecharWelcome()">Entendi</button>
    </div></div></div>`;
}
function _lrFecharWelcome(){try{localStorage.setItem(_lrWelcomeKey(),"1");}catch(e){}_lrGravar("tutorial","1");const s=g("#lr-welcome-slot");if(s)s.innerHTML="";}

function mkSheetCard(j){
  const iid="s_"+j.id.replace(/[^a-zA-Z0-9]/g,"_");
  // O servidor agora retorna: visa, active, title (occupation), category, state, start, workers, wage
  const jobTitle=j.title||j.occupation||j.company||"–";
  const catInfo=getOccupationCategoryByKey(j.category, jobTitle);
  const isApplied=APPLIED.has(j.id);

  // Monta tags completas com dados que já vêm do servidor
  // v209: badge de status (ativa/inativa) REMOVIDO — regra de negócio
  // permanente (docs/H2BAPPLY_PRODUCT_RULES.md 7b): cada vaga é enriquecida
  // UMA vez e nunca mais reconferida, então "ativa/inativa" reflete só o
  // instante da coleta e vira uma mentira com o tempo — nenhum status de
  // vaga pode aparecer pro usuário, nem como badge nem como filtro.
  const visaTag=j.visa
    ?`<span class="tag ${j.visa==="H-2A"?"ta":"tb"}">${j.visa}</span>`
    :'<span class="tag tb">H-2B</span>';
  // Data de início sempre NEUTRA (cinza): lista antiga continua válida pra aplicar
  // pensando na próxima temporada — nada de cor de alerta nem "vaga inativa".
  const dateLbl=j.start&&j.start!=="–"?`<span class="tag tgr"><i class="ti ti-calendar" style="font-size:9px"></i>${esc(_fmtDataBR(j.start))}</span>`:"";
  const wkTag=j.workers&&j.workers>0?`<span class="tag tgr">👥 ${j.workers} vagas</span>`:"";

  const _inAutoQ=_autoQueueIds.has(j.id)||_autoQueueIds.has(j.caseNum);
  return`<div class="jcard${isApplied||_inAutoQ?" applied":""}" id="jcard-${iid}" onclick="selSheetJob('${esc(j.id)}')" role="button" tabindex="0"${(isApplied||_inAutoQ)?' style="display:none"':""}>
    <div class="jcard-cat-row" style="display:flex;align-items:center;justify-content:space-between;margin-bottom:3px;padding-right:22px;gap:6px">
      <span class="jcard-cat-badge" id="jctg-cat-${iid}"><i class="ti ${esc(catInfo.icon)}" style="font-size:9px"></i> ${esc(catInfo.name)}</span>
      ${j.wage&&j.wage!=="–"?`<span style="font-size:12.5px;font-weight:900;color:#059669;white-space:nowrap">${esc(j.wage)}</span>`:""}
    </div>
    <div class="jcard-title" id="jct-${iid}">${esc(jobTitle)}</div>
    <div class="jcard-co" id="jcc-${iid}"><i class="ti ti-building" style="font-size:10px"></i> ${esc(j.company||"–")} · <i class="ti ti-map-pin" style="font-size:10px"></i> ${j.city&&j.city!=="–"?esc(j.city)+", ":""}${esc(j.state||"–")}</div>
    <div class="jcard-tags" id="jctg-${iid}">${visaTag}${wkTag}${dateLbl}</div>
    ${_lrCardRow(j)}
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px">
      <span style="font-size:12px;font-weight:800;color:var(--blue)">Ver detalhes e localização <i class="ti ti-chevron-right" style="font-size:12px"></i></span>
      ${j.url?`<a href="${esc(j.url)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" style="display:inline-flex;align-items:center;gap:3px;font-size:11px;color:var(--t3);text-decoration:none;padding:6px 0 6px 8px"><i class="ti ti-external-link" style="font-size:11px"></i>DOL</a>`:""}
    </div>
  </div>`;
}

// ══ Occupation category resolver ══
// v166 (Ordem 6f — público 100% brasileiro): nomes traduzidos pra PT, com o
// MESMO sentido dos rótulos de CATEGORY_LABELS (server.js) — pra não ter 2
// traduções divergentes da mesma categoria entre o badge do card e o chip
// de filtro. Ícones Tabler mantidos (já funcionam, sem risco de regressão
// visual — só o texto mudou).
const OCC_MAP=[
  {keys:["landscape","landscap","lawn","garden","groundskee","turf","horticultur","nursery","tree"],icon:"ti-leaf",name:"Jardim/Paisagismo"},
  {keys:["harvest","farm","agricultural","crop","plant","tobacco","pickle","cucumber","fruit","vegetable","orchard","berry","grape","mushroom"],icon:"ti-plant-2",name:"Fazenda/Agrícola"},
  {keys:["construction","carpenter","concrete","drywaller","mason","roofer","ironwork","electrician","plumber","welder","builder","pipefitter"],icon:"ti-building-factory-2",name:"Construção"},
  {keys:["housekeeper","housekeepin","hotel","motel","resort","room attend","laundry","linen"],icon:"ti-bed",name:"Hotelaria/Limpeza"},
  {keys:["seafood","crab","lobster","fish","shrimp","clam","oyster","scallop","blue crab","dungeness"],icon:"ti-fish",name:"Frutos do Mar"},
  {keys:["golf","greenskeep","caddie","fairway"],icon:"ti-golf",name:"Campo de Golfe"},
  {keys:["amusement","theme park","ride operat","carnival","fair"],icon:"ti-mood-happy",name:"Parque de Diversões"},
  {keys:["forest","timber","logging","reforestat","tree planting","sawmill"],icon:"ti-trees",name:"Florestal"},
  {keys:["lifeguard","swim","pool attendant","aquatic"],icon:"ti-swimming",name:"Salva-vidas"},
  {keys:["food prep","cook","kitchen","dishwasher","restaurant","cafeteria","food service","prep cook","line cook","food preparation"],icon:"ti-chef-hat",name:"Alimentação"},
  {keys:["cleaner","janitor","custodian","sanitation","maid"],icon:"ti-vacuum-cleaner",name:"Limpeza"},
  {keys:["driver","chauffeur","truck","delivery","transport"],icon:"ti-truck",name:"Motorista"},
  {keys:["ski","snowboard","winter","mountain","resort"],icon:"ti-snowflake",name:"Estação de Esqui"},
  {keys:["packer","packag","assembly","production","manufactur","process"],icon:"ti-box",name:"Produção/Embalagem"},
  {keys:["cashier","retail","sale","store","market"],icon:"ti-shopping-bag",name:"Varejo"},
];
function getOccupationCategory(title){
  if(!title)return{icon:"ti-briefcase",name:"Outros"};
  const tl=title.toLowerCase();
  for(const cat of OCC_MAP){if(cat.keys.some(k=>tl.includes(k)))return{icon:cat.icon,name:cat.name};}
  return{icon:"ti-briefcase",name:"Outros"};
}
function getOccupationCategoryByKey(catKey, title){
  // v167 (revisão 07/09/2026): o keyMap local só cobria 10 das ~30 chaves
  // reais (faltava TODA a família H-2A — crop/equipment_op/livestock/... —
  // e food/driver/ski/cleaning do H-2B), então ~80-100% das vagas dessas
  // categorias caíam no fallback por palavra-chave (getOccupationCategory)
  // e mostravam um nome DIFERENTE do chip de filtro (que usa CATEGORY_LABELS
  // via /api/category-groups) — ex.: "Ag Equipment Operator" virava "Outros"
  // no card mas "🚜 Operador de Máquinas" no chip. Fonte única agora: o mesmo
  // dicionário do servidor (window._catLabels, carregado por _ensureCatLabels
  // ao trocar de aba — nunca precisa do wizard do automático pra existir).
  const iconMap={
    landscape:"ti-leaf",construction:"ti-building-factory-2",housekeeper:"ti-bed",
    housekeeping:"ti-bed",seafood:"ti-fish",farm:"ti-plant-2",golf:"ti-golf",
    amusement:"ti-mood-happy",forest:"ti-trees",lifeguard:"ti-swimming",
  };
  const dictLabel=catKey&&window._catLabels&&window._catLabels[catKey]&&window._catLabels[catKey].label;
  if(dictLabel)return{icon:iconMap[catKey]||"ti-briefcase",name:dictLabel};
  // Dicionário do servidor ainda não carregou (raríssimo — 1ª fração de
  // segundo da 1ª visita) — mesmo fallback parcial de sempre, nunca pior.
  const keyMap={
    landscape:{icon:"ti-leaf",name:"Jardim/Paisagismo"},
    construction:{icon:"ti-building-factory-2",name:"Construção"},
    housekeeper:{icon:"ti-bed",name:"Hotelaria/Limpeza"},
    housekeeping:{icon:"ti-bed",name:"Hotelaria/Limpeza"},
    seafood:{icon:"ti-fish",name:"Frutos do Mar"},
    farm:{icon:"ti-plant-2",name:"Fazenda/Agrícola"},
    golf:{icon:"ti-golf",name:"Campo de Golfe"},
    amusement:{icon:"ti-mood-happy",name:"Parque de Diversões"},
    forest:{icon:"ti-trees",name:"Florestal"},
    lifeguard:{icon:"ti-swimming",name:"Salva-vidas"},
  };
  if(catKey&&keyMap[catKey])return keyMap[catKey];
  // Fall back to title-based detection (so "Food Preparation Workers" gets chef hat)
  return getOccupationCategory(title||"");
}

// 🧹 GUARDA-RAIZ anti-duplicado (dono, 22/07/2026): "se a pessoa enviou,
// essa vaga não aparece mais pra ela". Empregador já contatado (enviado OU
// na fila do automático) → vaga varrida da lista no instante em que o
// e-mail é conhecido — antes do clique quando der, no clique quando não.
function _sweepContactedCard(cn,email){
  const st=(typeof empregadorStatus==="function")?empregadorStatus(email):null;
  if(!st)return null;
  const card=g("#jcard-s_"+String(cn).replace(/[^a-zA-Z0-9]/g,"_"));
  if(card&&card.style.display!=="none")card.style.display="none";
  return st;
}
// Mostra a vaga OU varre o card e explica — retorna true se mostrou.
function _showJobOrSweep(cn,j){
  const st=_sweepContactedCard(cn,j&&j.email);
  if(!st){selJob=j;showDetail(mkDetailHTML(j));return true;}
  selJob=null;
  const msg=st==="sent"
    ?"Você já enviou candidatura pra essa empresa — a vaga foi removida da sua lista. (Ela só volta se você resetar os enviados.)"
    :"Essa empresa está na fila do seu envio automático — o robô cuida dela. Vaga removida da sua lista.";
  toast(st==="sent"?"🧹 Já enviada — vaga removida da lista.":"🤖 Na fila do automático — vaga removida.","au");
  showDetail(`<div class="jd-content"><div class="alert al-green" style="margin-top:8px"><i class="ti ti-check"></i><div>${msg}</div></div></div>`);
  return false;
}

// v223 (ordem do dono, "só planilhas a partir de agora"): não existe mais
// nenhuma consulta em tempo real ao DOL — o detalhe da vaga é 100% o que já
// está na planilha carregada (cache em memória ou /api/sheet-meta), sempre
// síncrono, sem round-trip nem estado de "carregando detalhes".
function selSheetJob(cn){
  document.querySelectorAll(".jcard").forEach(c=>c.classList.remove("active"));
  g("#jcard-s_"+cn.replace(/[^a-zA-Z0-9]/g,"_"))?.classList.add("active");
  // 1) Cache em memória (v38: com guarda de empregador contatado)
  if(sCache[cn]){_showJobOrSweep(cn,sCache[cn]);return;}
  // 2) O que já veio de /api/sheet-meta pra esta planilha
  const localMeta=sJobs.find(x=>x.id===cn||x.caseNum===cn);
  if(localMeta){
    const j={...localMeta,fromSheet:true};
    sCache[cn]=j;
    _showJobOrSweep(cn,j);
    return;
  }
  showDetail(`<div class="jd-content"><div class="alert al-amber"><i class="ti ti-alert-triangle"></i><div>Vaga não encontrada nesta planilha.<br><strong>Case:</strong> ${esc(cn)}</div></div></div>`);
}

// ═══════════════════════════════════════════
//  CARD + DETAIL
// ═══════════════════════════════════════════

// v91 (reestruturação parte 4): data ISO → dd/mm/aaaa pro público brasileiro
function _fmtDataBR(v){const m=String(v||"").match(/^(\d{4})-(\d{2})-(\d{2})/);return m?`${m[3]}/${m[2]}/${m[1]}`:String(v||"");}
function mkDetailHTML(j){
  // v91: campo sem dado NÃO vira traço feio ("–, TENNESSEE", "– → –",
  // "null posição(ões)") — ou mostra o dado de verdade, ou a caixa some.
  const _local=[j.city,j.state].filter(x=>x&&x!=="–").join(", ");
  const _temIni=j.start&&j.start!=="–", _temFim=j.end&&j.end!=="–";
  const _periodo=_temIni||_temFim?`${_temIni?_fmtDataBR(j.start):"A definir"} → ${_temFim?_fmtDataBR(j.end):"A definir"}`:"";
  const _nWk=parseInt(j.workers,10)||0;
  return`<div class="jd-content">
    <div class="jd-title">${esc(j.title)}</div>
    <div class="jd-co"><i class="ti ti-building"></i>${esc(j.company)}</div>
    <div class="jd-tags">
      <span class="tag ${j.visa==="H-2A"?"ta":"tb"}">${j.visa==="H-2A"?"🌾 H-2A Agrícola":"🔧 H-2B Não-Agrícola"}</span>
      ${APPLIED.has(j.id)?'<span class="tag tp"><i class="ti ti-check"></i>Enviado</span>':""}
    </div>
    <div class="info-grid">
      <div class="info-box"><div class="info-lbl">Salário</div><div class="info-val">${esc(j.wage&&j.wage!=="–"?j.wage:"A combinar")}</div></div>
      ${_local?`<div class="info-box"><div class="info-lbl">Local</div><div class="info-val">${esc(_local)}</div></div>`:""}
      ${_local?`<div class="info-box" style="grid-column:1/-1;padding:0;border-color:rgba(52,211,153,.4)"><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([j.company,j.addr,j.city,j.state].filter(x=>x&&x!=="–").join(", "))}" target="_blank" rel="noopener noreferrer" style="display:flex;align-items:center;gap:9px;padding:12px 14px;color:#34d399;font-weight:800;font-size:13.5px;text-decoration:none"><i class="ti ti-map-pin-filled" style="font-size:18px"></i>Ver localização no Google Maps<i class="ti ti-external-link" style="margin-left:auto;font-size:14px;opacity:.7"></i></a></div>`:""}
      ${_nWk>0?`<div class="info-box"><div class="info-lbl">Vagas</div><div class="info-val">${_nWk} ${_nWk>1?"vagas":"vaga"}</div></div>`:""}
      ${_periodo?`<div class="info-box"><div class="info-lbl">Período</div><div class="info-val" style="font-size:12px">${esc(_periodo)}</div></div>`:""}
      ${j.phone?`<div class="info-box"><div class="info-lbl">📞 Telefone</div><div class="info-val" style="font-size:12px"><a href="tel:${esc(j.phone)}" style="color:var(--blue)">${esc(j.phone)}</a></div></div>`:""}
      ${j.hasEmail&&j.emailBloqueado?`<div class="info-box" style="grid-column:1/-1;border-color:var(--amberb);background:var(--amberl)"><div class="info-lbl">📧 Email</div><div class="info-val" style="font-size:12px;color:#92400e;font-weight:700;cursor:pointer" onclick="location.reload()">🔒 ${esc(t('email_locked'))}</div></div>`
        :j.email&&j.hasEmail?`<div class="info-box"><div class="info-lbl">📧 Email</div><div class="info-val" style="font-size:11px;word-break:break-all"><a href="mailto:${esc(j.email)}" style="color:var(--green)">${esc(j.email)}</a></div></div>`:""}
      ${j.hours?`<div class="info-box"><div class="info-lbl">⏰ Horas/semana</div><div class="info-val">${esc(j.hours)}h</div></div>`:""}
      ${j.schedule?`<div class="info-box"><div class="info-lbl">🕐 Horário</div><div class="info-val" style="font-size:12px">${esc(j.schedule)}</div></div>`:""}
      ${j.fullTime?`<div class="info-box"><div class="info-lbl">💼 Regime</div><div class="info-val">Tempo Integral</div></div>`:""}
      ${j.wageInfo?`<div class="info-box" style="grid-column:1/-1"><div class="info-lbl">💰 Info salarial</div><div class="info-val" style="font-size:11px">${esc(j.wageInfo)}</div></div>`:""}
      ${j.addr?`<div class="info-box" style="grid-column:1/-1"><div class="info-lbl">📍 Endereço do worksite</div><div class="info-val" style="font-size:12px">${esc(j.addr)}${j.zip?" — "+esc(j.zip):""}</div></div>`:""}
      ${j.soc||j.socTitle?`<div class="info-box"><div class="info-lbl">🏷️ Classificação SOC</div><div class="info-val" style="font-size:11px">${esc(j.soc||"")} ${esc(j.socTitle||"")}</div></div>`:""}
      ${j.req?`<div class="info-box" style="grid-column:1/-1"><div class="info-lbl">⚠️ Requisitos especiais</div><div class="info-val" style="font-size:11px;line-height:1.5">${esc(j.req)}</div></div>`:""}
      ${j.caseNum?`<div class="info-box"><div class="info-lbl">🔑 Nº do Caso (ETA)</div><div class="info-val" style="font-size:11px;font-family:monospace">${esc(j.caseNum)}</div></div>`:""}
      ${j.website?`<div class="info-box"><div class="info-lbl">🌐 Site empresa</div><div class="info-val"><a href="${esc(j.website)}" target="_blank" rel="noopener noreferrer" style="color:var(--blue);font-size:11px">${esc(j.website)}</a></div></div>`:""}
      ${j.url?`<div class="info-box" style="grid-column:1/-1"><div class="info-lbl">🔗 Vaga oficial DOL</div><div class="info-val"><a href="${esc(j.url)}" target="_blank" rel="noopener noreferrer" style="color:#818cf8;font-size:12px;display:flex;align-items:center;gap:4px;font-weight:700"><i class="ti ti-external-link"></i>${esc(j.url)}</a></div></div>`:""}
      ${j.desc?`<div class="info-box" style="grid-column:1/-1"><div class="info-lbl">📋 Funções da vaga <span class="vaga-desc-status" style="font-weight:400;text-transform:none"></span></div><div class="info-val vaga-desc-txt" data-case="${esc(j.caseNum||j.id||"")}" style="font-size:12px;line-height:1.7;white-space:pre-wrap;background:rgba(0,0,0,.2);border-radius:8px;padding:10px">${esc(j.desc)}</div></div>`:""}
    </div>
    <div class="jd-acts">
      ${j.hasEmail?(_isFreeApplier()&&j.email&&!j.emailBloqueado?_lrDetailActs(j):`<button class="btn btn-primary" onclick="openModal('${j.id}')"><i class="ti ti-send"></i> Candidatar-se</button>`):`<div style="font-size:13px;color:var(--t3);padding:9px 13px;background:var(--sf2);border-radius:var(--r);border:1.5px solid var(--border)"><i class="ti ti-alert-triangle"></i> Essa vaga não contém e-mail. Contate pelo telefone ou site${j.id?` — <a href="https://seasonaljobs.dol.gov/jobs/${encodeURIComponent(j.id)}" target="_blank" rel="noopener" style="color:var(--green)">ver a vaga no SeasonalJobs</a>`:""}.</div>`}
      ${j.caseNum?`<a class="btn btn-secondary" href="/vaga/${encodeURIComponent(j.caseNum)}" target="_blank" rel="noopener" title="Página pública desta vaga — compartilhe o link"><i class="ti ti-share-2"></i></a>`:""}
      ${j.url?`<a class="btn btn-secondary" href="https://${j.url.replace(/^https?:\/\//,"")}" target="_blank" rel="noopener"><i class="ti ti-external-link"></i></a>`:""}
    </div>
    ${j.hasEmail&&j.email&&!j.emailBloqueado&&!_isFreeApplier()?_lrDetailMarcar(j):""}
  </div>`;
}

function showDetail(html){
  qSugClose(); // ⚠️ QA 11/09: sem isso, o dropdown de sugestões de busca (z-index 90) ficava aberto por cima do painel de detalhe mobile (z-index 60) e podia roubar o primeiro toque do usuário
  const dc=g("#jd-content");const de=g("#jd-empty");
  if(dc&&de){de.classList.add("gone");dc.style.display="block";dc.innerHTML=html;}
  const mc=g("#mob-detail-content");if(mc){mc.innerHTML=html;mc.scrollTop=0;}
  const md=g("#mob-detail");if(md&&md.parentElement!==document.body)document.body.appendChild(md); // fora de qualquer container: nunca fica escondido atrás da lista rolada
  md?.classList.add("show");
}
function closeMobDetail(){g("#mob-detail")?.classList.remove("show");}

// ═══════════════════════════════════════════
//  MODAL CANDIDATURA
// ═══════════════════════════════════════════
async function openModal(jobId){
  const j=sCache[jobId]||null;
  if(!j)return;
  // 🔒 v172 (ORDEM DO DONO, 11/09/2026): "o site vai ser só pra pessoas
  // pagantes usarem" — plano ativo primeiro (senão manualLimit é 0 e cai
  // aqui igual a quem já esgotou o limite do dia, mas a mensagem certa é
  // outra), Gmail conectado depois. Servidor confere tudo de novo em
  // /api/send de qualquer forma — isto é só pra não deixar a pessoa se
  // perder escrevendo o e-mail inteiro pra descobrir só no fim que não pode.
  if(!U.isAdmin&&U.needsPlan){sv("plans");toast("⚠️ Você precisa de um plano ativo pra enviar candidaturas.","r",7000);return;}
  if(U.manualRemaining<=0){sv("plans");toast("Limite diário atingido. Assine um plano para mais envios.","r");return;}
  if(!U.gmailConnected){toast("⚠️ Conecte seu Gmail antes de enviar candidaturas.","r",7000);connectGmailForSending("jobs");return;}
  // Verifica se tem perfil (busca fresca para evitar falso negativo)
  let _profiles=(UPROFILES.length?UPROFILES:U.profiles||[]).filter(p=>p.active!==false);
  if(!_profiles.length){
    try{const _pr=await fetch("/api/profiles",{credentials:"include"}).then(r=>r.json());UPROFILES=_pr.profiles||[];if(U)U.profiles=UPROFILES;_profiles=UPROFILES.filter(p=>p.active!==false);}catch{}
  }
  if(!_profiles.length){
    if(confirm("Você precisa criar um perfil de currículo antes de candidatar.\nDeseja criar agora?")){
      sv("profile");
      setTimeout(()=>{switchProfileTab("profiles");setTimeout(openProfileEditor,200);},100);
    }
    return;
  }
  // Verifica currículo — só bloqueia se NENHUM perfil tem PDF vinculado
  const hasCvInProfiles=_profiles.some(p=>p.resumeIdx||p.cvs?.some(c=>c.cvType==="resume"));
  const hasCvInDocs=DOCS.some(c=>(c.cvType||"resume")==="resume");
  if(!hasCvInProfiles&&!hasCvInDocs){
    if(confirm("Você não tem currículo enviado.\nDeseja ir para os Perfis para vincular um PDF?")){
      sv("profile");
      setTimeout(()=>{switchProfileTab("profiles");setTimeout(openProfileEditor,200);},100);
    }
    return;
  }

  curJob=j;_currentModalJob=j;
  g("#m-title").textContent="Enviar Candidatura";
  g("#m-sub").textContent=j.company||"–";
  // Painel info da vaga
  const ti=g("#m-job-title");if(ti)ti.textContent=j.title||j.company||"–";
  const di=g("#m-job-details");
  if(di){
    const pts=[];
    if(j.company)pts.push(`<span style="display:flex;align-items:center;gap:3px"><i class="ti ti-building" style="font-size:11px;opacity:.6"></i>${esc(j.company)}</span>`);
    if(j.city||j.state)pts.push(`<span style="display:flex;align-items:center;gap:3px"><i class="ti ti-map-pin" style="font-size:11px;opacity:.6"></i>${esc([j.city,j.state].filter(Boolean).join(", "))}</span>`);
    if(j.wage&&j.wage!=="–")pts.push(`<span style="color:var(--green);font-weight:700;display:flex;align-items:center;gap:2px"><i class="ti ti-currency-dollar" style="font-size:11px"></i>${esc(j.wage)}</span>`);
    if(j.visa)pts.push(`<span class="tag ${j.visa==="H-2A"?"ta":"tb"}" style="font-size:10px;padding:1px 6px">${esc(j.visa)}</span>`);
    if(j.caseNum)pts.push(`<span style="font-family:monospace;font-size:10px;opacity:.5">${esc(j.caseNum)}</span>`);
    di.innerHTML=pts.join("");
  }
  const toEl=g("#m-to");if(toEl)toEl.value=j.email||"";
  g("#m-warn").innerHTML="";
  // Popular seletor "Enviar por" (só aparece se houver 2+ e-mails conectados)
  try{
    const sBox=g("#m-sender-box"),sSel=g("#m-sender");
    // 🚨 v230 (achado de auditoria — Média): faltava &&!x.blocked aqui — as
    // outras 3 telas que listam remetentes elegíveis (app.js ~4391/4404/4440)
    // já excluem conta bloqueada pelo Google, só o dropdown "Enviar por" do
    // modal de envio manual deixava escolher uma conta suspensa.
    const extras=(U.senderEmails||[]).filter(x=>x.active!==false&&!x.tokenExpired&&!x.blocked);
    if(sBox&&sSel){
      if(extras.length){
        const saved=(()=>{try{return localStorage.getItem("h2b_manual_sender")}catch(e){return null}})();
        const opts=[{email:U.email,lbl:(U.gmailEmail||U.email)+" (principal)"},...extras.map(x=>({email:x.email,lbl:x.email}))]; // 🐛 v172c: rótulo mostra o Gmail real, valor continua o mesmo (sentinela que o servidor já espera)
        sSel.innerHTML=opts.map(o=>`<option value="${esc(o.email)}" ${saved===o.email?"selected":""}>${esc(o.lbl)}</option>`).join("");
        sBox.style.display="block";
      } else { sBox.style.display="none"; }
    }
  }catch(e){}
  const pct=Math.min(100,Math.round((U.todaySentManual/U.manualLimit)*100));
  const col=pct>=80?"var(--red)":pct>=60?"var(--amber)":"var(--green)";
  g("#m-lim-lbl").textContent=t('manual_today');
  g("#m-lim-num").textContent=`${U.todaySentManual}/${U.manualLimit}`;
  g("#m-lbar").style.cssText=`width:${pct}%;background:${col}`;
  buildModalProfileSlots(j);
  buildCvSlots();
  /* v22: ai-btn removido */
  g("#m-sending").style.display="none";g("#m-send").disabled=false;
  g("#modal").classList.remove("gone");
  // ♿ v279 (achado de auditoria — Alta): mesmo padrão do vfOpen/vfClose (LOTE
  // 9) — o modal de candidatura tinha role=dialog nenhum e o foco continuava
  // parado onde estava (geralmente atrás do overlay), sem trap nenhum; ao
  // fechar, a pessoa perdia a posição na lista de vagas. Agora o foco entra
  // no modal ao abrir e VOLTA pro elemento que abriu (o .jcard) ao fechar.
  _modalFoco=document.activeElement;
  setTimeout(()=>{const alvo=g("#modal .mx");if(alvo&&typeof alvo.focus==="function")alvo.focus();},60);
}


function buildModalProfileSlots(j){
  const el=g("#m-profile-slots");if(!el)return;
  // Sempre usa UPROFILES (mais atualizado) com fallback para U.profiles
  const profiles=(UPROFILES.length?UPROFILES:U.profiles||[]).filter(p=>p.active!==false);
  if(!profiles.length){
    // 2026-07: sem perfil, deixa em branco em vez de preencher com texto pronto —
    // o aviso abaixo já manda a pessoa criar o perfil (com os textos dela mesma).
    el.innerHTML=`<div style="padding:10px 0;font-size:12px;color:var(--t3)">Você ainda não tem um perfil configurado. <span style="color:var(--blue);cursor:pointer;font-weight:700" onclick="closeModal();sv('profile');setTimeout(()=>{switchProfileTab('profiles');setTimeout(openMyProfile,200)},100)">Criar meu perfil →</span></div>`;
    const subjEl=g("#m-subj");if(subjEl)subjEl.value="";
    const bodyEl=g("#m-body");if(bodyEl)bodyEl.value="";
    return;
  }
  // Auto-seleciona o perfil mais adequado
  const jcat=(j.category||"other").toLowerCase();
  // v19 (dono, 15/07): O TIPO DE VISTO DA VAGA MANDA — vaga H-2A vai com o
  // perfil H-2A, vaga H-2B com o perfil H-2B. Só depois: categoria → favorito → normal → 1º
  const jvt=_jobVisaTypeFront(j);
  const _mPool=profiles.filter(p=>p.allowManual!==false);
  const _mSrc=_mPool.length?_mPool:profiles;
  const auto=(jvt?_mSrc.find(p=>(p.visaType||"h2b")===jvt):null)
           ||_mSrc.find(p=>(p.categories||[]).includes(jcat))
           ||_mSrc.find(p=>p.isFavorite)
           ||_mSrc.find(p=>p.isGeneral||!(p.categories||[]).length)
           ||_mSrc[0];
  window._modalSelProfileId=auto?.id||null;
  // Aviso quando a vaga é de um tipo e o usuário não tem perfil desse tipo
  const _missingTypeWarn=(jvt&&!profiles.some(p=>(p.visaType||"h2b")===jvt))
    ?`<div style="font-size:11px;color:var(--amber);background:var(--amberl);border:1px solid var(--amberb);border-radius:8px;padding:7px 10px;margin-bottom:6px">⚠️ Esta vaga é <strong>${jvt==="h2a"?"H-2A":"H-2B"}</strong> e você ainda não tem um perfil ${jvt==="h2a"?"H-2A":"H-2B"}. Vai usar o perfil existente — ou <span style="color:var(--blue);cursor:pointer;font-weight:700" onclick="closeModal();sv('profile');setTimeout(()=>{switchProfileTab('profiles');setTimeout(()=>openProfileEditor(null,'${jvt}'),200)},100)">crie o perfil ${jvt==="h2a"?"H-2A":"H-2B"} agora →</span></div>`:"";
  el.innerHTML=_missingTypeWarn+profiles.map(p=>{
    const sel=p.id===(auto&&auto.id);
    const badge=esc(p.icon||"📄");
    const vtTag=(p.visaType||"h2b")==="h2a"?'<span style="font-size:9px;font-weight:800;padding:1px 6px;border-radius:5px;background:rgba(16,185,129,.15);color:#059669;margin-left:4px">H-2A</span>':'<span style="font-size:9px;font-weight:800;padding:1px 6px;border-radius:5px;background:rgba(37,99,235,.12);color:#2563eb;margin-left:4px">H-2B</span>';
    const cats=(p.categories||[]).slice(0,2).join(", ")||"Todas as vagas";
    const nSubj=(p.subjects||[p.subject]).filter(Boolean).length;
    return`<label class="cv-slot${sel?" sel":""}" style="margin-bottom:5px;cursor:pointer;padding:10px 12px" onclick="applyModalProfileById('${p.id}',true)">
      <input type="radio" name="m-prf" value="${p.id}" ${sel?"checked":""} style="accent-color:var(--blue)">
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${badge} ${esc(p.name)}${vtTag}</div>
        <div style="font-size:10px;color:var(--t3);margin-top:1px">${p.pdfName?"📄 "+esc(p.pdfName)+" · ":""}${esc(cats)} · ${nSubj} assunto(s)</div>
      </div>
    </label>`;
  }).join("");
  if(auto)applyModalProfileById(auto.id,false);
}


// Escolhe uma variante aleatória do array (2026-07: envio manual agora varia
// assunto/corpo igual ao automático já fazia — antes sempre pegava a versão
// [0], então reenviar manualmente para várias empresas saía com o texto
// sempre idêntico, mesmo quando o perfil tinha várias versões cadastradas).
function _pickVariant(arr){if(!arr||!arr.length)return null;return arr[Math.floor(Math.random()*arr.length)];}

function applyModalProfileById(pid,updateSlots){
  // 🔧 FIX (cliente 03/07): usa a MESMA fonte que renderModalProfiles (UPROFILES primeiro).
  // Antes usava U.profiles primeiro — se as duas listas divergissem, o perfil renderizado
  // não era encontrado aqui e o currículo/assunto não carregavam ("não existe no seu perfil").
  const profiles=(UPROFILES.length?UPROFILES:U.profiles||[]);
  const p=profiles.find(x=>x.id===pid);if(!p||!curJob)return;
  window._modalSelProfileId=pid;
  if(updateSlots){
    document.querySelectorAll("#m-profile-slots .cv-slot").forEach(s=>s.classList.remove("sel"));
    const lbl=document.querySelector(`#m-profile-slots input[value="${pid}"]`);
    if(lbl)lbl.closest(".cv-slot").classList.add("sel");
  }
  const subjs=(p.subjects&&p.subjects.length)?p.subjects:[p.subject].filter(Boolean);
  const bodies=(p.emailBodies&&p.emailBodies.length)?p.emailBodies:[p.body].filter(Boolean);
  const s=_pickVariant(subjs)||CFG.subject||"";
  const b=_pickVariant(bodies)||CFG.body||"";
  const subjEl=g("#m-subj");if(subjEl)subjEl.value=limpaCuringasTxt(s);
  const bodyEl=g("#m-body");if(bodyEl)bodyEl.value=limpaCuringasTxt(b);
  // 🔧 FIX (cliente 03/07): usar != null (idx 0 é válido) e, se o perfil tem currículo,
  // garantir que ele esteja em DOCS para o modal conseguir anexar.
  // v167 (bug real, auditoria 08/09/2026): faltava o "else{activeResIdx=null;}"
  // que a cover já tinha (comentário v20 abaixo, corrigido por uma reclamação
  // real idêntica com carta). Perfil escolhido de propósito como "sem
  // currículo, só carta" (resumeIdx:null — configuração válida) deixava
  // activeResIdx GRUDADO no currículo do ÚLTIMO perfil usado na sessão (às
  // vezes do OUTRO tipo de visto) — a vaga saía com o currículo errado.
  if(p.resumeIdx!=null){
    activeResIdx=p.resumeIdx;
    // Se o CV do perfil não está na lista DOCS (cache dessincronizado), injeta a partir do perfil
    if(!DOCS.some(c=>c.idx===p.resumeIdx)&&p.pdfName){DOCS.push({idx:p.resumeIdx,name:p.pdfName,size:p.pdfSize||0,cvType:"resume"});}
  } else {
    activeResIdx=null;
  }
  // v20 (reclamação real, 07/2026): a cover do perfil manda SEMPRE — inclusive
  // quando é "Nenhuma" (coverIdx null). Antes o null deixava o activeCovIdx
  // "grudado" no valor anterior (ex.: cover do perfil H-2A), e a carta errada
  // saía em toda candidatura manual.
  if(p.coverIdx!=null){
    activeCovIdx=p.coverIdx;
    if(!DOCS.some(c=>c.idx===p.coverIdx)&&p.coverName){DOCS.push({idx:p.coverIdx,name:p.coverName,size:p.coverSize||0,cvType:"cover"});}
  } else {
    activeCovIdx=null;
  }
  if(updateSlots)buildCvSlots();
}

function buildCvSlots(){
  manualCdSync(); // v120: o pill do cooldown acompanha toda abertura do modal de envio
  // Deduplica por idx
  const seen=new Set();
  const dedup=arr=>arr.filter(c=>{if(seen.has(c.idx))return false;seen.add(c.idx);return true;});
  seen.clear();
  const res=dedup(DOCS.filter(c=>(c.cvType||"resume")==="resume"));
  seen.clear();
  const cov=dedup(DOCS.filter(c=>c.cvType==="cover"));
  const mkSlots=(arr,type,curIdx)=>{
    if(!arr.length)return`<div style="font-size:12px;color:var(--t3);padding:6px 0">Nenhum ${type==="resume"?"currículo":"cover letter"}. <span style="color:var(--blue);cursor:pointer;font-weight:600" onclick="closeModal();sv('profile')">Adicionar →</span></div>`;
    return[`<label class="cv-slot${curIdx===null?" sel":""}"><input type="radio" name="${type}" value="none" ${curIdx===null?"checked":""} style="accent-color:var(--blue)"> Não enviar</label>`,...arr.map(c=>`<label class="cv-slot${curIdx===c.idx?" sel":""}"><input type="radio" name="${type}" value="${c.idx}" ${curIdx===c.idx?"checked":""} style="accent-color:var(--blue)"><i class="ti ti-${type==="resume"?"file-type-pdf":"file-description"}" style="color:${type==="resume"?"var(--red)":"var(--purple)"}"></i><span style="flex:1;font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.name)}</span></label>`)].join("");
  };
  const rs=g("#m-res-slots");if(rs){rs.innerHTML=mkSlots(res,"resume",activeResIdx);rs.querySelectorAll("input[name='resume']").forEach(r=>r.addEventListener("change",()=>{rs.querySelectorAll(".cv-slot").forEach(s=>s.classList.remove("sel"));r.closest(".cv-slot")?.classList.add("sel");activeResIdx=r.value==="none"?null:parseInt(r.value,10);}));}
  const cs=g("#m-cov-slots");if(cs){cs.innerHTML=mkSlots(cov,"cover",activeCovIdx);cs.querySelectorAll("input[name='cover']").forEach(r=>r.addEventListener("change",()=>{cs.querySelectorAll(".cv-slot").forEach(s=>s.classList.remove("sel"));r.closest(".cv-slot")?.classList.add("sel");activeCovIdx=r.value==="none"?null:parseInt(r.value,10);}));}
}

function closeModal(){g("#modal").classList.add("gone");curJob=null;_currentModalJob=null;const ms=g("#m-sending");const mb=g("#m-send");if(ms)ms.style.display="none";if(mb)mb.disabled=false;const voltar=_modalFoco;_modalFoco=null;if(voltar&&typeof voltar.focus==="function"&&document.contains(voltar))try{voltar.focus();}catch(e){}} // FIX: reseta estado do botão ao fechar; ♿ v279: devolve foco pro .jcard que abriu

/* ═══ ⏱️ v120 (ORDEM DO DONO, 05/08): cooldown do MANUAL é editável ═══
   O 1 min entre envios manuais continua sendo o PADRÃO, mas o usuário vê
   um botão no modal de envio e pode desligar — aceitando por escrito que
   o Gmail dele tem MUITA chance de ser bloqueado pra sempre se enviar
   rápido demais. Religar é 1 clique. O AUTOMÁTICO não tem escolha:
   7 minutos sempre (proteção do sistema, não é preferência). */
function manualCdSync(){
  const el=g("#m-cd-pill");if(!el)return;
  const off=U&&U.manualCdOff===true;
  el.innerHTML=off
    ?`⚠️ ${esc(t('cd_off_lbl'))} · <u>${esc(t('cd_reactivate'))}</u>`
    :`⏱️ ${esc(t('cd_on_lbl'))} · <u>${esc(t('cd_change'))}</u>`;
  el.style.color=off?"var(--amber)":"var(--t3)";
}
async function _manualCdSave(off){
  try{
    const r=await fetch("/api/settings",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({manualCdOff:off})});
    const d=await jsonSafe(r);if(!d.ok&&!r.ok)throw new Error(d.error||"erro");
    U.manualCdOff=off;if(off)window._manualCdUntil=0;
    manualCdSync();
    toast(off?t('cd_toast_off'):t('cd_toast_on'),off?"r":"g");
  }catch(e){toast("❌ "+(e.message||"Erro ao salvar"),"r");}
}
function manualCdModal(){
  if(U&&U.manualCdOff===true){_manualCdSave(false);return;}
  const ov=document.createElement("div");
  ov.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:500;display:flex;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(4px)";
  ov.innerHTML=`<div style="background:var(--sf);border-radius:18px;padding:22px;max-width:380px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.25)">
    <div style="font-size:17px;font-weight:800;margin-bottom:8px">⚠️ ${esc(t('cd_modal_title'))}</div>
    <div style="font-size:13.5px;color:var(--t2);line-height:1.5;margin-bottom:12px">${esc(t('cd_modal_body'))}</div>
    <label style="display:flex;gap:9px;align-items:flex-start;font-size:13px;font-weight:600;cursor:pointer;margin-bottom:14px">
      <input type="checkbox" id="cd-agree" style="margin-top:2px;width:17px;height:17px;flex:none" onchange="g('#cd-off-btn').disabled=!this.checked">
      <span>${esc(t('cd_modal_agree'))}</span>
    </label>
    <div style="display:flex;gap:8px;justify-content:flex-end">
      <button class="btn btn-secondary" onclick="this.closest('div[style*=fixed]').remove()">${esc(t('cd_modal_keep'))}</button>
      <button class="btn" id="cd-off-btn" disabled style="background:var(--red);color:#fff" onclick="this.closest('div[style*=fixed]').remove();_manualCdSave(true)">${esc(t('cd_modal_off'))}</button>
    </div>
  </div>`;
  ov.addEventListener("click",e=>{if(e.target===ov)ov.remove();});
  document.body.appendChild(ov);
}
async function doSend(){
  const j=curJob;
  const to=(g("#m-to")?.value||"").trim()||(j&&j.email)||"";
  // v27: aviso ANTES do clique chegar no servidor (que continua sendo a trava real)
  const _est=empregadorStatus(to);
  if(_est==="sent"){g("#m-warn").innerHTML='<div class="alert al-red" style="margin-top:8px"><i class="ti ti-alert-circle"></i><span>✅ Você JÁ enviou para esta empresa — o sistema bloqueia duplicados automaticamente.</span></div>';_sweepContactedCard(j?.caseNum||j?.id||"",to);return;}
  if(_est==="queued"){g("#m-warn").innerHTML='<div class="alert al-red" style="margin-top:8px"><i class="ti ti-robot"></i><span>🤖 Esta empresa está na fila do seu envio automático — o robô vai enviar sozinho.</span></div>';_sweepContactedCard(j?.caseNum||j?.id||"",to);return;}
  const subj=(g("#m-subj")?.value||"").trim();
  const msg=(g("#m-body")?.value||"").trim();
  const warn=s=>{g("#m-warn").innerHTML=`<div class="alert al-red" style="margin-top:8px"><i class="ti ti-alert-circle"></i><span>${esc(s)}</span></div>`;};
  if(!to)return warn("E-mail da vaga não encontrado. Feche e tente novamente.");
  if(!subj)return warn("Selecione um perfil para preencher o assunto.");
  if(!msg)return warn("Selecione um perfil para preencher a mensagem.");
  // e-mail de envio escolhido (se houver seletor); lembra a escolha
  const senderSel=g("#m-sender");
  const chosenSender=senderSel&&senderSel.value&&senderSel.value!==U.email?senderSel.value:undefined;
  if(senderSel&&senderSel.value){try{localStorage.setItem("h2b_manual_sender",senderSel.value);}catch(e){}}
  g("#m-sending").style.display="flex";g("#m-send").disabled=true;g("#m-warn").innerHTML="";
  try{
    const pl={to,subject:subj,message:msg,fromName:CFG.name||U.name||"H2BApply",
      jobId:j?.id,jobTitle:j?.title||subj,company:j?.company||"",
      // v13: campos para jobSnapshot completo no servidor
      city:j?.city||"",state:j?.state||"",wage:j?.wage||"",visa:j?.visa||j?.visaType||"",
      start:j?.start||"",end:j?.end||"",workers:j?.workers||null,
      desc:(j?.desc||"").slice(0,500),category:j?.category||"",caseNum:j?.caseNum||j?.id||"",
      sheetSource:tab,
      senderEmail:chosenSender,
      resumeIdx:(activeResIdx!=null?activeResIdx:undefined),coverIdx:(activeCovIdx!=null?activeCovIdx:undefined)};
    // v118: 1 envio manual por minuto — bloqueio local instantâneo (o servidor
    // é quem manda de verdade; isto só evita a viagem à toa e dá contagem viva)
    if(!U.isAdmin&&U.manualCdOff!==true&&window._manualCdUntil&&Date.now()<window._manualCdUntil){
      const _lf=Math.ceil((window._manualCdUntil-Date.now())/1000);
      g("#m-sending").style.display="none";g("#m-send").disabled=false;
      toast(`⏳ Espere ${_lf}s pro próximo envio manual (1 por minuto).`,"r");
      return;
    }
    const r=await fetch("/api/send",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify(pl)});const d=await jsonSafe(r);
    // FIX: mostra TODOS os erros de forma visível — esconde spinner e reabilita botão ANTES de mostrar
    if(!d.ok){
      g("#m-sending").style.display="none";g("#m-send").disabled=false;
      if(d.needsGmailConnect){_gmailFalhouNoEnvio(d);return;} // v964
      const errMsg=d.error||"Erro ao enviar. Tente novamente.";
      warn(errMsg);
      // Rola para o topo do modal body para mostrar o aviso
      const modalBd=g("#modal")?.querySelector(".mbody");if(modalBd)modalBd.scrollTop=0;
      // Toast adicional para garantir visibilidade no celular
      if(typeof d.cooldownLeft==="number")window._manualCdUntil=Date.now()+d.cooldownLeft*1000; // v118
      if(d.alreadySent)toast("⚠️ Você já enviou para esta empresa.","r");
      else if(d.inAutoQueue)toast("🤖 Esta empresa está na fila automática.","r");
      else if(d.duplicate)toast("⚠️ Envio em andamento. Aguarde.","r");
      else if(d.limitReached){toast("📊 Limite diário atingido.","r");if(!U.isAdmin)limitUpsell();} // ⭐ v134: funil
      else toast("❌ "+errMsg.slice(0,80),"r");
      return;
    }
    U.todaySentManual=d.todaySent||U.todaySentManual+1;U.manualRemaining=typeof d.remaining==="number"?d.remaining:Math.max(0,(U.manualLimit||0)-U.todaySentManual);U.manualLimit=d.dailyLimit??U.manualLimit;
    rlRecordSend(); // registra o horário do envio p/ detecção de envio muito rápido
    if(!U.isAdmin&&U.manualCdOff!==true)window._manualCdUntil=Date.now()+60000; // v118: 1/min (v120: respeita a escolha do usuário)
    closeModal();
    if(j?.id){
      APPLIED.add(j.id);
      if(j.caseNum||j.id)_sentAll.add(j.caseNum||j.id); // qualquer planilha
      const sc=g("#jcard-"+j.id);
      if(sc){sc.style.transition="opacity .3s ease";sc.style.opacity="0";setTimeout(()=>{sc.style.display="none";sc.style.opacity="";sc.style.transition="";},320);}
      // Sheet card: fade out e some
      const iid="s_"+(j.id||"").replace(/[^a-zA-Z0-9]/g,"_");
      const shc=g("#jcard-"+iid);
      if(shc){shc.style.transition="opacity .3s ease";shc.style.opacity="0";setTimeout(()=>{shc.style.display="none";shc.style.opacity="";shc.style.transition="";updSheetCounter();},320);}
      else{updSheetCounter();}
      // v27 (reclamação real): o dedup de verdade é por EMPREGADOR (e-mail) —
      // some TAMBÉM com as vagas irmãs do mesmo empregador que já estão na
      // tela (o servidor já corta nas próximas páginas via hideSent=1).
      try{
        const _sentTo=(to||"").toLowerCase().trim();
        if(_sentTo)_empSent.add(_sentTo); // v27: bloqueio imediato no front inteiro
        if(_sentTo&&Array.isArray(sJobs)){
          for(const sj of sJobs){
            if(sj&&sj.id!==j.id&&(sj.email||"").toLowerCase().trim()===_sentTo){
              _sentAll.add(sj.caseNum||sj.id);
              const sid2="s_"+(sj.id||"").replace(/[^a-zA-Z0-9]/g,"_");
              const el2=g("#jcard-"+sid2)||g("#jcard-"+sj.id);
              if(el2){el2.style.transition="opacity .3s ease";el2.style.opacity="0";setTimeout(()=>{el2.style.display="none";},320);}
            }
          }
        }
      }catch(e){}
      closeMobDetail();
    }
    g("#suc-sub").textContent=`Enviado para ${to}`;g("#suc-rem").textContent=`Restam ${U.manualRemaining} envios manuais hoje`;g("#success-overlay").style.display="flex";
    HIST.unshift({appId:d.appId,jobId:j?.id,job:j?.title||subj,company:j?.company||"",to,date:new Date().toLocaleString("pt-BR"),type:"manual",sheetSource:tab,caseNum:j?.caseNum||j?.id||"",threadId:d.threadId,msgId:d.messageId,jobSnapshot:{title:j?.title,company:j?.company,city:j?.city,state:j?.state,wage:j?.wage,visa:j?.visa||j?.visaType,start:j?.start,end:j?.end,desc:j?.desc,sourceEmail:to}});
    updHistBadge();
    if(curView==="home")renderHome(); // FIX: atualiza stats da home após envio
  }catch(e){g("#m-sending").style.display="none";g("#m-send").disabled=false;warn(e.message);}
}

function closeSuccessOverlay(goHist){
  g("#success-overlay").style.display="none";closeModal();closeMobDetail();
  if(goHist)sv("hist");
  rlMaybeWarn(); // checa ritmo de envio DEPOIS de fechar a tela de sucesso
}

// ═══════════════════════════════════════════
//  ENVIO RÁPIDO DEMAIS — aviso anti-spam/bloqueio Gmail (V-ratelimit)
//  Regra: 50 envios manuais em menos de 10 minutos dispara o aviso.
// ═══════════════════════════════════════════
const RL_MAX_SENDS=50, RL_WINDOW_MS=10*60*1000, RL_SNOOZE_MS=10*60*1000;
function _rlKey(){return "h2b_rl_times_"+(U?.email||"anon");}
function _rlSnoozeKey(){return "h2b_rl_snooze_"+(U?.email||"anon");}
function rlGetTimes(){
  try{const raw=localStorage.getItem(_rlKey());const arr=raw?JSON.parse(raw):[];
    const cutoff=Date.now()-RL_WINDOW_MS;
    return arr.filter(t=>t>cutoff);
  }catch(e){return [];}
}
function rlRecordSend(){
  const times=rlGetTimes();times.push(Date.now());
  try{localStorage.setItem(_rlKey(),JSON.stringify(times));}catch(e){}
}
function rlMaybeWarn(){
  const times=rlGetTimes();
  if(times.length<RL_MAX_SENDS)return;
  let snoozeUntil=0;
  try{snoozeUntil=parseInt(localStorage.getItem(_rlSnoozeKey())||"0",10);}catch(e){}
  if(Date.now()<snoozeUntil)return; // já avisado recentemente, não repete a cada envio
  g("#rl-warn-count").textContent=times.length;
  g("#rl-warn-ov").classList.add("show");
}
function rlContinueAnyway(){
  // Usuário assume o risco — não avisa de novo por 10 min, deixa enviar normal
  try{localStorage.setItem(_rlSnoozeKey(),String(Date.now()+RL_SNOOZE_MS));}catch(e){}
  g("#rl-warn-ov").classList.remove("show");
}
function rlChooseWait(){
  g("#rl-warn-ov").classList.remove("show");
  try{localStorage.setItem(_rlSnoozeKey(),String(Date.now()+RL_SNOOZE_MS));}catch(e){}
}

// ═══════════════════════════════════════════
//  AVALIAÇÕES REAIS (substituem depoimentos fixos na landing)
// ═══════════════════════════════════════════
let _reviewStarVal=0;
function reviewSetStar(v){
  _reviewStarVal=v;
  document.querySelectorAll(".review-star").forEach(el=>{
    const marcada=parseInt(el.dataset.v,10)<=v;
    el.textContent=marcada?"★":"☆";
    el.style.color=marcada?"#f59e0b":"";
    el.setAttribute("aria-pressed",marcada?"true":"false");
  });
}
async function openReviewModal(){
  g("#review-ov").classList.add("show");
  g("#review-form-wrap").style.display="";
  g("#review-status-wrap").style.display="none";
  g("#review-err").style.display="none";
  try{
    const r=await fetch("/api/reviews/mine",{credentials:"include"});
    const d=await r.json();
    if(d.ok && d.reviews && d.reviews.length){
      const last=d.reviews[0];
      if(last.status==="pending"||last.status==="approved"){
        g("#review-form-wrap").style.display="none";
        g("#review-status-wrap").style.display="";
        if(last.status==="pending"){
          g("#review-status-icon").textContent="⏳";
          g("#review-status-title").textContent="Avaliação em análise";
          g("#review-status-txt").textContent="Recebemos sua avaliação e ela está sendo revisada por um admin antes de aparecer na página inicial. Obrigado por compartilhar sua experiência!";
        }else{
          g("#review-status-icon").textContent="✅";
          g("#review-status-title").textContent="Avaliação publicada!";
          g("#review-status-txt").textContent="Sua avaliação já está aprovada e pode aparecer na página inicial do H2BApply. Obrigado!";
        }
        return;
      }
    }
  }catch(e){/* se falhar, apenas mostra o formulário normalmente */}
  _reviewStarVal=0;
  reviewSetStar(0);
  g("#review-text").value="";
  g("#review-name").value="";
  g("#review-location").value="";
}
async function submitReview(){
  const text=g("#review-text").value.trim();
  const displayName=g("#review-name").value.trim();
  const location=g("#review-location").value.trim();
  const errEl=g("#review-err");
  errEl.style.display="none";
  if(text.length<15){errEl.textContent="Conte um pouco mais — mínimo 15 caracteres.";errEl.style.display="";return;}
  if(!_reviewStarVal){errEl.textContent="Escolha uma nota de 1 a 5 estrelas.";errEl.style.display="";return;}
  const btn=g("#review-submit-btn");btn.disabled=true;const oldHtml=btn.innerHTML;btn.innerHTML='<span class="spin spin-sm"></span>';
  try{
    const r=await fetch("/api/reviews",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({text,rating:_reviewStarVal,displayName,location})});
    const d=await r.json();
    if(!r.ok||!d.ok)throw new Error(d.error||"Erro ao enviar avaliação.");
    gaEvent("review_submitted",{rating:_reviewStarVal});
    toast("Avaliação enviada — obrigado! ⭐","g");
    g("#review-form-wrap").style.display="none";
    g("#review-status-wrap").style.display="";
    g("#review-status-icon").textContent="⏳";
    g("#review-status-title").textContent="Avaliação enviada!";
    g("#review-status-txt").textContent="Um admin vai revisar antes de publicar na página inicial. Obrigado por compartilhar sua experiência!";
  }catch(e){errEl.textContent=e.message;errEl.style.display="";}
  btn.disabled=false;btn.innerHTML=oldHtml;
}

// ── Convite automático p/ avaliar, 1x, após marco de X candidaturas enviadas ──
const REVIEW_PROMPT_THRESHOLD=10;
let _reviewPromptChecked=false;
function _reviewInviteDismissKey(){return "h2b_review_invite_dismissed_"+(U?.email||"anon");}
async function maybePromptReview(totalSent){
  if(_reviewPromptChecked)return; // já checou nesta sessão (renderHome roda várias vezes)
  if(!U||!U.email)return;
  if((totalSent||0)<REVIEW_PROMPT_THRESHOLD)return;
  let dismissed=false;
  try{dismissed=localStorage.getItem(_reviewInviteDismissKey())==="1";}catch(e){}
  if(dismissed)return;
  _reviewPromptChecked=true;
  try{
    const r=await fetch("/api/reviews/mine",{credentials:"include"});
    const d=await r.json();
    if(d.ok&&d.reviews&&d.reviews.length)return; // já avaliou (ou está com uma pendente/rejeitada) — não insiste
    g("#review-invite-title").textContent=`Você já enviou ${(totalSent||0).toLocaleString("pt-BR")} candidaturas!`;
    g("#review-invite-ov").classList.add("show");
  }catch(e){/* falha silenciosa — não interrompe o uso do app */}
}
function reviewInviteAccept(){
  g("#review-invite-ov").classList.remove("show");
  try{localStorage.setItem(_reviewInviteDismissKey(),"1");}catch(e){}
  openReviewModal();
}
function reviewInviteDismiss(){
  g("#review-invite-ov").classList.remove("show");
  try{localStorage.setItem(_reviewInviteDismissKey(),"1");}catch(e){}
}

// v22 (ordem do dono): aiCover() removida junto com o /api/generate-cover.


// ═══════════════════════════════════════════
//  PROFILE / TEMPLATE
// ═══════════════════════════════════════════
function loadProfile(){
  g("#cfg-name").value=CFG.name||U.name||"";g("#cfg-country").value=CFG.country||"Brazil";g("#cfg-phone").value=CFG.phone||"";g("#cfg-city").value=CFG.city||"";// 🐛 v983: um comentário no meio da linha engolia o preenchimento de telefone e cidade (nunca carregavam ao abrir as configurações)
  // v168: removida a escrita em #pstat-total-stats — a aba "Números"
  // (gamificação) foi excluída por completo do Perfil.
  // Novos campos
  const wEl=g("#cfg-whatsapp");if(wEl)wEl.value=U.whatsapp||"";
  // ── Gmail Extra: mostrar seção conforme plano ──
  _renderProfileSenderSection();
  renderProfileGmailCard();
  g("#p-name")&&(g("#p-name").textContent=U.name);g("#p-email")&&(g("#p-email").textContent=U.email);
  // Novos IDs do hero do perfil redesenhado
  const _pnl=g("#prof-name-lbl");if(_pnl)_pnl.textContent=U.name||"–";
  const _pel=g("#prof-email-lbl");if(_pel)_pel.textContent=U.email||"–";
  // Stats rápidos — v92: Manual/Auto/Total. Antes: o card Auto lia
  // U.totalAutoSent (campo que NÃO EXISTE — o certo é totalAutoHist) e
  // ficava sempre em 0; e o 3º card era "Respostas" (U.totalReplies),
  // impossível de contar num app só-envio.
  const _pss=g("#prof-stat-sent");if(_pss)_pss.textContent=(U.totalManual||0).toLocaleString("pt-BR");
  const _psa=g("#prof-stat-auto");if(_psa)_psa.textContent=(U.totalAutoHist||0).toLocaleString("pt-BR");
  const _psr=g("#prof-stat-replies");if(_psr)_psr.textContent=(U.totalSent||0).toLocaleString("pt-BR");
  // Badges do plano
  // 🚨 v177-FIX8 (auditoria 14/09/2026): aqui rotulava pelo NOME do plano
  // (U.plan) com um mapa próprio — e getPlan() devolve "vipro" tanto pra quem
  // tem manual+automático quanto pra quem só tem o automático (manual vencido,
  // ou o legado "pro"). O usuário via "⭐🤖 Turbo" com 0 envios manuais por dia
  // e nenhum "Nd restantes" do lado (a chip só olhava manualExpires). Passa a
  // usar planBadgeHTML(), a fonte ÚNICA já honesta do site: mostra ✋ Manual e/ou
  // 🤖 Pro pelo que está REALMENTE ativo, com os dias de cada um.
  const _pb=g("#prof-plan-badges");
  if(_pb)_pb.innerHTML=planBadgeHTML();
  _initAdminTab(); // Mostrar/ocultar aba admin conforme perfil do usuário
  const pav=g("#pav");if(pav){if(U.picture){pav.innerHTML=`<img alt="" referrerpolicy="no-referrer" src="${esc(U.picture)}" style="width:100%;height:100%;object-fit:cover">`;pav.style.cssText="width:60px;height:60px;border-radius:50%;overflow:hidden;border:3px solid rgba(255,255,255,.3);flex-shrink:0";}else{pav.textContent=(U.name||"?")[0].toUpperCase();}}
  const ppb=g("#p-plan-badge");if(ppb)ppb.innerHTML=planBadgeHTML();
}
// 🌱 v195 LOTE 13: selo de aquecimento — HTML ÚNICO, usado pelo Gmail
// PRINCIPAL e pelos extras. A regra 13a manda MOSTRAR o throttling ("nunca
// esconder do usuário"), e até aqui o `primaryWarmup` que o servidor calcula
// não era lido por tela nenhuma — o tutorial prometia um selo que não existia.
function _warmupBadgeHTML(sentToday,cap){
  if(cap==null)return"";
  // 🩺 v221 (auditoria ao vivo do dono, 20/09/2026): pro admin o teto por dias
  // (15/40/100) NUNCA foi o limite real — o funcional é ADMIN_AUTO_DAILY_
  // LIMIT_PER_SENDER=450/dia (regra 13a2: aquecimento é só PREFERÊNCIA de
  // rodízio, nunca trava). Mostrar "276/15" pro admin sugeria um teto furado
  // (caso real: Gmail recém-conectado neste ambiente já tinha enviado bem
  // mais que o dia-tier, sem nada de errado). Mantém o selo (o dia-tier ainda
  // vale como preferência entre os Gmails do admin) mas sem a fração enganosa.
  if(U.isAdmin){
    return`<div style="font-size:9.5px;color:#d97706;background:rgba(245,158,11,.12);border:1px solid rgba(245,158,11,.3);border-radius:6px;padding:2px 6px;margin-top:3px;display:inline-block">🌱 Ainda no período de aquecimento — ${sentToday||0} enviados hoje (só preferência de rodízio, nunca trava; teto real é o do Admin acima)</div>`;
  }
  return`<div style="font-size:9.5px;color:#d97706;background:rgba(245,158,11,.12);border:1px solid rgba(245,158,11,.3);border-radius:6px;padding:2px 6px;margin-top:3px;display:inline-block">🌱 Aquecendo — ${sentToday||0}/${cap} hoje (proteção anti-bloqueio)</div>`;
}
function _renderProfileSenderSection(){
  const secVip=document.getElementById("profile-sender-section");
  const secFree=document.getElementById("profile-sender-free");
  const addBtn=document.getElementById("profile-add-sender-btn");
  const limitMsg=document.getElementById("profile-sender-limit-msg");
  const listEl=document.getElementById("profile-sender-list");
  if(!secVip||!secFree) return;

  // 📧 ORDEM DO DONO (13/09/2026): Gmail extra é SÓ Máximo (2 e-mails);
  // Manual/Turbo têm 1 (o principal); sem plano, 0. senderMax vem do servidor
  // (getMaxSenders) — o front nunca decide plano.
  const senderMax=(typeof U.senderMax==="number")?U.senderMax:1; // total permitido (principal + extras)
  const canExtra=!!U.isAdmin||senderMax>=2;
  const senders=U.senderEmails||[];
  const totalSenders=1+senders.length; // 1 = email principal

  // 🌱 v195 LOTE 13: o Gmail PRINCIPAL também aquece (o relógio agora é o da
  // conexão, não o do cadastro). Fica FORA do card de Gmail Extra de
  // propósito: aquele só aparece pra Máximo, e o principal é de todo mundo
  // que paga. Renderizado ANTES do return de canExtra abaixo.
  const _pgEl=document.getElementById("profile-primary-gmail");
  if(_pgEl){
    if(U.gmailConnected&&(U.gmailEmail||U.email)){
      const _pw=U.primaryWarmup||{};
      _pgEl.innerHTML=`
        <div style="display:flex;align-items:center;gap:8px">
          <i class="ti ti-mail" style="color:var(--green);font-size:15px"></i>
          <div style="flex:1;min-width:0">
            <div style="font-size:12px;font-weight:700;color:var(--t1);word-break:break-all">${esc(U.gmailEmail||U.email)}</div>
            <div style="font-size:10px;color:var(--green)">✅ Conectado — é por ele que suas candidaturas saem</div>
            ${_warmupBadgeHTML(_pw.sentToday,_pw.cap)}
          </div>
        </div>`;
      _pgEl.style.display="";
    } else _pgEl.style.display="none";
  }

  if(!canExtra){
    secVip.style.display="none";
    secFree.style.display="block";
    return;
  }
  secVip.style.display="block";
  secFree.style.display="none";

  // Renderizar lista de emails extras conectados
  if(listEl){
    if(senders.length===0){
      listEl.innerHTML='<div style="font-size:12px;color:var(--t3);padding:4px 0">Nenhum Gmail extra conectado ainda.</div>';
    } else {
      listEl.innerHTML=senders.map(s=>{
        // 🛡️ v73: status real da conta — bloqueada (suspensão do Google
        // detectada) tem prioridade sobre token expirado/aquecimento.
        const _statusLine=s.blocked
          ?`⛔ Bloqueada — ${s.blockedReason==="suspended"?"o Google suspendeu esta conta":"envio desativado nesta conta"}. Reconecte pra tentar de novo.`
          :(s.tokenExpired||s.active===false)?"⚠️ Precisa reconectar"
          :"✅ Conectado";
        const _statusColor=s.blocked?"var(--red)":(s.tokenExpired||s.active===false)?"var(--red)":"var(--green)";
        // Selo de aquecimento (proteção anti-bloqueio p/ conta recém-conectada)
        const _warmupBadge=(!s.blocked&&!s.tokenExpired&&s.active!==false)
          ?_warmupBadgeHTML(s.sentToday,s.warmupCap)
          :"";
        return`
        <div style="display:flex;align-items:center;gap:8px;background:var(--sf2);border:1px solid var(--border);border-radius:8px;padding:9px 12px">
          <i class="ti ti-mail" style="color:var(--blue);font-size:14px"></i>
          <div style="flex:1;min-width:0">
            <div style="font-size:12px;font-weight:700;color:var(--t1);word-break:break-all">${esc(s.email)}</div>
            <div style="font-size:10px;color:${_statusColor}">${_statusLine}</div>
            ${_warmupBadge}
          </div>
          ${(s.tokenExpired||s.active===false||s.blocked)?`<button onclick="location.href='/oauth/add-sender?reauth=1'" style="background:var(--blue);border:none;cursor:pointer;color:#fff;padding:5px 10px;border-radius:7px;font-size:11px;font-weight:800" title="Reconectar este Gmail"><i class="ti ti-refresh"></i> Reconectar</button>`:""}
          <button onclick="_removeSenderEmail('${esc(s.email)}')" style="background:none;border:none;cursor:pointer;color:var(--red);padding:4px" title="Remover">
            <i class="ti ti-trash" style="font-size:14px"></i>
          </button>
        </div>`;}).join("");
    }
  }

  // Botão adicionar
  if(addBtn){
    const canAdd=totalSenders<senderMax;
    addBtn.style.display=canAdd?"":"none";
  }
  if(limitMsg){
    const atLimit=totalSenders>=senderMax&&senders.length>0;
    limitMsg.style.display=atLimit?"block":"none";
  }
}

async function _removeSenderEmail(email){
  if(!confirm("Remover o Gmail extra "+email+"?")) return;
  try{
    const r=await fetch("/api/sender/"+encodeURIComponent(email),{method:"DELETE",credentials:"include"});
    const d=await jsonSafe(r);
    if(d.ok){
      U.senderEmails=(U.senderEmails||[]).filter(s=>s.email!==email);
      _renderProfileSenderSection();
      toast("Gmail extra removido","g");
    } else toast(d.error||"Erro ao remover","r");
  }catch(e){toast("Erro: "+e.message,"r");}
}

async function saveProfile(){
  CFG.name=g("#cfg-name").value.trim();CFG.country=g("#cfg-country").value.trim();CFG.phone=g("#cfg-phone").value.trim();CFG.city=g("#cfg-city").value.trim();
  const newWhatsapp=(g("#cfg-whatsapp")?.value||"").trim();
  // Feedback visual no botão durante salvamento
  const saveBtn=document.querySelector("[onclick='saveProfile()']")||document.querySelector('[onclick="saveProfile()"]');
  const origHtml=saveBtn?saveBtn.innerHTML:"";
  if(saveBtn){saveBtn.disabled=true;saveBtn.innerHTML='<i class="ti ti-loader" style="animation:spin 1s linear infinite"></i> Salvando...';}
  try{
    const body={name:CFG.name,country:CFG.country,phone:CFG.phone,city:CFG.city};
    if(newWhatsapp)body.whatsapp=newWhatsapp;
    const r=await fetch("/api/settings",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const d=await jsonSafe(r);
    if(d.ok){
      // Feedback sucesso no botão
      if(saveBtn){saveBtn.innerHTML='<i class="ti ti-check"></i> Dados salvos!';}
      setTimeout(()=>{if(saveBtn){saveBtn.disabled=false;saveBtn.innerHTML=origHtml||'<i class="ti ti-check"></i> Salvar dados';}},2200);
      toast("✅ Dados salvos com sucesso!","g");
      U.name=CFG.name||U.name;U.whatsapp=newWhatsapp||U.whatsapp;
      renderHdr();renderSidebar();
    } else {
      if(saveBtn){saveBtn.disabled=false;saveBtn.innerHTML=origHtml;}
      throw new Error(d.error);
    }
  }catch(e){
    if(saveBtn){saveBtn.disabled=false;saveBtn.innerHTML=origHtml;}
    toast("❌ Erro ao salvar: "+e.message,"r");
  }
}

// ═══════════════════════════════════════════
//  SISTEMA DE TEMPLATES & PERFIS
// ═══════════════════════════════════════════
// v22 (ORDEM DO DONO, 21/07/2026): NENHUM texto padrão. Os ~20 templates
// prontos, o assunto/corpo "de fábrica" e as sugestões de assunto foram
// removidos — candidatura é escrita pelo próprio usuário, sempre. As
// constantes ficam vazias pra não quebrar quem as referencia.
// v198 LOTE 16: DEFAULT_SUBJECT/DEFAULT_BODY/SUBJ_SUGGESTIONS/BUILTIN_TEMPLATES
// eram os restos VAZIOS do v22 ("NENHUM texto padrão") e o estado do editor de
// modelos. Nada disso tinha tela: o subsistema inteiro de "Modelos de e-mail"
// foi REMOVIDO neste lote — zero elementos #tpl-* no HTML, zero chamadores.
let UPROFILES=[],editingProfileId=null;

// 🧹 v983 (ORDEM DO DONO, 15/10/2026): NÃO existe mais motor de variáveis. O sistema nunca escreve o título nem o corpo do
// e-mail da pessoa — nada de {vaga}, {empresa}, {nome}… O texto sai exatamente como ela escreveu. Esta função só limpa
// texto ANTIGO que ainda tenha "{...}" (mesma regra do servidor, limpaCuringas): {vaga} vira "work", qualquer outro é apagado.
const limpaCuringasTxt=t=>{
  const s=String(t==null?"":t);
  if(!s.includes("{"))return s;
  return s.split("\n").map(l=>l.includes("{")?l.replace(/\{\s*(vaga|job|job_title|title|cargo|position)\s*\}/gi,"work").replace(/\{\s*[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_ ]{0,30}\}/g,"").replace(/[ \t]{2,}/g," ").replace(/^[ \t]+/,"").replace(/[ \t]+$/,""):l).join("\n");
};

// 🚨 v231 (achado do dono testando ao vivo, 20/09/2026 — badge "Currículos
// 1" mas o corpo mostrava "Nenhum perfil criado ainda" numa conta com 326
// candidaturas automáticas enviadas): 3 lugares deste arquivo buscavam
// perfis frescos do servidor (aqui, _renderAutoProfilesPanel e openAutoModal)
// e todos faziam `UPROFILES=pr.profiles||[]` SEM checar se a resposta veio
// de verdade — uma sessão caída (401, `{error:"Não autenticado."}`, SEM
// campo `profiles`) virava silenciosamente "você tem 0 perfis", sobrescrevendo
// UPROFILES (e em 2 dos 3 lugares, U.profiles TAMBÉM) com um array vazio.
// Como esse fetch dispara ao abrir o Envio Automático — a tela que esse
// usuário mais usa — bastava UMA sessão velha (deploy reiniciou, aparelho
// ficou minutos parado) pra apagar os dois. O badge, pintado antes numa
// checagem anterior (com fallback pra U.profiles), ficava com o número
// antigo "1" na tela; a tela de Currículos, sem fallback nenhum, mostrava
// vazio na cara — os dois nunca mentiam sozinhos, só ficavam DESSINCRONIZADOS.
// Fonte única: só aceita a resposta quando `profiles` é de fato um array
// (nunca um 401/erro genérico); senão MANTÉM o último dado bom conhecido.
async function _refreshProfiles(){
  try{
    const r=await fetch("/api/profiles",{credentials:"include"});
    const d=await jsonSafe(r);
    if(!Array.isArray(d.profiles))throw new Error(d.error||"resposta sem perfis");
    UPROFILES=d.profiles;
    if(U)U.profiles=UPROFILES;
    return true;
  }catch(e){
    console.warn("[_refreshProfiles] mantendo último dado conhecido:",e.message);
    return false;
  }
}
// v198 LOTE 16: o nome antigo dizia "view de templates" e enganava — ela é a
// ÚNICA coisa que renderiza a lista de perfis ao abrir o Perfil. O fetch de
// /api/templates (subsistema inteiro morto: BUILTIN_TEMPLATES=[], nenhum
// elemento #tpl-* no HTML) custava uma requisição a CADA abertura do Perfil,
// pra encher uma lista que ninguém via.
async function loadProfilesView(){
  if(!(await _refreshProfiles()))toast("Não deu pra atualizar seus perfis agora — mostrando os últimos dados carregados.","r");
  renderProfiles();
}

// v18-FIX: openProfilePickerFor()/applyProfileQuick() removidas — eram um
// seletor "escolher entre vários perfis" da era multi-perfil (pré-redesign
// de perfil único). Sem nenhum botão chamando-as (código órfão) e sem sentido
// hoje: UPROFILES nunca tem mais que 1 item.

// ── PROFILE PDF state ──────────────────────────────
let profilePdfBase64=null,profilePdfName=null,profilePdfSize=0;
// 🚀 v240b (dono, 22/09/2026 — streaming direto-pro-disco): o File cru fica
// guardado aqui pra ser mandado como BINÁRIO puro no upload (nunca mais
// base64 dentro de JSON — ver readProfilePdfFile). profilePdfBase64 continua
// existindo só como SENTINELA de estado ("__pending__"/"__existing__"/null)
// pros checks que já espalhados pelo arquivo — nenhum deles lê o CONTEÚDO
// da string, só compara com essas constantes.
let profilePdfFile=null;
let peSubjects=[],peBodies=[];
// v15: índices ativos de currículo/cover selecionados na lista da conta
let _peResIdx=null,_peCoverIdx=null;

// ── Helpers: mostrar/esconder área de upload de currículo ──
function _peShowResUpload(){
  const wrap=g("#pe-res-upload-wrap");if(wrap)wrap.style.display="block";
  const card=g("#pe-res-active-card");if(card)card.style.display="none";
  const cur=g("#pe-pdf-current");if(cur)cur.style.display="none";
}
function _peHideResUpload(){
  const wrap=g("#pe-res-upload-wrap");if(wrap)wrap.style.display="none";
}
function _peShowCoverUpload(){
  const wrap=g("#pe-cover-upload-wrap");if(wrap)wrap.style.display="block";
  const card=g("#pe-cover-active-card");if(card)card.style.display="none";
  const cur=g("#pe-cover-current");if(cur)cur.style.display="none";
}
function _peHideCoverUpload(){
  const wrap=g("#pe-cover-upload-wrap");if(wrap)wrap.style.display="none";
}

function clearProfilePdf(){
  profilePdfBase64=null;profilePdfName=null;profilePdfSize=0;profilePdfFile=null;
  const cur=g("#pe-pdf-current");if(cur)cur.style.display="none";
  const inp=g("#pe-pdf-input");if(inp)inp.value="";
  // Se não há activeCard visível, mostra a área de upload novamente
  const card=g("#pe-res-active-card");
  if(!card||card.style.display==="none") _peShowResUpload();
}

// Remove o currículo vinculado via resumeIdx (card verde "ativo")
function peRemoveResume(){
  _peResIdx=null;
  profilePdfBase64=null;profilePdfName=null;profilePdfSize=0;profilePdfFile=null;
  const card=g("#pe-res-active-card");if(card)card.style.display="none";
  const cur=g("#pe-pdf-current");if(cur)cur.style.display="none";
  // Desmarca qualquer radio selecionado nos slots
  document.querySelectorAll('input[name="pe-res"]').forEach(r=>{r.checked=(r.value==="");});
  _peShowResUpload();
  toast("Currículo removido deste perfil. Selecione outro ou faça upload.","g");
}

function handleProfilePdfDrop(e){e.preventDefault();const f=e.dataTransfer?.files?.[0];if(f)readProfilePdfFile(f);const lbl=g("#pe-pdf-drop");if(lbl)lbl.style.borderColor="";}
function handleProfilePdfSelect(e){const f=e.target?.files?.[0];if(f)readProfilePdfFile(f);}
async function readProfilePdfFile(f){
  if(!f.name.toLowerCase().endsWith(".pdf")&&f.type!=="application/pdf"){toast("Apenas arquivos .pdf","r");return;}
  // Auditoria 10/09/2026: o servidor (/api/cv/upload) recusa currículo acima
  // de ~5MB (base64 até 7_000_000 chars) — este 10MB permitia escolher um
  // arquivo que SEMPRE ia falhar no upload real, sem avisar na hora certa.
  if(f.size>5*1024*1024){toast("Currículo maior que 5MB","r");return;}
  if(f.size<1000){toast("Arquivo muito pequeno ou corrompido","r");return;}
  try{const arr=await f.slice(0,5).arrayBuffer();const sig=new Uint8Array(arr);if(!(sig[0]===0x25&&sig[1]===0x50&&sig[2]===0x44&&sig[3]===0x46)){toast("Arquivo inválido: não é um PDF real","r");return;}}catch{}
  // 🚀 v240b (dono, 22/09/2026 — streaming direto-pro-disco): guarda o File
  // cru pra mandar como binário puro no upload — sem passar por base64 (o
  // FileReader.readAsDataURL saiu; nunca serviu pra nada além de virar o
  // body do fetch, e codificar em base64 só pra decodificar de volta no
  // servidor era trabalho puro, tanto no navegador quanto no servidor).
  profilePdfFile=f;profilePdfBase64="__pending__";profilePdfName=f.name;profilePdfSize=f.size;
  // Limpa seleção de slot (novo upload substitui qualquer seleção anterior)
  _peResIdx=null;
  document.querySelectorAll('input[name="pe-res"]').forEach(r=>{r.checked=(r.value==="");});
  const card=g("#pe-res-active-card");if(card)card.style.display="none";
  const cur=g("#pe-pdf-current"),nm=g("#pe-pdf-name");
  if(nm)nm.textContent=f.name+" ("+Math.round(f.size/1024)+"KB)";
  if(cur)cur.style.display="flex";
  _peHideResUpload();
}

// ── Ícone do perfil (v985: sem seletor na tela — só carrega o ícone que o perfil já tem) ──
let _peIcon="🎯";
// ── Cover Letter helpers ──
let profileCoverBase64=null,profileCoverName=null,profileCoverSize=0;
let profileCoverFile=null; // 🚀 v240b — mesmo padrão de profilePdfFile acima

function clearProfileCover(){
  profileCoverBase64=null;profileCoverName=null;profileCoverSize=0;profileCoverFile=null;
  const cur=g("#pe-cover-current");if(cur)cur.style.display="none";
  const inp=g("#pe-cover-input");if(inp)inp.value="";
  const card=g("#pe-cover-active-card");
  if(!card||card.style.display==="none") _peShowCoverUpload();
}

// Remove a cover letter vinculada via coverIdx (card roxo "ativo")
function peRemoveCover(){
  _peCoverIdx=null;
  profileCoverBase64=null;profileCoverName=null;profileCoverSize=0;profileCoverFile=null;
  const card=g("#pe-cover-active-card");if(card)card.style.display="none";
  const cur=g("#pe-cover-current");if(cur)cur.style.display="none";
  document.querySelectorAll('input[name="pe-cover"]').forEach(r=>{r.checked=(r.value==="");});
  _peShowCoverUpload();
  toast("Cover Letter removida deste perfil.","g");
}

function handleProfileCoverDrop(e){e.preventDefault();const f=e.dataTransfer?.files?.[0];if(f)readProfileCoverFile(f);const lbl=g("#pe-cover-drop");if(lbl)lbl.style.borderColor="";}
function handleProfileCoverSelect(e){const f=e.target?.files?.[0];if(f)readProfileCoverFile(f);}
async function readProfileCoverFile(f){
  if(!f.name.toLowerCase().endsWith(".pdf")&&f.type!=="application/pdf"){toast("Apenas arquivos .pdf","r");return;}
  // Auditoria 10/09/2026: o servidor (/api/cv/upload) recusa carta acima de
  // ~3MB (base64 até 4_200_000 chars) — este 10MB permitia escolher um
  // arquivo que SEMPRE ia falhar no upload real, sem avisar na hora certa.
  if(f.size>3*1024*1024){toast("Carta maior que 3MB","r");return;}
  // 🚀 v240b — mesmo padrão de readProfilePdfFile: guarda o File cru,
  // manda binário puro no upload, nunca mais base64 dentro de JSON.
  profileCoverFile=f;profileCoverBase64="__pending__";profileCoverName=f.name;profileCoverSize=f.size;
  // Limpa seleção de slot
  _peCoverIdx=null;
  document.querySelectorAll('input[name="pe-cover"]').forEach(r=>{r.checked=(r.value==="");});
  const card=g("#pe-cover-active-card");if(card)card.style.display="none";
  const cur=g("#pe-cover-current"),nm=g("#pe-cover-name");
  if(nm)nm.textContent=f.name+" ("+Math.round(f.size/1024)+"KB)";
  if(cur)cur.style.display="flex";
  _peHideCoverUpload();
}




// U4 (11/07): quando o servidor está reiniciando (deploy do Render), a resposta
// vem como página HTML (502) e o JSON.parse explodia na cara do usuário com
// "Unexpected token '<', <!DOCTYPE... is not valid JSON". Agora: mensagem clara.
async function jsonSafe(r){
  const txt=await r.text();
  try{return JSON.parse(txt);}
  catch{
    if(r.status===401)throw new Error("Sessão expirada — faça login novamente.");
    throw new Error("⚠️ O servidor está reiniciando (atualização em andamento). Aguarde ~30 segundos e tente novamente — nada foi perdido.");
  }
}

// ── Títulos (assuntos) e textos (corpos) do e-mail ─────────────────────────
// v175 (ordem do dono, 13/09/2026): os 3 campos de cada já nascem ABERTOS
// (mínimo da casa contra spam) com rótulo explicando o que é o título e o
// que é o corpo; do 4º em diante dá pra remover. Nunca mostra "lista vazia".
function _pePad(arr){while(arr.length<3)arr.push("");return arr;}
function peRenderSubjCount(){
  const lbl=g("#pe-subj-count-lbl");if(!lbl)return;
  const cheios=peSubjects.filter(s=>String(s||"").trim()).length;
  lbl.textContent=cheios+" de "+peSubjects.length+" preenchido"+(cheios!==1?"s":"")+(cheios<3?" ⚠️ (mín. 3)":" ✓");
}
function peRenderSubjects(){
  const list=g("#pe-subjects-list");
  if(!list)return;
  _pePad(peSubjects);
  peRenderSubjCount();
  list.innerHTML=peSubjects.map((s,i)=>`
    <div>
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:3px">
        <span style="font-size:11px;font-weight:800;color:var(--t2)">Título ${i+1}${i<3?' <span style="color:var(--red)">*</span>':' <span style="color:var(--t3);font-weight:600">(extra)</span>'}</span>
        ${i>=3?`<button type="button" aria-label="Remover título" title="Remover título" onclick="peRemoveSubject(${i})" style="background:none;border:none;cursor:pointer;color:var(--red);font-size:12px;padding:0 4px"><i class="ti ti-trash"></i></button>`:""}
      </div>
      <input class="input" style="font-size:13px" value="${esc(s)}" oninput="peSubjects[${i}]=this.value;peRenderSubjCount()">
    </div>`).join("");
  const warn=g("#pe-subjects-warn");if(warn)warn.style.display="none";
}
function peAddSubject(){
  if(peSubjects.length>=10){toast("Máximo de 10 títulos","r");return;}
  peSubjects.push("");peRenderSubjects();
  const inputs=g("#pe-subjects-list").querySelectorAll("input");
  if(inputs.length)inputs[inputs.length-1].focus();
}
function peRemoveSubject(i){if(i<3){toast("Os 3 primeiros títulos são obrigatórios","r");return;}peSubjects.splice(i,1);peRenderSubjects();}
function peRenderBodyCount(){
  const lbl=g("#pe-body-count-lbl");if(!lbl)return;
  const cheios=peBodies.filter(s=>String(s||"").trim()).length;
  lbl.textContent=cheios+" de "+peBodies.length+" preenchido"+(cheios!==1?"s":"")+(cheios<3?" ⚠️ (mín. 3)":" ✓");
}
function peRenderBodies(){
  const list=g("#pe-bodies-list");
  if(!list)return;
  _pePad(peBodies);
  peRenderBodyCount();
  list.innerHTML=peBodies.map((b,i)=>`
    <div style="background:var(--sf2);border:1.5px solid var(--border);border-radius:10px;padding:10px">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
        <div style="display:flex;align-items:center;gap:6px">
          <span style="width:20px;height:20px;background:var(--blue);color:#fff;border-radius:50%;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center">${i+1}</span>
          <span style="font-size:12px;font-weight:700;color:var(--t2)">Texto do e-mail ${i+1}${i<3?' <span style="color:var(--red)">*</span>':' <span style="color:var(--t3);font-weight:600">(extra)</span>'}</span>
        </div>
        ${i>=3?`<button type="button" aria-label="Remover texto" title="Remover texto" onclick="peRemoveBody(${i})" style="background:none;border:none;cursor:pointer;color:var(--red);font-size:13px"><i class="ti ti-trash"></i></button>`:""}
      </div>
      <textarea class="input" rows="5" style="font-size:12px;resize:vertical" oninput="peBodies[${i}]=this.value;peRenderBodyCount()">${esc(b)}</textarea>
    </div>`).join("");
  const warn=g("#pe-bodies-warn");if(warn)warn.style.display="none";
}
function peAddBody(){
  if(peBodies.length>=10){toast("Máximo de 10 textos","r");return;}
  peBodies.push("");peRenderBodies();
}
function peRemoveBody(i){if(i<3){toast("Os 3 primeiros textos são obrigatórios","r");return;}peBodies.splice(i,1);peRenderBodies();}

// ── RENDERIZAR PERFIS (lista) ────────────────────────────────
// PERFIL ÚNICO (2026-07): não existe mais "vários perfis por tipo de vaga" —
// cada usuário tem exatamente 1 perfil, usado em todas as candidaturas. A
// lista virou, na prática, um cartão único (sem Duplicar/Ativar/Excluir —
// não fazem sentido quando só existe 1 perfil e ele precisa estar sempre ativo).
// v19 (dono, 15/07/2026): 1 perfil POR TIPO DE VISTO — até 2 (H-2B + H-2A).
// A vaga manda: H-2A envia com o perfil H-2A, H-2B com o H-2B. Criar o
// segundo é opcional — o usuário escolhe.
function _profileCardHTML(p){
  const subjects=p.subjects||[];
  const bodies=p.emailBodies||[];
  const hasPdf=!!(p.pdfName||p.resumeIdx!=null);
  const vt=(p.visaType||"h2b");
  const vtTag=vt==="h2a"?'<span style="font-size:10px;font-weight:800;padding:2px 8px;border-radius:6px;background:rgba(16,185,129,.15);color:#059669;margin-left:6px">🌾 H-2A</span>':'<span style="font-size:10px;font-weight:800;padding:2px 8px;border-radius:6px;background:rgba(37,99,235,.12);color:#2563eb;margin-left:6px">🏨 H-2B</span>';
  return `<div class="profile-card">
      <div style="display:flex;align-items:flex-start;gap:10px;margin-bottom:8px">
        <div style="width:38px;height:38px;border-radius:10px;background:var(--sf2);display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0">${esc(p.icon||"🎯")}</div>
        <div style="flex:1;min-width:0">
          <span style="font-size:14px;font-weight:800">${esc(p.name)}</span>${vtTag}
          ${p.desc?`<div style="font-size:11px;color:var(--t2);margin-top:2px">${esc(p.desc)}</div>`:""}
          <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:4px">
            <span style="font-size:10px;background:var(--sf2);border:1px solid var(--border);border-radius:5px;padding:2px 7px;color:${subjects.length>=3?"var(--green)":"var(--amber)"}"><i class="ti ti-mail"></i> ${subjects.length} assunto${subjects.length!==1?"s":""}${subjects.length<3?" ⚠️":""}</span>
            <span style="font-size:10px;background:var(--sf2);border:1px solid var(--border);border-radius:5px;padding:2px 7px;color:${bodies.length>=3?"var(--green)":"var(--amber)"}"><i class="ti ti-file-text"></i> ${bodies.length} corpo${bodies.length!==1?"s":""}${bodies.length<3?" ⚠️":""}</span>
            ${hasPdf?`<span style="font-size:10px;color:var(--red);background:var(--redl);border:1px solid var(--redb);border-radius:5px;padding:2px 7px"><i class="ti ti-file-type-pdf"></i> PDF</span>`:`<span style="font-size:10px;color:var(--amber);background:var(--amberl);border:1px solid var(--amberb);border-radius:5px;padding:2px 7px">⚠️ Sem PDF</span>`}
          </div>
        </div>
      </div>
      <div style="display:flex;gap:5px;flex-wrap:wrap">
        <button onclick="openProfileEditor('${p.id}')" class="btn btn-secondary btn-xs"><i class="ti ti-pencil"></i> Editar</button>
        ${UPROFILES.length>1?`<button onclick="deleteProfile('${p.id}')" class="btn btn-xs" style="color:var(--red);border:1px solid var(--redb);background:var(--redl)"><i class="ti ti-trash"></i> Excluir</button>`:""}
      </div>
    </div>`;
}
function _createTypeBtnHTML(vt){
  const isA=vt==="h2a";
  return `<button onclick="openProfileEditor(null,'${vt}')" style="display:flex;align-items:center;gap:10px;width:100%;background:${isA?"rgba(16,185,129,.06)":"rgba(37,99,235,.05)"};border:1.5px dashed ${isA?"rgba(16,185,129,.4)":"rgba(37,99,235,.35)"};border-radius:14px;padding:14px;cursor:pointer;font-family:inherit;text-align:left;margin-top:8px">
    <div style="width:38px;height:38px;border-radius:10px;background:${isA?"rgba(16,185,129,.12)":"rgba(37,99,235,.1)"};display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0">${isA?"🌾":"🏨"}</div>
    <div style="flex:1">
      <div style="font-size:13px;font-weight:800;color:${isA?"#059669":"#2563eb"}">➕ Criar perfil ${isA?"H-2A (agricultura)":"H-2B (hotelaria, construção...)"}</div>
      <div style="font-size:11px;color:var(--t3);margin-top:2px">Opcional — as vagas ${isA?"H-2A":"H-2B"} vão usar este perfil automaticamente</div>
    </div>
  </button>`;
}
function renderProfiles(){
  const list=g("#profile-list");if(!list)return;
  const createBtn=g("#profile-create-btn");
  // v231: auto-cura — se UPROFILES ficou vazio (fetch falhou/sessão caiu em
  // OUTRA tela) mas U.profiles ainda tem o último dado bom, restaura antes
  // de decidir "nenhum perfil criado" (mesmo fallback já usado em ~10
  // lugares deste arquivo pra ler a contagem de perfis).
  if(!UPROFILES.length&&(U.profiles||[]).length)UPROFILES=U.profiles;
  if(!UPROFILES.length){
    list.innerHTML=`<div class="empty-state"><i class="ti ti-user-circle"></i><p>Nenhum perfil criado ainda</p><small>Você pode ter até 2 perfis: um pra vagas <strong>H-2B</strong> (hotelaria, construção, paisagismo...) e um pra vagas <strong>H-2A</strong> (agricultura). Cada vaga usa automaticamente o perfil do tipo dela. Comece criando o que você mais usa — o outro é opcional.</small></div>`
      +_createTypeBtnHTML("h2b")+_createTypeBtnHTML("h2a");
    if(createBtn)createBtn.innerHTML=`<i class="ti ti-plus" style="font-size:16px"></i> Criar Meu Perfil`;
    return;
  }
  if(createBtn)createBtn.innerHTML=`<i class="ti ti-pencil" style="font-size:16px"></i> Editar Meu Perfil`;
  const hasB=UPROFILES.some(p=>(p.visaType||"h2b")==="h2b");
  const hasA=UPROFILES.some(p=>(p.visaType||"h2b")==="h2a");
  list.innerHTML=UPROFILES.map(_profileCardHTML).join("")
    +(!hasB?_createTypeBtnHTML("h2b"):"")
    +(!hasA?_createTypeBtnHTML("h2a"):"");
}

// v19: botão principal da aba — se não existe nenhum perfil, PERGUNTA primeiro
// qual tipo criar (H-2B ou H-2A); se já existe, abre o primeiro pra edição
// (os cards da lista têm botão próprio de editar/criar o outro tipo).
function openMyProfile(){
  if(UPROFILES.length){openProfileEditor(UPROFILES[0].id);return;}
  showVisaTypeChooser();
}
function showVisaTypeChooser(){
  const old=document.getElementById("vt-chooser");if(old)old.remove();
  const ov=document.createElement("div");
  ov.id="vt-chooser";
  ov.className="overlay"; // ⚠️ QA 11/09: sem isso o guard outroModalAberto do tour não via este popup como modal aberto e deixava o tour cobrir/travar os cliques nele
  ov.style.cssText="position:fixed;inset:0;z-index:500;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(3px)";
  ov.innerHTML=`<div style="background:var(--surface);border-radius:20px;padding:22px;max-width:420px;width:100%;box-shadow:0 24px 60px rgba(0,0,0,.35)">
    <div style="font-size:16px;font-weight:900;margin-bottom:4px">Qual tipo de perfil você quer criar?</div>
    <div style="font-size:12px;color:var(--t3);margin-bottom:14px;line-height:1.5">Cada vaga usa o perfil do tipo dela. Você pode criar os dois — um de cada.</div>
    <button onclick="document.getElementById('vt-chooser').remove();openProfileEditor(null,'h2b')" style="display:flex;align-items:center;gap:12px;width:100%;background:rgba(37,99,235,.06);border:1.5px solid rgba(37,99,235,.35);border-radius:14px;padding:14px;cursor:pointer;font-family:inherit;text-align:left;margin-bottom:8px">
      <span style="font-size:26px">🏨</span>
      <div><div style="font-size:14px;font-weight:800;color:#2563eb">Perfil H-2B</div><div style="font-size:11px;color:var(--t3)">Hotelaria, construção, paisagismo, restaurantes...</div></div>
    </button>
    <button onclick="document.getElementById('vt-chooser').remove();openProfileEditor(null,'h2a')" style="display:flex;align-items:center;gap:12px;width:100%;background:rgba(16,185,129,.06);border:1.5px solid rgba(16,185,129,.4);border-radius:14px;padding:14px;cursor:pointer;font-family:inherit;text-align:left;margin-bottom:10px">
      <span style="font-size:26px">🌾</span>
      <div><div style="font-size:14px;font-weight:800;color:#059669">Perfil H-2A</div><div style="font-size:11px;color:var(--t3)">Agricultura, fazendas, colheita, trabalho rural...</div></div>
    </button>
    <button onclick="document.getElementById('vt-chooser').remove()" style="width:100%;background:none;border:none;color:var(--t3);font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;padding:6px">Cancelar</button>
  </div>`;
  ov.addEventListener("click",e=>{if(e.target===ov)ov.remove();});
  document.body.appendChild(ov);
}

// ── ABRIR EDITOR ────────────────────────────────
// v19: segundo parâmetro = tipo de visto ao CRIAR ('h2b'|'h2a'). Ao editar,
// o tipo vem do próprio perfil e não muda (1 perfil por tipo).
let editingVisaType="h2b";

// ══ v143: RASCUNHO DO EDITOR DE PERFIL (caso real: Keyla, Servidor 3) ══
// Achado real: o servidor derruba TODAS as sessões de login sempre que o
// processo reinicia (decisão deliberada do dono, KB-078 — "toda vez que eu
// fizer deploy quero que deslogue todos"). Servidor 3 é a FONTE e recebe
// deploy a cada commit, então reinicia com frequência — quem está no meio
// de escrever um perfil novo (assuntos/corpos de e-mail, o trabalho mais
// chato de digitar do site) recebe "Sessão expirada" e perde tudo. NÃO
// mexemos na decisão de segurança (ela continua valendo) — só garantimos
// que o TEXTO nunca se perde: autosave local a cada digitação, restaurado
// sozinho na próxima vez que a pessoa abrir o mesmo perfil (mesmo depois
// de relogar). Guardado só no aparelho (localStorage), nunca no servidor.
// v167 (bug real, auditoria 08/09/2026): a chave não tinha e-mail nenhum —
// num aparelho compartilhado (comum: pai/filho, LAN house, etc.), o rascunho
// digitado pela conta A aparecia PRÉ-PREENCHIDO no editor da conta B ao
// trocar de login (o confirm() de restauração só comparava editingProfileId,
// nunca o dono do dado). Escopado por e-mail agora — cada conta só vê o
// próprio rascunho.
function _peDraftKey(vt){return "h2b_pe_draft_"+(vt==="h2a"?"h2a":"h2b")+"_"+(U?.email||"anon");}
let _peDraftTimer=null;
function _peCollectDraft(){
  return{
    subjects:[...(g("#pe-subjects-list")?.querySelectorAll("input")||[])].map(i=>i.value),
    bodies:[...(g("#pe-bodies-list")?.querySelectorAll("textarea")||[])].map(t=>t.value),
    editingProfileId:editingProfileId||null,
    savedAt:Date.now(),
  };
}
function _peSaveDraftNow(){
  try{
    const d=_peCollectDraft();
    const temAlgo=d.subjects.some(Boolean)||d.bodies.some(Boolean);
    if(!temAlgo){localStorage.removeItem(_peDraftKey(editingVisaType));return;}
    localStorage.setItem(_peDraftKey(editingVisaType),JSON.stringify(d));
  }catch(e){}
}
function _peScheduleDraft(){clearTimeout(_peDraftTimer);_peDraftTimer=setTimeout(_peSaveDraftNow,500);}
function _peClearDraft(vt){try{localStorage.removeItem(_peDraftKey(vt||editingVisaType));}catch(e){}}
function _peLoadDraft(vt){
  try{
    const raw=localStorage.getItem(_peDraftKey(vt));
    if(!raw)return null;
    const d=JSON.parse(raw);
    if(!d||Date.now()-(d.savedAt||0)>7*86400_000){localStorage.removeItem(_peDraftKey(vt));return null;} // rascunho não fica eterno
    return d;
  }catch(e){return null;}
}
// Delegação: 1 listener no modal cobre todos os campos, mesmo os que
// nascem dinamicamente (assuntos/corpos são adicionados/removidos em runtime).
document.addEventListener("DOMContentLoaded",()=>{
  const ov=document.getElementById("profile-editor-overlay");
  if(ov)ov.addEventListener("input",()=>{if(!ov.classList.contains("gone"))_peScheduleDraft();});
});

function openProfileEditor(id,visaType){
  editingProfileId=id||null;
  const p=id?UPROFILES.find(x=>x.id===id):null;
  editingVisaType=p?(p.visaType||"h2b"):(visaType==="h2a"?"h2a":"h2b");
  clearProfilePdf();
  clearProfileCover();
  const _vtLbl=editingVisaType==="h2a"?"🌾 H-2A":"🏨 H-2B";
  g("#pe-title").textContent=p?`Editar Perfil ${_vtLbl}`:`Novo Perfil ${_vtLbl}`;
  _peIcon=p?.icon||(editingVisaType==="h2a"?"🌾":"🎯");

  const actCb=g("#pe-active");if(actCb)actCb.checked=p?p.active!==false:true;
  const favCb=g("#pe-favorite");if(favCb)favCb.checked=!!p?.isFavorite;
  const manualCb=g("#pe-allow-manual");if(manualCb)manualCb.checked=p?.allowManual!==false;
  const autoCb=g("#pe-allow-auto");if(autoCb)autoCb.checked=p?.allowAuto!==false;
  const rotSubj=g("#pe-rotate-subj");if(rotSubj)rotSubj.checked=p?.rotateSubjects!==false;
  const rotBody=g("#pe-rotate-body");if(rotBody)rotBody.checked=p?.rotateBodies!==false;
  const delay=g("#pe-delay-random");if(delay)delay.checked=p?.randomDelay!==false;


  // Títulos / textos — v175: os 3 campos de cada já nascem ABERTOS
  peSubjects=p?.subjects?.length?[...p.subjects]:(p?.subject?[p.subject]:[]);
  _pePad(peSubjects);peRenderSubjects();
  peBodies=p?.emailBodies?.length?[...p.emailBodies]:(p?.body?[p.body]:[]);
  _pePad(peBodies);peRenderBodies();

  // Categorias
  const pCats=p?.categories||[];
  document.querySelectorAll('input[name="pe-cat"]').forEach(cb=>{cb.checked=pCats.includes(cb.value);});

  // Planilhas
  const pSheets=p?.sheets||[];
  document.querySelectorAll('input[name="pe-sheet"]').forEach(cb=>{cb.checked=pSheets.includes(cb.value);});

  // ── PDFs: inicializa estado e mostra cards corretos ───────
  // Reseta tudo primeiro
  profilePdfName="";profilePdfBase64="";profilePdfSize=0;profilePdfFile=null;
  profileCoverName="";profileCoverBase64="";profileCoverSize=0;profileCoverFile=null;
  _peResIdx=null; _peCoverIdx=null;

  // Currículo vinculado via resumeIdx (seleção da conta)
  if(p?.resumeIdx!=null){
    const cvMeta=DOCS.find(c=>c.idx===p.resumeIdx);
    _peResIdx=p.resumeIdx;
    const nm=cvMeta?.name||(p.pdfName||"Currículo vinculado");
    const nameEl=g("#pe-res-active-name");if(nameEl)nameEl.textContent=nm;
    const card=g("#pe-res-active-card");if(card)card.style.display="flex";
    const wrap=g("#pe-res-upload-wrap");if(wrap)wrap.style.display="none";
  } else if(p?.pdfName){
    // PDF antigo via upload direto (legado: pdfName sem resumeIdx)
    profilePdfName=p.pdfName;profilePdfBase64="__existing__";profilePdfSize=p.pdfSize||0;
    const nm=g("#pe-pdf-name");if(nm)nm.textContent=p.pdfName;
    const cur=g("#pe-pdf-current");if(cur)cur.style.display="flex";
    const wrap=g("#pe-res-upload-wrap");if(wrap)wrap.style.display="none";
  } else {
    // Sem nenhum PDF — mostra área de upload
    const wrap=g("#pe-res-upload-wrap");if(wrap)wrap.style.display="block";
  }

  // Cover Letter vinculada via coverIdx
  if(p?.coverIdx!=null){
    const cvMeta=DOCS.find(c=>c.idx===p.coverIdx);
    _peCoverIdx=p.coverIdx;
    const nm=cvMeta?.name||(p.coverName||"Cover Letter vinculada");
    const nameEl=g("#pe-cover-active-name");if(nameEl)nameEl.textContent=nm;
    const card=g("#pe-cover-active-card");if(card)card.style.display="flex";
    const wrap=g("#pe-cover-upload-wrap");if(wrap)wrap.style.display="none";
  } else if(p?.coverName){
    // Cover antiga via upload direto (legado)
    profileCoverName=p.coverName;profileCoverBase64="__existing__";profileCoverSize=p.coverSize||0;
    const nm=g("#pe-cover-name");if(nm)nm.textContent=p.coverName;
    const cur=g("#pe-cover-current");if(cur)cur.style.display="flex";
    const wrap=g("#pe-cover-upload-wrap");if(wrap)wrap.style.display="none";
  } else {
    // Sem nenhuma cover — mostra área de upload
    const wrap=g("#pe-cover-upload-wrap");if(wrap)wrap.style.display="block";
  }

  // Slots de currículo
  const delBtn=g("#pe-del-btn");if(delBtn)delBtn.style.display=p?"inline-flex":"none";

  _pePopulateResumeSlots();
  _pePopulateCoverSlots();

  // v143: rascunho salvo localmente (sessão caiu no meio de um perfil
  // deste MESMO tipo de visto e do MESMO perfil — nunca mistura rascunho
  // de um perfil com outro) — pergunta antes de sobrescrever o que já tem.
  const _draft=_peLoadDraft(editingVisaType);
  if(_draft&&_draft.editingProfileId===(editingProfileId||null)){
    const _temTexto=_draft.subjects.some(Boolean)||_draft.bodies.some(Boolean);
    if(_temTexto&&confirm(t('pe_draft_confirm'))){
      if(_draft.subjects.some(Boolean)){peSubjects=_pePad(_draft.subjects.filter(Boolean));peRenderSubjects();}
      if(_draft.bodies.some(Boolean)){peBodies=_pePad(_draft.bodies.filter(Boolean));peRenderBodies();}
      toast(t('pe_draft_restored'),"g");
    }
  }

  g("#profile-editor-overlay").classList.remove("gone");
}

// ⚠️ QA 11/09: extraídas de dentro de openProfileEditor() pra ficarem
// CHAMÁVEIS também depois de excluir um PDF (deleteCvFromAccount chamava
// peRenderResumeSlots/peRenderCoverSlots, que nunca existiram — a exclusão
// no servidor funcionava, mas o front caía no catch e mostrava "Erro de
// conexão" em cima do toast de sucesso, com a lista do modal desatualizada).
function _pePopulateResumeSlots(){
  const resSlots=g("#pe-res-slots");
  if(!resSlots)return;
  const res=DOCS.filter(c=>(c.cvType||"resume")==="resume");
  if(!res.length){resSlots.innerHTML='<div style="font-size:11px;color:var(--t3)">Nenhum currículo na conta. <span style="color:var(--blue);cursor:pointer" onclick="closeProfileEditor();sv(\'profile\');setTimeout(()=>switchProfileTab(\'profiles\'),100)">Adicionar →</span></div>';}
  else{
    resSlots.innerHTML=[
      `<label style="display:flex;align-items:center;gap:7px;font-size:12px;cursor:pointer;padding:6px 8px;border-radius:7px;border:1.5px solid var(--border);background:var(--sf2)"><input type="radio" name="pe-res" value="" style="accent-color:var(--purple)"> <span style="color:var(--t2)">Nenhum</span></label>`,
      ...res.map(c=>`<div style="display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:7px;border:1.5px solid var(--border);background:var(--sf2)"><label style="display:flex;align-items:center;gap:7px;font-size:12px;cursor:pointer;flex:1;min-width:0"><input type="radio" name="pe-res" value="${c.idx}" style="accent-color:var(--blue)"><i class="ti ti-file-type-pdf" style="color:var(--red);flex-shrink:0"></i><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.name)}</span></label><button onclick="deleteCvFromAccount(${c.idx},'resume')" title="Excluir PDF" style="background:#fee2e2;border:1.5px solid #fca5a5;color:#dc2626;border-radius:6px;padding:4px 6px;font-size:11px;cursor:pointer;flex-shrink:0;line-height:1"><i class='ti ti-trash'></i></button></div>`)
    ].join("");
    // Marca o selecionado atual
    const curVal=_peResIdx!=null?String(_peResIdx):"";
    resSlots.querySelectorAll('input[name="pe-res"]').forEach(r=>{
      r.checked=(r.value===curVal);
      r.addEventListener("change",()=>{
        const val=r.value;
        if(!val){
          // "Nenhum" — remove ativo
          _peResIdx=null;
          const card=g("#pe-res-active-card");if(card)card.style.display="none";
          const cur2=g("#pe-pdf-current");if(cur2)cur2.style.display="none";
          profilePdfBase64=null;profilePdfName=null;profilePdfSize=0;profilePdfFile=null;
        } else {
          // Selecionou um PDF da conta
          _peResIdx=parseInt(val,10);
          profilePdfBase64=null;profilePdfName=null;profilePdfSize=0;profilePdfFile=null;
          const cur2=g("#pe-pdf-current");if(cur2)cur2.style.display="none";
          const cvMeta=DOCS.find(c=>c.idx===_peResIdx);
          const nm=cvMeta?.name||"Currículo";
          const nameEl=g("#pe-res-active-name");if(nameEl)nameEl.textContent=nm;
          const card=g("#pe-res-active-card");if(card)card.style.display="flex";
          _peHideResUpload();
        }
      });
    });
  }
}
function _pePopulateCoverSlots(){
  const coverSlots=g("#pe-cover-slots");
  if(!coverSlots)return;
  const covers=DOCS.filter(c=>c.cvType==="cover");
  if(!covers.length){coverSlots.innerHTML='<div style="font-size:11px;color:var(--t3)">Nenhuma cover letter na conta. <span style="color:var(--blue);cursor:pointer" onclick="closeProfileEditor();sv(\'profile\');setTimeout(()=>switchProfileTab(\'profiles\'),100)">Adicionar →</span></div>';}
  else{
    coverSlots.innerHTML=[
      `<label style="display:flex;align-items:center;gap:7px;font-size:12px;cursor:pointer;padding:6px 8px;border-radius:7px;border:1.5px solid var(--border);background:var(--sf2)"><input type="radio" name="pe-cover" value="" style="accent-color:var(--purple)"> <span style="color:var(--t2)">Nenhuma</span></label>`,
      ...covers.map(c=>`<div style="display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:7px;border:1.5px solid var(--border);background:var(--sf2)"><label style="display:flex;align-items:center;gap:7px;font-size:12px;cursor:pointer;flex:1;min-width:0"><input type="radio" name="pe-cover" value="${c.idx}" style="accent-color:var(--purple)"><i class="ti ti-file-description" style="color:var(--purple);flex-shrink:0"></i><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.name)}</span></label><button onclick="deleteCvFromAccount(${c.idx},'cover')" title="Excluir PDF" style="background:#fee2e2;border:1.5px solid #fca5a5;color:#dc2626;border-radius:6px;padding:4px 6px;font-size:11px;cursor:pointer;flex-shrink:0;line-height:1"><i class='ti ti-trash'></i></button></div>`)
    ].join("");
    const curCovVal=_peCoverIdx!=null?String(_peCoverIdx):"";
    coverSlots.querySelectorAll('input[name="pe-cover"]').forEach(r=>{
      r.checked=(r.value===curCovVal);
      r.addEventListener("change",()=>{
        const val=r.value;
        if(!val){
          _peCoverIdx=null;
          const card=g("#pe-cover-active-card");if(card)card.style.display="none";
          const cur2=g("#pe-cover-current");if(cur2)cur2.style.display="none";
          profileCoverBase64=null;profileCoverName=null;profileCoverSize=0;profileCoverFile=null;
        } else {
          _peCoverIdx=parseInt(val,10);
          profileCoverBase64=null;profileCoverName=null;profileCoverSize=0;profileCoverFile=null;
          const cur2=g("#pe-cover-current");if(cur2)cur2.style.display="none";
          const cvMeta=DOCS.find(c=>c.idx===_peCoverIdx);
          const nm=cvMeta?.name||"Cover Letter";
          const nameEl=g("#pe-cover-active-name");if(nameEl)nameEl.textContent=nm;
          const card=g("#pe-cover-active-card");if(card)card.style.display="flex";
          _peHideCoverUpload();
        }
      });
    });
  }
}

function closeProfileEditor(){
  g("#profile-editor-overlay").classList.add("gone");
  editingProfileId=null;
  clearProfilePdf();clearProfileCover();
  _peResIdx=null;_peCoverIdx=null;
  const card=g("#pe-res-active-card");if(card)card.style.display="none";
  const ccard=g("#pe-cover-active-card");if(ccard)ccard.style.display="none";
  peSubjects=[];peBodies=[];
}

// ── SALVAR PERFIL ────────────────────────────────

async function deleteCvFromAccount(idx, cvType){
  var label=cvType==="resume"?"currículo":"cover letter";
  if(!confirm("Excluir este "+label+" da conta? Esta ação não pode ser desfeita."))return;
  try{
    var r=await fetch("/api/cv/delete",{method:"POST",credentials:"include",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({idx:idx})});
    var d=await jsonSafe(r);
    if(d.ok){
      toast("PDF excluído com sucesso","g");
      // Recarregar lista de PDFs
      var cvs=(U.cvs||[]).filter(function(c){return c.idx!==idx;});
      U.cvs=cvs;
      DOCS=DOCS.filter(function(c){return c.idx!==idx;});
      if(_peResIdx===idx)_peResIdx=null;
      if(_peCoverIdx===idx)_peCoverIdx=null;
      // 🚨 v237 (achado de auditoria — Alta, perfil/onboarding): o servidor
      // (/api/cv/delete) já limpa resumeIdx/coverIdx de TODOS os perfis que
      // apontavam pro PDF apagado (server.js) — o cliente só limpava DOCS/
      // U.cvs e o perfil sendo EDITADO agora (_peResIdx/_peCoverIdx). Um
      // OUTRO perfil (ex.: o H-2A enquanto se edita o H-2B) ficava com
      // resumeIdx/coverIdx ÓRFÃO em UPROFILES/U.profiles até o próximo
      // reload — e a injeção de "DOCS fantasma" (openModal, linha ~2592)
      // usava o pdfName/coverName ainda em cache pra fabricar uma entrada
      // em DOCS como se o arquivo ainda existisse, mostrando um currículo
      // "disponível" que o servidor já apagou. Mesma limpeza do servidor,
      // espelhada nos dois lugares onde o perfil vive.
      (UPROFILES||[]).forEach(function(pr){
        if(pr.resumeIdx===idx){delete pr.resumeIdx;delete pr.pdfName;pr.pdfSize=0;}
        if(pr.coverIdx===idx){delete pr.coverIdx;delete pr.coverName;pr.coverSize=0;}
      });
      if(U.profiles)(U.profiles).forEach(function(pr){
        if(pr.resumeIdx===idx){delete pr.resumeIdx;delete pr.pdfName;pr.pdfSize=0;}
        if(pr.coverIdx===idx){delete pr.coverIdx;delete pr.coverName;pr.coverSize=0;}
      });
      _pePopulateResumeSlots();
      _pePopulateCoverSlots();
    } else {
      toast(d.error||"Erro ao excluir PDF","r");
    }
  }catch(e){toast("Erro de conexão","r");}
}

// v143: mensagem clara quando a sessão caiu (servidor reiniciou) em vez do
// erro cru — e garante o rascunho salvo NA HORA, não espera o debounce.
// v167 (auditoria 08/09/2026): "Não autenticado." é a mensagem 401 padrão de
// 100+ rotas do servidor (só 9 rotas, como /api/cv/upload, mandam a frase
// "Sessão expirada" com sessionExpired:true) — /api/profiles/save é uma das
// que NÃO manda, então reabrir um perfil já existente e clicar Salvar depois
// da sessão cair (o caminho mais comum: sem PDF novo, cai direto nessa rota)
// mostrava o toast cru "Erro: Não autenticado." em vez do aviso amigável.
// Detecção ampliada aqui, no cliente, cobre as duas frases de uma vez — sem
// precisar caçar e alinhar a mensagem em cada rota do servidor.
function _sessionDroppedMsg(e){
  return /sess[aã]o expirada|n[aã]o autenticado/i.test(String(e?.message||e||""));
}
function _peSessionMsg(prefix,e){
  if(_sessionDroppedMsg(e)){
    _peSaveDraftNow();
    return t('pe_session_lost');
  }
  return prefix+": "+String(e?.message||e||"");
}
async function saveProfileFromEditor(){
  _peSaveDraftNow(); // v143: snapshot garantido no instante do clique em Salvar
  // 🚨 v172l (ordem do dono, 13/09/2026 — "nome do perfil e descrição não
  // precisa, são coisas que tinha antigamente e agora não tem mais"):
  // nome deixou de ser digitado — é sempre "Perfil H-2B"/"Perfil H-2A"
  // (1 perfil por tipo de visto já existe, não precisa de nome distintivo).
  const name=editingVisaType==="h2a"?"Perfil H-2A":"Perfil H-2B";

  // Coleta subjects do DOM
  const subjInputs=g("#pe-subjects-list")?.querySelectorAll("input")||[];
  peSubjects=[...subjInputs].map(i=>i.value.trim()).filter(Boolean);
  const uniqueSubj=[...new Set(peSubjects)];
  peSubjects=uniqueSubj;

  if(peSubjects.length<3){
    g("#pe-subjects-warn").style.display="flex";
    toast("⚠️ Escreva pelo menos 3 títulos de e-mail diferentes (os 3 campos marcados com *)","r");return;
  }
  g("#pe-subjects-warn").style.display="none";

  // Coleta bodies do DOM
  const bodyTAs=g("#pe-bodies-list")?.querySelectorAll("textarea")||[];
  peBodies=[...bodyTAs].map(t=>t.value.trim()).filter(Boolean);

  if(peBodies.length<3){
    g("#pe-bodies-warn").style.display="flex";
    toast("⚠️ Escreva pelo menos 3 textos de e-mail diferentes (os 3 campos marcados com *)","r");return;
  }
  g("#pe-bodies-warn").style.display="none";

  const categories=[...document.querySelectorAll('input[name="pe-cat"]:checked')].map(cb=>cb.value);
  const sheets=[...document.querySelectorAll('input[name="pe-sheet"]:checked')].map(cb=>cb.value);
  const selRes=document.querySelector('input[name="pe-res"]:checked');
  const resumeIdx=_peResIdx!=null?_peResIdx:(selRes?.value?parseInt(selRes.value,10):null);
  const selCover=document.querySelector('input[name="pe-cover"]:checked');
  const coverIdx=_peCoverIdx!=null?_peCoverIdx:(selCover?.value?parseInt(selCover.value,10):null);
  // VALIDAÇÃO: pelo menos 1 dos 2 (currículo OU carta) — mesma regra do
  // servidor e do README ("pelo menos um dos dois"). Bloquear com carta
  // já anexada e nenhum currículo era falso-negativo.
  const hasResumePdf=profilePdfBase64&&profilePdfBase64!=="__none__";
  const hasResumeLinked=resumeIdx!=null;
  const hasCoverPdf=profileCoverBase64&&profileCoverBase64!=="__none__";
  const hasCoverLinked=coverIdx!=null;
  if(!hasResumePdf&&!hasResumeLinked&&!hasCoverPdf&&!hasCoverLinked){
    toast("⚠️ Adicione um Currículo (PDF) ou uma Carta de Apresentação antes de salvar o perfil!","r");
    // Destacar a área de upload
    const drop=document.getElementById("pe-pdf-drop");
    if(drop){drop.style.borderColor="#ef4444";drop.style.background="#fef2f2";setTimeout(()=>{drop.style.borderColor="";drop.style.background="";},3000);}
    // Scroll até o campo
    const wrap=document.getElementById("pe-res-upload-wrap");
    if(wrap)wrap.scrollIntoView({behavior:"smooth",block:"center"});
    return;
  }

  const prf={
    id:editingProfileId||undefined,
    name,
    icon:_peIcon||(editingVisaType==="h2a"?"🌾":"🎯"),
    type:"normal",
    visaType:editingVisaType, // v19: 1 perfil por tipo de visto
    active:g("#pe-active")?.checked!==false,
    isFavorite:!!g("#pe-favorite")?.checked,
    isGeneral:categories.length===0, // sem categorias = perfil normal, serve para tudo
    allowManual:g("#pe-allow-manual")?.checked!==false,
    allowAuto:g("#pe-allow-auto")?.checked!==false,
    rotateSubjects:true,
    rotateBodies:true,
    randomDelay:true,
    subjects:peSubjects,
    emailBodies:peBodies,
    subject:peSubjects[0]||"",
    body:peBodies[0]||"",
    categories,sheets,resumeIdx,coverIdx,
  };

  // v167 (bug real, auditoria 08/09/2026): o botão só desabilitava DEPOIS dos
  // uploads de PDF/cover (que têm await) — um duplo-clique real disparava 2
  // execuções concorrentes completas da função (2 uploads + 2 saves). Agora
  // desabilita ANTES de qualquer await, assim que as validações síncronas
  // passam — igual ao caminho sem upload novo, que já estava protegido.
  const saveBtn=g("#pe-save-btn");if(saveBtn){saveBtn.disabled=true;saveBtn.innerHTML='<span class="spin spin-sm"></span> Salvando...';}
  const _peResetSaveBtn=()=>{if(saveBtn){saveBtn.disabled=false;saveBtn.innerHTML='<i class="ti ti-check"></i> Salvar Perfil';}};

  // Upload PDF se novo
  if(profilePdfBase64&&profilePdfBase64!=="__existing__"){
    try{
      // v241: manda o File cru (streaming direto pro disco no servidor) em vez
      // de FileReader→base64→JSON — evita bufferizar o PDF inteiro 2x na RAM
      // (cliente E servidor) numa hora de pico de uploads simultâneos.
      const r=await fetch("/api/cv/upload?cvType=resume&name="+encodeURIComponent(profilePdfName),
        {method:"POST",credentials:"include",headers:{"Content-Type":"application/pdf"},body:profilePdfFile});
      const d=await jsonSafe(r);
      if(d.ok){
        prf.resumeIdx=d.cv.idx;prf.pdfName=d.cv.name;prf.pdfSize=d.cv.size;
        // 🚨 v237 (achado de auditoria — Média, perfil/onboarding): DOCS só
        // era populado no boot — um upload novo aqui nunca entrava em DOCS
        // até um reload. Reabrir o editor pra OUTRO perfil (ou o mesmo) logo
        // em seguida, pra vincular esse mesmo PDF, não achava a opção em
        // _pePopulateResumeSlots() (lê DOCS direto). Injeta na hora, igual o
        // servidor já devolveu (nunca dado velho/fantasma).
        if(!DOCS.some(c=>c.idx===d.cv.idx))DOCS.push({idx:d.cv.idx,name:d.cv.name,size:d.cv.size,cvType:"resume"});
      }
      else throw new Error(d.error);
    }catch(e){_peResetSaveBtn();toast(_peSessionMsg("Erro upload PDF",e),"r");return;}
  }else if(profilePdfBase64==="__existing__"&&editingProfileId){
    const existing=UPROFILES.find(x=>x.id===editingProfileId);
    if(existing?.pdfName){prf.pdfName=existing.pdfName;prf.pdfSize=existing.pdfSize||0;}
  }

  // Upload Cover Letter se nova
  if(profileCoverBase64&&profileCoverBase64!=="__existing__"){
    try{
      // v241: mesmo motivo do upload de currículo acima — File cru, sem base64/JSON.
      const r=await fetch("/api/cv/upload?cvType=cover&name="+encodeURIComponent(profileCoverName),
        {method:"POST",credentials:"include",headers:{"Content-Type":"application/pdf"},body:profileCoverFile});
      const d=await jsonSafe(r);
      if(d.ok){
        prf.coverIdx=d.cv.idx;prf.coverName=d.cv.name;prf.coverSize=d.cv.size;
        // 🚨 v237: mesma lacuna do resumeIdx logo acima — injeta em DOCS na
        // hora, nunca esperando um reload.
        if(!DOCS.some(c=>c.idx===d.cv.idx))DOCS.push({idx:d.cv.idx,name:d.cv.name,size:d.cv.size,cvType:"cover"});
      }
      else throw new Error(d.error);
    }catch(e){_peResetSaveBtn();toast(_peSessionMsg("Erro upload Cover Letter",e),"r");return;}
  }else if(profileCoverBase64==="__existing__"&&editingProfileId){
    const existing=UPROFILES.find(x=>x.id===editingProfileId);
    if(existing?.coverName){prf.coverName=existing.coverName;prf.coverSize=existing.coverSize||0;}
  }
  try{
    const r=await fetch("/api/profiles/save",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify(prf)});
    const d=await jsonSafe(r);if(!d.ok)throw new Error(d.error);
    const idx=UPROFILES.findIndex(x=>x.id===d.profile.id);
    if(idx>=0)UPROFILES[idx]=d.profile;else UPROFILES.unshift(d.profile);
    U.profiles=UPROFILES;
    U.connected=true; // garante que U está populated
    _peClearDraft(editingVisaType); // v143: salvou de verdade, rascunho não serve mais
    closeProfileEditor();
    renderProfiles();
    refreshOnboardChecklist();
    // Atualiza view de auto se estiver aberta
    if(g("#v-auto")&&!g("#v-auto").classList.contains("gone")){
      loadAutoView();
    }
    toast("✅ Perfil salvo com sucesso!","g");
  }catch(e){
    toast(_peSessionMsg("Erro",e),"r");
  }finally{
    if(saveBtn){saveBtn.disabled=false;saveBtn.innerHTML='<i class="ti ti-check"></i> Salvar Perfil';}
  }
}

// 🚨 v232 (achado de auditoria — Média): a resposta do servidor era
// descartada — o servidor RECUSA apagar o último perfil restante (400,
// "Você precisa de pelo menos 1 perfil configurado"), mas essa função
// removia o card da tela e mostrava "Perfil excluído ✓" mesmo assim. A
// pessoa achava que tinha apagado, o perfil reaparecia sozinho no próximo
// carregamento (parecia bug de sincronização, era só a UI mentindo).
async function deleteProfile(id){
  if(!id||!confirm("Excluir este perfil? Esta ação não pode ser desfeita."))return;
  try{
    const r=await fetch("/api/profiles/delete",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});
    const d=await jsonSafe(r);
    if(!d.ok)throw new Error(d.error||"Não foi possível excluir o perfil.");
    UPROFILES=UPROFILES.filter(p=>p.id!==id);U.profiles=UPROFILES;
    closeProfileEditor();renderProfiles();toast("Perfil excluído","g");
  }catch(e){toast(_sessionDroppedMsg(e)?"Sessão expirada — faça login novamente.":("Erro: "+(e?.message||e)),"r");}
}

// v18-FIX: duplicateProfile() removida — no sistema de perfil único (1 por
// pessoa), o backend (/api/profiles/save) sempre reaproveita o id do perfil
// existente, então "duplicar" só renomeava o próprio perfil da pessoa e
// mostrava um falso "Perfil duplicado ✓". Não existe mais esse conceito.

// v198 LOTE 16: toggleProfileStatus() removida — nenhum botão a chamava
// (o editor de perfil salva o `active` junto com o resto). A ROTA
// /api/profiles/toggle FICA: continua válida por API e é coberta pelo smoke.

// v198 LOTE 16: _origPickTemplate guardava o picker de templates pra
// "interceptar" — ele nunca era lido de volta, e o picker inteiro morreu.
// v18-FIX: pickTemplateForProfile() removida — era outro caminho (órfão, sem
// botão chamando) que despejava um corpo de e-mail ENLATADO direto no perfil,
// o oposto do que foi pedido: perfil só com texto escrito pela própria pessoa.

// v18-FIX: useMyTpl() removida — escrevia num elemento #af-body que nem
// existe mais no HTML (sobra do wizard de automático pré-redesign) e caía no
// boilerplate DEFAULT_BODY como fallback.

// v167 (auditoria 08/09/2026): openModalFromHist() removida — código morto,
// zero callers no repo inteiro (o botão real de "Candidatar-se" usa
// openModal(jobId), que já escolhe o perfil certo por tipo de visto via
// applyModalProfileById). Além de morta, tinha um bug congelado (usava
// sempre UPROFILES[0], sem checar o tipo de visto da vaga) que teria
// reintroduzido a classe de bug "perfil errado" se algum dia fosse religada.

function updHistBadge(){const n=HIST.length;const b=g("#sib-hist");if(b){b.style.display=n?"":"none";b.textContent=String(n);}const bd=g("#bnd-hist");if(bd)bd.style.display=n?"block":"none";}

// 🚨 v229 (achado de auditoria — Alta): esta função mostrava "Resetado ✓" e
// já reescrevia a tela INTEIRA (histórico local, cards, contadores) ANTES de
// sequer chamar o servidor — e o fetch em si ficava num catch{} vazio. Uma
// falha real (rede, sessão caída, erro 500) deixava o usuário CONVENCIDO de
// que resetou, com o servidor intocado por baixo — a próxima candidatura
// manual pra uma empresa "liberada" na tela batia no bloqueio de duplicata
// de verdade (regra 8) e confundia todo mundo. Agora o servidor confirma
// PRIMEIRO (d.ok via jsonSafe); só então a tela muda. Retorna true/false
// pros chamadores (doResetAuto e o botão de Enviadas) saberem o resultado.
async function doClearHist(ovEl){
  ovEl?.remove();
  try{
    const r=await fetch("/api/history/clear",{method:"POST",credentials:"include"});
    const d=await jsonSafe(r);
    if(!d.ok)throw new Error(d.error||"Não foi possível resetar.");
  }catch(e){
    toast(_sessionDroppedMsg(e)?"Sessão expirada — faça login novamente.":("Não deu pra resetar: "+(e?.message||e)),"r");
    return false;
  }
  APPLIED.clear();HIST=[];
  updHistBadge();
  // v38-FIX (caça ativa, 22/07): o reset limpava o SERVIDOR e os cards
  // visíveis, mas DEIXAVA os conjuntos de bloqueio da sessão — _empSent
  // (por e-mail do empregador, usado pela varredura e pelo modal) e
  // _sentAll/_sentJan/_sentJul (por número da vaga, usados pelo filtro da
  // lista). Resultado real: logo após resetar, as vagas voltavam… e
  // SUMIAM de novo na primeira varredura, ou bloqueavam no clique — o
  // CONTRÁRIO da regra ("resetou, tudo volta"). Agora o reset zera os
  // conjuntos locais, espera o servidor limpar e re-sincroniza.
  _empSent=new Set();
  _sentAll=new Set();_sentJan=new Set();_sentJul=new Set();
  sCache={}; // detalhes cacheados podem re-mostrar sem medo — servidor decide
  // Faz todas as vagas reaparecerem na lista
  document.querySelectorAll(".jcard").forEach(c=>{
    if(c.style.display==="none"||c.classList.contains("applied")){
      c.style.display="";c.style.opacity="1";c.classList.remove("applied");
    }
  });
  // Atualiza contador da planilha
  updSheetCounter();
  toast("Resetado — todas as vagas voltaram à lista ✓","g");
  // Re-sincroniza com o servidor JÁ LIMPO (a fila do automático, se existir,
  // CONTINUA bloqueando — correto: ela ainda vai enviar) e recarrega a lista
  // pra paginação/contagem virem do servidor sem os cortes antigos.
  try{if(typeof loadEmpregadoresBloqueados==="function")loadEmpregadoresBloqueados();}catch{}
  try{if(typeof _loadSentIds==="function"){_sentLoaded=false;_loadSentIds();}}catch{}
  try{if(typeof tab!=="undefined"){sSkip=0;sDone=false;sJobs=[];loadSheetMeta(true);}}catch{}
  return true;
}

// 🔄 Reset direto da aba AUTOMÁTICO (dono, 18/07/2026): cliente no WhatsApp
// não achava o reset — ele ficava só na aba Enviados. Mesmo fluxo/endpoint
// (/api/history/clear: limpa histórico + trava anti-duplicata DB_SENT), com
// confirmação explicando o efeito: TODAS as empresas ficam liberadas para
// receber de novo e a fila do automático volta a encher.
function confirmResetAuto(){
  const n=HIST.length;
  const ov=document.createElement("div");
  ov.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:500;display:flex;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(4px)";
  ov.innerHTML=`<div style="background:#fff;border-radius:18px;padding:24px;max-width:360px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.25);animation:fadeScale .18s ease">
    <div style="font-size:32px;text-align:center;margin-bottom:8px">🔄</div>
    <div style="font-size:17px;font-weight:800;text-align:center;margin-bottom:6px;color:#0f172a">Resetar enviados do automático?</div>
    <div style="font-size:13px;color:#475569;text-align:center;margin-bottom:10px;line-height:1.6">${n?`Remove <strong>${n} candidatura${n!==1?"s":""}</strong> do histórico e libera`:`Libera`} <strong>todas as empresas</strong> para receber de novo — a fila do automático volta a encher.</div>
    <div style="background:#fef9c3;border:1.5px solid #fde047;border-radius:10px;padding:10px 12px;font-size:12px;color:#713f12;margin-bottom:16px;display:flex;align-items:flex-start;gap:7px"><i class="ti ti-alert-triangle" style="flex-shrink:0;margin-top:1px"></i><span>O automático poderá <strong>enviar de novo para as mesmas empresas</strong>. Use quando a fila zerou e você quer se recandidatar a tudo.</span></div>
    <div style="display:flex;gap:8px">
      <button onclick="this.closest('div[style]').remove()" class="btn btn-secondary" style="flex:1">Cancelar</button>
      <button onclick="doResetAuto(this.closest('div[style]'))" class="btn btn-danger" style="flex:2"><i class="ti ti-refresh"></i> Sim, resetar</button>
    </div>
  </div>`;
  document.body.appendChild(ov);
  ov.addEventListener("click",e=>{if(e.target===ov)ov.remove();});
}
async function doResetAuto(ovEl){
  // v229: só mostra o próximo passo se o reset realmente aconteceu — antes
  // esse toast aparecia mesmo quando doClearHist tinha falhado por baixo.
  if(await doClearHist(ovEl))toast("Agora toque em 🤖 Começar Envio Automático para recomeçar a fila","g");
}

// ═══════════════════════════════════════════
//  ENVIADAS — lista + Reset (mesmo endpoint/motor do reset acima:
//  /api/history/clear via doClearHist, nunca uma 2ª lógica)
// ═══════════════════════════════════════════
let _histTab="all";
function setHistTab(tab){
  _histTab=tab;
  ["all","manual","auto"].forEach(t=>{const b=g("#ht-"+t);if(b)b.classList.toggle("on",t===tab);});
  renderHist();
}
function confirmClearHist(){
  const n=HIST.length;
  const ov=document.createElement("div");
  ov.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:500;display:flex;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(4px)";
  ov.innerHTML=`<div style="background:#fff;border-radius:18px;padding:24px;max-width:360px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.25);animation:fadeScale .18s ease">
    <div style="font-size:32px;text-align:center;margin-bottom:8px">🔄</div>
    <div style="font-size:17px;font-weight:800;text-align:center;margin-bottom:6px;color:#0f172a">Resetar candidaturas enviadas?</div>
    <div style="font-size:13px;color:#475569;text-align:center;margin-bottom:10px;line-height:1.6">${n?`Apaga <strong>${n} candidatura${n!==1?"s":""}</strong> do seu histórico e`:`Apaga o histórico e`} libera <strong>todas as vagas</strong> pra você se candidatar de novo.</div>
    <div style="background:#fef9c3;border:1.5px solid #fde047;border-radius:10px;padding:10px 12px;font-size:12px;color:#713f12;margin-bottom:16px;display:flex;align-items:flex-start;gap:7px"><i class="ti ti-alert-triangle" style="flex-shrink:0;margin-top:1px"></i><span>Use quando quiser recomeçar do zero (ex.: nova temporada). Não dá pra desfazer.</span></div>
    <div style="display:flex;gap:8px">
      <button onclick="this.closest('div[style]').remove()" class="btn btn-secondary" style="flex:1">Cancelar</button>
      <button onclick="doClearHist(this.closest('div[style]')).then(()=>renderHist())" class="btn btn-danger" style="flex:2"><i class="ti ti-refresh"></i> Sim, resetar</button>
    </div>
  </div>`;
  document.body.appendChild(ov);
  ov.addEventListener("click",e=>{if(e.target===ov)ov.remove();});
}
function renderHist(){
  const box=g("#hist-list");if(!box)return;
  const q=(g("#hist-search")?.value||"").trim().toLowerCase();
  let items=HIST.filter(h=>_histTab==="all"||h.type===_histTab);
  if(q)items=items.filter(h=>(h.company||"").toLowerCase().includes(q)||(h.job||"").toLowerCase().includes(q)||(h.to||"").toLowerCase().includes(q));
  const sum=g("#hist-summary");
  if(sum)sum.textContent=items.length?`${items.length} candidatura${items.length!==1?"s":""}`+(q||_histTab!=="all"?" encontrada"+(items.length!==1?"s":""):"")+".":"";
  if(!items.length){
    box.innerHTML=`<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding:48px 24px;gap:12px;text-align:center;color:var(--t3)">
      <i class="ti ti-send" style="font-size:40px;opacity:.35"></i>
      <div style="font-size:14px;font-weight:700;color:var(--text)">Nenhuma candidatura ainda</div>
      <div style="font-size:12.5px;line-height:1.5">Suas candidaturas enviadas (manuais e automáticas) aparecem aqui.</div>
    </div>`;
    return;
  }
  const _nGr=HIST.filter(h=>h.type==="gratis").length;
  const _barGr=_nGr?`<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;margin:0 0 6px;border:1.5px solid rgba(22,163,74,.35);background:rgba(22,163,74,.07);border-radius:12px;font-size:12.5px;color:var(--text)"><span style="flex:1;min-width:180px"><b>${_nGr}</b> marcada${_nGr!==1?"s":""} como enviada${_nGr!==1?"s":""} de graça (pelo seu Gmail).</span><button type="button" class="btn btn-secondary btn-sm" onclick="lrDesmarcarTodas()"><i class="ti ti-arrow-back-up"></i> Desmarcar todas e voltar pra lista</button></div>`:"";
  box.innerHTML=_barGr+items.map(h=>{
    const isAuto=h.type==="auto",isGr=h.type==="gratis";
    return `<div style="display:flex;align-items:center;gap:11px;padding:11px 4px;border-bottom:1px solid var(--border)">
      <div style="width:36px;height:36px;border-radius:10px;background:${isAuto?"var(--purplel,#ede9fe)":isGr?"rgba(22,163,74,.15)":"var(--bluel,#dbeafe)"};display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0">${isAuto?"🤖":isGr?"✉️":"✈️"}</div>
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:700;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(h.job||"–")}</div>
        <div style="font-size:11.5px;color:var(--t3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(h.company||"")}${h.to?" · "+esc(h.to):""}</div>
        ${isGr?`<div style="font-size:10.5px;color:#15803d;font-weight:700">Enviado pelo seu Gmail (grátis)</div>`:""}
      </div>
      ${isGr?`<button type="button" class="btn btn-secondary btn-sm" data-id="${esc(h.caseNum||h.jobId||"")}" data-sh="${esc(h.sheetSource||"")}" onclick="lrDesfazerHist(this.dataset.id,this.dataset.sh)" style="flex-shrink:0">Desfazer</button>`:""}
      <div style="font-size:10.5px;color:var(--t3);white-space:nowrap;flex-shrink:0">${esc(h.date||"")}</div>
    </div>`;
  }).join("");
}

// ═══════════════════════════════════════════
//  LOGS AUTOMÁTICO
// ═══════════════════════════════════════════
let allLogsData=[];
async function loadLogs(reset=true){
  if(reset){logSkip=0;logDone=false;allLogsData=[];}
  if(logDone)return;
  const status=g("#log-status")?.value||"";const category=g("#log-category")?.value||"";const q=g("#log-q")?.value||"";
  try{
    const p=new URLSearchParams({skip:logSkip,top:LOG_PAGE});if(status)p.append("status",status);if(category)p.append("category",category);if(q)p.append("q",q);
    const r=await fetch("/api/auto-logs?"+p,{credentials:"include"});const d=await r.json();
    allLogsData=[...allLogsData,...(d.logs||[])];logTotal=d.total||0;logSkip+=d.logs?.length||0;
    if(!d.logs?.length||logSkip>=logTotal)logDone=true;
    renderLogs();updateLogStats();
    const lm=g("#log-more");if(lm)lm.style.display=!logDone&&logTotal>logSkip?"block":"none";
  }catch(e){const el=g("#log-list");if(el)el.innerHTML=`<div style="padding:20px;text-align:center;color:var(--red)">Erro ao carregar logs</div>`;}
}
function loadMoreLogs(){loadLogs(false);}

function renderLogs(){
  const el=g("#log-list");if(!el)return;
  if(!allLogsData.length){el.innerHTML='<div class="empty-state" style="padding:28px 0"><i class="ti ti-list-details"></i><div style="font-size:14px;font-weight:600;color:var(--t2)">'+esc(t('logs_none'))+'</div><div style="font-size:13px;color:var(--t3)">'+esc(t('logs_none_s'))+'</div></div>';return;}
  const emojis={enviado:"✅",falhou:"❌",duplicado:"🔁",pausado:"⏸",cancelado:"🚫",sistema:"ℹ️",pulado:"⏭",limite:"📊",erro_anexo:"📎"};
  el.innerHTML=allLogsData.map((l,i)=>{
    const statusClass="ls-"+(l.status||"sistema").replace(/[^a-z]/g,"");
    const em=emojis[l.status]||"•";
    const hora=l.hour||(l.date||"").split(" ")[1]||"";
    const dataStr=(l.date||"").split(" ")[0]||"";
    const senderShort=l.senderEmail?(l.senderEmail.split("@")[0]):"";
    const wage=l.wage&&l.wage!=="–"?l.wage:"";
    const local=[l.city,l.state].filter(Boolean).join(", ");
    const perfil=l.profileUsed||"";
    const assunto=l.subjectUsed||"";
    const horaColor=l.status==="enviado"?"var(--green)":l.status==="falhou"?"var(--red)":l.status==="duplicado"?"var(--amber)":"var(--t3)";
    return`<div class="log-entry" onclick="openLogDetail(${i})" style="padding:10px 12px;border-bottom:1px solid var(--border);cursor:pointer" role="button" tabindex="0">
      <div style="display:flex;align-items:flex-start;gap:8px">
        <span class="log-status ${statusClass}" style="flex-shrink:0;margin-top:1px">${em} ${esc(l.status||"–")}</span>
        <div style="flex:1;min-width:0">
          <div style="display:flex;align-items:baseline;justify-content:space-between;gap:6px">
            <div style="font-size:13px;font-weight:700;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(l.company||l.jobTitle||"–")}</div>
            <div style="font-size:10px;color:${horaColor};white-space:nowrap;flex-shrink:0;font-weight:700">${dataStr?dataStr+" ":""}<span style="color:${horaColor}">${esc(hora)}</span></div>
          </div>
          ${(l.jobTitle&&l.jobTitle!==l.company)?`<div style="font-size:11px;color:var(--t2);margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><i class="ti ti-briefcase" style="font-size:10px"></i> ${esc(l.jobTitle)}</div>`:""}
          ${l.to?`<div style="font-size:11px;color:var(--blue);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><i class="ti ti-mail" style="font-size:10px"></i> ${esc(l.to)}</div>`:""}
          <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px">
            ${senderShort?`<span style="background:rgba(124,58,237,.12);border:1px solid rgba(124,58,237,.25);border-radius:8px;padding:1px 6px;font-size:10px;font-weight:700;color:#7c3aed"><i class="ti ti-send" style="font-size:9px"></i> ${esc(senderShort)}</span>`:""}
            ${local?`<span style="background:rgba(37,99,235,.1);border:1px solid rgba(37,99,235,.2);border-radius:8px;padding:1px 6px;font-size:10px;color:var(--blue)"><i class="ti ti-map-pin" style="font-size:9px"></i> ${esc(local)}</span>`:""}
            ${wage?`<span style="background:rgba(16,185,129,.1);border:1px solid rgba(16,185,129,.2);border-radius:8px;padding:1px 6px;font-size:10px;color:var(--green);font-weight:700">${esc(wage)}</span>`:""}
            ${l.category&&l.category!=="other"?`<span style="background:var(--sf2);border:1px solid var(--border);border-radius:8px;padding:1px 6px;font-size:10px;color:var(--t2)">${esc(l.category)}</span>`:""}
            ${l.source?`<span style="background:rgba(37,99,235,.08);border:1px solid rgba(37,99,235,.18);border-radius:8px;padding:1px 6px;font-size:10px;color:var(--blue)">${esc(l.source)}</span>`:""}
            ${perfil?`<span style="background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.2);border-radius:8px;padding:1px 6px;font-size:10px;color:#d97706">📋 ${esc(perfil.slice(0,18))}</span>`:""}
            ${l.attachCount>0?`<span style="background:var(--sf2);border:1px solid var(--border);border-radius:8px;padding:1px 6px;font-size:10px;color:var(--t2)">📎 ${l.attachCount}</span>`:""}
            ${l.attempt>1?`<span style="background:rgba(239,68,68,.1);border:1px solid rgba(239,68,68,.2);border-radius:8px;padding:1px 6px;font-size:10px;color:var(--red)">tentativa ${l.attempt}</span>`:""}
            ${l.caseNum?`<span style="background:var(--sf2);border:1px solid var(--border);border-radius:8px;padding:1px 6px;font-size:10px;color:var(--t3);font-family:monospace">${esc(l.caseNum.slice(0,14))}</span>`:""}
          </div>
          ${assunto?`<div style="font-size:10px;color:var(--t3);margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><i class="ti ti-quote" style="font-size:9px"></i> ${esc(assunto.slice(0,70))}${assunto.length>70?"…":""}</div>`:""}
          ${l.error?`<div style="font-size:11px;color:var(--red);margin-top:3px;line-height:1.4"><i class="ti ti-alert-circle" style="font-size:10px"></i> ${esc(l.error.slice(0,150))}</div>`:""}
        </div>
      </div>
    </div>`;
  }).join("");
}

function openLogDetail(idx){ _openLogDetailImpl(allLogsData[idx]); }
let _recentLogsData=[];
function openRecentLogDetail(idx){ _openLogDetailImpl(_recentLogsData[idx]); }
function _openLogDetailImpl(l){
  if(!l)return;
  const emojis={enviado:"✅",falhou:"❌",duplicado:"🔁",pausado:"⏸",cancelado:"🚫",sistema:"ℹ️",pulado:"⏭",limite:"📊",erro_anexo:"📎"};
  const em=emojis[l.status]||"•";
  g("#ld-title").textContent=em+" "+(l.jobTitle||l.company||"Detalhes do envio");
  g("#ld-company").textContent=l.company||"–";
  const local=[l.city,l.state].filter(Boolean).join(", ");
  const rows=[
    ["Status", (l.status||"–")],
    ["Data/hora", [(l.date||"").split(" ")[0],l.hour||(l.date||"").split(" ")[1]].filter(Boolean).join(" · ")],
    ["Vaga", l.jobTitle||""],
    ["Empresa", l.company||""],
    ["E-mail destino", l.to||""],
    ["Enviado por (Gmail)", l.senderEmail||""],
    ["Localização", local],
    ["Salário", l.wage&&l.wage!=="–"?l.wage:""],
    ["Categoria", l.category&&l.category!=="other"?l.category:""],
    ["Fonte da planilha", l.source||""],
    ["Perfil de currículo usado", l.profileUsed||""],
    ["Assunto do e-mail", l.subjectUsed||""],
    ["Anexos", l.attachCount?String(l.attachCount):""],
    ["Nº de tentativas", l.attempt?String(l.attempt):""],
    ["Case number (DOL)", l.caseNum||""],
    ["ID interno", l.appId||""],
  ].filter(([,v])=>v);
  let html=rows.map(([k,v])=>`
    <div style="display:flex;flex-direction:column;gap:2px;padding-bottom:8px;border-bottom:1px solid var(--border)">
      <div style="font-size:10px;color:var(--t3);font-weight:700;text-transform:uppercase;letter-spacing:.04em">${esc(k)}</div>
      <div style="font-size:13px;color:var(--text);word-break:break-word">${esc(String(v))}</div>
    </div>`).join("");
  if(l.error){
    html+=`<div style="background:rgba(239,68,68,.08);border:1px solid rgba(239,68,68,.25);border-radius:10px;padding:10px 12px">
      <div style="font-size:10px;color:var(--red);font-weight:700;text-transform:uppercase;margin-bottom:3px">Detalhe do erro</div>
      <div style="font-size:13px;color:var(--text);line-height:1.4">${esc(l.error)}</div>
    </div>`;
  }
  g("#ld-body").innerHTML=html||'<div style="color:var(--t3);font-size:13px">Sem detalhes adicionais.</div>';
  g("#log-detail-overlay").style.display="flex";
}
function closeLogDetail(){const ov=g("#log-detail-overlay");if(ov)ov.style.display="none";}

function updateLogStats(){
  const logs=allLogsData;
  const sent=logs.filter(l=>l.status==="enviado").length;
  const failed=logs.filter(l=>l.status==="falhou").length;
  const dup=logs.filter(l=>l.status==="duplicado").length;
  const skip=logs.filter(l=>l.status==="pulado").length;
  const rate=sent+failed>0?Math.round(sent/(sent+failed)*100):0;
  const s=g("#log-stat-sent");const f=g("#log-stat-failed");const d=g("#log-stat-dup");const sk=g("#log-stat-skip");const rr=g("#log-stat-rate");
  if(s)s.textContent=sent;if(f)f.textContent=failed;if(d)d.textContent=dup;if(sk)sk.textContent=skip;
  if(rr){rr.textContent=rate+"%";rr.style.color=rate>=80?"var(--green)":rate>=50?"var(--amber)":"var(--red)";}
  const sb=g("#sib-logs");if(sb&&failed>0){sb.style.display="";sb.textContent=String(failed);}
}

async function exportLogs(){
  try{const r=await fetch("/api/auto-logs/export",{credentials:"include"});const blob=await r.blob();const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="h2b_logs_"+new Date().toISOString().slice(0,10)+".csv";a.click();toast("CSV exportado ✓","g");}catch(e){toast("Erro: "+e.message,"r");}
}
async function clearLogs(){if(!confirm("Limpar todos os logs?"))return;try{const r=await fetch("/api/auto-logs",{method:"DELETE",credentials:"include"});const d=await r.json();if(d.ok){allLogsData=[];renderLogs();updateLogStats();toast("Logs limpos","r");}else throw new Error(d.error);}catch(e){toast("Erro: "+e.message,"r");}}

// ═══════════════════════════════════════════
//  AUTO SEND — WIZARD
// ═══════════════════════════════════════════
function loadAutoView(){
  updateAutoUI();_updateAutoFreeBanner();buildAutoDocSlots();
  loadTabCounts();
  if(autoSelectedSrc){vfRenderChips("auto");vfAutoCount();}
  recalcInterval();
  // Renderiza painel de perfis no topo da view auto
  _renderAutoProfilesPanel();
}

// Painel de perfis — compacto, dentro do modal auto
let _autoPanelExpanded=false;

async function _renderAutoProfilesPanel(){
  const panel=g("#auto-profiles-panel");if(!panel)return;
  // Sempre busca perfis frescos do servidor — v231: via _refreshProfiles(),
  // que nunca mais confunde sessão caída (401) com "0 perfis de verdade".
  await _refreshProfiles();
  const profiles=UPROFILES.filter(p=>p.active!==false);

  if(!profiles.length){
    panel.innerHTML=`<div style="background:var(--redl);border:1.5px solid var(--redb);border-radius:var(--r);padding:12px 14px;margin-bottom:10px;display:flex;align-items:center;gap:10px">
      <i class="ti ti-alert-triangle" style="font-size:18px;color:var(--red);flex-shrink:0"></i>
      <div style="flex:1">
        <div style="font-size:13px;font-weight:800;color:var(--red)">Nenhum perfil criado</div>
        <div style="font-size:11px;color:var(--red);opacity:.8">Crie um perfil antes de iniciar o envio automático</div>
      </div>
      <button class="btn btn-primary btn-sm" style="flex-shrink:0" onclick="closeAutoModal();sv('profile');setTimeout(()=>{switchProfileTab('profiles');setTimeout(openProfileEditor,200)},100)">
        <i class="ti ti-plus"></i> Criar
      </button>
    </div>`;
    return;
  }

  const hasGeneral=true; // conceito de perfil geral removido — todo perfil serve para qualquer vaga
  const names=profiles.slice(0,3).map(p=>p.name).join(", ")+(profiles.length>3?` +${profiles.length-3}`:"");

  panel.innerHTML=`
    <div style="background:var(--surface);border:1.5px solid ${hasGeneral?"var(--border)":"var(--amberb)"};border-radius:var(--r);margin-bottom:10px;overflow:hidden">
      <div style="display:flex;align-items:center;gap:8px;padding:9px 12px;cursor:pointer" onclick="_toggleAutoPanel()">
        <i class="ti ti-user-circle" style="font-size:16px;color:${hasGeneral?"var(--green)":"var(--amber)"}"></i>
        <div style="flex:1;min-width:0">
          <div style="font-size:12px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
            ${hasGeneral?"✅":"⚠️"} ${profiles.length} perfil(s): ${esc(names)}
          </div>
        </div>
        <div style="display:flex;gap:5px;flex-shrink:0">
          <button onclick="event.stopPropagation();closeAutoModal();sv('profile');setTimeout(()=>switchProfileTab('profiles'),100)" class="btn btn-xs btn-secondary" style="padding:3px 8px;font-size:10px"><i class="ti ti-settings"></i></button>
          <i class="ti ti-chevron-${_autoPanelExpanded?"up":"down"}" id="auto-panel-chevron" style="font-size:14px;color:var(--t3)"></i>
        </div>
      </div>
      <div id="auto-panel-detail" style="display:${_autoPanelExpanded?"block":"none"};border-top:1px solid var(--border);padding:10px 12px">
        ${profiles.map(p=>{
          const ok=(p.subjects?.length>0||p.subject)&&(p.emailBodies?.length>0||p.body);
          const icon=p.icon||"🎯";
          const cats=(p.categories||[]).slice(0,2).join(", ")||"Todas";
          return`<div style="display:flex;align-items:center;gap:7px;padding:5px 0;border-bottom:1px solid var(--border);font-size:11px">
            <span>${esc(icon)}</span>
            <div style="flex:1;min-width:0"><div style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.name)}</div><div style="color:var(--t3)">${esc(cats)}</div></div>
            <i class="ti ${ok?"ti-check":"ti-alert-triangle"}" style="color:${ok?"var(--green)":"var(--amber)"};font-size:13px"></i>
          </div>`;
        }).join("")}
        <button class="btn btn-secondary btn-sm w100" style="margin-top:8px" onclick="closeAutoModal();sv('profile');setTimeout(()=>{switchProfileTab('profiles');setTimeout(()=>openProfileEditor('${profiles[0]?.id||""}'),200)},100)"><i class="ti ti-edit"></i> Editar Perfil</button>
      </div>
    </div>`;
}

function _toggleAutoPanel(){
  _autoPanelExpanded=!_autoPanelExpanded;
  const det=g("#auto-panel-detail");const chev=g("#auto-panel-chevron");
  if(det)det.style.display=_autoPanelExpanded?"block":"none";
  if(chev){chev.classList.toggle("ti-chevron-down",!_autoPanelExpanded);chev.classList.toggle("ti-chevron-up",_autoPanelExpanded);}
}


function buildAutoDocSlots(){
  // Inicializa com o resume padrão se ainda não selecionado
  if(autoResIdx===null&&activeResIdx!==null) autoResIdx=activeResIdx;
  if(autoCovIdx===null&&activeCovIdx!==null) autoCovIdx=activeCovIdx;
  const res=DOCS.filter(c=>(c.cvType||"resume")==="resume");const cov=DOCS.filter(c=>c.cvType==="cover");
  const mk=(arr,type,curIdx,elId)=>{const el=g(elId);if(!el)return;if(!arr.length){el.innerHTML=`<div style="font-size:12px;color:var(--t3);padding:6px 0">Nenhum ${type==="resume"?"resume":"cover letter"}. <span style="color:var(--blue);cursor:pointer;font-weight:600" onclick="sv('profile')">Adicionar →</span></div>`;return;}el.innerHTML=[`<label class="cv-slot${curIdx===null?" sel":""}"><input type="radio" name="a${type}" value="none" ${curIdx===null?"checked":""} style="accent-color:var(--purple)"> Não enviar</label>`,...arr.map(c=>`<label class="cv-slot${curIdx===c.idx?" sel":""}"><input type="radio" name="a${type}" value="${c.idx}" ${curIdx===c.idx?"checked":""} style="accent-color:var(--purple)"><i class="ti ti-${type==="resume"?"file-type-pdf":"file-description"}" style="color:${type==="resume"?"var(--red)":"var(--purple)"}"></i><span style="flex:1;font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.name)}</span></label>`)].join("");el.querySelectorAll(`input[name='a${type}']`).forEach(r=>r.addEventListener("change",()=>{el.querySelectorAll(".cv-slot").forEach(s=>s.classList.remove("sel"));r.closest(".cv-slot")?.classList.add("sel");if(type==="resume"){autoResIdx=r.value==="none"?null:parseInt(r.value,10);}else{autoCovIdx=r.value==="none"?null:parseInt(r.value,10);}}));};
  mk(res,"resume",activeResIdx,"#af-res-slots");mk(cov,"cover",activeCovIdx,"#af-cov-slots");
}

// ── Planilhas DINÂMICAS: injeta as extras publicadas (ex.: H-2A, Julho) nos
// seletores Manual e Automático, mantendo as fixas. Faz QUALQUER planilha nova
// aparecer sozinha — basta publicar/upar. selectSource já funciona
// genérico com qualquer chave.
// v90 (reestruturação parte 3): mapa chave→nome/emoji de TODAS as planilhas
// (alimentado pelo /api/sheets-list) — o contador de vagas usa isso pra
// mostrar o nome CERTO da planilha ativa (antes era um ternário fixo que
// mostrava "Jul 2025" pra qualquer planilha nova/H-2A/histórica).
let _sheetNameMap={};
// v968: card "H-2A atualizada em" — o usuário vê que a planilha é viva (robô renova a cada 14 dias).
function _h2aDia(v){try{return new Date(v).toLocaleDateString('pt-BR');}catch(e){return'';}}
function renderH2aUpdCard(){
  const el=g("#h2a-upd-card");if(!el)return;
  if(typeof tab==='undefined'||tab!=='h2a-jun2026'){el.style.display="none";el.style.minHeight="";el.innerHTML="";return;}
  const i=window._h2aInfo;
  // Ainda não carregou (ou a lista falhou): não afirma nada, mas RESERVA o espaço do cartão —
  // antes ele aparecia depois e empurrava a lista, e o clique caía na vaga errada.
  if(i===undefined){el.style.display="block";el.style.minHeight="64px";el.innerHTML="";return;}
  el.style.minHeight="64px";
  el.style.display="block";
  if(!i||!i.atualizadoEm){el.innerHTML=`<div style="display:flex;gap:10px;align-items:center;padding:11px 14px;border-radius:14px;background:rgba(16,185,129,.1);border:1.5px solid rgba(16,185,129,.3);font-size:12.5px;color:var(--text)"><i class="ti ti-plant-2" style="font-size:20px;color:#059669"></i><span>${esc(t('h2u_never'))}</span></div>`;return;}
  const dia=_h2aDia(i.atualizadoEm);
  const rec=i.maisRecente?new Date(i.maisRecente+'T12:00:00').toLocaleDateString('pt-BR'):'';
  const sub=t('h2u_s').replace('{a}',(i.novas||0).toLocaleString('pt-BR')).replace('{r}',rec||'—');
  el.innerHTML=`<div style="display:flex;gap:10px;align-items:center;padding:11px 14px;border-radius:14px;background:rgba(16,185,129,.1);border:1.5px solid rgba(16,185,129,.35)"><i class="ti ti-refresh" style="font-size:22px;color:#059669;flex-shrink:0"></i><div style="min-width:0"><div style="font-size:13.5px;font-weight:800;color:#047857">${esc(t('h2u_t').replace('{d}',dia))}</div><div style="font-size:12px;color:var(--text);margin-top:1px">${esc(sub)}</div>${i.proxima?`<div style="font-size:11px;opacity:.75;margin-top:2px">${esc(t('h2u_next').replace('{d}',_h2aDia(i.proxima)))}</div>`:''}</div></div>`;
}
// v-listas (dono, 07/11/2026): TODA lista aparece com o mesmo padrão — ícone, "Lista <mês> <ano>" e quando as vagas começam.
// Janeiro → abril, Julho → outubro, H-2A → ano todo. Deriva do nome/visto que o servidor manda (planilhas novas entram sozinhas).
function _listaInfo(key,name,visa){
  const n=String(name||key||''),k=String(key||''),ano=(n.match(/20\d\d/)||k.match(/20\d\d/)||[''])[0];
  if(visa==='H-2A'||/^h2a/i.test(k)){const extra=/^h2a-jun2026$|^h2ajun2026$/i.test(k)?'':(ano?' '+ano:'');return{ic:'🌾',cls:'sl-h2a',cor:'#10b981',titulo:'Lista H-2A · Agricultura'+extra,sub:'Contratam o ano todo'};}
  if(/jan/i.test(n)||/^jan/i.test(k))return{ic:'🌱',cls:'sl-jan',cor:'#f59e0b',titulo:'Lista Janeiro'+(ano?' '+ano:''),sub:'Vagas começam em abril'};
  if(/jul/i.test(n)||/^jul/i.test(k))return{ic:'🍂',cls:'sl-jul',cor:'#3b82f6',titulo:'Lista Julho'+(ano?' '+ano:''),sub:'Vagas começam em outubro'};
  return{ic:'📋',cls:'',cor:'#64748b',titulo:n,sub:visa||''};
}
function _sheetLabelFor(key){
  const m=_sheetNameMap[key];
  const i=_listaInfo(key,m&&m.name,m&&m.visa);
  return `${i.ic} ${i.titulo}`;
}
async function loadDynamicSheets(){
  try{
    const r=await fetch('/api/sheets-list',{credentials:'include'});
    const d=await r.json();
    if(!d.ok||!Array.isArray(d.sheets))return;
    d.sheets.forEach(s=>{_sheetNameMap[s.key]={name:s.name,emoji:s.emoji,visa:s.visa};});
    // v-home: total de vagas disponíveis pro card de stats (soma de todas as planilhas)
    window._sheetsTotalCount=d.sheets.reduce((a,s)=>a+(s.count||0),0);
    const sjEl=document.getElementById('home-stat-jobs');
    if(sjEl)sjEl.textContent=window._sheetsTotalCount.toLocaleString('pt-BR');
    // Contagem PESSOAL nos botões fixos do Automático (jan/jul/h2a):
    // mostra o que AINDA dá pra enviar (desconta o que o usuário já enviou),
    // em vez do total bruto da planilha que confundia ("já enviei 2.200, por
    // que ainda aparece tudo?").
    const _srcCntHtml=(s)=>{
      if(typeof s.available!=='number') return (s.count||0).toLocaleString('pt-BR')+' vagas';
      // v94: "0 disponíveis" em verde era sinal trocado. Dois casos distintos:
      // planilha SEM contatos ainda (governo não liberou) → âmbar honesto;
      // usuário já enviou pra todas → verde de conquista.
      // v180: o servidor agora declara esse estado (emEnriquecimento) e o texto
      // diz o que acontece em seguida — o robô completa sozinho, ninguém
      // precisa fazer nada.
      if(s.available===0){
        if(s.emEnriquecimento||(s.withEmail||0)===0) return `<span style="color:#d97706;font-weight:700">⏳ em preparação</span><br><span style="font-size:9.5px;opacity:.75">${(s.count||0).toLocaleString('pt-BR')} vagas — o governo ainda não publicou os e-mails de contato; o robô completa sozinho</span>`;
        if(s.sent>0) return `<span style="color:var(--green);font-weight:700">✅ você já enviou pra todas!</span><br><span style="font-size:9.5px;opacity:.75">${s.sent.toLocaleString('pt-BR')} enviadas de ${(s.count||0).toLocaleString('pt-BR')}</span>`;
      }
      // Mesmo número da lista: restantes = total − empregadores já contatados (as vagas sem e-mail ficam no FIM da lista, com aviso).
      const _rest=(s.restantes!=null?s.restantes:s.available);
      const disp=`<strong style="color:var(--green)">${_rest.toLocaleString('pt-BR')}</strong> na lista`;
      const _sem=(s.semEmail>0)?` · ${s.semEmail.toLocaleString('pt-BR')} sem e-mail (no fim)`:'';
      return s.sent>0 ? `${disp}<br><span title="Conta também as outras vagas dos empregadores que você já contatou — por isso pode ser maior que o número de envios" style="font-size:9.5px;opacity:.75">✅ ${s.sent.toLocaleString('pt-BR')} já contatadas · ${(s.count||0).toLocaleString('pt-BR')} no total${_sem}</span>` : `${disp}${_sem?`<br><span style="font-size:9.5px;opacity:.75">${(s.count||0).toLocaleString('pt-BR')} no total${_sem}</span>`:''}`;
    };
    d.sheets.forEach(s=>{
      const id=s.key==='jan2026'?'src-jan-cnt':s.key==='jul2025'?'src-jul-cnt':s.key==='h2a-jun2026'?'src-h2a-cnt':null;
      if(id){const el=document.getElementById(id);if(el)el.innerHTML=_srcCntHtml(s)+(s.key==='h2a-jun2026'&&s.h2aInfo&&s.h2aInfo.atualizadoEm?`<br><span style="font-size:9.5px;opacity:.75">🔄 ${esc(t('h2u_short').replace('{d}',_h2aDia(s.h2aInfo.atualizadoEm)))}</span>`:'');}
      const _sc=s.key==='jan2026'?'sc-jan':s.key==='jul2025'?'sc-jul':s.key==='h2a-jun2026'?'sc-h2a':null;
      if(_sc){const e2=document.getElementById(_sc);if(e2)e2.textContent=(s.count||0).toLocaleString('pt-BR');}
      if(s.key==='h2a-jun2026'){window._h2aInfo=s.h2aInfo||null;renderH2aUpdCard();}
    });
    // injeta só planilhas que NÃO estão fixas no HTML (jan2026/jul2025/h2a-jun2026 já existem)
    const extras=d.sheets.filter(s=>!['jan2026','jul2025','h2a-jun2026'].includes(s.key));
    if(!extras.length)return;
    // AUTO — #source-btns
    const sb=document.getElementById('source-btns');
    if(sb){
      extras.forEach(s=>{
        if(sb.querySelector(`[data-src="${s.key}"]`))return;
        const li=_listaInfo(s.key,s.name,s.visa);
        const btn=document.createElement('button');
        btn.className='source-btn'; btn.dataset.src=s.key;
        btn.setAttribute('onclick',`selectSource('${s.key}')`);
        btn.innerHTML=`<div class="source-btn-icon">${esc(li.ic)}</div>`+
          `<div class="source-btn-label"><strong>${esc(li.titulo)}</strong></div>`+
          `<div class="source-btn-sub">${esc(li.sub)}</div>`+
          `<div class="source-btn-count">${_srcCntHtml(s)}</div>`;
        sb.appendChild(btn);
      });
    }
    // MANUAL — aba principal (.stabs, onde o usuário navega vagas de verdade).
    const stabsRow=document.getElementById('stabs-row');
    if(stabsRow){
      extras.forEach(s=>{
        if(document.getElementById('stab-'+s.key))return; // já existe (evita duplicar)
        const li=_listaInfo(s.key,s.name,s.visa);
        const btn=document.createElement('button');
        btn.className='stab sl '+li.cls; btn.id='stab-'+s.key;
        if(!li.cls)btn.style.setProperty('--slc',li.cor);
        btn.setAttribute('onclick',`setTab('${s.key}')`);
        btn.innerHTML=`<span class="sl-ic">${esc(li.ic)}</span><span class="sl-tx"><strong>${esc(li.titulo)}</strong><small>${esc(li.sub)}</small></span><span class="stab-cnt">${(s.count||0).toLocaleString('pt-BR')}</span>`;
        stabsRow.appendChild(btn);
      });
    }
    // v51 (dono, 25/07): a H-2B mais NOVA (d.sheets[0].latest, decidido pelo
    // servidor) vai pra PRIMEIRA posição (esquerda) e ganha o selo MAIS NOVA
    // em todos os seletores. Quando a lista de janeiro sair, migra sozinho.
    // v94 + v180: se a planilha AINDA não tem nenhum contato (recém-saída do
    // governo, "Pending Processing" — 0 e-mails), recomendá-la engana o
    // usuário: o robô iniciado nela não envia NADA. Quem decide isso agora é o
    // SERVIDOR — `latest` só vem em planilha com contato de verdade, e a que
    // ainda está sendo preenchida vem marcada `emEnriquecimento` (selo honesto
    // "⏳ EM BREVE", sem roubar a 1ª posição e sem sumir da tela). Quando os
    // contatos saírem, o "⭐ MAIS NOVA" e a posição voltam sozinhos.
    const _selos=(key,cls,primeiro)=>{
      const bAuto=document.querySelector(`#source-btns [data-src="${key}"]`);
      const stab=document.getElementById('stab-'+key)||document.querySelector(`#stabs-row [data-src="${key}"]`);
      const _mkFirst=(el)=>{if(!primeiro||!el||!el.parentElement)return;if(el.parentElement.firstElementChild!==el)el.parentElement.insertBefore(el,el.parentElement.firstElementChild);};
      if(bAuto){bAuto.classList.add(cls);_mkFirst(bAuto);}
      if(stab){stab.classList.add(cls);_mkFirst(stab);}
    };
    (d.sheets||[]).filter(s2=>s2.emEnriquecimento).forEach(s2=>_selos(s2.key,'sheet-soon',false));
    const latest=(d.sheets||[]).find(s2=>s2.latest);
    // v181: a planilha recomendada (com contato de verdade) vira o destino do
    // botão "ver outra planilha" da lista vazia — nunca mandar o usuário pra
    // uma planilha que também não dá pra se candidatar.
    window._sheetLatestKey=latest?latest.key:null;
    if(latest)_selos(latest.key,'sheet-latest',true);

  }catch(e){
    console.warn('[sheets-list]',e.message);
    // v117 (incidente real, print de usuário 02/08: "não aparece a aba de
    // inverno 2026 no automático"): se o fetch falha (ex.: app aberto no
    // exato momento de um deploy/restart do servidor), a planilha dinâmica
    // sumia do grid e os contadores ficavam em "–" até reabrir o modal.
    // Agora re-tenta sozinho com recuo (8s, 16s... até 5x) — a aba volta
    // assim que o servidor responder, sem o usuário fazer nada.
    window._ldsRetry=(window._ldsRetry||0)+1;
    if(window._ldsRetry<=5)setTimeout(()=>{try{loadDynamicSheets();}catch(_e){}},8000*window._ldsRetry);
  }
}

function selectSource(src){
  autoSelectedSrc=src;
  // v173: filtros por planilha (VF) — carrega o que a pessoa tinha nesta fonte
  vfLoad("auto");vfRenderChips("auto");
  Promise.resolve(_ensureCatLabels()).then(()=>vfRenderChips("auto"));
  document.querySelectorAll(".source-btn").forEach(b=>b.classList.toggle("sel",b.dataset.src===src));
  unlockWizardStep(2);
  vfAutoCount();
  unlockWizardStep(25);
  // v19: a fonte define o tipo de visto — re-renderiza o Passo 3 pra
  // pré-selecionar o perfil do tipo certo (H-2A ↔ H-2B)
  renderAutoProfileCards();
}

function unlockWizardStep(n){
  const ws=g("#ws-"+n);if(ws)ws.classList.remove("locked");
  const wn=g("#ws-n-"+n);if(wn){wn.className="wizard-step-n active";}
}

// useMyTpl definida acima


// ⏱️ v197 LOTE 15 — O INTERVALO DO ROBÔ NUMA CONSTANTE SÓ.
// O motor real é o `calcSmartInterval` (mod-engine-core.js): 6,5 a 7,5
// minutos com jitter, média 7 — subiu pra ~7min no v118 por ordem do dono
// ("gente demais batendo nas mesmas empresas"). A tela continuava dizendo
// "5–6 min" em 5 lugares e, pior, CALCULAVA a previsão de término com 5,5
// min por envio: ~27% otimista, num número que a pessoa usa pra se
// planejar. Mexeu no motor, mexe aqui — e em lugar nenhum mais.
const AUTO_INT_MIN=6.5, AUTO_INT_MAX=7.5, AUTO_INT_AVG=7;
const AUTO_INT_LBL=`${AUTO_INT_MIN.toString().replace(".",",")}–${AUTO_INT_MAX.toString().replace(".",",")} min`;

// ── recalcInterval: previsão com o intervalo REAL do motor (~7min) ──────
function recalcInterval(){
  // 🎯 v172b (ordem do dono, 12/09/2026): admin não é mais "sem limite" —
  // 450/dia por e-mail conectado, com o padrão de intervalo em 5min (300s).
  // U.autoLimit já vem do servidor somando 450 por sender (getAutoLimit).
  const autoLimit=U.isAdmin?(U.autoLimit||450):(U.autoLimit??0);
  const el=g("#interval-main"),sub=g("#interval-sub");
  if(U.isAdmin){
    const extraSenders=(U.senderEmails||[]).filter(s=>s&&s.active!==false&&!s.tokenExpired&&!s.blocked).length;
    const activeSenders=Math.min(6,Math.max(1,1+extraSenders));
    const baseSecs=U.adminSettings?.intervalSecs||300;
    const secs=Math.round(baseSecs/activeSenders);
    const mins=Math.floor(secs/60);const secsR=secs%60;
    const intLbl=mins>0?(secsR>0?`${mins}min ${secsR}s`:`${mins}min`):`${secs}s`;
    if(el)el.textContent=`⚡ Admin: 1 e-mail a cada ${intLbl}${activeSenders>1?` (${activeSenders} Gmails revezando)`:""} (configurável)`;
    if(sub)sub.textContent=`Seu limite: ${autoLimit} e-mails/dia (450 por Gmail conectado). Configure o intervalo na aba Admin do Perfil.`;
  } else {
    // Cada Gmail extra conectado (e com token válido) divide o intervalo pela
    // metade — o robô revezar entre as contas, então o ritmo GERAL acelera
    // sem aumentar o risco de bloqueio de nenhuma conta individual (cada
    // conta continua recebendo 1 e-mail a cada ~7min, só que são 2 contas).
    const extraSenders=(U.senderEmails||[]).filter(s=>s&&s.active!==false&&!s.tokenExpired&&!s.blocked).length;
    const activeSenders=Math.min(3,Math.max(1,1+extraSenders));
    const avgMin=AUTO_INT_AVG/activeSenders;
    const totalMin=Math.round(autoLimit*avgMin);
    const h=Math.floor(totalMin/60),m=totalMin%60;
    const dur=h>0?(m>0?`${h}h ${m}min`:`${h}h`):`${m}min`;
    if(el)el.textContent=activeSenders>1?`⏱️ 1 e-mail a cada ${(AUTO_INT_MIN/activeSenders).toFixed(1)}–${(AUTO_INT_MAX/activeSenders).toFixed(1)} minutos (${activeSenders} Gmails revezando)`:`⏱️ 1 e-mail a cada ${AUTO_INT_LBL}`;
    if(sub)sub.textContent=`Seu limite: ${autoLimit} e-mails/dia → ~${dur} por dia para concluir`;
  }
}

// ══════════════════════════════════════════════════════
//  MODAL PRÉ-INÍCIO
// ══════════════════════════════════════════════════════
function openPreflightModal(){
  // 🔒 v172 (ORDEM DO DONO, 11/09/2026): "o site vai ser só pra pessoas
  // pagantes usarem" — checagem client-side ANTES do preflight (o servidor
  // recusa de qualquer forma em /api/auto/start, isto é só pra não fazer a
  // pessoa preencher o wizard inteiro pra descobrir na hora H que não pode).
  if(!U.isAdmin&&(U.autoLimit||0)<=0){
    toast("⚠️ Você precisa de um plano com envio automático (Turbo ou Máximo) pra usar o robô.","r",7000);
    sv("plans");return;
  }
  if(!U.gmailConnected){
    toast("⚠️ Conecte seu Gmail antes de ligar o envio automático.","r",7000);
    connectGmailForSending("auto");return;
  }
  if(!autoSelectedSrc){toast("Escolha a fonte das vagas! (Passo 1)","r");g("#ws-1")?.scrollIntoView({behavior:"smooth"});return;}
  const activeProfiles=(UPROFILES.length?UPROFILES:U.profiles||[]).filter(p=>p.active!==false);
  if(!activeProfiles.length){toast("Crie pelo menos 1 perfil ativo antes de iniciar!","r");sv('profile');return;}

  const autoLimit=U.autoLimit??0;
  const limit=10000;
  const daysNeeded=Math.ceil(limit/autoLimit);
  // Gmails extras conectados dividem o intervalo (o robô reveza entre contas) —
  // mesma lógica do backend (mod-engine-core.js: createCalcSmartInterval).
  const _extraSenders=(U.senderEmails||[]).filter(s=>s&&s.active!==false&&!s.tokenExpired&&!s.blocked).length;
  const _activeSenders=Math.min(3,Math.max(1,1+_extraSenders));
  const avgMinPf=AUTO_INT_AVG/_activeSenders;
  const minPerDay=Math.round(autoLimit*avgMinPf);
  const hpd=Math.floor(minPerDay/60),mpd=minPerDay%60;
  const durPerDay=hpd>0?(mpd>0?`${hpd}h${mpd}min`:`${hpd}h`):`${mpd}min`;
  const intervalLbl=_activeSenders>1?`${(AUTO_INT_MIN/_activeSenders).toFixed(1)}–${(AUTO_INT_MAX/_activeSenders).toFixed(1)} min`:AUTO_INT_LBL;

  // v173: contagem EXATA da fila (a mesma do Passo 2 — /api/vagas/filtros com
  // todos os filtros e já sem as vagas enviadas/na fila)
  const _pfN=VF.fac.auto?VF.fac.auto.total:null;
  g("#pf-count").textContent=(_pfN!=null&&isFinite(_pfN))?_pfN.toLocaleString("pt-BR"):"–";
  g("#pf-duration").textContent=durPerDay;
  if(g("#pf-interval"))g("#pf-interval").textContent=intervalLbl;
  g("#pf-subtitle").textContent=`${autoLimit} e-mails/dia • intervalo ${intervalLbl}${_activeSenders>1?` (${_activeSenders} Gmails revezando)`:""} • servidor sempre ligado`;

  // Aviso Gmail com os números REAIS do usuário (limite oficial do Google:
  // 500 e-mails por janela móvel de 24h por conta; exceder repetido pode
  // travar a conta por até 24h — support.google.com/mail/answer/22839)
  const _gw=g("#pf-gmail-warning");
  if(_gw){
    const _perGmail=Math.ceil(autoLimit/_activeSenders);
    _gw.innerHTML=`<strong>⚠️ Limite do Google:</strong> cada Gmail aceita até <strong>500 e-mails por janela de 24h</strong> — insistir acima disso pode travar a conta por 1 dia. Seu automático envia até <strong>${autoLimit}/dia</strong>${_activeSenders>1?` revezando entre <strong>${_activeSenders} Gmails</strong> (~${_perGmail} por conta)`:""}, dentro do limite. Só lembre: envios manuais do mesmo Gmail contam nessa mesma janela.`;
  }

  // Pre-fill horário
  const sh=g("#af-start-h")?.value||"8";
  const eh=g("#af-end-h")?.value||"20";
  if(g("#pf-sh"))g("#pf-sh").value=sh;
  if(g("#pf-eh"))g("#pf-eh").value=eh;


  // REESTRUTURADO: mostra o perfil/currículo ESCOLHIDO no Passo 3
  const profilesList=g("#pf-profiles-list");
  if(profilesList){
    const selP=activeProfiles.find(p=>p.id===autoSelectedProfileId)||activeProfiles.find(p=>p.isFavorite)||activeProfiles[0];
    if(!selP){
      profilesList.innerHTML=`<div style="color:var(--red);font-weight:700;font-size:12px">⚠️ Nenhum perfil ativo! Crie um perfil na aba Perfis.</div>`;
    }else{
      autoSelectedProfileId=selP.id;
      const nSubj=(selP.subjects||[selP.subject]).filter(Boolean).length;
      const nBody=(selP.emailBodies||[selP.body]).filter(Boolean).length;
      const pdf=selP.pdfName?esc(selP.pdfName):(selP.resumeIdx!=null?"currículo vinculado":`<span style="color:var(--red)">⚠️ sem currículo</span>`);
      profilesList.innerHTML=`<div style="display:flex;align-items:center;gap:10px;background:#fff;border:1.5px solid #bfdbfe;border-radius:10px;padding:10px 12px">
        <span style="font-size:22px">${esc(selP.icon||"🎯")}</span>
        <div style="flex:1;min-width:0">
          <div style="font-size:13px;font-weight:800;color:#1e3a8a">${esc(selP.name)}${selP.isFavorite?" ⭐":""}</div>
          <div style="font-size:11px;color:#374151;margin-top:1px">📄 ${pdf} · ${nSubj} assunto(s) · ${nBody} corpo(s)</div>
        </div>
        <button onclick="closePreflight()" style="background:none;border:1px solid #bfdbfe;border-radius:8px;color:#1e40af;font-size:10px;font-weight:700;padding:4px 8px;cursor:pointer;font-family:inherit">Trocar</button>
      </div>`;
    }
  }

  // Reset para "agora"
  const radNow=document.querySelector('input[name="pf-when"][value="now"]');
  if(radNow){radNow.checked=true;}
  g("#pf-sched-box").style.display="none";
  pfUpdatePreview();
  g("#pf-overlay").classList.remove("gone");
}

function closePreflight(){g("#pf-overlay").classList.add("gone");}

function pfToggleWhen(){
  const val=document.querySelector('input[name="pf-when"]:checked')?.value||"now";
  g("#pf-sched-box").style.display=val==="schedule"?"block":"none";
  // Visual feedback on labels
  const nowLbl=g("#pf-opt-now");const schedLbl=g("#pf-opt-sched");
  if(nowLbl){nowLbl.style.background=val==="now"?"var(--greenl)":"var(--sf2)";nowLbl.style.borderColor=val==="now"?"var(--green)":"var(--border2)";nowLbl.style.borderWidth=val==="now"?"2px":"1.5px";}
  if(schedLbl){schedLbl.style.background=val==="schedule"?"var(--bluel)":"var(--sf2)";schedLbl.style.borderColor=val==="schedule"?"var(--blue)":"var(--border2)";schedLbl.style.borderWidth=val==="schedule"?"2px":"1.5px";}
  pfUpdatePreview();
}

function pfUpdatePreview(){
  const el=g("#pf-preview");if(!el)return;
  const val=document.querySelector('input[name="pf-when"]:checked')?.value||"now";
  if(val==="now"){el.textContent="🟢 Inicia agora e envia sem parar. Reseta à meia-noite e continua automaticamente.";el.style.color="var(--green)";return;}
  const sh=parseInt(g("#pf-sh")?.value||8,10);
  const eh=parseInt(g("#pf-eh")?.value||20,10);
  const nowH=new Date().getHours();
  const nowM=new Date().getMinutes();
  if(nowH>=sh&&nowH<eh){
    el.textContent="✅ Dentro da janela — começa imediatamente";el.style.color="var(--green)";
  }else if(nowH<sh){
    const diffM=(sh-nowH)*60-nowM;
    const h=Math.floor(diffM/60),m=diffM%60;
    el.textContent=`⏰ Começa em ~${h>0?h+"h ":""}${m}min (às ${String(sh).padStart(2,"0")}:00)`;el.style.color="var(--amber)";
  }else{
    el.textContent=`⏰ Fora do horário — começa amanhã às ${String(sh).padStart(2,"0")}:00`;el.style.color="var(--amber)";
  }
}

async function confirmStartAuto(){
  const val=document.querySelector('input[name="pf-when"]:checked')?.value||"now";
  let startH,endH;
  if(val==="schedule"){
    startH=parseInt(g("#pf-sh")?.value||8,10);
    endH=parseInt(g("#pf-eh")?.value||20,10);
    if(g("#af-start-h"))g("#af-start-h").value=String(startH);
    if(g("#af-end-h"))g("#af-end-h").value=String(endH);
    closePreflight();
    await startAuto(startH,endH,"schedule");
  }else{
    // MODO AGORA: sem janela de horário — envia 24/7, reseta à meia-noite
    startH=0; endH=24; // irrelevante no modo now, mas enviamos valores neutros
    closePreflight();
    await startAuto(startH,endH,"now");
  }
}

// ══════════════════════════════════════════════════════
//  START AUTO — v12
//  Envia case numbers ao servidor → servidor busca emails
//  Isso evita falha do DOL API no browser (CORS/rate limit)
// ══════════════════════════════════════════════════════
async function startAuto(overrideStartH, overrideEndH, _mode="now"){
  if(!autoSelectedSrc){toast("Escolha a fonte das vagas! (Passo 1)","r");g("#ws-1")?.scrollIntoView({behavior:"smooth"});return;}
  const activeProfiles=(UPROFILES.length?UPROFILES:U.profiles||[]).filter(p=>p.active!==false);
  if(!activeProfiles.length){toast("Crie pelo menos 1 perfil ativo antes de iniciar!","r");return;}

  // ── VALIDAÇÃO: WhatsApp obrigatório para automático ──────────────
  // 🚨 v237 (achado de auditoria — Baixa): era <8 dígitos — mais frouxo que
  // o cadastro (#ag-s-whats exige <10, "com DDD, só números"). Um número
  // salvo por AQUI ou pelo card wppRequiredSave (que tinha o MESMO <8)
  // passava sem DDD e nunca funcionava de verdade pro empregador chamar —
  // justamente o motivo do WhatsApp ser obrigatório. Mesma régua nos 3
  // lugares agora.
  const _wppRaw=U.whatsapp||CFG?.phone||"";
  const _wppNum=_wppRaw.replace(/\D/g,"");
  if(!_wppNum||_wppNum.length<10){
    toast("📱 WhatsApp obrigatório para usar o automático","r");
    setTimeout(()=>{
      if(confirm("⚠️ Cadastre seu WhatsApp antes de usar o Envio Automático.\n\nIsso permite que as empresas americanas entrem em contato com você diretamente.\n\nDeseja cadastrar agora?")){
        if(typeof closeAutoModal==="function")closeAutoModal();
        sv("profile");
        setTimeout(()=>{if(typeof switchProfileTab==="function")switchProfileTab("me");},300);
      }
    },200);
    return;
  }
  const nowH=new Date().getHours();
  const limit=10000;
  // startH/endH: vindos do modal preflight ou do wizard
  const startH=overrideStartH!==undefined?overrideStartH:parseInt(g("#af-start-h")?.value||8,10);
  const endH  =overrideEndH  !==undefined?overrideEndH  :parseInt(g("#af-end-h")?.value||20,10);
  const btn=g("#auto-start-btn");
  btn.disabled=true;
  btn.innerHTML='<span class="spin spin-sm"></span><span>Carregando vagas...</span>';
  try{
    btn.innerHTML='<span class="spin spin-sm"></span><span>Buscando vagas...</span>';
    const allCases=[];const caseMeta={};
    let sk=0;const pageSize=50;
    while(allCases.length<limit){
      // v173: os MESMOS filtros do Passo 2 (VF), pelo mesmo motor da contagem
      const p=vfParams("auto");p.set("sheet",autoSelectedSrc);p.set("skip",String(sk));p.set("top",String(Math.min(pageSize,limit-allCases.length)));p.set("hideSent","1");
      const r=await fetch("/api/sheet-meta?"+p,{credentials:"include"});
      const d=await r.json();
      if(!d.jobs?.length)break;
      d.jobs.forEach(j=>{allCases.push(j.id);caseMeta[j.id]={
        company:j.company,state:j.state,category:j.category||"other",
        // v13: campos extras para snapshot completo
        title:j.title||j.occupation||"",
        city:j.city||"",
        wage:j.wage||"",
        visa:j.visa||(j.jobType==="agricultural"?"H-2A":j.jobType==="non-agricultural"?"H-2B":""),
        start:j.start||"",
        end:j.end||"",
        workers:j.workers||null,
        desc:(j.desc||"").slice(0,300),
        caseNum:j.id
      };});
      sk+=d.jobs.length;
      if(d.jobs.length<pageSize)break;
      btn.innerHTML=`<span class="spin spin-sm"></span><span>${allCases.length} vagas encontradas...</span>`;
    }
    if(!allCases.length){
      toast("Nenhuma vaga encontrada com esses filtros.","r");
      btn.disabled=false;btn.innerHTML='<i class="ti ti-rocket" style="font-size:22px"></i><span>🤖 Começar Envio Automático</span>';
      return;
    }

    btn.innerHTML=`<span class="spin spin-sm"></span><span>Iniciando envio de ${allCases.length} vagas...</span>`;
    // v15-FIX: Determina resumeIdx/coverIdx com fallback inteligente
    // Prioridade: autoResIdx (escolha explícita no painel auto) →
    //             activeResIdx (currículo "padrão") →
    //             resumeIdx do primeiro perfil ativo →
    //             primeiro PDF em DOCS
    // REESTRUTURADO: o perfil escolhido no Passo 3 tem prioridade máxima
    const _selAutoProfile=activeProfiles.find(p=>p.id===autoSelectedProfileId)||null;
    let _resumeIdx = (_selAutoProfile&&_selAutoProfile.resumeIdx!=null) ? _selAutoProfile.resumeIdx
                   : (autoResIdx !== null && autoResIdx !== undefined) ? autoResIdx
                   : (activeResIdx !== null && activeResIdx !== undefined) ? activeResIdx
                   : null;
    // v20 (reclamação real, 07/2026): se o usuário escolheu um perfil no
    // Passo 3, a cover DELE manda SEMPRE — coverIdx null é "Nenhuma" (escolha
    // explícita), não "pegue qualquer uma". Sem perfil escolhido, só entra
    // cover escolhida explicitamente no painel — nunca a de outro perfil.
    let _coverIdx  = _selAutoProfile ? (_selAutoProfile.coverIdx!=null?_selAutoProfile.coverIdx:null)
                   : (autoCovIdx !== null && autoCovIdx !== undefined) ? autoCovIdx
                   : (activeCovIdx !== null && activeCovIdx !== undefined) ? activeCovIdx
                   : null;
    // Fallback: pega resumeIdx de algum perfil ativo
    if (_resumeIdx == null) {
      const prfWithCv = activeProfiles.find(pr => pr.resumeIdx != null);
      if (prfWithCv) _resumeIdx = prfWithCv.resumeIdx;
    }
    // Fallback final: primeiro PDF tipo "resume" em DOCS
    if (_resumeIdx == null && typeof DOCS !== "undefined" && Array.isArray(DOCS)) {
      const firstRes = DOCS.find(d => (d.cvType||"resume") === "resume");
      if (firstRes) _resumeIdx = firstRes.idx;
    }

    const resp=await fetch("/api/auto/start",{
      method:"POST",credentials:"include",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({
        cases:allCases,
        caseMeta,
        resumeIdx: _resumeIdx,
        coverIdx:  _coverIdx,
        source:autoSelectedSrc,
        category:VF.st.auto.categoria.join(",")||"all",
        startH,
        endH,
        mode:_mode,
        senders:getSelectedAutoSenders(),
        profileId:autoSelectedProfileId||null,
        // v173: snapshot dos filtros — o servidor usa o MESMO motor no refill (regra 13)
        filtros:vfSnapshotAuto({limit})
      })
    });
    const data=await resp.json();
    if(!data.ok){
      // v15-FIX: mensagem mais clara para erro de PDF faltando
      if (data.pdfMissing) {
        const debug = data.debug || {};
        let extraInfo = "";
        if (debug.cvsRegistered > 0 && debug.cvsOnDisk === 0) {
          extraInfo = " Seus PDFs foram registrados mas não estão no disco do servidor — faça upload novamente.";
        } else if (debug.profilesActive > 0 && debug.profilesWithResume === 0 && debug.cvsRegistered === 0) {
          extraInfo = " Vá em Perfis e vincule um PDF (currículo) ao seu perfil de currículo.";
        }
        throw new Error((data.error || "Currículo não encontrado") + extraInfo);
      }
      throw new Error(data.error||"Erro ao iniciar");
    }

    U.autoJob={active:true,status:"sending",queueSize:data.queueSize,source:autoSelectedSrc,originalCount:data.queueSize};
    // v19-FIX: robô estava marcado como "ligado" no servidor mas o timer de
    // envio tinha morrido (ex.: servidor reiniciou) — o backend detectou e
    // religou sozinho. Avisa o usuário com clareza em vez de deixar parecer
    // um início normal, e sai cedo (o fluxo de "nova fila" abaixo não se aplica).
    if(data.healed){
      _autoQueueIds=new Set();
      try{const _as=await fetch("/api/auto/status",{credentials:"include"}).then(r=>r.json());_autoQueueIds=new Set(_as.autoQueueIds||[]);}catch{}
      _syncAutoQueueVisibility();
      updateAutoDot(true);updateAutoUI();startAutoPolling();
      setTimeout(()=>{const lv=g("#auto-live-section");const wz=g("#auto-wizard");if(lv)lv.style.display="block";if(wz)wz.style.display="none";if(typeof loadAutoLogs==="function")loadAutoLogs();},100);
      toast(`🔧 Seu robô estava travado (parado sem avisar) — reiniciei ele agora. ${data.queueSize} vaga(s) na fila.`,"g");
      btn.disabled=false;
      btn.innerHTML='<i class="ti ti-rocket" style="font-size:22px"></i><span>🤖 Começar Envio Automático</span>';
      return;
    }
    if(data.skippedAlreadySent>0){
      toast(`🧹 ${data.skippedAlreadySent.toLocaleString()} vaga(s) já enviadas antes ficaram de fora — fila só com vagas novas: ${data.queueSize.toLocaleString()}`,"g");
    }
    // v23: fila tem vagas de um tipo de visto sem perfil correspondente — avisa
    if(data.visaWarning&&data.visaWarning.message){
      setTimeout(()=>toast(data.visaWarning.message,"r"),1200);
    }
    // FIX-3: popula _autoQueueIds imediatamente ao iniciar para ocultar do manual
    if(data.queueIds&&data.queueIds.length){_autoQueueIds=new Set(data.queueIds);}else{try{const _as=await fetch("/api/auto/status",{credentials:"include"}).then(r=>r.json());_autoQueueIds=new Set(_as.autoQueueIds||[]);}catch{}}
    loadEmpregadoresBloqueados(); // v27: fila nova entra no bloqueio de todas as telas
    _syncAutoQueueVisibility(); // FIX: oculta vagas do manual imediatamente
    U.autoJob={...U.autoJob,mode:_mode};
    updateAutoDot(true);updateAutoUI();startAutoPolling();
    // Fecha o wizard e abre direto o painel de monitoramento
    setTimeout(()=>{const lv=g("#auto-live-section");const wz=g("#auto-wizard");if(lv)lv.style.display="block";if(wz)wz.style.display="none";if(typeof loadAutoLogs==="function")loadAutoLogs();},100);
    const msg=_mode==="now"
      ?`🟢 Enviando agora! Contínuo até zerar a fila.`
      :(nowH>=startH&&nowH<endH
        ?`🟢 Enviando agora! Para às ${String(endH).padStart(2,"0")}:00`
        :`⏰ Aguarda ${String(startH).padStart(2,"0")}:00 para iniciar`);
    toast(`✅ ${data.queueSize} vagas na fila! ${msg}`,"g");

  }catch(e){
    toast("Erro: "+e.message,"r");
    console.error("[startAuto]",e);
  }
  btn.disabled=false;
  btn.innerHTML='<i class="ti ti-rocket" style="font-size:22px"></i><span>🤖 Começar Envio Automático</span>';
}

// 🚨 v227 (achado de auditoria, 20/09/2026): as 3 funções não olhavam a
// resposta do servidor — um 401 (sessão caiu) ou 404 (job já não existe
// mais, ex.: outra aba já parou) ainda assim marcava "Pausado"/"Retomado"
// na tela e mudava U.autoJob local, mentindo pro usuário sobre o estado
// real do robô. Agora só aplica a mudança otimista quando d.ok===true.
async function pauseAuto(){try{const r=await fetch("/api/auto/pause",{method:"POST",credentials:"include"});const d=await jsonSafe(r);if(!d.ok)throw new Error(d.error||"Não foi possível pausar.");U.autoJob={...U.autoJob,active:false,status:"paused"};updateAutoUI();toast("Pausado","au");}catch(e){toast(_sessionDroppedMsg(e)?"Sessão expirada — faça login novamente.":("Erro: "+(e?.message||e)),"r");}}
// Pausa por autenticação: "Retomar" com o token morto só pausava de novo no mesmo segundo — manda reconectar o Gmail cadastrado.
const _AUTH_PAUSED=["paused_auth_error","paused_token_revoked","paused_no_refresh_token"];
function _autoPrecisaReconectar(){return !!(U&&((U.autoJob&&_AUTH_PAUSED.indexOf(U.autoJob.status)>=0)||(U.gmailNeedsReconnect&&U.autoJob&&U.autoJob.status!=="finished")));}
async function resumeAuto(){if(_autoPrecisaReconectar()){connectGmailForSending("auto");return;}try{const r=await fetch("/api/auto/resume",{method:"POST",credentials:"include"});const d=await jsonSafe(r);if(!d.ok)throw new Error(d.error||"Não foi possível retomar.");U.autoJob={...U.autoJob,active:true,status:"resuming"};updateAutoUI();startAutoPolling();toast("Retomado ✓","g");}catch(e){toast(_sessionDroppedMsg(e)?"Sessão expirada — faça login novamente.":("Erro: "+(e?.message||e)),"r");}}
async function stopAuto(){
  setTimeout(async function(){await _loadSentIds();loadSheetMeta(true);},600);
if(!confirm("Parar o envio completamente?"))return;try{const r=await fetch("/api/auto/stop",{method:"POST",credentials:"include"});const d=await jsonSafe(r);if(!d.ok)throw new Error(d.error||"Não foi possível parar.");U.autoJob=null;_autoQueueIds=new Set();_syncAutoQueueVisibility();clearInterval(autoInterval);autoInterval=null;if(_autoCountdown){clearInterval(_autoCountdown);_autoCountdown=null;}updateAutoUI();updateAutoDot(false);toast("Parado","r");// v231: recarrega perfis do servidor via _refreshProfiles() — a ironia do comentário antigo ("garantir que não sumiram") era a própria causa de sumirem numa sessão caída
await _refreshProfiles();
}catch(e){toast(_sessionDroppedMsg(e)?"Sessão expirada — faça login novamente.":("Erro: "+(e?.message||e)),"r");}}

// FIX: oculta/mostra cards de vagas com base em _autoQueueIds (sincroniza UI após auto iniciar/parar)
function _syncAutoQueueVisibility(){
  try{
    // Sheet cards: vagas nas abas jan2026/jul2025
    document.querySelectorAll(".jcard[id^='jcard-s_']").forEach(card=>{
      const cn=card.id.replace("jcard-s_","").replace(/_/g,"."); // restaura pontos
      // Tenta também com underscore original (IDs com formato diferente)
      const inQ=_autoQueueIds.has(cn)||_autoQueueIds.has("s_"+cn);
      if(inQ&&card.style.display!=="none"){card.style.display="none";}
      else if(!inQ&&APPLIED.has(cn)){card.style.display="none";}
      else if(!inQ&&!APPLIED.has(cn)&&card.style.display==="none"){card.style.display="";}
    });
    // Seasonal cards
    document.querySelectorAll(".jcard[id^='jcard-']:not([id^='jcard-s_'])").forEach(card=>{
      const jid=card.id.replace("jcard-","");
      const inQ=_autoQueueIds.has(jid);
      if(inQ&&!APPLIED.has(jid)){card.style.display="none";}
      else if(!inQ&&!APPLIED.has(jid)&&card.style.display==="none"){card.style.display="";}
    });
  }catch{}
}

function startAutoPolling(){if(autoInterval)clearInterval(autoInterval);autoInterval=setInterval(pollAutoStatus,5000);}

// v19-FIX: "Envio Automático" deixou de ser uma view própria (curView="auto")
// e virou um MODAL (#auto-modal-overlay) faz tempo — mas o polling ainda
// checava curView==="auto" pra decidir se repinta a tela. Como abrir o
// automático agora chama openAutoModal() (que NUNCA seta curView="auto" —
// só empilha {modal:"auto"} no history), essa condição ficou permanentemente
// falsa. Resultado prático: o fetch a cada 5s continuava atualizando U.autoJob
// em memória (por isso "Próxima candidatura" às vezes aparecia certa quando o
// modal era reaberto), mas a TELA (banner de status, contador de enviados,
// lista de Últimos Envios) nunca repintava sozinha — parecia travado em
// "Retomando..." pra sempre até a pessoa atualizar a página manualmente.
// Fix: checar se o modal está de fato visível, não uma view que não existe mais.
function _isAutoModalOpen(){return g("#auto-modal-overlay")?.style.display==="block";}

async function pollAutoStatus(){
  if(curView!=="auto"&&!_isAutoModalOpen()&&!U.autoJob?.active)return;
  try{
    const r=await fetch("/api/auto/status",{credentials:"include"});const d=await r.json();
    // Detectar mudança de status para mostrar toast
    const _prevStatus=U.autoJob?.status;
    if(d.job)U.autoJob={...d.job};else U.autoJob=null;
    // FIX: fila zerada + ativo = concluído (server pode demorar até detectar)
    if(U.autoJob&&U.autoJob.active&&(U.autoJob.queueSize===0||U.autoJob.queueSize===null)){
      U.autoJob={...U.autoJob,status:"finished",active:false};
    }
    // Toast para status importantes que mudaram
    if(U.autoJob?.status!==_prevStatus){
      if(U.autoJob?.status==="paused_no_vip"){
        // 💳 v187: mesma fonte única dos 2 gates — nunca mandar "assinar de
        // novo" quem está esperando a confirmação de um pedido já pago.
        const _sub=_planGateSubTxt("assine um plano em Planos pra continuar.");
        toast(_sub?`⛔ Automático pausado — ${_sub}`:"⛔ Automático pausado — você precisa de um plano ativo. Assine um plano em Planos.","r",8000);
      }
      // 🔌 v195 LOTE 13: o caminho que EXISTE é o cartão Conectar meu Gmail
      // (o login do site é usuário+senha desde o v172c) — e reconectar já
      // retoma o robô sozinho, de onde parou.
      if(U.autoJob?.status==="paused_auth_error")toast("🔑 Automático pausado — abra o Envio Automático e toque em “Conectar meu Gmail”. O robô volta sozinho de onde parou.","r",9000);
      if(U.autoJob?.status==="finished"&&_prevStatus!=="finished"){const _frases=["🎉 "+t('fq1'),"🏆 "+t('fq2'),"✅ "+t('fq3')+" 🇺🇸","🚀 "+t('fq4')];toast(_frases[Math.floor(Math.random()*_frases.length)],"g");}
    }
    U.todaySentAuto=d.todayAuto||0;U.autoLimit=d.autoLimit??0;U.autoStats=d.stats||{sent:0,failed:0};
    // FIX-3: Atualiza set de vagas na fila automática para ocultar do manual
    _autoQueueIds=new Set(d.autoQueueIds||[]);
    _syncAutoQueueVisibility(); // FIX: sincroniza cards visualmente
    const _autoVisible=curView==="auto"||_isAutoModalOpen();
    if(_autoVisible){updateAutoUI();_updateAutoFreeBanner();}
    if(curView==="home")renderHome(); // FIX: atualiza stats auto na home
    updateAutoDot(d.job?.active||false);renderSidebar();
    // v67: prévia da fila + intervalo (pro card de próximas e a ETA)
    window._autoQueuePreview=d.queuePreview||[];
    window._autoIntervalSecs=d.intervalSecs||(AUTO_INT_AVG*60);
    // Update recent logs in dashboard
    if(_autoVisible&&d.recentLogs?.length)renderRecentLogs(d.recentLogs);
    // v67: faixa-resumo de TODO o histórico do robô (não só os 15 visíveis)
    const _chips=g("#auto-log-chips");
    if(_autoVisible&&_chips&&d.logStats){
      const ls=d.logStats;const chip=(txt,bg,bd,cor)=>`<span style="background:${bg};border:1px solid ${bd};border-radius:9px;padding:3px 9px;font-size:10.5px;font-weight:700;color:${cor}">${txt}</span>`;
      _chips.style.display="flex";
      _chips.innerHTML=chip(`✅ ${ls.sent} enviados`,"rgba(16,185,129,.1)","rgba(16,185,129,.25)","var(--green)")
        +chip(`⏭ ${ls.skip} puladas`,"var(--sf2)","var(--border)","var(--t2)")
        +chip(`🔁 ${ls.dup} duplicadas`,"rgba(245,158,11,.1)","rgba(245,158,11,.25)","#d97706")
        +(ls.failed?chip(`❌ ${ls.failed} falhas`,"rgba(239,68,68,.08)","rgba(239,68,68,.25)","var(--red)"):"");
    }
    if(!d.job?.active&&autoInterval&&!d.job){clearInterval(autoInterval);autoInterval=null;
      _autoQueueIds=new Set(); // limpa quando auto para
    }
  }catch{}
}

function renderRecentLogs(logs){
  const el=g("#auto-recent-logs");if(!el)return;
  _recentLogsData=logs||[];
  if(!logs.length){el.innerHTML='<div style="padding:12px 14px;font-size:13px;color:var(--t3)">Nenhum envio ainda...</div>';return;}
  const emojis={enviado:"✅",falhou:"❌",duplicado:"🔁",pausado:"⏸",sistema:"ℹ️",cancelado:"🚫",pulado:"⏭",limite:"📊"};
  el.innerHTML=logs.map((l,i)=>{
    const em=emojis[l.status]||"•";
    const statusClass="ls-"+(l.status||"sistema");
    // Hora: preferir l.hour, senão extrair do l.date
    const hora=l.hour||(l.date||"").split(" ")[1]||"";
    // Sender: qual Gmail enviou
    const senderShort=l.senderEmail?(l.senderEmail.split("@")[0]):"";
    // Salário
    const wage=l.wage&&l.wage!=="–"?l.wage:"";
    // Local
    const local=[l.city,l.state].filter(Boolean).join(", ");
    // Perfil usado
    const perfil=l.profileUsed||"";
    // Assunto
    const assunto=l.subjectUsed||"";
    // Status enviado: cor verde no horário
    const horaColor=l.status==="enviado"?"var(--green)":l.status==="falhou"?"var(--red)":l.status==="duplicado"?"var(--amber)":"var(--t3)";
    return`<div class="log-entry" onclick="openRecentLogDetail(${i})" style="padding:10px 12px;border-bottom:1px solid var(--border);background:var(--surface);cursor:pointer" role="button" tabindex="0">
      <div style="display:flex;align-items:flex-start;gap:8px">
        <span class="log-status ${statusClass}" style="flex-shrink:0;margin-top:1px">${em} ${esc(l.status||"–")}</span>
        <div style="flex:1;min-width:0">
          <!-- Linha 1: empresa + horário -->
          <div style="display:flex;align-items:baseline;justify-content:space-between;gap:6px">
            <div style="font-size:13px;font-weight:700;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(l.company||l.jobTitle||"–")}</div>
            <div style="font-size:11px;font-weight:700;color:${horaColor};white-space:nowrap;flex-shrink:0">${esc(hora)}</div>
          </div>
          <!-- Linha 2: vaga/título -->
          ${(l.jobTitle&&l.jobTitle!==l.company)?`<div style="font-size:11px;color:var(--t2);margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><i class="ti ti-briefcase" style="font-size:10px"></i> ${esc(l.jobTitle)}</div>`:""}
          <!-- Linha 3: email destino -->
          ${l.to?`<div style="font-size:11px;color:var(--blue);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><i class="ti ti-mail" style="font-size:10px"></i> ${esc(l.to)}</div>`:""}
          <!-- Linha 4: sender + local + salário -->
          <div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px">
            ${senderShort?`<span style="background:rgba(124,58,237,.12);border:1px solid rgba(124,58,237,.25);border-radius:8px;padding:1px 6px;font-size:10px;font-weight:700;color:#7c3aed"><i class="ti ti-send" style="font-size:9px"></i> ${esc(senderShort)}</span>`:""}
            ${local?`<span style="background:rgba(37,99,235,.1);border:1px solid rgba(37,99,235,.2);border-radius:8px;padding:1px 6px;font-size:10px;color:var(--blue)"><i class="ti ti-map-pin" style="font-size:9px"></i> ${esc(local)}</span>`:""}
            ${wage?`<span style="background:rgba(16,185,129,.1);border:1px solid rgba(16,185,129,.2);border-radius:8px;padding:1px 6px;font-size:10px;color:var(--green);font-weight:700">${esc(wage)}</span>`:""}
            ${l.category&&l.category!=="other"?`<span style="background:var(--sf2);border:1px solid var(--border);border-radius:8px;padding:1px 6px;font-size:10px;color:var(--t2)">${esc(l.category)}</span>`:""}
            ${perfil?`<span style="background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.2);border-radius:8px;padding:1px 6px;font-size:10px;color:#d97706">📋 ${esc(perfil.slice(0,18))}</span>`:""}
            ${l.attachCount>0?`<span style="background:var(--sf2);border:1px solid var(--border);border-radius:8px;padding:1px 6px;font-size:10px;color:var(--t2)">📎 ${l.attachCount} anexo${l.attachCount>1?"s":""}</span>`:""}
          </div>
          <!-- Linha 5: assunto (truncado) -->
          ${assunto?`<div style="font-size:10px;color:var(--t3);margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><i class="ti ti-quote" style="font-size:9px"></i> ${esc(assunto.slice(0,60))}${assunto.length>60?"…":""}</div>`:""}
          <!-- Erro se houver -->
          ${l.error?`<div style="font-size:11px;color:var(--red);margin-top:3px;line-height:1.4"><i class="ti ti-alert-circle" style="font-size:10px"></i> ${esc(l.error.slice(0,120))}</div>`:""}
        </div>
      </div>
    </div>`;
  }).join("");
}

async function loadAutoLogs(){
  try{
    const r=await fetch("/api/auto-logs?top=15",{credentials:"include"});
    if(!r.ok)return;
    const d=await r.json();
    if(d.logs&&d.logs.length)renderRecentLogs(d.logs);
  }catch{}
}

// 🔒 v172h (ordem do dono, 12/09/2026 — "diz pra ela que o plano dela
// venceu dia tal"): mesmo cálculo do server planGateMsg(), version client —
// usada pelos 2 gates (manual e automático) pra nunca mostrar um "expirou"
// genérico quando já se sabe a data exata.
function _planVenceuTxt(){
  const v=U.vip?Math.max(U.vip.autoExpires||0,U.vip.manualExpires||0,U.vip.expiresAt||0):0;
  return v>0?new Date(v).toLocaleDateString("pt-BR"):null;
}
// 💳 v187 (varredura, lote 5): o subtítulo de TODO gate de plano bloqueado.
// Quem já pagou e está esperando a confirmação do admin (janela provisória de
// 3 dias vencida, pedido ainda pendente) nunca pode ler "assine de novo" —
// seria empurrar um SEGUNDO pagamento pra quem já tem o pedido na mesa. Mesma
// régua do servidor (planGateMsg), fonte única na tela: os 2 gates (manual e
// automático) e o toast do automático pausado chamam esta função.
function _planGateSubTxt(semPlanoTxt){
  const pp=U.provisorioPendente;
  if(pp&&pp.ref)return `Seu período provisório terminou, mas o seu pedido #${pp.ref} já está com a nossa equipe — não precisa pagar de novo. Assim que confirmarmos, o período completo é liberado.`;
  const venceu=_planVenceuTxt();
  return venceu?`Seu plano venceu em ${venceu} — ${semPlanoTxt}`:null;
}

// Atualiza o banner de limite na tela auto conforme o plano do usuário
// 🔒 v172 (ORDEM DO DONO, 11/09/2026): mesmo gate do automático, só que pra
// aba de envio Manual — mesma régua, "a pessoa não pode se perder".
// 🔒 v172h (ordem do dono, 12/09/2026 — "esse botão deve ser grande,
// visível"): virou um cartão de verdade (não mais uma pilulazinha de 1
// linha) com botão grande de ação — "Ver planos" pra quem não tem plano
// (o botão de conectar Gmail NEM EXISTE pra quem é free, só reaparece
// depois de assinar) e "Conectar meu Gmail" em destaque pra quem já pagou.
function updateManualSendGate(){
  const el=g("#manual-send-gate");if(!el)return;
  try{renderLrGuia();}catch(e){}
  // 🔒 v172: admin pula a trava de PLANO (isVipActive(admin)=true sempre),
  // mas NÃO pula a de Gmail conectado — sem isso o admin ficava sem CTA
  // nenhum caso nunca tivesse passado por /oauth/connect-send (login não
  // dá mais gmail.send de graça pra ninguém, admin incluso).
  if((!U.isAdmin&&!U.needsPlan&&U.gmailConnected)||(U.isAdmin&&U.gmailConnected)){el.style.display="none";return;}
  el.style.display="flex";
  if(!U.isAdmin&&U.needsPlan){
    // ✅ v-LR (dono, 03/11/2026): quem não tem plano NÃO fica com um aviso
    // vermelho de bloqueio — a lista randomizada é grátis por cópia de e-mail.
    // O painel "Aplicando de graça?" agora vive em #lr-guia (renderLrGuia,
    // minimizável). O gate do ENVIO PELO APP (Gmail/Google) segue 100% fechado.
    el.style.display="none";el.innerHTML="";
  } else {
    el.innerHTML=_gmailCardHTML('jobs');
    el.style.background="rgba(245,158,11,.12)";el.style.border="1.5px solid rgba(245,158,11,.4)";el.style.color="#b45309";
  }
}

// 🔒 v172 (ORDEM DO DONO, 11/09/2026): "não vai ter mais essa de dez envio
// manual e dez automático grátis" — 3 estados possíveis, nesta ordem:
// (1) sem plano com automático → assinar; (2) tem plano mas nunca conectou
// o Gmail → conectar (só aqui, gmail.send é pedido); (3) tudo certo → mostra
// o limite normal do plano.
// 🔒 v172h (ordem do dono, 12/09/2026 — "esse botão deve ser grande,
// visível... na tela venceu dia tal"): a pílula (#auto-free-note-lbl)
// continua como resumo compacto no hero; #auto-gate-card ganhou o cartão
// GRANDE de ação (mesmo padrão do updateManualSendGate) só nos 2 estados
// que bloqueiam envio — nos demais (admin liberado, Turbo/Máximo com
// Gmail conectado) o cartão some e só a pílula informativa fica visível.
function _updateAutoFreeBanner(){
  const lbl=g("#auto-free-note-lbl");const card=g("#auto-gate-card");
  if(!lbl)return;
  // 🔒 v172: admin pula a trava de PLANO, mas NÃO a de Gmail conectado —
  // mesmo motivo do updateManualSendGate acima.
  if(U.isAdmin&&!U.gmailConnected){
    lbl.innerHTML='<i class="ti ti-mail-exclamation"></i> <strong>Conecte seu Gmail</strong> (Perfil → Admin) pra poder enviar';
    lbl.style.background="rgba(245,158,11,.12)";lbl.style.borderColor="rgba(245,158,11,.4)";lbl.style.color="#b45309";
    if(card){card.style.display="flex";card.style.background="rgba(245,158,11,.12)";card.style.border="1.5px solid rgba(245,158,11,.4)";
      card.innerHTML=`<div style="display:flex;flex-direction:column;gap:10px;width:100%">
        <div style="display:flex;align-items:center;gap:12px">
          <div style="width:42px;height:42px;border-radius:12px;background:rgba(245,158,11,.15);display:flex;align-items:center;justify-content:center;flex-shrink:0"><i class="ti ti-mail-exclamation" style="font-size:21px;color:#b45309"></i></div>
          <div style="flex:1;min-width:150px"><div style="font-size:14px;font-weight:800;color:#b45309">Conecte seu Gmail pra poder enviar</div><div style="font-size:12px;color:#78350f;opacity:.85;margin-top:2px">Perfil → Admin, ou pelo botão abaixo.</div></div>
        </div>
        <button onclick="connectGmailForSending('auto')" class="btn btn-primary w100" style="justify-content:center;padding:13px;font-size:14.5px;font-weight:800"><i class="ti ti-brand-google" style="font-size:17px"></i> Conectar meu Gmail agora</button>
      </div>`;
    }
  } else if(U.isAdmin){
    lbl.innerHTML='<i class="ti ti-shield"></i> <strong>Admin</strong> — Envios ilimitados · Intervalo personalizado';
    lbl.style.background="rgba(245,158,11,.15)";lbl.style.borderColor="rgba(245,158,11,.4)";lbl.style.color="#d97706";
    if(card)card.style.display="none";
  } else if((U.autoLimit||0)<=0){
    const _sub=_planGateSubTxt("assine Turbo ou Máximo pra continuar.")||"Assine Turbo ou Máximo pra usar o automático.";
    lbl.innerHTML='<i class="ti ti-lock"></i> <strong>Plano necessário</strong>';
    lbl.style.background="rgba(239,68,68,.1)";lbl.style.borderColor="rgba(239,68,68,.35)";lbl.style.color="#dc2626";
    if(card){card.style.display="flex";card.style.background="rgba(239,68,68,.1)";card.style.border="1.5px solid rgba(239,68,68,.35)";
      card.innerHTML=`<div style="display:flex;align-items:center;gap:12px;width:100%">
        <div style="width:42px;height:42px;border-radius:12px;background:rgba(239,68,68,.15);display:flex;align-items:center;justify-content:center;flex-shrink:0"><i class="ti ti-lock" style="font-size:21px;color:#dc2626"></i></div>
        <div style="flex:1;min-width:150px"><div style="font-size:14px;font-weight:800;color:#dc2626">Plano necessário pro automático</div><div style="font-size:12px;color:#7f1d1d;opacity:.85;margin-top:2px">${esc(_sub)}</div></div>
        <button onclick="sv('plans')" class="btn btn-primary" style="flex-shrink:0;padding:11px 18px;font-size:13.5px">Ver planos <i class="ti ti-arrow-right"></i></button>
      </div>`;
    }
  } else if(!U.gmailConnected){
    lbl.innerHTML='<i class="ti ti-mail-exclamation"></i> <strong>Conecte seu Gmail</strong> pra começar a enviar';
    lbl.style.background="rgba(245,158,11,.12)";lbl.style.borderColor="rgba(245,158,11,.4)";lbl.style.color="#b45309";
    if(card){card.style.display="flex";card.style.background="rgba(245,158,11,.12)";card.style.border="1.5px solid rgba(245,158,11,.4)";
      card.innerHTML=_gmailCardHTML('auto');
    }
  } else if(U.plan==="doublepro"){
    lbl.innerHTML=`<i class="ti ti-crown"></i> <strong>Máximo</strong> — ${U.autoLimit} envios/dia com 2 Gmails`;
    lbl.style.background="rgba(99,102,241,.1)";lbl.style.borderColor="rgba(99,102,241,.3)";lbl.style.color="#4f46e5";
    if(card)card.style.display="none";
  } else {
    lbl.innerHTML=`<i class="ti ti-star"></i> <strong>Turbo</strong> — ${U.autoLimit} envios/dia automático`;
    lbl.style.background="rgba(139,92,246,.1)";lbl.style.borderColor="rgba(139,92,246,.3)";lbl.style.color="#7c3aed";
    if(card)card.style.display="none";
  }
}

function updateAutoUI(){
  const j=U.autoJob;const active=j?.active;const has=!!j&&j.status!=="finished";
  const live=g("#auto-live-section");const wizard=g("#auto-wizard");
  if(live)live.style.display=has?"block":"none";
  if(wizard)wizard.style.display=has?"none":"block";

  if(!has)return;

  // Status banner
  const banner=g("#auto-status-banner");const txt=g("#auto-status-text");const sub=g("#auto-status-sub");
  // v39 (caça ativa, 22/07): mapa COMPLETO de status — antes, os status de
  // FALHA (auth_error, token revogado, rate-limit do Google, fila
  // recarregada...) apareciam como CÓDIGO CRU EM INGLÊS pro usuário leigo,
  // justo nos momentos em que ele mais precisava de instrução. Cada falha
  // agora tem rótulo claro em PT + a linha de baixo diz O QUE FAZER.
  // 🌐 i18n Etapa 5: o texto dinâmico mais visto do app fala as 3 línguas
  const statusLabels={starting:t('st_starting'),sending:t('st_sending'),paused:t('st_paused'),
    paused_no_session:t('st_no_session'),finished:t('st_finished'),resuming:t('st_resuming'),
    recovering:t('st_resuming'),recovered:t('st_resuming'),refilled:t('st_refilled'),
    waiting_interval:t('st_wait_interval'),waiting_hour:t('st_wait_hour'),
    waiting_limit:t('st_wait_limit'),
    waiting_rate_limit:t('st_wait_rate'),
    paused_auth_error:t('st_auth_err'),
    paused_token_revoked:t('st_token_revoked'),
    paused_no_refresh_token:t('st_no_refresh'),
    paused_corrupt_queue:t('st_corrupt'),
    paused_no_vip:t('st_paused')};
  const statusHints={
    paused_auth_error:t('hint_auth_err'),
    paused_token_revoked:t('hint_token_revoked'),
    paused_no_refresh_token:t('hint_no_refresh'),
    paused_no_session:t('hint_no_session'),
    paused_corrupt_queue:t('hint_corrupt'),
    waiting_rate_limit:t('hint_rate')};
  if(banner){banner.className="auto-status-banner "+(active?"asb-sending":j.status==="finished"?"asb-done":"asb-paused");}
  if(txt)txt.textContent=statusLabels[j.status]||("⏸ "+(j.status||"–"));
  // Botão GRANDE de reconectar logo abaixo do aviso — só aparece quando o robô parou por autenticação.
  (function(){let cta=g("#auto-reconnect-cta");
    if(_autoPrecisaReconectar()){
      if(!cta&&banner&&banner.parentNode){cta=document.createElement("div");cta.id="auto-reconnect-cta";cta.style.cssText="padding:12px 14px;background:rgba(239,68,68,.12);border-bottom:1px solid rgba(239,68,68,.35)";banner.parentNode.insertBefore(cta,banner.nextSibling);}
      if(cta)cta.innerHTML=`<button class="btn btn-primary" style="width:100%;font-size:15px;padding:12px" onclick="connectGmailForSending('auto')"><i class="ti ti-brand-gmail"></i> ${t("rc_btn")}</button><div style="font-size:12px;margin-top:6px;opacity:.85">${t("rc_sub")}</div>`;
    }else if(cta)cta.remove();
  })();

  // Next send countdown — roda em tempo real (atualiza a cada 1s)
  // v39: waiting_rate_limit também tem nextSendAt — agora mostra contagem
  if(_autoCountdown){clearInterval(_autoCountdown);_autoCountdown=null;}
  if(j.nextSendAt&&(j.status==="waiting_interval"||j.status==="waiting_hour"||j.status==="waiting_limit"||j.status==="waiting_rate_limit")&&sub){
    const updateCountdown=()=>{
      const left=Math.max(0,Math.round((j.nextSendAt-Date.now())/1000));
      if(left===0){sub.textContent=t('cd_soon');if(_autoCountdown){clearInterval(_autoCountdown);_autoCountdown=null;}return;}
      const label=j.status==="waiting_interval"?t('cd_next'):j.status==="waiting_hour"?t('cd_starts'):t('cd_resumes');
      sub.textContent=`${label} ${Math.floor(left/60)}:${String(left%60).padStart(2,"0")}`;
    };
    updateCountdown();
    _autoCountdown=setInterval(updateCountdown,1000);
  } else if(sub)sub.textContent=statusHints[j.status]||"";

  // Dashboard
  const stats=U.autoStats||{};
  const sent=stats.sent||U.todaySentAuto||0;const failed=stats.failed||0;
  const qs=j.queueSize||0;const orig=j.originalCount||1;
  const pct=orig>0?Math.min(100,Math.round(((orig-qs)/orig)*100)):0;
  const el=(id,val)=>{const e=g(id);if(e)e.textContent=val;};
  el("#dash-sent",sent);el("#dash-failed",failed);el("#dash-queue",qs.toLocaleString());
  // Admin: mostrar "∞ (enviados hoje)" em vez de X/9999
  if(U.isAdmin&&U.autoLimit>=9999){
    el("#dash-limit",U.todaySentAuto+" hoje");
    const lbl=g("#dash-limit-lbl");if(lbl)lbl.textContent="Enviados hoje";
  } else {
    el("#dash-limit",`${U.todaySentAuto}/${U.autoLimit}`);
    const lbl=g("#dash-limit-lbl");if(lbl)lbl.textContent="Limite diário";
  }
  el("#dash-pct",pct+"%");
  const prog=g("#dash-prog");if(prog)prog.style.width=pct+"%";
  // Labels da barra de progresso melhorada
  const sentLbl=g("#dash-prog-sent-lbl");if(sentLbl)sentLbl.textContent=`${(orig-qs).toLocaleString()} de ${orig.toLocaleString()} enviados`;
  const daysLbl=g("#dash-prog-days-lbl");if(daysLbl){
    const _lim=U.autoLimit??0;const _daysEst=_lim>0&&qs>0?Math.ceil(qs/_lim):null;
    daysLbl.textContent=_daysEst&&_daysEst>0?`~${_daysEst} dia${_daysEst>1?"s":""} restante${_daysEst>1?"s":""}`:qs===0?"✅ Concluído!":"";
  }

  // Info extra para admin: intervalo e sender
  const extraInfo=g("#auto-extra-info");
  if(extraInfo&&U.isAdmin){
    extraInfo.style.display="flex";
    const secs=U.adminSettings?.intervalSecs||300;
    const mins=Math.floor(secs/60);const secsR=secs%60;
    const intLbl=mins>0?(secsR>0?`⏱ ${mins}min ${secsR}s/envio`:`⏱ ${mins}min/envio`):`⚡ ${secs}s/envio`;
    const intBadge=g("#auto-interval-badge");if(intBadge)intBadge.textContent=intLbl;
    const senders=(U.senderEmails||[]).filter(s=>s.active!==false);
    const senderBadge=g("#auto-sender-badge");
    if(senderBadge)senderBadge.textContent=senders.length>0?`📧 ${senders.length+1} Gmails ativos`:"📧 1 Gmail";
  } else if(extraInfo){extraInfo.style.display="none";}

  // v67: PRÓXIMAS candidaturas (agora + até 3 seguintes) e ETA da fila.
  // ETA = vagas restantes × intervalo real (admin usa o seu; usuário, ~7min).
  const njc=g("#next-job-card");const njl=g("#next-jobs-list");const _eta=g("#next-eta");
  const _prev=window._autoQueuePreview||[];
  if(active&&(j.currentJob||_prev.length)){
    if(njc)njc.classList.add("show");
    if(_eta){
      const _iv=window._autoIntervalSecs||(AUTO_INT_AVG*60);
      const _rest=(j.queueSize||0)*_iv*1000;
      if(_rest>0){
        const _fim=new Date(Date.now()+_rest);
        const _dias=_rest>86400000?` (+${Math.floor(_rest/86400000)}d)`:"";
        _eta.textContent=`termina ≈ ${_fim.toLocaleTimeString(window.H2B_LOCALE||"pt-BR",{hour:"2-digit",minute:"2-digit"})}${_dias}`;
      } else _eta.textContent="";
    }
    if(njl){
      const _rows=[];
      if(j.currentJob)_rows.push({company:j.currentJob.company,title:j.currentJob.title,to:j.currentJob.to,state:j.currentJob.state,_now:1});
      for(const q of _prev){ if(!_rows.some(r=>r.to===q.to)) _rows.push(q); }
      njl.innerHTML=_rows.slice(0,4).map((q,i)=>`<div style="display:flex;align-items:center;gap:8px;padding:6px 0;${i>0?"border-top:1px dashed var(--border);":""}">
        <span style="flex-shrink:0;font-size:10.5px;font-weight:800;color:${q._now?"var(--green)":"var(--t3)"};min-width:44px">${q._now?"▶ AGORA":(i+1)+"ª fila"}</span>
        <div style="flex:1;min-width:0">
          <div style="font-size:12.5px;font-weight:700;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(q.title||q.company||"–")}</div>
          <div style="font-size:10.5px;color:var(--t3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(q.company||"")}${q.state?" · "+esc(q.state):""}${q.to?" · "+esc(q.to):""}</div>
        </div>
      </div>`).join("");
    }
  }
  else{if(njc)njc.classList.remove("show");}

  // Buttons
  const pb=g("#auto-pause-btn");const rb=g("#auto-resume-btn");const sb=g("#auto-stop-btn");
  if(pb)pb.style.display=active&&j.status!=="finished"?"inline-flex":"none";
  if(rb)rb.style.display=has&&!active&&j.status!=="finished"?"inline-flex":"none";
  if(sb)sb.style.display=has&&j.status!=="finished"?"inline-flex":"none";
}

// ═══════════════════════════════════════════
//  SYNC / AUTH
// ═══════════════════════════════════════════
async function syncData(){
  try{
    const[hR,stR]=await Promise.all([fetch("/api/history",{credentials:"include"}),fetch("/api/status",{credentials:"include"})]);
    if(hR.ok){const d=await hR.json();if(d.history?.length){HIST=d.history;HIST.forEach(h=>{if(h.jobId)APPLIED.add(h.jobId);});updHistBadge();}}
    // FIX-3: carrega IDs em fila automática para ocultar do envio manual
    if(U.autoJob?.active){try{const _as=await fetch("/api/auto/status",{credentials:"include"}).then(r=>r.json());_autoQueueIds=new Set(_as.autoQueueIds||[]);}catch{}}
    // Atualiza senderEmails e adminSettings do servidor
    // v185 LOTE 3: applyStatus() no lugar da lista parcial de campos — o
    // plano, o vip e o needsPlan também precisam chegar aqui (era o que
    // fazia a ativação provisória ficar invisível até um F5).
    if(stR&&stR.ok){try{const sd=await stR.json();if(sd.connected){applyStatus(sd);}}catch{}}
  }catch{}
}
// 🔒 v172 (ORDEM DO DONO, 11/09/2026): pedido SEPARADO do login — só existe
// pra quem JÁ tem plano pago ativo (o servidor confere de novo e barra quem
// não tem). fromTab devolve a pessoa pra onde ela estava tentando enviar.
// 📧 v964 (caso real, 10/10/2026 — "cliente pagou o VIP e não achou onde
// conectar o Gmail"; o erro do modal de envio dizia "Conectar Gmail" sem
// nenhum botão). Duas causas: (1) o botão só existia em telas secundárias
// (Envio Manual/Automático, Perfil); (2) quando o Google derrubava a
// autorização, o site seguia achando o Gmail "conectado" e escondia tudo.
// Agora o convite aparece em 4 lugares sem a pessoa procurar: botão fixo no
// cabeçalho, card grande no topo da Início, botão dentro do erro do modal de
// envio e na tela "Plano liberado". Fonte única do "precisa conectar?":
// gmailPrecisaConectar() — plano ativo (ou admin) e Gmail não conectado.
function gmailPrecisaConectar(){return !!U&&!!U.connected&&!U.needsPlan&&!U.gmailConnected;}
function gmailPromptTexts(){
  const re=!!(U&&U.gmailNeedsReconnect);
  return{re,title:t(re?'gm_re_t':'gm_new_t'),sub:t(re?'gm_re_s':'gm_new_s'),btn:t(re?'gm_btn_re':'gm_btn'),hdr:t(re?'gm_hdr_re':'gm_hdr')};
}
function _gmailCardHTML(from){
  const gp=gmailPromptTexts();
  return`<div style="display:flex;flex-direction:column;gap:10px;width:100%">
    <div style="display:flex;align-items:center;gap:12px">
      <div style="width:42px;height:42px;border-radius:12px;background:rgba(245,158,11,.15);display:flex;align-items:center;justify-content:center;flex-shrink:0"><i class="ti ti-mail-exclamation" style="font-size:21px;color:#b45309"></i></div>
      <div style="flex:1;min-width:150px"><div style="font-size:14px;font-weight:800;color:#b45309">${esc(gp.title)}</div><div style="font-size:12px;color:#78350f;opacity:.9;margin-top:2px;line-height:1.5">${esc(gp.sub)}</div></div>
    </div>
    <button onclick="connectGmailForSending('${esc(from)}')" class="btn btn-primary w100" style="justify-content:center;padding:13px;font-size:14.5px;font-weight:800"><i class="ti ti-brand-google" style="font-size:17px"></i> ${esc(gp.btn)}</button>
  </div>`;
}
function renderHomeGmailGate(){
  const el=g("#home-gmail-gate");if(!el)return;
  if(!gmailPrecisaConectar()){el.style.display="none";el.innerHTML="";return;}
  const gp=gmailPromptTexts();
  el.style.display="block";
  el.innerHTML=`<div style="background:linear-gradient(135deg,#fff7ed,#ffedd5);border:2.5px solid #f59e0b;border-radius:22px;padding:18px 18px 16px;box-shadow:0 10px 30px rgba(245,158,11,.28)">
    <div style="display:flex;align-items:flex-start;gap:12px;margin-bottom:12px">
      <div style="width:50px;height:50px;border-radius:15px;background:linear-gradient(135deg,#f59e0b,#ea580c);display:flex;align-items:center;justify-content:center;flex-shrink:0"><i class="ti ti-brand-google" style="font-size:26px;color:#fff"></i></div>
      <div style="min-width:0"><div style="font-size:17px;font-weight:900;color:#9a3412;line-height:1.3">${esc(gp.title)}</div><div style="font-size:13px;color:#7c2d12;line-height:1.55;margin-top:4px">${esc(gp.sub)}</div></div>
    </div>
    <button type="button" onclick="connectGmailForSending('home')" class="btn btn-primary w100" style="justify-content:center;min-height:58px;font-size:17px;font-weight:900;border-radius:16px;background:linear-gradient(135deg,#f59e0b,#ea580c);border:none"><i class="ti ti-brand-google" style="font-size:20px"></i> ${esc(gp.btn)} <i class="ti ti-arrow-right"></i></button>
    <div style="font-size:12px;color:#9a3412;text-align:center;margin-top:9px;line-height:1.5">${esc(t('gm_steps'))}</div>
  </div>`;
}
function renderHdrGmailBtn(){
  const b=g("#hdr-gmail-btn");if(!b)return;
  const h=g("#app-hdr");
  if(!gmailPrecisaConectar()){b.style.display="none";if(h)h.classList.remove("hdr-has-gmail");return;}
  const l=g("#hdr-gmail-label");if(l)l.textContent=gmailPromptTexts().hdr;
  b.style.display="flex";
  if(h)h.classList.add("hdr-has-gmail"); // celular estreito: o nome do site some pra o botão caber (ver CSS)
}
function updateGmailPrompts(){renderHomeGmailGate();renderHdrGmailBtn();renderProfileGmailCard();}
// v966: card do Gmail DENTRO do Perfil, pra todo mundo. Plano ativo → botão
// clicável; sem plano → botão visível, mas o toque só explica (regra do dono).
function renderProfileGmailCard(){
  const el=g("#pf-gmail-card");if(!el||!U)return;
  const livre=!U.isAdmin&&U.needsPlan;
  if(U.gmailConnected){
    // v969 (auditoria visual): conectado, quem conta é a seção "Gmail conectado"
    // logo abaixo (_renderProfileSenderSection) — 2 cards iguais era ruído.
    el.style.display="none";el.innerHTML="";void t('pfg_ok');
    return;
  }
  const re=!!U.gmailNeedsReconnect;
  el.innerHTML=`<div style="background:var(--surface);border:1.5px solid ${livre?'var(--border)':'#f59e0b'};border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:9px">
    <div style="font-size:13px;font-weight:800;color:var(--text)">${esc(t(re?'gm_re_t':'pfg_t'))}</div>
    <div style="font-size:12px;color:var(--t2);line-height:1.5">${esc(t(livre?'pfg_free':(re?'gm_re_s':'pfg_s')))}</div>
    <button type="button" onclick="connectGmailForSending('profile')" class="btn btn-primary w100" style="justify-content:center;min-height:46px;font-size:14px;font-weight:800${livre?';opacity:.75':''}"><i class="ti ti-brand-google" style="font-size:17px"></i> ${esc(t(re?'gm_btn_re':'gm_btn'))}</button>
  </div>`;
}
// Erro de envio por Gmail desconectado/caído: o botão de resolver mora DENTRO
// do aviso vermelho do modal — a pessoa nunca mais lê "Conectar Gmail" sem ter
// onde tocar. Marca o estado local e acende os outros convites na hora.
function _gmailFalhouNoEnvio(d){
  U.gmailConnected=false;U.gmailNeedsReconnect=!!d.gmailReconnect;
  const w=g("#m-warn");
  if(w)w.innerHTML=`<div class="alert al-red" style="margin-top:8px;flex-direction:column;align-items:stretch;gap:12px">
    <div style="display:flex;gap:9px"><i class="ti ti-alert-circle"></i><span>${esc(d.error||t('gm_err_default'))}</span></div>
    <button type="button" class="btn btn-primary w100" style="justify-content:center;min-height:56px;font-size:16.5px;font-weight:900;border-radius:14px;background:linear-gradient(135deg,#f59e0b,#ea580c);border:none" onclick="gmailFixFromModal()"><i class="ti ti-brand-google" style="font-size:20px"></i> ${esc(gmailPromptTexts().btn)} <i class="ti ti-arrow-right"></i></button>
  </div>`;
  const mb=g("#modal")?.querySelector(".mbody");if(mb)mb.scrollTop=0;
  toast("📧 "+gmailPromptTexts().title,"r",8000);
  try{updateManualSendGate();_updateAutoFreeBanner();updateGmailPrompts();}catch(e){}
}
function gmailFixFromModal(){closeModal();connectGmailForSending('home');}
// v172c (12/09/2026): passa pelo aviso obrigatório (showGmailConnectWarnModal)
// antes de ir pro Google — é a conta que vira e-mail de envio PRA SEMPRE.
function connectGmailForSending(fromTab){
  if(U&&!U.isAdmin&&U.needsPlan){toast(t('pfg_free'),'r',7000);try{sv('plans');}catch(e){}return;}
  showGmailConnectWarnModal(fromTab);
}
async function loadPublicStats(){
  try{
    const r=await fetch("/api/public-stats");const d=await r.json();
    const set=(id,v)=>{const e=document.getElementById(id);if(e)e.textContent=(v||0).toLocaleString("pt-BR");};
    const _bar=document.querySelector(".ln-stats-bar");if(_bar)_bar.style.display=(d.totalUsers>0)?"":"none"; // v969: números zerados não vendem — some até ter prova social real
    set("ps-users",d.totalUsers);set("ps-today",d.last7Sent);set("ps-auto-today",d.last7Auto);
    set("ps-total",d.totalSent);set("ps-total-auto",d.totalAuto);set("ps-vip",d.vipUsers);
  }catch{}
}
document.addEventListener("DOMContentLoaded",()=>{loadPublicStats();setInterval(loadPublicStats,30000);loadPublicReviews();});

// Avaliações reais (aprovadas por admin) na landing — substitui depoimentos fixos
async function loadPublicReviews(){
  try{
    const r=await fetch("/api/reviews/public");
    const d=await r.json();
    const grid=document.getElementById("ln-proof-grid");
    const section=document.getElementById("ln-proof-section");
    if(!grid||!section)return;
    if(!d.ok||!d.reviews||!d.reviews.length){section.style.display="none";return;}
    const avatars=["🙂","🌟","🏨","🌿","🤠","🧑‍🌾","👷","🍳"];
    const shown=d.reviews.slice(0,9);
    grid.innerHTML=shown.map((rv,i)=>{
      const stars="★".repeat(rv.rating||5)+"☆".repeat(5-(rv.rating||5));
      const nameLine=esc(rv.displayName||"Usuário")+(rv.location?" — "+esc(rv.location):"");
      return `<div class="ln-proof-card">
        <div class="ln-proof-quote">"${esc(rv.text)}"</div>
        <div class="ln-proof-author">
          <div class="ln-proof-av">${avatars[i%avatars.length]}</div>
          <div>
            <div class="ln-proof-name">${nameLine}</div>
            <div class="ln-proof-stars">${stars}</div>
          </div>
        </div>
      </div>`;
    }).join("");
    section.style.display="";
    // v18-SEO: aggregateRating + review no JSON-LD já existente (SoftwareApplication)
    // — só roda quando existem avaliações reais aprovadas (mesma condição que
    // mostra a seção visível), e usa EXATAMENTE os mesmos dados/textos que
    // aparecem na tela, pra nunca ficar descolado do que o usuário vê (regra
    // do Google: dado estruturado tem que bater com o conteúdo visível).
    try{
      const ldEl=document.getElementById("ld-software-app");
      if(ldEl && d.totalApproved>0){
        const ld=JSON.parse(ldEl.textContent);
        ld.aggregateRating={
          "@type":"AggregateRating",
          "ratingValue":String(d.avgRating||5),
          "reviewCount":String(d.totalApproved),
          "bestRating":"5",
          "worstRating":"1"
        };
        ld.review=shown.map(rv=>({
          "@type":"Review",
          "reviewRating":{"@type":"Rating","ratingValue":String(rv.rating||5),"bestRating":"5","worstRating":"1"},
          "author":{"@type":"Person","name":rv.displayName||"Usuário H2BApply"},
          "reviewBody":rv.text
        }));
        ldEl.textContent=JSON.stringify(ld);
      }
    }catch(e){/* falha silenciosa — nunca deixa o schema quebrar a página */}
  }catch(e){/* falha silenciosa — seção some se algo der errado */}
}
async function doLogout(){
  // v167 (bug real, auditoria 08/09/2026): o rascunho local do editor de perfil
  // é escopado por e-mail, mas em aparelho compartilhado é mais seguro limpar o
  // desta conta ao sair — nunca sobra resquício pro próximo login usar por
  // engano. Roda ANTES de zerar U (precisa do e-mail).
  // 🩹 v203 LOTE 21: `_obDraftKey(vt)` saiu daqui — a função morreu com o
  // wizard de onboarding (v175) e a chamada ficou. Era ReferenceError a cada
  // logout, engolido pelo catch interno: o rascunho do EDITOR (primeiro
  // removeItem da mesma linha) ainda saía, mas por sorte da ordem.
  try{["h2b","h2a"].forEach(vt=>{try{localStorage.removeItem(_peDraftKey(vt));}catch(e){}});}catch(e){}
  // 🚨 v177-FIX6 (auditoria 14/09/2026): o logout limpava só os rascunhos em
  // localStorage e nunca tocava no sessionStorage — num aparelho/aba
  // compartilhado, a Conta B herdava o "já pulei o convite de currículo" da
  // Conta A e nunca via o convite, mesmo com zero perfil.
  try{["h2b_cv_prompt_pulado","h2b_terms_session","h2bNovaConta"].forEach(k=>{try{sessionStorage.removeItem(k);}catch(e){}});}catch(e){}
  await fetch("/api/disconnect",{method:"POST",credentials:"include"});U={connected:false};clearInterval(autoInterval);showLanding();
}
// v167: achado E2E CRÍTICO — depois da reestruturação v166 (nav reduzida a
// 3 destinos) nenhum botão da interface chamava mais doLogout(); usuário
// não tinha como sair da conta / trocar de Gmail no mesmo aparelho. Botão
// vive na aba "Eu" (Meu Perfil) — único lugar visitado tanto pela sidebar
// quanto pela bottom-nav mobile — com confirm() no mesmo padrão das outras
// ações destrutivas/de sessão do site.
function confirmLogout(){if(!confirm(t('logout_confirm')||"Sair da sua conta?"))return;doLogout();}

// ── Configurações: deletar a própria conta ──────────────────────────────
function _populateSettingsView(){
  const avEl=g("#set-av"), nameEl=g("#set-name"), emailEl=g("#set-email");
  if(nameEl) nameEl.textContent=U.name||"–";
  if(emailEl) emailEl.textContent=U.email||"–";
  if(avEl){
    if(U.picture){ avEl.innerHTML=`<img alt="" referrerpolicy="no-referrer" src="${esc(U.picture)}" style="width:100%;height:100%;object-fit:cover">`; }
    else { avEl.textContent=(U.name||U.email||"?")[0].toUpperCase(); }
  }
}
// ── Configurações: baixar meus dados (LGPD art. 18, V — portabilidade) ──
async function downloadMyData(){
  const btn=g("#btn-baixar-dados");
  if(btn){ btn.disabled=true; btn.dataset.orig=btn.innerHTML; btn.innerHTML=`<span class="spin spin-sm"></span> Preparando...`; }
  try{
    const r=await fetch("/api/account/export",{credentials:"include"});
    if(!r.ok){ const d=await r.json().catch(()=>({})); throw new Error(d.error||("HTTP "+r.status)); }
    const blob=await r.blob();
    const cd=r.headers.get("Content-Disposition")||"";
    const m=cd.match(/filename="([^"]+)"/);
    const fname=m?m[1]:`h2bapply-meus-dados-${new Date().toISOString().slice(0,10)}.json`;
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;a.download=fname;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    toast("Seus dados foram baixados ✓","g");
  }catch(e){
    toast("Erro ao baixar: "+e.message,"r");
  }finally{
    if(btn){ btn.disabled=false; btn.innerHTML=btn.dataset.orig||`<i class="ti ti-download"></i> Baixar meus dados`; }
  }
}
function openDeleteAccountModal(){ g("#del-acc-m")?.classList.remove("gone"); }
function closeDeleteAccountModal(){ g("#del-acc-m")?.classList.add("gone"); }
async function confirmDeleteAccount(){
  const btn=g("#del-acc-confirm-btn");
  if(btn){ btn.disabled=true; btn.textContent="Deletando..."; }
  try{
    const r=await fetch("/api/account/delete",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({confirm:true})});
    const d=await r.json();
    if(d.ok){
      closeDeleteAccountModal();
      toast("Conta deletada. Você pode voltar quando quiser fazendo login de novo.","g");
      U={connected:false};
      clearInterval(autoInterval);
      setTimeout(showLanding,800);
    } else {
      toast("Erro: "+(d.error||"tente de novo"),"r");
      if(btn){ btn.disabled=false; btn.textContent="Sim, deletar"; }
    }
  }catch(e){
    toast("Erro de rede: "+e.message,"r");
    if(btn){ btn.disabled=false; btn.textContent="Sim, deletar"; }
  }
}


// ═══════════════════════════════════════════
//  BANNER / TOAST
// ═══════════════════════════════════════════

// ── Desktop: arrastar com mouse + scroll do wheel nas barras horizontais
// (aba de categorias/planilhas, tabs da caixa de entrada, ranking, chips) ──
(function(){
  const HSCROLL_SEL='.stabs, .inbox-tabs, .rank-tabs, .cat-chips-row, #ia-suggestions';
  let dragEl=null,startX=0,startScroll=0,moved=false;
  function findScroller(t){return t&&t.closest?t.closest(HSCROLL_SEL):null;}
  document.addEventListener("mousedown",(e)=>{
    const el=findScroller(e.target);if(!el)return;
    dragEl=el;startX=e.pageX;startScroll=el.scrollLeft;moved=false;
    el.classList.add("hscroll-dragging");
  });
  document.addEventListener("mousemove",(e)=>{
    if(!dragEl)return;
    const dx=e.pageX-startX;
    if(Math.abs(dx)>3)moved=true;
    dragEl.scrollLeft=startScroll-dx;
  });
  function endDrag(){if(dragEl)dragEl.classList.remove("hscroll-dragging");dragEl=null;}
  document.addEventListener("mouseup",endDrag);
  document.addEventListener("mouseleave",endDrag);
  document.addEventListener("click",(e)=>{
    if(moved&&findScroller(e.target)){e.stopPropagation();e.preventDefault();moved=false;}
  },true);
  document.addEventListener("wheel",(e)=>{
    const el=findScroller(e.target);if(!el)return;
    if(el.scrollWidth>el.clientWidth&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){
      el.scrollLeft+=e.deltaY;e.preventDefault();
    }
  },{passive:false});
})();
// 🧹 v205 LOTE 23: showBanner() REMOVIDA — zero chamadores em todo o repo
// (conferido por grep em app.js, index.html, admin.html e nos módulos), e
// ela era a única função do front cuja API era "me passe HTML pronto":
// recebia `html` e um `action` que virava atributo onclick, sem escape
// possível. Código morto que só servia pra manter 2 exceções na guarda
// de XSS. O elemento #banner continua no HTML, agora sem escritor.
function toast(msg,type=""){const w=g("#tw");const el=document.createElement("div");el.className="t"+(type?" "+type:"");el.textContent=msg;w.appendChild(el);requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.add("show")));setTimeout(()=>{el.classList.remove("show");setTimeout(()=>el.remove(),300);},2800);}

// ═══════════════════════════════════════════
//  UTILS
// ═══════════════════════════════════════════
function mkSkels(n){return Array(n).fill(0).map(()=>`<div style="padding:11px 12px;border-bottom:1px solid var(--border)"><div class="skel" style="height:13px;width:70%;margin-bottom:5px"></div><div class="skel" style="height:11px;width:50%;margin-bottom:5px"></div><div style="display:flex;gap:5px"><div class="skel" style="height:17px;width:50px;border-radius:20px"></div><div class="skel" style="height:17px;width:40px;border-radius:20px"></div></div></div>`).join("");}

// Infinite scroll
const obs=new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)return;if(!sLoading&&!sDone)loadSheetMeta();},{threshold:0.1,rootMargin:"200px"});
addEventListener("DOMContentLoaded",()=>{
  const s=document.createElement("div");s.id="scroll-sentinel";
  const lm=g("#lmore");if(lm&&lm.parentNode){lm.parentNode.insertBefore(s,lm.nextSibling);obs.observe(s);}
  // Fix viewport height on mobile
  const setVH=()=>document.documentElement.style.setProperty("--dvh",window.innerHeight*0.01+"px");
  setVH();window.addEventListener("resize",setVH);
});

// ══════════════════════════════════════════════════
//  PWA — Service Worker + Ícones + Banner de Instalação
// ══════════════════════════════════════════════════

// Ícones do PWA são arquivos PNG estáticos (icon-192.png, icon-512.png etc.)
// servidos direto pelo servidor — nada de canvas nem interceptação pelo SW.

// Registro do Service Worker
if("serviceWorker" in navigator){
  window.addEventListener("load",()=>{
    navigator.serviceWorker.register("/sw.js",{scope:"/"})
      .then(reg=>{
        console.debug("[PWA] SW registrado:",reg.scope);
        reg.addEventListener("updatefound",()=>{
          const nw=reg.installing;
          if(!nw)return;
          nw.addEventListener("statechange",()=>{
            if(nw.state==="installed"&&navigator.serviceWorker.controller){
              // Há atualização disponível — exibe toast suave
              toast("Atualização disponível — recarregue ↻","");
            }
          });
        });
      })
      .catch(err=>console.warn("[PWA] SW falhou:",err));
  });
}

// ══════════════════════════════════════════
//  PWA INSTALL — aba "Baixar App" (v110)
// ══════════════════════════════════════════
// v198 LOTE 16: o FAB flutuante (e o CSS #pwa-fab* que o vestia) foi removido
// junto com _createInstallFab/showInstallFab/hideInstallFab/showInstallBanner/
// hideInstallBanner — o botão saiu da tela no v110 ("não pode ficar sempre
// incomodando") e sobrou uma cadeia de 5 funções que só chamavam a si mesmas,
// 2 delas já no-op. O caminho real é installAppClick(), na aba "Baixar App".
let _deferredPrompt=null;

async function installAppClick(){
  try{
    if(_deferredPrompt){
      _deferredPrompt.prompt();
      const c=await _deferredPrompt.userChoice;
      if(c&&c.outcome==="accepted")_deferredPrompt=null;
      return;
    }
  }catch(e){}
  const isIos=/iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone=window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches;
  if(standalone||window.navigator.standalone){toast("✅ O app já está instalado neste aparelho!","g");return;}
  _mostraInstrucaoApp(isIos);
}
// Instrução FIXA (não some sozinha como o toast): navegador sem prompt automático precisa do passo a passo na tela.
function _mostraInstrucaoApp(isIos){
  let o=document.getElementById("app-inst-ov");if(o)o.remove();
  o=document.createElement("div");o.id="app-inst-ov";o.setAttribute("role","dialog");o.setAttribute("aria-modal","true");
  o.style.cssText="position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px";
  o.innerHTML=`<div style="background:var(--bg,#fff);color:var(--text,#111);border-radius:16px;max-width:380px;width:100%;padding:20px;box-shadow:0 10px 40px rgba(0,0,0,.35)"><div style="font-size:18px;font-weight:800;margin-bottom:10px">📲 ${t("ai_t")}</div><div style="font-size:14px;line-height:1.55;margin-bottom:14px">${t(isIos?"ai_ios":"ai_and")}</div><button class="btn btn-primary" style="width:100%" onclick="document.getElementById('app-inst-ov').remove()">${t("ai_ok")}</button></div>`;
  o.addEventListener("click",e=>{if(e.target===o)o.remove();});
  document.addEventListener("keydown",function esc(e){if(e.key==="Escape"){const x=document.getElementById("app-inst-ov");if(x)x.remove();document.removeEventListener("keydown",esc);}});
  document.body.appendChild(o);
}
window.addEventListener("beforeinstallprompt",e=>{
  e.preventDefault();
  _deferredPrompt=e;
});
window.addEventListener("appinstalled",()=>{
  _deferredPrompt=null;
  toast("App instalado com sucesso! 🎉","g");
});

// (v199 LOTE 18: o "estado de leitura da inbox" — `_READ_IDS`,
// `_loadReadState`, `_loadReadStateFromServer` e `_saveReadState` — saiu
// inteiro. Era um laço fechado: escrevia no localStorage um conjunto de IDs de
// e-mail que NENHUMA tela lia, alimentado por um `readEmailIds` que o servidor
// só tinha porque a leitura de caixa de entrada existiu um dia. Este app só
// envia — o escopo é gmail.send e não há aba de respostas.)

// 🚫 v189 LOTE 7 (decisão do dono): O SITE NÃO PEDE MAIS PERMISSÃO DE
// NOTIFICAÇÃO. Aqui viviam `renderPushAsk` (o convite "🔔 Quer saber NA HORA
// em que seu plano for ativado?" na tela de Pedido enviado e no robô ligado),
// `requestPushPermission` e `dismissNotifBanner`. Nada nesta reconstrução
// envia notificação: não há Web Push (pushToUser é no-op, PUSH_ENABLED=false,
// sem VAPID nem rota /api/push/*) e o único `new Notification` do app era o
// de TESTE, disparado na hora em que a permissão era concedida. Ou seja: o
// site pedia uma permissão que nunca usaria, no momento mais sensível da
// jornada (logo depois do Pix), e prometia um aviso que jamais chegaria.
// PROIBIDO recriar o convite antes de existir um canal de verdade.

// ── Modal Envio Automático ──────────────────────────────
// ── Seleção de e-mails de envio no wizard do Automático ──────────────────
// Mostra principal + extras conectados; padrão: todos marcados. O rodízio no
// servidor alterna 1 a 1 SÓ entre os marcados (se o principal for desmarcado,
// ele nunca é usado — caso de conta principal bloqueada pelo Gmail).
function renderAutoSenders(){
  const box=g("#auto-senders-box"), list=g("#auto-senders-list");
  if(!box||!list) return;
  const extras=(U.senderEmails||[]).filter(s=>s.active!==false);
  // 🐛 v172c: value continua U.email (sentinela que o servidor/allowlist já
  // espera) — só o RÓTULO mostrado troca pro Gmail real quando conectado.
  const all=[{email:U.email,label:U.gmailEmail||U.email,principal:true},...extras.map(s=>({email:s.email,label:s.email,principal:false,tokenExpired:!!s.tokenExpired}))];
  // 📧 ORDEM DO DONO (13/09/2026 — "deixa claro que só funciona com mais de
  // 1 e-mail dependendo da conta"): quantos e-mails cabem é do PLANO —
  // grátis 0 · Manual/Turbo 1 · Máximo 2 · admin 6 (getMaxSenders no
  // servidor; senderMax no /api/status). Legenda sempre visível diz o teto
  // real de QUEM está logado, pra ninguém achar que é bug quando só vê 1
  // e-mail, nem confundir "meu" limite com o do admin.
  const hint=g("#auto-senders-hint");
  const max=(typeof U.senderMax==="number")?U.senderMax:1;
  if(hint)hint.textContent=(U.isAdmin?t('snd_hint_admin'):max>=2?t('snd_hint_dp'):max===1?t('snd_hint_1'):t('snd_hint_0')).replace("{n}",String(max));
  const listWrap=g("#auto-senders-list-wrap");
  if(all.length<2){
    // Só 1 e-mail disponível: mostra a legenda mesmo assim (explica o
    // porquê), esconde a lista/checkboxes (não faz sentido escolher entre
    // 1 opção só, nem explicar "revezamento" que não vai acontecer).
    box.style.display="block";
    if(listWrap)listWrap.style.display="none";
    list.innerHTML="";
    window._autoSenders=null;
    return;
  }
  box.style.display="block";
  if(listWrap)listWrap.style.display="";
  list.innerHTML=all.map((s,i)=>`
    <label style="display:flex;align-items:center;gap:9px;background:var(--sf);border:1px solid var(--border2);border-radius:9px;padding:9px 11px;cursor:pointer">
      <input type="checkbox" class="auto-sender-chk" value="${esc(s.email)}" ${s.tokenExpired?"":"checked"} style="width:16px;height:16px;accent-color:#7c3aed">
      <span style="flex:1;min-width:0;font-size:12.5px;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.label||s.email)}</span>
      ${s.principal?'<span style="font-size:9px;font-weight:800;padding:2px 6px;border-radius:5px;background:rgba(124,58,237,.15);color:#a78bfa">PRINCIPAL</span>':''}
      ${s.tokenExpired?'<span style="font-size:9px;font-weight:800;padding:2px 6px;border-radius:5px;background:rgba(239,68,68,.15);color:#f87171">RECONECTAR</span>':''}
    </label>`).join("");
}
function getSelectedAutoSenders(){
  const chks=document.querySelectorAll(".auto-sender-chk:checked");
  if(!chks.length) return null;
  const sel=[...chks].map(c=>c.value);
  const extras=(U.senderEmails||[]).filter(s=>s.active!==false);
  // se marcou todos, não precisa mandar (comportamento padrão)
  if(sel.length===1+extras.length) return null;
  return sel;
}

let _autoModalHistoryPushed=false;
function _autoModalPushHistory(){
  // Empurra um estado de histórico ao abrir o modal, assim o botão Voltar do
  // Android/navegador fecha o modal em vez de sair do app ou trocar de tela.
  if(_autoModalHistoryPushed)return;
  _autoModalHistoryPushed=true;
  try{history.pushState({view:curView,modal:"auto"},"",location.pathname+location.search);}catch(e){}
}
async function openAutoModal(){
  // ── Se envio já está ativo: abre direto o painel de monitoramento ──
  if(U.autoJob && U.autoJob.active){
    const ov=g("#auto-modal-overlay");if(!ov)return;
    ov.style.display="block";
    document.body.style.overflow="hidden";
    _autoModalPushHistory();
    ov.addEventListener("touchmove",_autoModalTouchStop,{passive:false});
    setTimeout(()=>{
      updateAutoUI();
      if(typeof loadAutoLogs==="function")loadAutoLogs();
    },50);
    return;
  }

  // ── Sempre busca perfis frescos do servidor antes de verificar pré-requisitos ──
  // v231: via _refreshProfiles() — uma sessão caída (401) não pode mais
  // apagar o perfil de quem já tem um só porque essa checagem falhou aqui,
  // bem na porta de entrada do Envio Automático (a tela mais usada do site).
  try{ loadDynamicSheets(); }catch(e){}
  try{ renderAutoSenders(); }catch(e){}
  await _refreshProfiles();

  const profiles=UPROFILES.filter(p=>p.active!==false);
  const hasCv=DOCS.some(c=>(c.cvType||"resume")==="resume");

  if(profiles.length===0){
    if(confirm("Para usar o Envio Automático você precisa criar ao menos um perfil de currículo.\n\nDeseja criar agora?")){
      sv("profile");
      setTimeout(()=>{switchProfileTab("profiles");setTimeout(openProfileEditor,200);},100);
    }
    return;
  }
  // Verifica currículo — só bloqueia se NENHUM perfil tem PDF e DOCS também está vazio
  const _hasCvInProfiles=profiles.some(p=>p.resumeIdx||p.cvs?.some(c=>c.cvType==="resume"));
  if(!hasCv&&!_hasCvInProfiles){
    if(confirm("Você não tem currículo enviado. O envio automático precisa de um currículo vinculado a um perfil.\n\nDeseja criar/editar um perfil agora?")){
      sv("profile");
      setTimeout(()=>{switchProfileTab("profiles");setTimeout(openProfileEditor,200);},100);
    }
    return;
  }

  const ov=g("#auto-modal-overlay");if(!ov)return;
  ov.style.display="block";
  document.body.style.overflow="hidden";
  _autoModalPushHistory();
  // Mostra aviso Gmail apenas com 1 conta e se usuário não dispensou
  const warnEl=g("#gmail-risk-warn");
  if(warnEl){
    const numSenders=(U.senderEmails||[]).filter(s=>s.active!==false).length;
    const dismissed=localStorage.getItem("h2b-gmail-warn-dismissed")==="1";
    warnEl.style.display=(numSenders<1&&!dismissed)?"block":"none";
  }
  setTimeout(()=>{
    if(typeof loadAutoView==="function")loadAutoView();
    else if(typeof _renderAutoProfilesPanel==="function")_renderAutoProfilesPanel();
  },50);
  ov.addEventListener("touchmove",_autoModalTouchStop,{passive:false});
}

function _autoModalTouchStop(e){
  const inner=g("#auto-modal-inner");
  if(inner&&inner.contains(e.target))return; // permite scroll interno
  e.preventDefault();
}
function closeAutoModal(fromBack){
  const ov=g("#auto-modal-overlay");if(!ov)return;
  ov.style.display="none";
  document.body.style.overflow="";
  ov.removeEventListener("touchmove",_autoModalTouchStop);
  // Se fechou pelo X/clique fora (não pelo botão Voltar), consome o estado
  // empurrado no histórico pra não deixar uma entrada "fantasma" pra trás.
  if(_autoModalHistoryPushed){
    _autoModalHistoryPushed=false;
    if(!fromBack){try{history.back();}catch(e){}}
  }
  // Resetar estado visual para não mostrar dados antigos na próxima abertura
  const prog=g("#rc-prog2")||g("#rc-prog");if(prog)prog.style.display="none";
  const fill=g("#rc-prog-fill");if(fill)fill.style.width="0%";
  // Ocultar o banner gmail ao fechar (será reavaliado ao reabrir)
  const warn=g("#gmail-risk-warn");if(warn)warn.style.display="none";
}
// ── Interceptação sv("auto") → modal: consolidada na função sv() original ──

// ── Render Home ───────────────────────────────────────────
// ── Guia inteligente "Próximo passo" na home (aditivo, falha em silêncio) ──
// v89 (reestruturação parte 2 — Home): o subtítulo do hero era texto fixo
// ("Pronto para enviar candidaturas hoje?"). Agora mostra o STATUS REAL do
// usuário — robô trabalhando, quantas já enviou hoje, ou quantos envios
// ainda tem — informação de verdade em vez de enfeite. Falha em silêncio.
function renderHeroStatus(){
  try{
    const el=g("#home-hero-status");if(!el||!U.connected)return;
    const auto=U.autoJob;
    if(auto&&auto.active){
      const q=auto.queueSize||0;
      el.innerHTML=`🤖 Seu robô está <b style="color:#fff">trabalhando agora</b>${q?` — ${q} vaga${q>1?'s':''} na fila`:''}.`;
      return;
    }
    const sentToday=(U.todaySentManual||0)+(U.todaySentAuto||0);
    if(sentToday>0){
      el.innerHTML=`✅ Você já enviou <b style="color:#fff">${sentToday} candidatura${sentToday>1?'s':''}</b> hoje. Continue assim!`;
      return;
    }
    const rem=(U.manualRemaining!=null?U.manualRemaining:0);
    if(rem>0){
      el.innerHTML=`Você tem <b style="color:#fff">${rem} envio${rem>1?'s':''}</b> disponíve${rem>1?'is':'l'} hoje. Bora se candidatar? 🚀`;
      return;
    }
    el.textContent="Bem-vindo(a) de volta! Pronto para enviar muitas candidaturas hoje?";
  }catch(e){}
}
function renderNextStep(){
  const box=g("#home-next-step");if(!box)return;
  if(!U.connected){box.style.display="none";return;}
  const profiles=(UPROFILES&&UPROFILES.length?UPROFILES:(U.profiles||[])).filter(p=>p&&p.active!==false);
  const hasProfile=profiles.length>0;
  const hasCv = profiles.some(p=>p.resumeIdx||(p.cvs&&p.cvs.some(c=>c.cvType==="resume"))) || (typeof DOCS!=="undefined"&&DOCS&&DOCS.some(c=>(c.cvType||"resume")==="resume"));
  const sentToday=U.todaySentManual||0;
  const autoActive=!!(U.autoJob&&U.autoJob.active);
  let step=null;
  // ⚠️ v185 LOTE 3: quem NÃO tem plano pago ativo não consegue enviar NADA
  // (free é 0/0 desde o v172) — mandar essa pessoa "buscar vagas" ou
  // "ativar o automático" é mandar pra uma parede. O 1º ramo passa a ser o
  // gate oficial do servidor (U.needsPlan, o MESMO campo que o /api/send e o
  // /api/auto/start usam). NUNCA usar U.plan==='free' aqui: getPlan() devolve
  // "vipro" pra quem só tem o automático, e foi essa a armadilha do v177-FIX8.
  if(!U.isAdmin && U.needsPlan){
    step={icon:"⭐",ic:"var(--purple)",bg:"var(--purplel)",bd:"var(--purpleb)",title:t('ns0_t'),sub:t('ns0_s'),cta:t('ns0_c'),act:"goPlans"};
  } else if(!hasProfile){
    step={icon:"📝",ic:"var(--blue)",bg:"var(--bluel)",bd:"var(--blueb)",title:t('ns1_t'),sub:t('ns1_s'),cta:t('ns1_c'),act:"goProfile"};
  } else if(!hasCv){
    step={icon:"📎",ic:"var(--amber)",bg:"var(--amberl)",bd:"var(--amberb)",title:t('ns2_t'),sub:t('ns2_s'),cta:t('ns2_c'),act:"goProfile"};
  } else if(sentToday===0 && !autoActive){
    step={icon:"🚀",ic:"var(--green)",bg:"var(--greenl)",bd:"var(--greenb)",title:t('ns3_t'),sub:t('ns3_s'),cta:t('ns3_c'),act:"goJobs"};
  } else if((U.manualLimit||0)>0 && (U.manualRemaining||0)<=0){
    step={icon:"⭐",ic:"var(--purple)",bg:"var(--purplel)",bd:"var(--purpleb)",title:t('ns4_t'),sub:t('ns4_s'),cta:t('ns4_c'),act:"goPlans"};
  } else if(U.plan!=="free" && !autoActive){
    step={icon:"🤖",ic:"var(--purple)",bg:"var(--purplel)",bd:"var(--purpleb)",title:t('ns5_t'),sub:t('ns5_s'),cta:t('ns5_c'),act:"goAuto"};
  }
  if(!step){box.style.display="none";box.innerHTML="";return;}
  const acts={goProfile:"sv('profile');setTimeout(function(){try{switchProfileTab('profiles')}catch(e){}},120)",goJobs:"sv('jobs')",goPlans:"sv('plans')",goAuto:"sv('auto')"};
  box.style.display="block";
  box.innerHTML=`<div style="background:${step.bg};border:1.5px solid ${step.bd};border-radius:14px;padding:13px 14px;display:flex;align-items:center;gap:12px">
    <div style="width:42px;height:42px;border-radius:12px;background:var(--surface);display:flex;align-items:center;justify-content:center;font-size:21px;flex-shrink:0;box-shadow:0 2px 8px rgba(0,0,0,.06)">${step.icon}</div>
    <div style="flex:1;min-width:0">
      <div style="font-size:10px;font-weight:800;color:${step.ic};text-transform:uppercase;letter-spacing:.05em;margin-bottom:1px">Próximo passo</div>
      <div style="font-size:14px;font-weight:800;color:var(--text);line-height:1.25">${step.title}</div>
      <div style="font-size:11.5px;color:var(--t2);line-height:1.35;margin-top:2px">${step.sub}</div>
    </div>
    <button onclick="${acts[step.act]}" style="background:${step.ic};color:#fff;border:none;border-radius:10px;padding:9px 13px;font-size:12px;font-weight:800;cursor:pointer;font-family:inherit;white-space:nowrap;flex-shrink:0">${step.cta} →</button>
  </div>`;
}
// ── Card "pedido em análise" (2026-07) ──────────────────────────────────
// Antes: depois de mandar o comprovante, a única confirmação era uma tela
// que aparecia uma vez e sumia — se a pessoa fechasse o app e voltasse depois,
// não tinha mais nenhum lembrete de que o pagamento estava sendo revisado.
// A ativação continua manual (analisada por Andrio/Diego), então isso não
// acelera a aprovação — só deixa claro, sempre que a pessoa abrir o app, que
// o pedido está na fila e não foi esquecido. Cache simples em memória
// (_pendingOrderCache) pra não bater na API toda hora que a Home renderiza.
let _pendingOrderCache=undefined; // undefined=ainda não checou, null=checou e não tem nada a contar, obj=pedido
let _pendingOrderCacheEm=0;         // quando o cache foi montado (envelhece em 5min)
let _pedidoCanceladoDispensado=null; // id que o usuário fechou no X (só nesta sessão)
const WA_SUPORTE="https://wa.me/5553981453496";
async function renderPendingOrderCard(){
  const box=g("#home-pending-order");if(!box)return;
  if(!U.connected){box.style.display="none";return;}
  // v185 LOTE 3: o cache vivia pra sempre — pedido aprovado (ou cancelado
  // pelo robô do v178) continuava anunciado como "em análise" até a pessoa
  // recarregar o app. Agora ele envelhece em 5min e é invalidado na hora em
  // que o /api/status muda plano/gate (applyStatus).
  if(_pendingOrderCache!==undefined&&Date.now()-_pendingOrderCacheEm>5*60_000)_pendingOrderCache=undefined;
  if(_pendingOrderCache===undefined){
    box.style.display="none"; // evita "flash" enquanto busca
    try{
      const r=await fetch("/api/pedidos",{credentials:"include"});
      const d=await jsonSafe(r);
      // ⚠️ Antes era .find(status==="pendente") — dependia da ORDEM em que a
      // lista chegou e IGNORAVA o pedido cancelado: quem teve o pedido
      // recusado (comprovante com valor divergente é cancelado sozinho desde
      // o v178) simplesmente sumia da Home, sem NENHUM aviso, e ficava
      // esperando um plano que nunca vinha. Agora vale o pedido MAIS RECENTE
      // entre pendente e cancelado, e o cancelado só aparece por 7 dias.
      const cand=(d?.pedidos||[]).filter(p=>p&&(p.status==="pendente"||(p.status==="cancelado"&&(Date.now()-(p.createdAt||0))<7*86400_000)))
        .sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
      _pendingOrderCache=cand[0]||null;
    }catch(e){_pendingOrderCache=null;}
    _pendingOrderCacheEm=Date.now();
    if(curView==="home")renderPendingOrderCard(); // reexibe já com o dado (se ainda na Home)
    return;
  }
  if(!_pendingOrderCache){box.style.display="none";return;}
  const p=_pendingOrderCache;
  if(p.status==="cancelado"&&_pedidoCanceladoDispensado===p.id){box.style.display="none";return;}
  const planLbl=p.plano?planNomePedido(p.plano):"seu pedido";
  const dt=p.createdAt?new Date(p.createdAt).toLocaleDateString("pt-BR",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"}):"";
  const cancelado=p.status==="cancelado";
  const motivo=cancelado?String(p.motivoCancelamento||"").slice(0,220):"";
  box.style.display="block";
  box.innerHTML=`<div style="background:${cancelado?"linear-gradient(135deg,#fef2f2,#fee2e2)":"linear-gradient(135deg,#fffbeb,#fef3c7)"};border:1.5px solid ${cancelado?"#fca5a5":"#fcd34d"};border-radius:14px;padding:13px 14px;display:flex;align-items:flex-start;gap:12px">
    <div style="width:42px;height:42px;border-radius:12px;background:#fff;display:flex;align-items:center;justify-content:center;font-size:21px;flex-shrink:0;box-shadow:0 2px 8px rgba(0,0,0,.06)">${cancelado?"❌":"⏳"}</div>
    <div style="flex:1;min-width:0">
      <div style="font-size:10px;font-weight:800;color:${cancelado?"#991b1b":"#92400e"};text-transform:uppercase;letter-spacing:.05em;margin-bottom:1px">${cancelado?esc(t('po_canc')):esc(t('po_pend'))}</div>
      <div style="font-size:14px;font-weight:800;color:var(--text);line-height:1.25">${esc(planLbl)} ${cancelado?esc(t('po_canc_t')):esc(t('po_pend_t'))}</div>
      <div style="font-size:11.5px;color:var(--t2);line-height:1.35;margin-top:2px">${cancelado
        ?(motivo?esc(t('po_motivo'))+": <strong>"+esc(motivo)+"</strong><br>":"")+esc(t('po_canc_s'))
        :esc(t('po_pend_s'))+(dt?" · "+esc(dt):"")}</div>
      <div style="margin-top:7px;display:flex;gap:8px;flex-wrap:wrap">
        ${cancelado?`<button onclick="sv('plans')" style="background:var(--purple);color:#fff;border:none;border-radius:9px;padding:7px 12px;font-size:12px;font-weight:800;cursor:pointer;font-family:inherit">${esc(t('po_refazer'))}</button>`:""}
        <a href="${esc(WA_SUPORTE)}" target="_blank" rel="noopener noreferrer" style="background:#fff;border:1px solid var(--border2);color:var(--t2);border-radius:9px;padding:7px 12px;font-size:12px;font-weight:700;text-decoration:none;display:inline-flex;align-items:center;gap:5px">💬 ${esc(t('po_wa'))}</a>
      </div>
    </div>
    ${cancelado?`<button onclick="dispensarPedidoCancelado('${esc(p.id)}')" aria-label="${esc(t('po_fechar'))}" title="${esc(t('po_fechar'))}" style="background:none;border:none;color:var(--t3);font-size:18px;cursor:pointer;line-height:1;padding:2px 4px;min-width:44px;min-height:44px">×</button>`:""}
  </div>`;
}
// O card vermelho não pode virar permanente: o X some com ele nesta sessão
// (e o pedido continua visível em "Meus pagamentos", que é o registro real).
function dispensarPedidoCancelado(id){
  _pedidoCanceladoDispensado=id;
  const box=g("#home-pending-order");if(box)box.style.display="none";
}
// ══ ATIVIDADE RECENTE — últimos envios reais do HIST (nunca inventa: sem histórico, mostra o vazio honesto) ══
function renderHomeActivity(){
  const box=g("#home-activity-list");if(!box)return;
  const items=(HIST||[]).slice(0,5);
  if(!items.length){box.innerHTML=`<div style="font-size:12px;color:var(--t3);padding:10px 2px">Suas próximas candidaturas e novidades aparecem aqui.</div>`;return;}
  box.innerHTML=items.map((h,i)=>{
    const isAuto=h.type==="auto";
    const bb=i===items.length-1?"":"border-bottom:1px solid var(--border)";
    return `<div style="display:flex;align-items:center;gap:10px;padding:8px 2px;${bb}">
      <div style="width:32px;height:32px;border-radius:9px;background:${isAuto?"var(--purplel,#ede9fe)":"var(--greenl,#dcfce7)"};display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0">${isAuto?"🤖":"✈️"}</div>
      <div style="flex:1;min-width:0">
        <div style="font-size:12px;font-weight:700;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(h.job||"–")}${h.company?" · "+esc(h.company):""}</div>
        <div style="font-size:10.5px;color:var(--t3);margin-top:1px">${esc(h.date||"")}</div>
      </div>
    </div>`;
  }).join("");
}
function renderHome(){
  // 🩹 v203 LOTE 21 (BUG REAL DE PRODUÇÃO, achado na revisão no Chromium): o
  // v198 LOTE 16 apagou `function _showWelcome()` e deixou a CHAMADA aqui, na
  // PRIMEIRA linha do renderHome — ReferenceError a cada abertura da Home, que
  // derrubava a função inteira: status do herói, atividade recente, próximo
  // passo, card do pedido pendente e os 3 números da tela nunca renderizavam.
  try{renderHeroStatus();}catch(e){}
  try{renderHomeActivity();}catch(e){}
  try{renderNextStep();}catch(e){}
  try{updateGmailPrompts();}catch(e){}
  try{renderPendingOrderCard();}catch(e){}
  try{_lrRenderWelcome();}catch(e){}
  // Stats — Vagas Disponíveis (cache de loadDynamicSheets) + Empresas Contatadas (HIST únicas)
  const sj=g("#home-stat-jobs");
  if(sj)sj.textContent=typeof window._sheetsTotalCount==="number"?window._sheetsTotalCount.toLocaleString("pt-BR"):"–";
  const sc=g("#home-stat-companies");
  if(sc){const uniq=new Set(HIST.map(h=>(h.company||"").trim().toLowerCase()).filter(Boolean));sc.textContent=uniq.size.toLocaleString("pt-BR");}
  const st2=g("#home-stat-total");if(st2)st2.textContent=(U.totalSent||HIST.length||0).toLocaleString("pt-BR");
  const sa2=g("#home-stat-auto");if(sa2)sa2.textContent=String(U.todaySentAuto??0);

  // ── Banner VIP expirando — DESATIVADO a pedido do Andrio (28/06/2026) ──
  // Estava fixo no topo (position:fixed) cobrindo o header → "atrapalhando".
  // A renovação continua disponível pela aba "Planos" e pelo card da Home,
  // então remover esta barra não tira o caminho de renovar. Para reativar,
  // basta restaurar o bloco de _daysLeft<=3 que estava aqui.
  const _vipBanner=g("#vip-expiry-banner");
  if(_vipBanner) _vipBanner.style.display="none";

  // Saudação por hora
  const hr=new Date().getHours();
  const gr=hr>=6&&hr<12?t('greet_m'):hr>=12&&hr<18?t('greet_t'):hr>=18?t('greet_n'):t('greet_d'); // 🌐 Etapa 1
  const gEl=g("#home-greeting");const nEl=g("#home-name");
  if(gEl)gEl.textContent=gr;
  if(nEl)nEl.textContent=U.name||U.email||"–";
  // Avatar
  const av=g("#home-avatar");if(av){if(U.picture){av.innerHTML=`<img alt="" referrerpolicy="no-referrer" src="${esc(U.picture)}" style="width:100%;height:100%;object-fit:cover">`;}else{av.textContent=(U.name||"?")[0].toUpperCase();}}
  // Atualizar avatar na bottom nav
  const bnAv=g("#bn-av");if(bnAv){if(U.picture){bnAv.innerHTML=`<img alt="" referrerpolicy="no-referrer" src="${esc(U.picture)}" style="width:100%;height:100%;object-fit:cover;border-radius:50%">`;}else{bnAv.innerHTML=`<span style="font-size:13px;font-weight:800;color:#fff">${esc((U.name||"?")[0].toUpperCase())}</span>`;}}
  // Badge do plano
  const planRow=g("#home-plan-row");if(planRow){
    let badges=planBadgeHTML();
    if(U.autoJob?.active)badges+=` <span class="tag" style="background:linear-gradient(135deg,#f5f3ff,#ede9fe);color:var(--purple);border-color:var(--purpleb);font-size:10px;white-space:nowrap;animation:pulse 2s infinite">🤖 Auto Ativo</span>`;
    planRow.innerHTML=badges;
  }
  // Label plano em conta — layout do print usa subtítulo fixo; o nome do plano
  // já aparece no badge do hero (planBadgeHTML), então não sobrescreve mais.
  maybePromptReview(U.totalSent||HIST.length||0);
  // Card Auto
  const ac=g("#home-auto-card");const at=g("#home-auto-title");const as=g("#home-auto-sub");const ai=g("#home-auto-icon");
  if(ac){
    // v167: cor do card SEMPRE via classe (.finished/.inactive), nunca mais
    // style.background inline — uma classe antiga nunca deixa background
    // inline "grudado" pra trás, e o CSS (que já é !important) tem como
    // vencer de verdade em qualquer estado, incl. o "concluído" (verde).
    ac.style.background="";
    if(U.autoJob?.active){
      ac.className="home-auto-card";
      const qSz=U.autoJob.queueSize||0;
      const sentToday=U.todaySentAuto||0;
      const statusTxt=U.autoJob.status==="waiting_interval"?"⏳ Aguardando intervalo...":
                      U.autoJob.status==="sending"?"📤 Enviando agora...":
                      U.autoJob.status==="waiting_limit"?"📊 Limite atingido, retoma meia-noite":
                      "🟢 Ativo";
      if(at)at.textContent="🟢 Auto Ativo — "+statusTxt;
      if(as)as.textContent=`✅ ${sentToday} enviados hoje · 📬 ${qSz} na fila`;
      if(ai)ai.textContent="🤖";
    }else if(U.autoJob?.status==="finished"){
      ac.className="home-auto-card finished";
      if(at)at.textContent="✅ Envio Concluído!";
      if(as)as.textContent=`${U.autoJob.originalCount||0} vagas processadas. Toque para reiniciar.`;
      if(ai)ai.textContent="✅";
    }else{
      ac.className="home-auto-card inactive";
      // v185 LOTE 3: pra quem não tem plano ativo, "Inicie o seu Automático"
      // é um convite pra um cadeado — o card-herói agora fala a verdade e
      // leva pra Planos (mesmo gate do servidor, U.needsPlan).
      const _semPlano=!U.isAdmin&&U.needsPlan;
      if(at){at.textContent=_semPlano?t('ha_semplano_t'):"🤖 Inicie o seu Automático";at.style.color="#fff";}
      if(as){as.innerHTML=_semPlano?esc(t('ha_semplano_s')):"Envie currículos enquanto você trabalha. Não garantimos a vaga — mas garantimos que seu currículo <strong>chegue ao empregador</strong>.";as.style.color="rgba(255,255,255,.92)";}
      if(ai)ai.textContent="🤖";
    }
  }
}

// 🚫 v189 LOTE 7: o card "Notificações" do Perfil (#notif-toggle-btn) não
// existe no HTML desta reconstrução — `_loadNotifState`/`_renderNotifToggle`
// giravam em falso e a mensagem deles ("Você será avisado de confirmação de
// comprovante, status do automático e novidades") era uma promessa sem canal.
// Removidos com o resto do convite de push.

// 🔇 v203 LOTE 21 (BUG REAL DE PRODUÇÃO, achado na revisão no Chromium): o
// v189 LOTE 7 removeu as DEFINIÇÕES do subsistema de som (SOUNDS,
// _selectedSound, _loadSoundPref/_saveSoundPref/_sndLabel) e deixou os
// CONSUMIDORES vivos — inclusive a chamada `_loadSoundPref()` no TOPO do
// arquivo. Isso estourava um ReferenceError no carregamento e MATAVA o
// resto do app.js: tudo que era `const` depois daquela linha (LANG_DICT,
// PIX_KEY/PIX_NAME, _curLang, _adminSettings…) ficava em TDZ pra sempre —
// a tela do Pix do checkout quebrava ao renderizar a chave. Aqui morre o
// resto do subsistema: playNotifSound/renderSoundSelector/selectSound não
// tinham como funcionar sem as definições, e o elemento
// #sound-selector-wrap não existe em nenhum HTML desde aquele commit.

// ══════════════════════════════════════════════════════════
//  NOTIFICAÇÕES LOCAIS (Notification API do navegador)
//  v-2026: não existe backend de Web Push real nesta reconstrução (sem
//  rotas /api/push/*, sem lib web-push, sem VAPID configurado) — o alerta
//  funciona só enquanto o app está aberto/conectado (som + Notification()
//  local de comprovante/automático/novidades). Removido o subsistema de
//  subscription VAPID que só chamava rotas inexistentes no servidor.
// ══════════════════════════════════════════════════════════

// 🚫 v189 LOTE 7: aqui morava o AUTO-REQUEST de permissão de notificação no
// primeiro login (`_autoPushSetup` + as chaves de controle por conta). Ele
// abria o pedido do navegador sozinho, 2,5s depois de entrar, e o toast de
// sucesso prometia avisos que o sistema nunca manda. Pedir permissão que
// nunca vai ser usada é o pior tipo de quebra de confiança — e ainda
// "queima" o pedido pra um dia em que exista push de verdade.

// ── Ouve mensagens do Service Worker (ex: navigate do notificationclick) ──
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("message", (e) => {
    const msg = e.data;
    if (!msg) return;
    if (msg.type === "navigate" && msg.url) {
      // Navega para a tela indicada pela notificação
      const url = new URL(msg.url, location.origin);
      const tab = url.searchParams.get("tab") || url.pathname.replace("/", "") || "";
      if (tab) setTimeout(() => sv(tab), 200);
    }
  });
}


// ══════════════════════════════════════════════════════════
//  PRIMEIRO LOGIN — mensagem de boas-vindas única
//  Controlada por U.onboarded (persistido no banco).
//  Após completar perfil + CV, /api/onboard é chamado
//  e onboarded=true nunca mais exibe a mensagem.
// ══════════════════════════════════════════════════════════
// v198 LOTE 16: _showFirstLoginWelcome() removida — zero chamadores desde
// que o wizard de onboarding saiu (v175). Quem não tem perfil é convidado
// pelo #cv-prompt-overlay, que é o caminho que existe.

// ── Inicialização ─────────────────────────────────────────

// (Captura de ?ref= removida — programa de indicação encerrado, KB-059)

;
/* ═══ bloco extraído ═══ */

// v209 (dono): demo falso removido — landing agora usa screenshots reais na seção "Veja o site por dentro" (index.html)
;
/* ═══ bloco extraído ═══ */

var _gwmTimer=null;
// Arma (ou re-arma) a leitura obrigatória: 7s de contagem + checkbox antes de liberar o botão.
// SEMPRE que o modal #gwm for exibido, esta função DEVE ser chamada — é ela que inicia o timer.
function _gwmArm(){
  var ck=document.getElementById("gwm-check");if(ck)ck.checked=false;
  var t=7,btn=document.getElementById("gwm-ok");
  if(btn){btn.disabled=true;btn.style.background="#cbd5e1";btn.style.cursor="not-allowed";btn.innerHTML='Leia acima… <span id="gwm-timer">7</span>s';}
  var el=document.getElementById("gwm-timer");
  clearInterval(_gwmTimer);
  window._gwmTimeOk=false;
  _gwmTimer=setInterval(function(){
    t--;if(el)el.textContent=String(t);
    if(t<=0){clearInterval(_gwmTimer);_gwmTimer=null;window._gwmTimeOk=true;gwmUpdateBtn();}
  },1000);
}
// 🔒 ordem do dono, 12/09/2026: este modal não é mais sobre LOGIN (login
// virou usuário+senha, sem Google nenhum) — é sobre CONECTAR o Gmail de
// ENVIO (/oauth/connect-send), que ainda passa pela tela de consentimento
// real do Google (com o aviso de app não-verificado) e continua exigindo
// o aceite de que o e-mail escolhido é permanente.
var _cgfsFromTab="plans";
function showGmailConnectWarnModal(fromTab){
  _cgfsFromTab=fromTab||"plans";
  fetch("/api/warmup",{credentials:"include"}).catch(function(){});
  var m=document.getElementById("gwm");
  // 🔒 se o modal de aviso obrigatório não existir na página (HTML velho em
  // cache, id renomeado por engano), NUNCA pular direto pro Google sem
  // consentimento — isso é o exato risco que este modal existe pra evitar.
  // Falha visível + recarrega a página (pega a versão nova do HTML) em vez
  // de seguir em silêncio.
  if(!m){toast("⚠️ Não foi possível carregar o aviso de conexão do Gmail. Atualizando a página…","r",5000);setTimeout(function(){location.reload();},1200);return;}
  m.style.display="flex";
  // 📧 v175 (ordem do dono): o e-mail cadastrado é o que o Google TEM que
  // receber — destaque com o endereço escrito (some pra conta legada sem ele).
  var eb=document.getElementById("gwm-email-block"),ee=document.getElementById("gwm-email");
  if(eb&&ee){if(U.emailContato){ee.textContent=U.emailContato;eb.style.display="block";}else eb.style.display="none";}
  _gwmArm();
}
function gwmUpdateBtn(){
  var btn=document.getElementById("gwm-ok"),ck=document.getElementById("gwm-check");
  if(!btn)return;
  // Defesa em profundidade: se o modal foi exibido por algum caminho que NÃO armou o timer
  // (_gwmTimeOk ainda undefined e nenhum timer rodando), arma agora em vez de travar para sempre.
  if(window._gwmTimeOk===undefined&&!_gwmTimer){_gwmArm();return;}
  var ok=window._gwmTimeOk&&ck&&ck.checked;
  btn.disabled=!ok;
  if(ok){btn.style.background="linear-gradient(135deg,#4f46e5,#7c3aed)";btn.style.cursor="pointer";btn.innerHTML="✅ Entendi — Conectar Gmail";}
  else if(window._gwmTimeOk){btn.style.background="#cbd5e1";btn.style.cursor="not-allowed";btn.innerHTML="Marque a caixinha acima ☝️";}
}
function gwmGo(){
  var ck=document.getElementById("gwm-check");
  if(!window._gwmTimeOk||!ck||!ck.checked)return;
  document.getElementById("gwm").style.display="none";
  gaEvent("gmail_connect_send_start",{fromTab:_cgfsFromTab});
  location.href="/oauth/connect-send?from="+encodeURIComponent(_cgfsFromTab);
}

;
/* ═══ bloco extraído ═══ */

var _termsChecked=false,_termsScrolled=false,_termsCallback=null;
function showTerms(callback){
  try{
    // Verificar sessionStorage (válido para esta sessão do browser)
    var sessionFlag = sessionStorage.getItem("h2b_terms_session");
    if(sessionFlag === "accepted"){if(callback)callback();return;}
    // Aceitar v3 OU v2 (não forçar quem já aceitou versão anterior)
    for(var key of ["h2b_terms_v3","h2b_terms_v2","h2b_terms_v1"]){
      var a = localStorage.getItem(key);
      if(a){
        try{
          var d=JSON.parse(a);
          // v3: válido 30 dias. v2/v1: válido 365 dias (respeitar aceite antigo)
          var maxAge = key==="h2b_terms_v3" ? 30*86400000 : 365*86400000;
          if(d.accepted && d.ts && (Date.now()-d.ts) < maxAge){
            sessionStorage.setItem("h2b_terms_session","accepted");
            if(callback)callback();return;
          }
        }catch(e2){}
      }
    }
  }catch(e){}
  _termsCallback=callback||null;_termsChecked=false;_termsScrolled=false;
  var chk=document.getElementById("terms-checkbox");if(chk)chk.checked=false;
  var btn=document.getElementById("terms-accept");if(btn)btn.classList.remove("active");
  var hint=document.getElementById("terms-scroll-hint");if(hint)hint.style.display="";
  var row=document.getElementById("terms-check-row");if(row)row.style.opacity=".5";
  var overlay=document.getElementById("terms-overlay");if(overlay)overlay.style.display="flex";
  var body=document.getElementById("terms-body");
  if(body){
    body.scrollTop=0;
    _termsScrolled=true;
    var h=document.getElementById("terms-scroll-hint");if(h)h.style.display="none";
    var r=document.getElementById("terms-check-row");if(r)r.style.opacity="1";
  }
}
function termsToggleCheck(){
  // Sempre habilitar — scroll não é obrigatório
  _termsScrolled = true;
  // Ler estado REAL do checkbox para evitar dessincronização
  var chk=document.getElementById("terms-checkbox");
  if(chk) _termsChecked = chk.checked = !chk.checked;
  else _termsChecked = !_termsChecked;
  var btn=document.getElementById("terms-accept");
  if(btn){
    if(_termsChecked){
      btn.classList.add("active");
      btn.style.cursor="pointer";
      btn.style.pointerEvents="auto";
    } else {
      btn.classList.remove("active");
      btn.style.cursor="not-allowed";
    }
  }
  // Remover hint de rolagem se ainda existir
  var hint=document.getElementById("terms-scroll-hint");
  if(hint) hint.style.display="none";
  var row=document.getElementById("terms-check-row");
  if(row) row.style.opacity="1";
}
function termsAccept(){
  // Aceitar independente de _termsChecked — ler estado real do checkbox
  var chk=document.getElementById("terms-checkbox");
  if(chk && chk.checked) _termsChecked=true;
  if(!_termsChecked){
    // Forçar aceite com um clique extra — marcar e ativar
    _termsChecked=true;
    if(chk) chk.checked=true;
    var btn=document.getElementById("terms-accept");
    if(btn) btn.classList.add("active");
  }
  try{
    localStorage.setItem("h2b_terms_v3",JSON.stringify({
      accepted:true,ts:Date.now(),date:new Date().toISOString(),version:"3.0",
      ua:navigator.userAgent.slice(0,200)
    }));
    sessionStorage.setItem("h2b_terms_session","accepted");
    fetch("/api/accept-terms",{method:"POST",credentials:"include",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({version:"3.0",ts:Date.now()})
    }).catch(function(){});
  }catch(e){}
  var overlay=document.getElementById("terms-overlay");if(overlay)overlay.style.display="none";
  if(_termsCallback)_termsCallback();
  _termsCallback=null;
}
function termsDecline(){
  var overlay=document.getElementById("terms-overlay");if(overlay)overlay.style.display="none";
  _termsCallback=null;
  if(typeof toast==="function")toast("Você precisa aceitar os Termos para usar a H2BApply.","r");
}
/* ═══ bloco extraído ═══ */

// v198 LOTE 16: showTip()/_tip removidos — nenhum elemento chamava (a única
// menção era a própria declaração).

/* ═══ bloco extraído ═══ */

let _tourIdx=0,_tourN=0;
function _tourSlides(){return document.querySelectorAll("#tour-track .tour-slide");}
function _tourRender(){
  const dots=g("#tour-dots");if(dots)dots.innerHTML=Array.from({length:_tourN},(_,i)=>`<span class="tour-dot${i===_tourIdx?" on":""}" onclick="tourGo(${i})" style="cursor:pointer"></span>`).join("");
  const pv=g("#tour-prev");if(pv)pv.style.visibility=_tourIdx>0?"visible":"hidden";
  const nx=g("#tour-next");if(nx){if(_tourIdx>=_tourN-1){nx.textContent="Concluir ✓";nx.onclick=closeTour;}else{nx.textContent="Avançar →";nx.onclick=()=>tourGo(_tourIdx+1);}}
}
function tourGo(i){
  const tk=g("#tour-track");if(!tk)return;
  _tourIdx=Math.max(0,Math.min(_tourN-1,i));
  tk.scrollTo({left:_tourIdx*tk.clientWidth,behavior:"smooth"});
  _tourRender();
}
function openTour(){
  const ov=g("#tour-overlay");if(!ov)return;
  _tourN=_tourSlides().length;_tourIdx=0;
  ov.classList.remove("gone");
  const tk=g("#tour-track");if(tk){tk.scrollTo({left:0});tk.onscroll=()=>{const i=Math.round(tk.scrollLeft/Math.max(1,tk.clientWidth));if(i!==_tourIdx){_tourIdx=i;_tourRender();}};}
  _tourRender();
  try{localStorage.setItem("h2b_tour_v1","1");}catch(e){}
}
function closeTour(){g("#tour-overlay")?.classList.add("gone");}
// 📖 v160 — Central de Tutoriais (aba Tutorial): busca local sobre os 28
// passo a passos — sem acento/caixa, casa no título e nas palavras-chave
// (data-kw). Buscando, os que casam já abrem sozinhos; limpou, tudo fecha.
// O conteúdo editorial (28 partes + 29 fotos) mora em /tutorial-conteudo e só
// baixa quando a aba abre — o index fica leve e a catraca de tradução das
// views continua zerada (conteúdo longo em PT é a mesma classe do /como-usar).
let _tutLoaded=false;
async function loadTutorial(){
  if(_tutLoaded)return;
  const box=g("#tut-conteudo");if(!box)return;
  try{
    const r=await fetch("/tutorial-conteudo",{cache:"no-cache"});
    if(!r.ok)throw new Error("HTTP "+r.status);
    box.innerHTML=await r.text();
    _tutLoaded=true;
    tutFiltra();
  }catch(e){
    box.innerHTML='<div class="alert al-amber" style="justify-content:center;text-align:center;margin:16px">⚠️ Não deu pra carregar os tutoriais agora. Confira a internet e abra a aba de novo.</div>';
  }
}
function _tutNorm(s){return String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");}
function tutFiltra(){
  const q=_tutNorm(g("#tut-busca")?.value).trim();
  let vis=0;
  document.querySelectorAll("#v-tutorial .tut-d").forEach(d=>{
    const hay=_tutNorm((d.querySelector("summary")?.textContent||"")+" "+(d.getAttribute("data-kw")||""));
    const mostra=!q||hay.includes(q);
    d.classList.toggle("tut-oculto",!mostra);
    if(mostra)vis++;
    if(q&&mostra)d.open=true;else if(!q)d.open=false;
  });
  document.querySelectorAll("#v-tutorial .tut-bloco").forEach(b=>{
    const tem=[...b.querySelectorAll(".tut-d")].some(d=>!d.classList.contains("tut-oculto"));
    b.classList.toggle("tut-oculto",!tem);
  });
  g("#tut-vazio")?.classList.toggle("tut-oculto",vis>0);
}

// 🎬 v988 — sub-aba "Todos os vídeos do Diego" da Central (🎓 TUDO QUE AGÊNCIAS COBRAM — AQUI É GRÁTIS).
// Player = EMBED OFICIAL do YouTube (nunca baixa/copia vídeo: cada view conta no canal do Diego), LAZY: cada card mostra só a
// miniatura (i.ytimg.com) e o iframe nasce no clique — a aba com ~40 vídeos pesa o mesmo que uma lista de imagens. Só 1 vídeo toca por vez
// (clicar em outro devolve o anterior pra miniatura) e sair da aba para tudo (iframe escondido continuaria com áudio). Dados: /api/videos-diego
// (videos-diego.json + vídeos novos do canal via RSS, mod-videos-diego.js). Todo texto vindo do JSON passa por esc(); o id é validado antes de virar URL.
let _tvData=null,_tvLoading=false;
const _TV_ID=/^[A-Za-z0-9_-]{11}$/;
function tutAba(qual){
  const v=qual==="videos";
  g("#tv-pane-aulas")?.classList.toggle("tut-oculto",v);
  g("#tv-pane-videos")?.classList.toggle("tut-oculto",!v);
  [["aulas","#tv-tab-aulas"],["videos","#tv-tab-videos"]].forEach(([k,sel])=>{const b=g(sel);if(b){b.classList.toggle("active",k===qual);b.setAttribute("aria-pressed",k===qual?"true":"false");}});
  if(v)loadVideosDiego();else tvPararTodos();
}
async function loadVideosDiego(force){
  const box=g("#tv-videos");if(!box)return;
  if(_tvData&&!force)return;
  if(_tvLoading)return;
  _tvLoading=true;
  try{
    const r=await fetch("/api/videos-diego",{cache:"no-cache"});
    if(!r.ok)throw new Error("HTTP "+r.status);
    const d=await r.json();
    if(!d||!Array.isArray(d.videos)||!Array.isArray(d.categorias))throw new Error("formato");
    _tvData=d;renderVideosDiego(d);
  }catch(e){
    box.innerHTML='<div class="alert al-amber" style="justify-content:center;text-align:center;margin:16px;flex-direction:column;gap:10px">'+esc(t("tv_err"))+'<button type="button" class="btn btn-sm" onclick="loadVideosDiego(true)">'+esc(t("tv_retry"))+'</button></div>';
  }finally{_tvLoading=false;}
}
function _tvNb(x){return esc(x).replace(/H-(2[AB])/g,"H\u2011$1");}   // hífen que não quebra linha: "H-2B" nunca vira "H-" / "2B"
function _tvCard(v){
  const id=String(v.id||"");if(!_TV_ID.test(id))return"";
  const ti=String(v.titulo||"");
  const dur=v.duracao?`<span class="tv-dur">${esc(v.duracao)}</span>`:"";
  const novo=v.novo?`<span class="tv-novo">${esc(t("tv_novo"))}</span>`:"";
  // (template literals de propósito: cada tag fica INTEIRA dentro de 1 literal — o extrator de i18n não confunde atributo com texto)
  return`<article class="tv-card"><div class="tv-media" data-id="${id}" data-t="${esc(ti)}"><button type="button" class="tv-thumb" onclick="tvPlay(this)" aria-label="${esc(t("tv_play")+": "+ti)}"><img src="https://i.ytimg.com/vi/${id}/hqdefault.jpg" alt="" width="480" height="360" loading="lazy" decoding="async" onerror="this.style.display='none'"><span class="tv-play-ic" aria-hidden="true"><i class="ti ti-player-play-filled"></i></span>${dur}</button></div>
<div class="tv-body"><div class="tv-meta"><span class="tv-n">${esc(t("tv_n"))} ${Number(v._pos)||1}</span>${novo}</div>
<h3 class="tv-title">${_tvNb(ti)}</h3>
<div class="tv-assista"><i class="ti ti-eye" aria-hidden="true"></i><span>${_tvNb(v.assista||"")}</span></div>
<div class="tv-actions"><button type="button" class="tv-btn-play" onclick="tvPlay(this)" aria-label="${esc(t("tv_play")+": "+ti)}"><i class="ti ti-player-play-filled" aria-hidden="true"></i> ${esc(t("tv_play"))}</button><a class="tv-btn-yt" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener noreferrer" aria-label="${esc(t("tv_yt")+": "+ti)}">${esc(t("tv_yt"))} <i class="ti ti-arrow-up-right" aria-hidden="true"></i></a></div></div></article>`;
}
function renderVideosDiego(d){
  const box=g("#tv-videos");if(!box)return;
  box.innerHTML=_tvPaginaHTML(d);
}
// monta a página inteira (registrada em SAFE_FNS do check-xss-guard): todo texto vindo do JSON/RSS passa por esc(); id validado por regex em _tvCard
function _tvPaginaHTML(d){
  const por={};
  d.videos.slice().sort((a,b)=>(Number(a.ordem)||0)-(Number(b.ordem)||0)).forEach(v=>{(por[v.categoria]=por[v.categoria]||[]).push(v);});
  const canal=(d.canal&&/^https:\/\/www\.youtube\.com\//.test(d.canal.url||""))?d.canal.url:"https://www.youtube.com/@diegopelomundo";
  const cats=d.categorias.filter(c=>(por[c.id]||[]).length||c.id==="outros");
  const chips=cats.map(c=>`<button type="button" class="tv-chip" data-cat="${esc(c.id)}" onclick="tvIr(this.dataset.cat)">${esc((c.emoji||"")+" "+c.titulo)}</button>`).join("");
  const secs=cats.map(c=>{
    const lista=por[c.id]||[];
    const n=lista.length?` <span class="tv-sec-n">${lista.length} ${esc(t("tv_vids"))}</span>`:"";
    const desc=c.descricao?`<p class="tv-sec-d">${esc(c.descricao)}</p>`:"";
    const canalBtn=c.id==="outros"?`<div class="tv-canal"><a class="tv-btn-yt tv-btn-canal" href="${esc(canal)}" target="_blank" rel="noopener noreferrer"><i class="ti ti-brand-youtube" aria-hidden="true"></i> ${esc(t("tv_canal"))} <i class="ti ti-arrow-up-right" aria-hidden="true"></i></a></div>`:"";
    return`<section class="tv-sec" id="tv-sec-${esc(c.id)}"><h2 class="tv-sec-t">${esc((c.emoji||"")+" "+c.titulo)}${n}</h2>${desc}<div class="tv-grid">${lista.map((v,i)=>_tvCard({...v,_pos:i+1})).join("")}</div>${canalBtn}</section>`;
  }).join("");
  return`<div class="tv-intro">${esc(t("tv_intro"))}</div><nav class="tv-chips" aria-label="${esc(t("tv_ir"))}">${chips}</nav>${secs}<div class="tv-aviso">${esc(t("tv_aviso"))}</div>`;
}
function tvIr(cat){const el=document.getElementById("tv-sec-"+cat);if(el)el.scrollIntoView({behavior:"smooth",block:"start"});}
function tvPlay(el){
  const m=el.closest(".tv-card")?.querySelector(".tv-media");
  if(!m||m.querySelector("iframe"))return;
  const id=m.dataset.id||"";if(!_TV_ID.test(id))return;
  tvPararTodos();
  const f=document.createElement("iframe");
  f.src="https://www.youtube.com/embed/"+id+"?autoplay=1&rel=0&playsinline=1";
  f.title=m.dataset.t||t("tv_tab");
  f.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
  f.allowFullscreen=true;f.referrerPolicy="strict-origin-when-cross-origin";
  m.dataset.thumb=m.innerHTML;m.innerHTML="";m.appendChild(f);m.classList.add("tv-on");
  try{f.focus();}catch(e){}   // o botão que tinha o foco sumiu: leva o foco pro player (teclado/leitor de tela não ficam perdidos)
  try{if(typeof gaEvent==="function")gaEvent("tv_play",{video_id:id});}catch(e){}
}
function tvPararTodos(){
  document.querySelectorAll("#tv-videos .tv-media.tv-on").forEach(m=>{m.innerHTML=m.dataset.thumb||"";m.classList.remove("tv-on");});
}

// 🇺🇸 Central "Aprenda tudo sobre H-2B e H-2A" — mesmo padrão de fragmento
// lazy-load do Tutorial (loadTutorial acima). Progresso por tópico aberto é
// salvo em localStorage (não depende de servidor) e sincronizado de forma
// best-effort com a conta via /api/aprenda-progresso, pra sobreviver a troca
// de aparelho sem nunca bloquear a leitura se a sincronização falhar.
let _aprLoaded=false;
async function loadAprenda(){
  const box=g("#aprenda-conteudo");if(!box)return;
  if(_aprLoaded){_aprAtualizaProgresso();if(window._aprSubPend){aprendaIr(window._aprSubPend);window._aprSubPend=null;}return;}
  try{
    const r=await fetch("/aprenda-conteudo",{cache:"no-cache"});
    if(!r.ok)throw new Error("HTTP "+r.status);
    box.innerHTML=await r.text();
    _aprLoaded=true;
    if(U&&Array.isArray(U.aprendaProgresso)&&U.aprendaProgresso.length){
      const p=_aprProgressoGet();
      const merged=Array.from(new Set([...p.opened,...U.aprendaProgresso]));
      if(merged.length!==p.opened.length)_aprProgressoSave({opened:merged});
    }
    _aprBindTopicos();
    _aprAtualizaProgresso();
    if(window._aprSubPend){aprendaIr(window._aprSubPend);window._aprSubPend=null;}
  }catch(e){
    box.innerHTML='<div class="alert al-amber" style="justify-content:center;text-align:center;margin:16px">⚠️ Não deu pra carregar o guia agora. Confira a internet e abra a aba de novo.</div>';
  }
}
function aprendaIr(sub){
  document.querySelectorAll("#v-aprenda .apr-sub").forEach(s=>s.classList.toggle("apr-oculto",s.getAttribute("data-sub")!==sub));
  document.querySelectorAll("#v-aprenda .apr-tab").forEach(t=>t.classList.toggle("active",t.getAttribute("data-sub")===sub));
  const emb=document.getElementById("v-aprenda");if(emb)emb.scrollIntoView({block:"start"});   // v989: o guia é um bloco DENTRO da aba tutorial — volta pro topo dele, não da página
}
function _aprProgressoGet(){
  try{const p=JSON.parse(localStorage.getItem("h2b_apr_progresso")||'{"opened":[]}');if(!Array.isArray(p.opened))p.opened=[];return p;}catch(e){return{opened:[]};}
}
function _aprProgressoSave(p){try{localStorage.setItem("h2b_apr_progresso",JSON.stringify(p));}catch(e){}}
let _aprSaveTimer=null;
function _aprBindTopicos(){
  document.querySelectorAll("#v-aprenda .apr-item[id]").forEach(d=>{
    d.addEventListener("toggle",()=>{
      if(!d.open)return;
      const p=_aprProgressoGet();
      if(!p.opened.includes(d.id)){
        p.opened.push(d.id);
        _aprProgressoSave(p);
        _aprAtualizaProgresso();
        clearTimeout(_aprSaveTimer);
        _aprSaveTimer=setTimeout(_aprSyncServidor,1500);
      }
    });
  });
}
function _aprAtualizaProgresso(){
  const p=_aprProgressoGet();
  const bTotal=11,aTotal=11;
  const bPct=Math.min(100,Math.round(p.opened.filter(id=>id.startsWith("apr-b")).length/bTotal*100));
  const aPct=Math.min(100,Math.round(p.opened.filter(id=>id.startsWith("apr-a")).length/aTotal*100));
  const bb=g("#apr-prog-b"),ba=g("#apr-prog-a"),bp=g("#apr-prog-b-pct"),ap=g("#apr-prog-a-pct");
  if(bb)bb.style.width=bPct+"%";
  if(ba)ba.style.width=aPct+"%";
  if(bp)bp.textContent=bPct+"%";
  if(ap)ap.textContent=aPct+"%";
}
async function _aprSyncServidor(){
  if(!U||!U.email)return;
  try{
    const p=_aprProgressoGet();
    await fetch("/api/aprenda-progresso",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({opened:p.opened})});
  }catch(e){}
}
function _aprNorm(s){return String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");}
function aprendaFiltraGloss(q){
  q=_aprNorm(q).trim();
  document.querySelectorAll("#apr-gloss-grid .apr-gloss-item").forEach(it=>{
    const hay=_aprNorm(it.textContent);
    it.classList.toggle("apr-oculto",!(!q||hay.includes(q)));
  });
}
function aprendaQuizResp(btn,correto){
  const wrap=btn.closest(".apr-quiz-q");if(!wrap)return;
  wrap.querySelectorAll(".apr-quiz-op").forEach(b=>b.disabled=true);
  btn.classList.add(correto?"apr-certo":"apr-errado");
  if(!correto){
    const certa=[...wrap.querySelectorAll(".apr-quiz-op")].find(b=>/,\s*true\s*\)/.test(b.getAttribute("onclick")||""));
    if(certa)certa.classList.add("apr-certo");
  }
  wrap.querySelector(".apr-quiz-explica")?.classList.remove("apr-oculto");
}

// Auto-abre UMA vez após o login — nunca por cima do onboarding/termos
setTimeout(function(){
  try{
    if(localStorage.getItem("h2b_tour_v1"))return;
    if(typeof U==="undefined"||!U.connected)return;
    const ob=document.getElementById("onboarding-overlay");
    if(ob&&ob.style.display==="flex")return; // onboarding na frente — o tour fica pra próxima visita
    const to=document.getElementById("terms-overlay");
    if(to&&to.style.display==="flex")return;
    // v167 (bug real, auditoria 08/09/2026): #tour-overlay tem z-index:998,
    // MUITO acima do z-index:200 genérico de TODOS os outros modais (.overlay
    // — inclui #profile-editor-overlay, #modal de vaga, etc). Sem esta checagem,
    // o tour abria em cima do editor de perfil (ex.: usuário editando no
    // celular quando os 3.5s batem) e cobria a tela inteira, deixando o botão
    // "Salvar Perfil" fisicamente inclicável até o usuário achar o X do tour —
    // sem perder o texto, mas travando o salvamento sem explicação nenhuma.
    const outroModalAberto=[...document.querySelectorAll(".overlay")].some(el=>el.id!=="tour-overlay"&&!el.classList.contains("gone"));
    // Como openTour() só marca h2b_tour_v1 quando roda de verdade, pular aqui
    // não perde o tour pra sempre — ele volta a tentar na próxima visita.
    if(outroModalAberto)return;
    openTour();
  }catch(e){}
},3500);

;
/* ═══ bloco extraído ═══ */

// ════════════════════════════════════════════════════
//  NOVA FUNCIONALIDADES v14+
// ════════════════════════════════════════════════════

// ── Profile: seções da tela única (v168) ──
// A Perfil virou UMA TELA SÓ (ordem do dono) — sem sub-abas alternadas por
// display:none/block. Esta função foi MANTIDA com a mesma assinatura porque
// ~20 lugares no app inteiro chamam switchProfileTab('profiles'|'admin'|'me')
// de fora da Perfil (Home, tour, callback de Gmail extra, modais de "criar
// perfil"...) — em vez de recriar cada call site, ela agora (a) dispara a
// mesma renderização que a seção precisa (renderProfiles/renderAdminTab, que
// já existiam) e (b) rola a tela até a seção certa com scrollIntoView.
function switchProfileTab(tab){
  // "docs" e "stats" não existem mais (docs virou parte de "profiles";
  // stats — aba "Números", gamificação — foi removida por completo no v168)
  if(tab==="docs"||tab==="stats") tab="profiles";
  if(tab==="profiles"){
    // v52-FIX: chamava uma função de nome antigo que não existia mais
    // (renomeada pra renderProfiles num refactor) — todo clique estourava
    // ReferenceError e o contador da seção nunca atualizava.
    renderProfiles();
    _updateProfileTabCount();
  } else if(tab==="admin"){
    renderAdminTab();
    const det=g("#pf-admin-details");if(det)det.open=true;
  }
  const secId=tab==="profiles"?"pf-sec-profiles":tab==="admin"?"pf-sec-admin":"pf-sec-me";
  const sec=g("#"+secId);
  if(sec)sec.scrollIntoView({behavior:"smooth",block:"start"});
}

// ═══════════════════════════════════════════
//  PAINEL ADMIN — ABA EXCLUSIVA
// ═══════════════════════════════════════════
let _adminSettings = {}; // cache local das configurações admin

function renderAdminTab(){
  if(!U.isAdmin)return;
  // Mostrar a seção (v168: virou seção da tela única, não mais aba)
  const sec=g("#pf-sec-admin");
  if(sec)sec.style.display="";
  // 🔒 v172: admin também precisa de /oauth/connect-send pra ter gmail.send —
  // login parou de conceder isso automaticamente pra TODO MUNDO. Sem card
  // visível aqui, o admin não teria como saber que precisa conectar (e o
  // aviso de "pedido novo" por e-mail simplesmente nunca sairia).
  const mgCard=g("#adm-mygmail-card");
  if(mgCard)mgCard.style.display=U.gmailConnected?"none":"block";
  // Carregar settings do servidor se ainda não carregamos
  _loadAdminSettings();
}

async function _loadAdminSettings(){
  try{
    const r=await fetch("/api/admin/my-settings",{credentials:"include"});
    const d=await r.json();
    if(d.ok){
      _adminSettings=d.adminSettings||{};
      U.adminSettings=_adminSettings; // sincroniza com U global
      _renderAdminForm();
    }
  }catch(e){console.warn("[admin-tab]",e.message);}
}

function _renderAdminForm(){
  // Intervalo — 🎯 v172b (ordem do dono, 12/09/2026): padrão do admin virou
  // 5min (300s), não 3min (180s) — o mesmo default usado pelo servidor
  // (mod-engine-core.js) quando adminSettings.intervalSecs não foi customizado.
  const inp=g("#adm-interval");
  if(inp)inp.value=_adminSettings.intervalSecs||300;
  updateAdminIntervalLabel();
  // Senders
  _renderAdminSenders();
}

function updateAdminIntervalLabel(){
  const inp=g("#adm-interval");const lbl=g("#adm-interval-label");
  if(!inp||!lbl)return;
  const v=parseInt(inp.value)||300;
  const mins=Math.floor(v/60);const secs=v%60;
  let txt=mins>0?`${mins} min`:"";if(secs>0)txt+=(txt?" ":"")+`${secs} seg`;
  // v172b: 300s (5min) é o padrão recomendado agora — cai em "Normal", não
  // mais em "Conservador" (o limiar subiu de 300 pra 600 de propósito).
  lbl.textContent=v<60?"⚡ Ultra-rápido ("+txt+"/envio)"
    :v<180?"🚀 Rápido ("+txt+"/envio)"
    :v<600?"✅ Normal ("+txt+"/envio)"
    :"🐢 Conservador ("+txt+"/envio)";
}

function setAdminInterval(secs){
  const inp=g("#adm-interval");
  if(inp){inp.value=secs;updateAdminIntervalLabel();}
}

function _renderAdminSenders(){
  const senders=U.senderEmails||[];
  const max=U.adminSettings?.maxSenders||5;
  // Contagem
  const cntEl=g("#adm-sender-count");
  if(cntEl)cntEl.textContent=senders.length+"/"+max;
  // Botão adicionar
  const addBtn=g("#adm-add-sender-btn");
  if(addBtn)addBtn.style.display=senders.length>=max?"none":"";
  // Lista de senders
  const listEl=g("#adm-sender-list");
  if(!listEl)return;
  if(!senders.length){
    listEl.innerHTML=`<div style="font-size:12px;color:var(--t3)">Nenhum Gmail extra conectado ainda. Adicione abaixo.</div>`;
  } else {
    listEl.innerHTML=senders.map(s=>`
      <div style="background:var(--sf2);border:1px solid var(--border);border-radius:10px;padding:10px 12px;display:flex;align-items:center;gap:8px">
        <div style="width:32px;height:32px;border-radius:50%;background:var(--blue);display:flex;align-items:center;justify-content:center;color:#fff;font-size:14px;font-weight:800;flex-shrink:0">${esc(s.label||s.email).slice(0,1).toUpperCase()}</div>
        <div style="flex:1;min-width:0">
          <div style="font-size:12px;font-weight:700;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(s.email)}</div>
          <div style="font-size:10px;color:var(--t3);display:flex;align-items:center;gap:4px">
            ${s.tokenExpired?'<span style="color:var(--red)">⚠️ Token expirado</span>':s.blocked?'<span style="color:var(--red)">🚫 Bloqueado</span>':'<span style="color:var(--green)">✓ Ativo</span>'}
          </div>
        </div>
        <button onclick="removeSenderAdmin('${esc(s.email)}')" style="background:none;border:none;color:var(--t3);cursor:pointer;padding:4px;font-size:16px" title="Remover"><i class="ti ti-trash" style="font-size:15px"></i></button>
      </div>`).join("");
  }
  // Limites por sender
  _renderAdminSenderLimits(senders);
}

function _renderAdminSenderLimits(senders){
  const limEl=g("#adm-sender-limits-list");
  if(!limEl)return;
  const allEmails=[U.email,...(senders||[]).map(s=>s.email)];
  const currentLimits=_adminSettings.senderLimits||{};
  if(allEmails.length<1){
    limEl.innerHTML=`<div style="font-size:12px;color:var(--t3)">Adicione Gmails acima para configurar limites</div>`;
    return;
  }
  limEl.innerHTML=allEmails.map(em=>`
    <div style="display:flex;align-items:center;gap:8px">
      <div style="flex:1;font-size:12px;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(em)}</div>
      <input class="input" id="adm-lim-${esc(em.replace(/[@.]/g,'_'))}" type="number" inputmode="decimal" min="1" max="999" placeholder="400" value="${esc(currentLimits[em]||'')}" style="width:70px;font-size:12px;padding:5px 8px">
      <span style="font-size:10px;color:var(--t3)">/dia</span>
    </div>`).join("");
}

async function removeSenderAdmin(email){
  if(!confirm("Remover "+email+"?"))return;
  try{
    const r=await fetch("/api/sender/"+encodeURIComponent(email),{method:"DELETE",credentials:"include"});
    if(r.ok){toast("Gmail removido","g");await syncData();_renderAdminSenders();}
    else toast("Erro: "+(await r.json()).error,"r");
  }catch(e){toast("Erro: "+e.message,"r");}
}

async function saveAdminSettings(){
  const inpSecs=g("#adm-interval");
  const secs=inpSecs?Math.max(30,parseInt(inpSecs.value)||300):300;
  // Coletar limites por sender
  const allEmails=[U.email,...(U.senderEmails||[]).map(s=>s.email)];
  const senderLimits={};
  allEmails.forEach(em=>{
    const key="adm-lim-"+em.replace(/[@.]/g,'_');
    const inp=g("#"+key);
    const v=inp?parseInt(inp.value):0;
    if(v>0&&v<=9999)senderLimits[em]=v;
  });
  try{
    const r=await fetch("/api/admin/my-settings",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({intervalSecs:secs,senderLimits})});
    const d=await r.json();
    if(d.ok){
      _adminSettings=d.adminSettings;
      U.adminSettings=d.adminSettings;
      toast("Configurações admin salvas ✓","g");
      const st=g("#adm-save-status");
      if(st){st.style.display="block";setTimeout(()=>st.style.display="none",3000);}
      updateAdminIntervalLabel();
    } else toast("Erro: "+d.error,"r");
  }catch(e){toast("Erro: "+e.message,"r");}
}

// Exibir seção admin se usuário é admin (chamado após syncData; v168: era
// o botão da sub-aba #ptab-admin, agora é a seção #pf-sec-admin inteira)
function _initAdminTab(){
  const sec=g("#pf-sec-admin");
  if(!sec)return;
  sec.style.display=U.isAdmin?"":"none";
}

function _updateProfileTabCount(){
  const cnt=(UPROFILES.length?UPROFILES:U.profiles||[]).filter(p=>p.active!==false).length;
  const b=g("#ptab-profiles-cnt");
  if(b){b.style.display=cnt?"inline-block":"none";b.textContent=cnt;}
}


// ── Docs Tab Rendering ──
function renderDocsTab(){
  // Sempre usa DOCS (atualizado em tempo real)
  const allDocs = DOCS && DOCS.length ? DOCS : (U.cvs||[]);
  const resumes = allDocs.filter(c=>(c.cvType||"resume")==="resume");
  const covers  = allDocs.filter(c=>c.cvType==="cover");

  // Contador
  const rc=g("#docs-resume-count"); if(rc)rc.textContent=resumes.length+"/10";
  const cc=g("#docs-cover-count");  if(cc)cc.textContent=covers.length+"/10";

  const mkCard=(c,type)=>`
    <div style="display:flex;align-items:center;gap:10px;background:var(--sf2);border:1.5px solid var(--border);border-radius:var(--r);padding:10px 12px">
      <div style="width:36px;height:36px;border-radius:8px;background:${type==="cover"?"var(--purplel)":"var(--redl)"};display:flex;align-items:center;justify-content:center;flex-shrink:0">
        <i class="ti ti-file-type-pdf" style="font-size:18px;color:${type==="cover"?"var(--purple)":"var(--red)"}"></i>
      </div>
      <div style="flex:1;min-width:0">
        <div style="font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(c.name)}</div>
        <div style="font-size:10px;color:var(--t3)">${c.size?Math.round(c.size/1024)+"KB ·":""} ${c.date?new Date(c.date).toLocaleDateString("pt-BR"):""}</div>
      </div>
      <button aria-label="Excluir arquivo" title="Excluir arquivo" onclick="deleteDocFile(${c.idx},'${esc(c.name).replace(/'/g,"\\'")}','${type}')" 
        style="background:var(--redl);border:1px solid var(--redb);color:var(--red);border-radius:6px;padding:5px 8px;cursor:pointer;font-size:12px;flex-shrink:0">
        <i class="ti ti-trash"></i>
      </button>
    </div>`;

  const rl=g("#docs-resume-list");
  if(rl)rl.innerHTML=resumes.length?resumes.map(c=>mkCard(c,"resume")).join(""):`<div style="font-size:13px;color:var(--t3);padding:8px 0;text-align:center">Nenhum currículo enviado ainda</div>`;

  const cl=g("#docs-cover-list");
  if(cl)cl.innerHTML=covers.length?covers.map(c=>mkCard(c,"cover")).join(""):`<div style="font-size:13px;color:var(--t3);padding:8px 0;text-align:center">Nenhuma cover letter enviada ainda</div>`;
}


async function deleteDocFile(idx, name, type){
  if(!confirm('Excluir "'+name+'"?'))return;
  try{
    const r=await fetch("/api/cv/"+idx,{method:"DELETE",credentials:"include"});
    const d=await r.json();
    if(d.ok){
      DOCS=DOCS.filter(c=>c.idx!==idx);
      if(activeResIdx===idx) activeResIdx=DOCS.filter(c=>(c.cvType||"resume")==="resume").slice(-1)[0]?.idx||null;
      renderDocsTab();
      toast("Arquivo excluído","r");
    } else throw new Error(d.error);
  }catch(e){toast("Erro: "+e.message,"r");}
}
// v198 LOTE 16: uploadCvFromDocs() removida — nenhum <input onchange> a
// chamava; o upload de currículo do app passa por outro caminho.


// v168: renderStatsTab()/shareStats() REMOVIDAS junto com a aba "Números"
// do Perfil (gamificação — resquício que não devia ter sobrevivido a esta
// reconstrução). Confirmado por grep que nenhum outro lugar do app chamava
// as duas funções antes de apagar.



// ── Follow-up reminder on home ── (função consolidada abaixo, em BLOCO 4)

// Patch syncData to run follow-up check — consolidado: chamada adicionada diretamente em syncData

// v198 LOTE 16: a blacklist LOCAL (BLACKLIST_EMAILS/blacklistCompany/
// isBlacklisted, em localStorage) foi removida — nenhum botão a alimentava
// nem a consultava. Quem decide "não mandar pra este endereço" é o servidor
// (DB_INVALID_EMAILS + a regra 8 de empregador já contatado).

// ── Navegação de profile: lógica consolidada na função sv() original ──


console.debug("[v14+] Novas funcionalidades carregadas: pipeline, templates, stats, docs, follow-up, blacklist");

// ════════════════════════════════════════════════════
//  BLOCO 4: ONBOARDING + FAQ + MELHORIAS
// ════════════════════════════════════════════════════

// ══ 📄 v175 — JANELA PÓS-CADASTRO "Cadastre seu currículo agora" ══════════
// (ordem do dono, 13/09/2026). Substitui o wizard antigo de 6 passos, que
// pedia de novo nome/idade/WhatsApp já dados no cadastro ("a pessoa não
// precisa cadastrar duas vezes"). Aparece pra quem ainda não tem NENHUM
// perfil: cadastrar agora abre o editor de perfil remodelado; pular guarda
// só nesta sessão do navegador — volta no próximo login, até existir 1 perfil.
function checkShowCvPrompt(){
  try{
    const termsOverlay=document.getElementById("terms-overlay");
    if(termsOverlay&&termsOverlay.style.display==="flex")return;
    // 🚨 v177-FIX6 (auditoria 14/09/2026): aqui exigia sessionStorage
    // "h2b_terms_session", que só é gravado no fluxo de CADASTRO (showTerms).
    // Em qualquer LOGIN normal — inclusive numa aba nova, no mesmo aparelho —
    // a chave não existe e o convite pra cadastrar o currículo NUNCA aparecia,
    // mesmo pra quem está com zero perfil (ou seja: não consegue se candidatar
    // a nada). O que o gate queria evitar — prompt por cima dos Termos — já é
    // garantido pela checagem do terms-overlay logo acima.
    const hasProfiles=(UPROFILES.length?UPROFILES:U.profiles||[]).filter(p=>p.active!==false).length>0;
    if(hasProfiles){
      if(!U.onboarded){try{localStorage.setItem("h2b_onboarded","1");}catch(e){}fetch("/api/onboard",{method:"POST",credentials:"include"}).then(()=>{U.onboarded=true;}).catch(()=>{});}
      return;
    }
    // v-LR4 (dono, 07/11/2026): quem NÃO tem plano pago NÃO é obrigado a cadastrar
    // currículo — enviar de graça é copiar o e-mail e colar no próprio Gmail.
    // O currículo só é necessário pro envio de 1 clique e pro automático (planos
    // pagos). Em vez do convite, a pessoa vê o passo a passo ilustrado, 1 vez.
    if(U&&U.needsPlan&&!U.isAdmin){try{lrPassosAbrir(false);}catch(e){}return;}
    if(sessionStorage.getItem("h2b_cv_prompt_pulado"))return;
    // 🚨 v177-FIX6: o overlay (z-index 999) nascia por cima de QUALQUER tela —
    // quem navegasse sozinho pro editor de perfil dentro do 1,5s levava o
    // convite em cima do próprio trabalho que o convite pede pra fazer.
    const _edAberto=document.getElementById("modal");
    if(_edAberto&&getComputedStyle(_edAberto).display!=="none")return;
    const ov=g("#cv-prompt-overlay");if(!ov)return;
    const novo=sessionStorage.getItem("h2bNovaConta")==="1";
    const t2=g("#cv-prompt-title");if(t2)t2.textContent=novo?"Conta criada! Cadastre seu currículo agora":"Cadastre seu currículo agora";
    ov.style.display="flex";
  }catch(e){}
}

// 🧭 v-LR4: passo a passo do 1º login (grátis) + convite honesto ao plano pago.
// Regra do dono: nada de propaganda enganosa — o grátis é a manchete, o pago
// aparece rotulado "PLANO PAGO", sem número inventado e sem prometer entrevista.
function lrPassosAbrir(forcar){
  if(!U||document.getElementById("lr-passos"))return;
  if(!forcar&&_lrLer("passos")==="1")return;
  const termsOverlay=document.getElementById("terms-overlay");
  if(termsOverlay&&termsOverlay.style.display==="flex")return;
  const passo=(n,ico,tit,txt)=>`<div style="display:flex;gap:12px;align-items:flex-start;border:1.5px solid var(--border);border-radius:16px;padding:12px;background:var(--sf2)"><div style="flex-shrink:0;width:42px;height:42px;border-radius:50%;background:linear-gradient(135deg,#22c55e,#16a34a);color:#fff;font-size:21px;display:flex;align-items:center;justify-content:center">${ico}</div><div><div style="font-size:15px;font-weight:900;color:var(--text)">${n}. ${tit}</div><div style="font-size:13.5px;line-height:1.5;color:var(--t2);margin-top:2px">${txt}</div></div></div>`;
  const ov=document.createElement("div");ov.id="lr-passos";ov.className="overlay";ov.style.zIndex="9996";
  ov.innerHTML=`<div class="modal" style="max-width:560px"><div class="mhandle"></div><div class="mhdr"><div class="mttl">🎁 Como aplicar de graça</div></div><div class="mbody" style="padding:4px 16px 16px;display:flex;flex-direction:column;gap:10px">
    <div style="font-size:13.5px;line-height:1.5;color:var(--t2)">Todas as vagas daqui vêm do <b>SeasonalJobs</b> (site oficial do governo dos EUA) e têm o link oficial. Aplicar não custa nada e <b>você não precisa cadastrar currículo no site</b>.</div>
    ${passo(1,"📋","Abra as Listas randomizadas","Escolha uma vaga e toque em <b>copiar o e-mail</b>.")}
    ${passo(2,"✉️","Abra o seu Gmail","Em outra aba, escreva um e-mail novo e <b>cole</b> o endereço da empresa.")}
    ${passo(3,"📎","Escreva e anexe","Escreva o seu texto e anexe o seu currículo e os seus documentos. Depois é só enviar.")}
    ${passo(4,"✅","Marque “Já enviei”","Volte aqui e marque a caixinha. A vaga some da lista e vai pra aba <b>Enviadas</b>.")}
    ${passo(5,"⏳","Espere a resposta","Se a empresa se interessar, ela responde <b>no seu próprio e-mail</b>. Ninguém pode garantir entrevista ou emprego.")}
    <div style="border:2px solid rgba(124,58,237,.45);border-radius:16px;padding:12px;background:rgba(124,58,237,.07)">
      <div style="font-size:11px;font-weight:900;letter-spacing:.05em;color:#7c3aed">💎 PLANO PAGO — OPCIONAL</div>
      <div style="font-size:14px;line-height:1.5;color:var(--text);margin-top:4px">Quer mais rapidez? Com um plano pago você escreve <b>uma vez</b> o seu título, o seu texto e o seu currículo, e o site <b>entrega os e-mails por você</b>: com <b>1 clique</b> ou no <b>automático</b>. Aí é só esperar as respostas. <b>Só nos planos pagos você cadastra o currículo no site.</b></div>
    </div>
    <label style="display:flex;align-items:center;gap:10px;font-size:14px;font-weight:800;cursor:pointer;color:var(--text);margin-top:4px"><input type="checkbox" id="lr-passos-ck" onchange="const b=g('#lr-passos-ok');b.disabled=!this.checked;b.style.opacity=this.checked?'1':'.5'" style="width:22px;height:22px;accent-color:#16a34a;flex-shrink:0"> Entendi como aplicar de graça</label>
    <button type="button" id="lr-passos-ok" class="btn btn-primary" disabled onclick="lrPassosFechar(true)" style="width:100%;justify-content:center;padding:13px;opacity:.5">Ver as vagas</button>
    <button type="button" class="btn btn-secondary" onclick="lrPassosFechar(false,'plans')" style="width:100%;justify-content:center;padding:11px">Ver os planos pagos</button>
  </div></div>`;
  document.body.appendChild(ov);
}
function lrPassosFechar(gravar,destino){
  const ck=g("#lr-passos-ck");
  if(gravar&&ck&&ck.checked)_lrGravar("passos","1");
  try{document.getElementById("lr-passos")?.remove();}catch(e){}
  try{const d=destino||"jobs";if(curView!==d)sv(d);}catch(e){}
}
function cvPromptAgora(){
  const ov=g("#cv-prompt-overlay");if(ov)ov.style.display="none";
  try{sessionStorage.removeItem("h2bNovaConta");}catch(e){}
  gaEvent("cv_prompt_agora",{});
  sv("profile");
  setTimeout(()=>{try{switchProfileTab("profiles");}catch(e){}setTimeout(()=>openProfileEditor(null,"h2b"),150);},120);
}
function cvPromptPular(){
  const ov=g("#cv-prompt-overlay");if(ov)ov.style.display="none";
  try{sessionStorage.setItem("h2b_cv_prompt_pulado","1");sessionStorage.removeItem("h2bNovaConta");}catch(e){}
  // 🚨 v177-FIX6: o aviso obrigatório de WhatsApp roda UMA vez (2,5s após
  // abrir o app) e desiste se o convite do currículo estiver na tela naquele
  // instante — quem estivesse decidindo aqui nunca mais era cobrado nessa
  // sessão. Fechando o convite, a checagem acontece.
  setTimeout(()=>{try{checkWppRequired();}catch(e){}},300);
  gaEvent("cv_prompt_pular",{});
  toast("Sem problema — quando quiser, vá em Perfil → Criar perfil H-2B.","g");
}

// ── Score de email ────────────────────────────────────
// v198 LOTE 16: scoreEmailBody()/renderEmailScore() removidos — o medidor
// de "qualidade do e-mail" nunca teve container na tela (zero chamadores).

console.debug("[v14+] Onboarding, FAQ, Preview Auto, Follow-up, Score carregados");

// 📸 v963 (dono, 09/10/2026): destaque do Instagram @h2bapply na Home. O ✕
// não apaga o convite — ENCOLHE pra 1 linha (classe .insta-min) e lembra no
// aparelho (chave VERSIONADA: mudar a campanha = mudar a chave e o card volta
// grande). Clicar em Seguir também encolhe: quem já foi ao perfil não precisa
// do card grande. Preferência de tela, nunca dado de conta — não vai ao servidor.
const INSTA_MIN_KEY="h2b_insta_min_v1";
function _instaAplicarMin(){try{if(localStorage.getItem(INSTA_MIN_KEY)==="1"){const w=document.getElementById("home-insta");if(w)w.classList.add("insta-min");}}catch(e){}}
function instaDismiss(silencioso){try{localStorage.setItem(INSTA_MIN_KEY,"1");}catch(e){}const w=document.getElementById("home-insta");if(w)w.classList.add("insta-min");if(!silencioso)gaEvent("insta_dismiss",{});}
function instaFollow(pos){try{trackFollow("h2bapply-"+pos);}catch(e){}gaEvent("insta_follow_click",{pos});if(pos==="home")instaDismiss(true);}
document.addEventListener("DOMContentLoaded",_instaAplicarMin);

/* ═══════════════════════════════════════════════════════════
   ═══ v15: SOCIAL + ENVIO VALIDATOR
   ═══════════════════════════════════════════════════════════ */
(function(){
  "use strict";

  // ── 15.A: Social — Instagram tracking + modal opcional ──
  const SOCIAL_INVITE_KEY = "h2b_social_invite_v1";
  const SOCIAL_FOLLOW_KEY = "h2b_social_followed_v1";

  // Lê estado de "já viu"/"já seguiu" de forma segura
  function _getSocialState(){
    try {
      return {
        seen: localStorage.getItem(SOCIAL_INVITE_KEY) === "1",
        followed: localStorage.getItem(SOCIAL_FOLLOW_KEY) === "1"
      };
    } catch { return { seen:false, followed:false }; }
  }
  function _setSocialSeen(){ try{ localStorage.setItem(SOCIAL_INVITE_KEY,"1"); }catch{} }
  function _setSocialFollowed(){ try{ localStorage.setItem(SOCIAL_FOLLOW_KEY,"1"); }catch{} }

  // Função global de tracking — chamada nos botões Seguir
  window.trackFollow = function(who){
    _setSocialFollowed();
    // Telemetria simples: console + atributo data para ouvir analytics externos
    try {
      console.debug("[social] follow:", who);
      document.dispatchEvent(new CustomEvent("h2bapply:social-follow", { detail:{ who, at:new Date().toISOString() } }));
    } catch {}
  };

  // Função global de fechar modal opcional
  window.closeSocialInvite = function(){
    const el = document.getElementById("social-invite");
    if (el) {
      el.style.animation = "socialPop .25s reverse";
      setTimeout(()=>{ el.hidden = true; el.style.animation = ""; }, 240);
    }
    _setSocialSeen();
  };

  // Mostra o modal opcional após delay no landing (sem bloquear)
  function _maybeShowSocialInvite(){
    const landing = document.getElementById("landing");
    if (!landing || landing.style.display === "none") return; // só em landing visível
    const { seen, followed } = _getSocialState();
    if (seen || followed) return; // não incomodar
    const el = document.getElementById("social-invite");
    if (!el) return;
    // Espera 8s para não atrapalhar o usuário entrando
    setTimeout(()=>{
      const stillOnLanding = landing.style.display !== "none";
      if (stillOnLanding && el.hidden) {
        el.hidden = false;
      }
    }, 8000);
  }

  // Helper: dispara ao DOMReady (ou imediato se já carregado)
  function _onReady(fn){
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn, { once:true });
    } else fn();
  }
  _onReady(_maybeShowSocialInvite);

  // Esconde o convite quando o usuário logar (#landing some)
  // Usa MutationObserver leve no display do landing
  _onReady(()=>{
    const landing = document.getElementById("landing");
    if (!landing) return;
    const obs = new MutationObserver(()=>{
      const el = document.getElementById("social-invite");
      if (!el) return;
      const visible = landing.style.display !== "none";
      if (!visible && !el.hidden) el.hidden = true;
    });
    obs.observe(landing, { attributes:true, attributeFilter:["style"] });
  });

  // ═══════════════════════════════════════════════════════════
  // 15.B: VALIDADOR VISUAL DE ENVIO (PDF + Cover)
  // ═══════════════════════════════════════════════════════════
  // Renderiza dentro do modal de envio (#modal) um pequeno bloco
  // que indica em tempo real quais anexos serão enviados.
  // Não modifica o fluxo de envio — só dá feedback ao usuário.

  function _findSendModal(){
    return document.getElementById("modal");
  }

  // Lê estado atual dos documentos selecionados
  function _getActiveDocs(){
    const out = { resume:null, cover:null };
    try {
      if (typeof DOCS !== "undefined" && Array.isArray(DOCS)) {
        if (typeof activeResIdx !== "undefined" && activeResIdx) {
          out.resume = DOCS.find(c => c.idx === activeResIdx) || null;
        } else {
          // fallback: primeiro resume
          out.resume = DOCS.find(c => (c.cvType||"resume") === "resume") || null;
        }
        if (typeof activeCovIdx !== "undefined" && activeCovIdx) {
          out.cover = DOCS.find(c => c.idx === activeCovIdx) || null;
        }
      }
    } catch {}
    return out;
  }

  function _renderSendValidator(){
    const modal = _findSendModal();
    if (!modal) return;
    if (modal.classList.contains("gone")) return;

    // Procura container para inserir (depois de #m-warn ou antes de #m-sending)
    let host = modal.querySelector("#send-validator");
    if (!host) {
      const warn = modal.querySelector("#m-warn");
      const sending = modal.querySelector("#m-sending");
      const anchor = warn || sending;
      if (!anchor) return; // modal sem layout esperado, abortar silencioso
      host = document.createElement("div");
      host.id = "send-validator";
      host.className = "send-validation";
      anchor.parentNode.insertBefore(host, anchor);
    }

    const { resume, cover } = _getActiveDocs();
    const rows = [];

    if (resume) {
      rows.push(`
        <div class="send-validation-row is-ok">
          <i class="ti ti-file-type-pdf"></i>
          <span>Currículo:</span>
          <span class="send-validation-name" title="${_esc(resume.name)}">${_esc(resume.name)}</span>
        </div>`);
    } else {
      rows.push(`
        <div class="send-validation-row is-err">
          <i class="ti ti-alert-triangle"></i>
          <span><strong>Nenhum currículo PDF selecionado.</strong> Vá em <strong>Currículos</strong> e vincule um PDF ao seu perfil.</span>
        </div>`);
    }

    if (cover) {
      rows.push(`
        <div class="send-validation-row is-ok">
          <i class="ti ti-file-description"></i>
          <span>Cover Letter:</span>
          <span class="send-validation-name" title="${_esc(cover.name)}">${_esc(cover.name)}</span>
        </div>`);
    } else {
      rows.push(`
        <div class="send-validation-row is-warn">
          <i class="ti ti-info-circle"></i>
          <span>Sem Cover Letter anexada — o currículo será enviado mesmo assim.</span>
        </div>`);
    }

    host.innerHTML = rows.join("");
  }

  function _esc(s){
    return String(s||"")
      .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
      .replace(/"/g,"&quot;").replace(/'/g,"&#39;");
  }

  // Observa o modal: se sair de "gone", renderiza o validador
  _onReady(()=>{
    const modal = _findSendModal();
    if (!modal) return;
    const obs = new MutationObserver(()=>{
      if (!modal.classList.contains("gone")) {
        // Pequeno delay para garantir que outros scripts terminaram o setup
        setTimeout(_renderSendValidator, 60);
      }
    });
    obs.observe(modal, { attributes:true, attributeFilter:["class"] });

    // Também reage a mudanças nos slots de perfil (perfil pode trocar resume/cover)
    document.addEventListener("click", (e)=>{
      const t = e.target;
      if (!t) return;
      const isSlotClick = (t.closest && (t.closest(".cv-slot") || t.closest("[onclick*='applyProfileQuick']") || t.closest("[onclick*='applyModalProfileById']")));
      if (isSlotClick && modal && !modal.classList.contains("gone")) {
        setTimeout(_renderSendValidator, 90);
      }
    }, true);
  });

  // ═══════════════════════════════════════════════════════════
  // 15.C: PRÉ-CHECK no doSend (não-bloqueante, só warning)
  // ═══════════════════════════════════════════════════════════
  // Envolve doSend original para avisar caso não haja resume.
  // Se não houver, deixa o servidor decidir (continua o envio),
  // mas mostra um warning UX claro antes.
  _onReady(()=>{
    if (typeof window.doSend !== "function") return;
    const _originalDoSend = window.doSend;
    window.doSend = async function(){
      const { resume } = _getActiveDocs();
      if (!resume) {
        // Mostra warning visual mas não bloqueia (o servidor fará o resto)
        const warn = document.getElementById("m-warn");
        if (warn) {
          warn.innerHTML = `<div class="alert al-amber" style="margin-top:8px"><i class="ti ti-alert-circle"></i><span>Atenção: nenhum currículo PDF está selecionado. Recomendamos enviar um currículo antes de continuar.</span></div>`;
        }
        // Pequeno delay para o usuário ler o warning
        await new Promise(r => setTimeout(r, 600));
      }
      return _originalDoSend.apply(this, arguments);
    };
    console.debug("[v15] doSend wrapped com pré-check de anexos");
  });

  console.debug("[v15] Social + Send Validator carregados");
})();

// ══════════════════════════════════════════════════════════
//  SISTEMA DE IDIOMA (PT / EN / ES) — v19
// ══════════════════════════════════════════════════════════
const LANG_DICT = {
  pt: {
     // 🌐 v137b
    "ns0_t":"Escolha seu plano pra começar","ns0_s":"Sem plano ativo o envio fica bloqueado — nem manual, nem automático.","ns0_c":"Ver planos","ha_semplano_t":"⭐ Escolha seu plano","ha_semplano_s":"O envio de candidaturas (manual e automático) precisa de um plano ativo.","po_pend":"Pedido em análise","po_pend_t":"em revisão","po_pend_s":"Enviado · confirmação após revisão do admin","po_canc":"Pedido cancelado","po_canc_t":"não foi aceito","po_canc_s":"Você pode fazer um pedido novo com o valor certo.","po_motivo":"Motivo","po_refazer":"Fazer novo pedido","po_wa":"Falar no WhatsApp","po_fechar":"Fechar aviso","pd_conf":"✅ Confirme seus dados de contato","pd_errado":"Algum dado está errado?","pd_corrigir":"Corrigir no meu Perfil","pd_nome":"Nome","pd_wpp":"WhatsApp","pd_cidade":"Cidade","pd_toast":"Atualize seus dados aqui e volte em Planos pra concluir o pedido.",
    "ns1_t":"Crie seu perfil de candidatura","ns1_s":"\u00c9 o que vai nos e-mails para as empresas. Leva 1 minuto.","ns1_c":"Criar perfil","ns2_t":"Anexe seu curr\u00edculo (PDF)","ns2_s":"Sem curr\u00edculo anexado, suas candidaturas n\u00e3o saem.","ns2_c":"Anexar","ns3_t":"Tudo pronto! Comece a se candidatar","ns3_s":"Seu perfil est\u00e1 completo. Envie sua primeira candidatura de hoje.","ns3_c":"Buscar vagas","ns4_t":"Voc\u00ea atingiu o limite de hoje","ns4_s":"Vire VIP e envie at\u00e9 100 candidaturas por dia.","ns4_c":"Ver planos","ns5_t":"Ative o Envio Autom\u00e1tico","ns5_s":"Deixe o sistema enviar candidaturas enquanto voc\u00ea trabalha.","ns5_c":"Ativar","logs_none":"Nenhum log ainda","logs_none_s":"Os logs aparecem aqui quando voc\u00ea usar o Envio Autom\u00e1tico", // 🌐 v137: dinâmicos da varredura E2E
    "g_1":"Envio Autom\u00e1tico","g_2":"Configure e deixe o sistema trabalhar por voc\u00ea","g_7":"Curr\u00edculos","g_30":"seu curr\u00edculo (PDF)","g_31":"texto do e-mail","g_32":"at\u00e9 2 perfis: um H-2B e um H-2A","g_33":"Anexa seu curr\u00edculo PDF em cada candidatura","g_34":"Define o texto do e-mail em ingl\u00eas","g_35":"Essencial para o Envio Autom\u00e1tico funcionar","g_36":"Curr\u00edculo usado:","g_39":"Sem expiração · 450 envios/dia por Gmail conectado · intervalo configurável","roi_vipro":"Turbo — 200/dia (manual + automático)","roi_dp":"Máximo — 350/dia (manual + automático)","pf_gmail_extra_max":"🔒 Gmail Extra — exclusivo Máximo","pf_vip_infinito":"VIP Infinito","g_40":"segundos entre cada envio","g_41":"3min (padr\u00e3o)","g_42":"Adicione Gmails acima para configurar limites","g_44":"Aten\u00e7\u00e3o:","gmail_contas":"Enviar muitas candidaturas por um Gmail só pode gerar bloqueio temporário pelo Google. VIP e Turbo enviam pelo seu Gmail cadastrado (1 conta); o Máximo reveza entre 2 Gmails, o que reduz o volume por conta e o risco de bloqueio. O risco de bloqueio é de","g_46":"responsabilidade do usu\u00e1rio","g_49":"vagas pra voc\u00ea","g_50":"\ud83c\udfaf Seu perfil ser\u00e1 usado em todos os envios:","g_51":"\u25b6 Come\u00e7ar agora","g_52":"Envia sem parar 24/7. Reseta \u00e0 meia-noite e continua at\u00e9 zerar a fila.","g_53":"\ud83d\udd50 Agendar hor\u00e1rio","g_54":"Envia das X \u00e0s Y horas todo dia. Fora do hor\u00e1rio fica pausado.","g_55":"Iniciar \u00e0s","g_56":"Parar \u00e0s","g_62":"Pagamento via PIX","g_63":"*obrigat\u00f3rio","g_64":"Print da confirmação do Pix do seu pagamento","g_65":"Toque para selecionar o comprovante","g_66":"JPG, PNG, PDF \u2014 m\u00e1x 5MB","g_68":"Para d\u00favidas, entre em contato:","g_69":"1 empresa confirmar = voc\u00ea est\u00e1 nos EUA \u2708\ufe0f","g_128":"desaparecer de qualquer lugar p\u00fablico","g_129":"fazer login novamente com o mesmo e-mail","g_150":"Este perfil ser\u00e1 usado nos envios manuais e autom\u00e1ticos","g_151":"curr\u00edculo (PDF)","g_155":"\u2460 Curr\u00edculo &amp; Cover Letter (PDF)","g_156":"\ud83d\udcc4 Curr\u00edculo (PDF)","g_157":"\u2705 Curr\u00edculo vinculado a este perfil","g_158":"\ud83d\udce4 Novo arquivo \u2014 ser\u00e1 enviado ao salvar","g_159":"Clique ou arraste um PDF para fazer upload","g_160":"M\u00e1x. 5MB","g_161":"ou escolha da sua conta","g_163":"apenas nas vagas do tipo de visto deste perfil","g_170":"Selecione as categorias para as quais este perfil ser\u00e1 usado automaticamente","g_190":"Crie seu primeiro Perfil de Curr\u00edculo para","g_191":"come\u00e7ar a enviar candidaturas","g_204":"S\u00f3 precisa estar logado uma vez.","g_212":". É por ela que conferimos o seu pagamento.","g_178":"Só o plano Máximo pode conectar um 2º Gmail de envio (o robô reveza entre os dois e reduz o risco de bloqueio). VIP e Turbo usam 1 e-mail; sem plano não dá pra vincular Gmail.","g_188":". Voc\u00ea pode ter","g_189":"o perfil que voc\u00ea escolher no Passo 3 do assistente","g_193":"Gmails de envio","g_194":"10 envios GR\u00c1TIS/dia para todos!","g_198":"\ud83d\udcec Pr\u00f3ximas candidaturas","g_199":"\u2014 Ver\u00e3o","lista_abr":"Vagas começam em abril","lista_out":"Vagas começam em outubro","lista_ano":"Contratam o ano todo","g_202":"O envio alterna","g_203":"O autom\u00e1tico zerou a fila? Resetar enviados","g_205":"Hor\u00e1rio (Bras\u00edlia)","g_207":"🧾 Meus pedidos","g_210":"📸 Comprovante do pagamento","g_211":"📅 Data em que você pagou","g_239":"Configura\u00e7\u00f5es","g_239b":"Sess\u00e3o","g_239c":"Mais","tut_center":"🎓 TUDO QUE AG\u00caNCIAS COBRAM \u2014 AQUI \u00c9 GR\u00c1TIS","settings_adv":"Configura\u00e7\u00f5es avan\u00e7adas","g_241":"Zona de perigo","g_256":"Planilhas compat\u00edveis","g_257":"Categorias de vaga","pe_cover_note":"📝 A <strong>cover letter</strong> (carta de apresentação) <strong>NÃO é obrigatória</strong> — só o <strong>résumé</strong> (seu currículo em PDF, logo acima) já basta pra se candidatar. Se tiver uma, ela vai junto e pode ajudar; se não tiver, pule esta parte sem problema.","pe_subj_title":"② Título do e-mail (assunto)","pe_subj_help":"O <strong>título</strong> (também chamado de assunto) é a primeira coisa que o empregador vê na caixa de entrada, antes de abrir o e-mail. Ele diz, em poucas palavras, do que se trata a sua mensagem. Escreva do seu jeito, em inglês, de forma curta e direta. Preencha <strong style='color:var(--red)'>3 versões diferentes</strong> (os 3 campos já estão abertos; pode adicionar mais). O sistema alterna entre elas a cada envio e usa exatamente o que você escrever, sem acrescentar nem trocar nada.","pe_count0":"0 de 3 preenchidos","pe_subj_add":"Adicionar outro título","pe_subj_warn":"Escreva pelo menos <strong>3 títulos diferentes</strong> (os campos com *) — é a proteção contra bloqueio por spam.","pe_body_title":"③ Corpo do e-mail (a mensagem)","pe_body_help":"O <strong>corpo</strong> é a mensagem do e-mail, o texto que o empregador lê depois de abrir. É aqui que você se apresenta: quem é você, que tipo de trabalho procura, qual é a sua experiência e como a empresa pode falar com você. Escreva com as suas próprias palavras, em inglês. Preencha <strong style='color:var(--red)'>3 versões diferentes</strong> (os 3 campos já estão abertos). O sistema usa exatamente o que você escrever, sem acrescentar nem trocar nada.","pe_body_add":"Adicionar outro texto","pe_body_warn":"Escreva pelo menos <strong>3 textos diferentes</strong> (os campos com *) — é a proteção contra bloqueio por spam.", // 🌐 v136: varredura final (auto)
    "gu_t":"Como o H2BApply usa sua conta Google","gu_b":"Pedimos <strong>uma única permissão</strong> do Google: enviar e-mails pelo seu Gmail (<code style=\"background:rgba(255,255,255,.08);padding:1px 6px;border-radius:5px\">gmail.send</code>) — usada exclusivamente para enviar as candidaturas de emprego que <strong>você mesmo escreve e autoriza</strong>. O H2BApply <strong>nunca lê, nunca armazena e nunca acessa sua caixa de entrada</strong>. As respostas dos empregadores chegam direto no seu próprio Gmail. Você pode revogar o acesso a qualquer momento em myaccount.google.com.","gu_l":"Leia nossa Política de Privacidade completa →", // ✅ v145: transparência do uso da conta Google (verificação OAuth)
    "pe_draft_confirm":"📝 Achamos um rascunho salvo deste perfil (sua sessão deve ter caído antes de salvar). Restaurar o texto?","pe_draft_restored":"📝 Rascunho restaurado","pe_session_lost":"🔒 Sua sessão caiu (o servidor reiniciou) — seu texto JÁ ESTÁ SALVO aqui no aparelho. Faça login de novo e abra este perfil de novo que ele volta sozinho.", // 📝 v143: rascunho do editor de perfil (caso Keyla)
    "au_t":"Regra de conta única — leia antes de entrar","au_b":"Cada pessoa pode ter uma conta no H2BApply. Criar uma segunda conta — mesmo com outro e-mail — pode causar <strong>banimento permanente das duas contas</strong>, sem devolução de nada. Lembre-se: o nome no seu currículo é sempre o mesmo, e o sistema cruza nome, telefone e aparelho sozinho — conta duplicada é fácil de detectar. As vagas de acesso são limitadas: use sempre o <strong>mesmo usuário</strong> e nunca crie uma segunda conta.","au_f":"✅ 1 pessoa = 1 conta = todos os seus envios e dias de VIP sempre juntos e seguros.", // ⚠️ v149: regra de conta única (ordem do dono)
    "ai_t":"Instalar o app","ai_ios":"No iPhone (Safari): toque no botão <b>Compartilhar</b> (quadrado com seta) e escolha <b>Adicionar à Tela de Início</b>.","ai_and":"No Chrome do celular: toque no menu <b>⋮</b> (canto superior) e escolha <b>Instalar aplicativo</b> ou <b>Adicionar à tela inicial</b>. No computador, use o ícone de instalar na barra de endereço.","ai_ok":"Entendi",
    "rc_btn":"Reconectar meu Gmail","rc_sub":"Use o MESMO Gmail do seu cadastro e MARQUE todas as caixinhas na tela do Google. Sua fila continua salva e o robô volta sozinho.",
    "sm_retry":"O servidor está reiniciando — tentando de novo em instantes…","sm_fail":"Não consegui carregar a lista.","sm_again":"Tentar novamente",
    "sa_wait":"Leia com atenção — você poderá fechar em {s}s","sa_done":"Pronto! Toque no X para fechar.","sa_close":"Fechar","sa_wait_aria":"Aguarde o contador para poder fechar",
    "pw_ativo":"Seu plano foi ativado! Já pode usar.","pw_atual":"Seu plano foi atualizado.",
    "mc_1":"Minha Conta","mc_13":"Comprovante recebido — aguardando confirmação","mc_14":"Renove seu plano na aba Planos.","mc_15":"ATENÇÃO: expira em","mp_pend":"⏳ Em análise","mp_pago":"💰 Pagamento recebido — aguardando confirmação","mp_canc":"✖ Cancelado","mp_canc_sub":"Se achar que foi engano, chame no WhatsApp","mp_motivo":"Motivo","mp_ileg":"⚠️ Não conseguimos ler seu comprovante — reenvie uma foto nítida.","mp_ok":"✅ Comprovante conferido pelo robô","mp_analise":"🔍 Comprovante em análise","mp_reenviar":"📤 Reenviar comprovante","mp_media":"confirmação média real","mp_sub24":"Analisamos e confirmamos — você recebe notificação", "mc_2":"Sem plano ativo","mc_7":"🧾 Último pedido:","mc_8":"aguardando confirmação do admin","mc_9":"confirmado — plano ativado","mc_10":"cancelado","mc_11":"Você ainda não fez nenhum pedido.","mc_12":"Assine um plano pra liberar o envio de candidaturas — manual e automático.", // 👤 2.0-P6: Minha Conta em 5s (v170: sem sistema de diamantes; v172-FIX 12/09: conta sem plano não envia NADA, nunca mais "limite grátis")
    "cu_home_cta":"Conhecer","cu_tab_prog":"\u270b Envio de vagas","cu_sb1":"\ud83c\udf93 INGL\u00caS PARA A VIDA","cu_sb2":"Programa de ingl\u00eas","cu_home_t":"\ud83c\udf93 Ingl\u00eas Para a Vida","cu_home_s":"Programa de ingl\u00eas para H-2B e H-2A. Teste de n\u00edvel gr\u00e1tis.","cu_mm":"\ud83c\udf93 INGL\u00caS PARA A VIDA \u2014 programa de ingl\u00eas","cu_tab_curso":"\ud83c\udf93 Ingl\u00eas Para a Vida","tut_tab_sub":"Guia dos vistos + passo a passo do site","tv_tab_sub":"Todos os v\u00eddeos do Diego","tv_b0":"\ud83d\udcd8 BLOCO 0 \u2014 Comece por aqui: entenda os vistos H-2B e H-2A","tv_b1":"\ud83d\udcf1 BLOCOS 1 a 6 \u2014 Como usar o H2BApply, passo a passo","tv_pref":"Prefere assistir? Veja os v\u00eddeos do Diego","tv_sb1":"\ud83c\udf93 TUDO QUE AG\u00caNCIAS COBRAM","tv_sb2":"AQUI \u00c9 GR\u00c1TIS","tv_h":"\ud83c\udf93 TUDO QUE AG\u00caNCIAS COBRAM \u2014 AQUI \u00c9 GR\u00c1TIS","tv_hs":"Aulas passo a passo e todos os v\u00eddeos do Diego, de gra\u00e7a, dentro do H2BApply. Somos gratuitos e n\u00e3o somos ag\u00eancia.","tv_tab":"Aprenda com v\u00eddeo","tv_load":"\u23f3 Carregando os v\u00eddeos do Diego...","tv_err":"\u26a0\ufe0f N\u00e3o deu pra carregar os v\u00eddeos agora. Confira a internet e tente de novo.","tv_retry":"Tentar de novo","tv_intro":"Os v\u00eddeos tocam aqui dentro, no player oficial do YouTube \u2014 cada visualiza\u00e7\u00e3o conta no canal do Diego. Comece pela primeira se\u00e7\u00e3o e siga a ordem sugerida.","tv_aviso":"V\u00eddeos informativos do canal do Diego, s\u00f3cio do H2BApply. O H2BApply \u00e9 gratuito e n\u00e3o \u00e9 ag\u00eancia: nada aqui garante vaga, aprova\u00e7\u00e3o de visto ou resultado. Confira sempre as regras nos sites oficiais do DOL e do USCIS.","tv_play":"Assistir aqui","tv_yt":"Assistir no YouTube","tv_canal":"Ver todos no canal do Diego","tv_novo":"NOVO","tv_n":"V\u00eddeo n\u00ba","tv_vids":"v\u00eddeos","tv_ir":"Ir para","tv_home_t":"\ud83c\udf93 TUDO QUE AG\u00caNCIAS COBRAM \u2014 AQUI \u00c9 GR\u00c1TIS","tv_home_s":"Aulas passo a passo e todos os v\u00eddeos do Diego, sem pagar nada.","tv_home_cta":"Ver agora","tut_t":"\ud83d\udcd6 Aprenda lendo","tut_s":"18 passo a passos — tudo o que dá pra fazer no H2BApply, explicado tela por tela (vários já com fotos reais)","tut_ph":"🔍 O que você quer aprender? Ex.: currículo, automático, planos...","tut_v":"Nada encontrado com essa palavra — tente outro termo (ex.: \"enviar\", \"plano\", \"perfil\").","tut_load":"⏳ Carregando os tutoriais...", // 📖 v160
    "apr_t":"🇺🇸 Aprenda tudo sobre as regras dos vistos H-2B e H-2A","apr_s":"Guia completo, educativo e baseado em fontes oficiais do governo dos EUA — pra você entender de verdade como o processo funciona e reconhecer golpes","apr_load":"⏳ Carregando o guia completo...", // 🇺🇸 v961
    "consent_title":"☑️ Antes de continuar","consent_b1":"É um serviço digital pago de automação de envio — o H2BApply nunca escreve o e-mail por você; o conteúdo enviado é sempre seu.","consent_b2":"O preço mostrado agora é o valor final a pagar.","consent_b3":"Depois de pagar via PIX, envie o comprovante e continue logado na mesma conta até a confirmação — automática quando bate, e sempre conferida pela nossa equipe.","consent_b4":"O risco de bloqueio da conta Gmail é do Google (terceiro), não do H2BApply — dá pra reduzir usando mais de uma conta de envio.","consent_b5":"Você pode acompanhar o status do seu pedido a qualquer momento na aba 🧾 Meus pedidos.","consent_check":"Li e entendo como o programa funciona e o que estou pagando.","consent_terms_link":"Ver Termos completos →","consent_required_msg":"Marque que você leu e entende antes de continuar.","consent_choose_plan":"Escolha um plano e o período antes de continuar.","plan_step1_title":"Escolha seu plano e período","plan_step1_intro":"Você paga <strong>diretamente</strong> pelo plano escolhido, uma única vez, sem renovação automática. Escolha o período (15, 30 ou 60 dias), veja os limites de cada plano e o preço final aparece na hora, antes de pagar.","plan_calc_empty":"Escolha um plano e o período","plan_error_load":"Não deu pra carregar os planos.","plan_try_again":"Tentar de novo","plan_auto_faq_q":"🤖 Como funciona o Envio Automático?","plan_auto_faq_a":"O robô manda as candidaturas sozinho, pelo seu próprio Gmail, usando o currículo e os textos que você mesmo escreveu no seu perfil — ele nunca inventa nada. Esse recurso vem incluído nos planos Turbo e Máximo desde o primeiro dia (o Manual não tem automático: você escolhe e envia cada candidatura). Pra usar o automático, você escolhe a fonte de vagas, ajusta os filtros e escolhe o perfil, toca em Iniciar e pode até fechar o app: ele continua enviando sozinho, um a cada ~7 minutos (ritmo humano, pra proteger sua conta Gmail de bloqueio pelo Google), até bater o limite diário do seu plano — aí ele pausa sozinho e volta a enviar no dia seguinte.","plan_faq_title":"❓ Perguntas frequentes","plan_faq1_q":"Qual a diferença entre os 3 planos?","plan_faq1_a":"Manual dá só candidaturas manuais (você escolhe e envia uma por uma). Turbo soma o robô automático ao manual. Máximo tem o maior volume automático (300/dia) com 2 contas Gmail, mas menos manuais (50/dia) — pensado pra quem quer o máximo volume via robô.","plan_faq2_q":"Por que o plano de 60 dias é mais barato por dia?","plan_faq2_a":"O período mais longo já vem com desconto embutido — você paga menos por dia sem perder nenhum limite diário. O preço exato de cada opção aparece antes de você pagar, direto da nossa tabela oficial.","plan_faq3_q":"O que acontece quando meu plano vencer?","plan_faq3_a":"O envio para automaticamente no dia em que vence — nunca cobramos de novo sozinhos. Quando quiser continuar, é só escolher um plano de novo aqui na aba Planos.","plan_faq4_q":"Posso cancelar e ser reembolsado?","plan_faq4_a":"Sim: você tem até 7 dias corridos após o pagamento pra desistir e pedir reembolso (direito de arrependimento do Código de Defesa do Consumidor). Se o plano já foi usado nesse período, o reembolso é proporcional ao que sobrou. Depois dos 7 dias, não há reembolso automático — veja os Termos completos.","plan_faq5_q":"O envio automático é seguro pro meu Gmail?","plan_faq5_a":"O robô manda num ritmo humano (~7 minutos entre envios) pra reduzir o risco de bloqueio do Google. No plano Máximo, os envios revezam entre 2 contas Gmail, o que reduz ainda mais o volume por conta. Ainda assim, o risco de bloqueio é do Google (terceiro) — nunca do H2BApply.","plan_faq7_q":"O plano de 15 dias é a metade do de 30?","plan_faq7_a":"Sim: custa exatamente a metade e dá os MESMOS limites diários do plano cheio — só vale metade do tempo. É o jeito de começar com menos. O preço por dia é igual ao de 30 dias (só o de 60 sai mais barato por dia), e quando terminar você compra de novo se quiser — nada renova sozinho.","consent_b6":"O plano vale pelo período escolhido (15, 30 ou 60 dias corridos), contado a partir da ativação, e não renova sozinho — nunca cobramos de novo.","comp_hint2":"Pix imediato (não agendado). Envie o print inteiro, com valor, data/hora e o nome de quem recebeu.","plan_faq6_q":"Vocês garantem que vou conseguir um emprego?","plan_faq6_a":"Não. O H2BApply é a ponte até o empregador — nunca o autor da sua candidatura nem garantidor do resultado. Contratação, resposta de empresas, aprovação de visto e entrada nos EUA dependem só de empregadores e autoridades americanas, fora do nosso controle.", // 💎 v170: compra direta de plano — consentimento informado (CEO mode, 09/09/2026); v172-FIX 12/09: removida menção a "moeda intermediária" (referência ao sistema antigo já retirado) + explicação do automático reorganizada (dono: "ficou um pouco confuso")
     // 🎯 v139: Vagas pra você (Home)
    "fq1":"Fila concluída! Você aplicou para todas as vagas.","fq2":"🏆 Fila concluída! Aguarde as respostas chegarem.","fq3":"Todas as candidaturas enviadas! O sucesso está a caminho.","fq4":"Fila zerada! Você deu um grande passo hoje.","h_faq_visa":"<strong>Isso garante emprego ou visto? Não.</strong> O H2BApply é uma ferramenta que envia e-mails para você. A decisão de te contratar é do empregador. A decisão do visto é do consulado americano. Quanto mais candidaturas você enviar, maiores as chances de receber uma oferta.","g_260":"Adicione um segundo Gmail. O automático distribui os envios entre os dois emails, reduzindo risco de spam.","g_261":"Os e-mails sairão com o currículo e os textos do perfil escolhido no Passo 3 — assuntos e corpos alternam automaticamente contra spam.","g_262":"O sistema rotaciona entre os assuntos e corpos de e-mail cadastrados para evitar parecer spam. Quer ajustar algo? Toque em \"Trocar\" acima.","g_268":"Perfil único: seu perfil serve automaticamente para qualquer vaga, de qualquer planilha.","g_270":"Você escreve os textos — o H2BApply nunca preenche isso por você, só entrega.","g_273":"Máx. 3MB", // 🌐 v137c: sons/boas-vindas/extrato/FAQ + 11 textos longos da varredura
    // Nav
    "home":"Home","auto":"Auto",
    // Sidebar
    "notifications":"Notificações","plans":"💎 Planos","profile":"Perfil","admin":"Painel Admin","logout":"Sair","logout_confirm":"Sair da sua conta? Você pode entrar de novo a qualquer momento com seu usuário e senha.", // v167: botão de sair (achado E2E crítico)
    // Home
    "auto_title":"Envio Automático","auto_sub":"Toque para configurar e iniciar",
    "manual":"Manual","search":"Pesquisar","responses":"Respostas","auto_lbl":"Automático",
    "me":"Eu","profiles":"Currículos",
    // Plans
    "roi_calc":"Calculadora de Resultados","roi_if":"Se apenas 1% das empresas responder positivamente:","roi_cta":"Basta 1 empresa confirmar → você está nos EUA ✈️",
    // Jobs
    // v119: sugestões instantâneas da busca
    "sug_companies":"Empresas","sug_roles":"Cargos","sug_cities":"Cidades","sug_regions":"Regiões","sug_states":"Estados","sug_jobs":"vagas",
    "extra_gmail":"Gmail Extra para Envios","upgrade_to_enable":"Assine um plano para ativar.",
    // ⭐ v134 — funil do limite
    
    
    
    "upsell_title":"Seu limite de hoje acabou — as vagas não esperam","upsell_left":"Ainda restam {n} vagas disponíveis HOJE que você não vai alcançar no plano atual. Assine um plano e continue agora mesmo — comprovante conferido, plano ativado.",
    "upsell_left_generic":"Amanhã o limite volta — mas as melhores vagas de hoje já terão recebido outros candidatos. Assine um plano e continue agora.",
    "upsell_cta":"Ver planos e assinar","upsell_later":"Continuar amanhã",
    // 🌐 Etapa 5 do i18n — status dinâmicos do robô
    "st_starting":"🟡 Iniciando...","st_sending":"🟢 Enviando...","st_paused":"⏸ Pausado",
    "st_no_session":"⚠️ Entre de novo no H2BApply","st_finished":"✅ Concluído","st_resuming":"🟢 Retomando...",
    "st_refilled":"🔄 Fila recarregada — enviando...","st_wait_interval":"⏳ Aguardando intervalo...","st_wait_hour":"⏳ Aguardando horário...",
    "st_wait_limit":"📊 Limite diário atingido","st_wait_rate":"⏳ O Google pediu uma pausa — retomamos sozinhos",
    "st_auth_err":"⛔ Pausado — reconecte seu Gmail","st_token_revoked":"🔐 Acesso ao Gmail revogado — reconecte",
    "st_no_refresh":"🔐 Reconecte seu Gmail para reativar","st_corrupt":"❌ Fila com problema — reinicie o automático",
    "hint_auth_err":"Abra o Envio Automático e toque em “Conectar meu Gmail” — sua fila continua salva e o robô volta sozinho.",
    "hint_token_revoked":"Abra o Envio Automático e toque em “Conectar meu Gmail” — sua fila continua salva e o robô volta sozinho.",
    "hint_no_refresh":"Abra o Envio Automático e toque em “Conectar meu Gmail” — sua fila continua salva e o robô volta sozinho.",
    "hint_no_session":"Entre de novo no H2BApply com seu usuário e senha — sua fila continua salva.",
    "hint_corrupt":"Toque em Parar e inicie o automático de novo.",
    "hint_rate":"Proteção normal do Gmail contra spam — nada a fazer, o robô retoma sozinho.",
    "cd_soon":"Enviando em instantes...","cd_next":"Próximo envio em","cd_starts":"Inicia em","cd_resumes":"Retoma em",
    // 🌐 Etapa 4 do i18n — Perfil/Planos/Ranking/Configurações
    "personal_data":"Dados Pessoais","required_lbl":"OBRIGATÓRIO",
    "plans_title":"Planos H2BApply","plans_sub":"Escolha um plano, pague via PIX e envie o comprovante",
    "plan_blocked_title":"Assinaturas novas estão pausadas no momento",
    "plan_blocked_msg":"Estamos com uma manutenção rápida no sistema de pagamento — volte em instantes. Se você já é assinante, seu plano continua funcionando normalmente.",
    "insta_kicker":"Siga a gente no Instagram",
    "insta_sub":"Novidades do H2BApply e dicas de H-2B/H-2A no perfil oficial do site.",
    "insta_close":"Fechar destaque do Instagram",
    "gm_new_t":"✅ Plano ativo — falta conectar o seu Gmail",
    "gm_new_s":"É por ele que o H2BApply envia as suas candidaturas. Leva 1 minuto. O site só ENVIA — nunca lê a sua caixa de entrada.",
    "gm_re_t":"⚠️ Seu Gmail desconectou — reconecte pra voltar a enviar",
    "gm_re_s":"O Google encerrou a autorização do seu Gmail (acontece por segurança). Reconecte em 1 minuto — seu plano e seus dias continuam valendo.",
    "gm_btn":"Conectar meu Gmail agora",
    "h2u_t":"🌾 Planilha H-2A atualizada em {d}",
    "h2u_s":"+{a} vagas novas na última atualização · vaga mais recente protocolada em {r}",
    "h2u_next":"Próxima atualização automática: {d}",
    "h2u_short":"atualizada {d}",
    "h2u_never":"A primeira atualização automática da planilha H-2A está sendo preparada.",
    "pfg_t":"Gmail de envio",
    "pfg_s":"Conecte o Gmail que vai enviar suas candidaturas. Leva 1 minuto.",
    "pfg_free":"Somente conecte seu Gmail com um plano ativo.",
    "pfg_ok":"Gmail conectado",
    "gm_btn_re":"Reconectar meu Gmail agora",
    "gm_steps":"1) Toque no botão · 2) Entre com o Gmail que você cadastrou · 3) Aceite a permissão de enviar e-mails",
    "gm_hdr":"Conectar Gmail",
    "gm_hdr_re":"Reconectar Gmail",
    "gm_err_default":"Seu Gmail precisa ser conectado pra enviar candidaturas.",
    "gm_toast_ativo":"🎉 Plano ativo! Último passo: conecte o seu Gmail pra começar a enviar.",
    "gm_done_4":"Com o plano ativo, aparece um botão grande “Conectar Gmail” no topo do Início — é por ele que seus e-mails saem.",
    "insta_cta":"Seguir no Instagram",
    "insta_aria":"Abrir o Instagram @h2bapply em nova aba",
    "contact_data":"Seus dados de contato","contact_sub":"Para ativarmos seu plano e entrar em contato",
    "order_summary":"📋 Resumo do pedido","notes_lbl":"Observações",
        "settings_sub":"Sua conta, sua privacidade.","your_account":"Sua conta",
    // 🌐 Etapa 3 do i18n — Automático/Notificações
    "auto_cfg_sub":"Configure uma vez. O sistema envia enquanto você trabalha.",
    "queue_progress":"Progresso da fila","last_sends":"Últimos envios",
    "auto_src_title":"Escolha a fonte das vagas","auto_src_sub":"Selecione de onde puxar as vagas",
    "auto_cv_title":"Qual currículo usar?","auto_cv_sub":"Os e-mails sairão com o currículo e os textos deste perfil",
    "auto_start_btn":"🤖 Começar Envio Automático","auto_confirm_btn":"🚀 Confirmar Envio Automático",
    "auto_when":"Quando começar?","auto_bg_ok":"✅ Funciona com app fechado!",
    // 🌐 Etapa 2 do i18n — Vagas/Pesquisa/modal de envio
    "sort_rand":"🔀 Aleatório","sort_wage":"💰 Maior salário","sort_start":"🗓️ Começa logo","sort_recent":"Recentes",
    "q_ph":"Cargo, empresa...",
    "manual_today":"Envios manuais hoje","send_by":"📧 Enviar por","resume_lbl":"📄 Currículo",
    "sending":"Enviando...","optional_lbl":"(opcional)","add_new":"+ Adicionar",
    "logs_auto_title":"📋 Logs do Envio Automático","logs_auto_sub":"Histórico completo de todos os envios automáticos",
    // 🌐 Etapa 1 do i18n profissional (12/08)
    "home_welcome":"Bem-vindo(a) de volta! Pronto para enviar muitas candidaturas hoje?",
    "home_hero_badge":"Vagas sazonais em todos os EUA","home_hero_h1a":"Trabalhe nos EUA","home_hero_h1b":"com mais oportunidades",
    "home_stat_jobs":"Vagas Disponíveis","home_stat_companies":"Empresas Contatadas","home_stat_emails":"E-mails Enviados",
    "home_activity_title":"Atividade Recente","home_tips_title":"Dicas para mais respostas",
    
    "home_tip1":"Use um currículo em inglês claro e objetivo.","home_tip2":"Envie para muitas vagas — o volume aumenta suas chances.",
    "home_tip3":"Personalize a carta de apresentação.","home_tip4":"Mantenha seu perfil sempre atualizado.","home_tip5":"Verifique sua caixa de spam.",
    "home_tip_quote":"Disciplina hoje, oportunidades amanhã.",
    "home_auto_b1":"Envia pra várias vagas por dia","home_auto_b3":"Nunca repete uma candidatura","home_auto_b4":"Funciona 24h — você não precisa ficar online","home_auto_cta":"Iniciar Envio Automático",
    "home_man_b1":"Pesquise e filtre as vagas","home_man_b4":"Envie quando estiver pronto",
    "manual_send_title":"Listas randomizadas","manual_send_sub":"Copie o e-mail das vagas e envie de graça, ou envie com 1 clique",
    "plans_send_title":"💎 Planos","plans_send_sub":"Assine um plano e turbine seus envios", // 🌐 v166: 3º CTA da Home
    "home_cv_tip":"Mantenha seu currículo sempre atualizado.","home_cv_tip_link":"Editar currículo →", // 🌐 v166: dica discreta da Home
    "inicio":"Início","auto_send":"Envio Automático",
    "bn_jobs":"Listas","bn_more":"Mais","bn_more_title":"Mais opções","bn_auto":"Envio Automático","bn_tutorial":"🎓 TUDO QUE AG\u00caNCIAS COBRAM \u2014 AQUI \u00c9 GR\u00c1TIS","bn_settings":"Configurações", // 📱 v171: bottom-nav de 5 itens (era 3 — Enviadas/Vagas não tinham acesso direto no mobile)
    "sent_tab":"Enviadas","download_app":"Baixar App",
    "hist_short":"Enviadas",
    "greet_m":"👋 Bom dia,","greet_t":"👋 Boa tarde,","greet_n":"👋 Boa noite,","greet_d":"👋 Madrugada,",
    // v126: aba Vagas Salvas
    "saved_jobs":"Vagas Salvas",
    // v120: cooldown do manual editável
    "cd_on_lbl":"Proteção: 1 min entre envios manuais","cd_change":"alterar",
    "cd_off_lbl":"Proteção de 1 min DESLIGADA","cd_reactivate":"reativar",
    "cd_modal_title":"Desligar a proteção de 1 minuto?",
    "cd_modal_body":"O intervalo de 1 minuto entre envios manuais protege a sua conta. Enviar muitos e-mails rápido demais faz o Google marcar sua conta como spam — e o seu Gmail tem MUITA chance de ser BLOQUEADO PARA SEMPRE. O envio automático não muda: continua 1 a cada 7 minutos.",
    "cd_modal_agree":"Entendo o risco: meu Gmail pode ser bloqueado para sempre, e a responsabilidade é minha.",
    "cd_modal_keep":"Manter proteção","cd_modal_off":"Desligar mesmo assim",
    "cd_toast_off":"⚠️ Proteção de 1 min desligada — cuidado com o ritmo!","cd_toast_on":"✅ Proteção de 1 min reativada",
    "all":"Todas","random":"🔀 Aleatório","recent":"Recentes",
    "select_job":"Selecione uma vaga","select_job_sub":"Clique para ver os detalhes e candidatar-se",
    "back_jobs":"Voltar às vagas","job_search_ph":"Cargo, empresa, estado...",
    // History
    "hist_title":"Candidaturas Enviadas","hist_search_ph":"Buscar empresa, cargo ou e-mail...","hist_banner":"Suas candidaturas, sempre à mão",
    "hist_info":"O botão Reset apaga tudo e faz as vagas voltarem para a lista (útil para recandidatar-se).","home_footer_tag":"Mais que um sistema. É o seu próximo passo.",
    // Search
    "sent":"Enviadas",
    // Responses
    "all_inbox":"Todos","unread":"Não lidas","favorites":"Favoritos","this_week":"Esta semana",
    "activate":"Ativar","inbox_search_ph":"Buscar empresa, assunto...","notif_short":"Notif",
    "reply_alert":"Alerta de nova resposta","reply_alert_sub":"Som + aviso de confirmação de comprovante, status do automático e novidades (o site não lê e-mail — não avisamos quando a empresa responde)",
    "pipe_responded":"Respondeu","pipe_positive":"Interesse","pipe_interview":"Entrevista","pipe_offer":"Oferta",
    // Ranking
    // Profile
    "full_name":"Nome completo *","country":"País","city":"Cidade",
    "full_name_ph":"Seu nome completo","country_ph":"Brazil","save_data":"Salvar dados",
    "new_profile":"Criar Novo Perfil",
    "email_profiles":"Perfis de Currículo","profiles_desc":"Cada perfil define o assunto, o corpo do e-mail e o currículo a usar. O sistema escolhe o perfil certo para cada vaga automaticamente.",
    "no_profiles":"Nenhum perfil criado","no_profiles_sub":"Crie seu primeiro perfil para começar a enviar",
    // Auto
    "auto_hero_sub":"Configure uma vez. O sistema envia enquanto você trabalha.",
    "ws1_title":"Escolha a fonte das vagas","ws1_sub":"Selecione de onde puxar as vagas",
    "ws2_title":"Filtros (opcional)","summer":"Verão",
    "snd_hint_admin":"Conta admin: até {n} e-mails de envio (revezamento automático).","snd_hint_dp":"Seu plano Máximo permite 2 e-mails de envio (principal + 1 extra) — conecte o extra no Perfil pra reduzir risco de bloqueio.","snd_hint_1":"Seu plano permite 1 e-mail de envio (o principal). Só o Máximo libera um 2º Gmail extra.","snd_hint_0":"Sem plano ativo não dá pra vincular Gmail nem enviar — veja os planos.","plan_emails_1":"1 e-mail de envio","plan_emails_2":"2 e-mails de envio (revezamento)",
    // 🔍 v173 — filtros de vagas (sistema novo)
    "vf_btn":"Filtros","vf_btn_auto":"Filtrar vagas","vf_title":"🔍 Filtrar vagas","vf_title_auto":"🔍 Filtrar vagas do robô","vf_clear":"Limpar tudo","vf_apply":"Ver {n} vagas","vf_apply_auto":"Usar {n} vagas no robô","vf_apply_simple":"Aplicar filtros","vf_of":"de {m}","vf_more":"Ver mais ({n})","vf_less":"Ver menos","vf_remove":"Remover filtro","vf_filtered":"filtrado","vf_filtro":"filtro","vf_filtros":"filtros","vf_counting":"Contando vagas…","vf_nothing":"Nada encontrado com esse nome.","vf_pick_source":"Escolha a fonte das vagas primeiro (Passo 1)","vf_sec_q":"Palavra-chave","vf_q_ph":"Cargo, empresa, cidade ou nº do caso…","vf_sec_categoria":"Tipo de trabalho","vf_sec_estado":"Estado","vf_sec_salario":"Salário mínimo por hora","vf_sec_inicio":"Mês de início","vf_sec_cidade":"Cidade ou região","vf_sec_cargo":"Cargo específico","vf_sec_vagas":"Vagas abertas na empresa","vf_sec_email":"E-mail de contato","vf_sec_grupo":"Grupo da loteria H-2B","vf_search_estado":"Buscar estado…","vf_search_cidade":"Buscar cidade…","vf_search_cargo":"Buscar cargo…","vf_wage_more":"${v}+/h","vf_workers_more":"{v}+ vagas","vf_faixa":"Nesta seleção: ${min} a ${max}/h · metade das vagas paga ${med}/h ou mais","vf_no_salary":"Esta planilha ainda não tem salário publicado pelo governo (DOL) — o filtro aparece quando o dado sair.","vf_no_email":"Esta planilha ainda não tem e-mails de contato publicados pelo governo — ainda não dá pra se candidatar por aqui.","vf_no_email_auto":"Esta planilha ainda não tem e-mails de contato publicados pelo governo — o robô não tem pra quem enviar aqui. Escolha outra fonte (Jan 2026, Jul 2025 ou H-2A).","vf_zero":"Nenhuma vaga com essa combinação — remova algum filtro. O número ao lado de cada opção mostra quantas vagas sobram.","vf_all_sent":"Você já enviou pra todas as vagas com e-mail desta planilha. Escolha outra fonte ou resete as enviadas.","vf_email_lbl":"Só vagas com e-mail (dá pra se candidatar)","vf_email_com":"{n} com e-mail","vf_email_sem":"{n} sem e-mail","vf_chip_email":"Só com e-mail","vf_sug":"Também há <b>{n}</b> vaga(s) em {cat} que não citam \"{q}\" no texto.","vf_sug_btn":"Incluir na busca","vf_regions":"Regiões turísticas","vf_cities":"Cidades","vf_n_cargos":"{n} cargos","vf_dp_lock":"Exclusivo do plano Double Pro.","vf_see_plans":"Ver planos →","vf_grupo_lbl":"Grupo {g}","vf_count_auto":"vagas com e-mail prontas pro robô","vf_ws2_sub":"Tipo de trabalho, estado, salário, mês de início… Cada opção mostra quantas vagas sobram. O robô só envia pra vagas com e-mail.","vf_no_cidade":"Esta planilha ainda não tem cidade publicada pelo governo (DOL) — o filtro aparece quando o dado sair.","vf_no_inicio":"Esta planilha ainda não tem data de início publicada pelo governo (DOL) — o filtro aparece quando o dado sair.","vf_no_cargo":"Esta planilha ainda não tem o cargo de cada vaga publicado pelo governo (DOL) — o filtro aparece quando o dado sair.","vf_no_vagas":"Esta planilha ainda não tem o número de vagas de cada empresa publicado pelo governo (DOL) — o filtro aparece quando o dado sair.","vf_no_exp":"Esta planilha ainda não tem a experiência exigida publicada pelo governo (DOL) — o filtro aparece quando o dado sair.","vf_no_temporada":"Esta planilha ainda não tem as datas da temporada publicadas pelo governo (DOL) — o filtro aparece quando o dado sair.","vf_ponte":"Usar os mesmos filtros da minha busca","vf_ponte_ok":"Filtros da sua busca copiados pro robô","vf_ws2_dyn":"Dá pra filtrar por {d}. Cada opção mostra quantas vagas sobram. O robô só envia pra vagas com e-mail.","email_locked":"Sua sessão expirou — toque para entrar de novo e ver o e-mail do empregador","vf_meses":"Jan,Fev,Mar,Abr,Mai,Jun,Jul,Ago,Set,Out,Nov,Dez","vf_chip_sem_email":"Incluindo vagas sem e-mail (não dá pra se candidatar)","vf_erro":"Não deu pra carregar as opções.","vf_erro_btn":"Tentar de novo","vf_grupo_expl":"O governo sorteia as vagas H-2B em grupos (A, B, C…). O grupo indica a ordem em que o pedido do empregador entra no sorteio.","vf_vazio_t":"Nenhuma vaga com essa combinação de filtros.","vf_vazio_busca":"Sua busca por “{q}” não achou nada nesta planilha.","vf_vazio_ativos":"Filtros ativos agora:","vf_vazio_tirando":"Tirando {f}, aparecem {n} vagas.","vf_vazio_tirar":"Tirar esse filtro","vf_vazio_ajustar":"Ajustar filtros","vf_vazio_sem_email_t":"Planilha ainda em preparação","vf_vazio_sem_email":"Esta planilha tem {n} vagas, mas o governo ainda não publicou nenhum e-mail de contato — não dá pra se candidatar por aqui ainda. O robô completa sozinho assim que os contatos saírem.","vf_vazio_outra":"Ver a planilha recomendada","vf_sec_exp":"Experiência exigida","vf_sec_temporada":"Temporada","vf_sec_visa":"Tipo de visto","vf_exp_0":"Não exige experiência","vf_exp_ate":"Até {n} meses","vf_exp_sem":"{n} vagas ainda não informam a experiência exigida.","vf_temp_futura":"🔜 Início mais pra frente","vf_temp_aberta":"▶️ Data de início já passou","vf_temp_encerrada":"📅 Data de fim já passou","vf_temp_semdata":"📆 Sem data publicada","vf_temp_nota":"Por padrão a lista esconde as vagas que já terminaram. Marque \"Temporada encerrada\" pra vê-las.","vf_um_valor":"Todas as vagas desta planilha têm o mesmo valor aqui: {v}. Por isso este filtro não separa nada e não é oferecido.","vf_meses_passados":"Ver mais meses ({n})","vf_chip_encerradas":"Escondendo {n} vagas com temporada encerrada — mostrar","winter":"Inverno",
    "all_ready":"Tudo pronto? Inicie agora!","start_auto":"🤖 Começar Envio Automático",
    "sent_lbl":"Enviados","failed":"Falhas","in_queue":"Na fila","daily_limit":"Limite diário",
    "progress":"Progresso","next_app":"Próxima candidatura",
    "pause":"Pausar","resume":"Retomar","stop":"Parar","latest_sends":"Últimos envios",
    // Preflight
    "confirm_auto":"Confirmar Envio Automático","jobs_in_queue":"vagas na fila",
    "est_time":"tempo estimado","between_emails":"entre e-mails",
    "start_now":"Começar agora","start_now_sub":"1º e-mail sai em segundos. Usa a janela já configurada.",
    "schedule":"Agendar horário","schedule_sub":"Começa e para em horário que você escolher (BRT).",
    "schedule_time":"Horário (Brasília)","start_at":"Iniciar às","stop_at":"Parar às",
    "cancel":"Cancelar","confirm_start":"Confirmar e Iniciar",
    "gmail_limit_title":"Limite Gmail","works_closed":"Funciona com app fechado!",
    "only_login_once":"Só precisa estar logado uma vez.",
    "when_start":"Quando começar?","how_profiles_used":"Como seus perfis serão usados:",
    // Notifications
    // Logs
    "logs":"Logs",
    // Send modal
    "send_title":"Enviar Candidatura","send_profile":"Perfil de envio","send_btn":"Enviar",
    // General
    "loading":"Carregando...","error":"Erro",
    "close":"Fechar","delete":"Excluir",
    // Sys notif
  },
  en: {
     // 🌐 v137b
    "ns0_t":"Pick your plan to start","ns0_s":"Without an active plan, sending is blocked \u2014 manual and automatic.","ns0_c":"See plans","ha_semplano_t":"\u2b50 Pick your plan","ha_semplano_s":"Sending applications (manual and automatic) requires an active plan.","po_pend":"Order under review","po_pend_t":"under review","po_pend_s":"Sent \u00b7 confirmed after admin review","po_canc":"Order cancelled","po_canc_t":"was not accepted","po_canc_s":"You can place a new order with the correct amount.","po_motivo":"Reason","po_refazer":"Place a new order","po_wa":"Chat on WhatsApp","po_fechar":"Dismiss notice","pd_conf":"\u2705 Confirm your contact details","pd_errado":"Something wrong?","pd_corrigir":"Fix it in my Profile","pd_nome":"Name","pd_wpp":"WhatsApp","pd_cidade":"City","pd_toast":"Update your details here, then go back to Plans to finish the order.",
    "ns1_t":"Create your application profile","ns1_s":"It's what goes in the emails to companies. Takes 1 minute.","ns1_c":"Create profile","ns2_t":"Attach your resume (PDF)","ns2_s":"Without a resume attached, your applications won't go out.","ns2_c":"Attach","ns3_t":"All set! Start applying","ns3_s":"Your profile is complete. Send your first application today.","ns3_c":"Find jobs","ns4_t":"You hit today's limit","ns4_s":"Go VIP and send up to 100 applications a day.","ns4_c":"See plans","ns5_t":"Turn on Auto Send","ns5_s":"Let the system send applications while you work.","ns5_c":"Turn on","logs_none":"No logs yet","logs_none_s":"Logs show up here once you use Auto Send", // 🌐 v137: dinâmicos da varredura E2E
    "g_1":"Auto Send","g_2":"Set it up and let the system work for you","g_7":"Resumes","g_30":"your resume (PDF)","g_31":"the email text","g_32":"up to 2 profiles: one H-2B and one H-2A","g_33":"Attaches your PDF resume to every application","g_34":"Sets the email text in English","g_35":"Essential for Auto Send to work","g_36":"Resume used:","g_39":"No expiration · 450 sends/day per connected Gmail · custom interval","roi_vipro":"Turbo — 200/day (manual + automatic)","roi_dp":"Máximo — 350/day (manual + automatic)","pf_gmail_extra_max":"🔒 Extra Gmail — Máximo only","pf_vip_infinito":"Unlimited VIP","g_40":"seconds between each send","g_41":"3min (default)","g_42":"Add Gmails above to set limits","g_44":"Warning:","gmail_contas":"Sending many applications from a single Gmail can get it temporarily blocked by Google. VIP and Turbo send from the Gmail on your account (1 address); Máximo rotates between 2 Gmails, which lowers the volume per account and the blocking risk. The blocking risk is the","g_46":"user's responsibility","g_49":"jobs for you","g_50":"\ud83c\udfaf Your profile will be used in every send:","g_51":"\u25b6 Start now","g_52":"Sends non-stop 24/7. Resets at midnight and keeps going until the queue is empty.","g_53":"\ud83d\udd50 Schedule hours","g_54":"Sends from X to Y o'clock every day. Outside that window it pauses.","g_55":"Start at","g_56":"Stop at","g_62":"Payment via PIX","g_63":"*required","g_64":"Screenshot of your PIX payment confirmation","g_65":"Tap to select the receipt","g_66":"JPG, PNG, PDF \u2014 max 5MB","g_68":"Questions? Contact us:","g_69":"1 company saying yes = you're in the USA \u2708\ufe0f","g_128":"disappear from anywhere public","g_129":"log in again with the same email","g_150":"This profile will be used for manual and automatic sends","g_151":"resume (PDF)","g_155":"\u2460 Resume &amp; Cover Letter (PDF)","g_156":"\ud83d\udcc4 Resume (PDF)","g_157":"\u2705 Resume linked to this profile","g_158":"\ud83d\udce4 New file \u2014 will upload when you save","g_159":"Click or drag a PDF to upload","g_160":"Max 5MB","g_161":"or pick one from your account","g_163":"only for jobs matching this profile's visa type","g_170":"Select the categories this profile will be used for automatically","g_178":"Only the Máximo plan can connect a 2nd sending Gmail (the robot rotates between both and lowers blocking risk). VIP and Turbo use 1 e-mail; without a plan you can't link a Gmail.","g_188":". You can have","g_189":"the profile you pick in Step 3 of the wizard","g_190":"Create your first Resume Profile to","g_191":"start sending applications","g_193":"Sending Gmails","g_194":"10 FREE sends/day for everyone!","g_198":"\ud83d\udcec Upcoming applications","g_199":"\u2014 Summer","lista_abr":"Jobs start in April","lista_out":"Jobs start in October","lista_ano":"Hiring year-round","g_202":"Sending alternates","g_203":"Auto queue hit zero? Reset sent","g_204":"You only need to be logged in once.","g_205":"Time (Bras\u00edlia)","g_207":"🧾 My orders","g_210":"📸 Payment receipt","g_211":"📅 Date you paid","g_212":". That's how we verify your payment.","g_239":"Settings","g_239b":"Session","g_239c":"More","tut_center":"🎓 EVERYTHING AGENCIES CHARGE FOR \u2014 FREE HERE","settings_adv":"Advanced settings","g_241":"Danger zone","g_256":"Compatible sheets","g_257":"Job categories","pe_cover_note":"📝 The <strong>cover letter</strong> is <strong>NOT required</strong> — your <strong>résumé</strong> (the PDF right above) is enough to apply. If you have one it goes along and may help; if not, just skip this part.","pe_subj_title":"② Email title (subject)","pe_subj_help":"The <strong>title</strong> (also called the subject) is the first thing the employer sees in the inbox, before opening the email. It tells them, in a few words, what your message is about. Write it your own way, in English, short and direct. Fill in <strong style='color:var(--red)'>3 different versions</strong> (the 3 fields are already open; you can add more). The system rotates them on every send and uses exactly what you write, without adding or changing anything.","pe_count0":"0 of 3 filled in","pe_subj_add":"Add another title","pe_subj_warn":"Write at least <strong>3 different titles</strong> (the fields marked *) — that's the protection against spam blocks.","pe_body_title":"③ Email body (the message)","pe_body_help":"The <strong>body</strong> is the message of the email, the text the employer reads after opening it. This is where you introduce yourself: who you are, what kind of work you look for, what your experience is and how the company can reach you. Write it in your own words, in English. Fill in <strong style='color:var(--red)'>3 different versions</strong> (the 3 fields are already open). The system uses exactly what you write, without adding or changing anything.","pe_body_add":"Add another text","pe_body_warn":"Write at least <strong>3 different texts</strong> (the fields marked *) — that's the protection against spam blocks.", // 🌐 v136: varredura final (auto)
    "gu_t":"How H2BApply uses your Google account","gu_b":"We request <strong>a single permission</strong> from Google: sending e-mails through your Gmail (<code style=\"background:rgba(255,255,255,.08);padding:1px 6px;border-radius:5px\">gmail.send</code>) — used exclusively to send the job application e-mails that <strong>you yourself write and authorize</strong>. H2BApply <strong>never reads, never stores and never accesses your inbox</strong>. Employer replies arrive directly in your own Gmail. You can revoke access at any time at myaccount.google.com.","gu_l":"Read our full Privacy Policy →", // ✅ v145: transparência do uso da conta Google (verificação OAuth)
    "pe_draft_confirm":"📝 We found a saved draft of this profile (your session must have dropped before saving). Restore the text?","pe_draft_restored":"📝 Draft restored","pe_session_lost":"🔒 Your session dropped (the server restarted) — your text is ALREADY SAVED on this device. Log in again and reopen this profile to get it back.", // 📝 v143: rascunho do editor de perfil (caso Keyla)
    "au_t":"One-account rule — read before signing in","au_b":"Each person may have one H2BApply account. Creating a second account — even with a different e-mail — can lead to a <strong>permanent ban of both accounts</strong>, with nothing refunded. Remember: the name on your resume is always the same, and the system cross-checks name, phone and device on its own — a duplicate account is easy to detect. Access spots are limited: always use the <strong>same username</strong> and never create a second account.","au_f":"✅ 1 person = 1 account = all your sends and VIP days always together and safe.", // ⚠️ v149: regra de conta única (ordem do dono)
    "ai_t":"Install the app","ai_ios":"On iPhone (Safari): tap <b>Share</b> (square with arrow) and choose <b>Add to Home Screen</b>.","ai_and":"On Chrome for Android: tap the <b>⋮</b> menu and choose <b>Install app</b> or <b>Add to Home screen</b>. On a computer, use the install icon in the address bar.","ai_ok":"Got it",
    "rc_btn":"Reconnect my Gmail","rc_sub":"Use the SAME Gmail you signed up with and TICK every box on the Google screen. Your queue stays saved and the robot resumes by itself.",
    "sm_retry":"The server is restarting — trying again in a moment…","sm_fail":"Could not load the list.","sm_again":"Try again",
    "sa_wait":"Read carefully — you can close this in {s}s","sa_done":"Done! Tap the X to close.","sa_close":"Close","sa_wait_aria":"Wait for the timer before you can close",
    "pw_ativo":"Your plan is now active! You can use it right away.","pw_atual":"Your plan was updated.",
    "mc_1":"My Account","mc_13":"Receipt received — awaiting confirmation","mc_14":"Renew your plan in the Plans tab.","mc_15":"ATTENTION: expires in","mp_pend":"⏳ Under review","mp_pago":"💰 Payment received — awaiting confirmation","mp_canc":"✖ Cancelled","mp_canc_sub":"If you think it was a mistake, message us on WhatsApp","mp_motivo":"Reason","mp_ileg":"⚠️ We could not read your receipt — resend a clear photo.","mp_ok":"✅ Receipt verified by the robot","mp_analise":"🔍 Receipt under review","mp_reenviar":"📤 Resend receipt","mp_media":"real average confirmation","mp_sub24":"We review and confirm — you will get a notification", "mc_2":"No active plan","mc_7":"🧾 Last order:","mc_8":"awaiting admin confirmation","mc_9":"confirmed — plan activated","mc_10":"cancelled","mc_11":"You haven't placed any orders yet.","mc_12":"Subscribe to a plan to unlock sending applications — manual and automatic.", // 👤 2.0-P6 (v170: no more diamond system; v172-FIX 09/12: no-plan accounts send NOTHING, never a "free limit" again)
    "cu_home_cta":"Explore","cu_tab_prog":"\u270b Job applications","cu_sb1":"\ud83c\udf93 INGL\u00caS PARA A VIDA","cu_sb2":"English program","cu_home_t":"\ud83c\udf93 Ingl\u00eas Para a Vida","cu_home_s":"English program for H-2B and H-2A. Free level test.","cu_mm":"\ud83c\udf93 INGL\u00caS PARA A VIDA \u2014 English program","cu_tab_curso":"\ud83c\udf93 Ingl\u00eas Para a Vida","tut_tab_sub":"Visa guide + step-by-step for the site","tv_tab_sub":"All of Diego's videos","tv_b0":"\ud83d\udcd8 BLOCK 0 \u2014 Start here: understand the H-2B and H-2A visas","tv_b1":"\ud83d\udcf1 BLOCKS 1 to 6 \u2014 How to use H2BApply, step by step","tv_pref":"Prefer to watch? See Diego's videos","tv_sb1":"\ud83c\udf93 EVERYTHING AGENCIES CHARGE FOR","tv_sb2":"IT'S FREE HERE","tv_h":"\ud83c\udf93 EVERYTHING AGENCIES CHARGE FOR \u2014 FREE HERE","tv_hs":"Step-by-step lessons and all of Diego's videos, free, inside H2BApply. We are free and we are not an agency.","tv_tab":"Learn with video","tv_load":"\u23f3 Loading Diego's videos...","tv_err":"\u26a0\ufe0f Couldn't load the videos right now. Check your connection and try again.","tv_retry":"Try again","tv_intro":"Videos play right here, in the official YouTube player \u2014 every view counts for Diego's channel. Start with the first section and follow the suggested order.","tv_aviso":"Informational videos from the channel of Diego, a partner at H2BApply. H2BApply is free and is not an agency: nothing here guarantees a job, a visa approval or any result. Always check the rules on the official DOL and USCIS websites.","tv_play":"Watch here","tv_yt":"Watch on YouTube","tv_canal":"See all on Diego's channel","tv_novo":"NEW","tv_n":"Video #","tv_vids":"videos","tv_ir":"Jump to","tv_home_t":"\ud83c\udf93 EVERYTHING AGENCIES CHARGE FOR \u2014 FREE HERE","tv_home_s":"Step-by-step lessons and all of Diego's videos, at no cost.","tv_home_cta":"See now","tut_t":"\ud83d\udcd6 Learn by reading","tut_s":"18 step-by-step guides — everything you can do on H2BApply, screen by screen (several already with real screenshots)","tut_ph":"🔍 What do you want to learn? E.g.: resume, automatic, plans...","tut_v":"Nothing found — try another word (e.g. \"send\", \"plan\", \"profile\").","tut_load":"⏳ Loading tutorials...", // 📖 v160
    "apr_t":"🇺🇸 Learn everything about H-2B and H-2A visa rules","apr_s":"A complete, educational guide based on official U.S. government sources — so you truly understand how the process works and how to recognize scams","apr_load":"⏳ Loading the complete guide...", // 🇺🇸 v961
    "consent_title":"☑️ Before you continue","consent_b1":"This is a paid digital application-sending automation service — H2BApply never writes the e-mail for you; the content sent is always your own.","consent_b2":"The price shown now is the final amount to pay.","consent_b3":"After paying via PIX, send the receipt and stay signed in on the same account until confirmation — automatic when it matches, and always checked by our team.","consent_b4":"The risk of your Gmail account being blocked belongs to Google (a third party), not H2BApply — you can lower it by using more than one sending account.","consent_b5":"You can check your order status anytime in the 🧾 My orders tab.","consent_check":"I have read and understand how the program works and what I'm paying for.","consent_terms_link":"See full Terms →","consent_required_msg":"Check that you've read and understood before continuing.","consent_choose_plan":"Choose a plan and the period before continuing.","plan_step1_title":"Choose your plan and period","plan_step1_intro":"You pay <strong>directly</strong> for the plan you choose, once, with no auto-renewal. Pick the period (15, 30 or 60 days), see each plan's limits, and the final price shows right away, before you pay.","plan_calc_empty":"Choose a plan and the period","plan_error_load":"Couldn't load the plans.","plan_try_again":"Try again","plan_auto_faq_q":"🤖 How does Automatic Sending work?","plan_auto_faq_a":"The robot sends applications by itself, through your own Gmail, using the resume and texts you wrote yourself in your profile — it never makes anything up. This feature is included in the Turbo and Máximo plans from day one (Manual has no automatic sending: you pick and send each application). To use automatic sending, you pick the job source, adjust the filters and pick your profile, tap Start, and you can even close the app: it keeps sending on its own, one every ~7 minutes (human pace, to protect your Gmail from being blocked by Google), until it hits your plan's daily limit — then it pauses on its own and resumes the next day.","plan_faq_title":"❓ Frequently asked questions","plan_faq1_q":"What's the difference between the 3 plans?","plan_faq1_a":"Manual gives you manual applications only (you pick and send one at a time). Turbo adds the automatic robot on top of manual. Máximo has the highest automatic volume (300/day) with 2 Gmail accounts, but fewer manuals (50/day) — built for whoever wants maximum volume through the robot.","plan_faq2_q":"Why is the 60-day plan cheaper per day?","plan_faq2_a":"The longer period already comes with a built-in discount — you pay less per day without losing any daily limit. The exact price of each option shows up before you pay, straight from our official table.","plan_faq3_q":"What happens when my plan expires?","plan_faq3_a":"Sending stops automatically on the day it expires — we never charge you again on our own. When you want to continue, just pick a plan again here in the Plans tab.","plan_faq4_q":"Can I cancel and get a refund?","plan_faq4_a":"Yes: you have up to 7 calendar days after payment to withdraw and request a refund (right of withdrawal under Brazil's consumer protection code). If the plan was already used during that period, the refund is proportional to what's left. After 7 days, there's no automatic refund — see the full Terms.","plan_faq5_q":"Is automatic sending safe for my Gmail?","plan_faq5_a":"The robot sends at a human pace (~7 minutes between sends) to reduce the risk of a Google block. On the Máximo plan, sends rotate between 2 Gmail accounts, further reducing the volume per account. Even so, the block risk belongs to Google (a third party) — never to H2BApply.","plan_faq7_q":"Is the 15-day plan half of the 30-day one?","plan_faq7_a":"Yes: it costs exactly half and gives the SAME daily limits as the full plan — it just lasts half as long. It's the way to start with less. The price per day is the same as the 30-day plan (only the 60-day one is cheaper per day), and when it ends you can buy again if you want — nothing renews on its own.","consent_b6":"The plan is valid for the period you chose (15, 30 or 60 calendar days), counted from activation, and does not renew on its own — we never charge you again.","comp_hint2":"Instant Pix (not scheduled). Send the full screenshot, with amount, date/time and the recipient's name.","plan_faq6_q":"Do you guarantee I'll get a job?","plan_faq6_a":"No. H2BApply is the bridge to the employer — never the author of your application nor a guarantor of the outcome. Hiring, employer responses, visa approval and entry into the US depend solely on employers and US authorities, outside our control.", // 💎 v170: compra direta de plano — consentimento informado (CEO mode, 09/09/2026); v172-FIX 12/09: removed "middleman currency" mention (old removed system) + reworded automatic explanation
     // 🎯 v139: Vagas pra você (Home)
    "fq1":"Queue finished! You applied to every job.","fq2":"🏆 Queue done! Now wait for the replies.","fq3":"All applications sent! Success is on the way.","fq4":"Queue cleared! You took a big step today.","h_faq_visa":"<strong>Does this guarantee a job or visa? No.</strong> H2BApply is a tool that sends emails for you. Hiring is the employer's decision. The visa is the US consulate's decision. The more applications you send, the higher your chances of getting an offer.","g_260":"Add a second Gmail. The auto-sender splits applications between both emails, reducing spam risk.","g_261":"Emails go out with the resume and texts of the profile chosen in Step 3 — subjects and bodies rotate automatically against spam.","g_262":"The system rotates through your saved email subjects and bodies to avoid looking like spam. Want to adjust something? Tap \"Change\" above.","g_268":"Single profile: your profile is automatically used for any job, from any sheet.","g_270":"You write the texts — H2BApply never fills this in for you, it only delivers.","g_273":"Max 3MB", // 🌐 v137c: sons/boas-vindas/extrato/FAQ + 11 textos longos da varredura
    "home":"Home","manual":"Manual","search":"Search","auto":"Auto","responses":"Replies",
    "notifications":"Notifications","plans":"💎 Plans","profile":"Profile","admin":"Admin Panel","logout":"Logout","logout_confirm":"Log out of your account? You can sign back in anytime with your username and password.",
    "auto_title":"Auto Send","auto_sub":"Tap to configure and start",
    "auto_lbl":"Auto",
    "me":"Me","profiles":"Resumes",
    "roi_calc":"Results Calculator","roi_if":"If only 1% of companies reply positively:","roi_cta":"Just 1 company confirms → you're in the USA ✈️",
    "sug_companies":"Companies","sug_roles":"Job titles","sug_cities":"Cities","sug_regions":"Regions","sug_states":"States","sug_jobs":"jobs",
    "extra_gmail":"Extra Gmail for Sending","upgrade_to_enable":"Subscribe to a plan to enable it.",
    
    
    
    "upsell_title":"Today's limit is gone — jobs won't wait","upsell_left":"There are still {n} jobs available TODAY that you can't reach on your current plan. Subscribe to a plan and keep going right now — receipt confirmed, plan activated.",
    "upsell_left_generic":"The limit resets tomorrow — but today's best jobs will already have other applicants. Subscribe to a plan and keep going now.",
    "upsell_cta":"See plans & subscribe","upsell_later":"Continue tomorrow",
    "st_starting":"🟡 Starting...","st_sending":"🟢 Sending...","st_paused":"⏸ Paused",
    "st_no_session":"⚠️ Please log in again","st_finished":"✅ Done","st_resuming":"🟢 Resuming...",
    "st_refilled":"🔄 Queue refilled — sending...","st_wait_interval":"⏳ Waiting interval...","st_wait_hour":"⏳ Waiting scheduled time...",
    "st_wait_limit":"📊 Daily limit reached","st_wait_rate":"⏳ Google asked for a break — we resume on our own",
    "st_auth_err":"⛔ Paused — reconnect your Gmail","st_token_revoked":"🔐 Gmail access revoked — reconnect it",
    "st_no_refresh":"🔐 Reconnect your Gmail to reactivate","st_corrupt":"❌ Queue issue — restart auto send",
    "hint_auth_err":"Open Auto Send and tap “Connect my Gmail” — your queue is safe and the robot resumes on its own.",
    "hint_token_revoked":"Open Auto Send and tap “Connect my Gmail” — your queue is safe and the robot resumes on its own.",
    "hint_no_refresh":"Open Auto Send and tap “Connect my Gmail” — your queue is safe and the robot resumes on its own.",
    "hint_no_session":"Log in to H2BApply again with your username and password — your queue is safe.",
    "hint_corrupt":"Tap Stop and start auto send again.",
    "hint_rate":"Normal Gmail anti-spam protection — nothing to do, the robot resumes on its own.",
    "cd_soon":"Sending any moment...","cd_next":"Next send in","cd_starts":"Starts in","cd_resumes":"Resumes in",
    "personal_data":"Personal Info","required_lbl":"REQUIRED",
    "plans_title":"H2BApply Plans","plans_sub":"Choose a plan, pay via PIX and send the receipt",
    "plan_blocked_title":"New subscriptions are paused right now",
    "plan_blocked_msg":"We're doing quick maintenance on the payment system — check back shortly. If you're already a subscriber, your plan keeps working normally.",
    "insta_kicker":"Follow us on Instagram",
    "insta_sub":"H2BApply news and H-2B/H-2A tips on the site's official profile.",
    "insta_close":"Close the Instagram highlight",
    "gm_new_t":"✅ Plan active — now connect your Gmail",
    "gm_new_s":"H2BApply sends your applications through it. Takes 1 minute. The site only SENDS — it never reads your inbox.",
    "gm_re_t":"⚠️ Your Gmail got disconnected — reconnect to keep sending",
    "gm_re_s":"Google ended the authorization for your Gmail (it happens for security). Reconnect in 1 minute — your plan and days stay valid.",
    "gm_btn":"Connect my Gmail now",
    "h2u_t":"🌾 H-2A sheet updated on {d}",
    "h2u_s":"+{a} new jobs in the last update · most recent job filed on {r}",
    "h2u_next":"Next automatic update: {d}",
    "h2u_short":"updated {d}",
    "h2u_never":"The first automatic update of the H-2A sheet is being prepared.",
    "pfg_t":"Sending Gmail",
    "pfg_s":"Connect the Gmail that will send your applications. Takes 1 minute.",
    "pfg_free":"Only connect your Gmail with an active plan.",
    "pfg_ok":"Gmail connected",
    "gm_btn_re":"Reconnect my Gmail now",
    "gm_steps":"1) Tap the button · 2) Sign in with the Gmail you registered · 3) Accept the permission to send emails",
    "gm_hdr":"Connect Gmail",
    "gm_hdr_re":"Reconnect Gmail",
    "gm_err_default":"Your Gmail must be connected to send applications.",
    "gm_toast_ativo":"🎉 Plan active! Last step: connect your Gmail to start sending.",
    "gm_done_4":"With the plan active, a big “Connect Gmail” button shows up at the top of Home — that's how your emails go out.",
    "insta_cta":"Follow on Instagram",
    "insta_aria":"Open the @h2bapply Instagram in a new tab",
    "contact_data":"Your contact info","contact_sub":"So we can activate your plan and reach you",
    "order_summary":"📋 Order summary","notes_lbl":"Notes",
        "settings_sub":"Your account, your privacy.","your_account":"Your account",
    "auto_cfg_sub":"Set it up once. The system sends while you work.",
    "queue_progress":"Queue progress","last_sends":"Latest sends",
    "auto_src_title":"Choose the job source","auto_src_sub":"Pick where to pull jobs from",
    "auto_cv_title":"Which resume to use?","auto_cv_sub":"Emails go out with this profile's resume and texts",
    "auto_start_btn":"🤖 Start Auto Send","auto_confirm_btn":"🚀 Confirm Auto Send",
    "auto_when":"When to start?","auto_bg_ok":"✅ Works with the app closed!",
    "sort_rand":"🔀 Random","sort_wage":"💰 Highest pay","sort_start":"🗓️ Starts soon","sort_recent":"Recent",
    "q_ph":"Job title, company...",
    "manual_today":"Manual sends today","send_by":"📧 Send from","resume_lbl":"📄 Resume",
    "sending":"Sending...","optional_lbl":"(optional)","add_new":"+ Add",
    "logs_auto_title":"📋 Auto Send Logs","logs_auto_sub":"Full history of every automatic send",
    "home_welcome":"Welcome back! Ready to send lots of applications today?",
    "home_hero_badge":"Seasonal jobs across the USA","home_hero_h1a":"Work in the USA","home_hero_h1b":"with more opportunities",
    "home_stat_jobs":"Jobs Available","home_stat_companies":"Companies Contacted","home_stat_emails":"Emails Sent",
    "home_activity_title":"Recent Activity","home_tips_title":"Tips for more replies",
    
    "home_tip1":"Use a clear, objective English resume.","home_tip2":"Apply to many jobs — volume raises your chances.",
    "home_tip3":"Personalize your cover letter.","home_tip4":"Keep your profile always up to date.","home_tip5":"Check your spam folder.",
    "home_tip_quote":"Discipline today, opportunities tomorrow.",
    "home_auto_b1":"Applies to several jobs a day","home_auto_b3":"Never repeats an application","home_auto_b4":"Works 24h — you don't need to stay online","home_auto_cta":"Start Auto Send",
    "home_man_b1":"Search and filter jobs","home_man_b4":"Send when you're ready",
    "manual_send_title":"Randomized lists","manual_send_sub":"Copy each job's email and apply for free, or send in 1 click",
    "plans_send_title":"💎 Plans","plans_send_sub":"Subscribe to a plan and power up your applications", // 🌐 v166: Home 3rd CTA
    "home_cv_tip":"Keep your resume up to date.","home_cv_tip_link":"Edit resume →", // 🌐 v166: Home subtle tip
    "inicio":"Home","auto_send":"Auto Send",
    "bn_jobs":"Lists","bn_more":"More","bn_more_title":"More options","bn_auto":"Auto Send","bn_tutorial":"🎓 EVERYTHING AGENCIES CHARGE FOR \u2014 FREE HERE","bn_settings":"Settings",
    "sent_tab":"Sent","download_app":"Get the App",
    "hist_short":"Sent",
    "greet_m":"👋 Good morning,","greet_t":"👋 Good afternoon,","greet_n":"👋 Good evening,","greet_d":"👋 Late night,",
    "saved_jobs":"Saved Jobs",
    "cd_on_lbl":"Protection: 1 min between manual sends","cd_change":"change",
    "cd_off_lbl":"1-min protection is OFF","cd_reactivate":"turn back on",
    "cd_modal_title":"Turn off the 1-minute protection?",
    "cd_modal_body":"The 1-minute gap between manual sends protects your account. Sending too many emails too fast makes Google flag your account as spam — your Gmail has a HIGH chance of being BLOCKED FOREVER. Auto-send doesn't change: still 1 every 7 minutes.",
    "cd_modal_agree":"I understand the risk: my Gmail can be blocked forever, and the responsibility is mine.",
    "cd_modal_keep":"Keep protection","cd_modal_off":"Turn off anyway",
    "cd_toast_off":"⚠️ 1-min protection turned off — watch your pace!","cd_toast_on":"✅ 1-min protection back on",
    "all":"All","random":"🔀 Random","recent":"Recent",
    "select_job":"Select a job","select_job_sub":"Click to see details and apply",
    "back_jobs":"Back to jobs","job_search_ph":"Position, company, state...",
    "hist_title":"Applications Sent","hist_search_ph":"Search company, position or email...","hist_banner":"Your applications, always at hand",
    "hist_info":"The Reset button clears everything and returns jobs to the list (useful to reapply).","home_footer_tag":"More than a system. It's your next step.",
    "sent":"Sent",
    "all_inbox":"All","unread":"Unread","favorites":"Favorites","this_week":"This week",
    "activate":"Enable","inbox_search_ph":"Search company, subject...","notif_short":"Notif",
    "reply_alert":"New reply alert","reply_alert_sub":"Sound + alert for receipt confirmation, auto-send status and news (the site never reads your inbox — we can't tell you when a company replies)",
    "pipe_responded":"Responded","pipe_positive":"Interested","pipe_interview":"Interview","pipe_offer":"Offer",
    "full_name":"Full name *","country":"Country","city":"City",
    "full_name_ph":"Your full name","country_ph":"Brazil","save_data":"Save data",
    "new_profile":"Create New Profile",
    "email_profiles":"Email Profiles","profiles_desc":"Each profile defines the subject, email body and resume to use. The system automatically picks the right profile for each job.",
    "no_profiles":"No profiles created","no_profiles_sub":"Create your first profile to start sending",
    "auto_hero_sub":"Set up once. The system sends while you work.",
    "ws1_title":"Choose job source","ws1_sub":"Select where to pull jobs from",
    "ws2_title":"Filters (optional)","summer":"Summer",
    "snd_hint_admin":"Admin account: up to {n} sending e-mails (automatic rotation).","snd_hint_dp":"Your Máximo plan allows 2 sending e-mails (main + 1 extra) — connect the extra one in Profile to lower blocking risk.","snd_hint_1":"Your plan allows 1 sending e-mail (the main one). Only Máximo unlocks a 2nd extra Gmail.","snd_hint_0":"Without an active plan you can't link a Gmail or send — see the plans.","plan_emails_1":"1 sending e-mail","plan_emails_2":"2 sending e-mails (rotation)",
    "vf_btn":"Filters","vf_btn_auto":"Filter jobs","vf_title":"🔍 Filter jobs","vf_title_auto":"🔍 Filter jobs for the robot","vf_clear":"Clear all","vf_apply":"Show {n} jobs","vf_apply_auto":"Use {n} jobs in the robot","vf_apply_simple":"Apply filters","vf_of":"of {m}","vf_more":"Show more ({n})","vf_less":"Show less","vf_remove":"Remove filter","vf_filtered":"filtered","vf_filtro":"filter","vf_filtros":"filters","vf_counting":"Counting jobs…","vf_nothing":"Nothing found with that name.","vf_pick_source":"Choose the job source first (Step 1)","vf_sec_q":"Keyword","vf_q_ph":"Job title, employer, city or case number…","vf_sec_categoria":"Type of work","vf_sec_estado":"State","vf_sec_salario":"Minimum hourly wage","vf_sec_inicio":"Start month","vf_sec_cidade":"City or region","vf_sec_cargo":"Specific job title","vf_sec_vagas":"Open positions at the employer","vf_sec_email":"Contact e-mail","vf_sec_grupo":"H-2B lottery group","vf_search_estado":"Search state…","vf_search_cidade":"Search city…","vf_search_cargo":"Search job title…","vf_wage_more":"${v}+/h","vf_workers_more":"{v}+ positions","vf_faixa":"In this selection: ${min} to ${max}/h · half of the jobs pay ${med}/h or more","vf_no_salary":"This sheet has no wage published by the government (DOL) yet — the filter appears once the data is out.","vf_no_email":"This sheet has no employer e-mails published by the government yet — you can't apply here yet.","vf_no_email_auto":"This sheet has no employer e-mails published by the government yet — the robot has nobody to send to here. Pick another source (Jan 2026, Jul 2025 or H-2A).","vf_zero":"No jobs match this combination — remove a filter. The number next to each option shows how many jobs remain.","vf_all_sent":"You already applied to every job with an e-mail in this sheet. Pick another source or reset your sent list.","vf_email_lbl":"Only jobs with an e-mail (you can apply)","vf_email_com":"{n} with e-mail","vf_email_sem":"{n} without e-mail","vf_chip_email":"With e-mail only","vf_sug":"There are also <b>{n}</b> job(s) in {cat} that don't mention \"{q}\".","vf_sug_btn":"Include in search","vf_regions":"Tourist regions","vf_cities":"Cities","vf_n_cargos":"{n} job titles","vf_dp_lock":"Double Pro plan only.","vf_see_plans":"See plans →","vf_grupo_lbl":"Group {g}","vf_count_auto":"jobs with e-mail ready for the robot","vf_ws2_sub":"Type of work, state, wage, start month… Each option shows how many jobs remain. The robot only sends to jobs with an e-mail.","vf_no_cidade":"This sheet has no city published by the government (DOL) yet — the filter appears once the data is out.","vf_no_inicio":"This sheet has no start date published by the government (DOL) yet — the filter appears once the data is out.","vf_no_cargo":"This sheet has no job title published by the government (DOL) yet — the filter appears once the data is out.","vf_no_vagas":"This sheet has no number of openings published by the government (DOL) yet — the filter appears once the data is out.","vf_no_exp":"This sheet has no required experience published by the government (DOL) yet — the filter appears once the data is out.","vf_no_temporada":"This sheet has no season dates published by the government (DOL) yet — the filter appears once the data is out.","vf_ponte":"Use the same filters from my search","vf_ponte_ok":"Your search filters were copied to the robot","vf_ws2_dyn":"You can filter by {d}. Each option shows how many jobs remain. The robot only sends to jobs with an e-mail.","email_locked":"Your session expired — tap to sign in again and see the employer's e-mail","vf_meses":"Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec","vf_chip_sem_email":"Including jobs with no e-mail (you can't apply)","vf_erro":"Couldn't load the options.","vf_erro_btn":"Try again","vf_grupo_expl":"The government draws H-2B jobs in groups (A, B, C…). The group shows the order in which the employer's request enters the lottery.","vf_vazio_t":"No jobs match this combination of filters.","vf_vazio_busca":"Your search for “{q}” found nothing in this sheet.","vf_vazio_ativos":"Active filters right now:","vf_vazio_tirando":"Without {f}, {n} jobs show up.","vf_vazio_tirar":"Remove that filter","vf_vazio_ajustar":"Adjust filters","vf_vazio_sem_email_t":"Sheet still being prepared","vf_vazio_sem_email":"This sheet has {n} jobs, but the government hasn't published any contact e-mail yet — you can't apply here yet. The robot fills it in by itself once the contacts are out.","vf_vazio_outra":"Open the recommended sheet","vf_sec_exp":"Experience required","vf_sec_temporada":"Season","vf_sec_visa":"Visa type","vf_exp_0":"No experience required","vf_exp_ate":"Up to {n} months","vf_exp_sem":"{n} jobs don't state the required experience yet.","vf_temp_futura":"🔜 Starts later","vf_temp_aberta":"▶️ Start date has passed","vf_temp_encerrada":"📅 End date has passed","vf_temp_semdata":"📆 No date published","vf_temp_nota":"By default the list hides jobs whose season already ended. Tick \"Season ended\" to see them.","vf_um_valor":"Every job in this sheet has the same value here: {v}. That's why this filter separates nothing and isn't offered.","vf_meses_passados":"Show more months ({n})","vf_chip_encerradas":"Hiding {n} jobs whose season ended — show them","winter":"Winter",
    "all_ready":"All set? Start now!","start_auto":"🤖 Start Auto Send",
    "sent_lbl":"Sent","failed":"Failed","in_queue":"In queue","daily_limit":"Daily limit",
    "progress":"Progress","next_app":"Next application",
    "pause":"Pause","resume":"Resume","stop":"Stop","latest_sends":"Latest sends",
    "confirm_auto":"Confirm Auto Send","jobs_in_queue":"jobs in queue",
    "est_time":"estimated time","between_emails":"between emails",
    "start_now":"Start now","start_now_sub":"1st email goes out in seconds. Uses the configured window.",
    "schedule":"Schedule time","schedule_sub":"Starts and stops at a time you choose (BRT).",
    "schedule_time":"Schedule (Brasília time)","start_at":"Start at","stop_at":"Stop at",
    "cancel":"Cancel","confirm_start":"Confirm & Start",
    "gmail_limit_title":"Gmail Limit","works_closed":"Works with app closed!",
    "only_login_once":"Only needs to be logged in once.",
    "when_start":"When to start?","how_profiles_used":"How your profiles will be used:",
    "logs":"Logs",
    "send_title":"Send Application","send_profile":"Send profile","send_btn":"Send",
    "loading":"Loading...","error":"Error",
    "close":"Close","delete":"Delete",
  },
  es: {
     // 🌐 v137b
    "ns0_t":"Elige tu plan para empezar","ns0_s":"Sin plan activo el env\u00edo queda bloqueado \u2014 manual y autom\u00e1tico.","ns0_c":"Ver planes","ha_semplano_t":"\u2b50 Elige tu plan","ha_semplano_s":"Enviar postulaciones (manual y autom\u00e1tico) requiere un plan activo.","po_pend":"Pedido en revisi\u00f3n","po_pend_t":"en revisi\u00f3n","po_pend_s":"Enviado \u00b7 confirmaci\u00f3n tras la revisi\u00f3n del admin","po_canc":"Pedido cancelado","po_canc_t":"no fue aceptado","po_canc_s":"Puedes hacer un pedido nuevo con el valor correcto.","po_motivo":"Motivo","po_refazer":"Hacer nuevo pedido","po_wa":"Hablar por WhatsApp","po_fechar":"Cerrar aviso","pd_conf":"\u2705 Confirma tus datos de contacto","pd_errado":"\u00bfAlg\u00fan dato est\u00e1 mal?","pd_corrigir":"Corregir en mi Perfil","pd_nome":"Nombre","pd_wpp":"WhatsApp","pd_cidade":"Ciudad","pd_toast":"Actualiza tus datos aqu\u00ed y vuelve a Planes para concluir el pedido.",
    "ns1_t":"Crea tu perfil de postulaci\u00f3n","ns1_s":"Es lo que va en los correos a las empresas. Toma 1 minuto.","ns1_c":"Crear perfil","ns2_t":"Adjunta tu curr\u00edculum (PDF)","ns2_s":"Sin curr\u00edculum adjunto, tus postulaciones no salen.","ns2_c":"Adjuntar","ns3_t":"\u00a1Todo listo! Empieza a postularte","ns3_s":"Tu perfil est\u00e1 completo. Env\u00eda tu primera postulaci\u00f3n hoy.","ns3_c":"Buscar empleos","ns4_t":"Alcanzaste el l\u00edmite de hoy","ns4_s":"Hazte VIP y env\u00eda hasta 100 postulaciones al d\u00eda.","ns4_c":"Ver planes","ns5_t":"Activa el Env\u00edo Autom\u00e1tico","ns5_s":"Deja que el sistema env\u00ede postulaciones mientras trabajas.","ns5_c":"Activar","logs_none":"Sin registros todav\u00eda","logs_none_s":"Los registros aparecen aqu\u00ed cuando uses el Env\u00edo Autom\u00e1tico", // 🌐 v137: dinâmicos da varredura E2E
    "g_1":"Env\u00edo Autom\u00e1tico","g_2":"Configura y deja que el sistema trabaje por ti","g_7":"Curr\u00edculums","g_30":"tu curr\u00edculum (PDF)","g_31":"el texto del correo","g_32":"hasta 2 perfiles: uno H-2B y uno H-2A","g_33":"Adjunta tu curr\u00edculum PDF en cada postulaci\u00f3n","g_34":"Define el texto del correo en ingl\u00e9s","g_35":"Esencial para que el Env\u00edo Autom\u00e1tico funcione","g_36":"Curr\u00edculum usado:","g_39":"Sin expiración · 450 envíos/día por Gmail conectado · intervalo configurable","roi_vipro":"Turbo — 200/día (manual + automático)","roi_dp":"Máximo — 350/día (manual + automático)","pf_gmail_extra_max":"🔒 Gmail Extra — exclusivo Máximo","pf_vip_infinito":"VIP Infinito","g_40":"segundos entre cada env\u00edo","g_41":"3min (predeterminado)","g_42":"Agrega Gmails arriba para configurar l\u00edmites","g_44":"Atenci\u00f3n:","gmail_contas":"Enviar muchas candidaturas desde un solo Gmail puede generar bloqueo temporal de Google. VIP y Turbo envían desde el Gmail de tu cuenta (1 dirección); Máximo alterna entre 2 Gmails, lo que reduce el volumen por cuenta y el riesgo de bloqueo. El riesgo de bloqueo es","g_46":"responsabilidad del usuario","g_49":"empleos para ti","g_50":"\ud83c\udfaf Tu perfil se usar\u00e1 en todos los env\u00edos:","g_51":"\u25b6 Empezar ahora","g_52":"Env\u00eda sin parar 24/7. Se reinicia a medianoche y sigue hasta vaciar la cola.","g_53":"\ud83d\udd50 Programar horario","g_54":"Env\u00eda de X a Y horas cada d\u00eda. Fuera del horario queda en pausa.","g_55":"Iniciar a las","g_56":"Parar a las","g_62":"Pago vía PIX","g_63":"*obligatorio","g_64":"Captura de la confirmación del PIX de tu pago","g_65":"Toca para seleccionar el comprobante","g_66":"JPG, PNG, PDF \u2014 m\u00e1x 5MB","g_68":"\u00bfDudas? Cont\u00e1ctanos:","g_69":"1 empresa que confirme = est\u00e1s en EE.UU. \u2708\ufe0f","g_128":"desaparecer de cualquier lugar p\u00fablico","g_129":"iniciar sesi\u00f3n de nuevo con el mismo correo","g_150":"Este perfil se usar\u00e1 en los env\u00edos manuales y autom\u00e1ticos","g_151":"curr\u00edculum (PDF)","g_155":"\u2460 Curr\u00edculum &amp; Cover Letter (PDF)","g_156":"\ud83d\udcc4 Curr\u00edculum (PDF)","g_157":"\u2705 Curr\u00edculum vinculado a este perfil","g_158":"\ud83d\udce4 Archivo nuevo \u2014 se subir\u00e1 al guardar","g_159":"Haz clic o arrastra un PDF para subirlo","g_160":"M\u00e1x. 5MB","g_161":"o elige uno de tu cuenta","g_163":"solo en empleos del tipo de visa de este perfil","g_170":"Selecciona las categor\u00edas para las que este perfil se usar\u00e1 autom\u00e1ticamente","g_178":"Solo el plan Máximo puede conectar un 2º Gmail de envío (el robot rota entre los dos y reduce el riesgo de bloqueo). VIP y Turbo usan 1 e-mail; sin plan no se puede vincular Gmail.","g_188":". Puedes tener","g_189":"el perfil que elijas en el Paso 3 del asistente","g_190":"Crea tu primer Perfil de Curr\u00edculum para","g_191":"empezar a enviar postulaciones","g_193":"Gmails de env\u00edo","g_194":"\u00a110 env\u00edos GRATIS/d\u00eda para todos!","g_198":"\ud83d\udcec Pr\u00f3ximas postulaciones","g_199":"\u2014 Verano","lista_abr":"Los empleos empiezan en abril","lista_out":"Los empleos empiezan en octubre","lista_ano":"Contratan todo el año","g_202":"El env\u00edo alterna","g_203":"\u00bfEl autom\u00e1tico vaci\u00f3 la cola? Restablecer enviados","g_204":"Solo necesitas iniciar sesi\u00f3n una vez.","g_205":"Horario (Bras\u00edlia)","g_207":"🧾 Mis pedidos","g_210":"📸 Comprobante del pago","g_211":"📅 Fecha en que pagaste","g_212":". Con ella verificamos tu pago.","g_239":"Configuraci\u00f3n","g_239b":"Sesi\u00f3n","g_239c":"M\u00e1s","tut_center":"🎓 TODO LO QUE COBRAN LAS AGENCIAS \u2014 AQU\u00cd ES GRATIS","settings_adv":"Configuraci\u00f3n avanzada","g_241":"Zona de peligro","g_256":"Planillas compatibles","g_257":"Categor\u00edas de empleo","pe_cover_note":"📝 La <strong>cover letter</strong> (carta de presentación) <strong>NO es obligatoria</strong> — solo el <strong>résumé</strong> (tu currículum en PDF, arriba) ya basta para postularte. Si tienes una, va junto y puede ayudar; si no, salta esta parte sin problema.","pe_subj_title":"② Título del e-mail (asunto)","pe_subj_help":"El <strong>título</strong> (también llamado asunto) es lo primero que el empleador ve en la bandeja de entrada, antes de abrir el correo. Dice, en pocas palabras, de qué trata tu mensaje. Escríbelo a tu manera, en inglés, corto y directo. Completa <strong style='color:var(--red)'>3 versiones diferentes</strong> (los 3 campos ya están abiertos; puedes agregar más). El sistema las alterna en cada envío y usa exactamente lo que escribas, sin agregar ni cambiar nada.","pe_count0":"0 de 3 completados","pe_subj_add":"Agregar otro título","pe_subj_warn":"Escribe al menos <strong>3 títulos diferentes</strong> (los campos con *) — es la protección contra bloqueos por spam.","pe_body_title":"③ Cuerpo del e-mail (el mensaje)","pe_body_help":"El <strong>cuerpo</strong> es el mensaje del correo, el texto que el empleador lee después de abrirlo. Aquí te presentas: quién eres, qué tipo de trabajo buscas, cuál es tu experiencia y cómo puede contactarte la empresa. Escríbelo con tus propias palabras, en inglés. Completa <strong style='color:var(--red)'>3 versiones diferentes</strong> (los 3 campos ya están abiertos). El sistema usa exactamente lo que escribas, sin agregar ni cambiar nada.","pe_body_add":"Agregar otro texto","pe_body_warn":"Escribe al menos <strong>3 textos diferentes</strong> (los campos con *) — es la protección contra bloqueos por spam.", // 🌐 v136: varredura final (auto)
    "gu_t":"Cómo H2BApply usa tu cuenta de Google","gu_b":"Pedimos <strong>un único permiso</strong> de Google: enviar correos por tu Gmail (<code style=\"background:rgba(255,255,255,.08);padding:1px 6px;border-radius:5px\">gmail.send</code>) — usado exclusivamente para enviar las postulaciones de empleo que <strong>tú mismo escribes y autorizas</strong>. H2BApply <strong>nunca lee, nunca almacena y nunca accede a tu bandeja de entrada</strong>. Las respuestas de los empleadores llegan directo a tu propio Gmail. Puedes revocar el acceso en cualquier momento en myaccount.google.com.","gu_l":"Lee nuestra Política de Privacidad completa →", // ✅ v145: transparência do uso da conta Google (verificação OAuth)
    "pe_draft_confirm":"📝 Encontramos un borrador guardado de este perfil (tu sesión debió caerse antes de guardar). ¿Restaurar el texto?","pe_draft_restored":"📝 Borrador restaurado","pe_session_lost":"🔒 Tu sesión se cayó (el servidor se reinició) — tu texto YA ESTÁ GUARDADO en este dispositivo. Inicia sesión de nuevo y vuelve a abrir este perfil para recuperarlo.", // 📝 v143: rascunho do editor de perfil (caso Keyla)
    "au_t":"Regla de cuenta única — lee antes de entrar","au_b":"Cada persona puede tener una cuenta en H2BApply. Crear una segunda cuenta — incluso con otro e-mail — puede causar un <strong>baneo permanente de las dos cuentas</strong>, sin devolución de nada. Recuerda: el nombre en tu currículum es siempre el mismo, y el sistema cruza nombre, teléfono y dispositivo por sí solo — una cuenta duplicada es fácil de detectar. Los cupos de acceso son limitados: usa siempre el <strong>mismo usuario</strong> y nunca crees una segunda cuenta.","au_f":"✅ 1 persona = 1 cuenta = todos tus envíos y días de VIP siempre juntos y seguros.", // ⚠️ v149: regra de conta única (ordem do dono)
    "ai_t":"Instalar la app","ai_ios":"En iPhone (Safari): toca <b>Compartir</b> (cuadrado con flecha) y elige <b>Añadir a pantalla de inicio</b>.","ai_and":"En Chrome para Android: toca el menú <b>⋮</b> y elige <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>. En el ordenador, usa el icono de instalar en la barra de direcciones.","ai_ok":"Entendido",
    "rc_btn":"Reconectar mi Gmail","rc_sub":"Usa el MISMO Gmail de tu registro y MARCA todas las casillas en la pantalla de Google. Tu cola sigue guardada y el robot continúa solo.",
    "sm_retry":"El servidor se está reiniciando — reintentando en unos instantes…","sm_fail":"No pude cargar la lista.","sm_again":"Intentar de nuevo",
    "sa_wait":"Lee con atención — podrás cerrar en {s}s","sa_done":"¡Listo! Toca la X para cerrar.","sa_close":"Cerrar","sa_wait_aria":"Espera el contador para poder cerrar",
    "pw_ativo":"¡Tu plan está activo! Ya puedes usarlo.","pw_atual":"Tu plan fue actualizado.",
    "mc_1":"Mi Cuenta","mc_13":"Comprobante recibido — esperando confirmación","mc_14":"Renueva tu plan en la pestaña Planes.","mc_15":"ATENCIÓN: expira en","mp_pend":"⏳ En revisión","mp_pago":"💰 Pago recibido — esperando confirmación","mp_canc":"✖ Cancelado","mp_canc_sub":"Si crees que fue un error, escríbenos por WhatsApp","mp_motivo":"Motivo","mp_ileg":"⚠️ No pudimos leer tu comprobante — reenvía una foto nítida.","mp_ok":"✅ Comprobante verificado por el robot","mp_analise":"🔍 Comprobante en revisión","mp_reenviar":"📤 Reenviar comprobante","mp_media":"confirmación media real","mp_sub24":"Revisamos y confirmamos — recibirás una notificación", "mc_2":"Sin plan activo","mc_7":"🧾 Último pedido:","mc_8":"esperando confirmación del admin","mc_9":"confirmado — plan activado","mc_10":"cancelado","mc_11":"Aún no hiciste ningún pedido.","mc_12":"Suscríbete a un plan para desbloquear el envío de solicitudes — manual y automático.", // 👤 2.0-P6 (v170: sin sistema de diamantes; v172-FIX 12/09: cuenta sin plan no envía NADA, nunca más un "límite gratis")
    "cu_home_cta":"Conocer","cu_tab_prog":"\u270b Env\u00edo de vacantes","cu_sb1":"\ud83c\udf93 INGL\u00caS PARA A VIDA","cu_sb2":"Programa de ingl\u00e9s","cu_home_t":"\ud83c\udf93 Ingl\u00eas Para a Vida","cu_home_s":"Programa de ingl\u00e9s para H-2B y H-2A. Prueba de nivel gratis.","cu_mm":"\ud83c\udf93 INGL\u00caS PARA A VIDA \u2014 programa de ingl\u00e9s","cu_tab_curso":"\ud83c\udf93 Ingl\u00eas Para a Vida","tut_tab_sub":"Gu\u00eda de las visas + paso a paso del sitio","tv_tab_sub":"Todos los videos de Diego","tv_b0":"\ud83d\udcd8 BLOQUE 0 \u2014 Empieza aqu\u00ed: entiende las visas H-2B y H-2A","tv_b1":"\ud83d\udcf1 BLOQUES 1 a 6 \u2014 C\u00f3mo usar H2BApply, paso a paso","tv_pref":"\u00bfPrefieres ver? Mira los videos de Diego","tv_sb1":"\ud83c\udf93 TODO LO QUE COBRAN LAS AGENCIAS","tv_sb2":"AQU\u00cd ES GRATIS","tv_h":"\ud83c\udf93 TODO LO QUE COBRAN LAS AGENCIAS \u2014 AQU\u00cd ES GRATIS","tv_hs":"Clases paso a paso y todos los videos de Diego, gratis, dentro de H2BApply. Somos gratuitos y no somos una agencia.","tv_tab":"Aprende con video","tv_load":"\u23f3 Cargando los videos de Diego...","tv_err":"\u26a0\ufe0f No se pudieron cargar los videos ahora. Revisa tu conexi\u00f3n e int\u00e9ntalo de nuevo.","tv_retry":"Intentar de nuevo","tv_intro":"Los videos se reproducen aqu\u00ed dentro, en el reproductor oficial de YouTube \u2014 cada visualizaci\u00f3n cuenta para el canal de Diego. Empieza por la primera secci\u00f3n y sigue el orden sugerido.","tv_aviso":"Videos informativos del canal de Diego, socio de H2BApply. H2BApply es gratuito y no es una agencia: nada aqu\u00ed garantiza empleo, aprobaci\u00f3n de visa ni resultado. Revisa siempre las reglas en los sitios oficiales del DOL y del USCIS.","tv_play":"Ver aqu\u00ed","tv_yt":"Ver en YouTube","tv_canal":"Ver todos en el canal de Diego","tv_novo":"NUEVO","tv_n":"Video n.\u00ba","tv_vids":"videos","tv_ir":"Ir a","tv_home_t":"\ud83c\udf93 TODO LO QUE COBRAN LAS AGENCIAS \u2014 AQU\u00cd ES GRATIS","tv_home_s":"Clases paso a paso y todos los videos de Diego, sin pagar nada.","tv_home_cta":"Ver ahora","tut_t":"\ud83d\udcd6 Aprende leyendo","tut_s":"18 guías paso a paso — todo lo que puedes hacer en H2BApply, pantalla por pantalla (varias ya con fotos reales)","tut_ph":"🔍 ¿Qué quieres aprender? Ej.: currículum, automático, planes...","tut_v":"Nada encontrado — prueba otra palabra (ej. \"enviar\", \"plan\", \"perfil\").","tut_load":"⏳ Cargando los tutoriales...", // 📖 v160
    "apr_t":"🇺🇸 Aprende todo sobre las reglas de las visas H-2B y H-2A","apr_s":"Guía completa y educativa basada en fuentes oficiales del gobierno de EE. UU. — para que entiendas de verdad cómo funciona el proceso y cómo reconocer estafas","apr_load":"⏳ Cargando la guía completa...", // 🇺🇸 v961
    "consent_title":"☑️ Antes de continuar","consent_b1":"Es un servicio digital pago de automatización de envío — H2BApply nunca escribe el correo por ti; el contenido enviado siempre es tuyo.","consent_b2":"El precio mostrado ahora es el valor final a pagar.","consent_b3":"Después de pagar vía PIX, envía el comprobante y sigue conectado en la misma cuenta hasta la confirmación — automática cuando coincide, y siempre revisada por nuestro equipo.","consent_b4":"El riesgo de bloqueo de la cuenta Gmail es de Google (tercero), no de H2BApply — se reduce usando más de una cuenta de envío.","consent_b5":"Puedes revisar el estado de tu pedido en cualquier momento en la pestaña 🧾 Mis pedidos.","consent_check":"Leí y entiendo cómo funciona el programa y qué estoy pagando.","consent_terms_link":"Ver Términos completos →","consent_required_msg":"Marca que leíste y entendiste antes de continuar.","consent_choose_plan":"Elige un plan y el período antes de continuar.","plan_step1_title":"Elige tu plan y período","plan_step1_intro":"Pagas <strong>directamente</strong> por el plan elegido, una sola vez, sin renovación automática. Elige el período (15, 30 o 60 días), mira los límites de cada plan y el precio final aparece al instante, antes de pagar.","plan_calc_empty":"Elige un plan y el período","plan_error_load":"No se pudieron cargar los planes.","plan_try_again":"Intentar de nuevo","plan_auto_faq_q":"🤖 ¿Cómo funciona el Envío Automático?","plan_auto_faq_a":"El robot envía las solicitudes solo, por tu propio Gmail, usando el currículum y los textos que tú mismo escribiste en tu perfil — nunca inventa nada. Esta función viene incluida en los planes Turbo y Máximo desde el primer día (el Manual no tiene automático: eliges y envías cada solicitud). Para usar el automático, eliges la fuente de vacantes, ajustas los filtros y eliges tu perfil, tocas Iniciar y puedes hasta cerrar la app: sigue enviando solo, uno cada ~7 minutos (ritmo humano, para proteger tu cuenta Gmail de un bloqueo de Google), hasta llegar al límite diario de tu plan — ahí se pausa solo y vuelve a enviar al día siguiente.","plan_faq_title":"❓ Preguntas frecuentes","plan_faq1_q":"¿Cuál es la diferencia entre los 3 planes?","plan_faq1_a":"Manual da solo candidaturas manuales (eliges y envías una por una). Turbo suma el robot automático al manual. Máximo tiene el mayor volumen automático (300/día) con 2 cuentas de Gmail, pero menos manuales (50/día) — pensado para quien quiere el máximo volumen vía robot.","plan_faq2_q":"¿Por qué el plan de 60 días es más barato por día?","plan_faq2_a":"El período más largo ya viene con descuento incluido — pagas menos por día sin perder ningún límite diario. El precio exacto de cada opción aparece antes de pagar, directo de nuestra tabla oficial.","plan_faq3_q":"¿Qué pasa cuando mi plan vence?","plan_faq3_a":"El envío se detiene automáticamente el día que vence — nunca cobramos de nuevo por nuestra cuenta. Cuando quieras continuar, solo elige un plan de nuevo aquí en la pestaña Planes.","plan_faq4_q":"¿Puedo cancelar y recibir un reembolso?","plan_faq4_a":"Sí: tienes hasta 7 días corridos después del pago para desistir y pedir reembolso (derecho de arrepentimiento del código de defensa del consumidor). Si el plan ya fue usado en ese período, el reembolso es proporcional a lo que quedó. Después de los 7 días, no hay reembolso automático — mira los Términos completos.","plan_faq5_q":"¿El envío automático es seguro para mi Gmail?","plan_faq5_a":"El robot envía a un ritmo humano (~7 minutos entre envíos) para reducir el riesgo de bloqueo de Google. En el plan Máximo, los envíos rotan entre 2 cuentas de Gmail, reduciendo aún más el volumen por cuenta. Aun así, el riesgo de bloqueo es de Google (un tercero) — nunca de H2BApply.","plan_faq7_q":"¿El plan de 15 días es la mitad del de 30?","plan_faq7_a":"Sí: cuesta exactamente la mitad y da los MISMOS límites diarios que el plan completo — solo dura la mitad del tiempo. Es la forma de empezar con menos. El precio por día es igual al de 30 días (solo el de 60 sale más barato por día), y cuando termine compras de nuevo si quieres — nada se renueva solo.","consent_b6":"El plan vale por el período elegido (15, 30 o 60 días corridos), contado desde la activación, y no se renueva solo — nunca cobramos de nuevo.","comp_hint2":"Pix inmediato (no programado). Envía la captura completa, con valor, fecha/hora y el nombre de quien recibió.","plan_faq6_q":"¿Garantizan que voy a conseguir un empleo?","plan_faq6_a":"No. H2BApply es el puente hasta el empleador — nunca el autor de tu solicitud ni garante del resultado. La contratación, la respuesta de las empresas, la aprobación de la visa y la entrada a EE. UU. dependen solo de los empleadores y las autoridades estadounidenses, fuera de nuestro control.", // 💎 v170: compra direta de plano — consentimento informado (CEO mode, 09/09/2026); v172-FIX 12/09: quitada mención a "moneda intermediaria" (sistema antiguo ya retirado) + explicación del automático reorganizada
     // 🎯 v139: Vagas pra você (Home)
    "fq1":"¡Cola terminada! Te postulaste a todas las vacantes.","fq2":"🏆 ¡Cola terminada! Espera a que lleguen las respuestas.","fq3":"¡Todas las postulaciones enviadas! El éxito está en camino.","fq4":"¡Cola vaciada! Diste un gran paso hoy.","h_faq_visa":"<strong>¿Esto garantiza empleo o visa? No.</strong> H2BApply es una herramienta que envía correos por ti. Contratarte es decisión del empleador. La visa es decisión del consulado americano. Cuantas más postulaciones envíes, mayores las chances de recibir una oferta.","g_260":"Agrega un segundo Gmail. El automático reparte los envíos entre los dos correos, reduciendo el riesgo de spam.","g_261":"Los correos salen con el currículum y los textos del perfil elegido en el Paso 3 — asuntos y cuerpos alternan automáticamente contra el spam.","g_262":"El sistema rota entre los asuntos y cuerpos de correo guardados para no parecer spam. ¿Quieres ajustar algo? Toca \"Cambiar\" arriba.","g_268":"Perfil único: tu perfil sirve automáticamente para cualquier vacante, de cualquier planilla.","g_270":"Tú escribes los textos — H2BApply nunca los completa por ti, solo entrega.","g_273":"Máx. 3MB", // 🌐 v137c: sons/boas-vindas/extrato/FAQ + 11 textos longos da varredura
    "home":"Inicio","manual":"Manual","search":"Buscar","auto":"Auto","responses":"Respuestas",
    "notifications":"Notificaciones","plans":"💎 Planes","profile":"Perfil","admin":"Panel Admin","logout":"Salir","logout_confirm":"¿Cerrar sesión de tu cuenta? Puedes volver a entrar cuando quieras con tu usuario y contraseña.",
    "auto_title":"Envío Automático","auto_sub":"Toca para configurar e iniciar",
    "auto_lbl":"Automático",
    "me":"Yo","profiles":"Currículums",
    "roi_calc":"Calculadora de Resultados","roi_if":"Si solo el 1% de las empresas responde positivamente:","roi_cta":"¡Solo 1 empresa confirma → estás en los EUA! ✈️",
    "sug_companies":"Empresas","sug_roles":"Puestos","sug_cities":"Ciudades","sug_regions":"Regiones","sug_states":"Estados","sug_jobs":"empleos",
    "extra_gmail":"Gmail Extra para Envíos","upgrade_to_enable":"Suscríbete a un plan para activarlo.",
    
    
    
    "upsell_title":"Tu límite de hoy se acabó — los empleos no esperan","upsell_left":"Aún quedan {n} empleos disponibles HOY que no alcanzarás con tu plan actual. Suscríbete a un plan y sigue ahora mismo — comprobante confirmado, plan activado.",
    "upsell_left_generic":"El límite vuelve mañana — pero los mejores empleos de hoy ya tendrán otros candidatos. Suscríbete a un plan y sigue ahora.",
    "upsell_cta":"Ver planes y suscribirse","upsell_later":"Seguir mañana",
    "st_starting":"🟡 Iniciando...","st_sending":"🟢 Enviando...","st_paused":"⏸ Pausado",
    "st_no_session":"⚠️ Inicia sesión de nuevo","st_finished":"✅ Completado","st_resuming":"🟢 Reanudando...",
    "st_refilled":"🔄 Cola recargada — enviando...","st_wait_interval":"⏳ Esperando intervalo...","st_wait_hour":"⏳ Esperando horario...",
    "st_wait_limit":"📊 Límite diario alcanzado","st_wait_rate":"⏳ Google pidió una pausa — reanudamos solos",
    "st_auth_err":"⛔ Pausado — reconecta tu Gmail","st_token_revoked":"🔐 Acceso al Gmail revocado — reconéctalo",
    "st_no_refresh":"🔐 Reconecta tu Gmail para reactivar","st_corrupt":"❌ Problema en la cola — reinicia el automático",
    "hint_auth_err":"Abre Envío Automático y toca “Conectar mi Gmail” — tu cola sigue guardada y el robot vuelve solo.",
    "hint_token_revoked":"Abre Envío Automático y toca “Conectar mi Gmail” — tu cola sigue guardada y el robot vuelve solo.",
    "hint_no_refresh":"Abre Envío Automático y toca “Conectar mi Gmail” — tu cola sigue guardada y el robot vuelve solo.",
    "hint_no_session":"Entra de nuevo en H2BApply con tu usuario y contraseña — tu cola sigue guardada.",
    "hint_corrupt":"Toca Parar e inicia el automático de nuevo.",
    "hint_rate":"Protección anti-spam normal de Gmail — nada que hacer, el robot reanuda solo.",
    "cd_soon":"Enviando en instantes...","cd_next":"Próximo envío en","cd_starts":"Inicia en","cd_resumes":"Reanuda en",
    "personal_data":"Datos Personales","required_lbl":"OBLIGATORIO",
    "plans_title":"Planes H2BApply","plans_sub":"Elige un plan, paga vía PIX y envía el comprobante",
    "plan_blocked_title":"Las suscripciones nuevas están pausadas por ahora",
    "plan_blocked_msg":"Estamos con un mantenimiento rápido del sistema de pago — vuelve en instantes. Si ya eres suscriptor, tu plan sigue funcionando normal.",
    "insta_kicker":"Síguenos en Instagram",
    "insta_sub":"Novedades de H2BApply y consejos de H-2B/H-2A en el perfil oficial del sitio.",
    "insta_close":"Cerrar el destaque de Instagram",
    "gm_new_t":"✅ Plan activo — falta conectar tu Gmail",
    "gm_new_s":"H2BApply envía tus postulaciones por él. Toma 1 minuto. El sitio solo ENVÍA — nunca lee tu bandeja de entrada.",
    "gm_re_t":"⚠️ Tu Gmail se desconectó — reconecta para volver a enviar",
    "gm_re_s":"Google cerró la autorización de tu Gmail (pasa por seguridad). Reconecta en 1 minuto — tu plan y tus días siguen vigentes.",
    "gm_btn":"Conectar mi Gmail ahora",
    "h2u_t":"🌾 Planilla H-2A actualizada el {d}",
    "h2u_s":"+{a} vacantes nuevas en la última actualización · vacante más reciente presentada el {r}",
    "h2u_next":"Próxima actualización automática: {d}",
    "h2u_short":"actualizada {d}",
    "h2u_never":"La primera actualización automática de la planilla H-2A se está preparando.",
    "pfg_t":"Gmail de envío",
    "pfg_s":"Conecta el Gmail que enviará tus postulaciones. Toma 1 minuto.",
    "pfg_free":"Solo conecta tu Gmail con un plan activo.",
    "pfg_ok":"Gmail conectado",
    "gm_btn_re":"Reconectar mi Gmail ahora",
    "gm_steps":"1) Toca el botón · 2) Entra con el Gmail que registraste · 3) Acepta el permiso para enviar correos",
    "gm_hdr":"Conectar Gmail",
    "gm_hdr_re":"Reconectar Gmail",
    "gm_err_default":"Tu Gmail debe estar conectado para enviar postulaciones.",
    "gm_toast_ativo":"🎉 ¡Plan activo! Último paso: conecta tu Gmail para empezar a enviar.",
    "gm_done_4":"Con el plan activo, aparece un botón grande “Conectar Gmail” arriba del Inicio — por ahí salen tus correos.",
    "insta_cta":"Seguir en Instagram",
    "insta_aria":"Abrir el Instagram @h2bapply en una pestaña nueva",
    "contact_data":"Tus datos de contacto","contact_sub":"Para activar tu plan y contactarte",
    "order_summary":"📋 Resumen del pedido","notes_lbl":"Observaciones",
        "settings_sub":"Tu cuenta, tu privacidad.","your_account":"Tu cuenta",
    "auto_cfg_sub":"Configura una vez. El sistema envía mientras trabajas.",
    "queue_progress":"Progreso de la cola","last_sends":"Últimos envíos",
    "auto_src_title":"Elige la fuente de empleos","auto_src_sub":"Selecciona de dónde tomar los empleos",
    "auto_cv_title":"¿Qué currículum usar?","auto_cv_sub":"Los correos salen con el currículum y los textos de este perfil",
    "auto_start_btn":"🤖 Iniciar Envío Automático","auto_confirm_btn":"🚀 Confirmar Envío Automático",
    "auto_when":"¿Cuándo empezar?","auto_bg_ok":"¡✅ Funciona con la app cerrada!",
    "sort_rand":"🔀 Aleatorio","sort_wage":"💰 Mayor salario","sort_start":"🗓️ Empieza pronto","sort_recent":"Recientes",
    "q_ph":"Puesto, empresa...",
    "manual_today":"Envíos manuales hoy","send_by":"📧 Enviar desde","resume_lbl":"📄 Currículum",
    "sending":"Enviando...","optional_lbl":"(opcional)","add_new":"+ Añadir",
    "logs_auto_title":"📋 Registros del Envío Automático","logs_auto_sub":"Historial completo de todos los envíos automáticos",
    "home_welcome":"¡Bienvenido(a) de nuevo! ¿Listo para enviar muchas postulaciones hoy?",
    "home_hero_badge":"Empleos de temporada en todo EE. UU.","home_hero_h1a":"Trabaja en EE. UU.","home_hero_h1b":"con más oportunidades",
    "home_stat_jobs":"Vacantes Disponibles","home_stat_companies":"Empresas Contactadas","home_stat_emails":"Correos Enviados",
    "home_activity_title":"Actividad Reciente","home_tips_title":"Consejos para más respuestas",
    
    "home_tip1":"Usa un currículum en inglés claro y objetivo.","home_tip2":"Postúlate a muchas vacantes — el volumen aumenta tus chances.",
    "home_tip3":"Personaliza tu carta de presentación.","home_tip4":"Mantén tu perfil siempre actualizado.","home_tip5":"Revisa tu carpeta de spam.",
    "home_tip_quote":"Disciplina hoy, oportunidades mañana.",
    "home_auto_b1":"Envía a varias vacantes por día","home_auto_b3":"Nunca repite una postulación","home_auto_b4":"Funciona 24h — no necesitas estar en línea","home_auto_cta":"Iniciar Envío Automático",
    "home_man_b1":"Busca y filtra las vacantes","home_man_b4":"Envía cuando estés listo",
    "manual_send_title":"Listas aleatorias","manual_send_sub":"Copia el correo de cada empleo y postúlate gratis, o envía con 1 clic",
    "plans_send_title":"💎 Planes","plans_send_sub":"Suscríbete a un plan y potencia tus postulaciones", // 🌐 v166: 3er CTA de Home
    "home_cv_tip":"Mantén tu currículum siempre actualizado.","home_cv_tip_link":"Editar currículum →", // 🌐 v166: aviso discreto de Home
    "inicio":"Inicio","auto_send":"Envío Automático",
    "bn_jobs":"Listas","bn_more":"Más","bn_more_title":"Más opciones","bn_auto":"Envío Automático","bn_tutorial":"🎓 TODO LO QUE COBRAN LAS AGENCIAS \u2014 AQU\u00cd ES GRATIS","bn_settings":"Configuración",
    "sent_tab":"Enviadas","download_app":"Descargar App",
    "hist_short":"Enviadas",
    "greet_m":"👋 Buenos días,","greet_t":"👋 Buenas tardes,","greet_n":"👋 Buenas noches,","greet_d":"👋 Madrugada,",
    "saved_jobs":"Empleos Guardados",
    "cd_on_lbl":"Protección: 1 min entre envíos manuales","cd_change":"cambiar",
    "cd_off_lbl":"Protección de 1 min APAGADA","cd_reactivate":"reactivar",
    "cd_modal_title":"¿Apagar la protección de 1 minuto?",
    "cd_modal_body":"El intervalo de 1 minuto entre envíos manuales protege tu cuenta. Enviar demasiados correos muy rápido hace que Google marque tu cuenta como spam — tu Gmail tiene MUCHA probabilidad de ser BLOQUEADO PARA SIEMPRE. El envío automático no cambia: sigue 1 cada 7 minutos.",
    "cd_modal_agree":"Entiendo el riesgo: mi Gmail puede ser bloqueado para siempre, y la responsabilidad es mía.",
    "cd_modal_keep":"Mantener protección","cd_modal_off":"Apagar de todos modos",
    "cd_toast_off":"⚠️ Protección de 1 min apagada — ¡cuidado con el ritmo!","cd_toast_on":"✅ Protección de 1 min reactivada",
    "all":"Todas","random":"🔀 Aleatorio","recent":"Recientes",
    "select_job":"Selecciona un empleo","select_job_sub":"Toca para ver detalles y postularte",
    "back_jobs":"Volver a empleos","job_search_ph":"Cargo, empresa, estado...",
    "hist_title":"Postulaciones Enviadas","hist_search_ph":"Buscar empresa, cargo o email...","hist_banner":"Tus postulaciones, siempre a la mano",
    "hist_info":"El botón Reset borra todo y devuelve los empleos a la lista (útil para volver a postularte).","home_footer_tag":"Más que un sistema. Es tu próximo paso.",
    "sent":"Enviadas",
    "all_inbox":"Todos","unread":"No leídas","favorites":"Favoritos","this_week":"Esta semana",
    "activate":"Activar","inbox_search_ph":"Buscar empresa, asunto...","notif_short":"Notif",
    "reply_alert":"Alerta de nueva respuesta","reply_alert_sub":"Sonido + aviso de confirmación de comprobante, estado del automático y novedades (el sitio no lee tu correo — no avisamos cuando la empresa responde)",
    "pipe_responded":"Respondió","pipe_positive":"Interesado","pipe_interview":"Entrevista","pipe_offer":"Oferta",
    "full_name":"Nombre completo *","country":"País","city":"Ciudad",
    "full_name_ph":"Tu nombre completo","country_ph":"Brazil","save_data":"Guardar datos",
    "new_profile":"Crear Nuevo Perfil",
    "email_profiles":"Perfiles de Email","profiles_desc":"Cada perfil define el asunto, el cuerpo del email y el currículum a usar. El sistema elige automáticamente el perfil correcto para cada empleo.",
    "no_profiles":"Sin perfiles creados","no_profiles_sub":"Crea tu primer perfil para empezar a enviar",
    "auto_hero_sub":"Configura una vez. El sistema envía mientras trabajas.",
    "ws1_title":"Elige la fuente de empleos","ws1_sub":"Selecciona de dónde tomar los empleos",
    "ws2_title":"Filtros (opcional)","summer":"Verano",
    "snd_hint_admin":"Cuenta admin: hasta {n} e-mails de envío (rotación automática).","snd_hint_dp":"Tu plan Máximo permite 2 e-mails de envío (principal + 1 extra) — conecta el extra en Perfil para reducir el riesgo de bloqueo.","snd_hint_1":"Tu plan permite 1 e-mail de envío (el principal). Solo Máximo libera un 2º Gmail extra.","snd_hint_0":"Sin plan activo no se puede vincular Gmail ni enviar — mira los planes.","plan_emails_1":"1 e-mail de envío","plan_emails_2":"2 e-mails de envío (rotación)",
    "vf_btn":"Filtros","vf_btn_auto":"Filtrar empleos","vf_title":"🔍 Filtrar empleos","vf_title_auto":"🔍 Filtrar empleos del robot","vf_clear":"Limpiar todo","vf_apply":"Ver {n} empleos","vf_apply_auto":"Usar {n} empleos en el robot","vf_apply_simple":"Aplicar filtros","vf_of":"de {m}","vf_more":"Ver más ({n})","vf_less":"Ver menos","vf_remove":"Quitar filtro","vf_filtered":"filtrado","vf_filtro":"filtro","vf_filtros":"filtros","vf_counting":"Contando empleos…","vf_nothing":"Nada encontrado con ese nombre.","vf_pick_source":"Elige la fuente de empleos primero (Paso 1)","vf_sec_q":"Palabra clave","vf_q_ph":"Puesto, empresa, ciudad o nº de caso…","vf_sec_categoria":"Tipo de trabajo","vf_sec_estado":"Estado","vf_sec_salario":"Salario mínimo por hora","vf_sec_inicio":"Mes de inicio","vf_sec_cidade":"Ciudad o región","vf_sec_cargo":"Puesto específico","vf_sec_vagas":"Vacantes abiertas en la empresa","vf_sec_email":"E-mail de contacto","vf_sec_grupo":"Grupo de la lotería H-2B","vf_search_estado":"Buscar estado…","vf_search_cidade":"Buscar ciudad…","vf_search_cargo":"Buscar puesto…","vf_wage_more":"${v}+/h","vf_workers_more":"{v}+ vacantes","vf_faixa":"En esta selección: ${min} a ${max}/h · la mitad de los empleos paga ${med}/h o más","vf_no_salary":"Esta planilla aún no tiene salario publicado por el gobierno (DOL) — el filtro aparece cuando salga el dato.","vf_no_email":"Esta planilla aún no tiene e-mails de contacto publicados por el gobierno — todavía no se puede postular aquí.","vf_no_email_auto":"Esta planilla aún no tiene e-mails de contacto publicados por el gobierno — el robot no tiene a quién enviar aquí. Elige otra fuente (Ene 2026, Jul 2025 o H-2A).","vf_zero":"Ningún empleo con esa combinación — quita algún filtro. El número junto a cada opción muestra cuántos empleos quedan.","vf_all_sent":"Ya enviaste a todos los empleos con e-mail de esta planilla. Elige otra fuente o reinicia los enviados.","vf_email_lbl":"Solo empleos con e-mail (se puede postular)","vf_email_com":"{n} con e-mail","vf_email_sem":"{n} sin e-mail","vf_chip_email":"Solo con e-mail","vf_sug":"También hay <b>{n}</b> empleo(s) en {cat} que no mencionan \"{q}\".","vf_sug_btn":"Incluir en la búsqueda","vf_regions":"Regiones turísticas","vf_cities":"Ciudades","vf_n_cargos":"{n} puestos","vf_dp_lock":"Exclusivo del plan Double Pro.","vf_see_plans":"Ver planes →","vf_grupo_lbl":"Grupo {g}","vf_count_auto":"empleos con e-mail listos para el robot","vf_ws2_sub":"Tipo de trabajo, estado, salario, mes de inicio… Cada opción muestra cuántos empleos quedan. El robot solo envía a empleos con e-mail.","vf_no_cidade":"Esta planilla aún no tiene ciudad publicada por el gobierno (DOL) — el filtro aparece cuando salga el dato.","vf_no_inicio":"Esta planilla aún no tiene fecha de inicio publicada por el gobierno (DOL) — el filtro aparece cuando salga el dato.","vf_no_cargo":"Esta planilla aún no tiene el puesto de cada empleo publicado por el gobierno (DOL) — el filtro aparece cuando salga el dato.","vf_no_vagas":"Esta planilla aún no tiene el número de vacantes de cada empresa publicado por el gobierno (DOL) — el filtro aparece cuando salga el dato.","vf_no_exp":"Esta planilla aún no tiene la experiencia exigida publicada por el gobierno (DOL) — el filtro aparece cuando salga el dato.","vf_no_temporada":"Esta planilla aún no tiene las fechas de la temporada publicadas por el gobierno (DOL) — el filtro aparece cuando salga el dato.","vf_ponte":"Usar los mismos filtros de mi búsqueda","vf_ponte_ok":"Los filtros de tu búsqueda se copiaron al robot","vf_ws2_dyn":"Puedes filtrar por {d}. Cada opción muestra cuántos empleos quedan. El robot solo envía a empleos con e-mail.","email_locked":"Tu sesión expiró — toca para volver a iniciar sesión y ver el e-mail del empleador","vf_meses":"Ene,Feb,Mar,Abr,May,Jun,Jul,Ago,Sep,Oct,Nov,Dic","vf_chip_sem_email":"Incluyendo empleos sin e-mail (no se puede postular)","vf_erro":"No se pudieron cargar las opciones.","vf_erro_btn":"Intentar de nuevo","vf_grupo_expl":"El gobierno sortea los empleos H-2B en grupos (A, B, C…). El grupo indica el orden en que la solicitud del empleador entra en el sorteo.","vf_vazio_t":"Ningún empleo con esa combinación de filtros.","vf_vazio_busca":"Tu búsqueda por “{q}” no encontró nada en esta planilla.","vf_vazio_ativos":"Filtros activos ahora:","vf_vazio_tirando":"Sin {f}, aparecen {n} empleos.","vf_vazio_tirar":"Quitar ese filtro","vf_vazio_ajustar":"Ajustar filtros","vf_vazio_sem_email_t":"Planilla aún en preparación","vf_vazio_sem_email":"Esta planilla tiene {n} empleos, pero el gobierno aún no publicó ningún e-mail de contacto — todavía no se puede postular aquí. El robot la completa solo cuando salgan los contactos.","vf_vazio_outra":"Ver la planilla recomendada","vf_sec_exp":"Experiencia exigida","vf_sec_temporada":"Temporada","vf_sec_visa":"Tipo de visa","vf_exp_0":"No exige experiencia","vf_exp_ate":"Hasta {n} meses","vf_exp_sem":"{n} empleos aún no informan la experiencia exigida.","vf_temp_futura":"🔜 Empieza más adelante","vf_temp_aberta":"▶️ La fecha de inicio ya pasó","vf_temp_encerrada":"📅 La fecha de fin ya pasó","vf_temp_semdata":"📆 Sin fecha publicada","vf_temp_nota":"Por defecto la lista esconde los empleos que ya terminaron. Marca \"Temporada terminada\" para verlos.","vf_um_valor":"Todos los empleos de esta planilla tienen el mismo valor aquí: {v}. Por eso este filtro no separa nada y no se ofrece.","vf_meses_passados":"Ver más meses ({n})","vf_chip_encerradas":"Escondiendo {n} empleos con temporada terminada — mostrar","winter":"Invierno",
    "all_ready":"¿Todo listo? ¡Empieza ahora!","start_auto":"🤖 Comenzar Envío Automático",
    "sent_lbl":"Enviados","failed":"Fallos","in_queue":"En cola","daily_limit":"Límite diario",
    "progress":"Progreso","next_app":"Próxima postulación",
    "pause":"Pausar","resume":"Reanudar","stop":"Detener","latest_sends":"Últimos envíos",
    "confirm_auto":"Confirmar Envío Automático","jobs_in_queue":"empleos en cola",
    "est_time":"tiempo estimado","between_emails":"entre emails",
    "start_now":"Empezar ahora","start_now_sub":"El 1er email sale en segundos. Usa la ventana configurada.",
    "schedule":"Programar horario","schedule_sub":"Empieza y para a la hora que elijas (BRT).",
    "schedule_time":"Horario (Brasília)","start_at":"Iniciar a las","stop_at":"Parar a las",
    "cancel":"Cancelar","confirm_start":"Confirmar e Iniciar",
    "gmail_limit_title":"Límite Gmail","works_closed":"¡Funciona con la app cerrada!",
    "only_login_once":"Solo necesita estar conectado una vez.",
    "when_start":"¿Cuándo empezar?","how_profiles_used":"Cómo se usarán tus perfiles:",
    "logs":"Registros",
    "send_title":"Enviar Postulación","send_profile":"Perfil de envío","send_btn":"Enviar",
    "loading":"Cargando...","error":"Error",
    "close":"Cerrar","delete":"Eliminar",
  }

};
// v199 LOTE 17: o app é SÓ em português, de propósito (regra do README/CLAUDE.md:
// "não tem seletor de idioma nem detecta idioma do navegador"). Até aqui a regra
// era declarada mas não era real: `_curLang` aceitava 'en'/'es' vindos do
// localStorage `h2b_lang`, gravado a partir do `d.language` do servidor — e como
// NENHUMA tela tem botão de trocar idioma, uma conta com language='en' (legada ou
// gravada por um POST direto) abria o site inteiro em inglês SEM caminho de volta.
// Agora é uma constante: um valor só, atribuído uma vez. Os dicionários EN/ES
// continuam vivos (e as guardas i18n do smoke junto) — o dia em que existir
// seletor, ele muda esta linha e mais nada.
const _curLang = (typeof window!=="undefined"&&window.H2B_LANG)||'pt'; // idioma escolhido no botão 🌐 (i18n.js); padrão PT

function t(key){ return (LANG_DICT[_curLang]||LANG_DICT.pt)[key] || (LANG_DICT.pt[key]) || key; }

function applyLang(){
  document.documentElement.lang = _curLang==='pt'?'pt-BR':_curLang;

  // 🌐 Etapa 1 do i18n profissional (dono, 12/08): VARREDURA AUTOMÁTICA —
  // qualquer elemento com data-i18n / data-i18n-ph / data-i18n-title é
  // traduzido sozinho pelo dicionário. Nunca mais depender de lista manual
  // de elementos; marcou no HTML, traduziu. (t() cai no PT se faltar chave.)
  document.querySelectorAll("[data-i18n]").forEach(el=>{const v=t(el.getAttribute("data-i18n"));if(v)el.innerHTML=v;});
  document.querySelectorAll("[data-i18n-ph]").forEach(el=>{const v=t(el.getAttribute("data-i18n-ph"));if(v)el.placeholder=v;});
  document.querySelectorAll("[data-i18n-title]").forEach(el=>{const v=t(el.getAttribute("data-i18n-title"));if(v){el.title=v;el.setAttribute("aria-label",v);}});

  // ── BOTTOM NAV — v171: 5 destinos (Início/Vagas/Enviadas/Perfil/Mais) —
  // v166 tinha reduzido a 3 (Início/Perfil/Planos) e deixado Vagas/Enviadas
  // sem NENHUM acesso de 1 toque no mobile (só via cards da Home). Vagas e
  // Enviadas usam data-i18n direto no HTML (varredura automática acima);
  // os 2 que não tinham (bn-profile/bn-more) continuam via _si().
  _si('bn-home','span',t('inicio'));
  _si('bn-profile','span',t('profile'));
  _si('bn-more','span',t('bn_more'));

  // ── SIDEBAR — v166: idem (Manual/Currículos/Automático saíram do topo) ──
  _sbItem('si-saved',t('saved_jobs')); // v126
  // 🌐 Etapa 1: sidebar 100% coberta (itens que ficavam de fora)
  _sbItem('si-home',t('inicio'));
  _sbItem('si-hist',t('sent_tab'));
  _sbItem('si-app',t('download_app'));
  _sbItem('si-plans',t('plans'));
  _sbItem('si-profile',t('profile'));

  // ── HOME ──
  _st('home-auto-title',t('auto_title'));
  _st('home-auto-sub',t('auto_sub'));

  // ── JOBS VIEW ──
  _sPlaceholder('q',t('job_search_ph'));
  // Filter buttons (v173: os filtros vivem no painel VF, montado por JS já traduzido)
  _sBtnText('so-rand',t('random'));_sBtnText('so-desc',t('recent'));
  // Job detail empty state
  const jdEmpty=document.getElementById('jd-empty');
  if(jdEmpty){
    const ds=jdEmpty.querySelectorAll('div');
    if(ds[0])ds[0].textContent=t('select_job');
    if(ds[1])ds[1].textContent=t('select_job_sub');
  }
  // Back button
  const mobBack=document.querySelector('.mob-back span');
  if(mobBack) mobBack.textContent=t('back_jobs');

  // ── HISTORY ──
  _sInnerHTML('v-hist',''); // Don't wipe, just update specific parts
  document.querySelectorAll('#v-hist .view-scroll>div:first-child>div:first-child').forEach(el=>{
    if(el.textContent.match(/Candidaturas|Applications|Postulaciones/)) el.textContent=t('hist_title');
  });
  _sBtnText('ht-all',t('all'));_sBtnText('ht-manual',t('manual'));
  _sPlaceholder('hist-search',t('hist_search_ph'));
  // Hist info box text
  _sFirstSpan('#v-hist .al-blue span, #v-hist [style*="info-circle"] + span',t('hist_info'));

  // ── RESPONSES ──
  document.querySelectorAll('#v-respostas [style*="font-size:16px"]').forEach(el=>{
    if(el.textContent.match(/Respostas|Replies|Respuestas/)){
      const ic=el.querySelector('i'); el.textContent=' '+t('responses'); if(ic)el.prepend(ic);
    }
  });
  // Stat labels in responses
  document.querySelectorAll('#v-respostas [style*="text-transform:uppercase"]').forEach(el=>{
    const txt=el.textContent.trim();
    if(txt==='Respostas'||txt==='Replies'||txt==='Respuestas') el.textContent=t('responses');
    else if(txt==='Total') el.textContent='Total';
    else if(txt==='Não lidas'||txt==='Unread'||txt==='No leídas') el.textContent=t('unread');
    else if(txt==='Favoritos'||txt==='Favorites'||txt==='Favoritos') el.textContent=t('favorites');
  });
  // Inbox tabs
  _sTabBtn('imtab-replies',t('responses'),'ti-arrow-back-up');
  _sTabBtn('imtab-all',t('all_inbox'),'ti-inbox');
  _sTabBtn('imtab-pipeline','Pipeline','ti-layout-kanban');
  // Inbox filters
  _sBtnText('ibf-all',t('all'));
  _sBtnTextKeepEmoji('ibf-unread','🔴 '+t('unread'));
  _sBtnTextKeepEmoji('ibf-starred','⭐ '+t('favorites'));
  _sBtnTextKeepEmoji('ibf-new','🆕 '+t('this_week'));
  _sPlaceholder('inbox-search',t('inbox_search_ph'));
  // Inbox bulk bar
  _si('inbox-notif-tab-label','',t('notif_short'));
  // Pipeline columns
  _sPipeCol('pipe-responded','💬 '+t('pipe_responded'));
  _sPipeCol('pipe-positive','🟢 '+t('pipe_positive'));
  _sPipeCol('pipe-interview','📅 '+t('pipe_interview'));
  _sPipeCol('pipe-offer','🎉 '+t('pipe_offer'));
  // Inbox notification panel
  document.querySelectorAll('#inbox-notif-panel div').forEach(el=>{
    if(el.textContent.match(/Alerta de nova resposta|New reply alert|Alerta de nueva respuesta/)) el.textContent='🛫 '+t('reply_alert');
    if(el.textContent.match(/Som \+ aviso|Sound \+ alert|Sonido \+ aviso/)) el.textContent=t('reply_alert_sub');
  });

  // ── PROFILE (v168: virou tela única — #ptab-content-me/profiles/stats
  // eram os ids das antigas sub-abas; hoje são #pf-sec-me/#pf-sec-profiles.
  // "stats" (Números) foi removida por completo, junto com seu bloco de
  // tradução aqui embaixo.) ──
  // Personal data section
  document.querySelectorAll('#pf-sec-me label').forEach(el=>{
    const txt=el.textContent.trim();
    if(txt.match(/Nome completo|Full name|Nombre completo/)) el.textContent=t('full_name');
    else if(txt==='País'||txt==='Country'||txt==='País') el.textContent=t('country');
    else if(txt==='Cidade'||txt==='City'||txt==='Ciudad') el.textContent=t('city');
    else if(txt==='WhatsApp') el.textContent='WhatsApp';
  });
  _sPlaceholder('cfg-name',t('full_name_ph'));
  _sPlaceholder('cfg-country',t('country_ph'));
  // Save button
  document.querySelectorAll('#pf-sec-me .btn-primary').forEach(b=>{
    if(b.textContent.match(/Salvar dados|Save data|Guardar datos/)){
      const ic=b.querySelector('i'); b.textContent=' '+t('save_data'); if(ic)b.prepend(ic);
    }
  });
  // Notification section
  document.querySelectorAll('#pf-sec-me [style*="text-transform:uppercase"]').forEach(el=>{
    if(el.textContent.match(/Notif/i)){
      const ic=el.querySelector('i'); el.textContent=' '+t('notifications'); if(ic)el.prepend(ic);
    }
  });
  document.querySelectorAll('#pf-sec-me [style*="font-size:13px;font-weight:700"]').forEach(el=>{
    if(el.textContent.match(/Alerta|Alert/)) el.textContent='🛫 '+t('reply_alert');
  });
  document.querySelectorAll('#pf-sec-me [style*="font-size:11px;color:var(--t2)"]').forEach(el=>{
    if(el.textContent.match(/Som \+ aviso|Sound|Sonido/)) el.textContent=t('reply_alert_sub');
  });
  // Profiles section
  document.querySelectorAll('#pf-sec-profiles .btn-primary').forEach(b=>{
    if(b.textContent.match(/Criar Novo|Create New|Crear Nuevo/)){
      const ic=b.querySelector('i'); b.textContent=' '+t('new_profile'); if(ic)b.prepend(ic);
    }
  });
  document.querySelectorAll('#pf-sec-profiles [style*="font-size:16px"]').forEach(el=>{
    if(el.textContent.match(/Perfis de Currículo|Email Profiles|Perfiles de Email/)){
      const ic=el.querySelector('i'); el.textContent=' '+t('email_profiles'); if(ic)el.prepend(ic);
    }
  });
  document.querySelectorAll('#pf-sec-profiles [style*="font-size:12px;color:var(--t2)"]').forEach(el=>{
    if(el.textContent.match(/Cada perfil define|Each profile defines|Cada perfil define/)) el.textContent=t('profiles_desc');
  });
  // Empty profile state
  document.querySelectorAll('#profile-list .empty-state p').forEach(el=>{
    if(el.textContent.match(/Nenhum perfil|No profiles|Sin perfiles/)) el.textContent=t('no_profiles');
  });
  document.querySelectorAll('#profile-list .empty-state small').forEach(el=>{
    if(el.textContent.match(/Crie seu primeiro|Create your first|Crea tu primer/)) el.textContent=t('no_profiles_sub');
  });

  // ── AUTO MODAL ──
  document.querySelectorAll('.auto-hero-title').forEach(el=>{
    const ic=el.querySelector('i'); el.textContent=' '+t('auto_title'); if(ic)el.prepend(ic);
  });
  document.querySelectorAll('.auto-hero-sub').forEach(el=>{
    el.textContent=t('auto_hero_sub');
  });
  // 🔒 v172: .auto-free-note deixou de ser rótulo estático (i18n) — agora é
  // dinâmico (_updateAutoFreeBanner: plano/Gmail/limite), então NÃO
  // sobrescreve mais aqui (isto apagaria o botão Ver planos/Conectar Gmail).
  _updateAutoFreeBanner();
  // Wizard steps
  document.querySelectorAll('.wizard-step-title').forEach((el,i)=>{
    if(i===0) el.textContent=t('ws1_title');
    else if(i===1) el.textContent=t('ws2_title');
  });
  document.querySelectorAll('.wizard-step-sub').forEach((el,i)=>{
    if(i===0) el.textContent=t('ws1_sub');
  });
  // Source buttons
  document.querySelectorAll('.source-btn-label').forEach(el=>{
    if(el.innerHTML.match(/Verão|Summer|Verano/)) el.innerHTML='<strong>Jan 2026</strong> — '+t('summer');
    else if(el.innerHTML.match(/Inverno|Winter|Invierno/)) el.innerHTML='<strong>Jul 2025</strong> — '+t('winter');
  });
  // Start section
  document.querySelectorAll('[style*="Tudo pronto"]').forEach(el=>{
    if(el.textContent.match(/Tudo pronto|All set|Todo listo/)) el.textContent='🚀 '+t('all_ready');
  });
  document.querySelectorAll('.auto-start-mega span').forEach(el=>{
    el.textContent=t('start_auto');
  });
  // Dashboard labels
  document.querySelectorAll('.auto-dash-lbl').forEach((el,i)=>{
    const labels=[t('sent_lbl'),t('failed'),t('in_queue'),t('daily_limit')];
    if(labels[i]) el.textContent=labels[i];
  });
  document.querySelectorAll('#auto-progress-wrap [style*="font-weight:700"]').forEach(el=>{
    if(el.id==='auto-prog-label') el.textContent=t('progress');
  });
  document.querySelectorAll('.next-job-title').forEach(el=>el.textContent='📬 '+t('next_app'));
  // Controls
  document.querySelectorAll('#auto-pause-btn').forEach(b=>{const ic=b.querySelector('i');b.textContent=' '+t('pause');if(ic)b.prepend(ic);});
  document.querySelectorAll('#auto-resume-btn').forEach(b=>{const ic=b.querySelector('i');b.textContent=' '+t('resume');if(ic)b.prepend(ic);});
  document.querySelectorAll('#auto-stop-btn').forEach(b=>{const ic=b.querySelector('i');b.textContent=' '+t('stop');if(ic)b.prepend(ic);});
  document.querySelectorAll('#auto-live-section [style*="text-transform:uppercase"]').forEach(el=>{
    if(el.textContent.match(/Últimos envios|Latest sends|Últimos envíos/)) el.textContent=t('latest_sends');
  });
  // Progress labels
  document.querySelectorAll('#dash-pct').forEach(()=>{});
  document.querySelectorAll('[id="auto-progress-wrap"] span').forEach(el=>{
    if(el.textContent==='✅ ') return;
    if(el.nextElementSibling?.id==='auto-prog-sent') el.textContent='✅ ';
  });

  // ── PREFLIGHT MODAL ──
  document.querySelectorAll('#pf-overlay .modal [style*="font-size:16px"]').forEach(el=>{
    if(el.textContent.match(/Confirmar Envio|Confirm Auto|Confirmar Envío/)){
      el.textContent='🚀 '+t('confirm_auto');
    }
  });
  document.querySelectorAll('#pf-overlay [style*="10px;color:var(--t2)"]').forEach(el=>{
    const txt=el.textContent.trim();
    if(txt.match(/vagas na fila|jobs in queue|empleos en cola/)) el.textContent=t('jobs_in_queue');
    else if(txt.match(/tempo estimado|estimated time|tiempo estimado/)) el.textContent=t('est_time');
    else if(txt.match(/entre e-mails|between emails|entre emails/)) el.textContent=t('between_emails');
  });
  document.querySelectorAll('#pf-opt-now [style*="font-weight:700"]').forEach(el=>{
    if(el.textContent.match(/Começar agora|Start now|Empezar ahora/)) el.textContent='▶ '+t('start_now');
  });
  document.querySelectorAll('#pf-opt-now [style*="font-size:11px"]').forEach(el=>{
    el.textContent=t('start_now_sub');
  });
  document.querySelectorAll('#pf-opt-sched [style*="font-weight:700"]').forEach(el=>{
    if(el.textContent.match(/Agendar|Schedule|Programar/)) el.textContent='🕐 '+t('schedule');
  });
  document.querySelectorAll('#pf-opt-sched [style*="font-size:11px"]').forEach(el=>{
    el.textContent=t('schedule_sub');
  });
  document.querySelectorAll('#pf-sched-box [style*="margin-bottom:8px"]').forEach(el=>{
    if(el.textContent.match(/Horário|Schedule time|Horario/)){
      const ic=el.querySelector('i'); el.textContent=' '+t('schedule_time'); if(ic)el.prepend(ic);
    }
  });
  document.querySelectorAll('#pf-sched-box label').forEach(el=>{
    if(el.textContent.match(/Iniciar às|Start at|Iniciar a/)) el.textContent=t('start_at');
    else if(el.textContent.match(/Parar às|Stop at|Parar a/)) el.textContent=t('stop_at');
  });
  document.querySelectorAll('#pf-overlay .btn-secondary').forEach(b=>{
    if(b.textContent.match(/Cancelar|Cancel/)) b.textContent=t('cancel');
  });
  document.querySelectorAll('#pf-overlay .btn-auto').forEach(b=>{
    const ic=b.querySelector('i'); b.textContent=' '+t('confirm_start'); if(ic)b.prepend(ic);
  });
  // Preflight alerts
  document.querySelectorAll('#pf-overlay .al-amber strong').forEach(el=>{
    if(el.textContent.match(/Limite Gmail|Gmail Limit|Límite Gmail/)) el.textContent='⚠️ '+t('gmail_limit_title');
  });
  document.querySelectorAll('#pf-overlay .al-green strong').forEach(el=>{
    if(el.textContent.match(/Funciona com app fechado|Works with app closed|Funciona con app cerrado/)) el.textContent='✅ '+t('works_closed');
  });
  document.querySelectorAll('#pf-overlay .al-green em').forEach(el=>{
    if(el.textContent.match(/Só precisa|Only need|Solo necesita/)) el.textContent=t('only_login_once');
  });
  document.querySelectorAll('#pf-overlay [style*="font-size:12px;font-weight:700"]').forEach(el=>{
    if(el.textContent.match(/Quando começar|When to start|Cuándo empezar/)) el.textContent=t('when_start');
  });
  document.querySelectorAll('#pf-profiles-info [style*="font-weight:700"]').forEach(el=>{
    if(el.textContent.match(/Como seus perfis|How your profiles|Cómo sus perfiles/)) el.textContent='🎯 '+t('how_profiles_used');
  });

  // ROI calculator
  document.querySelectorAll('#v-plans [style*="font-size:14px;font-weight:800"]').forEach(el=>{
    if(el.textContent.match(/Calculadora|Calculator|Calculadora/)){
      const ic=el.querySelector('i'); el.textContent=' '+t('roi_calc'); if(ic)el.prepend(ic);
    }
  });
  document.querySelectorAll('#v-plans [style*="font-size:12px;color:#166534"]').forEach(el=>{
    if(el.textContent.match(/Se apenas|If only|Si solo/)) el.textContent=t('roi_if');
  });
  document.querySelectorAll('#v-plans [style*="font-size:11px;color:#166534"]').forEach(el=>{
    if(el.textContent.match(/Basta 1 empresa|Just 1 company|Solo 1 empresa/)) el.textContent=t('roi_cta');
  });

  // ── LOGS VIEW ──
  document.querySelectorAll('#v-logs [style*="font-size:16px"]').forEach(el=>{
    if(el.textContent.match(/Logs|Log/)){
      const ic=el.querySelector('i'); el.textContent=' '+t('logs'); if(ic)el.prepend(ic);
    }
  });

  // ── SEND MODAL ──
  _st('m-title',window._sendModalDefaultTitle||t('send_title'));
  document.querySelectorAll('#m-modal label').forEach(el=>{
    if(el.textContent.match(/Perfil de envio|Send profile|Perfil de envío/)) el.textContent='📋 '+t('send_profile');
  });
  document.querySelectorAll('#m-send-btn').forEach(b=>{
    if(!b.disabled){ const ic=b.querySelector('i'); if(!ic||b.textContent.trim()!==t('send_btn')){ b.textContent=' '+t('send_btn'); if(ic)b.prepend(ic); }}
  });

}

// ── Helper functions ──
function _st(id,txt){const el=document.getElementById(id);if(el)el.textContent=txt;}
function _si(id,sel,txt){const el=document.getElementById(id);if(!el)return;const t=sel?el.querySelector(sel):el;if(t)t.textContent=txt;}
function _sbItem(id,txt){const el=document.getElementById(id);if(!el)return;const ic=el.querySelector('i'),b=el.querySelector('.sb-badge');el.textContent='';if(ic)el.appendChild(ic);el.appendChild(document.createTextNode(txt));if(b)el.appendChild(b);}
function _sTabBtn(id,txt,icon){const el=document.getElementById(id);if(!el)return;const badge=el.querySelector('.inbox-tab-badge');const ic=el.querySelector('i');el.textContent=' '+txt;if(ic)el.prepend(ic);if(badge)el.appendChild(badge);}
function _sBtnText(id,txt){const el=document.getElementById(id);if(!el)return;const ic=el.querySelector('i');if(ic){el.textContent=' '+txt;el.prepend(ic);}else el.textContent=txt;}
function _sBtnTextKeepEmoji(id,txt){const el=document.getElementById(id);if(el)el.textContent=txt;}
function _sPlaceholder(id,txt){const el=document.getElementById(id);if(el)el.placeholder=txt;}
function _sInnerHTML(id,html){const el=document.getElementById(id);if(el&&html)el.innerHTML=html;}
function _sFirstSpan(sel,txt){const el=document.querySelector(sel);if(el)el.textContent=txt;} // FIX: função usada em L16778 (troca de idioma) nunca tinha sido definida — quebrava a atualização de i18n em cascata
function _sPipeCol(id,txt){const el=document.getElementById(id);if(!el)return;const hdr=el.querySelector('.pipeline-col-hdr');if(hdr){const cnt=hdr.querySelector('.pipeline-cnt');hdr.textContent=txt+' ';if(cnt)hdr.appendChild(cnt);}}

// Apply language on load
document.addEventListener('DOMContentLoaded',()=>{ setTimeout(applyLang, 300); });
if(document.readyState!=='loading') setTimeout(applyLang,400);

console.debug("[v19] Language system (PT/EN/ES) loaded");

// ══════════════════════════════════════════════════════════
//  💎 COMPRA DIRETA DE PLANO (v170 — dono, 09/09/2026: "retire todo
//  sistema de diamantes... reestruture pra pessoa conseguir comprar")
// ══════════════════════════════════════════════════════════
// O sistema de diamantes (saldo, troca, upgrade por diferença, doação
// entre amigos, missões) foi retirado por completo — regra da casa
// "🚫 INDICAÇÃO PREMIADA — NUNCA" também proíbe qualquer coisa parecida
// com recompensa por convidar/transferir, então essa peça não volta.
// Fluxo novo: a pessoa escolhe PLANO + PERÍODO, o preço em R$ vem
// SEMPRE de GET /api/planos (nunca hardcoded — regra 13o), ela confirma
// que leu e entende o consentimento (clickwrap, ver seção 12 dos Termos
// em server.js) e só DEPOIS vê a chave Pix. POST /api/pedido manda
// {tipo:'plano',plano,dias,consentimento:true,...} — o servidor
// recalcula o valor sozinho e ignora qualquer valorTotal do cliente.
// v43 (ordem do dono, 23/07/2026): InfinitePay REMOVIDA — todo pagamento é
// Pix pro PicPay do Andrio (chave 53981453496), em qualquer plano/período.
// 2026-07: consolidado numa chave só (telefone do Andrio) — antes o combo
// mostrava a chave/e-mail do Jesus (jesuscristh@jim.com), removido a pedido.
// 🔑 Troca de titular (ordem do dono, 12/09/2026): chave Pix trocada pra
// uma chave aleatória do Diego — todo o dinheiro das doações passa a cair
// direto na conta dele, não mais na do Andrio. Continua sendo A ÚNICA
// chave do sistema (nunca reintroduzir múltiplas chaves — regra da casa).
const PIX_KEY = '7582fc3b-0f2f-423b-b994-a14d9de04264'; // Diego — única chave Pix usada em todo o sistema
const PIX_NAME = 'Diego Cardoso';

let _planComp64 = null; // base64 do comprovante
let _planCompType = 'image/jpeg';
// 🚀 v240c (dono, 22/09/2026 — mesma lógica do v240b, agora pro comprovante):
// o base64 já compactado (canvas ou PDF cru) vira um Blob binário puro e
// sobe numa chamada PRÓPRIA (streaming, sem entrar no JSON gigante de
// /api/pedido) — o servidor devolve um token curto que /api/pedido reivindica
// depois. Evita bufferizar ~1-8MB de base64 dentro do corpo de outra rota.
function _b64ToBlob(b64, mime){
  const bin=atob(b64);
  const bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  return new Blob([bytes],{type:mime||'application/octet-stream'});
}
async function _stageComprovante(){
  const blob=_b64ToBlob(_planComp64,_planCompType);
  const r=await fetch('/api/pedido/comprovante-stage',{method:'POST',credentials:'include',headers:{'Content-Type':_planCompType||'application/octet-stream'},body:blob});
  const d=await jsonSafe(r);
  if(!d.ok)throw new Error(d.error||'Falha ao enviar o comprovante.');
  return d.token;
}

// window._planosData (cache de /api/planos), window._planoEscolhido
// ('vip'|'vipro'|'doublepro') e window._diasEscolhido (30|60|90|365) —
// inicializados aqui pra nunca ficarem undefined antes de loadPlanos()
// rodar (checkStatus() não lê mais diamante nenhum do /api/status).
window._planosData = window._planosData || null;
window._planoEscolhido = window._planoEscolhido || null;
window._diasEscolhido = window._diasEscolhido || null;

// Carrega a fonte ÚNICA de preço/limites (GET /api/planos, pública) toda
// vez que a aba Planos abre. Falha de rede nunca deixa a tela quebrada em
// silêncio — mostra um card com "tentar de novo" (mesmo padrão dos outros
// loads do app).
// 🏷️ PROMOÇÃO (dono, 08/12/2026): quem decide se a promo está ativa, o %, os
// planos e as datas é SEMPRE o servidor (GET /api/promo). O front só desenha
// os avisos nos lugares marcados com .promo-slot (landing, Home e Planos) e
// o "em breve" da lista nova. Falha de rede = nenhum aviso (nunca quebra a tela).
let _promoData=null;
async function promoLoad(){
  try{
    const r=await fetch('/api/promo',{credentials:'include'});
    const d=await r.json();
    _promoData=(d&&d.ok)?d.promo:null;
  }catch(e){_promoData=null;}
  promoRender();
}
function _promoDia(ms){return new Date(ms).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'});}
function _promoDiasAte(ms){return Math.max(0,Math.ceil((ms-Date.now())/86400000));}
function _promoHtml(ctx){
  const p=_promoData;if(!p)return '';
  const logado=!!(typeof U!=='undefined'&&U&&U.email);
  const cta=ctx==='plans'?'':`<button type="button" class="promo-cta" onclick="${logado?"sv('plans')":"openAuthGate('login','login')"}">${logado?'Ver os planos em promoção':'Entrar e aproveitar'} <i class="ti ti-arrow-right"></i></button>`;
  let h='';
  if(p.ativa&&p.fimMs){
    const dias=_promoDiasAte(p.fimMs);
    const quando=dias<=1?'termina hoje':dias<=7?`faltam só ${dias} dias`:`faltam ${dias} dias`;
    h+=`<div class="promo-card promo-hot" role="region" aria-label="Promoção dos planos automáticos">
      <div class="promo-badge">🔥 PROMOÇÃO · ${p.desconto}% OFF</div>
      <div class="promo-t">Envio automático pela METADE do preço</div>
      <div class="promo-s">Planos Turbo e Máximo com ${p.desconto}% de desconto até ${_promoDia(p.fimMs)} (${quando}). O robô envia suas candidaturas sozinho, no seu Gmail.</div>
      ${cta}</div>`;
  }else if(p.status==='agendada'&&p.iniMs){
    h+=`<div class="promo-card" role="region" aria-label="Promoção em breve"><div class="promo-badge">⏳ EM BREVE</div>
      <div class="promo-t">Promoção nos planos automáticos começa em ${_promoDia(p.iniMs)}</div>
      <div class="promo-s">${p.desconto}% de desconto nos planos Turbo e Máximo até ${_promoDia(p.fimMs)}.</div></div>`;
  }
  if(p.emBreve&&ctx!=='plans'){
    h+=`<div class="promo-card promo-soon" role="region" aria-label="Em breve">
      <div class="promo-badge">🎲 EM BREVE</div>
      <div class="promo-t">${esc(p.emBreve.titulo)}</div>
      <div class="promo-s">Previsão: até ${_promoDia(p.emBreve.ateMs)}. Avisaremos aqui assim que a lista estiver disponível. A lista é divulgada pelo governo dos EUA, e entrar nela não garante vaga.</div></div>`;
  }
  return h;
}
function promoRender(){
  document.querySelectorAll('.promo-slot').forEach(el=>{el.innerHTML=_promoHtml(el.dataset.ctx||'');});
}

async function loadPlanos(){
  // 🚧 Migração de domínio: enquanto U.newPurchasesBlocked (vindo do
  // /api/status — nunca decidido no front), a tela mostra só o banner
  // pro site oficial + link explícito pro site antigo (existing VIP users
  // clicam eles mesmos — nunca auto-redirect) e NEM busca preço/monta o
  // seletor de compra. plan-status-card e Meus Pedidos continuam do jeito
  // de sempre — só a compra NOVA some.
  const banner=g('#plan-blocked-banner'), step1=g('#plan-step-1');
  if(U.newPurchasesBlocked){
    if(banner)banner.style.display='block';
    if(step1)step1.style.display='none';
    return;
  }
  if(banner)banner.style.display='none';
  if(step1)step1.style.display='';
  const box=g('#plan-select'); if(!box)return;
  box.innerHTML=`<div style="text-align:center;padding:20px"><span class="spin"></span></div>`;
  // 🚨 v227b (achado do dono testando ao vivo, 20/09/2026 — "às vezes mostra
  // erro na 1ª entrada, Tentar de novo carrega na hora"): mesma classe do
  // bug de login do v225 — um fetch falhando por um atraso/race na carga
  // inicial (ou o deploy reiniciando) caía direto no estado de erro, sem
  // nenhuma nova tentativa. Planos é a página mais importante do funil de
  // pagamento — até 3 tentativas (com pausa curta entre elas) antes de
  // mostrar o "Não deu pra carregar" pro usuário.
  let d=null;
  for(let _t=0;_t<3;_t++){
    try{
      const r=await fetch('/api/planos',{credentials:'include'});
      d=await jsonSafe(r);
      if(!d.ok)throw new Error(d.error||'?');
      break;
    }catch(e){
      d=null;
      if(_t<2)await new Promise(res=>setTimeout(res,400+_t*500));
    }
  }
  if(!d){
    box.innerHTML=`<div style="background:var(--surface);border:1.5px solid var(--border);border-radius:var(--rl);padding:14px;text-align:center;font-size:12px;color:var(--red)">${esc(t('plan_error_load'))} <span style="text-decoration:underline;cursor:pointer;font-weight:700" onclick="loadPlanos()">${esc(t('plan_try_again'))}</span></div>`;
    return;
  }
  window._planosData=d;
  if(d.promo){_promoData=d.promo;promoRender();}
  _renderPlanosUI(d);
  _planStep1Sync();
}

// Seletor de plano+período — 3 cards (Manual/Turbo/Máximo), cada um com
// os limites REAIS vindos de d.limites e os preços REAIS de d.precos.
// Nunca texto fixo de limite/preço — sempre desta fonte (mesma classe de
// bug 13o que o v168 já corrigiu no extrato de diamantes).
// v218 (reestruturação de Planos, 20/09/2026): plano "recomendado" em
// destaque (padrão de mercado — pricing page com 3 opções sempre realça a
// do meio) e selo de economia no período mais longo, calculado sempre a
// partir do PREÇO REAL de 30d (nunca um número fixo — se a tabela mudar de
// novo, o selo muda sozinho). Fonte única continua sendo GET /api/planos.
const PLANO_RECOMENDADO='vipro';
// v962 (ORDEM DO DONO, 09/10/2026 — período de 15 dias + "veja na internet
// como fazer o melhor sistema pro usuário entender o que está comprando"):
// pesquisa em 5 ângulos + crítico (Baymard Payment UX e price-per-unit, NN/g
// lawn-mower/checkbox, GOV.UK check-answers/confirmation, Lazyweb n=301,
// Chargebee anchor trap, Iyengar & Lepper, Berger "Rule of 100", Gourville,
// ICPEN dark patterns). O que esta tela aplica, em ordem:
//  1. UM seletor de período GLOBAL (15 · 30 · 60) acima dos 3 cards, como grupo
//     de rádio (segmented control), nunca toggle; 3 cards + 3 segmentos = no
//     máximo 6 decisões na tela (nunca 9 combinações nem 3 botões por card).
//  2. Padrão do seletor = 30 dias (período de referência): trocar pra 15 mostra
//     total MENOR, trocar pra 60 mostra ECONOMIA — nunca "o preço subiu". O
//     PLANO nunca é pré-selecionado (clique explícito).
//  3. Número grande = TOTAL pago uma vez no Pix; "equivale a R$ X/dia" é
//     secundário e aparece em TODOS os períodos (ferramenta de comparação),
//     nunca retórica de "centavos por dia".
//  4. Economia do 60d em R$ ABSOLUTO (totais acima de 100), nunca só em %;
//     o 15d NÃO ganha selo de economia (não tem desconto) — rotulado
//     honestamente como "metade do preço, mesmos limites por dia".
//  5. Mesmos atributos, na mesma ordem, nos 3 cards.
//  6. Validade como DATA concreta ("se ativado hoje, até DD/MM"), contada da
//     ativação — a contagem nunca começa na compra.
function _plDiasPadrao(d){
  const dias=(d?.precos||[]).map(p=>p.dias);
  return dias.includes(30)?30:(dias.sort((a,b)=>a-b)[0]||30);
}
function _plPorDia(total,dias){return dias>0?total/dias:0;}
// Quem JÁ tem plano ativo na dimensão comprada não "começa do zero": o
// servidor (addManualVipDays/addAutoVipDays) EMPILHA os dias novos em cima do
// vencimento atual. A data prometida aqui tem que partir desse vencimento,
// senão a tela promete MENOS do que a pessoa vai receber (achado da revisão).
function _plBaseExp(pl){
  const v=(typeof U!=='undefined'&&U&&U.vip)||{},now=Date.now();
  const lim=(window._planosData?.limites||{})[pl]||{};
  const clocks=[];
  if(lim.manual>0&&v.manualExpires>now)clocks.push(v.manualExpires);
  if(lim.auto>0&&v.autoExpires>now)clocks.push(v.autoExpires);
  return clocks.length?Math.max(...clocks):0;
}
function _plAteData(dias,pl){return new Date((_plBaseExp(pl)||Date.now())+dias*86400000).toLocaleDateString('pt-BR');}
function _plValidadeTxt(dias,pl){
  if(_plBaseExp(pl)>Date.now())return `vale ${dias} dias somados ao seu plano atual — se confirmado hoje, até ${_plAteData(dias,pl)}`;
  return `vale ${dias} dias corridos a partir da ativação — se ativado hoje, até ${_plAteData(dias,pl)}`;
}
// Mediana REAL das últimas confirmações (de /api/planos) em texto curto, ou
// '' quando ainda não há histórico suficiente — nunca um "24h" inventado.
function _plMedianaTxt(){
  const med=window._planosData?.medianaAprovacaoHoras;
  if(typeof med!=='number'||med<=0)return '';
  return med<1?('~'+Math.max(1,Math.round(med*60))+' min'):('~'+String(med).replace('.',',')+'h');
}
function _renderPlanosUI(d){
  const box=g('#plan-select'); if(!box||!d)return;
  const porPlano={};
  (d.precos||[]).forEach(p=>{(porPlano[p.plano]=porPlano[p.plano]||[]).push(p);});
  const periodos=[...new Set((d.precos||[]).map(p=>p.dias))].sort((a,b)=>a-b);
  if(!window._diasEscolhido||!periodos.includes(window._diasEscolhido))window._diasEscolhido=_plDiasPadrao(d);
  const sel=window._planoEscolhido, dias=window._diasEscolhido;
  const hintPorDias={
    15:'15 dias: metade do tempo, metade do preço — mesmo valor por dia do 30 dias, com os MESMOS limites. Bom pra começar com menos.',
    30:'30 dias: o período de referência — preço cheio, limites cheios.',
    60:'60 dias: o menor preço por dia — sai mais barato do que 2 planos de 30 dias.',
  };
  const seletor=`<div style="font-size:12.5px;font-weight:800;margin-bottom:6px" id="pl-periodo-lbl">1. Por quanto tempo?</div>
    <div class="pl-periodo" role="radiogroup" aria-labelledby="pl-periodo-lbl" onkeydown="_plPeriodoKey(event)">
      ${periodos.map(p=>{
        const on=p===dias;
        const sub=p===60?'menor preço/dia':p===15?'pra começar':'referência';
        return `<button type="button" role="radio" aria-checked="${on?'true':'false'}" tabindex="${on?0:-1}" class="pl-seg" data-dias="${p}" onclick="selectPeriodo(${p})">${on?'✓ ':''}${p===365?'1 ano':p+' dias'}<small>${sub}</small></button>`;
      }).join('')}
    </div>
    <div style="font-size:11.5px;color:var(--t3);margin:6px 2px 12px;line-height:1.5" aria-live="polite">${esc(hintPorDias[dias]||'')}</div>
    <div style="font-size:12.5px;font-weight:800;margin-bottom:8px">2. Qual plano?</div>`;
  const cards=['vip','vipro','doublepro'].map(pl=>{
    const lim=(d.limites||{})[pl]||{};
    const combo=(porPlano[pl]||[]).find(c=>c.dias===dias);
    if(!combo)return '';
    const base30=(porPlano[pl]||[]).find(c=>c.dias===30);
    const total=combo.valorTotal;
    // 💰 economia só quando o período é MAIOR que 30d e sai mais barato que
    // N × 30d — em R$, nunca só em %. O 15d nunca ganha selo (não tem desconto).
    const economia=(dias>30&&base30)?Math.round(base30.valorTotal*(dias/30)-total):0;
    const isSel=sel===pl, isReco=pl===PLANO_RECOMENDADO;
    const borderCor=isSel?'var(--blue)':isReco?'#f59e0b':'var(--border2)';
    const linha=(ico,txt)=>`<div class="pl-linha"><span>${ico}</span><span>${txt}</span></div>`;
    const nome=esc(PLAN_NAMES[pl]);
    return `<div style="position:relative;background:${isReco?'linear-gradient(180deg,rgba(245,158,11,.08),var(--surface) 60%)':'var(--surface)'};border:2px solid ${borderCor};border-radius:var(--rl);padding:${isReco?'20px 14px 14px':'14px'};margin-bottom:12px;${isSel?'box-shadow:0 0 0 3px rgba(37,99,235,.14)':isReco?'box-shadow:0 0 0 3px rgba(245,158,11,.14)':''}">
      ${isReco?'<div style="position:absolute;top:-11px;left:50%;transform:translateX(-50%);background:linear-gradient(135deg,#f59e0b,#ea580c);color:#fff;font-size:10.5px;font-weight:800;border-radius:20px;padding:4px 14px;white-space:nowrap;box-shadow:0 3px 8px rgba(245,158,11,.4)">🔥 MAIS POPULAR</div>':''}
      <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;margin-bottom:8px">
        <div>
          <div style="font-size:15px;font-weight:800">${nome}</div>
          <div style="font-size:11.5px;color:var(--t3);margin-top:2px">${_plBaseExp(pl)>Date.now()?`Vale ${dias} dias somados ao seu plano atual — até ${_plAteData(dias,pl)}`:`Vale ${dias} dias — até ${_plAteData(dias,pl)} se confirmado hoje`}</div>
          <div style="font-size:11px;color:var(--t3);margin-top:1px">pagamento único via Pix · sem renovação</div>
        </div>
        <div style="text-align:right;flex-shrink:0">
          ${combo.promo?`<div style="font-size:12px;color:var(--t3);text-decoration:line-through">R$ ${brl(combo.valorTabela)}</div><div style="display:inline-block;background:#dc2626;color:#fff;font-size:10px;font-weight:800;border-radius:99px;padding:2px 8px;margin-bottom:3px">PROMOÇÃO ${Math.round((1-total/combo.valorTabela)*100)}% OFF</div>`:''}
          <div style="font-size:22px;font-weight:900;color:var(--green);line-height:1">R$ ${brl(total)}</div>
          <div style="font-size:10.5px;color:var(--t3);margin-top:3px">equivale a R$ ${brl(_plPorDia(total,dias))}/dia</div>
          <div style="font-size:10.5px;font-weight:800;color:var(--green);margin-top:3px;min-height:14px">${economia>0?`💰 Economize R$ ${brl(economia)} vs. ${Math.round(dias/30)}× 30 dias`:''}</div>
        </div>
      </div>
      <div style="margin-bottom:4px">
        ${linha('✋',lim.manual?`<b>${lim.manual}</b> candidaturas manuais por dia`:'Sem candidaturas manuais')}
        ${linha('🤖',lim.auto?`<b>${lim.auto}</b> candidaturas automáticas por dia (o robô envia sozinho)`:'Sem envio automático')}
        ${linha('📧',esc(pl==='doublepro'?t('plan_emails_2'):t('plan_emails_1')))}
      </div>
      <button type="button" class="btn ${isSel?'btn-primary':'btn-secondary'} pl-card-cta" aria-pressed="${isSel?'true':'false'}" onclick="selectPlanoDias('${pl}',${dias})">${isSel?'✓ Escolhido — '+nome+' · '+dias+' dias':'Escolher '+nome+' · '+dias+' dias'}</button>
    </div>`;
  }).join('');
  box.innerHTML=seletor+cards;
}
// Seletor de período: troca o período dos 3 cards de uma vez e MANTÉM o plano
// já escolhido (a pessoa não precisa clicar no card de novo).
function selectPeriodo(dias){
  window._diasEscolhido=dias;
  if(window._planosData)_renderPlanosUI(window._planosData);
  _planStep1Sync();
  try{g(`.pl-seg[data-dias="${dias}"]`)?.focus();}catch(e){}
}
// Teclado no grupo de rádio (padrão WAI-ARIA radiogroup): ← → ↑ ↓ mudam o
// período; Home/End vão pro primeiro/último.
function _plPeriodoKey(ev){
  const segs=[...document.querySelectorAll('.pl-seg')];if(!segs.length)return;
  const i=segs.findIndex(b=>b.getAttribute('aria-checked')==='true');
  let j=null;
  if(ev.key==='ArrowRight'||ev.key==='ArrowDown')j=(i+1)%segs.length;
  else if(ev.key==='ArrowLeft'||ev.key==='ArrowUp')j=(i-1+segs.length)%segs.length;
  else if(ev.key==='Home')j=0;else if(ev.key==='End')j=segs.length-1;
  if(j===null)return;
  ev.preventDefault();
  selectPeriodo(parseInt(segs[j].dataset.dias,10));
}

// Escolha de plano (no período atual) — marca a seleção, atualiza o resumo
// de preço (#plan-calc) e sincroniza o botão de continuar (gated pelo
// consentimento também).
function selectPlanoDias(plano,dias){
  window._planoEscolhido=plano;
  window._diasEscolhido=dias;
  if(window._planosData)_renderPlanosUI(window._planosData);
  _planStep1Sync();
}
// "Confira sua escolha" (padrão check-answers do GOV.UK / order review da
// Baymard): o que inclui por dia, período, validade em DATA e total — as
// MESMAS linhas reaparecem iguais no passo do Pix e na confirmação, pra
// ninguém pagar sem saber exatamente o que está levando.
// 🎓 Curso de inglês usa o MESMO checkout dos planos: as linhas de preço do curso ficam em window._cursoRows (nunca misturadas
// em _planosData.precos, que alimenta os cards do programa).
function _planRow(pl,dias){
  const c=(window._cursoRows||[]).find(p=>p.plano===pl&&p.dias===dias);
  return c||(window._planosData?.precos||[]).find(p=>p.plano===pl&&p.dias===dias);
}
function _ehCursoPl(pl){return String(pl||'').indexOf('curso_')===0;}
function _pdTxt(pl,dias){
  if(_ehCursoPl(pl))return pl==='curso_fundador'?'acesso por '+Math.max(1,Math.round(dias/360))+' anos':dias+' dias de acesso';
  return dias===365?'1 ano':dias+' dias';
}
function _planResumoLinhas(pl,dias){
  if(_ehCursoPl(pl)){
    const rw=_planRow(pl,dias),tot=rw?rw.valorTotal:0;
    return {total:tot,linhas:[
      ['Produto',PLAN_NAMES[pl]||pl],
      ['Inclui','Todos os módulos · tutora de IA por texto e voz · teste de nível'],
      ['Acesso',_pdTxt(pl,dias)+' a partir da confirmação do comprovante'],
      ['Validade',pl==='curso_fundador'?'Pagamento único — vaga de Aluno Fundador garantida enquanto houver vagas':'Soma ao seu acesso atual, se você já tiver'],
      ['Total','R$ '+brl(tot)+' · pagamento único via Pix, sem renovação'],
    ]};
  }
  const d=window._planosData||{};
  const lim=(d.limites||{})[pl]||{};
  const row=_planRow(pl,dias);
  const total=row?row.valorTotal:0;
  const inclui=[lim.manual?`${lim.manual} manuais/dia`:null,lim.auto?`${lim.auto} automáticas/dia`:null].filter(Boolean).join(' + ')||'—';
  return {total,linhas:[
    ['Plano',PLAN_NAMES[pl]||pl],
    ['Inclui',inclui+(pl==='doublepro'?' · 2 contas Gmail':'')],
    ['Período',`${dias} dias`],
    ['Validade',_plValidadeTxt(dias,pl)],
    ['Total',`R$ ${brl(total)} · pagamento único via Pix, sem renovação`],
  ]};
}
// Linhas [chave, valor] do resumo em HTML — cada célula passa por esc()
// (registrada em SAFE_FNS do check-xss-guard.js). Fonte única pros 3 lugares
// (passo 1, passo do Pix e confirmação).
function _planResumoLinhasHTML(linhas){
  return (linhas||[]).map(([k,v])=>`<div style="display:flex;gap:10px;justify-content:space-between"><span style="color:var(--t3);flex-shrink:0">${esc(k)}</span><span style="text-align:right;color:var(--text)">${esc(v)}</span></div>`).join('');
}
function _updatePlanCalcResumo(){
  const cDesc=g('#calc-desc'),cTotal=g('#calc-total'),cDet=g('#calc-detalhe');
  const pl=window._planoEscolhido,dias=window._diasEscolhido;
  if(!pl||!dias){ if(cDesc)cDesc.textContent=t('plan_calc_empty'); if(cTotal)cTotal.textContent='—'; if(cDet){cDet.style.display='none';cDet.innerHTML='';} return; }
  const r=_planResumoLinhas(pl,dias);
  if(cDesc)cDesc.textContent=`${PLAN_NAMES[pl]||pl} · ${_pdTxt(pl,dias)}`;
  if(cTotal)cTotal.textContent='R$ '+brl(r.total);
  if(cDet){
    cDet.innerHTML=`<div style="font-weight:800;color:var(--text);margin-bottom:4px">✅ Confira sua escolha</div>${_planResumoLinhasHTML(r.linhas)}`;
    cDet.style.display='block';
  }
}
// Clickwrap (achado de pesquisa de UX — gesto duplo: marcar + clicar é o
// padrão juridicamente mais defensável): o botão de continuar do Passo 1
// só libera com plano+período escolhidos E o checkbox de consentimento
// marcado. Nunca pré-marcado, nunca destravado por atalho.
function _planStep1Sync(){
  _updatePlanCalcResumo();
  const btn=g('#plan-step1-continue-btn');
  if(btn){
    const pl=window._planoEscolhido,dias=window._diasEscolhido;
    const escolhido=!!(pl&&dias);
    const ok=escolhido&&!!g('#plan-consent-check')?.checked;
    btn.disabled=!ok;
    // v962: botão com VERBO + VALOR (pesquisa: nunca um "Continuar" genérico
    // no passo que compromete o pagamento; leitor de tela não depende do
    // contexto visual pra saber quanto vai pagar).
    if(escolhido){
      const row=_planRow(pl,dias);
      btn.innerHTML=`Ir para o Pix — R$ ${brl(row?row.valorTotal:0)} <i class="ti ti-arrow-right"></i>`;
    }else{
      btn.innerHTML=`Escolha um plano pra continuar <i class="ti ti-arrow-right"></i>`;
    }
  }
}

// ── v185 LOTE 3: dados de contato do passo 2 ────────────────────────────
// O cadastro (v175) JÁ obriga nome, WhatsApp, cidade e estado — pedir tudo
// de novo no meio da compra era digitação à toa (e a cidade nem vinha
// preenchida). Com os 4 dados na conta, o passo 2 vira CONFIRMAÇÃO em
// leitura, com link pra corrigir no Perfil. Conta legada (sem cidade ou sem
// estado) cai no formulário editável — já pré-preenchido com o que existe.
// Nunca travar a compra de quem se cadastrou antes do campo existir.
function _planDadosDaConta(){
  return {
    nome:(U.name||CFG.name||'').trim(),
    wpp:(U.whatsapp||CFG.whatsapp||U.phone||CFG.phone||'').trim(),
    cidade:(CFG.city||'').trim(),
    estado:(CFG.estado||'').trim(),
  };
}
function _planPrepararDados(){
  const dd=_planDadosDaConta();
  const completo=!!(dd.nome&&dd.wpp&&dd.cidade&&dd.estado);
  const boxR=g('#plan-dados-resumo'), boxF=g('#plan-dados-form');
  if(boxR)boxR.style.display=completo?'block':'none';
  if(boxF)boxF.style.display=completo?'none':'flex';
  if(completo){
    const linhas=g('#plan-dados-linhas');
    if(linhas)linhas.innerHTML=[
      [t('pd_nome'),dd.nome],[t('pd_wpp'),dd.wpp],[t('pd_cidade'),dd.cidade+' · '+dd.estado],
    ].map(([k,v])=>`<div style="display:flex;justify-content:space-between;gap:10px"><span style="color:var(--t3)">${esc(k)}</span><strong style="text-align:right">${esc(v)}</strong></div>`).join('');
  }else{
    const set=(id,v)=>{const e=g(id);if(e&&!e.value)e.value=v||'';};
    set('#plan-form-name',dd.nome);set('#plan-form-wpp',dd.wpp);
    set('#plan-form-city',dd.cidade);set('#plan-form-state',dd.estado);
  }
}
function planCorrigirNoPerfil(){
  sv('profile');
  toast(t('pd_toast'),'au',6000);
}

function goToPlanStep2() {
  const plano=window._planoEscolhido,dias=window._diasEscolhido;
  if(!plano||!dias){ toast(t('consent_choose_plan'),'r'); return; }
  if(!g('#plan-consent-check')?.checked){ toast(t('consent_required_msg'),'r'); return; }

  const row=_planRow(plano,dias);
  const total=row?row.valorTotal:0;
  gaEvent('checkout_step2',{plan:plano,dias,value:total,currency:'BRL'});

  _planPrepararDados();

  const sc=g('#plan-summary-content');
  if(sc){
    // v962: o resumo repete as MESMAS linhas do "Confira sua escolha" do
    // passo 1 (inclui/período/validade) + link "Alterar" que volta só pro
    // passo 1, sem recomeçar nada (Baymard: 68% dos sites mandam pro começo).
    const _r2=_planResumoLinhas(plano,dias);
    sc.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;font-size:14px">
    <div><strong>${esc(PLAN_NAMES[plano]||plano)}</strong> · ${esc(_pdTxt(plano,dias))}</div>
    <div style="font-weight:800;color:var(--green);font-size:18px">R$ ${brl(total)}</div>
  </div>
  <div style="font-size:12px;color:var(--t2);line-height:1.65;margin-top:6px">${_planResumoLinhasHTML(_r2.linhas.slice(1,4))}</div>
  <div style="font-size:11px;color:var(--t3);margin-top:6px">Pagamento único, sem renovação automática. O valor exato é sempre conferido pelo servidor — este é o preço oficial da tabela. <span onclick="goToPlanStep1()" style="color:var(--blue);font-weight:700;cursor:pointer;text-decoration:underline">Alterar plano ou período</span></div>`;
  }

  // Pagamento único — Pix pro PicPay do Andrio (v43), agora pagamento direto.
  const payEl=g('#plan-payment-links');
  if(payEl){
    const _quando=_ehCursoPl(plano)
      ?'O acesso ao curso é liberado assim que a equipe confirmar o comprovante'
      :_plBaseExp(plano)>Date.now()
      ?`Os ${Number(dias)} dias são somados ao seu plano atual (que vai até ${_plAteData(0,plano)}) assim que a equipe confirmar o comprovante`
      :`Os ${Number(dias)} dias começam quando a equipe confirmar seu comprovante`;
    payEl.innerHTML=`<div style="background:linear-gradient(135deg,rgba(16,185,129,.1),rgba(5,150,105,.06));border:1.5px solid rgba(16,185,129,.35);border-radius:12px;padding:14px">
      <div style="font-size:13px;font-weight:800;color:var(--green);margin-bottom:10px;display:flex;align-items:center;gap:6px">
        📱 Pagar via Pix (PicPay) — ${esc(PLAN_NAMES[plano]||plano)} · ${esc(_pdTxt(plano,dias))}
      </div>
      <div style="font-size:12px;color:var(--text);background:var(--sf2);border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin-bottom:10px;line-height:1.55">
        <div>Você vai pagar agora: <b>R$ ${brl(total)}</b> · ${esc(PLAN_NAMES[plano]||plano)} · ${esc(_pdTxt(plano,dias))} · pagamento único, sem renovação.</div>
        <div style="color:var(--t2);margin-top:3px">${esc(_quando)}${_plMedianaTxt()?` (hoje a conferência leva ${esc(_plMedianaTxt())})`:''} e não pausam. Não garante emprego nem visto.</div>
      </div>
      <div style="background:rgba(0,0,0,.2);border-radius:8px;padding:10px;margin-bottom:10px">
        <div style="font-size:11px;color:var(--t3);margin-bottom:4px">Chave Pix (telefone) — PicPay:</div>
        <div style="font-size:16px;font-weight:800;color:var(--green);letter-spacing:.5px;word-break:break-all">${esc(PIX_KEY)}</div>
        <div style="font-size:11px;color:var(--t3);margin-top:4px">Titular: <strong style="color:var(--text)">${esc(PIX_NAME)}</strong></div>
        <div style="font-size:11px;color:var(--amber);margin-top:3px;font-weight:700">Se aparecer outro nome no seu banco, não pague.</div>
      </div>
      <button class="btn btn-success w100" onclick="navigator.clipboard.writeText('${esc(PIX_KEY)}');toast('Chave Pix copiada ✓','g')" style="margin-bottom:10px;font-size:14px;padding:12px">
        <i class="ti ti-copy"></i> Copiar chave Pix
      </button>
      <div style="background:rgba(16,185,129,.12);border-radius:8px;padding:10px;text-align:center">
        <div style="font-size:20px;font-weight:800;color:var(--green)">R$ ${brl(total)}</div>
        <div style="font-size:11px;color:var(--t3);margin-top:2px">${esc(PLAN_NAMES[plano]||plano)} · ${esc(_pdTxt(plano,dias))}</div>
      </div>
      <div style="font-size:11px;color:var(--t3);margin-top:8px;text-align:center">
        Pague por QUALQUER banco ou pelo app do PicPay usando a chave acima. Depois envie o comprovante abaixo — seu pedido é analisado assim que o comprovante chegar.
      </div>
    </div>`;
  }

  g('#plan-step-1').style.display = 'none';
  g('#plan-step-2').style.display = 'block';
  {const _tb=g('#plan-tabs'),_cp=g('#plan-curso-pane');if(_tb)_tb.style.display='none';if(_cp)_cp.style.display='none';}
  const _roi=g('#plan-roi-calc'); if(_roi)_roi.style.display = 'none';
  // Trava a data de pagamento em até hoje (não dá pra escolher data futura)
  try { const _pe = g('#plan-form-pago-em'); if(_pe){ _pe.max = new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10); } } catch(e){}
  window.scrollTo(0, 0);
}

function goToPlanStep1() {
  g('#plan-step-2').style.display = 'none';
  if(_ehCursoPl(window._planoEscolhido)){window._planoEscolhido=null;}
  {const _tb=g('#plan-tabs');if(_tb)_tb.style.display='';}
  if(typeof planTabSet==='function')planTabSet(window._planTabAtual||'prog'); else g('#plan-step-1').style.display = 'block';
  const _roi=g('#plan-roi-calc'); if(_roi)_roi.style.display = '';
}

// 💼 MC5-P1 item 9: comprovante de IMAGEM é RE-ENCODADO no aparelho (canvas
// → JPEG ~1600px) antes de subir — mata HEIC de iPhone (que o robô de
// leitura não entende), derruba fotos de 5MB pra ~200KB e padroniza o mime.
// PDF passa direto (o robô agora lê PDF também). Qualquer falha = arquivo
// cru como sempre foi (fail-open, nunca trava o envio do pedido).
function _compComprovante(file){
  return new Promise((resolve)=>{
    try{
      if(!file.type||!file.type.startsWith('image/'))return resolve(null);
      const rd=new FileReader();
      rd.onload=()=>{const im=new Image();
        im.onload=()=>{try{
          const MAX=1600;let w=im.width,h=im.height;
          if(w>MAX||h>MAX){const k=Math.min(MAX/w,MAX/h);w=Math.round(w*k);h=Math.round(h*k);}
          const cv=document.createElement('canvas');cv.width=w;cv.height=h;
          cv.getContext('2d').drawImage(im,0,0,w,h);
          const out=cv.toDataURL('image/jpeg',0.82);
          resolve(out&&out.length>100?out:null);
        }catch(e){resolve(null);}};
        im.onerror=()=>resolve(null);
        im.src=rd.result;};
      rd.onerror=()=>resolve(null);
      rd.readAsDataURL(file);
    }catch(e){resolve(null);}
  });
}
async function handleComprovante(ev) {
  const file = ev.target.files[0];
  if(!file) return;
  const _ehImg=(file.type||'').startsWith('image/');
  // imagem grande ainda passa (a compressão resolve); PDF mantém o teto de 5MB
  if(file.size > (_ehImg?15:5) * 1024 * 1024) { toast('Arquivo muito grande (máx ' + (_ehImg?'15':'5') + 'MB)', 'r'); return; }
  const _comp = _ehImg ? await _compComprovante(file) : null;
  if(!_comp && file.size > 5 * 1024 * 1024) { toast('Arquivo muito grande (máx 5MB)', 'r'); return; }
  const _aplica = (dataUrl, mime, kb) => {
    _planComp64 = dataUrl.split(',')[1]; // só o base64
    _planCompType = mime;
    const img = g('#comp-img-preview');
    const preview = g('#comp-preview');
    const ph = g('#comp-placeholder');
    if(img && _ehImg) {
      img.src = dataUrl;
      img.alt = 'Pré-visualização do comprovante selecionado: ' + file.name; // 🦯 achado de auditoria — alt vazio fixo escondia o único jeito de confirmar visualmente o arquivo certo; .alt é propriedade DOM, não innerHTML — nunca passar por esc() aqui
      if(preview) preview.style.display = 'block';
      if(ph) ph.style.display = 'none';
    } else {
      if(ph) ph.innerHTML = '<i class="ti ti-file-check" style="font-size:32px;color:var(--green);display:block;margin-bottom:8px"></i><div style="font-size:13px;font-weight:700;color:var(--green)">Comprovante PDF selecionado</div><div style="font-size:11px;color:var(--t3)">' + esc(file.name) + '</div>';
    }
    const cs = g('#comp-status');
    if(cs) { cs.style.display = 'block'; cs.innerHTML = '<div style="font-size:12px;color:var(--green);font-weight:700">✅ ' + esc(file.name) + ' (' + kb.toFixed(0) + ' KB)</div>'; }
    const dropArea = g('#comp-drop-area');
    if(dropArea) dropArea.style.borderColor = 'var(--green)';
  };
  if(_comp) { _aplica(_comp, 'image/jpeg', (_comp.length*0.75)/1024); return; }
  const reader = new FileReader();
  reader.onload = e => _aplica(e.target.result, file.type || 'image/jpeg', file.size/1024);
  reader.readAsDataURL(file);
}

// ── ⚡ v185 LOTE 3: a ativação provisória precisa APARECER ───────────────
// Comprovante que confere libera o plano NA HORA no servidor (decisão do
// dono, 21/07) — mas a tela nunca re-consultava o /api/status, então quem
// acabou de comprar clicava em "Ir para Envio Automático" e batia no cadeado
// "Plano necessário". Só um F5 resolvia. Aqui o front confere 3 vezes (5s,
// 15s, 40s) e PARA — nada de setInterval permanente (Render Free, banda e
// CPU). Falha de rede é silenciosa: o texto honesto de "um admin confirma"
// continua valendo. E NUNCA prometemos o provisório de antemão: sem
// GEMINI_API_KEY configurada ele simplesmente não acontece, e prometer o que
// pode não vir é pior que não prometer nada.
function _vigiarAtivacaoProvisoria(planoLabel,diasPagos){
  const tentativas=[5000,15000,40000];
  const tenta=(i)=>{
    if(i>=tentativas.length)return;
    setTimeout(async()=>{
      try{
        const r=await fetch('/api/status',{credentials:'include'});
        const d=await r.json();
        if(d&&d.connected){
          applyStatus(d);
          if(!d.needsPlan){
            const dTitle=g('#plan-done-title'), dMsg=g('#plan-done-msg');
            if(dTitle)dTitle.textContent='⚡ Plano liberado na hora!';
            // v962 (achado da revisão): "isso não muda nada pra você" era
            // impreciso — a liberação é PROVISÓRIA; os dias pagos passam a
            // contar quando a equipe confirmar (é nesse momento que o
            // servidor zera o provisório e credita o período comprado).
            const _dp=parseInt(diasPagos,10)>0?(' Quando ela confirmar, seus <strong>'+parseInt(diasPagos,10)+' dias</strong> pagos começam a contar.'):'';
            if(dMsg)dMsg.innerHTML='O robô conferiu seu comprovante e já liberou o <strong>'+esc(planoLabel)+'</strong> provisoriamente — pode começar a enviar agora mesmo.<br>A confirmação final da equipe continua na fila.'+_dp+'<br><strong>Para dúvidas, entre em contato:</strong>';
            // 📧 v964: quem acabou de pagar precisa do Gmail conectado pra enviar —
            // o botão fica NA PRÓPRIA tela de confirmação, sem a pessoa procurar.
            if(dMsg&&!U.gmailConnected)dMsg.innerHTML+='<div style="margin-top:14px"><button type="button" class="btn btn-primary w100" style="justify-content:center;min-height:56px;font-size:16px;font-weight:900;border-radius:14px;background:linear-gradient(135deg,#f59e0b,#ea580c);border:none" onclick="connectGmailForSending(\'home\')"><i class="ti ti-brand-google" style="font-size:20px"></i> '+esc(gmailPromptTexts().btn)+' <i class="ti ti-arrow-right"></i></button><div style="font-size:12px;color:var(--t2);margin-top:7px;text-align:center;line-height:1.5">'+esc(t('gm_steps'))+'</div></div>';
            toast(U.gmailConnected?'⚡ Plano liberado — já pode enviar!':t('gm_toast_ativo'),'g',9000);
            try{renderHome();}catch(e){}
            return; // acabou: não precisa das próximas conferidas
          }
        }
      }catch(e){}
      tenta(i+1);
    },tentativas[i]);
  };
  tenta(0);
}

async function submitPlanOrder() {
  // v170: envia pedido de PLANO DIRETO (tipo:'plano') — o servidor
  // recalcula o preço oficial (plano+dias) e IGNORA qualquer valor mandado
  // pelo cliente. consentimento:true só vai se o checkbox estiver marcado
  // — sem isso o front nem tenta a chamada (o backend também recusa, 400).
  const plano=window._planoEscolhido, dias=window._diasEscolhido;
  // v185 LOTE 3: com os dados completos na conta, o passo 2 é só confirmação
  // (formulário escondido) — o pedido usa o que já está cadastrado. Conta
  // legada sem cidade/estado segue pelo formulário editável.
  const _dadosConta=_planDadosDaConta();
  const _usaResumo=g('#plan-dados-form')?.style.display==='none';
  const name = _usaResumo ? _dadosConta.nome : (g('#plan-form-name')?.value.trim() || '');
  const wpp = _usaResumo ? _dadosConta.wpp : (g('#plan-form-wpp')?.value.trim() || '');
  const city = _usaResumo ? _dadosConta.cidade : (g('#plan-form-city')?.value.trim() || '');
  const state = _usaResumo ? _dadosConta.estado : (g('#plan-form-state')?.value.trim() || '');
  const nota = g('#plan-form-nota')?.value.trim() || '';
  const statusEl = g('#plan-submit-status');
  const btn = g('#plan-submit-btn');

  if(!plano||!dias) { toast('Volte e escolha o plano e o período', 'r'); return; }
  if(!g('#plan-consent-check')?.checked) { toast(t('consent_required_msg'), 'r'); return; }
  if(!name) { toast('Preencha seu nome', 'r'); return; }
  if(!wpp) { toast('Preencha o WhatsApp', 'r'); return; }
  if(!city) { toast('Preencha a cidade', 'r'); return; }
  if(!_planComp64) { toast('Adicione o comprovante do pagamento', 'r'); g('#comp-drop-area').style.borderColor = 'var(--red)'; return; }

  const pagoEmVal = g('#plan-form-pago-em')?.value;
  if(!pagoEmVal) { toast('Informe a data em que você pagou (a mesma do comprovante)', 'r'); g('#plan-form-pago-em')?.focus(); return; }
  const pagoEmTs = new Date(pagoEmVal + 'T12:00:00').getTime();
  if(isNaN(pagoEmTs)) { toast('Data inválida', 'r'); return; }
  if(pagoEmTs > Date.now() + 86400000) { toast('A data não pode ser no futuro', 'r'); return; }

  const row=_planRow(plano,dias);
  const total = row?row.valorTotal:0;

  if(btn) { btn.disabled = true; btn.innerHTML = '<span class="spin spin-sm"></span> Enviando...'; }
  if(statusEl) { statusEl.style.display = 'block'; statusEl.innerHTML = '<div style="font-size:12px;color:var(--t3)">Enviando pedido...</div>'; }

  try {
    // v240c: sobe o comprovante primeiro (streamado) e manda só o token —
    // se o upload falhar, nem tenta criar o pedido (mensagem clara, botão
    // volta a ficar clicável, nada fica pela metade).
    let comprovanteToken;
    try{ comprovanteToken = await _stageComprovante(); }
    catch(eUp){
      if(statusEl) statusEl.innerHTML = '<div style="font-size:12px;color:var(--red)">Erro ao enviar o comprovante: ' + esc(eUp.message) + '</div>';
      if(btn) { btn.disabled = false; btn.innerHTML = '<i class="ti ti-send"></i> Enviar pedido'; }
      return;
    }
    const r = await fetch('/api/pedido', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tipo: 'plano', plano, dias, consentimento: true, userName: name, userWhatsapp: wpp, userCity: city, userState: state, nota, comprovanteToken, comprovanteType: _planCompType, pagoEm: pagoEmTs }),
    });
    const d = await r.json();
    if(d.ok) {
      g('#plan-step-2').style.display = 'none';
      g('#plan-step-done').style.display = 'block';
      const _roi2=g('#plan-roi-calc'); if(_roi2)_roi2.style.display = 'none';
      const dTitle = g('#plan-done-title'), dMsg = g('#plan-done-msg');
      if(d.duplicado) {
        if(dTitle) dTitle.textContent = 'Você já tem um pedido!';
        if(dMsg) dMsg.innerHTML = esc(d.message || 'Você já tem um pedido em análise.') + '<br><strong>Para dúvidas, entre em contato:</strong>';
        toast('ℹ️ ' + (d.message || 'Você já tem um pedido em análise.'), 'au');
      } else {
        gaEvent('purchase_order_submitted',{plan:plano,dias,value:total,currency:'BRL'});
        if(dTitle) dTitle.textContent = 'Comprovante enviado! 🎉';
        // Promessa HONESTA de prazo: mediana REAL das últimas confirmações
        // (vinda de /api/planos), NUNCA um número fixo inventado tipo "24h".
        const med=window._planosData?.medianaAprovacaoHoras;
        const medTxt=(typeof med==="number"&&med>0)
          ?('normalmente em <strong>~'+(med<1?Math.max(1,Math.round(med*60))+' minutos':String(med).replace('.',',')+'h')+'</strong>')
          :'assim que possível';
        // v962: tela de confirmação no padrão GOV.UK ("o que aconteceu" em
        // painel + código do pedido + "o que acontece agora"), visualmente
        // diferente da revisão — Baymard: 11,6% confundem revisão com
        // confirmação quando as duas se parecem. "Comprovante enviado" NUNCA
        // é "plano ativo": os 3 passos dizem quem confere, por quanto tempo
        // vale e onde acompanhar.
        const _cod=d.pedidoId?('#'+String(d.pedidoId).slice(-8).toUpperCase()):'';
        const _rd=_planResumoLinhas(plano,dias);
        if(dMsg) dMsg.innerHTML = '<div style="background:var(--greenl);border:1.5px solid var(--greenb);border-radius:12px;padding:12px 14px;margin-bottom:12px;text-align:left">'
          +'<div style="font-size:12px;color:var(--t3)">Pedido '+esc(_cod)+'</div>'
          +'<div style="font-size:15px;font-weight:800;margin:2px 0 6px">'+esc(PLAN_NAMES[plano]||plano)+' · '+esc(_pdTxt(plano,dias))+' · R$ '+brl(total)+'</div>'
          +'<div style="font-size:12px;color:var(--t2);line-height:1.6">'+_rd.linhas.slice(1,2).map(([k,v])=>esc(k)+': '+esc(v)).join('')+'</div>'
          +'</div>'
          +'<div style="text-align:left;font-size:13px;line-height:1.7"><strong>O que acontece agora</strong><br>'
          +(_ehCursoPl(plano)
            ?'1. Nossa equipe confere o comprovante — '+medTxt+'.<br>'
              +'2. Confirmado, o acesso ao <strong>'+esc(PLAN_NAMES[plano]||plano)+'</strong> é liberado na aba 🎓 Inglês Para a Vida, na mesma conta.<br>'
              +'3. Acompanhe o status em 🧾 Meus pedidos. Sem renovação automática.</div>'
            :'1. Nossa equipe confere o comprovante — '+medTxt+'. Se o robô conseguir conferir na hora, você já pode enviar <em>provisoriamente</em> enquanto a equipe confirma.<br>'
              +'2. Confirmado, seu <strong>'+esc(PLAN_NAMES[plano]||plano)+'</strong> vale por <strong>'+dias+' dias</strong> contados a partir da confirmação (não da compra). Sem renovação automática.<br>'
              +'3. Acompanhe o status em 🧾 Meus pedidos.<br>'
              +'4. '+esc(t('gm_done_4'))+'</div>')
          +'<br><strong>Para dúvidas, entre em contato:</strong>';
        toast('✅ Pedido enviado! Aguarde a confirmação.', 'g');
        if(!_ehCursoPl(plano))_vigiarAtivacaoProvisoria(PLAN_NAMES[plano]||plano,dias);
      }
      _pendingOrderCache=undefined;
      _mpLoaded=false;

    } else {
      if(statusEl) statusEl.innerHTML = '<div style="font-size:12px;color:var(--red)">Erro: ' + esc(d.error||'?') + '</div>';
      if(btn) { btn.disabled = false; btn.innerHTML = '<i class="ti ti-send"></i> Enviar pedido'; }
    }
  } catch(e) {
    if(statusEl) statusEl.innerHTML = '<div style="font-size:12px;color:var(--red)">Erro: ' + esc(e.message) + '</div>';
    if(btn) { btn.disabled = false; btn.innerHTML = '<i class="ti ti-send"></i> Enviar pedido'; }
  }
}

// ── 🧾 MEUS PAGAMENTOS (v32) — histórico do cliente DENTRO de Planos ────────
// Espelho da Conferência do admin, do lado do cliente: cada pedido com status
// honesto. Mata o "paguei, cadê?" no WhatsApp. /api/pedidos já devolve só os
// pedidos do próprio usuário (sem a imagem do comprovante — lista leve).
let _mpLoaded=false;
async function toggleMeusPagamentos(){
  const box=g("#meus-pagamentos");if(!box)return;
  if(box.style.display!=="none"){box.style.display="none";return;}
  box.style.display="block";
  if(!_mpLoaded)await loadMeusPagamentos();
}
async function loadMeusPagamentos(){
  const box=g("#meus-pagamentos");if(!box)return;
  box.innerHTML=`<div style="text-align:center;padding:14px"><span class="spin"></span></div>`;
  try{
    const r=await fetch("/api/pedidos",{credentials:"include"});
    const d=await r.json();
    const peds=(d.pedidos||[]).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
    _mpLoaded=true;
    // v170: renderer da ERA COMPRA DIRETA — status em vocabulário de pedido
    // de plano, mediana REAL de confirmação no lugar do "24h" fixo, motivo
    // do cancelamento visível e status do comprovante (com reenvio em 1
    // toque quando ilegível). Pedidos LEGADOS que ainda tenham tipo
    // "doacao" no banco (importados/antigos, de antes do v170) mostram só
    // o valor em R$, sem inventar conversão pra diamante — o crédito de
    // 💎 não existe mais.
    const _med=window._planosData?.medianaAprovacaoHoras;
    const _medTxt=(typeof _med==="number"&&_med>0)?(t('mp_media')+": ~"+(_med<1?Math.max(1,Math.round(_med*60))+"min":String(_med).replace(".",",")+"h")):t('mp_sub24');
    const stLbl=(p)=>{
      if(p.status==="pendente"&&p.autoAtivado)return["⚡ Liberado provisório","#d97706","rgba(245,158,11,.12)","Comprovante conferido pelo robô — plano já liberado; confirmação final da equipe pendente"];
      if(p.status==="pendente")return[t('mp_pend'),"#d97706","rgba(245,158,11,.12)",_medTxt];
      if(p.status==="pago")return[t('mp_pago'),"#2563eb","rgba(37,99,235,.1)",""];
      if(p.status==="ativo")return["✅ Ativo","#059669","rgba(16,185,129,.12)",p.ativadoEm?("✔ "+new Date(p.ativadoEm).toLocaleDateString("pt-BR")):""];
      if(p.status==="cancelado")return[t('mp_canc'),"#dc2626","rgba(239,68,68,.1)",p.motivoCancelamento?(t('mp_motivo')+": "+esc(p.motivoCancelamento)):t('mp_canc_sub')];
      return[esc(p.status||"?"),"var(--t3)","var(--sf2)",""];
    };
    if(!peds.length){
      box.innerHTML=`<div style="font-size:12px;color:var(--t3);text-align:center;padding:10px">Nenhum pedido por aqui ainda.</div>`;
      return;
    }
    box.innerHTML=peds.map(p=>{
      const[lbl,cor,bg,sub]=stLbl(p);
      const ehLegadoDoacao=p.tipo==="doacao"||p.plano==="doacao"; // legado pré-v170, sem conversão pra 💎
      const planLbl=ehLegadoDoacao
        ?"🧾 Pedido (legado)"
        :(esc(planNomePedido(p.plano))+" · "+(parseInt(p.dias,10)||"?")+"d");
      const dt=p.createdAt?new Date(p.createdAt).toLocaleDateString("pt-BR"):"–";
      const compLinha=(()=>{
        if(p.status!=="pendente")return "";
        const cs=p.comprovanteStatus;
        if(cs==="ilegivel"||cs==="sem")return `<div style="font-size:11px;color:#d97706;margin-top:4px">${esc(t('mp_ileg'))} <span style="text-decoration:underline;cursor:pointer;font-weight:700" onclick="mpReenviarComprovante('${esc(p.id)}')">${esc(t('mp_reenviar'))}</span></div>`;
        if(cs==="ok")return `<div style="font-size:11px;color:var(--green);margin-top:4px">${esc(t('mp_ok'))}</div>`;
        if(cs==="analise"||cs==="aguardando")return `<div style="font-size:11px;color:var(--t3);margin-top:4px">${esc(t('mp_analise'))}</div>`;
        return "";
      })();
      return`<div style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:10px 12px;margin-bottom:6px">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <div style="flex:1;min-width:120px">
            <div style="font-size:13px;font-weight:700">${planLbl}</div>
            <div style="font-size:11px;color:var(--t3)">${dt} · #${esc((p.id||"").slice(-8).toUpperCase())}</div>
          </div>
          <div style="font-size:14px;font-weight:800;color:var(--green)">R$ ${brl(p.valorTotal)}</div>
          <span style="font-size:10.5px;font-weight:800;color:${cor};background:${bg};border-radius:8px;padding:3px 8px">${lbl}</span>
        </div>
        ${sub?`<div style="font-size:11px;color:var(--t3);margin-top:4px">${sub}</div>`:""}
        ${compLinha}
      </div>`;
    }).join("");
  }catch(e){
    box.innerHTML=`<div style="font-size:12px;color:var(--red);text-align:center;padding:10px">Erro ao carregar. <span style="text-decoration:underline;cursor:pointer" onclick="loadMeusPagamentos()">Tentar de novo</span></div>`;
  }
}

// 💼 MC5-P2 item 5: reenviar comprovante de um pedido pendente — abre o
// seletor, comprime no aparelho (mesmo helper do envio) e SUBSTITUI no
// servidor (rota do dono do pedido; hash e leitura recalculados na hora).
function mpReenviarComprovante(pid){
  const inp=document.createElement('input');
  inp.type='file';inp.accept='image/*,application/pdf';
  inp.onchange=async()=>{
    const file=inp.files&&inp.files[0];if(!file)return;
    const _ehImg=(file.type||'').startsWith('image/');
    if(file.size>(_ehImg?15:5)*1024*1024){toast('Arquivo muito grande','r');return;}
    let b64=null,mime=file.type||'image/jpeg';
    const comp=_ehImg?await _compComprovante(file):null;
    if(comp){b64=comp.split(',')[1];mime='image/jpeg';}
    else{
      if(file.size>5*1024*1024){toast('Arquivo muito grande (máx 5MB)','r');return;}
      b64=await new Promise((res,rej)=>{const rd=new FileReader();rd.onload=()=>res(rd.result.split(',')[1]);rd.onerror=rej;rd.readAsDataURL(file);});
    }
    try{
      // v240c: mesmo streaming (token) do envio inicial — nunca o base64
      // inteiro dentro do JSON.
      const stageR=await fetch('/api/pedido/comprovante-stage',{method:'POST',credentials:'include',headers:{'Content-Type':mime},body:_b64ToBlob(b64,mime)});
      const stageD=await jsonSafe(stageR);
      if(!stageD.ok)throw new Error(stageD.error||'Falha ao enviar o comprovante.');
      const r=await fetch('/api/pedido/'+encodeURIComponent(pid)+'/comprovante',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({comprovanteToken:stageD.token,comprovanteType:mime})}).then(x=>x.json());
      if(!r.ok)throw new Error(r.error||'?');
      toast('📤 Comprovante atualizado — vamos reler agora','g');
      _mpLoaded=false;loadMeusPagamentos();
    }catch(e){toast('Erro: '+e.message,'r');}
  };
  inp.click();
}

// ════════════════════════════════════════════════════════════
//  WHATSAPP OBRIGATÓRIO
//  Verifica se o usuário tem WhatsApp cadastrado.
//  Se não tiver, exibe card que bloqueia gentilmente o app
//  até ele informar o número. Salva no servidor automaticamente.
// ════════════════════════════════════════════════════════════
function checkWppRequired(){
  // Só checar se usuário está conectado e não é admin
  if(!U.connected) return;
  if(U.isAdmin) return;
  // Não mostrar se os termos ainda não foram aceitos
  var termsOverlay = document.getElementById("terms-overlay");
  if(termsOverlay && termsOverlay.style.display === "flex") return;
  // 🚨 v177-FIX6: mesmo caso do checkShowCvPrompt — o gate por
  // "h2b_terms_session" (só gravado no cadastro) fazia o aviso obrigatório de
  // WhatsApp nunca aparecer em login nenhum. O terms-overlay já foi checado.
  // Verificar se já tem WhatsApp ou telefone
  const hasWpp = (U.whatsapp||'').trim().length > 5;
  const hasPhone = (U.phone||'').trim().length > 5;
  if(hasWpp || hasPhone){
    // Já tem número — garantir que o overlay não está aparecendo
    const ov = g('#wpp-required-overlay');
    if(ov) ov.style.display = 'none';
    return;
  }
  // Não tem número — mostrar o card
  const ov = g('#wpp-required-overlay');
  if(ov){
    ov.style.display = 'flex';
    setTimeout(()=>{ const inp = g('#wpp-required-input'); if(inp) inp.focus(); }, 300);
  }
}

async function wppRequiredSave(){
  const inp = g('#wpp-required-input');
  const errEl = g('#wpp-required-error');
  const btn = g('#wpp-required-btn');
  if(!inp) return;

  const raw = inp.value.trim();
  // 🚨 v237 (achado de auditoria — Baixa): era <8 — mesma régua frouxa do
  // cadastro (#ag-s-whats exige <10, "com DDD"). Alinhado com startAuto()
  // e o cadastro — os 3 lugares que validam WhatsApp agora concordam.
  const digits = raw.replace(/\D/g,'');
  if(digits.length < 10){
    if(errEl){ errEl.style.display='block'; errEl.textContent='Informe o WhatsApp com DDD, só números (ex.: 11999999999)'; }
    inp.style.borderColor = 'rgba(248,113,113,.6)';
    inp.focus();
    return;
  }
  if(errEl) errEl.style.display = 'none';
  if(btn){ btn.disabled=true; btn.innerHTML='<span>⏳</span> Salvando...'; }

  try{
    const r = await fetch('/api/settings',{
      method:'POST', credentials:'include',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ whatsapp: raw, phone: raw })
    });
    const d = await jsonSafe(r);
    if(d.ok){
      // Atualizar U em memória
      U.whatsapp = raw;
      U.phone = raw;
      CFG.phone = raw;
      // Atualizar campo do perfil se estiver visível
      const phoneEl = g('#cfg-phone');
      if(phoneEl) phoneEl.value = raw;
      const wppEl = g('#cfg-whatsapp');
      if(wppEl) wppEl.value = raw;
      // Fechar overlay
      const ov = g('#wpp-required-overlay');
      if(ov) ov.style.display = 'none';
      // Toast de sucesso
      toast('📱 WhatsApp salvo com sucesso!', 'g');
    } else {
      if(errEl){ errEl.style.display='block'; errEl.textContent = d.error || 'Erro ao salvar. Tente novamente.'; }
      if(btn){ btn.disabled=false; btn.innerHTML='<span>💬</span> Salvar e continuar'; }
    }
  }catch(e){
    if(errEl){ errEl.style.display='block'; errEl.textContent='Erro de conexão. Tente novamente.'; }
    if(btn){ btn.disabled=false; btn.innerHTML='<span>💬</span> Salvar e continuar'; }
  }
}

const _origSv = typeof sv === 'function' ? sv : null;

;