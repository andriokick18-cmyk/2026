// ══════════════════════════════════════════════════════════
//  H2BApply — Service Worker v2.4
//  Estratégia: Network-first para APIs,
//              Cache-first para fontes/ícones (stale-while-revalidate)
//              HTML NUNCA cacheado (preserva cookie de sessão OAuth)
//  + Push Notifications + notificationclick + message handler
// ══════════════════════════════════════════════════════════
//
//  HISTÓRICO DE CORREÇÕES:
//
//  v2.1 (bug) — CACHE_NAME dinâmico via hash assíncrono.
//    Problema: activate disparava com nome antigo e apagava o cache
//    recém-criado no install. SW interceptava "/" sem cache → cookie
//    de sessão se perdia no redirect pós-OAuth.
//
//  v2.2 — CACHE_NAME fixo (como no backup estável).
//
//  v2.3 — HTML removido do SHELL_URLS e nunca cacheado.
//    Motivo: cookie h2b_session é setado via Set-Cookie no /oauth/callback.
//    Se SW devolve "/" do cache, o browser não envia o cookie em /api/status
//    → app acha que está deslogado → loop de login infinito.
//    BUG-013: fetch de fontes retornava undefined ao falhar; corrigido para 503.
//
//  v2.4 — Bump de versão para forçar reinstalação limpa em todos os clientes.
//    Nenhuma mudança lógica; apenas limpeza de código e documentação.
//
//  v2.5 — Bump de rotina (KB-072): correção do Robô Monitor DOL (403 no
//    download ao vivo + baseline anti-spam + janelas de log separadas
//    teste/produção). admin.html não é cacheado pelo SW (ver nota acima),
//    então o bump aqui é só por convenção de entrega do projeto.
//
//  v2.6 — Bump de rotina (KB-073): correção de INCIDENTE REAL — o robô
//    notificou pagantes 5x sobre relatórios históricos (FY23-25). Fix:
//    ranking cronológico (reportRank/latestKnownRank) + crash de parsing
//    corrigido + estrutura de backfill histórico com janela própria.
//
//  v2.7 — Bump de rotina (KB-074): PublicFacingReport tem muito mais dado
//    do que se pensava (empresa/estado/data de início) — parser expandido
//    e registro ETA enriquecido automaticamente nos 3 caminhos.
//
//  v2.8 — Bump de rotina (KB-075): orquestrador de coleta histórica
//    completa (6 temporadas, vagas com e-mail) + reestruturação visual
//    das abas (seção recolhível "Temporadas Anteriores", Manual+Automático).
//
//  v2.9 — Bump de rotina (regra 6c, v170): sistema de diamantes retirado
//    por completo — compra DIRETA de plano (preço em R$ sempre visível
//    ANTES do pagamento, GET /api/planos como fonte única) + clickwrap de
//    consentimento informado no checkout. index.html (view Planos + textos
//    espalhados) e app.js (funções de compra) mudaram juntos.
//
//  v2.10 — Bump de rotina (regra 6c, v171 — auditoria mobile 09/09):
//    bottom-nav mobile de 3→5 itens (Início/Vagas/Enviadas/Perfil/Mais) com
//    menu "Mais" novo; CSS duplicado/conflitante de .bottom-nav/.bn
//    consolidado numa fonte única; 5 alvos de toque corrigidos pra ≥44px;
//    grid de 5 colunas de v-logs virou responsivo; SHELL_URLS corrigido pra
//    bater com as URLs reais (fonte de ícones não era cacheada de verdade);
//    bug real achado nesta auditoria: as 10 miniaturas do tour de boas-vindas
//    apontavam pra /tutorial-img/ (pasta em disco) em vez de /tut-img/ (rota
//    real) — 404 silencioso desde sempre, corrigido junto.
//
//  v2.11 — Bump de rotina (regra 6c): faxina de resquícios de features
//    removidas (ranking/gamificação, chat/"Respostas", atalhos antigos da
//    Home, drawer) — só CSS/JS morto sem HTML correspondente, nenhuma
//    mudança visual pra quem usa o app hoje (provado com Playwright antes
//    e depois: telas idênticas).
//
//  v2.12 — Bump de rotina (auditoria de segurança, 10/09/2026): 6 innerHTML
//    do app.js passaram a escapar com esc() dado que vinha de fora sem
//    escape nenhum (foto de perfil do Google, e-mail/rótulo de Gmail
//    extra, nome de perfil de vaga, corpo de template salvo) — guarda
//    nova check-xss-guard.js impede um innerHTML novo de esquecer o esc().
//
//  v2.13 — Bump de rotina (LGPD art. 18-V, 10/09/2026): botão novo
//    "Baixar meus dados" em Configurações (index.html) + downloadMyData()
//    (app.js) — portabilidade self-service, sem precisar pedir a ninguém.
//
//  v2.14 — Bump de rotina (auditoria em background, 10/09/2026): limite de
//    tamanho de currículo/carta mostrado ao usuário (10MB) não batia com o
//    que o servidor realmente aceita (5MB/3MB) — corrigido nas 3 telas de
//    upload + guarda i18n atualizada. Removida também uma tela inteira
//    "Documentos" morta (uploadDoc/renderDocs/showSessionExpiredModal e
//    companhia — zero chamador real, confirmado antes de apagar).
//
//  v2.15 — Bump de rotina (dono, 11/09/2026): checklist de consentimento da
//    compra reescrito pra falar com o cliente (não com o admin) e sem a
//    promessa de "direito de arrependimento de 7 dias" (removida também dos
//    Termos — seção renumerada 1-12).
//
const CACHE_NAME = "h2bapply-2026-v265"; // v265: promo planos automáticos v264: v264: landing: FAQ, passos, links SEO v263: v263: landing: FAQ, passos, links SEO v262: v262: Admin Inglês: faixa-guia da tela v261: v261: Admin: aba Inglês Para a Vida com pagamentos separados dos planos v260: v260: Inglês Para a Vida: aviso de aula acima do nível v259: v259: Inglês Para a Vida: abertura direta nos cenários, correção ✏️, espera com limite, sem vencimento v258: v258: Inglês Para a Vida: tutora rápida, idioma por módulo, voz PT/EN, tentar de novo v257: v257: i18n: repõe cu_home_cta e cu_tab_prog v256: v256: Nome do programa de inglês volta a ser Inglês Para a Vida v255: v255: Curso: títulos brancos garantidos no hero v254: v254: Curso: título legível no hero, botão ativo azul metálico, texto sem promessa de ilimitado v253: v253: Curso: novo módulo Inglês no Trabalho, 4 cenários do dia a dia e mais perguntas no teste v252: v252: Curso de inglês (aba, Planos com abas, landing azul metálico, painel admin) v251: v251: Curso de inglês (aba, Planos com abas, landing azul metálico, painel admin) v250: v250: Cadastro, login e recuperacao dizem exatamente o que o usuario errou v249: v249: Recuperacao de senha: sentinela da conta de e-mail, retry e contadores no painel v248: v248: v989: botao de video vermelho (especificidade CSS) v247: v247: v989: caminhos aprenda com video / lendo (comentario) v246: v246: v989: caminhos aprenda com video / lendo (ajuste visual) v245: v245: v989: Aprenda H2B/H2A vira BLOCO 0 da aba + dois caminhos (video/lendo) v244: v244: v988: aba TUDO QUE AGENCIAS COBRAM + videos do Diego (hifen H-2B) v243: v243: v988: aba TUDO QUE AGENCIAS COBRAM + videos do Diego (ajustes da revisao) v242: v242: v988: aba TUDO QUE AGENCIAS COBRAM + videos do Diego (guarda XSS) v241: v241: v988: aba TUDO QUE AGENCIAS COBRAM + videos do Diego (ajustes i18n e render) v240: v240: v988: aba TUDO QUE AGENCIAS COBRAM + videos do Diego v239: v239: Admin: testes fora do caixa por heranca, pagantes unificados, memoria de modelos da IA v238: v238: Admin sem dialogos nativos, teste fora da receita, pre-check com retry v237: v237: Painel admin: pre-check com retry/diagnostico, teste fora da receita, modal no lugar de confirm v236: v236: Painel admin de empresa: grupos, guia por tela, glossario, cadastros por regiao v235: v235: Anúncio por cópias: trava mestra, cópia ilimitada por padrão v234: v234: Anúncio a cada N cópias (plano grátis) + AdSense v233: v233: Anúncio a cada N cópias (plano grátis) + AdSense v232: v232: Anúncio a cada N cópias (plano grátis) + AdSense v231: v231: plano atualiza ao vivo no app sem deslogar e e-mail de plano ativado v230: v230: botão reprocessar pré-checks com erro no painel Pedidos v229: v229: anúncio alerta contra golpes: tela cheia, 1x por dia, contador verde de 10s e X redondo v228: v228: datas, números e dinheiro no padrão do idioma escolhido (EUA em inglês) v227: v227: mapa do admin: azulejos carregam (service worker não intercepta outros sites) com provedor reserva v226: v226: site em 3 idiomas (PT/EN/ES) com botão de idioma, mapa de usuários no admin v225: v225: automático pausado por autenticação ganha botão grande Reconectar meu Gmail v224: v224: cadastro simples (sem nascimento nem passaporte) e mapa de cadastros no painel do dono v223: v223: cadastro simples (sem nascimento nem passaporte) e mapa de cadastros no painel do dono v222: v222: Baixar App com instrução fixa, espaço reservado do banner H-2A, contagem do cartão igual à da lista v221: v221: lista com retry automático, landing com aplicar grátis em destaque, admin copia mensagem de WhatsApp v220: v220: admin: botão para desligar a conferência automática da H-2A v219: v219: Listas: barra compacta (lupa/filtros/ordenar), cards enxutos, botão ? com X diário e guia 'Do zero ao embarque' v218: v218: Vaga no celular: toque em qualquer ponto abre os detalhes completos + botão Ver todas as informações e localização v217: v217: Listas de vagas com o mesmo padrão (Janeiro→abril, Julho→outubro, H-2A) e ícones novos v216: v216: Listas de vagas com o mesmo padrão (Janeiro→abril, Julho→outubro, H-2A) e ícones novos v215: v215: Listas randomizadas: estado antigo do filtro de e-mail ignorado v214: v214: Listas randomizadas: sem filtro só com e-mail, botão ? com calendário, passo a passo grátis v213: v213: Listas randomizadas: caixinha Já enviei pra todos, painel minimizável, card de boas-vindas e data de início neutra nas listas antigas v212: v212: Marcadas grátis aparecem na aba Enviadas, com Desfazer e Desmarcar todas v211: v211: Aba Listas randomizadas: copiar e-mail grátis, caixinha Já enviei, ordem embaralhada e boas-vindas v210: v210: v987: H-2A 5.000 acompanhamento ao vivo (ajustes da revisao) v209: v209: v987: H-2A 5.000 com log proprio, rodada em segundo plano e historico em disco v208: v208: v986 ordem do automatico so aleatoria v207: v207: v986 sem encaixe, Melhor pra mim, Vagas pra voce e Radar v206: v206: v985 editor so com PDF titulo e corpo (ajuste) v205: v205: v985 editor so com PDF titulo e corpo v204: v204: v984 correcoes da revisao do v983 v203: v203: v983 sem curingas nos e-mails (ajuste) v202: v202: v983 sem curingas nos e-mails v201: v201: v981 guia público /aprenda v200: v200: SEO: hub /vagas-h2b linkado no bloco de guias da home v199: v199: SEO: home com H1/H2 H-2B, marca 'H2B Apply' visível, JSON-LD WebSite/Organization e bloco de guias com links rastreáveis v198: v198: Admin: menu enxuto de 14 para 9 botões, telas parentes viram sub-abas dentro da tela-mãe v197: v197: Admin: selo de PIX antigo no pedido, quanto cada usuário pagou a cada sócio na ficha, gráfico de 12 meses no DRE v196: v196: Admin: Pagantes com renovações previstas, MRR e churn (quem venceu e não renovou, com WhatsApp) v195: v195: Admin: aba Backups & Saúde (criar/ver/restaurar backup, erros graves que sobrevivem ao reinício, resumo de ontem) v194: v194: Admin: aba Robôs & Envios (operação ao vivo: online, fila, motivo do robô parado, reiniciar/parar/corrigir) v193: v193: Admin: aba Robôs & Envios (operação ao vivo: online, fila, motivo do robô parado, reiniciar/parar/corrigir) v192: v192: Admin: Pedidos com alertas/filtros/pagamento por fora + Usuários com ficha completa, filtros, R$ pago, envios e dias de presente v191: v191: Admin: Pedidos com alertas/filtros/pagamento por fora + Usuários com ficha completa, filtros, R$ pago, envios e dias de presente v190: v190: Admin: Pedidos com alertas na lista (comprovante repetido, trocou comprovante, provisório vencendo), filtros, paginação, motivo em modal e pagamento feito por fora v189: v189: Admin: Pedidos com alertas na lista (comprovante repetido, trocou comprovante, provisório vencendo), filtros, paginação, motivo em modal e pagamento feito por fora v188: v188: Admin: painel de dinheiro (Visão do Dono, Livro-caixa, Sócios 50/50, Pagantes, Conferência, DRE) + comprovante dentro do painel v187: v187: Admin: painel de dinheiro (Visão do Dono, Livro-caixa, Sócios 50/50, Pagantes, Conferência, DRE) + comprovante dentro do painel v186: v186: Design: auditoria visual no Chromium — rodapé fixo magro no celular, gate com 1 ação principal, aba ativa inequívoca, datas em DD/MM/AAAA, tema escuro do Próximo passo v185: v185: H-2A: card 'atualizada em' + planilha rolante 5.000 v184: v184: H-2A: card 'atualizada em' + planilha rolante 5.000 v183: v183: H-2A: card 'atualizada em' + planilha rolante 5.000 v182: v182: Landing: Instagram + botão grande Entrar ou criar conta na 1ª dobra v181: v181: Landing: Instagram + botão grande Entrar ou criar conta na 1ª dobra v180: v180: Perfil: card do Gmail de envio (plano ativo conecta; sem plano vê o aviso) v179: v179: Admin: selo '🔑 pediu senha nova (sem e-mail)' na lista de Usuários v178: v178: Recuperar senha: busca do admin por telefone/Gmail, aviso de e-mail do site falhando, cadastro reconhece variante do Gmail, atalhos no 409 v177: v177: Recuperar senha: revisão aplicada (teto de envios não zera, mensagem sem contagem, usuário no aviso de sucesso) v176: v176: Recuperar senha por nome de usuário OU e-mail, painel acha cliente por e-mail/telefone, Gmail caiu visível, código sobrevive a deploy v175: v175: Recuperar senha por nome de usuário OU e-mail (aceita Gmail sem pontos), código sobrevive a deploy, suporte à mão v174: v174: Gmail: botão grande de conectar/reconectar (cabeçalho, Início, erro do envio, plano liberado) + queda do Gmail detectada v173: v173: Gmail: botão grande de conectar/reconectar (cabeçalho, Início, erro do envio, plano liberado) + queda do Gmail detectada v172: v172: Instagram @h2bapply em destaque (card na Home abaixo das ações/avisos, perfil oficial no hero + seção de fechamento na landing, rodapé) + banner laranja do site antigo removido (dono, 09/10/2026) v168: v168: Planos: barra de dias pelo intervalo real ativação→vencimento (achado da revisão) v167: v167: Planos: validade soma ao plano atual, confirmação explica a liberação provisória, tutorial com o nome real do botão v166: v166: Planos: refinamentos da pesquisa (botão com valor, validade em data no card, aviso anti-golpe do Pix, dica do comprovante) v165: v165: Planos: período de 15 dias (metade do 30d) + seletor de período, preço por dia, resumo 'confira sua escolha' e confirmação explicativa v164: v164: Central Aprenda H-2B/H-2A: renomeia tag de versão v173→v961 v163: v163: Central Aprenda H-2B/H-2A: nova view + CSS v162: v162: 🎯 v352: prateleira 'Vagas pra Você' ligada na Home v161: v161: selos MAIS NOVA e INVERNO se sobrepunham na faixa de planilhas v160: v160: botão Candidatar-se coberto pelo bottom-nav em vaga com descrição longa v159: v159: SEO: meta tags da home, JobPosting/página pública de vaga, 2 páginas de conteúdo novas e sitemap completo v158: v158: admin: modal Detalhe do usuario ganha secao Jornada (achado de auditoria continua: journey/:email nunca era chamado, unico lugar que registra POR QUE o automatico de um pagante parou) v157: v157: admin: botao Detalhe por usuario abre financeiro-usuario (achado de auditoria continua: rota existente, fonte unica de plano/pedidos/creditos/risco, sem nenhuma tela) v156: v156: admin: link de Auditoria na sidebar (achado de auditoria continua: audit log/revert sem nenhuma tela, promessa da UI descumprida) v155: v155: admin: link de Avaliacoes na sidebar (achado de auditoria continua: moderacao de reviews sem nenhum link, ~150 releases invisivel) v154: v154: fix: busca de vagas nao corrompe mais texto com $ especial (v315) v153: v153: fix critico: substituicao de template nao interpreta mais $ especiais (v314) v152: v152: admin: modal de plano VIP reconhece conta legada pro (v312) v151: v151: a11y: cards de arquivo vinculado do Editor de Perfil ilegiveis no tema escuro (v304) v150: v150: alertas/badges: contraste WCAG AA no tema escuro (9 classes) v149: v149: admin.html: corrige contraste WCAG AA do token --t3 v148: v148: auth-gate: contraste de placeholder + labels no login (a11y) v147: v147: casca do app pos-login: landmarks header/nav/main (a11y) v146: v146: landing: landmarks header/main (a11y) v145: v145: autocomplete=tel nos campos de WhatsApp de Perfil e checkout v144: v144: limpeza: remove .btn-ghost morto (admin.html) v143: v143: ag-s-user: remove inputmode=email indevido (UX mobile do cadastro) v142: v142: limpeza: remove toggleFaq()/.faq-item mortos v141: v141: cv-slot: contraste WCAG AA no tema escuro (fluxo de candidatura) v140: v140: stab-cnt: contraste WCAG AA no tema escuro v139: v139: m-cd-pill: acessibilidade por teclado no toggle de proteção de envio v138: v138: mob-back: armadilha de teclado no detalhe de vaga mobile v137: v137: comp-drop-area: acessibilidade por teclado no upload do comprovante v136: v136: review-stars: keyboard a11y (role=button + aria-pressed) v135: v135: admin.html: labels ganham for= (a11y) v134: v134: corrige preview de capturas reais do hero (mobile e desktop): imagem principal e miniaturas apareciam esticadas verticalmente v133: v133: corrige texto/CTA do cadeado de e-mail (dizia 'plano ativo', mas desde o v277 o gate é só sessão logada; agora orienta a reentrar) v132: v132: v281: Escape fecha os 7 overlays que só fechavam no clique-fora (Editor de Perfil, Confirmação Automático, Modal Robô, Log, Tour, Menu, Excluir Conta) v131: v131: v280: width/height em todas as 19 fotos reais da landing (hero + galeria) contra CLS v130: v130: v279: modal de candidatura vira dialog acessível (role/aria-modal, gestão de foco, Escape fecha) v129: v129: v278: card de vaga (.jcard) agora é focável e ativável por teclado (role=button tabindex=0) v128: v128: v277: e-mail do empregador visível pra qualquer usuário logado (free inclusive) — só anônimo continua mascarado v127: v127: v276: vaga sem e-mail do empregador escondida por padrão (servidor + radar) v126: v126: 5 ícones ilustrados 3D fornecidos pelo dono: favicon/apple-touch-icon/PWA icons, avatar padrão, ícones dos cards Robô automático/Envio Manual/Anti-duplicata v125: v125: Achado de auditoria: remove img/hero-liberty-lighthouse.jpg (placa 'MARTHA'S VINEYARD', viola ordem do dono) — reusa hero-liberty-skyline.jpg no rodapé de marca da Home v124: v124: Corrige typo residual 'todo os EUA' no fallback HTML estático do badge da Home (achado da auditoria batch2) v123: v123: 16 labels ganham for= apontando pro id do campo correto (Perfil, Doação/Planos, Envio Manual, Termos, WhatsApp obrigatório) v122: v122: Corrige contraste do token --t3 (tema claro) de ~3.8:1 pra ~4.65:1, atingindo o mínimo WCAG AA v121: v121: Consolida regras duplicadas .app-hdr/.hdr-right em uma única definição cada (sem mudança visual — verificado) v120: v120: Alvo de toque 44px (mobile) nos botões de fechar Preflight, Filtros e Detalhe do Log v119: v119: Corrige typo de concordância no badge da Home: 'todo os EUA' → 'todos os EUA' v118: v118: A11y: aria-label em botões só-ícone restantes (footer fixo, busca, ícone de perfil, tour, modal automático), contraste do footer fixo, alvo de toque 44px nos ícones sociais, alt no preview de comprovante v117: v117: v257: 4 stat-cards da Home ganham role/tabindex/aria-label + Enter/Espaço ativam qualquer role=button (listener delegado) — antes só Tab focava, nenhuma tecla ativava v116: v116: v256: filtro Pulados nos Logs do Automático — faltava a <option> no select, clicar no card não filtrava nada v115: v115: v255: texto da Home trocou 3 cidades vizinhas de Massachusetts (Martha's Vineyard/Cape Cod/Nantucket) por Texas/Flórida/Colorado — o site representa vagas em TODOS os estados dos EUA, ordem do dono v114: v114: v254: peInsertSubjVar corrigido — inseria variável sempre no ÚLTIMO campo de assunto, não no que o usuário estava editando (podia corromper candidaturas reais) v113: v113: v253: nomes de arquivo versionados (banner-h2bapply-completo-v2.jpg, promo-vagas-lighthouse-v2.jpg) em vez de ?v=2 na query — imune a qualquer CDN/proxy que ignore query string no cache; investigação confirmou que git/deploy já estavam corretos (v250+v252), mas nome novo elimina de vez a hipótese de cache por URL v112: v112: v252: cache-busting ?v=2 nas 2 imagens editadas do v250 (banner-h2bapply-completo.jpg + promo-vagas-lighthouse.jpg) — Cache-Control de 7 dias podia segurar os bytes antigos v111: v111: atualização dos arquivos servidos ao cliente (sem nota — descreva a mudança da próxima vez) v110: v110: v243: vitrine da Home troca 'Envios Hoje'/'Automáticos' (zeravam todo dia até o 1º envio) por janela de últimos 7 dias — nunca mais passa impressão de robô parado do lado da venda do automático 24/7 v109: v109: v242: título 'Em 3 passos' corrigido pra 'Em 4 passos' — contradizia os 4 passos numerados logo abaixo na seção Como Funciona v108: v108: v241: corrige texto cortado (@andri..., @dieg..., Co-fundad...) nos cards de fundadores da Home — removido CSS duplicado morto + ellipsis trocado por wrap + cards empilhados em vez de espremidos lado a lado v107: v107: v240c: comprovante de pagamento streamado direto-pro-disco (token curto em vez de base64 no JSON gigante do pedido) v106: v106: v240b: upload de currículo/cover streamado direto-pro-disco (sem base64/JSON) — evita bufferizar o PDF inteiro na RAM em pico de uploads simultâneos v105: v105: v238b: hero + 19 prints reais da landing (envio manual em destaque + carrossel) v104: v104: v237s: remove rota morta set-auto-limit; v237t: /api/disconnect exige POST v103: v103: v237r: botao Sair na sidebar do usuario + botao Voltar ao site no admin (sem deslogar) v102: v102: v237q: código de verificação por e-mail nao chegava em reenvio rapido + texto mais curto v101: v101: v237p: dias restantes por dia civil BRT (diasRestantesCanonico), nunca Math.ceil de milissegundos v100: v100: v237o: guarda contra view desconhecida em sv() + atalho do manifest.json corrigido (?tab=seasonal -> ?tab=jobs) v99: v99: v237g: #auth-gate ganha X/clique-fora/Escape pra fechar + seta mais visivel (achado ao vivo do dono) v98: v98: v237f: validacao de WhatsApp alinhada (>=10 digitos) em startAuto e wppRequiredSave v97: v97: v237e: DOCS nao atualizava apos upload no editor de perfil v96: v96: v237c: PDF orfao em outros perfis apos excluir curriculo/cover letter v95: v95: v237b: race condition em loadSheetMeta() (troca de aba/busca/filtro descartava resposta velha em vez de misturar vagas erradas) v94: v94: v237: jsonSafe em doSend/saveProfile/_manualCdSave/_removeSenderEmail + trava de duplo-clique em vip/set-expiry v93: v93: v236: checkStatus() tenta reconectar até 3x antes de deslogar — 1 falha isolada de rede não jogava mais usuário pagante pra tela de login v92: v92: v232: excluir perfil confirma com o servidor antes de mostrar sucesso — a recusa de apagar o último perfil restante não finge mais que apagou v91: v91: v231: badge de perfil deixa de mentir — UPROFILES/U.profiles não são mais zerados quando uma checagem de perfil (Automático, painel do modal) esbarra numa sessão caída; Currículos nunca mais mostra 'nenhum perfil' com dado bom em cache v90: v90: v230: remetente manual bloqueado pelo Google é recusado com aviso claro (nunca mais cai pro principal em silêncio); dropdown 'Enviar por' não mostra mais conta bloqueada v89: v89: v229: doClearHist() confirma com o servidor antes de mostrar 'Resetado' — não fica mais dizendo que resetou quando falhou v88: v88: v227+v227b: pauseAuto/resumeAuto/stopAuto checam resposta do servidor antes de mudar UI; loadPlanos() com retry automático (3x) antes de mostrar erro na página de Planos v87: v87: v225: corrige erro técnico cru no login quando o servidor reinicia (deploy no Render) e ajusta texto da Central de Tutoriais pra não prometer foto que não existe em todo item v86: v86: v224: corrige 3 bugs reais do modal Filtrar vagas — Limpar tudo dessincronizado (rascunho x aplicado), race condition na contagem ao vivo e busca vazia zerando resultado v85: v85: v223: remove por completo a aba Vagas ao Vivo e a busca em tempo real ao DOL — o site só usa planilhas a partir de agora v84: v84: v221: corrige 2 achados da auditoria ao vivo pós-v220 (badge de aquecimento do Gmail admin sem sentido e label VIP Infinito colada no plano Máximo por engano do rename do v218) v83: v83: v220: remove por completo o sistema de código de migração VIP do site antigo (ordem do dono, 20/09/2026) v82: v82: v218: reestruturação de Planos — nomes/preços/limites novos (Manual/Turbo/Máximo), design com diamante SVG e FAQ, varredura técnica completa v81: v81: v218: prep pra reestruturação de Planos (preços/nomes/limites novos, diamante SVG, FAQ) v80: v80: v217: robôs de planilha (enriquecimento, vagas novas H-2A, H-2A/H-2B do mês) viram 100% manuais — sem agendamento automático nenhum, só clique do admin v79: v79: v216: hero da landing reorganizado — trocada a arte quebrada (Estátua da Liberdade cortada/com erro de português) por um preview clicável de capturas reais do site, e a seção 'Veja o site por dentro' subiu pra logo depois do hero v78: v78: v215b: banner grande e chamativo na landing (pre-login) apontando pro ambiente antigo (h2bapply.onrender.com), pra quem ainda tem dias VIP la v77: v77: v215: interruptor de emergencia de compra nova desligado por padrao (dominio h2bapply.com migrado de verdade pra este ambiente) + banner VIP do site antigo sempre visivel e chamativo (Planos + Home) v76: v76: v214: bloqueio de compra nova (prep migração de domínio h2bapply.com→ambiente novo) — banner + link explícito pro site antigo v75: v75: v213: corrige tag <div class="jcard"> sem fechar na aba ao vivo do DOL — Envio Manual travava em 'Selecione uma vaga' (bug pré-existente, achado ao vivo) v74: v74: v212: landing ganha screenshots reais do site ('Veja o site por dentro') no lugar da animação falsa 'Veja em ação' v73: v73: v211: remove filtro/faceta 'Status no DOL' (Certified/Pending/Withdrawn/Denied/Expired) — regra 0.2 cobre também filtro pago, não só badge grátis v72: v72: v209: admin não vê mais 'Grátis'/'Sem plano ativo' no Perfil (isAdminVip não depende dos relógios de VIP) v71: v71: v210: remove badge Ativa/Inativa dos cards e detalhe de vaga (regra 0.2 — nenhum status de vaga pro usuário, dado nunca reconferido) v70: v70: v208 — o robô de frescor foi retirado (vaga enriquecida uma vez só, nunca mais reconsultada) e a aba Planilhas & Robôs parou de falar em frescor v69: v69: v207 — robô de vagas novas H-2A cai pro dia anterior quando o DOL ainda não publicou o arquivo de hoje (erro honesto + nova tentativa em 1h); aba Notificações mostra a URL de retorno que precisa estar no Google Cloud Console e o erro do Google volta pro painel com o passo a passo v68: v68: v206 — códigos de migração VIP: quem tinha VIP no site antigo resgata os dias que sobraram na aba Planos com um código de uso único preso ao Gmail; painel admin ganhou a aba Códigos de migração (criar, importar em lote, mensagem de WhatsApp pronta) v67: v67: escape por expressao no innerHTML (XSS) e funcao morta showBanner removida v66: v66: CSS morto removido do index.html e dois ReferenceError de produção corrigidos (Home e app.js inteiro) v65: v65: v201 lote 19 — guardas da suíte que realmente guardam (o service worker agora é vigiado por impressão digital do front, não por um número que só cresce) v64: v64: v199 lote 18 — faxina no servidor: saiu tudo que sobrava da época em que o app lia a caixa de entrada (o app só envia), junto com o índice que era escrito a cada candidatura pra ninguém ler e dois vigias que só existiam no papel. v63: v199 lote 17 — o site é português fixo de verdade: uma conta que tivesse ficado em inglês (sem nenhum botão na tela pra voltar) volta sozinha pro português, e o dicionário perdeu 235 textos que nenhuma tela usava. v62: v198 lote 16 — faxina no front: o sistema de "Modelos de e-mail" (morto desde que o site parou de escrever texto pelo usuário) saiu inteiro, junto com 31 funções que ninguém chamava; o selo de plano do topo agora diz o que a conta realmente pode fazer hoje (quem só tem o robô não aparece mais como VIPro); o ícone do perfil deixou de ir cru pra tela; e o tema do atalho de teclado parou de brigar com o do botão. v61: v197 lote 15 — o site parou de prometer o que o programa não faz: sumiram "prioridade máxima na fila", "aumenta seu limite diário" e o robô de 400/dia; o intervalo do robô virou o REAL (~7 min, não 5–6) inclusive na previsão de quando a fila termina; o aviso de Gmail fala dos planos de verdade (VIP/VIPro 1 conta, DoublePro 2) e quem já paga não lê mais "assine um plano" ao bater o limite do dia. v60: v195 lote 14 — o proxy aberto pro site do DOL (que qualquer um podia usar com o IP do nosso servidor) foi removido, e o service worker parou de tratar /proxy como rota. v59: v195 lote 13 — reconectar o Gmail volta a ligar o robô sozinho (de onde parou) e as instruções de pausa por autenticação apontam pro cartão que existe, nos 3 idiomas; o selo 🌱 de aquecimento do Gmail principal finalmente aparece no Perfil e conta a partir do dia da CONEXÃO. v58: v189 lote 7 — o site parou de prometer notificação que não existe: o convite de push sumiu (o app nunca mandou nenhuma), e o 📡 Radar virou o que sempre foi de verdade, um filtro salvo que conta as vagas novas pra você ver quando abrir. v57: v188 lote 6 — painel admin com histórico de pedidos (aprovados/cancelados, por quem e por quê), plano do usuário por botão (somar dias, definir vencimento, revogar) e a lista de pagantes com o robô parado. v56: v187 lote 5 — quem já pagou nunca mais lê "assine de novo": o gate de plano (manual, automático e o toast do robô pausado) mostra que o pedido está com a equipe quando a janela provisória vence com o pedido ainda pendente. v55: v185 lote 3 — a jornada do pedido aparece: ativação provisória reflete na tela sem F5, pedido cancelado avisa o motivo na Home (com WhatsApp direto), "Próximo passo" leva quem não tem plano pra Planos e o passo 2 da compra só CONFIRMA os dados do cadastro. v54: v182 lote 10 — e-mail do empregador só viaja inteiro pra plano ativo; sem plano a vaga mostra "🔒 liberado com plano ativo" no lugar do endereço. v53: v182 lote 9 — filtro sem dado avisa em vez de sumir, × pra limpar a busca, alvos de toque de 44px, painel com foco/Escape/aria-pressed, ponte "usar os filtros da minha busca" no robô e 📡 Radar guardando os filtros inteiros. v52: v182 lote 8 — painel Planilhas & Robôs mostra o progresso REAL da alimentação (N/N completas · o que falta em cada planilha) em vez de "100%". v51: v181 — acabamento visto no Chromium (seção de plano pago não abre mais vazia; frase da dimensão de 1 valor só em PT correto). v50: v181 lote 7 — cargo por FAMÍLIA na lista de filtros (as 3 grafias de "Landscape Laborer" viraram 1 opção de 2.360; a H-2A caiu de 723 cargos pra 38 famílias) com o rótulo humano da grafia mais frequente. v49: v181 lote 6 — filtros novos que os dados sustentam: experiência exigida ("não exige experiência"), temporada (esconde por padrão a que já terminou, com chip "mostrar"), tipo de visto, mês de início COM ANO e a regra de dimensão com 1 valor só. v48: v181 lote 5 — a tela conta a mesma história que o servidor: busca do manual dentro do motor de filtros (painel e lista com o MESMO número), lista vazia que explica a causa, badge espelhando o motor, status do DOL em português, "Começa logo"/"Recentes" ordenando por data de verdade e painel que avisa em vez de girar pra sempre. v47: v180 — planilha importável pelo painel (botão Importar JSON), seed enriquecido vence esqueleto em /data, selo "MAIS NOVA" só pra planilha com e-mail (a sem e-mail aparece "em preparação"). v46: v179 lote 3 — busca honesta: a categoria parecida virou sugestão clicável na lista ("também há N em 🏗️ Construção"). v45: v179 lote 1 — chave canônica de cidade (rótulo "LaBelle · Flórida" no painel e nos chips) e $12/$15 na régua de salário. v44: v177-FIX8 — badge de plano do Perfil pela fonte única honesta (VIPro com 0 manuais/dia sumiu). v43: v177-FIX6 — convite de currículo/aviso de WhatsApp voltam a aparecer em LOGIN (não só no cadastro), logout limpa sessionStorage compartilhado, rótulos honestos no painel admin. v42: v177-FIX2 — 2ª leva de correções da auditoria de 135 agentes (ícone de perfil sem esc() no painel automático — XSS). v41: v177-FIX — 1ª leva de correções da auditoria de 135 agentes (robô parado invisível pro admin, aviso de compra vazando pra e-mails auxiliares, toggle de aviso não desligava de verdade, admin sem senha resetável por golpe, admin duplicado, tutorial com número errado). v40: v176 — bootstrap do e-mail de admin no cadastro (pula o código quando o e-mail digitado é de admin, aviso "confirmado automaticamente" no front). v39: v175b — e-mail admin do dono (andrio.usa2026) e do Diego como padrão; avisos de compra só pros 2 sócios (rótulo na aba Notificações). v38: v175 — cadastro com e-mail verificado por código, recuperação de senha, janela pós-cadastro, editor 3+3, aviso do e-mail no Gmail, aba Notificações. v37: v174b — log humano dos robôs na aba. v36: v174 — aba "Planilhas & Robôs" no painel admin (alimentação automática das planilhas: coleta DOL, enriquecimento, frescor, vagas novas H-2A, planilhas do mês).
// Impressão digital dos arquivos servidos ao cliente (index.html + admin.html + app.js + h2b-extras-user.js)
// no momento deste bump. O smoke recalcula e compara: se diferir, a suíte
// falha pedindo `npm run sw-bump`. NUNCA edite este valor à mão.
const CACHE_FRONT_FINGERPRINT = "649a8223d3df2d44";
// v31 (histórico): // v31: v172h (dono, 12/09/2026 — "verifique todo o site, tem muitas regras soltas, tudo errado... eu não quero nada do site antigo") — varredura geral por copy stale: FAQ da Home e da landing (h_faq_qty, como-usar.html) diziam "plano gratuito: 20 manuais + 10 automáticos por dia" e "não precisa pagar, 10 automáticos grátis pra todo mundo" — contradizia de frente a regra de zero envio grátis; JSON-LD de SEO também prometia envio grátis limitado (falso). Corrigido nos 3 idiomas + tour + landing + JSON-LD, e mais 2 lugares que descreviam "planos VIP" como se incluíssem automático (é só manual — VIPro/DoublePro é que incluem).

