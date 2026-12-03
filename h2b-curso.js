"use strict";
// ════════════════════════════════════════════════════════════════════════════
// 🎓 CURSO "Inglês Para a Vida" dentro do H2BApply (dono, 03/12/2026).
// Front da aba Curso (#v-curso). Português-only de propósito (conteúdo editorial longo — mesma classe do /como-usar;
// o arquivo NÃO entra no extrator de i18n). Toda string dinâmica passa por esc() (guarda do check-xss-guard).
// Depende de app.js: g(), esc(), toast(), sv(), U, brl(), PLAN_NAMES.
// Fluxo: teste de nível (servidor corrige) → módulos → cenário → conversa com a tutora (texto ou VOZ) →
// sem acesso: 10 mensagens grátis, depois paywall → Planos (aba Curso) → PIX + comprovante (mesmo fluxo dos planos).
// ════════════════════════════════════════════════════════════════════════════
(function(){
  var INFO=null,MEU=null,TESTE=null,CHAT=null,REC=null;
  var NIV={iniciante:"iniciante",basico:"iniciante",intermediario:"intermediario",avancado:"avancado"};
  function root(){return document.getElementById("curso-root");}
  function api(url,opt,limiteMs){
    var ctl=window.AbortController?new AbortController():null,t=null;
    if(ctl&&limiteMs){t=setTimeout(function(){ctl.abort();},limiteMs);}
    return fetch(url,Object.assign({credentials:"include"},opt||{},ctl?{signal:ctl.signal}:{})).then(function(r){
      return r.json().catch(function(){return {};}).then(function(d){clearTimeout(t);d._status=r.status;return d;});
    }).catch(function(e){clearTimeout(t);throw e;});
  }
  function post(url,body,limiteMs){return api(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)},limiteMs);}
  function fmtData(ms){if(!ms||!(Number(ms)>0))return "sem vencimento";try{return new Date(ms).toLocaleDateString("pt-BR");}catch(e){return "";}}
  function dinheiro(v){return "R$ "+(typeof brl==="function"?brl(v):Number(v).toFixed(2).replace(".",","));}
  function avatar(tutor){
    var tier=NIV[(MEU&&MEU.acesso&&MEU.acesso.nivel)||""]||"iniciante";
    return "/img/curso-"+(tutor==="marcus"?"marcus":"sofia")+"-"+tier+".jpg";
  }
  function temAcesso(){return !!(MEU&&MEU.acesso&&MEU.acesso.ativo);}

  // ── abrir a aba ────────────────────────────────────────────────────────
  window.cursoOpen=function(){
    var r=root();if(!r)return;
    if(CHAT){cursoPararVoz();}
    if(!INFO||!MEU){r.innerHTML='<div style="text-align:center;padding:40px"><span class="spin"></span></div>';}
    Promise.all([api("/api/curso/info"),api("/api/curso/meu")]).then(function(x){
      INFO=x[0];MEU=x[1];
      if(MEU._status===401){r.innerHTML='<div class="cr-card">Entre na sua conta para usar o curso.</div>';return;}
      CHAT?cursoRenderChat():cursoRenderHome();
    }).catch(function(){
      r.innerHTML='<div class="cr-card" style="text-align:center">Não deu pra carregar o curso agora.<br><button class="btn btn-primary btn-sm" style="margin-top:10px" onclick="cursoOpen()">Tentar de novo</button></div>';
    });
  };

  function estiloUmaVez(){
    if(document.getElementById("cr-style"))return;
    var s=document.createElement("style");s.id="cr-style";
    s.textContent=".cr-wrap{max-width:860px;margin:0 auto;padding:14px 14px 90px}"
    +".cr-hero{border-radius:20px;padding:22px 18px;color:#fff;background:linear-gradient(135deg,#0b1f4d 0%,#1d4ed8 45%,#38bdf8 100%);box-shadow:0 10px 30px rgba(29,78,216,.35);position:relative;overflow:hidden}"
    +".cr-hero:after{content:'';position:absolute;inset:0;background:linear-gradient(115deg,rgba(255,255,255,.28) 0%,rgba(255,255,255,0) 38%);pointer-events:none}"
    +".cr-hero,.cr-hero h2,.cr-hero p,.cr-hero b{color:#fff!important}.cr-hero h2{font-family:'Sora',sans-serif;font-size:22px;font-weight:900;margin:0 0 4px}.cr-hero p{margin:0;font-size:13px;opacity:.92;line-height:1.55}"
    +".cr-chip{display:inline-block;margin-top:10px;background:rgba(255,255,255,.2);border:1px solid rgba(255,255,255,.4);border-radius:99px;padding:5px 12px;font-size:12px;font-weight:800}"
    +".cr-card{background:var(--surface);border:1.5px solid var(--border2);border-radius:16px;padding:16px;margin-top:14px}"
    +".cr-card h3{margin:0 0 6px;font-size:15px;font-weight:900}.cr-sub{font-size:12.5px;color:var(--t2);line-height:1.6}"
    +".cr-prices{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px;margin-top:10px}"
    +".cr-price{border:2px solid var(--border2);border-radius:16px;padding:14px;background:var(--sf2)}.cr-price.top{border-color:#2563eb;background:linear-gradient(160deg,rgba(37,99,235,.10),rgba(56,189,248,.06))}"
    +".cr-price b.v{display:block;font-size:26px;font-weight:900;color:#1d4ed8;margin:4px 0}.cr-price ul{margin:8px 0 0;padding-left:18px;font-size:12px;color:var(--t2);line-height:1.7}"
    +".cr-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;margin-top:10px}"
    +".cr-mod{text-align:left;font-family:inherit;border:1.5px solid var(--border2);background:var(--surface);color:var(--text);border-radius:16px;padding:14px;cursor:pointer;min-height:96px}.cr-mod:hover{border-color:#2563eb;transform:translateY(-1px)}"
    +".cr-mod b{display:block;font-size:14px;margin:4px 0}.cr-mod span{font-size:12px;color:var(--t2);line-height:1.5}"
    +".cr-q{font-size:15px;font-weight:800;margin:6px 0 10px}.cr-opt{display:block;width:100%;text-align:left;font-family:inherit;font-size:14px;border:2px solid var(--border2);background:var(--surface);color:var(--text);border-radius:12px;padding:12px;margin-bottom:8px;cursor:pointer;min-height:46px}.cr-opt.sel{border-color:#2563eb;background:rgba(37,99,235,.10)}"
    +".cr-bar{height:8px;border-radius:99px;background:var(--border2);overflow:hidden;margin:6px 0 12px}.cr-bar i{display:block;height:100%;background:linear-gradient(90deg,#2563eb,#38bdf8)}"
    +".cr-chat{display:flex;flex-direction:column;gap:10px;margin-top:12px;min-height:240px}.cr-msg{max-width:86%;padding:10px 13px;border-radius:16px;font-size:14px;line-height:1.55;white-space:pre-wrap;word-break:break-word}"
    +".cr-fix{margin-top:8px;padding:6px 10px;border-radius:10px;background:rgba(245,158,11,.14);border:1px solid rgba(245,158,11,.5);font-weight:700;font-size:13.5px;white-space:normal}"
    +".cr-msg.ai{align-self:flex-start;background:var(--sf2);border:1px solid var(--border2)}.cr-msg.me{align-self:flex-end;background:linear-gradient(135deg,#2563eb,#4f46e5);color:#fff}"
    +".cr-input{position:sticky;bottom:64px;display:flex;gap:8px;align-items:flex-end;background:var(--surface);border:1.5px solid var(--border2);border-radius:16px;padding:8px;margin-top:12px}"
    +".cr-input textarea{flex:1;min-height:44px;max-height:120px;resize:none;border:none;outline:none;background:transparent;color:var(--text);font-family:inherit;font-size:15px}"
    +".cr-ib{width:46px;height:46px;border-radius:50%;border:none;cursor:pointer;font-size:20px;display:flex;align-items:center;justify-content:center;flex-shrink:0;color:#fff;background:#2563eb}.cr-ib.rec{background:#dc2626;animation:crp 1s infinite}.cr-ib.sec{background:var(--sf2);color:var(--text);border:1.5px solid var(--border2)}"
    +"@keyframes crp{50%{transform:scale(1.08)}}.cr-av{width:44px;height:44px;border-radius:50%;object-fit:cover;border:2px solid #2563eb}"
    +"@media (min-width:900px){.cr-input{bottom:12px}}";
    document.head.appendChild(s);
  }

  // ── HOME do curso ──────────────────────────────────────────────────────
  function cursoRenderHome(){
    estiloUmaVez();CHAT=null;TESTE=null;
    var r=root();if(!r||!INFO)return;
    var a=MEU.acesso||{},pr=INFO.precos||{},html='<div class="cr-wrap">';
    var chip=temAcesso()?(MEU.admin&&!a.ate?'✅ Acesso liberado (admin)':'✅ Acesso ativo até '+esc(fmtData(a.ate))+(a.fundador?' · Aluno Fundador':'')):'🎁 Teste grátis: '+esc(String(MEU.gratisRestantes))+' mensagens com a tutora';
    html+='<div class="cr-hero"><h2>🎓 Inglês Para a Vida</h2><p>Converse de verdade com a tutora de IA — por texto ou pela sua voz — em situações reais de H-2B/H-2A: aeroporto, entrevista no consulado, trabalho e dia a dia nos EUA.</p><span class="cr-chip">'+chip+'</span></div>';
    if(!temAcesso()){
      var vagas=Number(INFO.vagasRestantes)||0;
      html+='<div class="cr-card"><h3>Libere o curso completo</h3><div class="cr-sub">Pagamento único por PIX, sem renovação automática. O acesso é liberado quando a equipe confere o comprovante.</div><div class="cr-prices">';
      if(vagas>0)html+='<div class="cr-price top"><b>🏅 Aluno Fundador</b><b class="v">'+esc(dinheiro(pr.fundadorBRL))+'</b><div class="cr-sub">Pague uma vez — acesso por '+esc(String(Math.round(pr.fundadorMeses/12)))+' anos. Restam <b>'+esc(String(vagas))+'</b> de '+esc(String(pr.fundadorVagas))+' vagas.</div><ul><li>Todos os módulos e cenários</li><li>Tutora de IA por texto</li><li>Voz: fale e seja corrigido</li></ul><button class="btn btn-primary w100" style="margin-top:10px" onclick="cursoComprar(\'curso_fundador\')">Quero ser Fundador</button></div>';
      html+='<div class="cr-price"><b>📅 Mensal</b><b class="v">'+esc(dinheiro(pr.mensalBRL))+'</b><div class="cr-sub">'+esc(String(pr.mensalMeses*30))+' dias de acesso. Sem renovação automática — renove quando quiser.</div><ul><li>Todos os módulos e cenários</li><li>Tutora de IA e prática por voz</li></ul><button class="btn btn-secondary w100" style="margin-top:10px" onclick="cursoComprar(\'curso_mensal\')">Assinar mensal</button></div>';
      html+='</div></div>';
    }
    // teste de nível
    if(a.nivelLabel){
      html+='<div class="cr-card"><h3>Seu nível: '+esc(a.nivelLabel)+'</h3><div class="cr-sub">A tutora ajusta a velocidade e o vocabulário a esse nível — e sobe sozinha quando você evolui. <button class="btn btn-secondary btn-sm" style="margin-left:6px" onclick="cursoIniciarTeste()">Refazer o teste</button></div></div>';
    }else{
      html+='<div class="cr-card"><h3>📝 Descubra seu nível (3 minutos)</h3><div class="cr-sub">14 perguntas rápidas. A correção é feita pelo servidor e a tutora passa a falar no seu ritmo.</div><button class="btn btn-primary" style="margin-top:10px" onclick="cursoIniciarTeste()">Fazer o teste de nível</button></div>';
    }
    html+='<div class="cr-card"><h3>📚 Módulos</h3><div class="cr-sub">Escolha um módulo e uma situação. A conversa começa na hora.</div><div class="cr-grid">';
    (INFO.modulos||[]).forEach(function(m,i){
      html+='<button class="cr-mod" onclick="cursoAbrirModulo('+i+')"><span style="font-size:26px">'+esc(m.emoji||"📘")+'</span><b>'+esc(m.title)+'</b><span>'+esc(m.description||"")+'</span></button>';
    });
    html+='</div></div>';
    html+='<div class="cr-card"><div class="cr-sub">⚠️ O curso treina seu inglês, mas <b>não garante</b> aprovação de visto nem emprego. A IA pode errar — se algo não fizer sentido, pergunte de novo.</div></div></div>';
    r.innerHTML=html;
  }
  window.cursoHome=cursoRenderHome;

  // aula ACIMA do nível da conta: avisa (não bloqueia). zero=0 · basico=1 · intermediario=2 · avancado=3; conta sem teste = sem aviso (nível desconhecido)
  var RANK={iniciante:0,zero:0,basico:1,intermediario:2,avancado:3};
  var NOME_NIVEL={zero:"Do Zero",basico:"Básico",intermediario:"Intermediário",avancado:"Avançado"};
  function avisoNivel(m){
    var conta=MEU&&MEU.acesso&&MEU.acesso.nivel;
    if(!m||!m.aula||m.nivel==null||!conta||RANK[conta]==null)return "";
    if(RANK[m.nivel]<=RANK[conta])return "";
    var sug=(INFO.modulos||[]).findIndex(function(x){return x.aula&&RANK[x.nivel]===RANK[conta];});
    return '<div class="cr-card" style="border-color:#f59e0b;background:rgba(245,158,11,.10)" role="note"><b>⚠️ Esta aula é acima do seu nível</b><div class="cr-sub">Ela é do nível <b>'+esc(NOME_NIVEL[m.nivel]||m.nivel)+'</b> e o seu nível é <b>'+esc((MEU.acesso.nivelLabel||conta))+'</b>. Pode ficar difícil — a tutora vai te ajudar em português, mas o ideal é começar por uma aula do seu nível. Você pode abrir mesmo assim.'+(sug>=0?' <button class="btn btn-secondary btn-sm" style="margin-top:8px" onclick="cursoAbrirModulo('+sug+')">Ir para '+esc(INFO.modulos[sug].title)+'</button>':'')+'</div></div>';
  }
  window.cursoAbrirModulo=function(i){
    var m=(INFO.modulos||[])[i];if(!m)return;
    var r=root();estiloUmaVez();
    var html='<div class="cr-wrap"><button class="btn btn-secondary btn-sm" onclick="cursoHome()">← Módulos</button><div class="cr-hero" style="margin-top:12px"><h2>'+esc(m.emoji||"")+' '+esc(m.title)+'</h2><p>'+esc(m.description||"")+'</p></div>'+avisoNivel(m)+'<div class="cr-card"><h3>Escolha a situação</h3><div class="cr-grid">';
    m.cenarios.forEach(function(c,j){html+='<button class="cr-mod" onclick="cursoComecar('+i+','+j+')"><b>'+esc(c.title)+'</b><span>'+(m.aula?'Aula guiada':'Conversa de prática')+'</span></button>';});
    html+='</div></div></div>';
    r.innerHTML=html;window.scrollTo(0,0);
  };

  // ── teste de nível ─────────────────────────────────────────────────────
  window.cursoIniciarTeste=function(){
    var r=root();estiloUmaVez();
    r.innerHTML='<div style="text-align:center;padding:40px"><span class="spin"></span></div>';
    api("/api/curso/teste").then(function(d){
      if(!d.perguntas){toast(d.error||"Não deu pra carregar o teste.","r");cursoRenderHome();return;}
      TESTE={perguntas:d.perguntas,i:0,respostas:[]};cursoRenderPergunta();
    });
  };
  function cursoRenderPergunta(){
    var r=root(),T=TESTE;if(!T)return;
    if(T.i>=T.perguntas.length){return cursoEnviarTeste();}
    var q=T.perguntas[T.i],pct=Math.round(T.i/T.perguntas.length*100);
    var html='<div class="cr-wrap"><div class="cr-card"><div class="cr-sub">Pergunta '+esc(String(T.i+1))+' de '+esc(String(T.perguntas.length))+'</div><div class="cr-bar"><i style="width:'+pct+'%"></i></div><div class="cr-q">'+esc(q.prompt)+'</div>';
    q.options.forEach(function(o,k){html+='<button class="cr-opt" onclick="cursoResponder('+k+')">'+esc(o)+'</button>';});
    html+='<button class="btn btn-secondary btn-sm" onclick="cursoHome()">Cancelar</button></div></div>';
    r.innerHTML=html;window.scrollTo(0,0);
  }
  window.cursoResponder=function(k){
    var T=TESTE;if(!T)return;var q=T.perguntas[T.i];
    T.respostas.push({id:q.id,resposta:q.options[k]});T.i++;cursoRenderPergunta();
  };
  function cursoEnviarTeste(){
    var r=root();r.innerHTML='<div style="text-align:center;padding:40px"><span class="spin"></span><div class="cr-sub" style="margin-top:10px">Corrigindo…</div></div>';
    post("/api/curso/teste",{respostas:TESTE.respostas}).then(function(d){
      TESTE=null;
      if(!d.nivel){toast(d.error||"Erro ao corrigir o teste.","r");cursoRenderHome();return;}
      MEU.acesso=Object.assign({},MEU.acesso,{nivel:d.nivel.key,nivelLabel:d.nivel.label});
      var go=(INFO.modulos||[]).findIndex(function(m){return m.key===d.nivel.comecar;});
      r.innerHTML='<div class="cr-wrap"><div class="cr-hero"><h2>'+esc(d.nivel.emoji)+' '+esc(d.nivel.label)+'</h2><p>'+esc(d.nivel.descricao)+'</p><span class="cr-chip">'+esc(String(d.certas))+' de '+esc(String(d.respondidas))+' respostas certas</span></div><div class="cr-card"><button class="btn btn-primary" onclick="'+(go>=0?'cursoAbrirModulo('+go+')':'cursoHome()')+'">Começar pelo módulo recomendado</button> <button class="btn btn-secondary" onclick="cursoHome()">Ver todos os módulos</button></div></div>';
    }).catch(function(){toast("Sem conexão. Tente de novo.","r");cursoRenderHome();});
  }

  // ── conversa ───────────────────────────────────────────────────────────
  window.cursoComecar=function(i,j){
    var m=(INFO.modulos||[])[i];if(!m)return;var c=m.cenarios[j];if(!c)return;
    CHAT={mod:m,cen:c,msgs:[],tutor:(j%2===0?"sofia":"marcus"),falar:true,busy:false};
    cursoRenderChat();cursoPedirIA();
  };
  function cursoRenderChat(){
    estiloUmaVez();var r=root(),C=CHAT;if(!r||!C)return;
    var html='<div class="cr-wrap"><div style="display:flex;align-items:center;gap:10px"><button class="btn btn-secondary btn-sm" onclick="cursoSair()">← Sair</button>'
      +'<img class="cr-av" src="'+esc(avatar(C.tutor))+'" alt="" width="44" height="44"><div style="flex:1;min-width:0"><b style="font-size:14px">'+esc(C.tutor==="marcus"?"Marcus":"Sofia")+'</b><div class="cr-sub" style="margin:0">'+esc(C.mod.title)+' · '+esc(C.cen.title)+'</div></div>'
      +'<button class="cr-ib sec" id="cr-spk" title="Ouvir as respostas" aria-label="Ouvir as respostas" onclick="cursoAlternarFala()">'+(C.falar?'🔊':'🔇')+'</button></div>';
    if(avisoNivel(C.mod))html+='<div class="cr-sub" style="margin-top:8px;color:#b45309;font-weight:700">⚠️ Aula acima do seu nível — se ficar difícil, volte para uma aula do seu nível.</div>';
    if(!temAcesso())html+='<div class="cr-sub" style="margin-top:8px" id="cr-gratis">🎁 Mensagens grátis restantes: <b>'+esc(String(MEU.gratisRestantes))+'</b></div>';
    html+='<div class="cr-chat" id="cr-chat" aria-live="polite"></div>'
      +'<div class="cr-input"><button class="cr-ib sec" id="cr-mic" title="Falar" aria-label="Gravar minha voz" onclick="cursoGravar()">🎙️</button>'
      +'<textarea id="cr-txt" rows="1" placeholder="Escreva em inglês (ou em português se travar)…" aria-label="Sua mensagem" onkeydown="if(event.key===\'Enter\'&&!event.shiftKey){event.preventDefault();cursoEnviar();}"></textarea>'
      +'<button class="cr-ib" id="cr-send" aria-label="Enviar" onclick="cursoEnviar()">➤</button></div>'
      +(C.mod.aula?'<div style="text-align:center;margin-top:10px"><button class="btn btn-secondary btn-sm" onclick="cursoConcluirAula()">✓ Concluir esta aula</button></div>':'')
      +'</div>';
    r.innerHTML=html;cursoPintarMsgs();
  }
  // linha de correção da tutora ("✏️ Where is the milk?") vira uma faixa destacada; o resto do texto segue normal (tudo passa por esc())
  function msgHtml(txt){
    return String(txt).split("\n").map(function(l){
      var t=l.trim();if(!t)return "";
      return /^✏️/.test(t)?'<div class="cr-fix">'+esc(t)+'</div>':esc(l);
    }).join("\n");
  }
  function cursoPintarMsgs(){
    var box=document.getElementById("cr-chat");if(!box||!CHAT)return;
    box.innerHTML=CHAT.msgs.map(function(m){return '<div class="cr-msg '+(m.role==="assistant"?"ai":"me")+'">'+msgHtml(m.content)+'</div>';}).join("")+(CHAT.busy?'<div class="cr-msg ai"><span class="spin spin-sm"></span> <span id="cr-wait">'+esc(CHAT.espera||"A tutora está preparando a resposta…")+'</span></div>':'')+(CHAT.falhou&&!CHAT.busy?'<button class="btn btn-primary btn-sm" style="align-self:flex-start" onclick="cursoTentarDeNovo()">↻ Tentar de novo</button>':'');
    box.lastElementChild&&box.lastElementChild.scrollIntoView({block:"end",behavior:"smooth"});
  }
  // Voz do navegador: lê CADA frase no idioma certo (PT nas explicações, EN nos exemplos) — no módulo Do Zero a tutora mistura os dois.
  var PT_RE=/[ãõçáéíóúâêô]|\b(você|voce|vamos|olá|ola|muito|bem|não|nao|significa|uma|um|para|com|que|é|de|do|da|em|seu|sua|agora|exemplo|tente|diga|como|qual|isso|esse|essa|vez|palavra|frase)\b/i;
  function cursoFalar(txt){
    try{
      if(!CHAT||!CHAT.falar||!window.speechSynthesis)return;
      window.speechSynthesis.cancel();
      var nv=(MEU&&MEU.acesso&&MEU.acesso.nivel)||"";
      var partes=String(txt).replace(/✏️/g,"").replace(/\(([^)]*)\)/g,". ($1). ").split(/(?<=[.!?])\s+/).map(function(x){return x.replace(/[()]/g,"").trim();}).filter(function(x){return x.length>0;});
      partes.slice(0,12).forEach(function(fr){
        var pt=PT_RE.test(fr),u=new SpeechSynthesisUtterance(fr);
        u.lang=pt?"pt-BR":"en-US";u.rate=pt?1:(nv==="iniciante"?0.8:(nv==="basico"?0.9:1));
        window.speechSynthesis.speak(u);
      });
    }catch(e){}
  }
  window.cursoPararVoz=function(){try{window.speechSynthesis&&window.speechSynthesis.cancel();}catch(e){}if(REC){try{REC.parar(true);}catch(e){}}};
  window.cursoAlternarFala=function(){if(!CHAT)return;CHAT.falar=!CHAT.falar;if(!CHAT.falar)cursoPararVoz();var b=document.getElementById("cr-spk");if(b)b.textContent=CHAT.falar?"🔊":"🔇";};
  window.cursoSair=function(){cursoPararVoz();CHAT=null;cursoOpen();};
  window.cursoConcluirAula=function(){
    post("/api/curso/progresso",{aula:((MEU&&MEU.acesso&&MEU.acesso.aula)||1)+1}).then(function(d){
      if(d.ok){MEU.acesso.aula=d.aula;toast("🎉 Aula concluída! Próxima: aula "+d.aula,"g");}
    });
  };
  function aposResposta(d,textoAi,ouvido){
    if(d.paywall){CHAT.busy=false;cursoPintarMsgs();cursoPaywall();return;}
    if(!d.texto){CHAT.busy=false;if(ouvido===null&&CHAT.msgs.length&&CHAT.msgs[CHAT.msgs.length-1].role==="user"){}CHAT.msgs.push({role:"assistant",content:"⚠️ "+(d.error||"A tutora não respondeu agora. Tente de novo."),erro:true});CHAT.falhou=true;cursoPintarMsgs();return;}
    CHAT.busy=false;CHAT.msgs.push({role:"assistant",content:d.texto});
    if(typeof d.gratisRestantes==="number"){MEU.gratisRestantes=d.gratisRestantes;var e=document.getElementById("cr-gratis");if(e)e.innerHTML='🎁 Mensagens grátis restantes: <b>'+esc(String(d.gratisRestantes))+'</b>';}
    if(d.nivelLabel){MEU.acesso.nivel=d.nivel;MEU.acesso.nivelLabel=d.nivelLabel;}
    cursoPintarMsgs();cursoFalar(d.texto);
  }
  window.cursoTentarDeNovo=function(){
    var C=CHAT;if(!C)return;C.falhou=false;
    while(C.msgs.length&&C.msgs[C.msgs.length-1].erro)C.msgs.pop(); // tira o aviso de erro e refaz a mesma pergunta
    cursoPedirIA();
  };
  function cursoPedirIA(){
    var C=CHAT;if(!C||C.busy)return;C.falhou=false;C.busy=true;cursoPintarMsgs();
    C.espera="A tutora está preparando a resposta…";
    var t1=setTimeout(function(){C.espera="Está demorando mais que o normal… só mais alguns segundos.";var e=document.getElementById("cr-wait");if(e)e.textContent=C.espera;},8000);
    var fim=function(){clearTimeout(t1);};
    post("/api/curso/chat",{moduleKey:C.mod.key,scenarioKey:C.cen.key,mensagens:C.msgs.filter(function(m){return !m.erro;}),aula:(MEU.acesso&&MEU.acesso.aula)||1},28000)
      .then(function(d){fim();aposResposta(d);})
      .catch(function(){fim();C.busy=false;C.msgs.push({role:"assistant",content:"⚠️ A tutora demorou demais para responder. Toque em “Tentar de novo”.",erro:true});C.falhou=true;cursoPintarMsgs();});
  }
  window.cursoEnviar=function(){
    var C=CHAT,t=document.getElementById("cr-txt");if(!C||!t||C.busy)return;
    var v=t.value.trim();if(!v)return;if(v.length>1500)v=v.slice(0,1500);
    t.value="";C.msgs.push({role:"user",content:v});cursoPedirIA();
  };
  function cursoPaywall(){
    var box=document.getElementById("cr-chat");if(!box)return;
    var pr=INFO.precos||{};
    box.insertAdjacentHTML("beforeend",'<div class="cr-card" style="text-align:center"><h3>🎁 Suas mensagens grátis acabaram</h3><div class="cr-sub">Libere o curso completo — a partir de <b>'+esc(dinheiro(pr.mensalBRL))+'</b>, pagamento único por PIX.</div><button class="btn btn-primary" style="margin-top:10px" onclick="cursoComprar(\''+((INFO.vagasRestantes>0)?'curso_fundador':'curso_mensal')+'\')">Liberar o curso</button></div>');
  }

  // ── voz: grava, converte pra WAV 16 kHz mono no aparelho e manda pro Gemini ouvir ──
  function paraWav(buf){
    var ch=buf.getChannelData(0),ratio=buf.sampleRate/16000,n=Math.floor(ch.length/ratio),out=new Int16Array(n);
    for(var i=0;i<n;i++){var s=Math.max(-1,Math.min(1,ch[Math.floor(i*ratio)]));out[i]=s<0?s*0x8000:s*0x7fff;}
    var wav=new ArrayBuffer(44+out.length*2),v=new DataView(wav);
    function w(o,s){for(var i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));}
    w(0,"RIFF");v.setUint32(4,36+out.length*2,true);w(8,"WAVE");w(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,"data");v.setUint32(40,out.length*2,true);
    for(var k=0;k<out.length;k++)v.setInt16(44+k*2,out[k],true);
    return wav;
  }
  function b64(ab){var b=new Uint8Array(ab),s="",CH=0x8000;for(var i=0;i<b.length;i+=CH)s+=String.fromCharCode.apply(null,b.subarray(i,i+CH));return btoa(s);}
  window.cursoGravar=function(){
    var C=CHAT,btn=document.getElementById("cr-mic");if(!C||C.busy)return;
    if(REC){REC.parar(false);return;}
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia||!window.MediaRecorder){toast("Seu navegador não grava áudio. Escreva a mensagem.","r");return;}
    cursoPararVoz();
    navigator.mediaDevices.getUserMedia({audio:true}).then(function(stream){
      var mr=new MediaRecorder(stream),partes=[],cancelado=false,tmr=null;
      mr.ondataavailable=function(e){if(e.data&&e.data.size)partes.push(e.data);};
      mr.onstop=function(){
        clearTimeout(tmr);stream.getTracks().forEach(function(t){t.stop();});REC=null;if(btn){btn.classList.remove("rec");btn.textContent="🎙️";}
        if(cancelado||!partes.length)return;
        new Blob(partes).arrayBuffer().then(function(ab){
          var AC=window.AudioContext||window.webkitAudioContext,ac=new AC();
          return ac.decodeAudioData(ab).then(function(buf){try{ac.close();}catch(e){}return paraWav(buf);});
        }).then(function(wav){
          C.busy=true;C.msgs.push({role:"user",content:"🎙️ (mensagem de voz)"});cursoPintarMsgs();
          return post("/api/curso/voz",{moduleKey:C.mod.key,scenarioKey:C.cen.key,mensagens:C.msgs.slice(0,-1).filter(function(m){return !m.erro;}),audio:b64(wav),mime:"audio/wav",aula:(MEU.acesso&&MEU.acesso.aula)||1},40000);
        }).then(function(d){
          if(d&&d.ouvido){C.msgs[C.msgs.length-1].content="🎙️ "+d.ouvido;}
          else if(d&&!d.texto){C.msgs.pop();}
          aposResposta(d,null,d&&d.ouvido);
        }).catch(function(){C.busy=false;if(C.msgs.length&&C.msgs[C.msgs.length-1].content.indexOf("🎙️ (")===0)C.msgs.pop();cursoPintarMsgs();toast("Não consegui processar o áudio. Tente de novo ou escreva.","r");});
      };
      REC={parar:function(c){cancelado=!!c;if(mr.state!=="inactive")mr.stop();}};
      mr.start();if(btn){btn.classList.add("rec");btn.textContent="⏹️";}
      toast("Gravando… toque de novo para enviar (máx. 45s)","au",2500);
      tmr=setTimeout(function(){if(REC)REC.parar(false);},45000);
    }).catch(function(){toast("Permita o microfone no navegador para falar com a tutora.","r");});
  };

  // ── comprar: vai DIRETO pro pagamento do curso (aba Curso dentro de Planos) ──
  window.cursoComprar=function(plano){
    cursoPararVoz();
    window._planTab="curso";window._cursoPlanoPre=plano;
    sv("plans");
  };

  // ── PLANOS: abas "Envio de vagas" × "Curso de inglês" (mesmo checkout, mesmo PIX, mesma conferência) ──
  window.planTabSet=function(tab){
    tab=tab==="curso"?"curso":"prog";window._planTabAtual=tab;
    var s1=document.getElementById("plan-step-1"),cp=document.getElementById("plan-curso-pane");
    var bloqueado=!!(typeof U!=="undefined"&&U&&U.newPurchasesBlocked);
    if(s1)s1.style.display=(tab==="prog"&&!bloqueado)?"":"none";
    if(cp)cp.style.display=tab==="curso"?"block":"none";
    ["prog","curso"].forEach(function(k){var b=document.getElementById("plan-tab-"+k);if(b){b.setAttribute("aria-selected",k===tab?"true":"false");b.classList.toggle("on",k===tab);}});
  };
  window.cursoPlanosInit=function(){
    var tab=window._planTab||window._planTabAtual||"prog";window._planTab=null;
    var cp=document.getElementById("plan-curso-pane");if(!cp)return;
    estiloUmaVez();
    Promise.all([INFO?Promise.resolve(INFO):api("/api/curso/info"),api("/api/curso/meu")]).then(function(x){
      INFO=x[0];MEU=x[1];cursoRenderPane(cp);
      var pre=window._cursoPlanoPre;window._cursoPlanoPre=null;
      if(pre){window._cursoSel=pre;cursoRenderPane(cp);}
      planTabSet(tab);
      if(pre){setTimeout(function(){var e=document.getElementById("cr-consent");if(e&&e.scrollIntoView)e.scrollIntoView({block:"center",behavior:"smooth"});},250);}
    }).catch(function(){cp.innerHTML='<div class="cr-card">Não deu pra carregar o curso agora. Tente de novo em instantes.</div>';planTabSet(tab);});
    planTabSet(tab);
  };
  function cursoRenderPane(cp){
    var pr=(INFO&&INFO.precos)||{},vagas=Number(INFO&&INFO.vagasRestantes)||0,a=(MEU&&MEU.acesso)||{};
    if(!window._cursoSel||(window._cursoSel==="curso_fundador"&&vagas<=0&&!a.fundador))window._cursoSel=vagas>0?"curso_fundador":"curso_mensal";
    var sel=window._cursoSel,h='';
    if(temAcesso())h+='<div class="cr-card" style="margin-top:0"><b>✅ Você já tem acesso ao curso</b><div class="cr-sub">'+(a.ate>0?'Vale até '+esc(fmtData(a.ate))+'. Pagar de novo SOMA ao seu acesso atual.':'Acesso liberado, sem vencimento (conta admin).')+' <a href="#" onclick="sv(\'curso\');return false">Ir para o curso →</a></div></div>';
    h+='<div style="background:linear-gradient(135deg,#0b1f4d,#1d4ed8 55%,#38bdf8);color:#fff;border-radius:16px;padding:16px;margin:12px 0"><div style="font-family:\'Sora\',sans-serif;font-size:18px;font-weight:900">🎓 Inglês Para a Vida</div><div style="font-size:12.5px;opacity:.92;line-height:1.55;margin-top:4px">Converse com a tutora de IA por texto ou voz, em situações reais de H-2B/H-2A. Pagamento único por PIX — sem renovação automática.</div></div>';
    h+='<div class="cr-prices" role="radiogroup" aria-label="Plano do curso">';
    if(vagas>0||a.fundador)h+='<button type="button" role="radio" aria-checked="'+(sel==="curso_fundador")+'" class="cr-price top" style="text-align:left;cursor:pointer;font-family:inherit;color:inherit;'+(sel==="curso_fundador"?'outline:3px solid #2563eb':'')+'" onclick="cursoSelPlano(\'curso_fundador\')"><b>🏅 Aluno Fundador</b><b class="v">'+esc(dinheiro(pr.fundadorBRL))+'</b><div class="cr-sub">Pagamento único · acesso por '+esc(String(Math.round(pr.fundadorMeses/12)))+' anos'+(a.fundador?'':' · restam <b>'+esc(String(vagas))+'</b> de '+esc(String(pr.fundadorVagas))+' vagas')+'</div></button>';
    h+='<button type="button" role="radio" aria-checked="'+(sel==="curso_mensal")+'" class="cr-price" style="text-align:left;cursor:pointer;font-family:inherit;color:inherit;'+(sel==="curso_mensal"?'outline:3px solid #2563eb':'')+'" onclick="cursoSelPlano(\'curso_mensal\')"><b>📅 Mensal</b><b class="v">'+esc(dinheiro(pr.mensalBRL))+'</b><div class="cr-sub">'+esc(String(pr.mensalMeses*30))+' dias de acesso · renove só se quiser</div></button></div>';
    h+='<div class="cr-card"><label style="display:flex;gap:10px;align-items:flex-start;cursor:pointer"><input type="checkbox" id="cr-consent" onchange="cursoSyncPane()" style="width:20px;height:20px;flex-shrink:0;margin-top:1px;accent-color:var(--blue)"><span style="font-size:12.5px;line-height:1.5;font-weight:600">Li e entendo: é um curso de prática de inglês com IA — <b>não garante</b> visto nem emprego, a IA pode errar, o preço mostrado é o valor final e o acesso é liberado depois que a equipe conferir meu comprovante.</span></label>'
      +'<button class="btn btn-primary w100" id="cr-pay-btn" style="margin-top:12px" disabled onclick="cursoPagar()">Ir para o Pix</button></div>';
    cp.innerHTML=h;cursoSyncPane();
  }
  window.cursoSelPlano=function(pl){window._cursoSel=pl;var cp=document.getElementById("plan-curso-pane");var ok=document.getElementById("cr-consent");var c=ok&&ok.checked;cursoRenderPane(cp);var n=document.getElementById("cr-consent");if(n)n.checked=!!c;cursoSyncPane();};
  window.cursoSyncPane=function(){
    var b=document.getElementById("cr-pay-btn"),c=document.getElementById("cr-consent");if(!b||!INFO)return;
    var pr=INFO.precos,pl=window._cursoSel,v=pl==="curso_fundador"?pr.fundadorBRL:pr.mensalBRL;
    b.disabled=!(c&&c.checked);b.textContent="Ir para o Pix — "+dinheiro(v);
  };
  window.cursoPagar=function(){
    var c=document.getElementById("cr-consent");if(!c||!c.checked){toast("Marque que leu e entendeu para continuar.","r");return;}
    var pr=INFO.precos,pl=window._cursoSel,fund=pl==="curso_fundador";
    var dias=(fund?pr.fundadorMeses:pr.mensalMeses)*30,val=fund?pr.fundadorBRL:pr.mensalBRL;
    window._cursoRows=[{plano:pl,dias:dias,valorTotal:val}];
    window._planoEscolhido=pl;window._diasEscolhido=dias;
    var pc=document.getElementById("plan-consent-check");if(pc)pc.checked=true;
    goToPlanStep2();
  };

  // vitrine da landing: preço/vagas reais (nunca número fixo)
  function cursoLandingPrecos(){
    var el=document.getElementById("ln-curso-precos");if(!el)return;
    api("/api/curso/info").then(function(d){
      var p=d.precos||{},v=Number(d.vagasRestantes)||0;
      el.textContent="A partir de "+dinheiro(p.mensalBRL)+" · pagamento único por PIX"+(v>0?" · Aluno Fundador: "+dinheiro(p.fundadorBRL)+" ("+v+" vagas)":"");
    }).catch(function(){});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",cursoLandingPrecos);else cursoLandingPrecos();
})();