// Recursos estáticos que ficam em cache para uso offline.
// HTML NÃO entra aqui — ver motivo acima (cookie de sessão).
// v171 (auditoria mobile 09/09): as 2 URLs aqui embaixo NUNCA batiam com o
// que o index.html realmente pede — a fonte de ícones (889KB, a maior peça
// estática do app) vinha de um CDN que o HTML não usa mais (ele carrega
// /vendor/tabler-icons.min.css local), e a URL do Google Fonts estava
// incompleta (faltava a família Sora e os parâmetros de peso corretos).
// Resultado: nenhuma das duas nunca era reaproveitada do cache do SW —
// corrigido pra bater exatamente com os <link> reais do <head>.
const SHELL_URLS = [
  "https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;0,9..40,800;1,9..40,400&family=Sora:wght@700;800&display=swap",
  "/vendor/tabler-icons.min.css",
  "/vendor/fonts/tabler-icons.woff2",
];

// ── Instalação: pré-carrega o shell ──────────────────────
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        SHELL_URLS.map((url) =>
          cache.add(url).catch((err) => {
            console.warn("[sw] Cache miss:", url, err.message);
          })
        )
      );
    })
  );
  // Ativa imediatamente sem esperar tabs antigas fecharem
  self.skipWaiting();
});

// ── Ativação: remove todos os caches de versões anteriores ───
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== CACHE_NAME)
            .map((k) => {
              console.log("[sw] Removendo cache antigo:", k);
              return caches.delete(k);
            })
        )
      )
      .then(() => self.clients.claim())
  );
});

// ── Fetch: estratégia por tipo de requisição ─────────────
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);

  // Só intercepta GET
  if (e.request.method !== "GET") return;
  // Ignora extensões do Chrome
  if (url.protocol === "chrome-extension:") return;

  // ── APIs e OAuth → sempre network, sem interceptar ──
  // (v195 lote 14: o /proxy saiu daqui junto com a rota — proxy aberto pro DOL
  // com o IP do servidor, sem sessão nem limite, e sem nenhum chamador.)
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/oauth/")
  ) {
    return;
  }

  // ── HTML → sempre network, NUNCA cacheia ──
  // Cookie h2b_session é definido via Set-Cookie no /oauth/callback.
  // Se o SW devolver o HTML do cache, o cookie não acompanha a requisição
  // de /api/status → app considera deslogado → loop de login.
  if (
    url.pathname === "/" ||
    url.pathname === "/index.html" ||
    (e.request.headers.get("accept") || "").includes("text/html")
  ) {
    e.respondWith(
      fetch(e.request).catch(() =>
        // Fallback offline: tenta cache como último recurso
        caches
          .match("/index.html")
          .then((r) => r || new Response("Offline", { status: 503 }))
      )
    );
    return;
  }

  // ── Fontes e ícones CDN → Stale-while-revalidate ──
  // Serve do cache imediatamente (fast), revalida em background.
  if (
    url.hostname.includes("fonts.googleapis.com") ||
    url.hostname.includes("fonts.gstatic.com") ||
    url.hostname.includes("jsdelivr.net") ||
    url.hostname.includes("unpkg.com")
  ) {
    e.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(e.request);
        const fetchPromise = fetch(e.request)
          .then((res) => {
            if (res.ok) cache.put(e.request, res.clone());
            return res;
          })
          .catch(
            () =>
              cached ||
              new Response("", {
                status: 503,
                statusText: "Service Unavailable",
              })
          );
        // Retorna cache imediato se disponível, caso contrário aguarda rede
        return cached || fetchPromise;
      })
    );
    return;
  }

  // ── Outros sites (ex.: azulejos do mapa do admin) → NÃO intercepta: o fetch do service worker obedece o connect-src do CSP
  // e bloquearia a imagem (quadrados quebrados); o navegador carrega direto, sob o img-src.
  if (url.origin !== self.location.origin) return;
  // ── Demais recursos estáticos do próprio site → Network-first com fallback para cache ──
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});

// ── Push Notifications ────────────────────────────────────
self.addEventListener("push", (e) => {
  let data = {};
  try {
    data = e.data ? e.data.json() : {};
  } catch {
    data = {
      title: "H2BApply",
      body: e.data ? e.data.text() : "Nova notificação",
    };
  }

  const title = data.title || "✈️ H2BApply";
  const options = {
    body: data.body || "Você tem uma nova notificação.",
    icon: data.icon || "/icon-192.png",
    badge: data.badge || "/icon-192.png",
    tag: data.tag || "h2b-notif",
    data: {
      url: data.url || "/",
      sound: data.sound || "aviao",
      appId: data.appId || null,
    },
    requireInteraction: true,
    vibrate: [200, 100, 200],
  };

  e.waitUntil(self.registration.showNotification(title, options));
});

// ── Notification Click ─────────────────────────────────────
self.addEventListener("notificationclick", (e) => {
  e.notification.close();

  const notifData = e.notification.data || {};
  // v72: sem aba Respostas, o destino padrão de push é a Home (cada push
  // real — pedido confirmado, plano ativado — já manda sua própria url
  // específica; isto é só o fallback genérico).
  const targetUrl = notifData.url || "/";
  const sound = notifData.sound || "aviao";
  const appId = notifData.appId || null;

  e.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        // Se já há uma aba do app aberta: foca e navega
        for (const client of clientList) {
          try {
            const clientUrl = new URL(client.url);
            if (
              clientUrl.origin === self.location.origin &&
              "focus" in client
            ) {
              client.focus();
              client.postMessage({ type: "navigate", url: targetUrl, sound, appId });
              return;
            }
          } catch {
            /* client.url pode ser opaco em alguns contextos */
          }
        }
        // Nenhuma aba aberta → abre nova
        if (clients.openWindow) {
          return clients.openWindow(targetUrl);
        }
      })
  );
});

// ── Message Handler ───────────────────────────────────────
self.addEventListener("message", (e) => {
  if (!e.data) return;

  // Força atualização imediata: postMessage({ type: "SKIP_WAITING" })
  if (e.data.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }

  // Health check do frontend: postMessage({ type: "PING" })
  if (e.data.type === "PING") {
    e.source?.postMessage({ type: "PONG", cacheName: CACHE_NAME });
    return;
  }
});

// ── Notification Close ────────────────────────────────────
self.addEventListener("notificationclose", (_e) => {
  // Telemetria silenciosa — sem ação necessária por ora
});
