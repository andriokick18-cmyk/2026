# 📜 Instruções do projeto — H2BApply (repo "2026")

> Carregado automaticamente por toda sessão de IA neste repositório.
> Este arquivo descreve o repo **`andriokick18-cmyk/2026`** — uma
> reconstrução enxuta do H2BApply, distinta de outros repositórios do
> mesmo dono que podem ter código e regras diferentes. Nunca presuma
> que uma feature descrita para outro repositório existe aqui sem
> conferir no código real primeiro.

## O que este repo é (e não é)

Leia o `README.md` primeiro — ele é a fonte da verdade sobre o que o
produto faz. Resumo: motor de envio de candidaturas H-2B/H-2A (manual e
automático) por Gmail, cadastro/login por usuário+senha (Google só para
conectar o Gmail de envio após plano pago, via /oauth/connect-send),
perfis de currículo, compra direta de plano (Pix → comprovante →
ativação, sem moeda intermediária), painel admin de contabilidade
(também por usuário+senha, v172b). **NÃO existe** (removido de propósito nesta
reconstrução): ranking/gamificação, chat com IA, a **ABA** Cérebro Contábil do
painel, aba de Notícias, seletor de idioma, códigos promocionais,
multi-servidor, menu/drawer hambúrguer. (Os robôs de coleta/alimentação de
planilha VOLTARAM por ordem do dono em 13/09/2026 — ver regra 📋 abaixo.)

⚠️ **RESSALVA QUE VALE DINHEIRO (v204 LOTE 22)** — este parágrafo já mandou
"parar e confirmar" sobre duas peças que EXISTEM e são usadas:
- **O Gemini existe**, só que com um papel único: LER O COMPROVANTE DE PIX
  (`preCheckComprovante`, v177 — `GEMINI_API_KEY`/`GEMINI_MODEL`). É a IA que
  decide se a ativação provisória acontece. Sem a chave, o comprovante fica
  honestamente pendente de conferência manual e nada quebra. Apagar isso
  desliga exatamente a feature que o dono mandou implementar.
- **O motor contábil existe no servidor** (`computeSocios`, `computeDreMensal`,
  `_fecharMes`, `relatorioExecutivoDre`, `/api/admin/dre`, `/api/admin/socios`,
  fechamento mensal), com testes no smoke — o que NÃO existe é a ABA dele no
  `admin.html`. Ter rota sem tela é decisão pendente do dono (construir a tela
  × remover as rotas), não código morto pra apagar por conta própria.
Regra geral: antes de remover qualquer coisa desta lista, confira no CÓDIGO se
é "não existe" ou "existe sem tela" — são coisas diferentes.

Se uma tarefa mencionar qualquer uma dessas features removidas, pare e
confirme com o dono antes de reintroduzir — é bem provável que ele esteja
se referindo a outro repositório/projeto.

## Como trabalhar

1. **Corrija a causa raiz**, não o sintoma. Entenda a função inteira
   antes de editar, não só a linha do erro.
2. **`npm test` tem que passar 100% antes de todo commit** (roda
   `npm run check` + `smoke-test.js` — servidor real + fixtures, ~30s).
   O CI (`.github/workflows/ci.yml`) roda a mesma suíte a cada push.
3. **Nada de código morto**: função/rota/arquivo sem nenhum chamador real
   deve ser removido, não comentado ou deixado "por precaução".
   `npm run check` já roda `check-duplicates.js` contra função duplicada.
4. **Service Worker**: toda mudança em `index.html`/`admin.html`/`app.js`
   que altere algo visível ou executável exige subir o `CACHE_NAME` em
   `sw.js` junto — senão aparelhos ficam com JS velho em cache e a tela
   fica em branco ou desatualizada. **O comando é
   `npm run sw-bump -- "o que mudou pro usuário"`** (v199 LOTE 19): ele sobe o
   `CACHE_NAME` E regrava o `CACHE_FRONT_FINGERPRINT` (hash de index.html +
   admin.html + app.js + h2b-extras-user.js) na mesma operação. Nunca edite
   esses dois valores à mão. O smoke recalcula o hash e FALHA se o front
   mudou sem o bump — antes as 2 guardas só conferiam "a versão é ≥ v43",
   condição sempre verdadeira, que nunca pegaria a próxima mudança.
5. Commits contam o **porquê**, não só o quê. Sem emojis a menos que já
   seja o padrão do arquivo/commit sendo seguido.
6. Pesquise como sites/produtos de referência resolvem um problema de
   UI/UX antes de inventar um padrão novo — mas para qualquer conteúdo
   sobre vistos (H-2B/H-2A), só fontes oficiais (USCIS, DOL, Federal
   Register, travel.state.gov).

## Regras de produto (confirmadas com o dono — não reverter sem ordem nova)

- **Login do site (usuário comum) é usuário+senha — ZERO Google na
  landing.** v172b (dono, 12/09/2026): o PAINEL admin (`/admin`) passou a
  logar por usuário+senha — só 2 logins existem (`ADMIN_PANEL_LOGINS` em
  server.js: andrio/diego), senha em scrypt (nunca texto puro no código;
  `ADMIN_PANEL_PASS_ANDRIO`/`_DIEGO` no `.env` sobrescrevem sem mexer no
  código). A sessão criada mapeia pro `ADMIN_EMAIL`/`ADMIN_EMAIL_2` real —
  toda a lógica `isAdminVip`/`isAdminEmail` já existente continua intocada
  e vale igual, venha a sessão de onde vier (senha do painel OU login
  Google normal como um desses e-mails).
  **v172c (dono, 12/09/2026 — "não quero que tenha nenhuma ligação com o
  Google na landing page"): cadastro/login do usuário comum TAMBÉM virou
  usuário+senha** — `POST /api/cadastro` (nome, sobrenome, data de
  nascimento, cidade, estado, país, telefone, WhatsApp, usuário, senha —
  senha pode ser só números, mín. 8 caracteres desde a auditoria de
  segurança de 12/09/2026 — 4 era fraco demais pra quebra offline) e
  `POST /api/login`
  (usuário+senha), ambos em `server.js`, mesmo hashing scrypt do painel
  (`_hashPw`/`_verifyPw`). O USERNAME vira a chave `.email`/`DB_USERS` —
  regex `^[a-z0-9_.]{3,30}$` proíbe `@` de propósito (estruturalmente
  impossível colidir com um e-mail real de admin); `isAdminEmail(username)`
  é defesa extra. Conta nova nasce 100% free (sem trial), sem NENHUM
  e-mail conectado. `/oauth/start` virou um dead-end fechado (302 pra `/`,
  nunca mais abre o Google) — só existe pra não deixar um link antigo
  contornar o cadastro novo. O Google só entra em cena DEPOIS: quando a
  pessoa tem plano pago ativo e clica em enviar automático/manual, um
  botão abre `/oauth/connect-send` (gated por `isVipActive`) pra conectar
  o Gmail de ENVIO — com aviso obrigatório (modal `#gwm`,
  `showGmailConnectWarnModal`) de que esse e-mail é PERMANENTE (usado
  tanto no manual quanto no automático, nunca pode ser trocado depois).
  PROIBIDO reintroduzir login/cadastro por e-mail+Google na landing sem
  ordem nova do dono — se precisar recuperar uma conta Google antiga (de
  antes do v172c, sem senha) ou repor senha esquecida, é o admin quem
  carimba uma senha nova pela aba Usuários (botão 🔑, `POST
  /api/admin/set-password` em server.js), nunca reabrindo `/oauth/start`.
- **Compra direta de plano, preço sempre do servidor.** `GET /api/planos`
  é a fonte única de preço/limites; `POST /api/pedido` recalcula o valor
  oficial no servidor e NUNCA confia num `valorTotal` vindo do cliente.
  Consentimento (`consentimento:true`) é obrigatório pra usuário comum e
  fica registrado com timestamp/versão dos termos.
- **Ativação provisória automática é intencional** (dono, 21/07/2026):
  se o comprovante bate o valor do plano, o usuário é ativado NA HORA por
  alguns dias (janela provisória, `autoAtivarProvisorio` em server.js) —
  mas o pedido continua "pendente" na aba Pedidos do admin, e a
  confirmação humana continua SEMPRE obrigatória pro período cheio. Isso
  não é bug — é intencional, para não fazer o usuário esperar a revisão
  manual pra começar a usar. Cancelar um pedido nesse estado (comprovante
  falso, por exemplo) já revoga o plano provisório automaticamente — ver
  `if(pd.autoAtivado && !pd.ativadoEm)` na rota `PATCH /api/pedido/:id`.
  O painel (`admin.html`) destaca esses pedidos com selo "já ativo
  (provisório)" e sobe eles pro topo da lista — mantenha isso ao mexer
  na tela de Pedidos Pendentes.
- **Chave Pix**: uma só, consolidada, vive em `PIX_KEY`/`PIX_NAME` no
  `app.js`. Desde 12/09/2026 (ordem do dono) é a chave aleatória do Diego
  (`PIX_NAME='Diego Cardoso'`) — todo dinheiro cai no nome dele agora, não
  mais no Andrio. Não reintroduzir múltiplas chaves nem voltar pro Andrio
  sem ordem nova.
- **Português fixo**: o app não tem seletor de idioma nem detecta idioma
  do navegador — é só em português, de propósito.
- **📧 Cadastro com e-mail verificado + conta de notificações (v175, dono,
  13/09/2026 — "cadastro precisa ser obrigatoriamente preenchido completo;
  apenas 1 WhatsApp; a pessoa só pode concluir o cadastro depois de
  verificar o seu email; SuporteH2bapply@gmail.com vai ser o e-mail do
  site que envia os códigos")**: (1) `mod-notif.js` guarda UMA conta
  Google conectada pelo admin (Admin → Notificações → Conectar conta
  Google, rota `/oauth/notif-connect`, state `__notif__` no
  `/oauth/callback`, só escopo gmail.send, refresh_token cifrado em
  `DATA_DIR/notif_account.json`) e é a ÚNICA origem de e-mail do sistema:
  código de confirmação do cadastro, código de recuperação de senha e o
  aviso de pedido novo pros e-mails de admin (com comprovante anexado;
  toggle na aba). Usuário NÃO recebe nenhum outro e-mail (sendNotifEmail
  segue no-op). No `npm test` nada sai pra internet: o módulo grava em
  `notif_outbox.json` e o smoke lê o código de lá (`/api/test/notif-
  conectar` conecta uma conta falsa, só com TEST_LOGIN_TOKEN). (2) Código
  de 6 dígitos, 5 min, hash na memória, 5 tentativas, 60s entre envios, 3
  envios/15min por e-mail, 30 pedidos/h por IP; confirmar devolve um token
  HMAC (e-mail + finalidade + 30 min) que `POST /api/cadastro` EXIGE
  (`emailToken`). (3) `/api/cadastro` obriga TODOS os campos (nome,
  sobrenome, nascimento DD/MM/AAAA real 16-100 anos, cidade, estado, país,
  WhatsApp ≥10 dígitos — vira `phone` também, campo Telefone separado
  MORREU —, Gmail `…@gmail.com` único entre contas: é o Gmail que envia
  as candidaturas, guardado em `emailContato`/`emailVerificadoEm`).
  Username reservado (andrio/andrew/diego) só nasce admin se o e-mail
  confirmado for de admin (fechou a janela "quem cadastrar primeiro leva o
  admin"). `/api/login` aceita o e-mail cadastrado no lugar do usuário.
  (4) Recuperação: `POST /api/senha/enviar-codigo` (resposta GENÉRICA,
  sem enumeração) + `POST /api/senha/redefinir` (código + senha ≥8,
  derruba todas as sessões antigas). (5) `/oauth/connect-send` manda
  `login_hint=emailContato` e o callback RECUSA (com revoke) Google
  diferente do e-mail cadastrado; o modal `#gwm` mostra o endereço em
  destaque ("ENTRE COM ESTE E-MAIL"). Conta legada sem `emailContato`
  segue a regra antiga. (6) O wizard de onboarding de 6 passos foi
  REMOVIDO (pedia de novo o que o cadastro já pede); no lugar, a janela
  `#cv-prompt-overlay` "Cadastre seu currículo agora" (1x por sessão, até
  existir perfil) abre o editor de perfil, que agora nasce com 3 títulos +
  3 textos ABERTOS (`_pePad`, mínimo da casa; do 4º em diante remove),
  rótulos explicando título × corpo, aviso de que a cover letter NÃO é
  obrigatória, e inglês/CNH (alimentam a nota de encaixe) como opcionais.
  Textos novos do editor têm data-i18n + dicionário nas 3 línguas (a
  CATRACA do smoke continua no teto 7). PROIBIDO: cadastro sem e-mail
  confirmado, 2º canal de e-mail fora do mod-notif, e reintroduzir o
  wizard antigo. **E-mails de admin (v175b, dono: "meu email adm é
  andrio.usa2026@gmail.com")**: `ADMIN_EMAIL` padrão =
  andrio.usa2026@gmail.com (dono; login "andrio" do painel), `ADMIN_EMAIL_2`
  padrão = jesuscristh22@gmail.com (Diego; login "diego"); os avisos de
  compra pela conta de notificações vão SÓ pros 2 (`_notifDestinatarios`);
  andrio.kick18@gmail.com e as outras contas auxiliares seguem admin pelo
  `ADMIN_EMAILS_EXTRA`, sem receber aviso. A env do Render manda, se existir.
  **🔐 v176 (dono, 13/09/2026 — "quando o sistema identificar meu e-mail
  que é de adm ele não pede verificação... desativa o código pra esse
  cadastro do usuário andrio que é o adm")**: ÚNICA exceção sancionada ao
  "PROIBIDO: cadastro sem e-mail confirmado" acima — em
  `/api/email/enviar-codigo`, se o e-mail digitado é de admin
  (`isAdminEmail`) e AINDA NÃO tem conta, o servidor devolve o token de
  "e-mail verificado" NA HORA, sem código, mesmo com a conta de
  notificações desconectada (resolve o ovo-e-galinha: o dono não
  conseguia criar a PRÓPRIA conta de usuário sem antes conectar a conta
  de notificações, e não tinha como conectá-la sem antes existir sua
  conta). Risco aceito por escrito pelo dono após eu explicar (pergunta
  feita, ele confirmou a mesma decisão): até esse e-mail completar o
  cadastro pela 1ª vez, quem SOUBESSE o texto exato do e-mail de admin
  (nunca aparece em tela nenhuma — conferido em index.html/app.js)
  poderia criar conta com ele sem provar dono da caixa de entrada. A
  janela fecha SOZINHA E PRA SEMPRE assim que a conta nasce (o mesmo
  e-mail volta a bater no 409 de sempre). Toda ativação do bootstrap é
  logada + `pushGlobalEvent("admin_bootstrap_email",...)`. PROIBIDO:
  estender esse bypass pra qualquer e-mail que não seja `isAdminEmail`,
  ou tirar o log/auditoria dele.
- **🚨 v177 — AUDITORIA COMPLETA DE 135 AGENTES (dono, 14/09/2026 —
  "confirme se tudo está funcionando... use seu sistema para se fazer no
  mínimo 50 perguntas... mesmo que leve horas")**: rodei um workflow com
  135 subagentes cobrindo 14 áreas do site, 122 perguntas específicas,
  cada achado verificado por um 2º agente cético tentando refutar — 103
  confirmados (39 graves), 4 descartados. Duas entregas:
  **(1) 1ª leva de correções seguras** (mesmo commit v177-FIX): regex de
  robô parado em mod-sentinel.js cobrindo os 3 status reais de auth
  quebrada (URGENTE — VIP pagante com automático morto ficava invisível
  pro vigia); toggle "avisar pedido novo" passou a bloquear os 2 canais
  de uma vez (antes só desviava pro Gmail pessoal do admin quando
  desligado); caminho legado do aviso agora usa `_notifDestinatarios()`
  (só os 2 sócios — antes vazava pros 3 e-mails auxiliares); conta admin
  nascida por username reservado (v175/v176) passou a ser reconhecida
  por `isAdminVip(u)` nas guardas de "Esqueci minha senha" (fechava uma
  escalada real: quem tivesse o Gmail conectado resetava a senha da
  conta admin inteira sem nunca precisar do ADMIN_PANEL_PASS) e no TTL
  de sessão (24h, não mais 7 dias); `/api/admin-panel/login` passou a
  reusar a conta pelo username reservado quando ela já existe (antes
  criava uma 2ª conta paralela pro mesmo admin, chave e-mail vs
  username); tutorial corrigido (prometia 10 envios/dia grátis —
  free é 0/0). 10 checks novos no smoke.
  **(2) Leitura real do comprovante por IA** — achado mais grave da
  auditoria: desde o v161 ("cura da camada Gemini") a leitura automática
  do comprovante era 100% código-morto em produção — só existia dentro
  do gancho `TEST_LOGIN_TOKEN`; fora dele `preCheckComprovante` sempre
  devolvia `null`, então "ativação provisória automática" e o texto dos
  Termos prometendo confirmação automática nunca eram reais pra nenhum
  usuário. Perguntei ao dono como resolver (implementar de verdade vs.
  só corrigir o texto vs. deixar pra depois) — ele escolheu implementar.
  `preCheckComprovante` agora chama o Gemini de verdade
  (`GEMINI_API_KEY`, modelo `gemini-2.0-flash` por padrão,
  `GEMINI_MODEL` opcional) com `responseSchema` estruturado — a IA SÓ
  extrai dado bruto (valor/data/pagador/recebedor/instituição/
  transacaoId); quem decide CONFERE×DIVERGENCIA é sempre o código,
  comparando o valor lido com `pedido.valorTotal` (regra da casa:
  "matemática sempre determinística, IA nunca decide número" — nenhuma
  mudança nessa filosofia, só a peça que faltava foi religada). Sem
  `GEMINI_API_KEY` configurada, continua HONESTAMENTE pendente (nunca
  finge que leu — mesmo comportamento de sempre). Falha de rede/resposta
  quebrada do Gemini grava veredito `ERRO` (nunca trava, nunca inventa).
  `_geminiComprovanteRequestBody`/`_geminiComprovanteParse` são funções
  PURAS (sem I/O) exercitadas via o gancho `/api/test/gemini-check` —
  8 checks novos provam CONFERE/DIVERGENCIA/ILEGIVEL/ERRO com respostas
  do Gemini simuladas, sem a suíte NUNCA tocar rede de verdade.
  **Pendente do dono**: configurar `GEMINI_API_KEY` no Render (grátis em
  https://aistudio.google.com/apikey) — sem ela o comprovante segue
  pendente de conferência manual, sem quebrar nada.
  **⚠️ Backlog restante da auditoria (não implementado ainda, prioridade
  decrescente)**: painel admin sem UI pra ver histórico de aprovados/
  cancelados, conceder/revogar VIP manualmente (só via API direta hoje);
  ~60 achados médios/baixos catalogados (detalhes completos no relatório
  entregue ao dono em 14/09/2026).
- **🚫 v178 — SEM CORREÇÃO DE PEDIDO: valor errado cancela, não conserta
  (dono, 14/09/2026, respondendo o item acima — "não vai ter correção de
  pedidos... se a pessoa errar o pedido não vai ser aceito, pronto...
  esse pedido vai ter que ser excluído, vai ter que ser criado um novo
  pelo usuário")**: decisão de produto que FECHA a pergunta "vai ter UI
  pra corrigir valor de pedido?" — a resposta é não, nunca vai ter,
  porque não existe mais pedido com valor errado pra corrigir: o Gemini
  (v177) lê o comprovante e, se o valor NÃO bate com o preço do plano
  (DIVERGENCIA — leitura confiável, não é o caso de ILEGIVEL/ERRO, que
  continuam pendentes pra revisão humana porque a IA não tem certeza do
  que leu), o pedido é CANCELADO na hora, sozinho, sem nenhuma decisão
  de admin — `_autoCancelarSeDivergente()` chama a fonte única
  `_cancelarPedidoInterno()` (extraída do antigo branch
  `status==="cancelado"` do PATCH /api/pedido/:id — usada tanto pelo
  cancelamento manual do admin quanto pelo automático, nunca 2 lógicas).
  O cliente vê o motivo exato (`motivoCancelamento`, "comprovante mostra
  R$X, plano custa R$Y") em Minhas doações e precisa criar um pedido
  novo com o valor certo — não existe (e nunca vai existir) um caminho
  de "corrigir o valor e aprovar mesmo assim" pra esse caso. Ativar um
  pedido já cancelado (por qualquer motivo) é bloqueado com 409
  `jaCancelado`. O detector de "comprovante já usado" (v2.0-P2) passou a
  considerar também pedidos cancelados como possível duplicata (antes só
  pago/ativo) — senão o mesmo arquivo/transação reaparecer depois de um
  auto-cancelamento passava batido. **🐛 v178-FIX (achado pelos próprios
  testes antes de qualquer deploy)**: a 1ª versão de
  `_cancelarPedidoInterno` nasceu por engano DENTRO do callback do
  `http.createServer` (função aninhada, só existia durante 1
  requisição) — chamada de FORA desse escopo (por
  `_autoCancelarSeDivergente`) dava `ReferenceError`, engolido em
  silêncio pelo `.catch(()=>{})` do fire-and-forget: nenhum pedido
  divergente era cancelado de verdade, apesar do código "parecer"
  certo. Corrigido movendo a função pro escopo do MÓDULO. Lição: função
  chamada de fora do request handler NUNCA pode ser declarada dentro
  dele — os testes reais (não só `node --check`) são o que pega esse
  tipo de bug. PROIBIDO: reintroduzir qualquer caminho de "editar valor
  de pedido divergente e aprovar" — a régua da casa agora é
  cancelar-e-refazer, não corrigir.
- **📋 Alimentação automática das planilhas (v174, dono, 13/09/2026 — "as
  planilhas devem ser alimentadas, igual elas já são hoje, com todas as
  informações de cada vaga; esse sistema você pode trazer do h2bapply.com
  antigo")**: portado pra `mod-planilhas.js` (injeção de dependências por
  getters — as planilhas em memória são REATRIBUÍDAS no loadSheets, o
  módulo nunca guarda referência direta). 5 robôs, ligados em
  `PLANILHAS.iniciarAgendadores()` no bloco de robôs do server.listen:
  (1) ENRIQUECIMENTO vaga a vaga pela API do DOL (e-mail, cidade, datas,
  nº de vagas, telefone, salário, SOC, funções, horas, URL) — 1 vaga por
  vez, backoff em 403/429, salva no disco a CADA vaga e retoma pelo
  disco a partir da 1ª linha SEM e-mail (v174c — nunca "contagem − 5":
  buracos espalhados seriam pulados), fila ordenada por IMPACTO (planilha
  com mais vagas sem e-mail primeiro; a H-2A built-in entra na fila)
  (15s pós-boot, 12h, vigia 30min, e no upload de planilha);
  (2) FRESCOR: status/datas/salário das vagas já completas (H-2B mais
  nova + H-2A), 120 por ciclo (5min, 6h); (3) VAGAS NOVAS H-2A 2x/dia:
  ENTRA vaga ativa nova (nunca duplica), SAI inativa (negada/retirada/
  temporada encerrada), trava se >50% sumiria de uma vez; (4) COLETA do
  feed ZIP do datahub (dedupe por case number, filtro de qualidade,
  integridade) → RASCUNHO que o admin publica com 1 clique
  (`coleta-publish`, idempotente, avisa o radar na 1ª publicação);
  (5) PLANILHAS DO MÊS (núcleo único `runPlanilhaMensal`): "H-2A <Mês>
  <Ano>" (chave `h2a-AAAAMM`) PUBLICA SOZINHA acima de
  `H2A_BIM_MIN_PUBLICAR` (padrão 200) — exceção autorizada por escrito
  SÓ do H-2A; "H-2B <Mês> <Ano>" (`h2b-AAAAMM`) fica SEMPRE em rascunho
  (`autoPublish:false` no wrapper — se o dono autorizar por escrito, é
  trocar ali, nunca no núcleo). A H-2B mensal publicada vira a "H-2B
  mais nova" sozinha (`latestH2bKey` entende `h2b-AAAAMM`). Painel:
  aba "Planilhas & Robôs" (`GET /api/admin/planilhas/status` — tudo numa
  chamada; forçar cada robô; coleta manual com log ao vivo; publicar/
  enriquecer/baixar/remover por planilha). REGRAS: todo robô só loga e
  avisa em erro, NUNCA derruba o servidor nem apaga a planilha anterior
  se a coleta falhar; no `npm test` os agendadores ficam DESLIGADOS
  (`isTest`) e cada robô é provado pelas rotas com o feed falso do
  smoke (`DOL_FEED_BASE`); o sandbox não alcança o DOL — enriquecimento
  real só em produção. Upload manual do admin (`/api/admin/sheet/
  upload`) agora nasce `published:true` (antes o registro ficava sem o
  campo e `/api/sheets-list` escondia a planilha de todo usuário). O log
  humano de TODOS os robôs (`botLog` → `DB_BOT_LOGS`, ring 1500 em memória)
  viaja no mesmo `/api/admin/planilhas/status` (`botLogs`) e aparece no
  painel "Últimas ações dos robôs" da aba — antes era escrito e nunca lido.
- **ZERO envio grátis, sem exceção** (dono, 11-12/09/2026, reforçado várias
  vezes: "nenhum usuário vai ter envio grátis... ninguém sendo free
  consegue enviar nada e nem fazer autenticação"). `PLAN_LIMITS`/
  `PLAN_LIMITS_NEW` em `mod-config.js`: `free:{manual:0,auto:0}` sempre —
  qualquer fallback tipo `||10`/`||20` num limite é BUG (mascara um 0 real
  com um número falso; use sempre `??`). O botão de conectar Gmail
  **não existe/não funciona pra conta free** — free só navega/vê vagas e
  planos, nunca autentica Gmail nem envia nada, manual ou automático.
- **✅ LISTAS RANDOMIZADAS — envio grátis POR CÓPIA DE E-MAIL (dono,
  03/11/2026 — única exceção sancionada ao "ZERO envio grátis" acima, e só
  porque o APP não envia nada)**: a aba "Envio Manual" foi RENOMEADA pra
  "Listas randomizadas" (mesma aba, mesma view `#v-jobs`, nenhuma aba nova).
  Quem não tem plano (`U.needsPlan`) vê o aviso fixo "Aplicando de graça?"
  (`_lrAvisoGratisHTML`, no lugar do antigo cartão vermelho): copia o e-mail da
  vaga (`lrCopiar`), cola no PRÓPRIO Gmail, envia e marca a caixinha "Já enviei"
  (`lrMarcar` → `POST /api/free-sent`). A marcação usa a MESMA anti-duplicata
  do produto (`markSent`/`DB_SENT`, e-mail do EMPREGADOR — regra 8): a vaga
  e as outras do mesmo empregador somem da lista DESSE usuário e só dele. A
  marcação entra na aba ENVIADAS como UMA linha `type:"gratis"` ("Enviado pelo
  seu Gmail (grátis)") e NUNCA gasta limite diário — `countManualToday`/
  `countAutoToday` só contam `"manual"`/`"auto"`, PROIBIDO mudar isso. "Desfazer"
  (`sent:false`, também na própria linha da aba Enviadas) remove só a linha
  `gratis`; `{all:true,sent:false}` ("Desmarcar todas e voltar pra lista")
  remove todas as `gratis` — envio feito de verdade pelo app nunca é desfeito
  por essa rota (o "Resetar" geral da aba Enviadas continua existindo). O
  e-mail vem SEMPRE da planilha no servidor, nunca do cliente. **O que NÃO
  muda**: free continua sem Gmail conectado, sem Google, sem `/api/send`
  (402) e sem `/oauth/connect-send` — "copiar e-mail" não é enviar pelo app
  (o v277 já deixava o free VER/copiar o contato). PROIBIDO transformar isso
  em envio pelo site pra conta free.
  **Ordem embaralhada por abertura**: sem ordenação escolhida e sem busca de
  texto, `/api/sheet-meta` recebe `seed` (alfanumérica 4-32) e devolve a lista
  em `shuffleSeeded` — cada ABERTURA da aba (`sv('jobs')` vindo de outra tela,
  trocar de aba de planilha, clicar em "🔀 Aleatório") gera semente nova
  (`_newSeed`/`fSeed`), então a 1ª vaga não é igual pra todo mundo; o "carregar
  mais" manda a MESMA semente (paginação sem duplicar/perder — o erro do v179
  era reembaralhar a cada requisição). Sem `seed` NADA muda (ordem estável: é
  o que o robô do automático e cliente antigo usam). Ordenar por salário/data é
  FILTRO — ordem igual pra todos, de propósito.
  **Texto do site (boas-vindas)**: `_lrExplicacaoHTML` (Home, 1ª visita de
  quem não tem plano + botão "Por que é melhor que o SeasonalJobs") e a seção
  `#lista-randomizada` da landing explicam o diferencial e os 3 jeitos de
  enviar (grátis copiar/colar · pago 1 clique · pago automático). Só afirma
  o que é verificável: a lista randomizada OFICIAL não traz e-mail (até ~10
  min por vaga pra achar); a do H2BApply só tem empresas que abriram petição
  pra contratar fora do país. NÃO colocar porcentagem inventada de "vagas que
  não contratam de fora" nem "não existe outro site igual" — já houve acusação
  de propaganda enganosa; número só com fonte oficial (regra 6 de "Como trabalhar").
- **Plano vencido bloqueia de vez, com data (v172h, dono, 12/09/2026)**:
  quando o plano de alguém vence (mesmo com Gmail já conectado de antes),
  manual E automático ficam bloqueados — `/api/send`/`/api/auto/start`
  devolvem 402 citando a data exata de vencimento (`planGateMsg()` em
  `server.js`); um job automático que já estava rodando quando o plano
  vence PARA de vez (`scheduleAuto()` seta `status:"paused_no_vip"`,
  nunca mais fica reagendando pra meia-noite pra sempre). O aviso na tela
  sempre cita a data real ("seu plano venceu em DD/MM/AAAA"), nunca um
  "expirou" genérico. Os botões de conectar Gmail (manual e automático)
  são cartões grandes de ação — não voltar a ser pilulazinha pequena.
- **Manual e automático vencem SEPARADOS — nunca um herda o limite do
  outro (v172i, 12/09/2026, vazamento de receita real)**: `getPlan()`
  devolve um nome só, mas `vip.manualExpires` e `vip.autoExpires` são
  independentes. `getManualLimit`/`getAutoLimit` (server.js) devolvem 0
  ANTES de consultar qualquer tabela quando a própria dimensão não está
  ativa (`isManualVipActive`/`isAutoVipActive`). PROIBIDO voltar a
  derivar um limite só de `PLAN_LIMITS[getPlan(u)]` — foi assim que
  manual vencido ganhava 200 envios/dia do automático (e doublepro com
  automático vencido ganhava 400 pelo atalho `u.plan`).
- **Páginas públicas de SEO são produto, não enfeite** (v172j,
  12/09/2026): `/h2bapply-funciona`, `/h2b-e-golpe`, `/guia` e as geradas
  por estado/categoria (`/vagas-h2b/*`, templates em server.js) ficaram 5
  dias com o CTA principal em `/oauth/google` (404) e vendendo plano grátis
  com envio + limites da tabela legada. O CTA de cadastro é SEMPRE
  `/?cadastro=1` (a landing abre o card de cadastro direto —
  `maybeShowServerSelect` em app.js); toda mudança em `PLAN_LIMITS_NEW`,
  preço, regra de plano ou login tem que ser espelhada nessas páginas no
  MESMO commit (guarda no smoke: números da página "funciona" = mod-config).
  `G-XXXXXXXXXX` (GA) nessas páginas é placeholder — só o dono troca.
- **Usernames reservados nascem admin** (`ADMIN_RESERVED_USERNAMES` em
  `server.js`, hoje `andrio`/`andrew`/`diego`): concedido NA HORA do
  cadastro (`/api/cadastro`) + migração de apoio no boot pra conta
  pré-existente. `/api/cadastro` é rota pública — risco aceito e conhecido
  de corrida (alguém registrar o username antes da pessoa real), o dono
  foi avisado e decidiu assim mesmo. Não adicionar username novo à lista
  sem ordem expressa do dono (cada um vira admin de verdade).
- **Nada de texto do "site antigo"** (dono, 12/09/2026: "nosso site é o
  2026, eu não quero nada do site antigo"). Antes de escrever/revisar
  qualquer card explicativo ou copy nova, confira se não descreve um
  conceito que esta reconstrução removeu (moeda intermediária/diamantes,
  processo interno que o usuário não precisa saber, plano grátis com
  limite, etc. — ver "O que este repo é" no topo deste arquivo).

- **🧹 SEM CURINGAS E SEM EXEMPLO nos e-mails (dono, 15/10/2026 — foto do
  editor de perfil: "tire todo esse sistema de entre chaves, {vaga},
  {empresa}... a gente não tem nada a ver com criar o título ou o corpo de
  e-mail da pessoa, isso deixa visível pra todo mundo que é bot")**: NENHUM
  curinga `{x}` existe — nem botão, nem ajuda, nem tutorial, nem motor de
  envio. O sistema NUNCA insere nome da vaga/empresa/pessoa, cidade, e-mail
  etc. no assunto ou corpo: o texto sai EXATAMENTE como o usuário escreveu.
  Também NÃO existe exemplo ou sugestão do que escrever ("ex.: …",
  placeholder de exemplo, preview "vaga exemplo"); as telas só EXPLICAM, em
  português simples, o que vai em cada campo. Texto antigo com curinga:
  `{vaga}` vira `work`, qualquer outro `{algo}` é apagado — função ÚNICA
  `limpaCuringas` (server.js; espelho `limpaCuringasTxt` no app.js). PROIBIDO
  reintroduzir motor de variáveis, botão de variável, exemplo de texto ou
  preview com dado de vaga. Detalhes na seção v983 no fim deste arquivo.

- **🎯 SEM "CONEXÃO DE VAGAS" (dono, 16/10/2026: "não quero conexão de vagas,
  esquece isso — nosso site só tem um objetivo: ensinar e enviar
  automaticamente")**: NÃO existe nota de encaixe (`computeJobMatchScore`,
  selo "% de encaixe"), ordenação "Melhor pra mim" (`sort=match`), prateleira
  "Vagas pra você" na Home (`/api/jobs/pra-voce`) nem Radar de vagas
  (`/api/radar`, `registrarVagasNovasNoRadar`). A fila do automático
  agora é só EMBARALHADA (`shuffleArray`) — a ordem de envio é aleatória ou a que a pessoa escolheu
  pelos filtros; o sistema não ranqueia vaga nenhuma (dono, 16/10: "sempre que forem enviar é aleatório
  ou eles escolhem"). PROIBIDO
  reintroduzir qualquer recomendação/pontuação/alerta de vaga por perfil sem
  ordem EXPRESSA e NOVA do dono. As regras 13m e 13q do repositório irmão
  (match de vaga e Radar) NÃO valem aqui.

## Variáveis de ambiente

`.env.example` é a fonte da verdade (revisado contra `process.env.*` real
no código — se adicionar uma env nova, adicione lá também). Antes de
remover ou "corrigir" uma env como se fosse obsoleta, confirme com
`grep -rn "process.env.NOME_DA_ENV" *.js` — já aconteceu desse arquivo
ficar desatualizado citando variáveis de uma feature que não existe mais.

## RAM é prioridade máxima (ordem do dono, 07/11/2026)

"O Render dá pico de RAM e o server cai. A pesquisa de vagas pode ser lenta; o
importante é nunca estourar a RAM — não quero pagar plano maior só pra ser
rápido." Regras: (1) tarefa de fundo (enriquecimento, coletas de feed) é SEMPRE
lenta e leve — nunca troca RAM por velocidade; (2) PROIBIDO gravar banco ou
planilha inteira a cada item: grava em LOTE e só se mudou (`dirty`, 25 linhas
ou 60s no enriquecimento); (3) todo banco grande usa `persistThrottled` com
TETO, nunca `persistDebounced` puro em via contínua; (4) todo cache/Map novo
precisa de teto de tamanho; (5) a GUARDA (`_memGuardTick`, 30s) mede o RSS
contra o limite (`RAM_LIMIT_MB`, senão cgroup, senão 512 — plano real do Render, 0,5 CPU/512 MB): acima de 70% solta
caches e PAUSA só os robôs de planilha (`aguardaRam`), abaixo de 55% libera;
site e envio nunca pausam; (6) registro bruto do DOL é reduzido aos campos
usados (`_rawEnxuto`) assim que chega, nunca acumulado inteiro; o download de
ZIP não passa por 3 cópias; (7) HTTP 400 do DOL entra no carimbo `row.eq` e 25
seguidos disparam o disjuntor; (8) snapshot de envio guarda no máx. 400 chars
de descrição. Antes de qualquer feature: "quanto isso segura na RAM e quanto
aloca por gravação?". O teto H-2A voltou a 5.000 por padrão (H2A_JANELA_MAX sobe quando o plano permitir) e a cura v-H2A10k não força mais rodada no boot. CRASH LOOP 07/11: no boot NADA de feed/robô antes de 5-10 min e só com RAM < 50% (`_quandoRamLivre`, `ramPct`); o agendador H-2A grava a próxima data ANTES de baixar; rodada interrompida só é refeita em 15 min (6 h se repetir) e sem busca funda; HTTP 400 do DOL fica 7 dias em DATA/enrich_400.json.

## Repositório (ordem do dono, 07/11/2026)

O código de produção é SÓ este repositório (`andriokick18-cmyk/2026`, o que o
Render roda). Nunca escrever em outro repositório (Applyh2b.com, New-repository,
Teste) nem criar espelhamento/force-push. Ao terminar e testar: commit + deploy
direto, sem esperar aprovação.

## Documentação de deploy/verificação Google

- `GOOGLE_VERIFICATION_CHECKLIST.md` — checklist atual da verificação
  OAuth do Google. Itens `[CÓDIGO]` já resolvidos no repo; itens `[DONO]`
  só o dono resolve (Search Console, Cloud Console, vídeo).
- `GOOGLE_VERIFICATION_VIDEO_SCRIPT.md` — roteiro do vídeo de verificação.
- `RESTAURACAO_BACKUP.md` — como restaurar um backup (drill real testado).

Se encontrar outro arquivo `.md`/`.txt` na raiz descrevendo uma feature
da lista "o que NÃO existe" acima, ou citando outro repositório como
"fonte única"/"servidor 1/2/3", é lixo herdado de outro projeto — apague
em vez de tentar reconciliar.

## v177-FIX2 (14/09/2026) — 2ª leva da auditoria de 135 agentes

Continuação do v177-FIX/v177/v178: mais 8 achados MÉDIOS/BAIXOS do
backlog da auditoria (`achados-media.txt`/`achados-baixa.txt`),
corrigidos e testados. (1) `getSess()` agora confere o TTL (24h admin /
7d usuário) NA HORA de cada requisição — antes uma sessão vencida
continuava sendo aceita por até 5min extras, até a varredura periódica
apagá-la. (2) `/api/login` e `/api/admin-panel/login`: o delay
anti-timing de 300ms era SOMADO depois da checagem — conta inexistente
(sem scrypt) respondia mais rápido que senha errada numa conta que
existe, vazando por latência se o username/e-mail tem cadastro.
`_atéTempoMinimo()` nivela pro mesmo tempo total sempre. (3) XSS real:
`${icon}` (campo livre do perfil, até 8 chars, sem allowlist) não
passava por `esc()` no painel de perfis automáticos — a guarda
check-xss-guard.js trata a instrução `.innerHTML=` INTEIRA como segura
só porque outro `${}` dela (`names`) já tinha `esc()`, mascarando esse.
Corrigido (`${esc(icon)}`, `${esc(cats)}`); a fraqueza estrutural da
própria guarda (checa a instrução inteira, não cada `${}`) fica
registrada aqui como risco conhecido, não corrigida agora (mudar a
heurística da guarda é projeto à parte, risco de falso-positivo em
massa). (4) Cancelamento de pedido ativado agora registra o ESTORNO no
extrato `vip.creditos` (dias negativos, `origem:"estorno"`, ligado ao
`pedidoId`) — antes mexia direto em `manualExpires`/`autoExpires` sem
deixar rastro, e o crédito original de +N dias ficava pra sempre como
se os dias ainda estivessem concedidos. (5) Boot avisa alto no log se
`_notifDestinatarios()` tiver menos de 2 e-mails (`ADMIN_EMAIL`/
`ADMIN_EMAIL_2` vazio ou malformado no Render passava batido em
silêncio). (6) `/api/send` (envio MANUAL) agora recusa (400) mandar
candidatura pra e-mail com bounce já conhecido (`DB_INVALID_EMAILS`) —
antes só o robô automático pulava esses (`comInvalidos:true` no
`_excluirEnviadosFn`), o manual gastava o limite diário à toa. (7)
`statusPainel().coleta` ganhou o campo `published` (lido de
`getMeta()[dolColeta.key]`) — antes o admin.html sempre mostrava "em
rascunho, publique abaixo" mesmo depois de publicar com sucesso, porque
esse campo nunca existia no objeto. (8) DELETE de planilha extra agora
PARA o bot de Enriquecimento se ele estiver rodando nela (mesma trava
cooperativa do botão "Parar") — antes seguia gastando chamadas ao DOL à
toa até o ciclo terminar sozinho; e `_saveEnrichedSheet` só carimba
`savedAt` quando gravou de fato em algum destino real — antes carimbava
incondicional, então uma planilha apagada nessas condições aparecia
como "salva" sem gravar NADA em disco. 17 checks novos (comportamentais
+ estruturais), sw v42. Backlog restante da auditoria (findings de menor
impacto — CSP `unsafe-inline`, rateMap em memória, timing do
`_clientIp`, duplicidade entre plano diferente do mesmo cliente, etc.)
continua em `achados-media.txt`/`achados-baixa.txt` no scratchpad da
sessão — a régua de decisão (maior impacto, menor risco) priorizou os
8 acima nesta rodada.

## v177-FIX3 (14/09/2026) — 3ª leva da auditoria de 135 agentes

Mais 4 achados corrigidos e testados (sem mexer em nenhum arquivo
servido ao cliente — sem bump de sw.js): (1) `/api/login`: mensagem de
conta LEGADA (login era só Google, sem senha) agora cita "Esqueci minha
senha" como caminho mais rápido — `/api/senha/enviar-codigo` já
destrava essa conta sozinha, sem precisar do WhatsApp; a mensagem só
mandava pro suporte. (2) Rate-limit do login do painel admin
(`/api/admin-panel/login`) agora inclui o USERNAME tentado na chave —
antes era só IP, compartilhado entre os 2 ÚNICOS logins possíveis
(andrio/diego); se os 2 estiverem atrás do mesmo IP (mesmo escritório/
Wi-Fi/VPN), uma sequência de erros de digitação de UM consumia o limite
do OUTRO também. (3) `/api/send` (manual): erro nos passos PÓS-ENVIO
(indexApp/markSent/cálculo de limite) tinha o MESMO catch do envio pelo
Gmail — mas nesse ponto o e-mail JÁ FOI ENVIADO (o resultado do Gmail
já existe), então uma falha de contabilidade local caía no catch que
traduz erro de Gmail e devolvia "falha" pro usuário de uma candidatura
que já saiu de verdade (e, se `addHist` já rodou, já está bloqueada
contra reenvio). Agora tem o PRÓPRIO try/catch: erro aqui loga alto mas
sempre devolve `ok:true` (com aviso de que o histórico pode demorar a
aparecer) — nunca mais mistura "envio falhou" com "só a contabilidade
falhou". (4) `mod-filtros.js facetas()`: a distribuição de `status`/
`grupo` (💎 DoublePro, dado exclusivo) era SEMPRE calculada e devolvida
no JSON de `/api/vagas/filtros`, mesmo pra usuário grátis — o gate
`ctx.isDP` só impedia o FILTRO de restringir a lista, nunca a FACETA em
si (o front escondia atrás do cadeado, mas o dado já tinha vazado na
resposta). Agora os dois blocos só rodam com `ctx.isDP===true`. 4
checks novos (1 comportamental + 3 estruturais), suíte 100% verde
(413 checks). Backlog restante continua em
`achados-media.txt`/`achados-baixa.txt`.

## v177-FIX4 … v177-FIX8 (14/09/2026) — 4ª a 8ª levas da auditoria de 135 agentes

Continuação direta do v177-FIX/FIX2/FIX3: re-verifiquei cada achado restante
de `achados-media.txt`/`achados-baixa.txt` contra o código ATUAL (muita coisa
mudou desde a auditoria original) e corrigi os que ainda eram reais. 5 commits,
26 checks novos, suíte 100% verde (439 checks). O que mudou, por leva:

**v177-FIX4 — dinheiro/pedidos.** (1) `vip.pedidoId` é UM valor só: um 2º
pedido com comprovante que CONFERE sobrescrevia o vínculo do provisório, e o
cancelamento do 1º pulava a revogação EM SILÊNCIO (o admin via "cancelado com
sucesso" e o cliente continuava com o plano — reproduzido de verdade pela
auditoria); de quebra, cada pedido novo renovava a janela de 3 dias de graça,
sem teto. Agora só existe UM provisório por vez — o 2º pedido espera a
confirmação humana. (2) O guard de pedido duplicado comparava plano IGUAL
(string exata): quem pagou 2× em poucos dias escolhendo planos DIFERENTES
passava batido; continua sendo só aviso confirmável (upgrade legítimo aprova
com 1 clique a mais). O fallback de data também estava errado (`criadoEm` não
existe; o campo é `createdAt`). (3) Pedido criado pelo admin com valor FORA da
tabela oficial agora carimba `pedido_valor_fora_tabela` em `DB_ADMIN_AUDIT` —
era o único R$ que entrava sem tabela e sem trilha. (4) A 2ª cópia
(inalcançável) das validações do comprovante saiu do objeto do pedido.

**v177-FIX5 — envio manual e automático.** (1) `getSenderToken` NUNCA
consultava `getMaxSenders`: depois de um downgrade DoublePro→VIP (ou do plano
vencer) os extras seguiam no rodízio — mandar por 2 Gmails pagando por 1,
mesma classe de vazamento do v172i. Corta pelo excedente (ordem de cadastro),
sem apagar nem desativar nada. (2) `/api/auto/start` não tinha lock nenhum (o
manual tem desde o v18): duplo clique/2 abas em rede lenta passavam os dois e a
2ª fila jogava fora a 1ª. Reserva por usuário (`_autoStartInFlight`), liberada
no `finally`. (3) `d.pdfBase64` ia CRU pro anexo do e-mail do empregador sem
nenhuma das validações do upload — agora mesma régua (tamanho + magic bytes
`%PDF`), soltando a reserva de slot antes do return (disciplina do v172e). (4)
O refill da fila rodava ANTES da checagem de plano e já marcava `active:true`.
(5) `/api/cv/upload` respondia "salvo" sem olhar o retorno do `saveCv`. (6) O
selo 🌱 de aquecimento contava o histórico pelo username de login (conta v172c
mostrava sempre 0 — a regra 13a manda mostrar). (7) O freio de rajada do manual
(20/60s) não isentava admin, ao contrário do cooldown de 1min (v120).

**v177-FIX6 — telas do usuário.** O convite "cadastre seu currículo" e o aviso
obrigatório de WhatsApp exigiam `sessionStorage.h2b_terms_session`, gravado SÓ
no fluxo de CADASTRO: em qualquer LOGIN os dois ficavam mudos, mesmo pra quem
está com zero perfil (não consegue se candidatar a nada). O que aquele gate
queria evitar já é garantido pela checagem do `terms-overlay`. Junto: o convite
não nasce mais por cima do editor de perfil aberto; o aviso de WhatsApp é
cobrado ao fechar o convite (antes rodava 1× aos 2,5s e desistia); `doLogout`
limpa o sessionStorage (aparelho compartilhado: Conta B herdava o "já pulei" da
Conta A); `/api/settings` passou a ter whitelist de idioma (pt/en/es,
normalizado) — antes gravava QUALQUER string de 10 chars num campo que o front
aplica direto; e 2 rótulos do painel pararam de prometer o que o sistema não
faz (o aviso de compra dispara COM OU SEM comprovante; o motivo do cancelamento
não é notificado — `pushToUser` é no-op nesta reconstrução, o cliente lê ao
abrir o site).

**v177-FIX7 — robôs de planilha e concorrência.** (1) O frescor só olhava a
H-2B mais nova e a chave FIXA `h2a-jun2026`: a planilha H-2A DO MÊS
(`h2a-AAAAMM`, que se publica sozinha acima de 200 vagas) envelhecia sem
NENHUMA reconferência de status/data/salário — justo a mais nova do site. Entra
a mais recente já publicada (`latestH2aMensalKey`). (2) Coleta manual cuja
janela de datas do próprio admin cortou quase tudo culpava "resposta suspeita
do DOL"; agora nomeia o filtro e mostra as datas. (3) DRILL REAL de dupla
ativação do mesmo pedido (2 sócios clicando junto, corpo subindo devagar): a
guarda `pd.ativadoEm` era correta mas só por leitura de código, sem teste com 2
requisições vivas — é dinheiro (dias e caixa em dobro). (4) Os códigos de
cadastro vivem só na memória e este repo faz deploy a cada commit: as mensagens
agora NOMEIAM o reinício e avisam que o formulário continua preenchido. (5)
Aviso de compra que sai pro Andrio mas falha pro Diego agora grava
`avisoFalhas` no próprio pedido + erro alto no log (antes o `_okN>0` dava a
rodada por boa e o sócio sem aviso não tinha como saber).

**v177-FIX8 — rótulo honesto de plano e cobertura do legado.** (1) O badge do
Perfil rotulava pelo NOME do plano com mapa próprio, e `getPlan()` devolve
"vipro" também pra quem só tem o automático: a pessoa via "⭐🤖 VIPro" com 0
manuais/dia. Passa a usar `planBadgeHTML()` (fonte única honesta: ⭐ VIP e/ou
🤖 Pro pelo que está ativo de verdade). (2) Os ramos de COMPATIBILIDADE LEGADA
de `isManualVipActive`/`isAutoVipActive` (conta com `vip.expiresAt` único) não
tinham NENHUM teste — nenhuma fixture usava esse campo, justo onde a separação
manual×automático do v172i pode vazar de novo. Cobertos os 3 casos. (3)
Mismatch de conta Google no Conectar-Gmail gravava o evento no authTimeline do
e-mail digitado POR ENGANO (que quase nunca existe em DB_USERS) — vai pro DONO;
e revoke que falha (acesso órfão no Google) deixa rastro.

**Achados re-verificados que NÃO eram mais reais** (não mexer de novo):
`notifToggleAvisos` já recarrega o painel (corrigido no v177-FIX); a leitura do
comprovante por IA e a ativação provisória deixaram de ser código morto no
v177; o hash SHA-256 do comprovante não tem corrida (o bloco roda antes do 1º
`await` de `preCheckComprovante`); os comentários "Gemini Vision" voltaram a
ser verdade com o v177.

**Deixados de propósito (decisão registrada, não esquecimento)**: CSP
`unsafe-inline` (migração pra nonce/hash é projeto à parte); lockout de conta
por brute-force (decisão de produto); remover as dezenas de rotas
`/api/admin/*` sem chamador no front (deletar vs. construir UI é decisão
humana); `rateMap` em memória e confiança no X-Forwarded-For (riscos conhecidos
sem correção segura barata); `DATA_DIR==="/tmp"` por igualdade literal —
alargar pra `startsWith("/tmp")` exigiria carve-out pro `npm test` (que roda
num mkdtemp dentro de /tmp), o que enfraquece a própria guarda; ETag/versão em
`/api/profiles/save` (last-write-wins entre 2 abas — feature, não bug);
magic bytes do comprovante (a própria auditoria concluiu que não é vetor
explorável, e recusar comprovante legítimo por engano é perder dinheiro real).

## v179 — Filtros e busca de vagas (lotes 1-4)

Ordem do dono (17/09/2026): **"os filtros não podem falhar, não podem ser mal
feitos, precisam estar funcionando e ter um sentido — o usuário tem que
desfrutar 100%"**. Auditoria completa do motor de filtros e da busca, medida
contra as planilhas empacotadas (jan2026 9.240 · jul2025 2.206 · h2a-jun2026
4.964 · jul2026 2.625), gerou 41 achados em 10 lotes. **Os lotes 1-4 estão
implementados; os lotes 5-10 (tela, filtros novos, cargo por família,
alimentação da planilha, acabamento/mobile e as decisões de produto) seguem
pendentes, aguardando o dono.** 38 checks novos no smoke (439 → 477).

**Lote 1 — a contagem voltou a ser a verdade da lista** (`mod-filtros.js`,
`server.js`, `app.js`, sw v45). Sete defeitos no motor ÚNICO em que o número
do chip não era o que a lista devolvia — e é o mesmo motor que monta a fila
do robô, então cada divergência virava e-mail pro empregador errado em escala:
(1) chip 217 × lista 108 porque `_csv` quebrava por vírgula QUALQUER valor,
inclusive o que o próprio servidor emitiu (79 títulos / 804 linhas só na
H-2A); (2) `parse(URL)` e `parse(objeto)` discordavam, então a fila INICIAL do
robô e o REFILL filtravam conjuntos diferentes; (3) a mesma cidade em 3 chips
(LaBelle 32 / Labelle 23 / LABELLE 11) e casamento por substring sem estado
(cidade=Ames trazia 24, só 12 eram Ames/IOWA); (4) salário mensal mal rotulado
na fonte virava $0,06/h (41 linhas sumiam de todo limiar e a tela imprimia "de
$0.06 a $75/h"); (5) toda listagem com busca varria a planilha 2× (70,6ms vs
1,4ms); (6) a contagem ao vivo renormalizava a cidade 114 mil vezes por
requisição (107ms de CPU bloqueante numa rota chamada a cada tecla); (7) o
índice não enxergava o enriquecimento até o servidor reiniciar. DEPOIS: faceta
= lista em 100% das amostras, Ames 24 → 12, Vass 61 → 58, limiar $12 4.364 →
4.395, contagem ao vivo 107ms → 39ms, busca na lista 71ms → 6ms.

**Lote 2 — categoria pelo TÍTULO** (`server.js` `detectCategory`,
`mod-planilhas.js`). 2.588 vagas de paisagismo viviam dentro de 🏗️ Construção
porque "Landscape Laborer" casava com a chave `laborer` e `landscape` não
existia na tabela — e `recategorizeAllSheets()` refazia o erro em TODO boot,
persistindo em /data. Medido: jan2026 landscape 1.279 → 3.877, construction
4.005 → 1.438, zero vaga com "landscap" no título dentro de Construção;
jul2025 construction 502 → 330. NÃO implementado de propósito: classificar
pelo código SOC — hoje SOC só existe na H-2A, que nunca passa por
`recategorizeAllSheets` (taxonomia agrícola própria), então seria código sem
efeito e sem teste.

**Lote 3 — busca que acha o que existe** (`server.js` `searchSheet`, `app.js`,
sw v46). q=welder devolvia 4.002 vagas com 13 contendo a palavra (carpenter
4.002/106, bartender 1.210/41, cook 1.215/589) porque a "categoria implícita"
era ANEXADA ao resultado — e esse conjunto virava `total`, faceta e fila do
robô. ACHAR e SUGERIR viraram coisas separadas; a categoria parecida viaja em
`sugestoes` e vira uma barra clicável na lista. Mais: atalho de identificador
(nº do caso 6.387 → 1), token parcial obrigado a ter LETRA e a casar no
COMEÇO de palavra ("cape cod" em jan2026 3.354 → 17, porque "cape" casava
dentro de "landSCAPE"), palheiro com DESCRIÇÃO/SOC/requisitos pré-calculado
por linha (forklift 1 → 416, housing 0 → 145, wheelbarrow 0 → 11) e mapa
`BUSCA_PT_EN` (~60 termos) porque o público é 100% brasileiro e o acervo 100%
em inglês.

**Lote 4 — rota honesta e gate fechado** (`server.js`, sem tocar em arquivo
servido ao cliente). (1) `grupo`/`status` 💎 saíam vaga a vaga pra qualquer um,
até sem cookie — o v177-FIX3 só fechou a faceta; (2) `row.exp===1` era tratado
como "vaga EXPIRADA" pelo robô, descartando 447 vagas em jan2026 e 149 em
jul2025 com motivo falso; (3) parâmetro inválido sumia calado (`inicio=13`
devolvia a planilha inteira; `top=abc` devolvia lista vazia com total 2.206;
`sort=shuffle` fazia a paginação duplicar 741 vagas e perder 741);
(4) `remainingTotal` não passava pelo corte da regra 8 que o `totalBase` da
outra rota já usava — dois denominadores pro mesmo "de N" da mesma tela.

### Regras que nasceram aqui (não podem ser quebradas)

- **VALOR DE FACETA É OPACO**: o servidor nunca re-parseia (por vírgula ou o
  que for) um valor que ele mesmo emitiu. Só estado/categoria/mês/grupo, cujos
  valores jamais contêm vírgula, aceitam o CSV legado (`state=FL,TX`).
- **CHAVE CANÔNICA DE CIDADE = `norm(cidade) + "|" + ESTADO`**. A faceta
  agrupa por ela, o filtro casa por IGUALDADE dela. Cidade é lugar, não
  pedaço de texto. Texto livre (digitado / região turística) continua no
  casamento amplo — é o único lugar onde ele faz sentido.
- **CONTAGEM POR OPÇÃO = VERDADE DA LISTA**: se um chip diz N, marcar esse
  chip devolve exatamente N. Vale pra lista, pra contagem e pro refill do
  robô, que usam o MESMO `FILTROS.filtrar`.
- **`exp` É MESES DE EXPERIÊNCIA EXIGIDA, NUNCA SINAL DE VAGA MORTA.** Vaga
  morta é status do DOL (WITHDRAWN/DENIED/EXPIRED/INVALIDATED) ou data de fim
  no passado.
- **CATEGORIA SAI DO TÍTULO**: tabela de cargos só contra o título, por
  palavra/frase inteira, específico antes de genérico; palavras-chave ainda no
  título; o nome da EMPRESA só desempata no fim. Proibido voltar a concatenar
  "empresa + título".
- **ACHAR ≠ SUGERIR**: o que não casa com a busca não entra em `total`, nem
  na faceta, nem na fila do robô — vira sugestão que o usuário aceita ou não.
- **Nada de trabalho pesado por linha dentro de laço quente** (lição do v162):
  normalização de cidade e palheiro da busca são pré-calculados e invalidados
  por versão da planilha; `_saveEnrichedSheet` é o funil único que avisa.
- **Parâmetro que o motor não entende é DECLARADO** (`_ignorados`), nunca
  descartado em silêncio — um filtro corrompido não pode virar "a planilha
  inteira" pro robô.

## v180 — Planilha importável e seed enriquecido

**Diagnóstico (18/09/2026).** `jul2026_compact.json` versionado no git é um
ESQUELETO: 2.625 case numbers com empresa, estado, grupo A-H e status fixo
"Pending Processing" — **0 e-mail, 0 título, 0 salário, 0 cidade, 0 descrição**
e a mesma data de início em todas as linhas (dado de fachada). O dado completo
daquela planilha só existe no DISCO DE PRODUÇÃO do site antigo, onde o robô de
enriquecimento passou meses batendo na API do DOL vaga a vaga. Duas
consequências viviam escondidas: (1) commitar um `jul2026_compact.json`
enriquecido não adiantava nada, porque o seed do boot pulava quando "já existe
dado real" em `/data`; (2) a planilha aparecia pro usuário como a **MAIS NOVA**
com "0 vagas disponíveis" — vendida como a melhor, sendo que dela não sai
nenhuma candidatura.

**Fluxo do dono.** Baixar o JSON da planilha pelo painel antigo (botão "Baixar
JSON" → `GET /api/admin/sheet/download/<chave>`) e então: **(a)** importar
direto aqui pelo painel (Planilhas & Robôs → "Importar planilha (JSON)" ou
"Importar JSON" no card da planilha) — o arquivo é lido NO NAVEGADOR, resumido
("N linhas · N com e-mail · N com título…") e confirmado antes de subir; ou
**(b)** mandar o arquivo pra virar o `jul2026_compact.json` bundled — o deploy
seguinte aplica sozinho.

**Regras novas (não reverter sem ordem do dono).**

- **Importar numa chave que já existe é SUBSTITUIÇÃO MESCLADA, nunca troca
  cega.** Régua, numa função só (`_mesclarPlanilha`, server.js): linha com
  e-mail vence linha sem; entre duas iguais nesse quesito vence a mais rica
  (campos preenchidos entre `t/w/ci/d/de/desc`); empate → a linha nova.
  Escolhida a base, a UNIÃO campo a campo (`mergePreferindo`, mod-vagas-
  integrity) só PREENCHE vazio — nunca zera: grupo A-H, `_sheet` e tudo que o
  arquivo novo não trouxe continuam vivos, e **case number que existia e não
  veio no arquivo continua no ar**. `k` só é recalculado (`detectCategory`)
  onde falta. Registro em `sheets_meta.json`: `importedAt/importedBy/
  importedRows/mergedFrom`.
- **Linha sem e-mail agora ENTRA** na planilha (antes o upload jogava fora) —
  é exatamente ela que o robô de enriquecimento existe pra completar. O que a
  rota exige é que o ARQUIVO tenha e-mail em alguma linha; sem nenhum, 400 na
  cara e a planilha no ar fica intocada.
- **Importar PARA o robô de enriquecimento** que estiver rodando naquela chave
  (mesma trava cooperativa do DELETE — senão ele segue escrevendo no array
  velho e o progresso vai pro lixo); o `autoEnrichCycle` agendado em 3s
  recomeça na planilha nova. Radar só avisa das vagas REALMENTE novas.
- **Built-in (jan2026/jul2025/H-2A) também é importável** e NÃO vai pra
  `SHEET_EXTRAS` (criaria uma planilha fantasma com a mesma chave, a H-2A
  aparecendo 2x): atualiza o array certo e salva pelo funil único
  `_saveEnrichedSheet`.
- **Seed bundled com e-mail vence esqueleto em /data** (`_seedVenceEsqueleto`,
  chamado por `seedJul2026FromBundle`): se o que está em `/data` não tem
  NENHUM e-mail e o arquivo bundled tem, o bundled é MESCLADO por cima (mesma
  `_mesclarPlanilha` — nunca duas réguas) e gravado em `/data`. Idempotente:
  no boot seguinte `/data` já tem e-mail e a checagem sai antes de abrir o
  arquivo. As built-ins já tinham o equivalente em `loadSheets` (a cópia
  bundled recupera `/data` corrompido/sem e-mail).
- **Selo "⭐ MAIS NOVA" só pra planilha COM e-mail.** `/api/sheets-list` marca
  `latest` pela `latestH2bKey({comEmail:true})`; a candidata sem contato vem
  com `emEnriquecimento:true` e o front mostra "⏳ em preparação — o governo
  ainda não publicou os e-mails de contato; o robô completa sozinho".
  **Nunca esconder a planilha** (o dono quer ver que ela existe) — só não
  vendê-la como pronta. O robô de frescor continua usando `latestH2bKey()` sem
  opção (pra ele a mais nova é a mais nova, com ou sem e-mail);
  `latestH2bBruta` na resposta deixa isso visível.

Testes: 12 checks novos no smoke (473 → 485), incluindo a mesclagem real por
rota (grupo preservado, linha pobre não apaga e-mail, vaga ausente do arquivo
preservada), a migração do seed pelo gancho `/api/test/seed-merge`
(esqueleto→mesclado, idempotência, bundled esqueleto não mexe em nada), o
caminho built-in e a presença do botão no painel.

## v181 — Filtros: tela, dimensões novas e cargo por família (lotes 5-7)

Continuação direta do v179 (a auditoria de 41 achados em 10 lotes). O dono
autorizou por escrito tudo que a auditoria apontou ("corrija tudo isso que
você disse que tá errado, deixe como explicado") e decidiu os 3 itens que
dependiam dele: **"Recentes" vira ordenação real**, **esconder por padrão a
vaga com temporada encerrada** e **dimensão com 1 valor só não é oferecida**.
Lotes 5, 6 e 7 implementados (8-10 seguem pendentes). 34 checks novos no
smoke (486 → 520). sw v48 → v51.

**Lote 5 — a tela conta a mesma história que o servidor** (`app.js`,
`server.js`, sw v48). O sintoma que o dono viu: o painel anunciava "TEXAS
821" enquanto a lista, com a MESMA busca, tinha 21 — `vfParams` só mandava
`q` no contexto "auto", então o rodapé "Ver N vagas", a contagem de CADA
opção e os chips ignoravam o que a pessoa digitou. A busca virou o filtro
`q` do motor (`VF.st.manual.q`; barra `#q` e painel são o mesmo estado) e vai
nos dois contextos — painel e lista devolvem o MESMO total em 6 combinações
medidas. Mais: `sTrueTotal` passou a ser atribuído ANTES do ramo vazio (a
tela imprimia "0 vagas" numa planilha de 2.625) e a lista vazia explica a
CAUSA — planilha em preparação (com botão pra recomendada) ou os filtros
ativos com "tirando {filtro}, aparecem N vagas" (número EXATO tirado da
faceta que o painel já buscou, nunca estimado); o badge "🔍 N filtros" passou
a espelhar o `ativos()` do motor (conta e-mail e busca, não conta tipo/ativa
fora da aba ao vivo) e o "só com e-mail" DESLIGADO virou chip visível;
"🗓️ Começa logo" ordena em 3 faixas (vai começar → já começou → sem data) e
"Recentes" deixou de ser `list.reverse()`; os dois botões somem quando a
planilha não tem data (11.446 vagas); status do DOL com rótulo PT (o VALOR
enviado continua o literal); painel com erro clicável e timeout de 8s em vez
de spinner eterno.

**Lote 6 — filtros novos que os dados sustentam** (`mod-filtros.js`,
`server.js`, `app.js`, sw v49): `exp` (meses de experiência — 5.923 vagas de
jan2026 e 1.037 de jul2025 exigem ZERO), `temporada` (derivada de `d`/`de`,
sem campo novo) e `visa` (campo `visa` com fallback pelo prefixo do case).

**Lote 7 — cargo por FAMÍLIA** (`mod-filtros.js`, `app.js`, sw v50): o
título vem cru do DOL e a mesma ocupação se partia em vários chips
("landscape laborer" 2.120 + "landscape laborers" 231 + "laborer, landscape"
9). jan2026 1.806 → 1.492 famílias (top-40: 55,8% → 61,5%), jul2025 751 →
666, H-2A 723 → 38 (top-40 100%).

### Regras novas (não quebrar)

- **A BUSCA É UM FILTRO COMO OUTRO QUALQUER**: mora em `VF.st.manual.q`,
  viaja em `vfParams` nos 2 contextos e conta no badge. Proibido voltar a ter
  uma busca que a contagem não enxerga.
- **`exp` = MESES DE EXPERIÊNCIA, opções por TETO** (0 · ≤3 · ≤6 · ≤12). OU
  dentro da dimensão é o MAIOR teto marcado. Linha sem o dado publicado nunca
  entra num filtro de experiência.
- **TEMPORADA ENCERRADA FICA ESCONDIDA POR PADRÃO** (`ocultarEncerradas`,
  decisão do dono): só esconde o que TEM data de fim no passado — planilha
  sem data fica intocada. Não conta no `ativos()` (é padrão do app, não
  escolha do usuário) e é declarada por um chip permanente com o número REAL
  vindo da faceta ("⏳ Escondendo N vagas com temporada encerrada —
  mostrar"). Proibido esconder vaga sem declarar quantas e sem o clique que
  mostra tudo. Seleção explícita de temporada vence o padrão.
- **VAGA MORTA TEM UMA RÉGUA SÓ**: `_motivoVagaMorta(row)` (server.js) —
  status do DOL + data de fim no passado — serve o envio (`isQueueJobDead`)
  E o refill (`tryAutoRefill`). Proibido a 2ª régua que devolvia pra fila a
  vaga que o envio acabara de pular.
- **DIMENSÃO COM MENOS DE 2 VALORES DISTINTOS NÃO É OFERECIDA**:
  `disponibilidade` expõe `<dim>Distintos` pra TODA dimensão de opções e a
  regra é única no front — com uma linha honesta ("todas as vagas desta
  planilha têm o mesmo valor aqui: X"), nunca sumindo calada. Pra dimensão de
  plano pago vale também "não abrir vazia": sem opção de verdade (com os
  outros filtros aplicados), a seção não aparece.
- **MÊS DE INÍCIO TEM ANO**: o índice guarda AAAAMM (`ix.am`) e a faceta
  devolve `{v:"2026-03", ano, mes, n, passado}`; o rótulo humano ("Mar/26") é
  montado na TELA pelo dicionário, nunca no servidor. O formato antigo (1–12)
  continua casando com aquele mês de qualquer ano — `job.filters` de robô
  rodando não pode quebrar.
- **CARGO CASA POR FAMÍLIA**: a chave é o SOC quando existe, senão o título
  normalizado (sem acento, SEM PONTUAÇÃO — nunca vírgula, senão volta o bug
  do `_csv` do v179 —, sem "and/&", plural simples removido, palavras
  ordenadas), e `_famKey` é idempotente. Todo valor antigo (título literal,
  outra grafia, caixa diferente) continua casando pelo mapa título→família do
  índice: quebrar isso quebra o refill de todo robô que já está rodando. O
  rótulo mostrado é a grafia mais frequente da planilha, nunca a chave crua.
- **UMA RÉGUA DE VISTO**: `FILTROS.visaDaLinha` (campo `visa` → prefixo do
  case). A rota `/api/sheet-meta` tinha a sua própria e marcava H-2B a linha
  sem o campo.

## v182 — Alimentação da planilha, acabamento e e-mail protegido (lotes 8-10)

Fecha a auditoria de 41 achados do v179 (lotes 1-4) / v181 (lotes 5-7). Ordem
do dono: **"os filtros não podem falhar… o usuário tem que desfrutar 100%"**,
**"cada vaga tem que ter a descrição e praticamente toda informação"** e a
autorização total ("corrija tudo isso que você disse que tá errado, deixe como
explicado"). 33 checks novos no smoke (520 → 553) + revisão real no Chromium
(1280px e 390×844, zero erro de console). sw v51 → v54.

**Lote 8 — terminar de alimentar a planilha** (`mod-planilhas.js`, `server.js`,
`mod-filtros.js`, `admin.html`, sw v52). O robô dava jan2026 e jul2025 (11.446
vagas, a maior parte do acervo) por "100% completas" só porque toda linha tem
E-MAIL — e era por isso que 0% delas tinha cidade, datas ou descrição: saíam da
fila no primeiro `if` e o ponto de retomada do bot também era "a primeira linha
sem e-mail". Além disso: o frescor nunca reconferia essas duas; a unidade do
salário só sabia "Month" (tudo o mais virava HORA, e $800/semana lia $4,62/h);
`exp` era sobrescrito com 0/1, destruindo o filtro de experiência linha a
linha; e a sujeira de cidade da fonte virava chip clicável. Medido depois:
jan2026 0/9.240 completas com as 9.240 pendentes declaradas no painel; 354
cidades limpas na H-2A (39 chaves-lixo fora da faceta); jul2026 na frente da
fila. **O ritmo com o DOL não mudou** (1 vaga por vez, mesmos backoffs) — pode
levar semanas em produção, e o dono autorizou.

**Lote 9 — deleite, mobile e acessibilidade** (`app.js`, `index.html`,
`server.js`, sw v53). Seis dimensões sumiam CALADAS quando a planilha não tem o
dado (cidade, mês de início, cargo, vagas, experiência, temporada) — agora
explicam em âmbar, como salário e e-mail já faziam. A busca ganhou × pra
limpar; o botão 🔍 Filtros tinha `min-height:36px` INLINE (vencia a regra
mobile de 44px e era o MENOR alvo da fileira); opções 40 → 44; o × do chip 24
→ 44. Painel com aria-modal, foco que entra e volta, Escape e aria-pressed.
Ponte "usar os mesmos filtros da minha busca" no Passo 2 do robô. O 📡 Radar
salvava 4 das 11 dimensões e tinha régua própria de texto — agora guarda o
snapshot inteiro e é avaliado pelo MESMO `FILTROS.filtrar`.

**Lote 10 — e-mail do empregador protegido** (`server.js`, `app.js`, sw v54).
Aprovado pelo dono. Provado com curl sem cookie: `/api/sheet-meta?sheet=jan2026
&top=2000` devolvia 2.000 e-mails em texto puro.

### Regras novas (não quebrar)

- **"COMPLETA" É UMA LISTA SÓ**: `CAMPOS_ESSENCIAIS` (e-mail, cidade, data de
  início, data de fim, descrição) em mod-planilhas.js. Fila, ponto de retomada,
  laço do robô e painel leem dela. Exigir mais um campo é mexer NA LISTA, nunca
  num `if` espalhado. Fila por impacto: sem e-mail primeiro (candidatura
  impossível), depois mais pendentes.
- **O FRESCOR COBRE TODA PLANILHA PUBLICADA**, em rodízio pela reconferida há
  mais tempo (carimbo `freshAt` por planilha — nome único, já existia), com o
  MESMO teto de 120 linhas por ciclo. Rascunho fica de fora.
- **A UNIDADE DO SALÁRIO É A QUE O DOL PUBLICOU** (Hour/Week/Bi-Weekly/Month/
  Year/Piece Rate). Pagamento por PEÇA é salário DESCONHECIDO em `wageHora`
  (0, contado em `semSalario`) — inventar $/h de produção é mentir pro
  candidato.
- **`exp` É MESES E NUNCA É SOBRESCRITO PELO SIM/NÃO**: o número publicado
  manda; o Sim/Não vai pra `expReq`. Sem o número, o filtro tem 2 degraus
  honestos em vez de 4 — nunca um dado falso. Os nomes de campo de meses são
  lidos de forma defensiva (o sandbox não alcança a API do DOL pra confirmar
  qual deles o datahub usa).
- **CIDADE TEM UMA RÉGUA SÓ DE LIMPEZA**: `limparCidade` (server.js, ao lado do
  mapa único de estados, agora com VI/GU/AS/MP) serve o robô E a carga das
  planilhas, é idempotente e roda como auto-cura no boot. Title Case só em
  valor todo em CAIXA ALTA (nunca destrói "LaBelle"/"McBee"). A chave canônica
  do v179 (`norm(cidade)+"|"+ESTADO`) não muda.
- **SEMEAR A jul2026 À FORÇA É MESCLAR, NUNCA SUBSTITUIR** (mesma
  `_mesclarPlanilha` do upload): com /data enriquecido, trocar pelo bundled
  apagaria meses de e-mail/cidade/descrição.
- **DIMENSÃO SEM DADO AVISA, NÃO SOME**: toda dimensão de filtro sem dado
  publicado mostra o aviso âmbar. `_soUmValor` cuida só de "1 valor distinto";
  ZERO valor distinto é falta de dado e tem aviso próprio.
- **ALVO DE TOQUE ≥44px NO QUE DESFAZ FILTRO**: botão de filtros, opções do
  painel, × do chip e × da busca. Painel com aria-modal, foco de entrada e
  saída, Escape e aria-pressed em cada opção.
- **O RADAR USA O MOTOR ÚNICO**: guarda o snapshot COMPLETO dos filtros
  (`radar.filtros`, mesma função de snapshot do robô, sem forçar e-mail) e é
  avaliado por `FILTROS.filtrar` — proibida uma 3ª régua de texto. Corpo legado
  ({estados,cidade,q,categoria}) continua aceito.
- **O E-MAIL DO EMPREGADOR SÓ VIAJA INTEIRO PRA PLANO ATIVO OU ADMIN**
  (`mascararEmail` + `podeVerEmailVaga`, função única, em TODA rota que devolve
  vaga). Sem plano vai mascarado com **`hasEmail` preservado** — contagem,
  facetas, "só com e-mail" e o corte da regra 8 não podem depender do texto do
  endereço. A máscara é feita numa CÓPIA (o cache de vagas é compartilhado).
  A fila do robô é montada com a LINHA REAL do servidor (o `caseMeta` da tela é
  só fallback) e endereço com "•" nunca entra nela nem no /api/send.
- **`DOL_API_BASE`/`DOL_FEED_BASE` são só de teste**: o padrão é o host real do
  DOL. É o que torna o enriquecimento e o frescor exercitáveis no `npm test`
  com o feed falso; em produção nada muda (mesmo caminho, headers e ritmo).

## v183–v186 — Varredura total, lotes 1-4

Ordem do dono (18/09/2026): **"O que ainda pode melhorar? O que não faz
sentido existir? Ou funciona errado? Pensa sobre tudo e resolva!"** +
autorização total ("corrija tudo isso que você disse que tá errado"). Uma
auditoria de leitura completa gerou 22 lotes; estes são os 4 primeiros —
identidade do admin, motor de envio, jornada do pedido e páginas públicas.
22 checks novos (553 → 575), suíte 100% verde. sw v54 → v55 (só o lote 3
toca arquivo servido ao cliente).

**v183 — Lote 1: quem aprovou e de quem é o dinheiro** (`server.js`,
`mod-admin-health.js`, `mod-sentinel.js`). Desde o v177-FIX a sessão do
painel admin pode ter como CHAVE INTERNA o USERNAME reservado
("andrio"/"diego") em vez do e-mail — decisão deliberada pra nunca existirem
2 contas pro mesmo admin. Só que a cadeia inteira de ATRIBUIÇÃO entende
E-MAIL: `editorFromEmail("diego")` caía no default `"andrew"` (TODA aprovação
do Diego era gravada como "Andrew"), `isAdminEmail("diego")` é false — então
`_finDonoDe` devolvia "sem dono" e **cada entrada aprovada pelo painel ia pra
fila de "entradas sem dono" do Acerto entre Sócios** — e as 26 guardas de
"admin hardcoded" (banir/desbanir, deletar conta, sentinela, restart de robôs)
davam 403 na cara do painel. Junto, o alarme falso: o sentinela media a saúde
das notificações pelo Gmail pessoal do `ADMIN_EMAIL` — canal que deixou de ser
o principal no v175 e cuja conta nem existe mais sob esse e-mail desde o v172c
—, gritando 🚨 a cada 6h e pintando de vermelho a linha de "Últimas ações dos
robôs", justo onde um alarme de verdade apareceria.

**v184 — Lote 2: motor de envio** (`server.js`). (1) Job ativo com `queue:[]`
é estado NORMAL (mandou a última vaga e espera o refill de ~7min), mas
`reactivateOneAutoJob` exigia fila não-vazia — e o laço de órfãos do watchdog
e o filtro do `diagnoseJob` tinham a MESMA condição: o robô de um cliente
pagante nessa janela não voltava NUNCA depois de um restart, e nenhum dos 3
vigias o pegava (este repo faz deploy a cada commit). (2) O motor dizia "salva
ANTES de tentar envio (evita reprocessamento em crash)" e o que ia pro disco
na hora era NADA — `setAutoJob` é debounced de propósito e `markSent` também
era: um kill duro devolvia a vaga JÁ ENVIADA pra fila e o robô mandava a MESMA
candidatura pro MESMO empregador. (3) Os 2 primeiros passos do plano já
estavam feitos (v179 tirou `row.exp===1` de `_motivoVagaMorta`; o v182 mandou
o Sim/Não pra `expReq`) — só ganharam guarda estrutural.

**v185 — Lote 3: a jornada do pedido** (`app.js`, `index.html`, `server.js`,
sw v55). A ativação provisória (intencional desde 21/07) estava ANULADA pelo
front: só o `checkStatus()` do boot montava o `U` inteiro, então quem comprava
clicava em "Ir para Envio Automático" e batia no cadeado "Plano necessário" —
só um F5 resolvia. Pedido CANCELADO pelo robô (v178) sumia da Home sem uma
palavra. "Próximo passo" e o card-herói mandavam quem é FREE "buscar vagas" e
"ativar o automático" — free tem 0 envios desde o v172. E o passo 2 da compra
pedia de novo nome/WhatsApp/cidade/estado que o cadastro v175 já obriga.

**v186 — Lote 4: páginas públicas** (`guia.html`, `quanto-ganha-h2b.html`,
`h2bapply-funciona.html`, `server.js`). 5 links de conversão de /guia
(prioridade 0.9 no sitemap) e /quanto-ganha-h2b (0.8) apontavam pra
`/oauth/google`, rota que não existe desde o v172c: **quem chegava do Google e
clicava no botão principal caía em 404**. A guarda do v172j existia desde
12/09 — mas a lista `_seoFiles` nunca incluiu esses 2 arquivos. A
/h2bapply-funciona se contradizia dentro de si mesma e prometia resposta de
empregador "traduzida no painel" (o app é só-envio e nunca lê inbox), carta
"gerada" (nada é escrito pelo app) e um JSON-LD de FAQ divergente do texto
visível. /excluir-conta mandava pra uma tela ("Configurações → Excluir minha
conta") que NUNCA existiu.

### Regras novas (não quebrar)

- **A SESSÃO TEM UM E-MAIL SÓ, E ELE É O REAL**: `_sessAdminEmail(s)`
  (`admin_email` da sessão, com fallback pro `user_email`) é a fonte ÚNICA de
  "qual e-mail representa esta sessão", e `_sessAdminNome(s)` é a única régua
  de "Andrio/Diego/e-mail" pra trilha. PROIBIDO voltar a passar `s.user_email`
  cru pra `isAdminEmail`, `editorFromEmail` ou pra qualquer campo de
  atribuição (`ativadoPorEmail`, `lancadoPorEmail`, `porEmail`, `dadoPor`) —
  a chave interna da conta pode ser um username. Guarda estrutural no smoke.
  Em guarda de rota, trocar `isAdminEmail` por `isAdminVip` **não** é
  equivalente: `isAdminVip` aceita qualquer conta com a flag `isAdmin`.
- **O VIGIA MEDE O CANAL QUE EXISTE**: a saúde do e-mail do sistema é
  `NOTIF.conectada()` (mod-notif, v175) — é ela que deixa o botLog do
  sentinela vermelho. O Gmail pessoal do admin continua medido, mas como
  RESERVA (é o que o `pendingOrderAlert` usa) e em nível informativo. Alarme
  que grita todo dia sem nada estar quebrado treina o dono a ignorar o log.
- **FILA VAZIA NÃO É ROBÔ MORTO**: `active:true` + `queue:[]` + `nextSendAt`
  futuro é o estado normal de quem espera o refill. Nem
  `reactivateOneAutoJob`, nem o laço de órfãos, nem o `diagnoseJob` podem
  exigir fila não-vazia. E o reagendamento respeita o `nextSendAt` original —
  chamar `scheduleAuto` na hora dispararia o refill e furaria o intervalo
  humanizado de ~7min contra o Gmail.
- **"JÁ ENVIEI PRA ESSE EMPREGADOR" GRAVA SÍNCRONO**: `markSent` chama
  `persistSent()` (SENT_FILE é só conjunto de e-mail, e os únicos chamadores
  em produção são os 2 pontos de envio bem-sucedido — no máximo 1 gravação por
  candidatura que saiu). `setAutoJob` **continua debounced** de propósito
  (DB_AUTO carrega a fila inteira de todo mundo e é escrito várias vezes por
  envio): a fila pode voltar atrasada num crash, mas `hasSent`/regra 8 corta a
  vaga. PROIBIDO inverter os dois.
- **O `/api/status` É A VERDADE DA TELA, E ELA SE REAPLICA**: `applyStatus(d)`
  (app.js) é a fonte única do que o servidor diz sobre a conta, usada pelo
  `checkStatus` do boot E pelo `syncData`. Ela nunca mexe em tela (nada de
  `showApp`/`sv`) — senão chamá-la no meio do checkout jogaria a pessoa pra
  Home. Depois de enviar um pedido, o front confere 3 vezes (5s/15s/40s) e
  PARA: nada de `setInterval` permanente (Render Free). E o "⚡ liberado na
  hora" só aparece **depois** que o servidor virou a chave — prometer o
  provisório de antemão é mentira quando não há `GEMINI_API_KEY`.
- **GATE DE ENVIO NA TELA = `U.needsPlan`**, o MESMO campo que o `/api/send` e
  o `/api/auto/start` usam. PROIBIDO decidir por `U.plan==='free'`:
  `getPlan()` devolve "vipro" pra quem só tem o automático (armadilha do
  v177-FIX8).
- **A HOME CONTA O QUE ACONTECEU COM O PEDIDO**: o card escolhe o pedido MAIS
  RECENTE por `createdAt` entre pendente e cancelado (nunca um `.find()` que
  depende da ordem da lista), mostra o `motivoCancelamento` por 7 dias, com ×
  pra dispensar, e o cache envelhece em 5min (além de ser invalidado quando o
  `/api/status` muda plano/gate). Aviso ao usuário é sempre tela — `pushToUser`
  é no-op nesta reconstrução, então nenhum texto pode prometer notificação.
- **O CHECKOUT NÃO PEDE O QUE O CADASTRO JÁ TEM**: com nome, WhatsApp, cidade
  e estado na conta, o passo 2 é CONFIRMAÇÃO em leitura com link pra corrigir
  no Perfil; faltando cidade ou estado, cai no formulário editável
  pré-preenchido — conta legada nunca pode travar a compra.
- **A LISTA `_seoFiles` DO SMOKE COBRE TODA PÁGINA PÚBLICA**: hoje
  h2bapply-funciona, h2b-e-golpe, como-usar, tutorial-conteudo, guia,
  quanto-ganha-h2b e os templates do server.js. Página pública nova entra
  nessa lista NO MESMO COMMIT — foi a ausência dela que deixou 5 CTAs em 404
  por meses.
- **FAQ ESTRUTURADA = TEXTO VISÍVEL**: cada `acceptedAnswer` do JSON-LD tem
  que aparecer IGUAL no HTML da mesma página (guarda que não envelhece a cada
  reescrita de copy). O Google penaliza FAQPage que não bate com a página.
- **NENHUMA PÁGINA PÚBLICA VENDE LOGIN PELO GOOGLE**: o cadastro é usuário e
  senha desde o v172c; o Google só aparece DEPOIS do plano ativo, pra conectar
  o Gmail de ENVIO (permissão só de enviar, endereço PERMANENTE). Guarda por
  frase no smoke, cobrindo as 4 páginas + server.js.

## v187–v190 — Varredura total, lotes 5-8

Continuação direta do v183–v186 (mesma ordem do dono, 18/09/2026: **"O que
ainda pode melhorar? O que não faz sentido existir? Ou funciona errado? Pensa
sobre tudo e resolva!"** + autorização total). Estes 4 lotes são plano de
plano, limites e mensagem de quem pagou · painel admin (task #111) · promessas
de notificação · velocidade do servidor. 21 checks novos (575 → 596), 3
asserções antigas atualizadas porque codificavam comportamento errado. sw v55
→ v58 (o lote 8 é 100% server-side).

**v187 — Lote 5: quem acabou de pagar** (`server.js`, `app.js`, sw v56). Dois
furos que só atingiam cliente PAGANTE. (1) A ativação provisória gravava o vip
SEM `vip.limits`, então `getManualLimit`/`getAutoLimit` caíam na tabela LEGADA
(`PLAN_LIMITS`): VIPro provisório dava 200+200/dia em vez dos 100+100 vendidos
— e quando o admin confirmava o pedido (que carimba `limitesDoPlanoNovo`) o
limite CAÍA PELA METADE, parecendo punição por pagar. As concessões manuais
(`vip/activate`, `vip/set-expiry`) tinham a mesma lacuna. (2) Se a conferência
humana passasse dos 3 dias do provisório, TODOS os gates diziam "Seu plano
venceu em DD/MM — assine um plano" pra quem já tinha pago e cujo pedido estava
na mesa: o site induzia um SEGUNDO pagamento.

**v188 — Lote 6: painel admin** (`admin.html`, `server.js`, sw v57). As duas
tarefas nominais do backlog do dono (task #111) e o maior buraco de receita da
auditoria tinham a MESMA raiz: o servidor já sabia a resposta e a tela não
perguntava. (A) `/api/pedidos` sempre filtrou por status e sempre devolveu o
pedido inteiro — o painel pedia só "pendente" e descartava o resto; agora tem
histórico com filtro, busca, trilha de quem aprovou/cancelou e por quê,
Detalhes (usando o retrato de VIP que `GET /api/pedido/:id` já devolvia) e
confirm de aprovação que diz QUEM, QUAL PLANO e QUANTO. (B) As 4 rotas de VIP
estavam prontas, auditadas e reversíveis — sem nenhum botão. (C) O sentinela
detectava pagante com robô morto a cada 6h e avisava por `sendNotifEmail` e
`pushToUser`, os dois no-op: o achado não chegava a ninguém.

**v189 — Lote 7: o site parou de prometer notificação** (`app.js`,
`index.html`, `tutorial-conteudo.html`, `server.js`, `mod-planilhas.js`, sw
v58). Não existe canal: `pushToUser` é função vazia, `PUSH_ENABLED=false`, sem
VAPID e sem rota `/api/push/*`; o único `new Notification` era o de TESTE, na
hora em que a permissão era concedida. Mesmo assim o app pedia a permissão
sozinho no 1º login, prometia "avisamos NA HORA" na tela logo depois do Pix,
repetia ao ligar o robô, vendia o Radar como "aviso no celular" com um
contador "🔔 N avisos já enviados" que subia sem nada sair, e ensinava tudo
isso no tutorial. Removido o plumbing morto inteiro; o Radar virou o que
sempre foi de verdade (filtro salvo com contagem REAL de vagas novas).

**v190 — Lote 8: velocidade** (`server.js`, `storage.js`, sem tocar em arquivo
servido ao cliente). `addLog` gravava o `auto_logs.json` INTEIRO (de todos os
usuários) de forma síncrona a cada candidatura; `storagePersist` serializava
cada banco DUAS vezes por gravação (a 2ª indentada: ~2,2x o tempo, +37% de
bytes, num servidor que já deu ENOSPC); `/api/public-stats` varria todos os
usuários e todo o histórico, sem cache, chamada a cada 30s por CADA aba
aberta.

### Regras novas (não quebrar)

- **TODA ATIVAÇÃO CARIMBA O CONTRATO, E CARIMBO NÃO ATROPELA LEGADO**:
  `limitsParaAtivacaoAdmin(target,planName)` é a régua ÚNICA das concessões
  manuais (vip/activate e vip/set-expiry) — recarimba quando o tier muda
  dentro do contrato novo, NUNCA carimba por cima de contrato LEGADO ainda
  ativo ("nenhum pagante perde nada") e carimba a tabela de hoje em toda
  ativação nova. A ativação provisória e a aprovação de pedido carimbam
  direto (ali o plano vendido é sempre o da tabela nova). Mudar limite de
  plano continua sendo mexer na TABELA (`PLAN_LIMITS_NEW`), nunca num `if`.
- **QUEM PAGOU NUNCA É MANDADO PAGAR DE NOVO**: com a janela provisória
  vencida e o pedido ainda `pendente`, `planGateMsg` (servidor) e
  `_planGateSubTxt` (tela — fonte única dos 2 gates e do toast do robô
  pausado) dizem que o pedido está com a equipe. O BLOQUEIO não muda (402,
  "ZERO envio grátis" intacto) e o plano que venceu DE VERDADE continua
  citando a data exata (v172h). `/api/status` expõe `provisorioPendente`.
- **REVOGAR PLANO NÃO APAGA A HISTÓRIA**: `/api/admin/vip/revoke` é a ÚNICA
  rota de revogação (a duplicata `/api/admin/revoke-vip` foi removida: sem
  chamador, sem `logAdminAction`, sem `delAutoJob`, e criava registro pra
  e-mail inexistente). Ela zera os dois relógios e para o robô, mas PRESERVA
  `vip.creditos` — é o extrato que a régua do ⚠️ e a auditoria financeira
  leem. Toda rota de VIP atribui pelo `_sessAdminEmail(s)` (v183 LOTE 1).
- **O PAINEL MOSTRA SE O CLIENTE CONSEGUE ENVIAR**: `/api/admin/contabilidade`
  leva, por usuário, `gmailConectado` (BOOLEANO — token nunca viaja) e o
  estado cru do robô; o card "Robôs parados de quem paga" lê o relatório do
  `mod-sentinel` (régua ÚNICA de "robô quebrado" — proibida uma 2ª no
  navegador) e roda a varredura sob demanda. "Dias de cortesia" é coluna
  ADITIVA ao lado de "dias pagos": a régua do ⚠️ (só `tipo:"pago"`) não muda.
- **NENHUMA TELA PROMETE AVISO ENQUANTO NÃO EXISTIR CANAL**: com
  `PUSH_ENABLED=false`, é PROIBIDO em qualquer arquivo servido ao cliente
  qualquer promessa de notificação/push/"aviso no celular", e proibido pedir
  a permissão do navegador (pedir uma permissão que nunca vai ser usada
  queima o pedido pro dia em que houver push de verdade). Guarda permanente
  no smoke, que desconta comentários — ela mede o que EXECUTA, não o texto
  que explica a remoção (mesmo cuidado vale pra qualquer guarda por frase).
- **O RADAR É UM FILTRO SALVO**: `registrarVagasNovasNoRadar` (antiga
  `notificarRadares`) CONTA as vagas novas que combinam (`radar.novas` +
  `ultimaEm`, pela mesma `FILTROS.filtrar`) e o usuário vê quando abre o
  site. Proibido reintroduzir contador de "avisos enviados" — o antigo
  `totalAvisos` subia sem que nada jamais tivesse saído.
- **VIA QUENTE NÃO GRAVA BANCO INTEIRO DE FORMA SÍNCRONA — E NEM CONFIA EM
  DEBOUNCE PURO**: `addLog` usa `persistLogsThrottled` (`persistThrottled`:
  agrupa como o debounce, mas o teto de 30s garante uma gravação real mesmo
  com tráfego contínuo — debounce puro faz `clearTimeout` a cada chamada e
  pode nunca disparar, e aí um OOM leva todo o log desde o boot).
  `persistLogsImmediate` continua SÓ nas compactações de boot. `markSent`
  continua síncrono e `setAutoJob` continua debounced (v184).
- **UM BANCO SE SERIALIZA UMA VEZ POR GRAVAÇÃO**: dentro de `storagePersist`
  é proibido um 2º `JSON.stringify` do mesmo dado (o espelho JSON reusa o
  `payload`). O payload continua sendo calculado no topo da função de
  propósito: pro `users.json` o `persist()` do server.js já trocou `data`
  pela cópia CIFRADA antes de chamar o storage.
- **ROTA PÚBLICA QUE VARRE O BANCO INTEIRO TEM CACHE**: `/api/public-stats`
  (sem cookie, sem rate-limit, chamada a cada 30s por aba aberta) responde de
  um cache de 60s. Vale pra qualquer rota de vitrine nova: número de vitrine
  pode ter 1 minuto de atraso; dinheiro e limite de envio, NUNCA.

## v191–v194 — Varredura total, lotes 9-12

Continuação direta do v183–v186 e do v187–v190 (mesma ordem do dono,
18/09/2026: **"O que ainda pode melhorar? O que não faz sentido existir? Ou
funciona errado? Pensa sobre tudo e resolva!"** + autorização total). Estes 4
lotes são recuperação de desastre · comprovantes fora da RAM · a rota do
dinheiro com régua por item · duas rotas que contrariavam regra escrita do
dono. 23 checks novos (596 → 619) e 6 asserções antigas atualizadas porque
codificavam o comportamento errado. **Nenhum arquivo servido ao cliente mudou
— sw.js segue em v58** (os 4 lotes são 100% servidor, testes e documentação).

**v191 — Lote 9: restaurar backup parou de se desfazer sozinho**
(`server.js`, `mod-admin-v2.js`, `storage.js`, `RESTAURACAO_BACKUP.md`). O
roteiro de emergência era "ensaiado" só até a metade: ninguém nunca tinha
restaurado com o SERVIDOR VIVO e reiniciado depois — e era aí que ele se
desfazia. A rota devolvia os `.json` e apagava o `.db`, mas o processo seguia
com TUDO em memória no estado PRÉ-restore: em segundos um `setUser` debounced
regravava `users.json`, e o "reinicie o servidor" mandava SIGTERM, cujo
`flushAll` grava a memória inteira por cima. Pedidos e financeiro (fora do
flushAll) voltavam; usuários, histórico e robôs não — restauração MISTA e
silenciosa, no procedimento que se executa em pânico. Junto: `flushAll`
cancelava todo debounce pendente e regravava só uma LISTA FIXA (journey.json
se perdia em todo deploy) e podia serializar `users.json`/`history.json` duas
vezes no mesmo sinal; backup 2min após TODO boot com retenção de 3 e deploy a
cada commit (3 commits numa tarde = zero backup de ontem); a cópia da pasta
`cvs/` era `fs.cpSync` — event loop travado pra todo mundo justamente quando
todos reconectam pós-deploy; e o `backup.json` de 10 em 10min reserializava
todos os usuários gravando `refresh_token` e hash de senha em TEXTO PURO (por
fora do `DATA_ENC_KEY`) num arquivo que ninguém jamais leu.

**v192 — Lote 10: comprovante de pedido saiu da RAM** (`server.js`,
`mod-admin-v2.js`, `RESTAURACAO_BACKUP.md`). Cada pedido segurava o
comprovante inteiro em base64 (até ~8MB) dentro de `DB_PEDIDOS`, carregado no
boot e mantido pra sempre — inclusive de pedido aprovado/cancelado meses
atrás — e QUALQUER mudança de status chamava `persistPedidos()`, que
serializa TODOS eles: o servidor engasgava a cada clique do admin e a RAM só
subia num processo que já deu OOM de 2GB. O próprio raio-X de memória (v163)
apontava isto como "candidato nº1 a migrar pra disco com leitura sob
demanda". Mesmo movimento do v21 com os PDFs de currículo.

**v193 — Lote 11: /api/pedido blindado** (`server.js`). `pagoEm` vinha CRU do
cliente e só virava data na APROVAÇÃO, depois de creditar os dias:
`new Date("xyz").toISOString()` estoura RangeError → 500, `persistPedidos`
nunca roda, dias concedidos, ZERO caixa, e a 2ª tentativa bate no 409 "já foi
ativado" — o "pedido ativo sem caixa" que a contabilidade existe pra evitar
(com data válida mas absurda, o cliente escolhia o mês do DRE). Junto: campos
livres sem tipo nem teto (megabytes por pedido em `DB_PEDIDOS`, tudo inteiro
na lista do admin), `desconto` vindo do cliente e impresso no aviso aos
sócios, e o GET por id devolvendo o pedido CRU pro próprio usuário — furando
a whitelist que a LISTA aplica de propósito desde o MC5-P2.

**v194 — Lote 12: rotas que contrariavam regra escrita do dono**
(`server.js`). (1) A ordem v178 fechou a pergunta — pedido com valor errado é
CANCELADO e refeito, nunca corrigido — mas `/api/admin/pedido-set-valor` e o
branch `corrigirValor` do PATCH continuavam vivos, sem nenhum botão no
painel: por curl qualquer admin reescrevia o valor de um pedido (a rota nem
olhava o status — reescrevia pago e cancelado, sincronizando o caixa junto) e
ativava. (2) O ramo `isReply` do `/api/send` não tinha NENHUM chamador (a aba
Respostas não existe e o app é só-envio) e era um bypass de verdade: com
`isReply:true` + um `threadId` que o próprio `/api/send` devolveu, o envio
pulava limite diário, cooldown, freio de rajada, "já enviei pra esse
empregador" (regra 8) e a fila do automático — até 50 e-mails/dia extras pra
empregador JÁ contatado, com `countedAsManual:false`.

### Regras novas (não quebrar)

- **RESTAURAR BACKUP CONGELA AS GRAVAÇÕES ATÉ O REINÍCIO**:
  `congelarGravacoes()` liga um portão ÚNICO dentro de `persist()` (todo banco
  passa por ele) + `_persistNotifCooldowns`, cancela os debounces pendentes e
  o timer de sessões, e o `flushAll` do SIGTERM RESPEITA o congelamento. A
  rota responde `congelado:true` e o site segue no ar servindo o estado antigo
  da memória até o restart. PROIBIDO um caminho de escrita novo que não passe
  por `persist()` sem checar a flag — sem isso o roteiro do
  `RESTAURACAO_BACKUP.md` volta a mentir.
- **O DESLIGAMENTO GRAVA TODO DEBOUNCE PENDENTE, E CADA BANCO UMA VEZ SÓ**: o
  mapa `_persistDebounceTimers` guarda `{tid,data}` e o `flushAll` percorre
  TUDO que está pendente antes da lista fixa, deduplicando por arquivo.
  Persistência nova com `persistDebounced` já nasce coberta — não precisa (e
  não deve) virar mais uma linha na lista fixa. A linha
  `[shutdown] ✅ Dados salvos (...): a,b,c` é a prova, e o smoke lê ela.
- **BACKUP DE BOOT SÓ SE O MAIS RECENTE JÁ TIVER ≥12h**: com deploy a cada
  commit e retenção de 3, backup de boot sem freio apaga os dias anteriores.
  A pasta continua nascendo com o prefixo de data (`/^\d{4}-/`) — é por ele
  que a poda e a faxina de emergência enxergam; prefixo novo criaria
  diretório invisível pras duas (o incidente do ENOSPC).
- **ARQUIVO DE USUÁRIO NÃO MORA DENTRO DE JSON DE BANCO**: PDFs em `cvs/`
  (v21), comprovantes de pedido em `comprovantes/` (v192), sempre com escrita
  atômica (tmp+rename) e leitura SOB DEMANDA. Pasta nova de arquivo entra no
  `criarBackupCompleto` **e** no backup/restore do painel NO MESMO COMMIT —
  backup sem ela devolve conta sem currículo ou pedido sem prova de pagamento.
  Migração de boot idempotente, de QUALQUER status, e nada sai da memória
  antes de o arquivo existir em disco.
- **"TEM COMPROVANTE?" É UMA PERGUNTA SÓ**: `temComprovante(pd)` (arquivo em
  disco OU legado inline) e `loadComprovante(pd)` pros bytes. Proibido voltar
  a espalhar `!!pd.comprovante` — era assim que cada tela decidia sozinha.
  O contrato das rotas não mudou: `GET /api/pedido/:id` (admin) devolve o
  base64 como sempre, só que lido do disco, numa CÓPIA.
- **DATA QUE VIRA DINHEIRO É VALIDADA NA PORTA**: `pagoEm` aceita número ou
  string parseável dentro de uma faixa sã (≥2024, ≤ hoje+36h) — fora disso,
  400 na cara, nunca "corrige depois" (v178). Todo ponto que converte data de
  pagamento em `Date` DEPOIS de mexer em plano/dias tem cinto e suspensório
  (`Number.isFinite` → hoje) — exceção em conversão de data nunca pode
  acontecer depois de creditar dias.
- **CAMPO LIVRE DE ROTA PÚBLICA TEM TIPO E TETO**: `String(x||"").slice(n)`
  com os mesmos tetos do cadastro. Campo que nenhuma tela manda (`desconto`)
  é forçado ao valor neutro, não "aceito por via das dúvidas".
- **O QUE O DONO DO PEDIDO VÊ É UMA FUNÇÃO SÓ**: `_pedidoVisaoUsuario(pd)`
  serve a LISTA e o DETALHE. Nunca `{...pd}` pro usuário comum: junto vão
  `preCheck` (com e-mail de OUTRO usuário no `dupAlerta`), `notaAdmin` e
  `avisoFalhas`. `motivoCancelamento` faz parte da projeção — é o que o card
  da Home (v185) mostra.
- **VALOR DE PEDIDO NÃO SE CORRIGE**: cancela e refaz (v178). Não existe rota
  nem branch de correção; a guarda do smoke é NEGATIVA pra regra não voltar
  sozinha. Os campos `valorOriginal`/`valorCorrigidoPor`/`valorCorrigidoEm`
  continuam nas respostas como LEITURA — apagá-los destruiria a trilha de
  pedido antigo já carimbado.
- **O APP SÓ ENVIA**: `/api/send` recusa `isReply:true` com 400 e IGNORA
  `threadId`/`messageId` (cliente antigo em cache não perde a candidatura).
  Toda candidatura passa pelo limite diário, cooldown, freio de rajada, regra
  8 e fila do automático — não existe caminho "de resposta" que pule isso.
  Na seleção de remetente, escolher explicitamente o e-mail PRINCIPAL é um
  caso legítimo com ramo próprio (`if(requestedSender && requestedSender!==
  s.user_email){…} else if(!requestedSender){round-robin} else {principal}`).

## v195–v198 — Varredura total, lotes 13-16

Continuação direta do v183–v186, v187–v190 e v191–v194 (mesma ordem do dono,
18/09/2026: **"O que ainda pode melhorar? O que não faz sentido existir? Ou
funciona errado? Pensa sobre tudo e resolva!"** + autorização total). Estes 4
lotes são o Gmail de envio · o trato com o DOL · os números e promessas do
site · a faxina do front. 34 checks novos (619 → 653), 2 asserções antigas
atualizadas porque codificavam o comportamento errado. sw v58 → v62.

**v195 — Lote 13: reconectar o Gmail volta a ligar o robô** (`server.js`,
`app.js`, `mod-watchdogs.js`, `index.html`, sw v59). Cliente PAGANTE com o
automático parado por autenticação era mandado pra um botão que não existe:
TODAS as instruções de pausa (os status/dicas do front nos 3 idiomas, o toast,
o `addLog` do motor, o diagnóstico de queda rápida, o watchdog e o Token
Guardian) diziam "saia e faça login com o Google de novo" — mas o login do
site é usuário+senha desde o v172c e `/oauth/start` é dead-end. E quando ele
acertava mesmo assim, o callback do `/oauth/connect-send` só limpava
`rtInvalid`: o job continuava `paused_*` até a pessoa achar o botão genérico
"Retomar". Junto ia o aquecimento: o relógio do Gmail PRINCIPAL era o
`created_at` do CADASTRO, mas desde o v172c o Gmail só é conectado DEPOIS de
pagar — conta antiga conectava um Gmail novinho em folha e entrava sem teto
nenhum (`cap=null`), justo o caso que o aquecimento existe pra proteger; e o
`primaryWarmup` que o servidor calculava não era lido por tela nenhuma,
enquanto o tutorial prometia "o selo 🌱 no Perfil mostra o estágio".

**v196 — Lote 14: educado com o DOL** (`server.js`, `mod-planilhas.js`,
`sw.js`, sw v60). O IP deste servidor no DOL é recurso COMPARTILHADO: se ele
levar 403/429, os 5 robôs de planilha e as "Vagas ao Vivo" morrem pra TODO
MUNDO ao mesmo tempo. Três portas escancaradas: `/proxy` repassava QUALQUER
método/corpo pra seasonaljobs.dol.gov com o nosso IP, sem sessão, sem
rate-limit e com CORS `*` — e nenhuma tela do site chamava; `/api/jobs`,
`/api/sheet-detail` e `/api/sheet-batch` batiam no DOL a CADA chamada anônima
(o batch podia virar 11 requisições) com `case`/`state` interpolados crus no
`$filter`; e o enriquecimento reperguntava ao governo, a cada 30min e PRA
SEMPRE, as linhas que o DOL já tinha respondido sem ter o que dar — a jul2026
inteira (2.625 linhas, zero e-mail) nesse laço, com uma linha de log por vaga
engolindo o ring de 1500 do `botLog`.

**v197 — Lote 15: os números e as promessas batem com o código**
(`index.html`, `app.js`, `server.js`, `como-usar.html`,
`tutorial-conteudo.html`, sw v61). Cinco textos vendiam um produto diferente
do que o motor entrega, todos cobertos pela regra v172j: a landing prometia
"prioridade máxima na fila" (não existe: a única ordenação é DENTRO da fila do
próprio usuário), "aumenta seu limite diário" (grátis é 0 — não aumenta,
LIBERA) e robô "até 400 candidaturas/dia" (o automático máximo é 200); um
modal morto ainda anunciava "Free (20 manual + 10 auto/dia)"; cinco lugares
diziam "5–6 min" entre envios enquanto o motor manda a cada ~7 — e a PREVISÃO
de quando a fila termina usava 5,5 min, ~27% otimista; Termos, /terms,
como-usar e tutorial mandavam "adicionar 2 ou mais contas Gmail" num produto
onde VIP/VIPro podem 1 e DoublePro no máximo 2; o rodapé afirmava "mantido por
doações — nunca por venda" 200 linhas abaixo de "assina um plano via PIX"; e
quem JÁ PAGA e batia o limite do dia lia "Assine um plano" e "Continuar amanhã
de graça".

**v198 — Lote 16: faxina no front** (`app.js`, `index.html`,
`h2b-extras-user.js`, `check-duplicates.js`, `check-xss-guard.js`,
`server.js`, sw v62). O front carregava ~470 linhas que ninguém chamava: o
subsistema de "Modelos de e-mail" inteiro (morto desde o v22 — `BUILTIN_
TEMPLATES=[]`, 20 funções órfãs, um overlay inalcançável e 3 rotas), que ainda
custava 1 fetch a CADA abertura do Perfil; 31 funções sem nenhum chamador; um
chip de limite que pintava um `#hdr-lim` inexistente, chamado 10x por sessão;
e o `check-duplicates.js` — a guarda que nasceu porque "a segunda declaração
sobrescreve a primeira em silêncio" no front — não varria justamente o
`app.js`. O rótulo de plano estava escrito em 8 grafias divergentes e o header
ainda rotulava pelo NOME do plano: quem tinha só o automático ativo via
"🤖 VIPro" com 0 manuais/dia, o mesmo bug que o v177-FIX8 corrigiu só no
Perfil. E sobravam 4 ocorrências do `${p.icon}` cru que o v177-FIX2 corrigiu
num 5º lugar.

### Regras novas (não quebrar)

- **RECONECTAR O GMAIL RETOMA O ROBÔ, E O RITMO É PRESERVADO**:
  `retomarAutoAposReconexao(email)` (server.js) é chamada pelo callback do
  `/oauth/connect-send` e religa o job parado por autenticação
  (`AUTH_PAUSED_STATUSES`) **só** com automático ativo (ou admin) e
  `refresh_token` de verdade — o gate v172h não muda. `nextSendAt` futuro vira
  timer pro tempo que FALTAVA; nunca um `scheduleAuto` na hora (dispararia o
  refill e furaria os ~7min do v184). Retomar em silêncio confunde tanto
  quanto parar em silêncio: fica `addLog` no histórico e o retorno leva
  `&autoRetomado=1`, que a tela transforma em aviso.
- **TODA INSTRUÇÃO DE PAUSA APONTA PRO CAMINHO QUE EXISTE**: o cartão
  "Conectar meu Gmail" (`/oauth/connect-send`). PROIBIDO em qualquer arquivo
  servido ao cliente, log do motor ou vigia mandar "fazer login com o Google
  de novo" — o login do site é usuário+senha desde o v172c. Texto de pausa
  novo entra nos **3 dicionários no mesmo commit**: 1 idioma consertado e 2
  mentindo é o mesmo bug com outra cara. Guarda por frase no smoke.
- **O RELÓGIO DO AQUECIMENTO DO GMAIL PRINCIPAL É A CONEXÃO**:
  `gmailConnectedAt || created_at`, carimbado **só na 1ª conexão** (o Gmail de
  envio é PERMANENTE — recarimbar numa reconexão zeraria o aquecimento de uma
  conta madura). O fail-open do `warmupCapForSender` continua: sem data
  conhecida, NUNCA bloqueia. O selo 🌱 é HTML ÚNICO (`_warmupBadgeHTML`, usado
  pelo principal e pelos extras) e é PROIBIDO esconder o throttling do
  usuário.
- **O IP DO SERVIDOR NO DOL É DE TODO MUNDO**: não existe proxy aberto pro
  DOL (o `/proxy` foi removido e não volta). As 3 rotas públicas que falam com
  o DOL continuam **públicas** (a busca de SEO e o carregamento em background
  do app dependem disso), mas: (a) `/api/jobs` responde de um CACHE por
  combinação de filtros — é ele que corta a amplificação, mais que o 429 —
  guardando a resposta CRUA (a máscara de e-mail do v182 LOTE 10 é por
  requisição, sempre); (b) rate-limit GENEROSO por IP, preferindo o e-mail da
  sessão (CGNAT: um 429 num fluxo humano é pior que o problema); (c)
  sanitização que PRESERVA — aspa do estado ESCAPADA no padrão OData (nunca um
  `/^[A-Z]{2}$/` cego, que quebraria o nome por extenso) e case number só
  passa se FOR um case number (`/^[A-Z0-9-]{5,24}$/`). `DOL_API_BASE` vale
  também no server.js (mesma régua do v182): em produção o padrão é o host
  real.
- **O QUE O DOL JÁ DISSE QUE NÃO TEM NÃO SE REPERGUNTA NA HORA**: o carimbo
  `row.eq` sai da fila do robô por 60h (janela 48-72h de propósito: e-mail que
  aparece no DOL é vaga candidatável). O PAINEL continua contando a linha como
  pendente — ela é — e ganha `aguardandoDol`; quem enxerga "pendente agora"
  (`pendentesAgora`/`semEmailAgora`) é o robô. Log de vaga sem e-mail é RESUMO
  por ciclo, nunca 1 linha por vaga (o ring de 1500 do botLog é compartilhado
  com frescor, mensal e sentinela).
- **TEXTO DE PRODUTO ESPELHA O CÓDIGO, NUNCA O CONTRÁRIO**: os números de
  envio/dia da landing e da calculadora derivam de `PLAN_LIMITS_NEW`
  (guarda permanente no smoke, no molde da que já existia pra
  /h2bapply-funciona); o intervalo do robô tem UMA constante no front
  (`AUTO_INT_MIN/MAX/AVG`, espelhando `calcSmartInterval`) e é PROIBIDO um
  arquivo servido dizer "5–6 min" ou calcular previsão com 5,5; o texto de
  Gmail por plano é o MESMO nos 8 pontos (VIP/VIPro 1 conta, DoublePro 2) —
  PROIBIDO mandar "adicionar 2 ou mais contas"; e mexer no texto dos TERMOS
  obriga a subir `versaoTermos` no mesmo commit, senão consentimentos velhos e
  novos apontam pra textos diferentes com a mesma etiqueta.
- **O FUNIL DO LIMITE LÊ AS DUAS DIMENSÕES**: `limitUpsell` ramifica por
  `U.manualLimit`/`U.autoLimit` (que são 0 quando aquele lado não está ativo —
  v172i), nunca por "tem plano"; DoublePro com os 2 lados ativos e admin não
  veem upsell nenhum. Nenhum texto de limite promete "de graça" — a conta
  grátis envia ZERO desde o v172.
- **RÓTULO DE PLANO: DUAS FUNÇÕES, ZERO MAPAS SOLTOS**. `planLabelAtivo()` diz
  o que a conta pode fazer HOJE, derivado de `vip.manualExpires`/`autoExpires`
  (⭐ VIP · 🤖 Pro · ⭐🤖 VIPro · 💎 DoublePro · Grátis) e serve o header;
  `planBadgeHTML()` é o badge com dias. `PLAN_NAMES`/`planNomePedido()` só
  valem onde o rótulo se refere a um PEDIDO/plano COMPRADO. PROIBIDO um mapa
  novo por nome de plano pra dizer o que a conta pode fazer — é a armadilha do
  v177-FIX8 (`getPlan()` devolve "vipro" pra quem só tem o automático).
- **FUNÇÃO DUPLICADA É VIGIADA NO FRONT INTEIRO**: `check-duplicates.js` varre
  server.js, **app.js**, os `mod-*.js`, os `<script>` inline de index/admin e
  o h2b-extras-user.js. O maior arquivo servido ao cliente estava de fora da
  guarda que existe justamente por causa dele.
- **ÍCONE DE PERFIL É CAMPO LIVRE**: `p.icon`/`selP.icon` passam por `esc()`
  em TODO ponto (mesma classe do `${icon}` do v177-FIX2). E a mensagem de erro
  do `check-xss-guard.js` ensina a ASSINATURA — a ALLOWLIST é indexada por
  assinatura, e uma entrada "arquivo:linha" nasce morta e envelhece a cada
  edição.
- **UMA VERDADE POR PREFERÊNCIA NO APARELHO**: o tema é `h2b_theme` (fora do
  helper do módulo de extras, que prefixa `hx_`) e é aplicado uma vez só, pelo
  `<head>` do index, antes do primeiro paint. Rascunho de texto em
  localStorage tem que ter ESCOPO (o `draft_<id>` global entregava o texto da
  Conta A pra Conta B no mesmo aparelho — mesma classe que o v177-FIX6
  fechou). `setInterval` perpétuo pra "melhoria" com zero casos não existe.

## v199–v201 — Varredura total, lotes 17-19

Continuação direta do v183–v186, v187–v190, v191–v194 e v195–v198 (mesma ordem
do dono, 18/09/2026: **"O que ainda pode melhorar? O que não faz sentido
existir? Ou funciona errado? Pensa sobre tudo e resolva!"** + autorização
total). Estes 3 lotes são o português fixo · a faxina do servidor · as guardas
da suíte. 26 checks novos e 6 asserções antigas removidas ou reescritas porque
codificavam comportamento que não existe mais (654 → 676). sw v62 → v65.

**v199 — Lote 17: português fixo de verdade** (`app.js`, `server.js`, sw v63).
O README e este arquivo dizem que "o app não tem seletor de idioma nem detecta
idioma do navegador — é só em português, de propósito". A regra era declarada e
NÃO era real: `_curLang` aceitava `'en'`/`'es'` do localStorage `h2b_lang`,
gravado a partir do `d.language` que o servidor devolvia, e `/api/settings`
aceitava e gravava pt|en|es. Como NENHUMA tela tem botão de idioma, uma conta
com `language:'en'` (legada ou gravada por um POST direto) abria o site inteiro
em inglês **sem nenhum caminho de volta**. Junto saíram 3 resíduos que
procuravam `#lang-label`/`#lang-flag`/`.lang-opt` (não existem no HTML), o POST
de idioma que rodava a CADA `applyLang()` e o evento `h2b:langchange` (zero
ouvintes no repo).

**v200 — Lote 18: faxina do servidor** (`server.js`, `app.js`,
`mod-watchdogs.js`, `mod-sentinel.js`, sw v64). 786 linhas a menos no server.js,
todas provadas inalcançáveis: o stack inteiro de leitura de caixa de entrada
(`gmailFetchInbox`, `gmailMarkRead`, o parser de mensagem, `matchAppToEmail` e
as 3 rotas `/api/inbox*` — duas delas SEM guarda, chamariam o Gmail com um
escopo que a conta não tem), o callback-legacy sob `if(false&&…)`, o índice
`app_index.json` (ESCRITO a cada candidatura enviada pra alimentar um leitor que
também era inalcançável), o leitor de bounce que só rodava dentro dele, 2 sinks
sem front (`/api/note/:id`, `/api/alerts`), o `d.settings` do `/api/settings`
(merge de objeto arbitrário do cliente dentro do users.json) e 5 bancos que só
eram carregados no boot e regravados no shutdown. Mais 2 vigias que só existiam
no papel e uma afirmação diária falsa (ver regras abaixo).

**v201 — Lote 19: as guardas da suíte** (`smoke-test.js`, `sw.js`,
`sw-bump.js`, `package.json`, `.node-version`, `CLAUDE.md`, sw v65). Três
buracos de confiança: as 2 guardas do CACHE_NAME eram sempre-verdadeiras (só
conferiam "versão ≥ v43"); a suíte subia o servidor UMA vez, num disco limpo e
sempre com `STORAGE=json`, então nem a idempotência das migrações de boot nem o
SQLite que roda em produção eram exercitados; e um check com título de feature
de outro projeto ("Respostas Certas") passava só pelo portão genérico
`/api/admin`.

### Regras novas (não quebrar)

- **O IDIOMA É UMA CONSTANTE**: `const _curLang = 'pt'` — uma atribuição só, em
  todo o front. É PROIBIDO ler/gravar `h2b_lang`, consultar `navigator.language`
  ou mandar idioma pro servidor. A whitelist do `/api/settings` é `"pt"` e só
  (`'pt-BR'` continua sendo aceito e normalizado — é o que toda conta antiga
  carrega). Os dicionários EN/ES e as guardas i18n continuam VIVOS por decisão
  do dono: o dia em que existir seletor, muda-se essa linha e mais nada. O que
  morreu foram 235 chaves que nenhuma tela usa (medidas por script, régua
  conservadora: só entra quem não aparece em lugar nenhum fora do dicionário,
  contando os prefixos montados dinamicamente) e 24 chaves DUPLICADAS dentro do
  mesmo dicionário — o JS sobrescreve a primeira em silêncio, e uma delas
  (`send_profile`) tinha 2 valores diferentes. Guarda nova: **os 3 dicionários
  têm EXATAMENTE o mesmo conjunto de chaves, sem duplicata** — chave que nasce
  em 1 língua só é buraco de tradução que a i18n-1 só pega quando a chave chega
  ao HTML.
- **CONTA PRESA EM DADO RUIM É CURADA POR MIGRAÇÃO, NUNCA SÓ "PRA FRENTE"**:
  `_migrarIdiomaParaPt` normaliza no boot todo `language !== "pt"`, com log de
  quantas contas e idempotente (no boot seguinte ninguém bate na condição). E
  conta nova já nasce com o valor final (`"pt"`, não `"pt-BR"`) — senão a
  migração teria trabalho eterno e o 2º boot acusaria reaplicação.
- **O APP SÓ ENVIA — E AGORA SÓ EXISTE O QUE ENVIA**: não há mais nenhuma
  função, rota ou banco de leitura de caixa de entrada. `GMAIL_SEND_ONLY`
  continua `const true` como documentação (guarda própria no smoke).
  `pushToUser`/`sendNotifEmail` FICAM: são contrato de injeção de 4 módulos, e a
  decisão de mantê-los como stubs está escrita no mod-config.js.
- **REMOVER O LEITOR SEM REMOVER O ESCRITOR É O PIOR DOS MUNDOS**: o
  `app_index.json` era escrito a cada candidatura pra alimentar um único leitor
  morto. Índice, escritor e leitor saíram no MESMO commit. Nada gravado em disco
  é apagado (campos antigos em registros continuam lá, só param de ser
  alimentados) — a mesma régua vale pra qualquer sink futuro.
- **OS 3 BANCOS DE BOUNCE SÃO HISTÓRICO + AJUSTE MANUAL**: `DB_INVALID_EMAILS`
  continua sendo LIDO no envio (manual e robô pulam endereço com bounce
  conhecido) e escrito pelo admin em `/api/admin/email-intelligence/mark-invalid`
  — nunca mais por descoberta automática, que dependia de ler a inbox.
- **VIGIA QUE NÃO PODE ACENDER É PIOR QUE NENHUM**: `vipExpiryWatchdog` era um
  `return` vazio agendado a cada 15min (e o comentário ainda prometia "10
  automáticos/dia grátis", o oposto do ZERO envio grátis do v172) — removido;
  quem para o robô de quem não tem plano é o `scheduleAuto` (`paused_no_vip`,
  v172h). O monitor de planilhas do sentinela testava `typeof getSheet` de uma
  global que não existe no módulo (a função chega em `ctx.getSheet`), então
  `S.planilhas` era SEMPRE `[]` e o resumo dizia "0 planilha(s) com alerta" com
  planilha envelhecida na frente dele. Agora a lista vem da MESMA função do robô
  de frescor (planilhas publicadas) e "completa" é medida pela régua única
  `CAMPOS_ESSENCIAIS` (v182), nunca por e-mail só.
- **LOG DE ROBÔ NÃO AFIRMA O QUE NÃO ACONTECEU**: o "Resumo Diário do Dono"
  executava `for(const ae of ADMIN_EMAILS){}` — corpo VAZIO — e gravava "Enviado
  aos admins: …" todo dia. O laço morreu e o texto virou "Resumo de ontem". Não
  virou e-mail: seria um 4º tipo além dos 3 sancionados no v175, decisão do dono.
  A FORMA do JSON de retorno não muda (`respostas:0`).
- **"TRIAL" NÃO SE INVENTA NA SAÍDA**: os 2 pontos que expõem `vip.source`
  devolvem `null` quando o campo falta (não existe trial nesta reconstrução). Os
  ramos que COMPARAM `source==="trial"` continuam intocados — ali é sentinela
  viva na exclusão de plano pago.
- **O BUMP DO SERVICE WORKER TEM COMANDO E TEM PROVA**:
  `npm run sw-bump -- "o que mudou"` sobe o `CACHE_NAME` E regrava o
  `CACHE_FRONT_FINGERPRINT` (hash de index.html + admin.html + app.js +
  h2b-extras-user.js). Nunca editar os dois à mão. O smoke importa a função de
  hash do próprio `sw-bump.js` (fonte única) e FALHA quando o front mudou sem o
  bump, dizendo o comando. **Guarda que compara com o estado real dos arquivos,
  nunca um número que só cresce** — é o que as 2 guardas antigas não faziam.
- **O 2º BOOT É O QUE IMPORTA**: este repo faz deploy a cada commit, então a
  suíte derruba o servidor com SIGTERM (esperando o evento `exit` com teto — sem
  isso o próximo spawn bate em porta ocupada e a suíte falha pelo motivo errado)
  e sobe de novo no MESMO DATA_DIR. Migração de boot que REAPLIQUE quebra o
  teste (casando só com os prefixos de log que significam APLICAÇÃO — vários
  blocos logam sem fazer nada). Também é provado ali: robô em `sending` e em
  `waiting_limit` voltam com a fila inteira, pedido provisório continua pendente
  e ativo, e a sessão de login cai **de propósito** (o boot declara a decisão no
  log). Subir/derrubar servidor é um helper ÚNICO (`spawnServidor`/
  `matarServidor`/`esperarNoAr`), compartilhado com o drill de restauração do
  v191 — proibida uma 2ª cópia.
- **O MODO DE PRODUÇÃO É EXERCITADO**: um 3º servidor curto roda SEM
  `STORAGE=json` (SQLite + espelho JSON) e prova .db criado, JSONs importados e
  dado de volta depois de um restart. Sem `node:sqlite` nem `better-sqlite3` no
  ambiente, o check PULA com aviso explícito no log — **nunca falso-verde**.
- **A MAJOR DO NODE É UMA SÓ**: `.node-version` (o que o Render honra), `engines`
  do package.json e o `node-version` do CI apontam pro MESMO número (hoje 22, a
  major que o CI já prova a cada push). Guarda no smoke mantém os 3 em
  sincronia. Subir pra uma major que o CI não roda é quebrar o deploy por causa
  de um teste.

## v202–v205 — Varredura total, lotes 20-23 (fim da varredura)

Fecha a varredura de 22 lotes aberta no v183 (mesma ordem do dono,
18/09/2026: **"O que ainda pode melhorar? O que não faz sentido existir? Ou
funciona errado? Pensa sobre tudo e resolva!"** + autorização total). Estes 4
lotes são o motor de envio testado de verdade · o CSS de telas que não
existem mais · a documentação que não engana · a guarda de XSS por
expressão. 21 checks novos e 2 asserções antigas fortalecidas (676 → 697).
sw v65 → v67.

**v202 — Lote 20: o motor de envio finalmente testado** (`mod-gmail.js`,
`server.js`, `smoke-test.js`, `.env.example`). A prioridade nº1 do produto —
a candidatura CHEGAR no empregador — tinha cobertura comportamental ZERO:
todo POST em `/api/send` e `/api/auto/start` da suíte parava nos portões
(402/429/400/lock), porque o Gmail e o endpoint de token do Google são hosts
fixos que o sandbox não alcança. As garantias mais caras do repo (token
vencido no meio da fila que renova e re-tenta a MESMA vaga, erro pós-envio
que não pode virar "falha", extra com auth morta isolado) eram provadas por
GREP DE STRING no server.js: renomear um log quebrava o teste, quebrar a
lógica mantendo o texto passava verde. E o check da sentinela ainda gastava
segundos esperando timeout de rede real pro Google. **Bug real achado ao
testar de verdade**: o `markSent` do envio MANUAL vivia DENTRO do try de
contabilidade cujo catch (v177-FIX3) devolve `ok:true` de propósito — uma
exceção ali (cliente mandando `desc` como número faz `buildJobSnapshot`
estourar) fazia o servidor dizer "candidatura enviada" sem NUNCA registrar o
empregador na regra 8.

**v203 — Lote 21: CSS de telas que não existem mais + 2 ReferenceError**
(`index.html`, `app.js`, `smoke-test.js`, sw v66). Os `<style>` do
index.html carregavam 292 regras (~33KB) de features removidas de propósito.
A REVISÃO VISUAL REAL no Chromium que este lote exigia (Playwright, landing
+ 9 views, 1280px e 390×844, antes e depois) achou o que nenhum teste via:
dois ReferenceError de produção, da mesma classe — função removida, CHAMADA
esquecida. `_loadSoundPref()` (deixada pelo v189) abortava o app.js inteiro
na linha 6015, e tudo que era `const` depois dela ficava em TDZ pra sempre:
`LANG_DICT`, `_curLang` e **`PIX_KEY`/`PIX_NAME`, a chave Pix do checkout**.
`_showWelcome()` (deixada pelo v198) estourava na 1ª linha do `renderHome` e
a Home inteira não renderizava.

**v204 — Lote 22: documentação que não engana a próxima sessão**
(`README.md`, `CLAUDE.md`, `server.js`, `.env.example`). O CLAUDE.md manda
ler o README como fonte da verdade — e os dois mentiam: a aba Enviadas
estava em "o que NÃO existe" com a view viva, e o topo declarava que
Gemini/Cérebro Contábil não existem mandando "parar e confirmar", enquanto o
Gemini É quem lê o comprovante de PIX e o motor contábil roda no servidor.
Comentários "fonte da verdade" do server.js diziam "free → 20 manual + 10
auto/dia" (o oposto do ZERO envio grátis), que a ativação provisória "só
roda no gancho de teste" (falso desde o v177) e mandavam restaurar backup
numa "aba Configurações" que nunca existiu.

**v205 — Lote 23: a guarda de XSS julga cada `${...}`** (`check-xss-guard.js`,
`app.js`, `smoke-test.js`, sw v67). A guarda antiga dava a instrução
`.innerHTML=` inteira por segura assim que UM esc() aparecesse nela — foi
assim que o `${icon}` passou batido até o v177-FIX2, e a fraqueza estava
registrada aqui como risco conhecido. As 405 expressões interpoladas do
front foram revisadas uma a uma: 31 ocorrências de DADO ganharam esc() de
verdade, 75 entraram na allowlist com o motivo, e `showBanner()` (zero
chamadores, API "me passe HTML pronto") foi removida.

### Regras novas (não quebrar)

- **O GOOGLE FALSO SÓ EXISTE NO `npm test`, E SÓ PROS 2 HOSTS EXATOS**: o
  funil único de rede (`httpsReq`, mod-gmail.js) redireciona
  `gmail.googleapis.com` e `oauth2.googleapis.com` — nunca um wildcard de
  subdomínio, nunca o DOL/userinfo/Gemini — e SÓ com DUPLA TRAVA:
  `TEST_LOGIN_TOKEN` presente **e** `GOOGLE_FAKE_BASE` apontando pra
  `http://127.0.0.1|localhost`. Mesma régua do `DOL_API_BASE` do v182: em
  produção nada muda. Guarda permanente com 10 combinações no smoke —
  afrouxar isso é transformar o app num redirecionador de credencial do
  Google.
- **ENVIO É PROVADO POR COMPORTAMENTO, NÃO POR GREP**: os 6 cenários do
  motor (manual ponta a ponta, fila de 3 que diminui, 401 no meio da fila
  que renova e re-tenta a MESMA vaga, erro pós-envio com `ok:true`,
  invalid_grant que pausa e devolve a vaga, extra isolado com o robô
  seguindo) rodam contra o Gmail falso, com fixtures de plano PAGO — nenhum
  portão é contornado. Os estruturais antigos ficam AO LADO (custam zero e
  pegam remoção acidental do caminho de renovação). PROIBIDO trocar um
  check comportamental por grep de string de log.
- **A REGRA 8 GRAVA ANTES DA CONTABILIDADE**: no `/api/send`, `markSent` é a
  PRIMEIRA coisa depois do 200 do Gmail — nunca dentro do try cujo catch
  devolve `ok:true`. A candidatura já saiu; registrar o empregador não pode
  depender de mais nada dar certo (era assim que a mesma empresa podia
  receber 2 candidaturas).
- **A FILA ESPERTA REORDENA — TESTE NÃO ASSUME ORDEM**: `/api/auto/start`
  monta a fila pelo score de encaixe com jitter. Check que afirma "a 1ª
  vaga é a X" quebra por sorte; afirme o CONJUNTO, ou aceite qualquer uma
  das vagas semeadas.
- **CSS MORTO SE PODA POR SELETOR, NUNCA POR BLOCO**: só sai regra cujos
  seletores citam EXCLUSIVAMENTE classes mortas. Regra MISTA (a classe viva
  ao lado da morta) fica intocada — por isso `.hcard`/`.plan-card`/
  `.future-card` continuam vivos dentro das 2 regras do tema claro, com
  contador no smoke pra travar regra NOVA dessas famílias. Classe montada
  por concatenação (`"ls-"+l.status`) e o bloco de fallback de ícones
  (`ti-emoji-fallback`) ficam FORA da poda de propósito.
- **PODA DE CSS EXIGE REVISÃO VISUAL REAL**: não existe teste de regressão
  visual na suíte — prints no Chromium (landing + as 9 views, 1280px e
  390×844) ANTES e DEPOIS são a única rede. Da última vez, 17 dos 20 saíram
  byte a byte idênticos e os 3 restantes eram overlay/animação com tempo
  próprio. Estabilize a tela (fechar tour e convite de currículo) antes de
  comparar, senão o ruído esconde a regressão de verdade.
- **FUNÇÃO REMOVIDA LEVA AS CHAMADAS JUNTO — E TEM GUARDA**: duas guardas
  permanentes no smoke. (1) Nenhuma CHAMADA DE TOPO do app.js pode apontar
  pra função inexistente — ali o ReferenceError aborta o ARQUIVO INTEIRO e
  tudo que é `const` depois fica em TDZ (foi o `_loadSoundPref()`).
  (2) Nenhuma chamada do bundle do front a um nome com `_` ou maiúscula sem
  declaração nenhuma — pega a chamada escondida dentro de função (foi o
  `_showWelcome()` na 1ª linha do `renderHome`). Ao tirar a definição de uma
  função, tire os consumidores no MESMO commit.
- **"NÃO EXISTE" ≠ "EXISTE SEM TELA"**: o topo deste arquivo e o README
  listam features removidas e mandam "parar e confirmar". Antes de remover
  qualquer coisa dessa lista, confira no CÓDIGO: o Gemini existe (lê o
  comprovante de PIX, v177) e o motor contábil existe no servidor
  (`computeSocios`/`computeDreMensal`/`_fecharMes`/`relatorioExecutivoDre`)
  — o que não existe é a ABA deles. Apagar por causa do parágrafo é quebrar
  dinheiro.
- **COMENTÁRIO COM NÚMERO DE PLANO É PROIBIDO FORA DA TABELA**: a tabela
  única vive em `mod-config.js`. Cópia em comentário envelhece e vira
  armadilha — a próxima sessão lê, acredita e "corrige" o código pra bater
  com ela. Vale pra qualquer comentário "fonte da verdade": se ele afirma um
  estado do sistema, ou está certo, ou sai.
- **GUARDA POR TEXTO NÃO PODE MEDIR O PRÓPRIO COMENTÁRIO**: quando o
  comentário novo cita o texto velho pra explicar por que ele saiu, a guarda
  tem que medir a FORMA que só o código velho tinha (a linha de tabela
  `//   free → 20 manual…`, o literal do `new Set([...])`), nunca a palavra
  solta — senão ela se auto-sabota. Mesma família da regra "guarda por frase
  desconta comentários" do v189.
- **TODA ENV LIDA POR `process.env` CONSTA NO `.env.example`**: guarda
  permanente no smoke (23 envs hoje). Env de teste entra como linha
  comentada, com o aviso de nunca definir em produção. O arquivo se declara
  "fonte da verdade revisada contra process.env real" e envelhecia sozinho.
- **XSS SE MEDE POR EXPRESSÃO, NUNCA POR INSTRUÇÃO**: cada `${...}` de cada
  template dentro de `innerHTML`/`outerHTML`/`insertAdjacentHTML` é julgado
  sozinho, nos 4 arquivos do front. Passa quem vai por
  `esc`/`escAttr`/`_vfAttr`, quem é número/booleano/string literal, quem
  termina em formatação de número ou data, quem é chamada de `SAFE_FNS`
  (cada entrada com ASSINATURA e o porquê, escrita depois de LER o corpo da
  função) e quem é operador cujos ramos EMITIDOS são todos seguros. O resto
  entra na ALLOWLIST **por assinatura da EXPRESSÃO**, com o motivo — nunca
  por "arquivo:linha" (entrada por linha nasce morta). PROIBIDO voltar a
  aceitar uma instrução inteira porque "tem um esc() em algum lugar dela".

## v206 — Códigos de migração VIP do site antigo (dono, 19/09/2026)

**Pedido do dono** (documento vindo do Projeto "h2bapply versão final"): os
clientes que ainda tinham dias de VIP no site antigo precisam recuperar esses
dias no site novo sem pagar de novo — um código por cliente, enviado por
WhatsApp. O documento trazia um esboço com os clientes embutidos no
`server.js`; NÃO foi seguido ao pé da letra por um motivo que ele não sabia:
**este repositório é PÚBLICO no GitHub** (a API do GitHub responde 200 sem
autenticação). Nome e Gmail de cliente em arquivo versionado seria vazamento
de dado pessoal (LGPD) pra sempre no histórico do git.

**O que existe agora**
- **Painel admin → "Códigos de migração"** (sidebar, bloco Contabilidade):
  criar 1 código (nome, Gmail do site antigo, plano, dias, código opcional)
  ou importar em lote (`nome;gmail;plano;dias[;codigo]`, uma linha por
  cliente — linha errada é recusada com o motivo, as certas entram); lista
  com status (⏳ aguardando / ✅ usado por quem e quando), busca, botão
  **Mensagem** (copia o texto pronto do WhatsApp) e exclusão SÓ de código
  sem uso. Rotas `GET/POST /api/admin/migracao-codigos` e
  `POST /api/admin/migracao-codigos/excluir` (admin, trilha no Audit Log).
- **Aba Planos do usuário → "🎟️ Tenho um código de migração do site
  antigo"** (`<details>` fechado por padrão, i18n `mig_*` nas 3 línguas):
  `POST /api/vip/resgatar-codigo` (sessão, rate-limit 20/15min por IP).
- **Dados**: `DATA_DIR/migration_codes.json` (`persist` SÍNCRONO — é
  acesso, regra 6e; entra no backup completo como todo .json do DATA_DIR).

**Invariantes (não quebrar)**
- **Dado de cliente NUNCA no git**: o servidor nasce com ZERO códigos; a
  guarda estrutural do smoke recusa `DB_MIGRACAO_CODES["..."]=` ou qualquer
  `H2B26-XXXX-XXXX` literal no server.js. A lista dos clientes fica com o
  dono e entra pelo painel.
- **Preso ao Gmail**: o código só resgata na conta cujo Gmail confirmado no
  cadastro (`emailContato`, v175; fallback `email` pra conta legada/teste)
  é IGUAL ao do código → senão 403. Uso único (409 na repetição); o uso é
  marcado ANTES de gravar o VIP e sem `await` no meio (dois cliques nunca
  passam os dois).
- **Mesma régua de ativação do resto do site**: `addManualVipDays` +
  `addAutoVipDays` (só se o plano tem automático) somando sobre o que já
  existir; `vip.limits` carimbado por `limitsParaAtivacaoAdmin` calculado
  com o snapshot PRÉ-ativação (depois de estender os relógios a conta já
  está ativa e a função devolveria `{}`); reler `getUser` depois dos
  helpers (13j); `addCredito` tipo `gratis` origem `migracao`.
- **`vip.source = "migracao"`**: conta como plano ATIVO pra tudo que é
  feature (Gmails por plano via `getMaxSenders`, gates de envio) — o
  cliente PAGOU, só que no site antigo — mas NUNCA lança no caixa nem cria
  pedido; a régua "só `payment`/`pago` tem pedido" da divergência
  `vip_sem_pedido` não a acusa. Não usar `code`/`trial` aqui: essas duas
  são cortesia e cortariam os Gmails de envio de quem pagou.
- Testes: 14 checks (zero seed, criação, lote, duplicado, 403 conta errada,
  401 anônimo, resgate + limites 100/100 + 2 relógios + senderMax,
  409/404/400, emailContato com DoublePro 200/200, caixa intocado, lista,
  exclusão, disco síncrono, Audit Log, estrutural).

## v217 — Robôs de planilha ficam 100% manuais (dono, 19/09/2026)

**Pedido do dono** (depois de uma auditoria de custo/recursos que apontou os
robôs de planilha do site antigo E do novo rodando por relógio o dia
inteiro): *"esse vigia do dol se ele estiver no sistema novo, pode deletar
ele, quero apenas coisas referentes ao que o 2026 tem hoje, pq eu resumi o
programa todo para nao gastar, entao objetivo dele é funcionar, enviar,
cadastrar, vender e funcionar. robos só precisa 2 vezes por ano quando
entrar planilha nova. e nao mais que isso."*

**Análise antes de mexer**: o repo 2026 não tinha "vigia de anúncios do
DOL" (essa é feature do site antigo, `New-repository`, congelado desde o
v151 — não existe aqui). O que existia era o agendamento automático dos 4
robôs de planilha (v174) em `PLANILHAS.iniciarAgendadores()`:
enriquecimento (15s pós-boot + vigia a cada 30min), vagas novas H-2A
(2min pós-boot + a cada 12h), H-2A do mês (8min pós-boot + a cada 12h) e
H-2B do mês (20min pós-boot + a cada 12h). Nenhum destes é usado por
`scheduleAuto`/envio, cadastro, login ou venda de plano — são só
manutenção de dado de vaga, e o próprio dono já tinha as rotas manuais
prontas (aba Planilhas & Robôs) desde o v174.

**O que mudou**: `iniciarAgendadores()` (mod-planilhas.js) não registra
mais NENHUM `setTimeout`/`setInterval` — só loga que os robôs são manuais
e devolve `false`. `statusPainel().agendado` virou sempre `false` (o
admin.html já sabia mostrar "Só manual" pra esse estado, desde o v174 —
não precisou UI nova). Os 4 robôs continuam 100% funcionais e testados,
só que por clique do admin: `POST /api/admin/enrich/start`,
`POST /api/admin/sheet/coleta-start`, `POST /api/admin/sheet/
h2a-bimestral-run`, `POST /api/admin/sheet/h2b-mensal-run`,
`POST /api/admin/sheet/h2a-novas-run`. **Única exceção que continua
automática**: o enriquecimento disparado 3s depois de um upload manual de
planilha (server.js) — não é um agendador por relógio, é a continuação do
MESMO clique do admin (ele acabou de subir a planilha; faz sentido já
completar os campos). Os watchdogs de ENVIO (`mod-watchdogs.js`,
`mod-sentinel.js`, os 4 vigias de `DB_AUTO` em server.js) e o cron de
expiração de VIP **não foram tocados** — são "funcionar, enviar, vender",
exatamente o que a ordem do dono manda preservar.

**Textos atualizados** (admin.html, README.md, server.js): nenhum lugar
mais afirma "roda sozinho"/"2x/dia"/"a cada Nh" pros robôs de planilha —
a régua agora é "clique quando o DOL publicar temporada nova".

**PROIBIDO**: reintroduzir `T()`/`I()` (timers) dentro de
`iniciarAgendadores()`, ou qualquer outro agendador automático de
coleta/enriquecimento de vaga, sem ordem EXPRESSA e NOVA do dono. A
seção v174 acima (13/09/2026) descreve a implementação ORIGINAL —
histórico, não o comportamento atual; este parágrafo é quem manda hoje.

Testes: guarda estrutural no smoke prova que `iniciarAgendadores()` não
contém `setTimeout`/`setInterval`, que as 5 rotas manuais continuam
funcionando (já cobertas pelos checks do v174/v177/v207), e que
`statusPainel().agendado` é sempre `false`.

## v218 — Reestruturação da página de Planos (dono, 20/09/2026)

**Pedido do dono** (3 partes, texto completo): design novo com diamante
ilustrado nas cores do Brasil como peça central, pesquisa de páginas de
pricing bem avaliadas (tabela comparativa, plano recomendado, FAQ, selo
de economia); nomes/preços/duração novos pros 3 planos, cada um com 30 ou
60 dias (60 com desconto); e varredura técnica completa em todo o site
(front+back) atrás de qualquer referência aos nomes/preços/limites
antigos, incluindo checkout, limites diários, ativação/duração do VIP
(agora 30 ou 60 dias) e tratamento de quem já tem plano ativo. Sem push
pra produção até confirmação explícita do dono (mesmo protocolo do hero
v216).

**PREÇOS/NOMES/LIMITES NOVOS** (`mod-config.js` `PLAN_LIMITS_NEW` +
`NOME_PLANO_PUBLICO`, `server.js` `PLANO_PRECO_TAB`) — só valem pra
ativação NOVA a partir de hoje (contrato congelado, ver abaixo):
- **Manual** (chave interna `vip`, inalterada): 100 candidaturas manuais
  por dia, sem automático. R$150 por 30 dias ou R$270 por 60 dias
  (economize R$30).
- **Turbo** (chave interna `vipro`, inalterada): 100 manuais + 100
  automáticas por dia. R$300 por 30 dias ou R$540 por 60 dias (economize
  R$60).
- **Máximo** (chave interna `doublepro`, inalterada): 50 manuais + 300
  automáticas por dia (era 200/200). R$500 por 30 dias ou R$900 por 60
  dias (economize R$100).
- Durações de 90 e 365 dias saíram de `PLANO_PRECO_TAB` (só 30/60 agora)
  — nada mais dependia delas (confirmado na varredura).

**DECISÃO ARQUITETURAL CENTRAL**: as CHAVES INTERNAS (`vip`/`vipro`/
`doublepro`) foram mantidas de propósito — só o NOME PÚBLICO e os
NÚMEROS mudaram. Isso evitou reescrever banco de dados, chaves do
dropdown do admin, agrupamento de relatório financeiro, formato dos
códigos de migração e a chave de `getMaxSenders` — o "contrato
congelado" que já existia desde o v118 (`vip.limits` carimbado na
ativação, `getManualLimit`/`getAutoLimit` leem de lá primeiro) já
resolve sozinho o problema de "quem já pagou não pode ser afetado":
`PLAN_LIMITS` (tabela legada) foi atualizada para os valores de HOJE (a
geração anterior à v218), então quem tem plano ativo continua com o
limite que comprou até vencer, sem re-carimbo.

**Fonte única de nome público**: `NOME_PLANO_PUBLICO` (mod-config.js) no
backend + `PLAN_NAMES` (app.js) no front — os dois precisam ser tocados
juntos ao renomear um plano (mesmo padrão que já existia pro emoji).
Nenhum texto novo pode voltar a dizer "VIP"/"VIPro"/"DoublePro" — só
"VIP" genérico (= assinante pagante, conceito antigo que sobrevive em
textos de migração do site velho) e "VIP Infinito" (acesso ilimitado do
admin, conceito diferente) continuam existindo, sem relação com os 3
nomes de plano renomeados.

**DESIGN**: diamante SVG (corte brilhante, `clipPath`) estampado com a
bandeira do Brasil (campo verde, losango amarelo — ecoando a forma do
próprio diamante —, círculo azul com globo estilizado, faixa branca sem
texto ilegível, estrelas), facetas e brilho diagonal, `drop-shadow` —
peça central no topo da aba Planos (index.html). Pesquisa de mercado
aplicada: 3 planos é o número mais efetivo; plano do meio (Turbo)
destacado com selo "🔥 MAIS POPULAR" e borda âmbar; selo de economia em
R$ calculado DINAMICAMENTE a partir do preço real vindo de `/api/planos`
(nunca hardcoded — se a tabela mudar de novo, o selo se atualiza
sozinho); FAQ de 6 perguntas (diferença dos planos, por que 60 dias é
mais barato, o que acontece no vencimento, reembolso, segurança do
Gmail, garantia de emprego) com conteúdo cruzado com `/termos` pra nunca
contradizer a lei (CDC art. 49, 7 dias de arrependimento).

**VARREDURA TÉCNICA**: sweep completo em server.js (preço oficial
sempre recalculado no servidor — nunca confia em valor do cliente),
app.js (removidos 4 dicionários de nome duplicados, unificados em
`PLAN_NAMES`), admin.html (dropdowns de migração/set-plan, listagens de
usuário/pedido), index.html, tutorial-conteudo.html, como-usar.html,
h2bapply-funciona.html (página estática de preços reescrita por
inteiro), README.md — toda menção a nome/preço/limite antigo trocada,
incluindo textos de aviso de Gmail ("VIP e VIPro… DoublePro" →
"Manual e Turbo… Máximo") que uma busca só pelo NOME antigo não pegaria
sem também atualizar a régua de guarda do smoke.

**Transição seguro pra quem já comprou**: nenhuma migração de boot foi
necessária — o mecanismo de contrato congelado (v118) já cobre 100% do
caso "cliente pagou antes da mudança de preço/nome". Único cuidado
prático (fora do código, avisado ao dono no relatório): um pedido criado
ANTES do deploy mas aprovado DEPOIS herda os limites NOVOS na hora da
aprovação (é a ativação que carimba `vip.limits`, não a criação do
pedido) — recomendação de aprovar pedidos pendentes antes de publicar,
ou aceitar que o cliente recebe o valor da tabela vigente na aprovação
(nunca o contrário — nunca cobra errado, o preço final que o pedido
grava é sempre o oficial de quando foi CRIADO, `PLANO_PRECO_TAB` na
criação do pedido).

Testes: smoke v218 exercita a tabela nova ponta a ponta pela APROVAÇÃO
REAL de pedido (não só `set-plan` do admin) nos 3 planos, incluindo a
duração de 60 dias (v187-L5, MC5-P1/P2/P5/P6, v183-L1, v185-L3,
combo plano×prazo); guarda permanente (v197-L15) garante que os números
de envio/dia da landing/calculadora sempre saem de `PLAN_LIMITS_NEW` e
nenhum texto antigo de "2 ou mais contas Gmail"/nome de plano volta.
Verificação visual real com Playwright (desktop 1440px e mobile 390px)
confirmou o diamante, a tabela, o selo "MAIS POPULAR", os selos de
economia e o FAQ renderizando corretamente nos dois formatos.

## v219 — Refoto dos prints reais da landing pós-rename de planos (dono, 20/09/2026)

Achado do dono revisando o site AO VIVO após o v218: `landing-4-
automatico.jpg` e `landing-5-painel.jpg` (as 2 das 5 capturas reais do
hero/"Veja o site por dentro" mais afetadas pelo rename) mostravam
"VIPro — 200 envios/dia automático" e "VIP 21 dias" — nomes/números
de ANTES do v218 (as fotos foram tiradas antes do rename, no mesmo
dia). Refotografadas com Playwright (TEST_LOGIN_TOKEN + fixtures reais,
mesmo padrão das outras 5 capturas), mesmas dimensões exatas de antes
(860×1168 e 804×1974, sem mexer no layout do carrossel). Publicado
DIRETO por autorização explícita do dono no chat ("é só troca de
imagem estática, não mexe em preço/lógica... pode publicar direto, sem
esperar minha confirmação") — única exceção ao protocolo padrão de
aguardar confirmação escrita antes de dar push.

Nota permanente: o badge "🤖 Pro" ao lado dos dias do automático NÃO é
um dos 3 nomes de plano renomeados — é rótulo genérico e deliberado de
"automático ativo" (`planBadgeHTML()`, independente do plano), então
continua aparecendo do mesmo jeito depois do v218 e não deve ser
confundido com resíduo do nome antigo.

## v220 — Remoção total do sistema de código de migração VIP (dono, 20/09/2026)

**Ordem do dono** (texto exato): *"delete o sistema de codigo de
imigração de todo site, nao vai ter mais isso"*. O sistema de códigos
de migração VIP do site antigo (implementado no v206, 19/09/2026— ver
seção acima, preservada como registro histórico) foi removido por
completo — não existe mais em NENHUM lugar do site.

**O que saiu** (server.js): rota `POST /api/vip/resgatar-codigo`
(resgate pelo usuário), `GET/POST /api/admin/migracao-codigos` e
`POST /api/admin/migracao-codigos/excluir` (painel admin); `DB_MIGRACAO_
CODES`, `MIGRACAO_CODES_FILE` (`migration_codes.json`) e todo o load
de boot; os helpers `_migGerarCodigo`, `_migNormCodigo`,
`_migEmailDaConta`, `MIG_PLANOS`, `_migVisao`, `_migCriarCodigo`; o
hook de teste `d.emailContato` em `/api/test/login` (só existia pra
testar essa identidade — `emailContato` em si, o campo de verdade do
cadastro v175, continua intocado e usado em vários outros lugares).

**Front** (app.js): função `resgatarCodigoMigracao()` e as 8 chaves
`mig_*` do `LANG_DICT` nas 3 línguas. **Landing** (index.html): o
`<details id="mig-card">` inteiro (resumo, input, botão, mensagem) que
ficava na aba Planos, logo abaixo do card de status do plano. **Admin**
(admin.html): o item da sidebar "Códigos de migração", a view
`#view-migracao` inteira (3 painéis: criar código, importar em lote,
lista com busca), o CSS `.mig-grid`, e as funções `loadMigracao`/
`renderMigracao`/`_migLerForm`/`migCriar`/`migImportar`/`migExcluir`/
`migMensagem`/`migCopiarMsg` — `NOME_PLANO_ADM` (dicionário de nomes do
v218) ficou, porque outras 6 telas do admin dependem dele.

**PROIBIDO**: reintroduzir qualquer parte deste sistema (rota, tela,
banco `migration_codes.json`, texto "código de migração") sem ordem
EXPRESSA e NOVA do dono — a seção v206 acima descreve a implementação
ORIGINAL, histórico, não o comportamento atual.

Testes: os ~20 checks do v206 no smoke saíram junto com o código que
testavam (nunca faz sentido manter teste de feature que não existe
mais). Varredura de repositório inteiro (grep por `migracao`,
`migração`, `mig_`, `resgatarCodigoMigracao`, `DB_MIGRACAO`) confirmou
ZERO referência restante em qualquer arquivo `.js`/`.html`. `npm test`
100% verde (mesma contagem de checks estruturais menos os removidos).
sw.js bumpado (v82→v83).

## v221 — 2 achados da auditoria ao vivo pós-v220 (dono, 20/09/2026)

O dono testou o site publicado inteiro (todas as abas de usuário e
admin) depois do v220 e reportou 4 pontos. 2 eram correções reais; 1
já estava certo (documentado abaixo pra não ser reinvestigado à toa);
1 é só um lembrete sem ação (robôs de planilha manuais desde o v217).

**1) Badge "🌱 Aquecendo — 276/15 hoje" no Gmail do admin, sem
sentido.** Causa raiz: `_warmupBadgeHTML()` (app.js) mostra o teto por
dia-tier do aquecimento (15/40/100 — regra 13a/13a2, pensado pro
CLIENTE) igual pra admin, cujo teto FUNCIONAL de verdade é outro
(`ADMIN_AUTO_DAILY_LIMIT_PER_SENDER=450`/dia por Gmail, mostrado à
parte em "Configurações de Admin"). O número em si não era falso — o
Gmail realmente tinha poucos dias desde `gmailConnectedAt` — só a
MÉTRICA era a errada pra admin: 276 dentro de 450 é normal (regra
13a2: aquecimento nunca pausa envio), mas exibido como "276/15" parece
um teto furado. Corrigido: pra `U.isAdmin`, o selo mantém a
transparência (nunca some — regra 13a) mas troca a fração enganosa por
um texto que diz o que é de verdade (preferência de rodízio, não
trava; aponta pro teto real mostrado acima). Cliente comum não muda em
nada.

**2) Label "VIP Infinito · Máximo" no card de admin, sem sentido.**
Achado confirmado pela versão em inglês do mesmo texto —
`"Unlimited VIP · Máximo"` — uma combinação que não faz sentido em
lugar nenhum (por que o status ilimitado do admin teria o nome de um
plano de CLIENTE colado?). Era sobra do rename mecânico
"DoublePro"→"Máximo" do v218, que bateu numa string que já não devia
ter essa parte. A linha logo abaixo já explica os limites reais do
admin em prosa ("Sem expiração · 450 envios/dia..."), então "· Máximo"
não acrescentava informação — só sugeria (errado) que o status do
admin depende do plano Máximo dos clientes. Corrigido: `pf_vip_infinito`
virou só "VIP Infinito" (e "Unlimited VIP" em EN) nas 3 línguas +
fallback estático do index.html.

**3) Botão "Baixar App" sem feedback — investigado, NÃO é bug.**
`installAppClick()` (app.js, v110) já cobre exatamente isso: app já
instalado avisa; iPhone mostra "Compartilhar → Adicionar à Tela de
Início"; Chrome/Android sem prompt nativo mostra "menu ⋮ → Instalar
aplicativo". `toast()` e o container `#tw` conferidos, sem nenhum
caminho que fique mudo sem erro de JS. Explicação mais provável do que
o dono viu: o navegador de teste capturou o `beforeinstallprompt`
nativo do Chrome, que é um diálogo do SISTEMA OPERACIONAL (fora do DOM
da página) — não aparece como "mensagem do site". Nenhuma mudança de
código feita aqui; registrado pra não reinvestigar à toa.

Testes: `npm test` 100% verde, `check-duplicates.js` e
`check-xss-guard.js` sem achados. sw.js bumpado (v83→v84).

## v222 — Título de vaga com código SOC cortado na fonte do DOL (dono, 20/09/2026)

Continuando a mesma varredura ao vivo do v221, o dono achou 8
candidaturas já enviadas (aba Enviadas > Automático) com o MESMO
título cortado no meio da palavra: `"49-9098: Helpers—Installation,
Maintenance, and Repair Worke"` (faltando "rs").

**Causa raiz**: quando o empregador não dá um título próprio, o DOL
publica o `job_title` como "CÓDIGO SOC: nome oficial da ocupação" — e
esse registro específico chegou assim JÁ CORTADO na fonte (exatos 60
caracteres, largura clássica de campo antigo do sistema do DOL). Não é
bug do nosso import: `row.t = String(dol.job_title).trim()`
(mod-planilhas.js) só copia o que o DOL manda, sem truncar nada.
Verificado o código SOC 49-9098 contra fontes oficiais — [BLS
OES](https://www.bls.gov/oes/current/oes499098.htm) e [O*NET
OnLine](https://www.onetonline.org/link/summary/49-9098.00) — ambas
confirmam "Helpers--Installation, Maintenance, and Repair Workers".

**Correção** (server.js): `_selfHealTitulosTruncados(label, rows)`,
chamada de `loadSheets()` logo depois de `_selfHealCidades` (mesmo
padrão, mesmo ponto — jan2026/jul2025/H-2A e cada planilha extra) —
roda no BOOT, nunca no upload. Detecta título com prefixo `CÓDIGO
SOC: ` e: (a) se o código está no mapa `_SOC_TITULOS_OFICIAIS`
(verificado contra fonte oficial), completa com a grafia oficial; (b)
se o título tem exatamente 60 caracteres mas o código NÃO está
verificado, só REGISTRA no log (`[sheet] 🔎 ...`) pro admin conferir —
nunca inventa nome de ocupação. Só toca o campo `t` da vaga na
planilha; histórico de candidaturas já enviadas (`h`/`DB_HIST`) fica
100% intocado, como pedido.

**Escopo desta entrega**: só o código 49-9098 (o único achado ao vivo)
tem correção automática; qualquer outro título com a mesma assinatura
de corte (60 caracteres, prefixo SOC) vai aparecer no log do boot pra
o admin decidir — adicionar o código verificado ao mapa quando
aparecer um novo caso é a forma de estender.

Testes: 3 checks novos no smoke (v199-L19, dentro do ciclo de 2º boot
já existente — sobe a planilha "titulo-teste" com 1 caso verificado e
1 não-verificado, mata o servidor, sobe de novo e confere que só o
verificado foi completado, o outro ficou intocado e os dois aparecem
no log). `npm test` 100% verde, `check-duplicates.js`/
`check-xss-guard.js` sem achados. Sem bump de sw.js (só server.js e
smoke-test.js mudaram — nenhum arquivo servido ao cliente).

## v223 — Aba "Vagas ao Vivo" removida por completo: site só usa planilhas (dono, 20/09/2026)

Ordem expressa do dono: *"faz melhor, aba ao vivo exclui, não quero
mais dados ao vivo do dol. exclui tudo que tem haver com ela, a partir
de agora só planilhas ok?"*. Isso substitui de vez a tentativa de
corrigir o bug de ordenação (`$orderby` do DOL sempre devolvia por
`dhTimestamp`, ignorando o modo pedido) — em vez de consertar a
ordenação da busca ao vivo, a busca ao vivo inteira deixou de existir.
**Não afeta** os robôs periódicos de coleta de planilha
(mod-planilhas.js, feed ZIP via `DOL_FEED_BASE`) — esses continuam
existindo normalmente e são a ÚNICA fonte de vaga do site a partir de
agora.

**Removido do servidor (server.js)**: o bloco inteiro da "DOL API"
(`jobsCache`/`jobsTotal`/`lastFetch`/`CACHE_TTL`/`refreshCache`,
`FALLBACK_JOBS`, `normJob`, `DOL_API_BASE_SRV`, `_dolApiGet`,
`fetchDOL`, `fetchByCase`, `sheetCache`/`SHEET_TTL`, o bloco de rate
limit `_dolRateLimited`); as rotas `/api/jobs`, `/api/sheet-detail` e
`/api/sheet-batch` inteiras (a última incluía o efeito colateral de
"e-mail descoberto no clique" gravado na planilha — sem consulta ao
vivo, esse caminho não existe mais); os 2 `setInterval`/`setTimeout`
que chamavam `refreshCache`; os campos `jobsCached`/`jobsTotal`/
`jobs_cached` de `/api/admin/stats`, do status ao vivo do admin e de
`/api/debug`; `https://api.seasonaljobs.dol.gov` saiu do `connect-src`
do CSP (nenhum JS de navegador chamava mais). Servidor não faz mais
NENHUMA chamada HTTPS direta ao DOL — essa conversa mora só em
mod-planilhas.js.

**Removido do front (app.js)**: a aba inteira (`JOBS`, `skip`/`total`/
`loading`/`done`, `mkCard(j)`, `selJob2(id)`, `loadJobs()`,
`enrichSheet()`/`updSheetCard()` — o enriquecimento em lote que
rodava depois de carregar a lista de planilha morreu junto, já que
não tinha mais pra onde mandar), `_sentSeasonal`/`_isSentSeasonal` e
todo o sistema `_vfLive()` (~15 pontos do motor de filtros que tinham
um branch "aba ao vivo": `vfAtivos`, `vfFetch`, `vfRefresh`, `vfSet`,
`_vfBuildSecs`, `_vfRenderSecs`, `_vfSyncSortBtns`, `vfRenderChips`,
`vfCountManual`), as 2 seções de filtro exclusivas da aba ao vivo
("Tipo de visto"/"Status da vaga") e as chaves de tradução mortas
(`vf_live_note`, `vf_sec_tipo`, `vf_sec_ativa`, `vf_ativas_lbl`,
`seasonal_jobs`) nas 3 línguas. `selSheetJob(cn)` (detalhe de vaga da
planilha) deixou de ser assíncrono — antes ele fazia round-trip pro
servidor pra "enriquecer" a linha; agora é 100% síncrono, lendo só o
que já está em `sCache`/`sJobs` (cache local + o que `/api/sheet-meta`
já trouxe), porque não existe mais nenhuma fonte de vaga fora da
planilha carregada. Aba inicial default trocou de `"seasonal"` pra
`"jan2026"`. Achado e corrigido no meio da remoção: `limitUpsell()`
lia o global `total` (exclusivo da aba removida, ia ficar travado em
0 pra sempre) — redirecionado pra `sTotal`, o total real da planilha,
senão a mensagem de "ainda restam N vagas hoje" ficaria sempre no
texto genérico.

**Removido do HTML (index.html)**: o botão-aba `#stab-seasonal`
("Vagas ao Vivo"); a aba `Jan 2026` virou a primeira/ativa por padrão.

**Testes (smoke-test.js)**: removidos os testes exclusivos da busca ao
vivo (dedup de cache do `/api/jobs`, escaping de aspas no `$orderby`
OData, descarte de injeção no `/api/sheet-batch`, as leituras de
`/api/sheet-detail` no teste de mascaramento de e-mail v182-L10) —
mantidos os testes que usam a MESMA infraestrutura de DOL falso do
harness mas para os robôs de planilha que continuam vivos (`/proxy`
404, fila educada do robô de enriquecimento). 4 checks corrigidos por
ficarem stale com a remoção (não apontavam bug nenhum, só citavam
código/trecho que mudou de forma ao ficar mais simples): a guarda de
XSS v205-L23 não exige mais `${esc(job.workers)}` (era do card da
aba removida); o contador de filtros ativos v181-L5 casava
`else if(st.email)n++` e virou `if(st.email)n++` (a única razão pro
`else` existir era o branch da aba ao vivo, que sumiu); o teste de
gzip v140 passou a ler `mod-planilhas.js` em vez de `server.js`,
porque é lá que mora agora — e só lá — toda conversa HTTP com o DOL.

Testes: `npm test` 100% verde (722 checks), `check-duplicates.js`/
`check-xss-guard.js` sem achados. sw.js bumpado (v84→v85).

## v224 — 3 bugs reais do modal "Filtrar vagas" (dono, 20/09/2026 — teste de robustez manual)

Auditoria manual real do dono no modal de filtros (dezenas de
combinações, resultado geral bom) achou 3 bugs reais e pediu pra
registrar e corrigir sem pressa. Investigados e corrigidos os 3.

**1) "Limpar tudo" pequeno (chip fora do painel) parecia não fazer
nada.** Causa raiz: existiam DUAS funções de limpar filtro que nunca
se falavam — `vfClearDraft()` (botão do cabeçalho do painel) só
zerava `VF.draft` (o RASCUNHO que a pessoa está editando com o
painel aberto); `vfClear(ctx)` (chip fora do painel / tela de
resultado vazio) só zerava `VF.st[ctx]` (o filtro JÁ APLICADO). Quem
limpava por um lado e reabria/aplicava pelo outro via a seleção
"ressuscitar". Corrigido: as duas agora zeram os DOIS estados —
`vfClearDraft()` também zera `VF.st[ctx]`; `vfClear(ctx)` também zera
`VF.draft` quando o painel está aberto no mesmo contexto.

**2) "Limpar tudo" do cabeçalho às vezes ficava preso mostrando a
contagem do filtro anterior** (caso real do dono: escolheu Michigan,
clicou Limpar tudo, ficou "Ver 476 vagas" com a Experiência ainda
contando como se Michigan estivesse marcado — só um 2º clique
resolvia). Causa raiz: `vfFetch()` tinha UM contador de sequência só
(`VF.seq`) compartilhado entre a contagem AO VIVO do painel aberto
(`vfRefresh`→rascunho) e a contagem do filtro JÁ APLICADO fora do
painel (`vfCountManual`/`vfAutoCount`) — uma chamada de QUALQUER um
dos dois motivos incrementava o contador global, então a resposta
fresca e correta de um motivo podia ser descartada como "antiga" só
porque o OUTRO motivo tinha disparado uma chamada depois. Corrigido:
`vfFetch` agora distingue os dois motivos (`st` preenchido = painel;
ausente = já-aplicado) e usa contadores separados (`VF.seq`/
`VF.seqAplicado`) — um nunca mais descarta a resposta do outro.

**3) Apóstrofo sozinho no campo "Palavra-chave" devolvia "Ver 0
vagas"** — mas uma vaga real pode ter apóstrofo no nome da empresa
("Olson's Greenhouses of Colorado, LLC"), então isso estava errado.
Digitar algo como `' OR 1=1` NÃO reproduziu nenhuma quebra de
verdade (nem no servidor, testado direto por HTTP com várias
variações do texto, nem no navegador de verdade, testado com
Playwright/Chromium digitando o texto real dentro do campo) — o
back-end nunca monta SQL nem regex cru a partir da busca (o valor só
passa por `.includes()`/`.filter()` de string já sanitizada), e o
dono confirmou que não houve execução de script nenhuma. Causa raiz
do "0 vagas" confirmada e corrigida: `_normSearch()` (server.js)
remove acento/apóstrofo/pontuação de propósito pra "Marthas" casar
com "Martha's" (v62) — mas uma busca que é SÓ pontuação normaliza
pra STRING VAZIA, e o código tratava isso como "buscar por nada"
(`alvos=[]` incondicional, `direct=[]`), devolvendo zero em vez de
ignorar a busca. `searchSheet()` agora checa explicitamente: sem
NENHUM caractere de busca sobrando depois de normalizar, a busca é
ignorada (mesmo resultado de campo vazio) — nunca finge ter
encontrado zero. Uma busca com letras de verdade que não bate com
nada continua devolvendo 0 honesto (não é o mesmo bug).

Testes: 6 checks novos no smoke (2 estruturais pro `vfClear`/
`vfClearDraft`, 1 estrutural pro `vfFetch` com contadores separados,
1 estrutural pra guarda de busca vazia em `searchSheet`, 2
comportamentais confirmando que busca-vazia-após-normalizar é
ignorada e busca-com-letra-real-sem-match continua zerando de
verdade). `npm test` 100% verde, `check-duplicates.js`/
`check-xss-guard.js` sem achados. sw.js bumpado (v85→v86).

## v225 — 2 achados do dono testando ao vivo (20/09/2026)

**1) Erro técnico cru na tela de login logo depois de um deploy.**
Causa raiz: das 6 funções do portão de autenticação (login, cadastro,
enviar código de e-mail, confirmar código, enviar código de
recuperação, redefinir senha), só `agSubmitLogin` e a submissão do
cadastro (`agSubmitSignup`) faziam `await r.json()` sem nenhuma
proteção — as outras 4 já tratavam isso com `.catch(()=>({}))`. Num
restart do Render (deploy em andamento), a API pode responder com a
página de erro HTML do proxy em vez de JSON, e `r.json()` cru lança
`SyntaxError: Unexpected token '<', "<!DOCTYPE "... is not valid
JSON` — esse erro técnico aparecia direto pro usuário. Criada função
única `_agReadJson(r)` (app.js), usada pelas 6 funções: se a
resposta não é JSON de verdade, lança uma mensagem honesta ("O
servidor está reiniciando... espere alguns segundos e tente de
novo.") em vez do erro cru; se é JSON de erro normal (senha errada,
código inválido), segue pro `d.error` de sempre.

**2) Central de Tutoriais prometia foto em todo item, mas só 6 de 20
têm.** O cabeçalho dizia "20 passo a passos **com fotos reais**" —
mas só 6 dos 20 itens (`tutorial-conteudo.html`) têm captura de tela
de verdade (9 imagens reais, todas confirmadas existindo em disco);
os outros 14 são só texto — um comentário no próprio index.html já
registrava "fotos reais entram numa tarefa futura". Texto corrigido
nas 3 línguas (dicionários) + no fallback estático do index.html:
"20 passo a passos — tudo o que dá pra fazer no H2BApply, explicado
tela por tela (vários já com fotos reais)" — verdade tanto hoje
quanto depois que mais fotos forem adicionadas.

**3 auditorias em paralelo** (subagentes normais — o dono negou o
Workflow orquestrado por ser pesado demais pra esta rodada) varreram
o site inteiro por dimensão (envio/automação, pagamento/painel admin,
segurança/confiabilidade) e voltaram com 10 achados reais. Cada um
será verificado individualmente antes de virar correção — registro
deles entra nas próprias seções de correção, à medida que forem
aplicados.

Testes: `npm test` 100% verde, `check-duplicates.js`/
`check-xss-guard.js` sem achados. sw.js bumpado (v86→v87).

## v226 — achado CRÍTICO das 3 auditorias paralelas: reuso de comprovante furava a ativação automática (20/09/2026)

Das 3 auditorias em paralelo do v225 (pagamento/admin), o achado #1 era
o mais grave: o comprovante Pix reaproveitado (mesmo arquivo OU mesma
transação E2E) em uma conta DIFERENTE só era barrado na aprovação
MANUAL do admin (`PATCH /api/pedido/:id`) — a ativação PROVISÓRIA
AUTOMÁTICA (`preCheckComprovante`→`autoAtivarProvisorio`, dispara sozinha
na hora que o pedido é criado, sem nenhum humano olhar) só conferia o
VALOR lido, nunca hash/transação. Pior: o comentário acima de
`autoAtivarProvisorio` já dizia "comprovante reusado nunca chega aqui"
— isso era FALSO, nenhuma checagem real existia nesse caminho. Um
comprovante Pix de verdade (foto/print do mesmo pagamento) reaproveitado
em contas novas (Gmail diferente, mesmo arquivo) conferia "CONFERE" e
ganhava 3 dias de VIP na hora, de graça, indefinidamente (cada conta
nova repetia o golpe).

**Correção (função única):** a checagem que já existia só na rota manual
virou `_comprovanteJaUsado(pd)` (server.js, logo antes de
`preCheckComprovante`) e passou a ser chamada nos 3 lugares que decidem
"já foi usado?": a aprovação manual do admin (refatorada pra usá-la) e
os 2 pontos de `preCheckComprovante` que chamam `autoAtivarProvisorio`
(gancho de teste `TESTE_COMPROVANTE:` e o caminho real do Gemini) — se
`_comprovanteJaUsado` encontra outro pedido com o mesmo hash/transação,
a ativação automática é pulada (`console.warn`, fica pendente de
conferência manual) em vez de rodar.

**2ª camada do mesmo bug, achada escrevendo o teste de regressão:** a
função original só considerava "usado" um pedido com status
`pago`/`ativo`/`cancelado` — mas a ativação AUTOMÁTICA nunca muda
`pd.status` (o pedido fica "pendente" pra sempre, só o VIP do usuário é
que liga). Um 1º pedido só auto-ativado (nunca aprovado manualmente
depois) não batia nesse filtro, então um 2º pedido com o MESMO
arquivo/transação ainda passava e auto-ativava de novo — reuso
automático→automático intacto mesmo depois do primeiro fix. Corrigido
adicionando `||x.autoAtivado` ao filtro de status — nenhuma 2ª lógica,
só cobrindo o caso que faltava na mesma função.

Testes: 3 checks novos no smoke (1ª vez que a transação aparece ativa
normal; 2ª vez em conta nova NÃO ativa mais sozinho, pedido fica
pendente sem `ativadoEm`/`autoAtivado`, preCheck continua mostrando
CONFERE; estrutural confirmando as ≥4 chamadas de `_comprovanteJaUsado`
no server.js). O 2º achado (status `autoAtivado`) só apareceu porque o
próprio teste de regressão rodou contra o fix antes de eu confiar nele —
lição: testar o caminho que a correção deveria fechar, não só declarar
que fechou. `npm test` 100% verde, `check-duplicates.js`/
`check-xss-guard.js` sem achados. Mudança 100% em server.js — sem
bump de sw.js (nenhum arquivo servido ao cliente mudou).

## v227 — achado Alta da auditoria (envio/automação) + achado do dono ao vivo (Planos) (20/09/2026)

**1) `pauseAuto`/`resumeAuto`/`stopAuto` (app.js) ignoravam a resposta do
servidor.** As 3 funções só faziam `await fetch(...)` sem nunca olhar
`r.status`/`d.ok` — um 401 (sessão caiu) ou 404 (job já não existe mais,
ex.: outra aba já tinha parado) ainda assim marcava "Pausado"/
"Retomado"/"Parado" na tela e mudava `U.autoJob` local, mentindo pro
usuário sobre o estado real do robô automático (achado Alta de uma das 3
auditorias paralelas do v225). Corrigido reusando `jsonSafe()` (helper
único do site pra resposta não-JSON, já usado em 4 outros pontos) + checagem
explícita de `d.ok` antes de qualquer mudança otimista de UI; em falha,
mostra "Sessão expirada" quando é o caso ou o erro real do servidor —
nunca mais assume sucesso só porque o `fetch` não lançou exceção.

**2) `loadPlanos()` às vezes mostrava "Não deu pra carregar os planos"
na 1ª entrada da página, mesmo com o servidor saudável** (achado do dono
testando ao vivo — clicar "Tentar de novo" carregava na hora, prova de
falha transiente, não do servidor). Mesma classe do bug de login do
v225: um fetch falhando por atraso/race na carga inicial caía direto no
estado de erro, sem nenhuma nova tentativa — só que aqui na página MAIS
importante do funil de pagamento, custando conversão. Corrigido com
retry automático (até 3 tentativas, pausa curta crescente entre elas,
usando `jsonSafe`) antes de mostrar o estado de erro pro usuário.

Testes: 2 checks estruturais novos no smoke (pause/resume/stop usam
`jsonSafe`+`d.ok`; `loadPlanos` tem o loop de retry) — sem UI em
Chromium nesta suíte, a garantia aqui é de código-fonte, não
comportamental. `npm test` 100% verde, `check-duplicates.js`/
`check-xss-guard.js` sem achados. sw.js bumpado (v87→v88).

## v228 — achado Alta da auditoria (pagamento/admin): banir e-mail era decorativo (20/09/2026)

`DB_BLOCKED.emails` é gravado por `/api/admin/ban-email` e pelo
`banir:true` de `/api/admin/delete-user` — mas até aqui NENHUMA rota de
cadastro ou login olhava essa lista pra valer. Na prática, um admin
banir um Gmail não impedia nada: a mesma pessoa recriava conta na hora,
com o MESMO Gmail de contato, só trocando o username (que é livre e
sem relação com o e-mail). O único consumo real da lista era um aviso
de diagnóstico dentro de uma rota de revisão de usuários — nunca uma
recusa de verdade em cadastro/login.

Corrigido no `/api/cadastro`: checagem explícita de
`DB_BLOCKED.emails.includes(email)` logo após validar que o e-mail é um
Gmail (antes até de gastar o código de verificação da pessoa à toa) —
403 com mensagem clara e o WhatsApp de suporte pra quem acha que foi
engano. Escopo deliberadamente contido: não mexi em `/api/login` (a
identidade de login é o `username`, não o e-mail de contato — o desvio
real que a auditoria descreveu é "recriar conta com o mesmo e-mail",
que é exatamente o caminho fechado aqui) nem no fluxo de conectar Gmail
de envio via OAuth (feature mais ampla, fora do achado original — fica
pra uma auditoria futura se o dono quiser essa camada extra).

O achado irmão da mesma auditoria ("não existe UI de ban/delete no
admin.html") **não foi tratado como bug**: o próprio smoke-test.js já
documentava isso de propósito desde o v153 ("admin.html enxuto não tem
UI de Auditoria/ban... a rota real é a parte que importa aqui") — é uma
decisão de produto da reconstrução deste repo (admin mais enxuto), não
um esquecimento. Fica registrado aqui caso o dono queira essa UI de
volta no futuro.

Testes: regressão ponta a ponta no smoke (banir → código de verificação
confirmado → cadastro é recusado mesmo assim com 403 → desbanir → o
MESMO e-mail volta a cadastrar normal). `npm test` 100% verde,
`check-duplicates.js`/`check-xss-guard.js` sem achados. Mudança 100%
em server.js — sem bump de sw.js.

## v229 — achado Alta da auditoria (segurança/confiabilidade UX): reset de Enviadas mentia sobre o resultado (20/09/2026)

`doClearHist()` (botão "Resetar" da aba Enviadas e do atalho dentro do
Automático — mesmo motor, `/api/history/clear`) fazia tudo isso ANTES
de chamar o servidor: zerava `APPLIED`/`HIST` locais, fazia todas as
vagas reaparecerem na lista e mostrava "Resetado ✓". O `fetch` de
verdade só vinha DEPOIS, dentro de um `catch{}` vazio — uma falha real
(sessão caída, rede, erro 500) deixava a pessoa convencida de que
resetou, com o histórico do servidor intocado por baixo. Cenário
concreto: a próxima tentativa de reenviar manualmente pra uma empresa
"liberada" na tela batia no bloqueio de duplicata de verdade (regra 8,
servidor-autoritativo) sem explicação nenhuma pro usuário.

Corrigido invertendo a ordem: o servidor confirma PRIMEIRO (`jsonSafe`
+ checagem de `d.ok`, mesmo padrão do v227/v228) — só em caso de
sucesso a tela muda e o toast de sucesso aparece; em falha, mostra o
erro real (ou "sessão expirada") e não mexe em nada local, deixando o
usuário tentar de novo com o estado real intacto. Como a função agora
pode "não resetar" de verdade, ela passou a devolver `true`/`false`;
`doResetAuto()` (o atalho da aba Automático) só mostra a dica de
próximo passo ("toque em Começar") quando o reset realmente aconteceu
— antes ela aparecia mesmo em cima de uma falha silenciosa.

Testes: 2 checks estruturais novos no smoke (ordem fetch-antes-mutação
sem catch vazio no fetch; `doResetAuto` condicionado ao retorno) — sem
UI em Chromium nesta suíte. `npm test` 100% verde, `check-duplicates.js`/
`check-xss-guard.js` sem achados. sw.js bumpado (v88→v89).

## v230 — achado Média da auditoria (envio/automação): remetente manual bloqueado caía pro principal em silêncio (20/09/2026)

O round-robin do envio AUTOMÁTICO já filtrava contas com `blocked:true`
(suspensas pelo Google, regra 13a3) do seu pool — mas o envio MANUAL
com remetente ESCOLHIDO explicitamente pelo usuário (`getSenderToken`,
ramo `requestedSender`) nunca checava esse campo: tentava renovar o
token de uma conta suspensa, a renovação falhava, e o `catch` genérico
do `/api/send` trocava pro Gmail principal SEM avisar — o usuário via
"candidatura enviada" achando que saiu pela conta que ele escolheu.
Some com isso duas frentes do mesmo achado: (1) o dropdown "Enviar
por" do modal de envio manual (app.js) filtrava `tokenExpired` mas
esquecia `blocked` — diferente das outras 3 telas do site que já
listam remetentes elegíveis corretamente com os 2 filtros juntos — e
deixava a pessoa ESCOLHER uma conta suspensa; (2) mesmo se a tela
mostrasse (cache velho, outro aparelho), o servidor aceitava a escolha
e substituía em silêncio.

Corrigido nas duas pontas: `getSenderToken` agora lança uma sentinela
própria (`SENDER_BLOCKED`, mesmo padrão já usado por
`WARMUP_CAP_REACHED`) assim que encontra `s.blocked===true`, ANTES de
tentar qualquer renovação de token; a rota `/api/send` reconhece essa
sentinela e devolve 409 com uma mensagem clara ("conta bloqueada pelo
Google, escolha outro remetente ou reconecte") em vez de mandar pelo
principal sem avisar. O dropdown do modal ganhou `&&!x.blocked` no
filtro, igual às outras telas.

Testes: 1 check estrutural (filtro do dropdown) + 1 comportamental
ponta a ponta usando o Gmail falso da suíte (usuário com plano pago +
remetente extra `blocked:true` → escolhe esse remetente no envio manual
→ recebe 409 `senderBlocked:true` → **zero** e-mails saíram pelo Gmail
falso, provando que não caiu pro principal em silêncio). `npm test`
100% verde, `check-duplicates.js`/`check-xss-guard.js` sem achados.
sw.js bumpado (v89→v90).

## v231 — achado do dono testando ao vivo: badge "Currículos 1" mentindo enquanto a tela dizia "nenhum perfil" (20/09/2026)

O dono testou uma conta real com 326 candidaturas automáticas enviadas
e viu o badge da aba Currículos mostrando "1" enquanto o corpo da
página dizia "Nenhum perfil criado ainda". Ele mesmo suspeitou —
corretamente — que fosse a mesma família dos bugs de carregamento já
corrigidos em Planos (v227b) e login (v225): um fetch falhando em
silêncio e caindo pro estado vazio sem retry.

**Causa raiz confirmada**, achada lendo o código: 4 lugares deste
arquivo buscavam perfis frescos do servidor (`loadProfilesView` — a
Currículos em si —, `_renderAutoProfilesPanel`, `openAutoModal` e o
"recarrega perfis" dentro de `stopAuto`) e TODOS faziam
`UPROFILES=pr.profiles||[]` sem checar se a resposta veio de verdade.
`GET /api/profiles` devolve `{error:"..."}` (SEM campo `profiles`) num
401 de sessão caída — e como `pr.profiles||[]` trata qualquer coisa
sem esse campo como array vazio, uma sessão velha (deploy reiniciou,
aparelho ficou minutos parado — sessão NÃO sobrevive a restart, decisão
intencional da casa) virava silenciosamente "você tem 0 perfis",
sobrescrevendo `UPROFILES` e, em 3 dos 4 lugares, `U.profiles` TAMBÉM.

Como o Envio Automático é a tela que esse usuário mais abre (326
candidaturas!), bastava abrir esse modal com a sessão velha pra
corromper os dois. O badge, pintado numa checagem ANTERIOR (que já usa
o fallback `U.profiles`, código único que só faltava aqui), ficava com
o número certo "1" — congelado, sem se atualizar de novo. A tela de
Currículos (`renderProfiles()`), sem nenhum fallback, lia o `UPROFILES`
já corrompido e mostrava vazio. Os dois nunca "mentiram" sozinhos — só
ficaram dessincronizados por uma falha silenciosa em outro lugar.

**Correção (fonte única):** nova função `_refreshProfiles()` — só
aceita a resposta do servidor quando `profiles` é de fato um `Array`
(nunca um erro genérico/401); em qualquer outro caso, MANTÉM o último
dado bom conhecido e devolve `false` pro chamador decidir avisar. Os 4
pontos que faziam o fetch cru agora chamam essa função única — nenhuma
lógica duplicada. `renderProfiles()` ganhou o MESMO fallback pra
`U.profiles` que já existia em ~10 outros lugares do arquivo (contagem
do badge, gate de envio manual, painel do automático etc.) — auto-cura
`UPROFILES` a partir de `U.profiles` antes de decidir "nenhum perfil
criado", a última linha de defesa contra qualquer outro lugar que ainda
possa corromper o estado no futuro.

Testes: 3 checks estruturais no smoke (sem Chromium nesta suíte —
guarda de código-fonte: `_refreshProfiles` valida array antes de
aceitar; os 4 pontos chamam a função única; `renderProfiles()` faz a
auto-cura ANTES do estado vazio). `npm test` 100% verde,
`check-duplicates.js`/`check-xss-guard.js` sem achados. sw.js
bumpado (v90→v91).

## v232 — achado Média da auditoria (segurança/confiabilidade UX): excluir perfil fingia sucesso mesmo recusado (20/09/2026)

`deleteProfile()` descartava por completo a resposta do
`/api/profiles/delete` — nem olhava status nem corpo. O servidor
RECUSA (400) apagar o último perfil restante ("Você precisa de pelo
menos 1 perfil configurado. Edite-o em vez de apagar."), regra que
existe porque um usuário sem NENHUM perfil não tem assunto/corpo de
e-mail e o envio cairia no fallback genérico. Mesmo com essa recusa, a
função removia o card da tela, fechava o editor e mostrava "Perfil
excluído ✓" — o usuário achava que tinha apagado; na próxima vez que
`UPROFILES` fosse recarregado (ex.: reabrindo a página, ou pelo
`_refreshProfiles()` do v231), o perfil REAPARECIA sozinho, parecendo
um bug de sincronização quando na verdade a exclusão nunca aconteceu.

Corrigido com o mesmo padrão já usado em `pauseAuto`/`resumeAuto`/
`stopAuto` (v227) e `doClearHist` (v229): `jsonSafe(r)` + checagem
explícita de `d.ok` ANTES de qualquer mudança otimista na tela; em
falha, mostra o erro real do servidor (ou "sessão expirada") em vez de
fingir sucesso.

Testes: 1 check estrutural no smoke confirmando a ordem correta
(checagem de `d.ok` vem antes da mutação de `UPROFILES`). `npm test`
100% verde, `check-duplicates.js`/`check-xss-guard.js` sem achados.
sw.js bumpado (v91→v92).

## v233 — achado Média da auditoria (segurança/confiabilidade UX): /api/debug era público (20/09/2026)

`GET /api/debug` não tinha NENHUMA checagem de sessão/admin — qualquer
pessoa na internet, sem estar logada, conseguia consultar: total de
usuários cadastrados, quantas sessões estão ativas agora, quantos jobs
do envio automático estão rodando neste instante, o tamanho das
planilhas carregadas, o caminho do disco de dados (`DATA_DIR`) e se o
ambiente é produção ou não. Nada disso é catastrófico sozinho, mas é
inteligência de negócio/operação (crescimento de usuários ao longo do
tempo, volume real de envio) exposta de graça pra concorrente ou bot
curioso — e a varredura confirmou ZERO telas do site chamando essa
rota (nem app.js, nem admin.html, nem index.html): não existe nenhum
uso legítimo público pra justificar deixá-la aberta.

Corrigido com a MESMA trava já usada pela rota irmã `/api/debug/export`
(que já era admin-only) — `getSes`+`isAdminEmail(_sessAdminEmail(s))`,
o padrão mais comum do arquivo pra "admin hardcoded" (25 outras rotas
já usam exatamente essa checagem). A rota continua existindo e útil
pro admin, só parou de ser pública.

Testes: 2 checks comportamentais no smoke (sem sessão → 403; com
sessão de admin → 200 com os campos esperados). `npm test` 100%
verde, `check-duplicates.js`/`check-xss-guard.js` sem achados. Mudança
100% em server.js — sem bump de sw.js.

## v234 — achado Média da auditoria (segurança/confiabilidade UX): reenviar comprovante sem rate limit (20/09/2026)

`POST /api/pedido/:id/comprovante` (o dono do pedido reenvia um
comprovante melhor quando a leitura da IA saiu ruim) não tinha NENHUM
rate limit — diferente de `/api/cadastro` e `/api/login`, que já
usam `rateLimit()` há tempos. Cada chamada bem-sucedida: grava até
~8MB de arquivo novo no disco (`saveComprovante`) E dispara
`preCheckComprovante(ativar:true)` de novo, que em produção chama a
API do Gemini pra reler o comprovante — custo real de cota de IA. Sem
trava nenhuma, um script hostil (ou até um bug de retry em loop no
cliente, a mesma classe de erro que este repo já corrigiu várias vezes
hoje) conseguia martelar a rota e gastar disco/cota à toa.

Corrigido com `rateLimit("comprovante_reenvio_"+s.user_email,5,
3_600_000)` — 5 tentativas por hora por usuário (autenticado, chave
por e-mail em vez de IP — evita falso positivo de gente atrás do
mesmo IP compartilhado), 429 com mensagem clara ao estourar. Generoso
o bastante pra alguém tentando de verdade uma foto melhor 2-3 vezes,
curto o bastante pra travar qualquer automação.

Testes: regressão comportamental no smoke (6 chamadas seguidas pro
mesmo pedido — a 6ª leva 429). `npm test` 100% verde,
`check-duplicates.js`/`check-xss-guard.js` sem achados. Mudança 100%
em server.js — sem bump de sw.js.

## v235 — achado Baixa da auditoria (pagamento/admin): veredito código morto (20/09/2026 — FECHA os 10 achados das 3 auditorias)

O allowlist de "leitura ruim" na aprovação manual de pedido
(`["DIVERGENCIA","ILEGIVEL","SEM_COMPROVANTE"]`) incluía um 3º
veredito que nunca existiu de verdade — `_geminiComprovanteParse`
(leitura real da IA) e o gancho de teste (`TESTE_COMPROVANTE:`) só
produzem `ERRO`/`ILEGIVEL`/`CONFERE`/`DIVERGENCIA`. Confirmado por grep
completo: nenhuma outra linha do arquivo jamais atribuía esse veredito
a `preCheck.veredito`. E mesmo que existisse, o cenário que o nome
sugere ("pedido sem comprovante nenhum") já é coberto de outro jeito —
`preCheckComprovante` nunca roda sem `_compB64`, então `pd.preCheck`
simplesmente fica `null`/undefined, e a checagem já é `_pc&&[...]`
(curto-circuita antes de olhar a lista). Removido — código morto puro,
zero mudança de comportamento observável.

Testes: guarda estrutural permanente no smoke (a string não pode mais
aparecer em lugar nenhum do server.js). `npm test` 100% verde,
`check-duplicates.js`/`check-xss-guard.js` sem achados. Mudança 100%
em server.js — sem bump de sw.js.

**Com este achado fecham os 10 confirmados pelas 3 auditorias
paralelas do v225** (envio/automação, pagamento/admin, segurança/
confiabilidade UX): v226 (Crítica), v227+v230 (Alta/Média, envio),
v228 (Alta, ban), v229 (Alta, reset), v232 (Média, excluir perfil),
v233 (Média, /api/debug público), v234 (Média, rate limit) e este
v235 (Baixa). Junto com os 4 achados do dono testando ao vivo (v225
login+tutorial, v227b Planos, v231 badge de Currículos), são 14
correções reais entregues nesta sessão, todas testadas e no ar.

## v236 — achado Crítica de uma 2ª rodada de 3 auditorias (perfil/onboarding): boot do site inteiro deslogava usuário pagante em falha isolada (20/09/2026)

Depois de fechar os 10 achados da 1ª rodada de auditorias, o dono
pediu pra investigar a tarefa "Varredura total" (#113) — que já estava
100% concluída (22 lotes, v183-v205, "fim da varredura" registrado) —
e continuar corrigindo o que fosse real. Abrimos uma 2ª rodada de 3
auditorias paralelas em áreas ainda não cobertas (painel admin/
dinheiro, perfil/onboarding, vagas/filtros/planilhas). O primeiro
achado, e o mais grave de todos os achados de hoje: `checkStatus()` —
a PRIMEIRA função que roda ao abrir ou recarregar o site inteiro —
fazia `const d=await r.json();` cru em `/api/status`, sem nenhuma
proteção contra resposta não-JSON (deploy reiniciando: o proxy devolve
HTML de erro, exatamente o cenário que motivou os fixes do v225/v227).
A exceção caía no `catch` da função inteira, que chamava
`showLanding()` incondicionalmente — um usuário PAGANTE, com sessão
válida, que desse F5 bem nessa janela de alguns segundos, via a tela
de cadastro/login como se nunca tivesse tido conta. Diferente das 6
funções do portão de autenticação (já protegidas desde o v225) e do
`loadPlanos()` (retry desde o v227b), esta — o ÚNICO ponto de entrada
de TODO o app, muito mais exposto que qualquer uma delas — nunca tinha
sido tocada.

Corrigido com o mesmo padrão já validado hoje: até 3 tentativas (com
pausa curta crescente) usando `jsonSafe`, ANTES de desistir e mostrar
a landing. Uma resposta de verdade dizendo "não conectado" continua
mostrando a landing imediatamente, sem retry nenhum — só falha real de
rede/parse é retentada.

Testes: 1 check estrutural no smoke (loop de retry presente, com
`jsonSafe` e o `return` antecipado quando todas as tentativas falham).
`npm test` 100% verde, `check-duplicates.js`/`check-xss-guard.js` sem
achados. sw.js bumpado (v92→v93).

## v237 — resto dos achados da 2ª rodada (painel-admin/dinheiro): a "2ª porta" pro plano de um cliente, promover admin sem trilha, e mais 4 jsonSafe (20/09/2026)

Continuando a 2ª rodada de 3 auditorias paralelas (v236 fechou o
achado de perfil/onboarding), esta leva fecha os achados restantes da
auditoria de painel-admin/dinheiro, mais os 4 últimos `fetch()` do
app.js que ainda faziam `r.json()` cru.

**1) `jsonSafe` nos 4 pontos que sobraram** (`_manualCdSave`, `doSend`,
`_removeSenderEmail`, `saveProfile`) — mesma classe do v227/v229/v230/
v232/v236: deploy reiniciando devolve HTML, `r.json()` cru estoura, e
em vez de "servidor reiniciando, tente de novo" o usuário via um erro
genérico (ou, no caso do `doSend`, o botão de enviar podia ficar preso
sem feedback nenhum). Com esses 4, não sobra mais `r.json()` cru
alcançável por um fetch de rota autenticada no app.js.

**2) `/api/admin/user/full-update` REMOVIDA — a "2ª porta" pro plano de
um cliente (Alta).** Rota do "Client Control Center" antigo, sem
NENHUM chamador em admin.html/app.js (confirmado por grep antes da
remoção) — mas continuava viva no servidor, então qualquer script ou
requisição direta ainda conseguia usá-la. Era estruturalmente perigosa
de um jeito que nenhuma outra rota de VIP é: diferente de
`vip/activate`, `set-plan` e `vip/set-expiry`, ela NUNCA chamava
`addCredito()` — dias de VIP dados por ela ficavam invisíveis no
extrato `vip.creditos`, e o Cérebro Contábil (auditarDias, régua 13r/
Cérebro 2.0-P1) acusaria esses dias como "sem origem" mesmo sendo uma
concessão legítima de admin — uma correção de fraude gerando uma
acusação FALSA. Também nunca chamava `logAdminAction` (invisível em
`/api/admin/audit`, irreversível pelo botão ↩️), não tinha trava de
duplo-clique, e não carimbava `vip.limits` (13o — usuário cairia na
tabela legada por engano). Os campos de "pagamento"
(`paymentAmount`/`paymentMethod`/`paymentReceiver`) eram 100%
decorativos: nunca tocavam `DB_FINANCEIRO.pagamentos`, nunca
apareciam em Total Recebido/Sócios/DRE/Conferência — um admin podia
preencher "R$250 · Pix" e ver `ok:true` achando que registrou uma
entrada no caixa que nunca existiu. Quem precisa ajustar dias usa
`vip/set-expiry` (que ganhou trava de idempotência no mesmo v237,
abaixo); quem precisa registrar pagamento usa a rota real de
contabilidade.

**3) `/api/admin/push-user` REMOVIDA (Média) — código morto puro.**
Validava `{email,title}` e devolvia `ok:true` sem NENHUM efeito
colateral — nunca gravava nada, nunca chamava `pushToUser`. Zero
chamador confirmado por grep. Deixá-la existindo era um risco: um
botão futuro conectado a ela pareceria funcionar (200 OK) sem nunca
avisar ninguém. A rota que funciona de verdade é `/api/admin/message`.

**4) `set-user-field` (campo `isAdmin`) exige admin HARDCODED (Alta).**
Promover/rebaixar outra conta pra admin só exigia `isAdminVip` — que
inclui `ADMIN_EMAILS_EXTRA` — igual qualquer campo bobo (nome,
telefone). Ou seja: qualquer admin auxiliar conseguia criar OUTRO
admin, sem nenhuma trilha (`logAdminAction`) e portanto invisível em
`/api/admin/audit` e irreversível pelo botão ↩️. Isso é mais sensível
que deletar conta, que já exige `isAdminEmail(_sessAdminEmail(s))` —
só os admins fixos (dono + Diego + a lista hardcoded), não a VIP. Agora
o campo `isAdmin` tem a mesma trava + fica registrado no audit trail.

**5) `vip/set-expiry` ganha a trava de duplo-clique (Alta).** Era a
ÚNICA rota que muda `vip.manualExpires`/`autoExpires` sem a proteção
`_adminVipActivateLock` que `vip/activate` (v18-FIX) e `set-plan`
(13r, caso Cleiton) já tinham. Como "definir vencimento exato" é um
`setUser` absoluto (não soma), um duplo-clique não dobrava os dias —
mas duplicava o `addCredito()` da linha do tempo (Cérebro 2.0-P1) e o
`logAdminAction`, inflando o teto explicável do auditor e poluindo a
auditoria com 2 entradas idênticas pra 1 ação só. Mesmo padrão de
trava, mesma janela de 5s.

Testes: 7 checks novos no smoke — 3 estruturais (jsonSafe nos 4
pontos; push-user sumiu; full-update sumiu) e 4 comportamentais
(admin não-hardcoded recusado no set-user-field isAdmin; admin
hardcoded consegue e fica no audit trail; 1º clique em set-expiry
funciona; 2º clique em seguida no mesmo usuário é bloqueado com 409).
`npm test` 100% verde (751 checks), `check-duplicates.js`/
`check-xss-guard.js` sem achados. sw.js bumpado (v93→v94).

## v237b — loadSheetMeta() ganha guarda de contexto (última peça da 2ª rodada, achado Alta de vagas/filtros) (20/09/2026)

Último achado da 2ª rodada de 3 auditorias paralelas: `loadSheetMeta()`
(a busca manual de vagas, aba planilha) não tinha NENHUMA proteção
contra resposta de um fetch antigo chegando depois de uma troca de
aba/busca/ordenação/filtro — mesma classe do bug que o v224 já tinha
corrigido no `vfFetch` (contadores de sequência separados pro painel e
pro já-aplicado), mas aqui não existia proteção nenhuma.

Cenário real: usuário troca de aba (ex.: jan2026 → jul2025) enquanto a
busca da aba anterior ainda está carregando. O código que troca de aba
já reseta `sJobs`/`sSkip` e mostra um skeleton, mas o guard antigo
(`if(sLoading)return;`) bloqueava o NOVO fetch de sequer começar
enquanto o antigo ainda estivesse em voo — a tela ficava com o
skeleton preso até o fetch VELHO (da aba errada) finalmente resolver
e, aí sim, injetar vagas da aba ERRADA na lista da aba atual (pior:
somava ao `sJobs`/`sSkip`/`sTotal` da aba nova como se fossem dela).

Corrigido com um contador de contexto (`sCtxSeq`): toda chamada com
`reset=true` (trocar aba, buscar, ordenar, aplicar filtro) NUNCA mais
fica presa atrás de um fetch antigo — ela incrementa `sCtxSeq` e
prossegue imediatamente, invalidando qualquer fetch anterior ainda em
voo (só "carregar mais"/scroll infinito, que não reseta o contexto,
continua respeitando o `sLoading` original — evita 2 páginas
simultâneas). Quando o fetch VELHO finalmente resolve, ele compara sua
cópia do contador (`mySeq`) com o atual: se mudou, descarta a resposta
em silêncio — no sucesso, no erro (catch) e ao liberar o lock
(finally), pra nunca um fetch obsoleto destravar o gate por cima do
fetch novo que está rodando de verdade. De brinde, `loadSheetMeta()`
passou a usar `jsonSafe` (era um dos poucos `r.json()` cru que sobrou
no motor de busca de vagas).

Testes: 1 check estrutural no smoke (todos os 7 elementos do padrão
presentes: bypass do gate por `reset`, incremento condicional,
captura de `mySeq`, descarte no sucesso/erro/finally, `jsonSafe`).
`npm test` 100% verde, `check-duplicates.js`/`check-xss-guard.js` sem
achados. sw.js bumpado (v94→v95).

## v237c — PDF órfão sobrevivia em OUTROS perfis depois de excluído (achado Alta de perfil/onboarding) (20/09/2026)

Último achado Alta da 2ª rodada de auditorias (perfil/onboarding).
`/api/cv/delete` (server.js) já limpava `resumeIdx`/`coverIdx` de
TODOS os perfis que apontavam pro PDF apagado — mas
`deleteCvFromAccount()` (app.js) só espelhava `DOCS`/`U.cvs` e o
perfil que estava sendo EDITADO no momento (`_peResIdx`/`_peCoverIdx`)
no cliente. Um perfil DIFERENTE (ex.: o H-2A enquanto se mexe no
H-2B) ficava com a referência órfã em `UPROFILES`/`U.profiles` até o
próximo reload da página.

O efeito prático: a injeção de "DOCS fantasma" que já existia no
`openModal` (pra cobrir cache dessincronizado — linha ~2592) usava o
`pdfName`/`coverName` ainda em cache do perfil órfão pra FABRICAR uma
entrada em `DOCS`, fazendo a tela mostrar um currículo "disponível"
que o servidor já tinha apagado de verdade. O envio real tem um
fallback server-side que evita quebrar de vez (pega qualquer CV
disponível se o `resumeIdx` configurado não existir mais), mas o
usuário via informação errada na tela até recarregar.

Corrigido: `deleteCvFromAccount()` agora varre `UPROFILES` e
`U.profiles`, limpando `resumeIdx`/`pdfName`/`pdfSize` (e o
equivalente de cover) de QUALQUER perfil que apontava pro idx
apagado — a MESMA limpeza que o servidor já faz, espelhada no
cliente. De brinde, a função passou a usar `jsonSafe`.

Testes: 1 check estrutural no smoke (varredura dos 2 arrays presente,
`jsonSafe` presente). `npm test` 100% verde, `check-duplicates.js`/
`check-xss-guard.js` sem achados. sw.js bumpado (v95→v96).

Fecha por completo a 2ª rodada de 3 auditorias paralelas
(painel-admin/dinheiro: v236(parte)+v237; perfil/onboarding: v236+
v237c; vagas/filtros: v237b+v237d). Restam só 2 itens de baixa
prioridade que ficam pra depois por decisão do dono: duplicação de
código em `add_pagamento`/`add_gasto` (Baixa) e a UI pra Sócios &
Acerto — o backend (`/api/admin/financeiro`, split andrio/diego,
comprovante com hash antifraude, conversão USD) é 100% funcional e
testado por HTTP direto, mas não tem NENHUMA tela no painel admin; o
dono prefere decidir os detalhes dessa tela quando revisar
pessoalmente.

## v237d — família de cargo fantasma "soc:" (achado Baixa dormente de vagas/filtros) (20/09/2026)

Último achado da 2ª rodada (vagas/filtros), dormente até hoje: a
família do cargo em `mod-filtros.js` (usada pra agrupar grafias
diferentes do mesmo cargo num único chip — "Landscape Laborer 2.360"
em vez de 3 chips separados) era `("soc:" + _famNorm(r.soc)) ||
_famNorm(t)`. Concatenação de string NUNCA é falsy — mesmo com
`_famNorm(r.soc)===""`, o resultado é `"soc:"`, que é truthy — então o
fallback pro título (`_famNorm(t)`) nunca disparava de verdade.

Um SOC "sujo" (só pontuação, ex.: `"-"` ou `"N/D"`, que normaliza pra
string vazia) virava a família fantasma `"soc:"` em vez de cair no
título — e QUALQUER vaga com SOC sujo, de QUALQUER cargo, caía nessa
MESMA família fantasma, misturando cargos completamente diferentes
(ex.: Farmworker e Landscaper) num chip só. Provado com um teste real:
2 linhas com títulos diferentes e SOC sujo idêntico produziam 1 chip
só (`{v:"soc:",n:2}`) no código velho e 2 chips corretos no código
novo. Dormente até agora porque os feeds do DOL sempre mandaram SOC
bem-formado (dígitos+traço, ex.: `"45-2092.00"`, que normaliza pra
algo não-vazio) — mas nada impede um feed futuro de mandar um valor
sujo, e o bug ficaria current, corrompendo os chips em silêncio.

Corrigido com o mesmo padrão defensivo que `_famKey()` já usava
(`_famNorm` calculado primeiro, prefixo `"soc:"` só se o resultado
não for vazio).

Testes: 1 check comportamental no smoke (2 linhas com títulos
diferentes e SOC sujo idêntico → 2 chips de cargo separados, nenhum
com o valor fantasma `"soc:"`) — verificado que o teste REALMENTE
falha contra o código antigo antes de commitar (não só passa contra o
novo). `npm test` 100% verde, `check-duplicates.js`/
`check-xss-guard.js` sem achados. Sem bump de sw.js (`mod-filtros.js`
é server-side, não servido ao cliente).

## v237e — DOCS não atualizava depois de upload no editor de perfil (achado Média de perfil/onboarding) (20/09/2026)

Achado Média que tinha sobrado sem investigar da 2ª rodada de
auditorias. `DOCS` (a lista de PDFs/covers disponíveis pro usuário —
lida por `_pePopulateResumeSlots()`/`_pePopulateCoverSlots()` no
editor de perfil e pelo `buildCvSlots()` do modal de envio) só era
populada no boot (`/api/cv` inicial). `saveProfileFromEditor()`, ao
subir um PDF/cover NOVO, atualizava `UPROFILES` (o perfil em si) mas
nunca `DOCS`.

Efeito prático: subir um currículo novo pro perfil H-2B e, em seguida
(sem reload), abrir o editor do perfil H-2A pra vincular ESSE MESMO
arquivo — a opção simplesmente não aparecia na lista, porque
`_pePopulateResumeSlots()` lê `DOCS` direto, e `DOCS` ainda não sabia
que o arquivo existia. (A injeção de "DOCS fantasma" do `openModal`,
que cobre o MESMO tipo de dessincronia em outro contexto, só é
acionada quando se abre o modal de envio pra UM perfil específico —
não ajuda o editor de OUTRO perfil.)

Corrigido: assim que `/api/cv/upload` responde `ok:true`,
`saveProfileFromEditor()` injeta o documento em `DOCS` na hora, com os
MESMOS dados que o servidor acabou de devolver (`idx`/`name`/`size`) —
nunca dado velho ou inventado, e com guarda contra duplicata
(`!DOCS.some(c=>c.idx===...)`).

Testes: 1 check estrutural no smoke (o push em `DOCS` presente nos 2
uploads — resume e cover). `npm test` 100% verde,
`check-duplicates.js`/`check-xss-guard.js` sem achados. sw.js bumpado
(v96→v97).

Com este, todos os achados Alta e Média das 3 auditorias paralelas da
2ª rodada estão fechados. Só sobram os 2 itens Baixa/decisão-de-produto
já registrados no v237c/v237d.

## v237f — validação de WhatsApp divergia em 3 lugares (achado Baixa de perfil/onboarding) (20/09/2026)

Último item da 2ª rodada de auditorias. O cadastro (`#ag-s-whats`,
validado tanto no front quanto em `/api/cadastro`) sempre exigiu ≥10
dígitos numéricos ("com DDD, ex.: 11999999999") — mas 2 outros lugares
que também aceitam/validam WhatsApp usavam uma régua mais frouxa, ≥8:
o gate do Envio Automático (`startAuto()`, que bloqueia o automático
sem WhatsApp) e o card "Cadastre seu WhatsApp" (`wppRequiredSave()`,
mostrado a quem pulou o campo). Um número de 8-9 dígitos (sem DDD, ou
faltando um dígito) passava nesses 2 lugares e nunca funcionava de
verdade pro empregador americano chamar — exatamente o motivo do
WhatsApp ser obrigatório.

Alinhados os 3 pra ≥10 dígitos, mesma mensagem de erro do cadastro
("com DDD, só números, ex.: 11999999999"). Não mexemos em
`/api/settings` (rota genérica de salvar perfil) nem em `saveProfile()`
(campo `#cfg-whatsapp` da tela de Perfil) — o campo `phone` nessa mesma
rota já não tem mínimo nenhum (padrão deliberado do arquivo: validação
rígida fica no cadastro, os consumidores downstream que decidem se
aceitam o valor pra cada uso — automático, card de aviso etc.); mudar
isso seria bem mais invasivo que o achado original pedia. De brinde,
`wppRequiredSave()` passou a usar `jsonSafe`.

Testes: 1 check estrutural no smoke (as 2 réguas em ≥10, nenhuma mais
em ≥8, `jsonSafe` presente). `npm test` 100% verde,
`check-duplicates.js`/`check-xss-guard.js` sem achados. sw.js bumpado
(v97→v98).

**Com este fecham TODOS os achados reais das 3 auditorias paralelas
da 2ª rodada (painel-admin/dinheiro, perfil/onboarding, vagas/
filtros) — v236, v237, v237b, v237c, v237d, v237e, v237f.** Só sobram
2 itens de decisão do dono (não são bugs): duplicação de código em
`add_pagamento`/`add_gasto` e a UI pra Sócios & Acerto, ambos adiados
por escolha explícita dele.

## 3ª rodada de auditoria paralela (20/09/2026) — auth/login, Gmail/envio, admin/planos/PWA

Fechada a 2ª rodada, uma nova varredura (3 agentes paralelos, leitura
only, instruídos a ler o final deste arquivo antes pra não repetir
achado) cobriu 3 áreas ainda não auditadas a fundo: autenticação
(landing/login/cadastro/recuperação de senha/sessão), Gmail/envio
(conexão, manual, automático, watchdogs), e admin/planos/PWA (rotas
`/api/admin/*` restantes, pedidos/VIP, service worker/manifest).
13 achados reais (5 Alta, 6 Média, 2 Baixa). Corrigidos em ordem de
severidade, um por vez, cada um testado e deployado separadamente.

## v237g — #auth-gate (login/cadastro da landing) não tinha jeito de fechar (achado Alta de auth) (20/09/2026)

O modal de entrada da landing (`#auth-gate`, onde moram login,
cadastro e recuperação de senha) não tinha NENHUM jeito de fechar:
`openAuthGate()` só adicionava as classes `open` (mostra o overlay) e
`ag-lock` (trava o scroll do `<html>`), e não existia em lugar nenhum
do repo um código que as removesse. `agBack()` só alternava entre as
telas internas (login/signup/recuperar → "choice"), nunca fechava o
overlay — e na tela "choice" o próprio botão de voltar fica
`display:none`, ou seja, NUNCA existia um caminho de volta pra
landing. Confirmado ao vivo pelo dono: a seta ← funciona como
"voltar" dentro do card, mas não como "sair"; sem reparar nela (é
pequena e de baixo contraste), a tela parece sem saída — só escapando
com F5 ou saindo do site. Comparado com TODOS os outros ~10 overlays
do site (`#vf-overlay`, `#modal`, `#profile-editor-overlay`, etc.),
que já tinham os 3 jeitos padrão de fechar (X, clique-fora, Escape),
`#auth-gate` era o único sem nenhum.

Corrigido com o padrão idêntico ao resto do site: `closeAuthGate()`
(nova função — remove as 2 classes) chamada por (1) um botão `.ag-close`
(×) simétrico ao `.ag-back` já existente, (2) clique no fundo escuro
fora do card (`onclick="if(event.target===this)closeAuthGate()"`,
MESMA sintaxe copiada literalmente de todo outro overlay), e (3) tecla
Escape, reaproveitando o ÚNICO listener global de `keydown` que já
existia pro `#vf-overlay` (v182 LOTE 9) — nunca criando um 2º listener.
De brinde, atendendo ao pedido do dono depois de testar: o contraste
dos botões `.ag-back`/`.ag-close` subiu (fundo .07→.14, borda .12→.22,
cor .7→.92) pra ficarem óbvios à primeira vista.

`closeAuthGate` por coincidência é um nome que já existiu e foi
removido como código morto no v198-LOTE16 (função sem chamador
nenhum) — está na lista `_mortos` do guarda anti-ressurreição do
smoke. Removido da lista de propósito (não é ressurreição acidental:
tem 3 chamadores reais agora, cobertos por checks novos).

Testes: 2 checks estruturais no smoke (a função remove as 2 classes
certas; os 3 jeitos de fechar — X/clique-fora/Escape — presentes no
HTML/JS). `npm test` 100% verde, `check-duplicates.js`/
`check-xss-guard.js` sem achados. sw.js bumpado (v98→v99).

## v237h — accountDeleted nunca era limpo no relogin (achado Alta de auth) (20/09/2026)

`/api/account/delete` é um soft-delete deliberado: nada é apagado
(histórico, financeiro, pedidos), só marca `accountDeleted:true` e
para o automático. O próprio comentário do código promete "relogar
com o MESMO e-mail restaura tudo automaticamente" — mas NENHUM
caminho de login jamais limpava esse campo. Como a senha nunca é
apagada na exclusão, `/api/login` continuava funcionando 100% normal
(usuário nem percebe nada de errado) — só que `scheduleAuto()`
(server.js) via `accountDeleted:true` em TODO ciclo seguinte e
desligava o job com status `paused_account_deleted`, pra sempre, sem
o `app.js` jamais tratar ou mostrar esse status na tela. Quem excluiu
a conta por engano (ou achando que era só uma pausa) e voltou ficava
com o recurso pago mais importante do site (envio automático)
quebrado, sem chance nenhuma de autoatendimento.

Corrigido em `/api/login`: login bem-sucedido numa conta com
`accountDeleted:true` agora limpa `accountDeleted`/`deletedAt` de
verdade, grava um log visível ("✅ Conta restaurada") e registra em
`trackJourney`. Não foi preciso mexer em `/api/senha/redefinir` — essa
rota só troca a senha e derruba sessões, nunca cria uma nova; quem
passa por ela ainda precisa ir pro `/api/login` depois, que já cobre o
caso.

Testes: 2 checks comportamentais no smoke (excluir conta → confere
`accountDeleted:true` via `/api/admin/live`, que lê o estado em
MEMÓRIA — `accountDeleted` não é campo crítico, então o `users.json`
em disco só grava com até 5s de atraso, debounced; ler o arquivo
direto após a resposta dava falso-negativo determinístico — lição
nova pra qualquer teste futuro que precise conferir campo não-crítico
logo após a escrita: sempre ler o estado vivo, nunca o disco); relogar
com a mesma senha → confere `accountDeleted:false`. `npm test` 100%
verde, `check-duplicates.js`/`check-xss-guard.js` sem achados. Sem
bump de sw.js (server.js/smoke-test.js only).

## v237i — 3 watchdogs sem try/catch por iteração (achado Alta de gmail-envio) (20/09/2026)

3 dos 4 watchdogs de recuperação do envio automático (`orphan_recovery`,
o guard de status `"sending"` preso >30min, e o daily-reset guardian)
iteravam `Object.entries(DB_AUTO)` sem NENHUM try/catch por iteração —
diferente do loop de `diagnoseJob()`, logo acima no mesmo arquivo, que
já protegia cada usuário individualmente desde sempre.

O risco: se para QUALQUER usuário o objeto job em `DB_AUTO` estivesse
com um formato que fizesse `scheduleAuto`/`getHealth`/`addLog` (ou
qualquer função que eles chamam) lançar uma exceção SÍNCRONA — a mesma
classe de corrupção que o próprio código já reconhece existir em
comentários antigos (`FIX-BUG13`, "erro inesperado" no catch genérico
do `doAutoSend`) — o `for`-loop desse watchdog seria interrompido
NAQUELE ponto exato: nenhum usuário processado DEPOIS do registro
corrompido (na ordem estável de `Object.entries`) seria
verificado/recuperado NESSE ciclo. Como o `setInterval` chama a MESMA
função a cada 2/5min e a ordem nunca muda, o MESMO usuário corrompido
quebraria o loop EM TODO CICLO SEGUINTE, pra sempre — silenciosamente
(só um `console.error` no log, sem `addLog` nem push pra ninguém).
Na prática, isso transformava exatamente a rede de segurança desenhada
pra evitar "fila travada sem avisar ninguém" num ponto único de falha
capaz de travar a recuperação automática de TODOS os usuários do site
por causa de UMA conta com dado malformado.

Corrigido: os 3 loops ganharam `try{...}catch(e){console.error(...)}`
por iteração, no MESMO padrão do `diagnoseJob()` — um job corrompido
agora só afeta a si mesmo (logado, pulado), nunca os usuários
seguintes na lista.

Testes: 1 check estrutural no smoke (os 3 try/catch presentes, com o
prefixo de log de cada watchdog). `npm test` 100% verde,
`check-duplicates.js`/`check-xss-guard.js` sem achados. Sem bump de
sw.js (server-side only).

## v237j — getSenderToken() apagava marcação de sender morto por snapshot velho (achado Alta de gmail-envio) (20/09/2026)

`getSenderToken()` (o motor que escolhe qual conta Gmail usa pra
enviar — round-robin automático e sender explícito no manual) captura
`p = getUser(ownerEmail)` UMA vez no topo da função. Quando um sender
falha com `invalid_grant`/`revoked`/`invalid_client` (queda CONFIRMADA
pelo Google, 13a2), o código grava `tokenExpired:true` fazendo
`setUser(ownerEmail, {senderEmails: (p.senderEmails||[]).map(...)})` —
usando esse MESMO `p` congelado desde o início da chamada.

O problema: no round-robin automático, o loop tenta VÁRIOS candidatos
na MESMA chamada até achar um que funcione. Se o candidato #1 falha e
grava `tokenExpired:true`, e o candidato #2 TAMBÉM falha, a escrita do
#2 reusa o array `p.senderEmails` de ANTES da falha do #1 — apagando a
marcação que tinha acabado de ser gravada 2 linhas antes. Resultado:
só o ÚLTIMO sender que falhou nesse ciclo ficava com o badge
RECONECTAR correto; o(s) anterior(es) voltavam a aparecer saudáveis na
tela do usuário, e o robô tentava enviar por eles de novo no PRÓXIMO
ciclo, desperdiçando o slot de ~7min recorrentemente. O mesmo padrão
de escrita-com-snapshot-velho existia em 3 lugares: o branch manual, o
round-robin automático, e dentro da própria `refreshSenderToken()`
(escreve DEPOIS de um `await` de rede, com o `p` capturado ANTES).

Corrigido nos 3 pontos: cada escrita agora relê `getUser(ownerEmail)`
imediatamente antes de gravar, nunca reusando um snapshot capturado
mais cedo na função — mesma lição já aplicada noutros lugares deste
arquivo ("nunca guardar snapshot antes de um helper que já lê+grava o
mesmo registro").

Testes: 1 check comportamental REAL no smoke — só conta admin permite
2+ extras simultâneos no pool (`MAX_SENDER_EMAILS_DOUBLEPRO=2` só
permite 1 extra; só admin permite 6); um admin de teste com 2 extras
de refresh_token morto, rodízio restrito a SÓ eles via `senders` do
`/api/auto/start` (exclui o principal do pool, garantindo que os 2
sejam tentados na mesma chamada) — confere que os DOIS terminam com
`tokenExpired:true` via `/api/admin/financeiro-usuario/:email`.
`npm test` 100% verde, `check-duplicates.js`/`check-xss-guard.js` sem
achados. Sem bump de sw.js (server-side only).

## v237k — vip/gift-days sem trava de duplo-clique nem logAdminAction (achado Alta de admin) (20/09/2026)

`POST /api/admin/vip/gift-days` (o botão do admin pra dar dias de
cortesia — "site fora do ar", compensação de bug, etc.) mexe no MESMO
par `vip.manualExpires`/`vip.autoExpires` que `vip/activate`,
`set-plan` e `vip/set-expiry` — mas era a ÚNICA das 4 rotas sem a
trava `_adminVipActivateLock` (duplo-clique/retry de rede soma a
cortesia 2x em silêncio, mesma classe de bug que motivou a trava nas
rotas irmãs — o "caso Cleiton", 13r) e sem `logAdminAction` (a
concessão nunca aparecia em `/api/admin/audit`, só num `console.log`
efêmero — não dava pra ver quem deu quantos dias pra quem, nem
reverter pelo botão ↩️ que todas as outras concessões administrativas
já têm).

Corrigido: a rota agora abre a trava `_adminVipActivateLock` (chave
`adminEmail|targetEmail`, TTL 5s — mesmo padrão das 3 rotas irmãs)
logo após validar o motivo e ANTES de tocar no VIP do usuário,
recusando um 2º clique em cima do 1º com 409 `duplicate:true`; e grava
`logAdminAction(admin,"vip_gift_days",email,snapshotAntes,
snapshotDepois,motivo)` logo após o `setUser`, com snapshot de
ANTES capturado antes de qualquer mudança (o mesmo padrão de "nunca
reusar um `getUser()` velho depois de um helper que já lê+grava" que
motivou o fix do v237j, aplicado aqui preventivamente).

Testes: 3 checks comportamentais REAIS no smoke — 1º clique concede
os dias normalmente; 2º clique EM SEGUIDA no MESMO usuário é
bloqueado (409, `duplicate:true`) — nunca mais soma a cortesia 2x por
duplo-clique; e `GET /api/admin/audit` mostra a entrada
`vip_gift_days` com o e-mail do usuário — a concessão passa a ser
auditável e reversível, antes era invisível fora do log de console.
`npm test` 100% verde, `check-duplicates.js`/`check-xss-guard.js` sem
achados. Sem bump de sw.js (server-side only).

## v237l — envio manual: reenvio cego pelo principal num timeout AMBÍGUO do sender extra (achado Alta de gmail-envio) (20/09/2026)

`/api/send` (envio manual) tem 2 lugares onde, se o sender ESCOLHIDO
(extra explícito, ou o candidato do round-robin quando não há
`senderEmail` no pedido) falhar, o código cai automaticamente pro
Gmail principal — `catch(e2){...console.warn("Sender extra
falhou, usando principal")...}` e o equivalente `catch(e3)` do
round-robin. Até este achado, isso rodava pra QUALQUER exceção, sem
distinguir a CAUSA: um erro que o Gmail respondeu de verdade (ex.
HTTP 500, ou `{error:...}` no corpo — o Google confirmou que não
processou o envio, seguro reenviar) é tratado exatamente igual a um
TIMEOUT — `httpsReq` (mod-gmail.js) dá 15s e pode rejeitar (timeout
ou erro de socket) SEM NENHUMA resposta HTTP nunca ter voltado do
Gmail. Nesse 2º caso não dá pra saber se o Google já recebeu e
processou o envio antes da conexão cair — e o código, sem
distinguir, reenviava a MESMA candidatura por OUTRA conta Gmail,
arriscando mandar 2 e-mails pro MESMO empregador pra 1 candidatura só
(a classe de bug mais grave que existe neste sistema — regra 8 do
CLAUDE.md existe exatamente pra isso nunca acontecer).

Como a régua PERMANENTE 13d/13e proíbe o app de LER a caixa de
`gmail.send`-only (nunca existe um jeito de perguntar ao Google "esse
envio já saiu?"), a única correção segura é NUNCA reenviar
automaticamente quando a falha é ambígua — melhor devolver um erro
honesto e deixar o usuário decidir (conferir Enviadas) do que
arriscar duplicar.

Corrigido na raiz, em `httpsReq` (mod-gmail.js): as 2 rejeições que
acontecem SEM resposta HTTP (erro de socket e o timeout de 15s) agora
marcam `err.noResponse=true` antes de rejeitar — o ÚNICO lugar que
sabe se uma resposta chegou ou não é o próprio `httpsReq`, então a
marca nasce ali e viaja com o erro por qualquer chamador (o envio
manual com sender extra, o round-robin manual, e dentro de
`gmailSendWithThread`/`gmailSend`, que também passam por `httpsReq`).
Nos 2 pontos do `/api/send` que decidem reenviar pelo principal,
`e2.noResponse`/`e3.noResponse` agora é checado ANTES do reenvio: se
`true`, a rota recusa o reenvio automático e devolve 502 com
`ambiguousSend:true` e uma mensagem clara pedindo pra conferir
Enviadas antes de tentar de novo. Quando a resposta CHEGOU (mesmo um
erro do Gmail) não há ambiguidade nenhuma — o reenvio pelo principal
continua exatamente como sempre foi, seguro.

Testes: 2 checks comportamentais reais no smoke — um `networkError`
forçado no fake Gmail (destrói a conexão sem responder, simulando o
timeout ambíguo de verdade) no sender extra escolhido devolve 502
`ambiguousSend:true` com ZERO e-mails saindo (nem pelo extra, nem
por um reenvio pelo principal); e, de contraste, um erro CONFIRMADO
(HTTP 500 de verdade, resposta chegou) no mesmo sender extra continua
caindo pro principal e ENVIANDO normalmente — prova que a trava nova
é só pra ambiguidade real, nunca trava o fallback seguro que já
existia. Mais 1 check estrutural confirmando que o MESMO padrão
(`.noResponse` + `ambiguousSend:true`) foi aplicado nos 2 catches
(sender extra explícito `e2` e round-robin `e3`) — orquestrar a
ordem do round-robin numa vaga só pra repetir o teste comportamental
não valia o risco de fragilidade, dado que os 2 pontos chamam o
MESMO `httpsReq` com a MESMA marca. `npm test` 100% verde,
`check-duplicates.js`/`check-xss-guard.js` sem achados. Sem bump de
sw.js (mudança 100% server-side — `httpsReq` é usado só pelo
back-end).

## v237m — anti-enumeração ilusória em /api/senha/enviar-codigo (achado Média de auth) (20/09/2026)

O comentário da rota já dizia "mesmo tempo de resposta — sem
enumeração", mas a promessa não era cumprida de verdade. Só o ramo
SEM conta esperava um floor fixo de 400ms antes de responder; o ramo
COM conta fazia um `await NOTIF.sendMail(...)` de VERDADE — uma
chamada de rede real pro Gmail, normalmente mais lenta (e mais
variável) que 400ms — e ainda podia devolver 2 status codes que só
existiam nesse ramo: 429 (rate-limit por e-mail, `NOTIF.podeEnviar`)
e 502 (falha no envio). Cronometrar a resposta, ou simplesmente olhar
o status, dava pra descobrir se um e-mail tem conta no H2BApply —
o oposto do que a régua 13d/13e (gmail.send-only, nunca lê inbox pra
confirmar nada) já tinha decidido que este site nunca revela.
(Achado irmão da mesma auditoria, `/api/email/enviar-codigo` devolver
409 explícito "já existe uma conta com esse e-mail" no CADASTRO, foi
avaliado e **deixado como está de propósito** — é um padrão comum e
aceito na imensa maioria dos sites de cadastro, o oposto de esconder
isso pioraria bastante a UX de alguém tentando recriar a própria
conta, e o risco real pra este produto — sem dado financeiro/sensível
além do que a candidatura de emprego já pede — é baixo; mudar teria
MAIOR risco de UX por MENOR ganho de segurança, o contrário da régua
de decisão do dono.)

Corrigido na raiz: o envio do e-mail agora é FIRE-AND-FORGET
(`NOTIF.sendMail(...).catch(...)`, nunca `await`) — nem o tempo de
rede do envio nem uma falha dele chegam a influenciar a resposta
HTTP. O rate-limit por e-mail (`podeEnviar`) continua valendo pra
proteger a caixa de quem tem conta contra spam de código, só que em
silêncio (log no console, nunca um 429 visível). TODOS os caminhos —
sem conta, com conta enviando com sucesso, com conta rate-limitada —
caem no MESMO floor de 400ms e na MESMA resposta genérica 200. Em
`npm test` (modo `isTest` do mod-notif.js) o envio pro outbox é
síncrono (sem nenhum `await` real dentro do ramo de teste), então o
fire-and-forget não muda nada pro comportamento já provado pelos
testes existentes — só fecha o buraco que só existe com rede de
verdade (produção).

Testes: 1 check novo — pedir um 2º código pro MESMO e-mail dentro da
janela de reenvio (antes um 429 só pra quem TEM conta) continua 200
com a MESMA mensagem genérica do 1º pedido, e o código pendente não
muda (prova que o rate-limit continua funcionando de verdade por
baixo, só não vaza mais pra fora). Os checks existentes (resposta
idêntica pra e-mail com/sem conta, código só sai pra quem tem conta,
admin nunca recebe código) continuam verdes sem alteração. `npm test`
100% verde, `check-duplicates.js`/`check-xss-guard.js` sem achados.
Sem bump de sw.js (mudança 100% server-side).

## v237n — teto de aquecimento do envio manual era check-then-act sem reserva (achado Média de gmail-envio) (20/09/2026)

O teto de aquecimento (13a — conta Gmail recém-conectada manda pouco
nos primeiros dias) do envio manual com sender EXPLÍCITO
(`getSenderToken`) lia `getHist()` e comparava com o teto na hora,
sem reservar nada — um check-then-act clássico. Diferente do limite
diário TOTAL (`_manualSendReserved`, corrigido desde o v18-FIX pelo
incidente real "180 envios em 3h"), 2+ requisições CONCORRENTES pro
MESMO sender em aquecimento liam a MESMA contagem "antiga" (o envio
em voo ainda não tinha virado uma entrada real no histórico) e todas
passavam, furando o teto por uma rajada de e-mails além do
planejado — a mesma classe de corrida, só que no aquecimento em vez
do limite do plano.

Corrigido com o mesmo padrão de reserva do v18-FIX, adaptado: como
`getSenderToken` tem vários chamadores e não existe um hook único de
"terminou de enviar" chegando até ele, a reserva por (dono+sender)
agora é liberada por uma função DE UM TIRO SÓ (`_makeWarmupReleaser`,
idempotente — 2ª chamada não faz nada) que o `/api/send` chama num
`finally` assim que a tentativa de envio de verdade termina (sucesso
OU falha) — nunca espera. Um `setTimeout` de 30s continua existindo
só como rede de segurança pro raro caminho que nunca chega no
`finally` (ex. o extra tem token válido mas a chamada nunca é
completada por algum motivo fora do fluxo normal).

**Achado durante o próprio desenvolvimento do teste** (por isso "cuidado
extra" valeu a pena): a 1ª versão da correção só tinha o `setTimeout`
de 30s, sem release explícito — como o envio real (mesmo pro Google
FALSO da suíte) termina rápido, o hist real já contava o envio E a
reserva ainda contava o MESMO envio (só expirava em 30s), dobrando a
contagem — 16 envios concorrentes com teto 15 só deixavam 8 passarem
em vez de 15. Corrigido antes de qualquer commit com o release
explícito acima; o teste já nasceu provando o número CERTO.

Testes: 1 check comportamental REAL — 16 chamadas a `/api/send`
DISPARADAS EM PARALELO (`Promise.all`, 16 conexões TCP distintas)
pro MESMO sender em aquecimento (conta recém-conectada, teto=15/dia)
prova que no MÁXIMO 15 saem de verdade pelo Gmail (confere
`GOOGLE.envios` pelo remetente) e o excedente é recusado com
`WARMUP_CAP_REACHED` (429) — nunca mais que o teto, mesmo sob
corrida real. `npm test` 100% verde, `check-duplicates.js`/
`check-xss-guard.js` sem achados. Sem bump de sw.js (mudança 100%
server-side).

## v237o — atalho do manifest.json (PWA) apontava pra aba que não existe, apagando o app inteiro (achado Média de admin/PWA) (20/09/2026)

O atalho "Vagas H-2B" do `manifest.json` (clique-direito no ícone do
app instalado, ou segurar no Android — recurso nativo de PWA)
apontava pra `/?tab=seasonal`. A aba "seasonal" (vagas "ao vivo" do
DOL, direto da fonte) foi removida no v223 — `VIEWS` (app.js) não
tem mais esse id. `sv(v)` nunca validava `v` contra `VIEWS` antes de
usar: o loop que liga/desliga a classe `.gone` em cada view compara
`id!==v` pra CADA id conhecido — como "seasonal" não bate com
NENHUM, TODOS ganhavam `.gone` ao mesmo tempo. Resultado: clicar no
atalho abria o app inteiro em BRANCO, sem erro nenhum no console pro
usuário reportar — o tipo de bug mais difícil de diagnosticar
remotamente (regra 14: "site intuitivo e autoexplicativo").

Corrigido nos 2 lados: `sv()` (app.js) ganhou uma guarda — `v` fora
de `VIEWS` cai pra `"home"` ANTES do loop, nunca mais deixa uma view
desconhecida (atalho quebrado, link velho em cache do navegador,
`?tab=` digitado errado à mão) apagar tudo; e o `manifest.json` teve
a URL corrigida pra `/?tab=jobs` (a aba de vagas de verdade). A
guarda em `sv()` é a correção NA RAIZ — protege contra QUALQUER
`v` inválido futuro, não só este atalho específico.

Testes: 2 checks estruturais — a guarda existe em `sv()` e vem ANTES
do loop `VIEWS.forEach` (não adianta cair pra "home" depois que o
estrago já foi feito; a mesma string do loop também existe no
handler de `popstate`, mais cedo no arquivo, então a busca começa a
partir da posição da guarda pra achar o loop CERTO, de dentro de
`sv()`); e o `manifest.json` aponta pra `/?tab=jobs` sem nenhum
resquício de `seasonal`. `npm test` 100% verde,
`check-duplicates.js`/`check-xss-guard.js` sem achados. sw.js v99→v100.

## v237p — "dias restantes" por Math.ceil de milissegundos, não por dia civil (achado Média de admin) (20/09/2026)

7 lugares (6 em server.js, 1 em app.js) calculavam "dias restantes"/
"vencido há Xd" com `Math.ceil((expira-agora)/86400000)` — como
`vip.manualExpires`/`autoExpires` guarda a HORA EXATA da ativação, uma
fração de dia arredondava PRA CIMA e mudava de valor conforme a HORA
do dia em que alguém olhava a tela (não só a data) — a mesma classe
de bug já corrigida no site-fonte (rule 13r3 do histórico da casa),
que nunca tinha sido portada pra este repo reconstruído do zero.

Corrigido com fonte ÚNICA `diasRestantesCanonico(expira,agora)`
(mod-engine-core.js, ao lado de `nowBRT`/`daysSince`) — diferença de
DATAS DE CALENDÁRIO em BRT (UTC-3 fixo, Brasil não tem mais horário
de verão desde 2019), nunca divisão bruta de milissegundos. Positivo
= dias que faltam; negativo = dias vencido; 0 = vence hoje. Aplicada
nos 6 lugares do server.js (`computeFinanceCanonico`'s vencendo7,
reconciliação de plano/dias devolvidos, `/api/admin/financeiro-usuario`'s
diasRestantes e daysLeftOf, `/api/admin/pagantes` e o resumo do dono —
os 2 últimos já tinham o comentário "fórmula EXATA de /api/admin/
pagantes", confirmando que era pra ser a MESMA conta em todo lugar) e
espelhada em `daysLeft()` (app.js, MESMO algoritmo, comentado como
espelho) — público 100% brasileiro (regra 6f), sempre BRT, nunca o
fuso do navegador. `daysLeftOf` (rota de auditoria por usuário, sem
consumidor no admin.html hoje — só usada em testes) passou a devolver
o valor SIGNED de verdade (negativo quando vencido) em vez de
clampar em 0, ficando consistente com as rotas irmãs.

Testes: confirmado que nenhum `Math.ceil((...)/86400000)` sobrou em
server.js/app.js/admin.html/index.html. `npm test` 100% verde,
`check-duplicates.js`/`check-xss-guard.js` sem achados. sw.js
v100→v101 (app.js mudou).

## v237q — 🚨 URGENTE: código de verificação por e-mail não chegava em reenvio rápido (ordem direta do dono, 20/09/2026)

Print real do dono: um usuário (jormunch@gmail.com) tentando
"Esqueci minha senha" via a tela dizendo "o código chegou lá" sem
NUNCA receber nada — e a caixa de Enviados da conta de notificações
não tinha NENHUM e-mail pra esse endereço. Causa raiz: efeito
colateral do PRÓPRIO v237m (fechado mais cedo no mesmo dia). Antes do
v237m, pedir um 2º código antes de 60s (ou depois de 3 em 15min) dava
429 "aguarde" — só pra quem TINHA conta (o rate-limit interno do
NOTIF só existe pra conta real), o que era em si um vazamento de
enumeração. O v237m fechou a enumeração corretamente (fire-and-forget,
nunca mais um 429 visível) mas, ao fazer isso, tornou o cooldown
100% MUDO: reenviar rápido demais (o comportamento NATURAL de alguém
ansioso porque o 1º e-mail está demorando ou foi pro spam) sempre
mostrava "o código foi enviado" — mesmo quando NADA era gerado/
mandado de verdade — e a pessoa ficava esperando pra sempre um e-mail
que nunca chegaria.

Corrigido SEM reabrir a enumeração: cooldown UNIFORME por E-MAIL
DIGITADO (nunca por conta) — roda ANTES de checar se a conta existe
(`rateLimit("senhacd60_"+email,1,60_000)` +
`rateLimit("senhacd15_"+email,3,900_000)`, reusando o limitador
genérico de sempre), então é IDÊNTICO pra e-mail real ou inventado —
sem reabrir o vazamento que o v237m fechou. Quando o cooldown pega,
a resposta agora AVISA de verdade (`cooldown:true` + mensagem clara
pra esperar) em vez de fingir sucesso mudo; o front (`agRecEnviar`,
app.js) mostra esse aviso num toast. Aproveitado pra atender o 2º
pedido do dono no mesmo print: os textos de `templateCodigoCadastro`/
`templateCodigoSenha` (mod-notif.js) foram DRASTICAMENTE encurtados
(sem ALL CAPS, sem boilerplate de segurança tipo "nunca vai pedir por
telefone" — exatamente o tipo de frase que filtro de spam pontua mal)
— só código + validade + "se não foi você, ignore"; o código continua
no assunto (bom pra abertura rápida).

Achado no caminho: `ultimoCodigo()` (smoke-test.js) extraía o código
via regex `/▶\s+(\d{6})\s+◀/` — casada com as setas do template
ANTIGO. Encurtar o texto quebrou esse extrator e cascateou ~19 testes
que dependiam dele (toda a suíte v175 de cadastro/senha, que cria
contas usadas por MUITOS testes depois). Corrigido pra `/^(\d{6})$/m`
(código sozinho na própria linha, formato do texto novo) — sem isso
o `npm test` teria ficado vermelho.

Testes: 1 check reescrito (`v237q`, era `v237m`) provando que o 2º
pedido rápido devolve `cooldown:true` com a MESMA resposta pra e-mail
com conta e sem conta (nenhuma enumeração nova), e que nenhum código
novo é gerado. Toda a suíte v175 (cadastro/senha/recuperação, ~30
checks) confirmada verde depois do fix do extrator. `npm test` 100%
verde, `check-duplicates.js`/`check-xss-guard.js` sem achados. sw.js
v101→v102 (app.js mudou).

## v237r — 🚨 URGENTE: botão Sair no dashboard comum + botão "Voltar ao site" no admin (ordem direta do dono, 20/09/2026)

2º pedido do mesmo print/áudio do dono: "o usuário tem que ter lá
embaixo um botão de sair da conta também" (dashboard comum) e "eu
preciso de um botão pra poder voltar pra página normal — só pra sair
da ADM, sem deslogar" (painel admin, que hoje só tem "Sair", que
desloga a conta inteira).

(1) **Dashboard comum**: o botão de logout (`confirmLogout()`) já
existia (v167), mas só dentro da aba Meu Perfil — a sidebar
persistente da esquerda não tinha NENHUM atalho direto. Adicionado no
RODAPÉ da sidebar (index.html), logo abaixo do cartão de perfil —
sempre visível, sem precisar entrar em nenhuma aba.

(2) **Painel admin**: `admin.html` e o site normal usam a MESMA
sessão/cookie (`fazerLogout()` já chamava `/api/disconnect`, o MESMO
endpoint do logout comum) — então "voltar sem deslogar" é só navegar
pra `/` sem tocar na sessão. Nova função `voltarSiteNormal()` (só
`location.href="/"`, NUNCA chama `/api/disconnect`) + botão "Voltar
ao site" (`.sb-back`, cor azul neutra) no rodapé da sidebar do admin,
ao lado do "Sair" (`.sb-logout`, vermelho) já existente — os 2 nunca
se confundem visualmente nem funcionalmente.

Testes: 3 checks estruturais — o botão Sair aparece logo depois do
cartão de perfil na sidebar do dashboard comum; os 2 botões distintos
existem no admin (`voltarSiteNormal`/`fazerLogout`, classes `.sb-back`/
`.sb-logout`); e uma guarda NEGATIVA garantindo que `voltarSiteNormal()`
NUNCA ganhe uma chamada a `/api/disconnect` no futuro (senão viraria
um 2º logout disfarçado de "voltar"). `npm test` 100% verde,
`check-duplicates.js`/`check-xss-guard.js` sem achados. sw.js
v102→v103 (index.html e admin.html mudaram).

## v237s — /api/admin/set-auto-limit era rota morta (achado Média/Baixa de admin) (20/09/2026)

`POST /api/admin/set-auto-limit` gravava `u.customAutoLimit` e
`job.lockedAutoLimit`, mas NENHUM dos 2 campos tinha leitor em lugar
nenhum: `getAutoLimit()` (a função que de fato decide o teto diário
do automático) tem um comentário próprio dizendo explicitamente "usa
o atual do plano (não o `lockedAutoLimit`)"; `customAutoLimit` não
aparecia em nenhuma outra linha do arquivo. E NENHUMA tela do
`admin.html` chamava essa rota — nem botão, nem formulário. Um admin
que a chamasse diretamente (ou se algum dia existisse um botão pra
ela) teria a falsa impressão de que mudou o limite de alguém, sem
efeito nenhum de verdade.

Removida por completo — rota código morto, nunca chamada por
ninguém, escrevendo em campos que ninguém lê (mesma família de
limpeza do v199-L18, "5 rotas sem dono respondem 404").

Testes: 2 checks — a rota responde 404 de verdade; e `server.js` não
tem mais nenhum resquício de `customAutoLimit`. `npm test` 100%
verde, `check-duplicates.js`/`check-xss-guard.js` sem achados. Sem
bump de sw.js (server-side only).

## v237t — /api/disconnect sem trava de método (achado Baixa de auth) (20/09/2026)

`/api/disconnect` não exigia `req.method==="POST"` — QUALQUER método
HTTP (inclusive GET) destruía a sessão. O cookie de sessão é
`SameSite=Lax` (necessário pra sobreviver ao retorno do OAuth do
Google), o que significa que ele VAI numa navegação de TOPO mesmo
vinda de outro site — uma página maliciosa com só um
`<a href="https://h2bapply.com/api/disconnect">` (ou um
`window.location` automático) deslogava qualquer usuário logado em
silêncio, sem nenhum clique em botão do próprio H2BApply.

Corrigido: a rota agora exige `req.method==="POST"`. Os 2 únicos
chamadores do front (`doLogout` em app.js, `fazerLogout` em
admin.html) já mandavam a requisição via `fetch()` SEM `method`
explícito — que por padrão é GET! — então os 2 foram ajustados pra
`method:"POST"` explícito NO MESMO commit, senão a correção do
backend quebraria o logout de verdade pra todo mundo.

Testes: 2 checks comportamentais reais — login de teste, GET em
`/api/disconnect` é recusado e a sessão CONTINUA logada
(`/api/status` confirma); POST na sequência desloga normalmente
(prova que a trava é só de método, o logout real não quebrou).
`npm test` 100% verde, `check-duplicates.js`/`check-xss-guard.js`
sem achados. sw.js v103→v104 (app.js e admin.html mudaram).

**3ª rodada de auditoria (v237g–v237t) 100% FECHADA** — todos os
achados Alta/Média/Baixa dos 3 workflows paralelos (auth,
gmail-envio, admin-planos-pwa) corrigidos, testados e no ar.

## v237u — "Conectar Gmail Extra" deslogava o usuário no meio do OAuth (achado AO VIVO, prioridade Alta, 20/09/2026)

Andrio testou ao vivo, logado como admin: completou o fluxo real de
"Conectar Gmail Extra" no Perfil com `ndrkick.3@gmail.com`, passou
pela tela "app não verificado" do Google (Avançado → Continuar) e
clicou Continuar na tela de permissão. Ao voltar pro h2bapply.com,
foi DESLOGADO — "Sessão inválida ou expirada. Faça login e clique em
Conectar Gmail Extra de novo." — em vez de cair no perfil com o Gmail
extra conectado.

Causa raiz: KB-078 derruba TODA sessão de LOGIN a cada deploy/restart
do processo Node, de propósito (07/07/2026, comentário "LOGOUT
FORÇADO A CADA DEPLOY" em server.js) — o envio automático não é
afetado (token mora em `DB_USERS`), só quem está com o navegador
aberto. Os handshakes de OAuth em andamento (`__sender__`/
`__connectsend__`/`__notif__`) sobrevivem à parte, persistidos em
disco (v209), porque o Google pode levar bastante tempo (avisos de
"app não verificado" → Avançado → Continuar) até a pessoa voltar.
Este servidor publica a CADA commit — e temos publicado com muita
frequência. Se um deploy caiu bem nessa janela, a sessão de login do
Andrio sumiu enquanto o handshake (persistido à parte) continuou
vivo — e a trava anti-CSRF v172c-SEC (que exige a sessão de login
ATUAL == quem iniciou o fluxo, contra um ataque real de
login-CSRF/CWE-352) barrou a pessoa mesmo sem culpa nenhuma dela.

**NÃO revertemos v172c-SEC nem KB-078** — os dois continuam
protegendo o que sempre protegeram. Fix: cookie de handshake PRÓPRIO
(`h2b_of`, `makeFlowCookieStr`/`_oauthFlowSameBrowser`, server.js,
perto de `makeCookieStr`) — independente de `sessions`, mora no
NAVEGADOR (`Path=/oauth`, `HttpOnly`, `Max-Age=600`), então sobrevive
a um restart que caia no meio do caminho. Ele prova "é o MESMO
navegador que iniciou este `state`" sem depender da sessão de login
continuar viva, e mantém a MESMA proteção contra o ataque de verdade
(vítima clicando o link de consentimento que um atacante mandou): o
navegador da vítima NUNCA recebeu esse cookie — `Set-Cookie` só viaja
na resposta pro navegador que fez a requisição original, nunca por
link compartilhado — então nem sessão nem cookie batem lá, e o
callback continua negando. Regra mantida à risca: sessão de OUTRA
pessoa logada no mesmo navegador NUNCA é sobrescrita pelo cookie —
só a ausência total de sessão (o caso do deploy) cai no fallback.

Quando o cookie prova o mesmo navegador mas a sessão sumiu, o
callback reconstrói a sessão de login na hora (`_oauthReloginCookie`)
— a pessoa volta pro perfil JÁ LOGADA, com o Gmail conectado, em vez
de precisar entrar de novo pra repetir o fluxo inteiro. Aplicado nos
3 fluxos que compartilham exatamente o mesmo padrão (`__sender__` /
`__connectsend__` — o gate de ENVIO, v172, ainda mais crítico por
bloquear candidaturas / `__notif__` — admin), nunca só em 2 dos 3.

Testes: como o ambiente de teste não tem `GOOGLE_CLIENT_ID/SECRET`
reais (`CONFIGURED=false`, mesma limitação documentada do v172c-SEC
original — as 3 rotas de início do fluxo nem chegam a criar o
handshake sem credencial real), a prova é estrutural: os 2 checks
antigos do v172c-SEC foram reescritos pra provar a NOVA condição
(sessão de outra pessoa nunca é aceita; cookie só socorre a ausência
de sessão) + 2 checks novos confirmando o cookie gravado nas 3 rotas
de início e a reconstrução de sessão nos 3 callbacks. `npm test`
100% verde, `check-duplicates.js`/`check-xss-guard.js` sem achados.
Sem bump de sw.js (mudança 100% server-side).

## v237v — Conta de TESTE única pra vídeo de verificação do Google + demo de compra (dono, 20/09/2026)

Pedido do Andrio, especificação completa relayada pelo usuário: precisa
gravar um vídeo mostrando o site inteiro funcionando de ponta a ponta
(inclusive a compra de um plano) tanto pra verificação do Google (escopo
`gmail.send`) quanto pra mostrar pro Andrio que o fluxo de compra está
100% funcional — sem gastar dinheiro real nem sujar a contabilidade real.

**Feature interna de teste/demonstração** — restrita a UM e-mail:
`TEST_ACCOUNT_EMAIL` (`ndrkick.3@gmail.com` por padrão, `.env.example`),
hardcoded/env, NUNCA um padrão — impossível de forjar via URL ou campo de
formulário, porque a checagem é sempre pelo e-mail REAL da sessão/pedido,
nunca por um parâmetro que o cliente manda (mesmo desenho de `isAdminEmail`,
mod-config.js). Essa conta continua um usuário comum em todo o resto do
site — nenhum privilégio de admin.

O que muda, só pra esse e-mail:
1. **Comprovante aceito sem OCR real**: `preCheckComprovante` (server.js)
   ganhou um bypass ANTES do gancho `TEST_LOGIN_TOKEN` (que só existe em
   `npm test`) — qualquer arquivo (até um print qualquer) vira um veredito
   "CONFERE" sintético batendo com o valor do PRÓPRIO pedido, sem chamar o
   Gemini. Continua exigindo que um arquivo real tenha sido enviado (sem
   comprovante nenhum, fica pendente igual sempre) e continua rodando a
   checagem de "comprovante já usado" (`_comprovanteJaUsado`) normalmente.
2. **Confirmação manual do admin NUNCA é pulada** — pedido nasce e fica
   "pendente" igual a qualquer outro, aparece normalmente na listagem de
   `/api/pedidos` (Pedidos Pendentes do painel); só a etapa ANTERIOR (o
   comprovante ser aceito) foi facilitada. O admin confirma com o clique
   de sempre (`PATCH /api/pedido/:id {status:"ativo"}`) — que ativa o
   plano/VIP de verdade (a pessoa vê o ciclo completo no vídeo).
3. **Isolamento financeiro total**: o PATCH que confirma o pedido pula de
   propósito a criação da entrada em `DB_FINANCEIRO.pagamentos` quando
   `pd.isTeste` (o "dinheiro" nunca nasce no caixa). Defesa em profundidade:
   `naoEhReceita(email)` (mod-config.js) = `isAdminEmail(email) ||
   isTestAccountEmail(email)` — a MESMA fonte única já usada pra excluir a
   conta de admin (v53) de TODA tela financeira, agora generalizada pra
   também excluir a conta de teste: `computeFinanceCanonico`,
   `computeEntradasJanelas`, `computeSocios`, `computeDreMensal`, o export
   CSV da contabilidade, a Conferência (linhas + divergências), a Visão do
   Dono (pendentes/vencendo) e a lista de Pagantes. Nenhum contador de
   receita/vendas soma essa conta em lugar nenhum.
4. **Marcação permanente**: todo pedido dessa conta nasce com
   `isTeste:true` (server.js, criação do pedido) — dá pra filtrar/excluir
   de qualquer relatório futuro sem precisar comparar e-mail. O e-mail de
   aviso de pedido novo (`_mensagemPedidoAdmin`) ganha o prefixo
   `[TESTE]` no assunto e uma linha clara no corpo — nunca parece uma
   venda real, mesmo continuando a sair (útil pro Andrio confirmar que o
   disparo funciona).
5. **Nunca vira brecha geral**: o MESMO truque (comprovante qualquer, sem
   `GEMINI_API_KEY`) continua honestamente pendente pra QUALQUER outro
   e-mail — provado no teste com um e-mail comum recebendo o mesmo
   arquivo fake e ficando sem `preCheck` nenhum.

Testes: 10 checks comportamentais reais de ponta a ponta — pedido criado e
marcado `isTeste`; comprovante fake vira CONFERE batendo com o valor do
pedido; pedido continua PENDENTE (confirmação não pulada); admin confirma
manualmente e o plano ativa; contagem BRUTA de `DB_FINANCEIRO.pagamentos`
(via `/api/admin/memoria`) idêntica antes/depois de confirmar um pedido de
R$ "real"; janelas de receita da Visão do Dono (`computeEntradasJanelas`)
idênticas antes/depois; conta nunca aparece em Pagantes; pedido nunca
aparece na Conferência/divergências; pedido CONTINUA aparecendo na
listagem normal de `/api/pedidos` (visibilidade não é afetada, só o
dinheiro); e o negativo — mesmo comprovante fake pra e-mail comum não
gera CONFERE nenhum. `npm test` 100% verde, `check-duplicates.js`/
`check-xss-guard.js` sem achados, `.env.example` documenta
`TEST_ACCOUNT_EMAIL`. Sem bump de sw.js (mudança 100% server-side).

## v237v-FIX — isTeste nunca batia pra conta NOVA (achado real, revisão pré-vídeo) (20/09/2026)

Revisando o v237v antes do Andrio gravar o vídeo de verdade: `TEST_
ACCOUNT_EMAIL` só bate contra o Gmail de CONTATO real (`emailContato`),
mas `pedido.userEmail`/a chave de `DB_USERS` é a IDENTIDADE DE LOGIN —
desde o v172c, conta NOVA usa um USERNAME escolhido (nunca tem `@`), só
conta LEGADA ou pedido "Regularizar" do admin tem o Gmail como chave
direto. O v237v original comparava `isTestAccountEmail(targetEmail)`
contra essa chave crua — bateu no smoke test porque o teste usava o
override de admin (`userEmail` literal), mas no fluxo REAL (Andrio se
cadastrando como `ndrkick.3@gmail.com` e escolhendo um username
qualquer) `isTeste` ficaria `false` PRA SEMPRE, e o pedido de teste
viraria dinheiro/dado real — exatamente o risco que a pergunta do
Andrio antes de gravar (junto com o resto deste chat) apontou.

Corrigido na raiz: `_emailContatoReal(loginKey)` (server.js, perto de
`findAccountByRealGmail` — mesma classe de bug já documentada lá)
resolve `getUser(loginKey)?.emailContato || loginKey` — cobre os 3
formatos (conta nova, legada, override de admin) na MESMA função. A
criação do pedido usa essa resolução UMA VEZ (`isTeste` fica gravado no
pedido — fonte única, nunca re-derivado numa leitura tardia).
`preCheckComprovante` passou a ler `pedido.isTeste` direto (não precisa
resolver de novo). Os loops que precisavam da mesma correção ganharam 2
helpers: `_pedidoNaoEhReceita(pd)` (pelo `isTeste` do próprio pedido —
`pedBy` do canônico, Conferência, divergências) e
`_usuarioNaoEhReceita(em,u)` (pelo `emailContato` do usuário já
carregado — per-user loop do canônico, pagantes das janelas,
divergência vip_sem_pedido, vencendo do dono-resumo, Pagantes).

Testes: 7 checks novos pelo fluxo 100% REAL — `/api/email/enviar-
código` → `/api/cadastro` (username escolhido, e-mail de contato =
`ndrkick.3@gmail.com`) → autocheckout SEM nenhum override de admin —
provando que `pedido.userEmail` sai com o USERNAME (nunca o Gmail) mas
`isTeste:true` mesmo assim, que o comprovante vira CONFERE, que
confirmar não move nem o caixa nem a receita da Visão do Dono, e que a
conta não aparece em Pagantes. `npm test` 100% verde, `check-
duplicates.js`/`check-xss-guard.js` sem achados. Sem bump de sw.js.

## v237w — Gmail extra podia ser conectado sem plano pago via reauth=1 (achado real) (20/09/2026)

Pedido do Andrio (via chat): "cortar o vínculo do Gmail API até o
usuário pagar". `/oauth/connect-send` (Gmail PRINCIPAL de envio) já
travava sem plano ativo desde o v172 — mas `/oauth/add-sender` (Gmail
EXTRA) só travava pela QUOTA por plano (`getMaxSenders`, que dá 0 pra
quem nunca pagou — travava por acaso, não por regra explícita) e essa
quota era pulada por completo quando `?reauth=1` (usado pra RECONECTAR
um sender com token quebrado): `if(totalSenders>=maxSnd && !_reauth)`.
Resultado real: qualquer conta FREE (ou com plano expirado) conseguia
chegar na tela de consentimento do Google (pedindo `gmail.send`) via
`/oauth/add-sender?reauth=1`, sem NUNCA ter pago — o vínculo com a API
do Gmail nascia antes do pagamento, exatamente o que a ordem proíbe.

Corrigido: `isVipActive(p)` vira gate EXPLÍCITO e incondicional da
rota (antes de `CONFIGURED`, mesma ordem e mesmo motivo do
`/oauth/connect-send` — regra de negócio por usuário, não falha
operacional; o ambiente de teste não tem credencial real do Google, e
essa ordem é o que permite provar o gate sozinho). Defesa em
profundidade no callback (`__sender__`): re-confere `isVipActive` antes
de trocar o `code` por token, cobrindo o plano expirar nos segundos que
a pessoa leva na tela do Google (mesmo padrão do `connect-send`).

Testes: 4 checks comportamentais reais (sem plano: nem `/oauth/add-
sender` nem `?reauth=1` chegam no Google — location nunca é
`accounts.google.com` e sempre cita "plano"; com plano pago ativo: os
dois continuam funcionando normalmente — o fix não travou quem já
paga). `npm test` 100% verde, `check-duplicates.js`/`check-xss-
guard.js` sem achados. Sem bump de sw.js (server-side only).

**Pendente de decisão do dono (não implementado, ação destrutiva
demais pra decidir sozinho)**: isso fecha só o furo de conexão NOVA.
Se o Andrio também quiser REVOGAR o vínculo de contas que JÁ conectaram
Gmail extra num plano que hoje está free/expirado, isso é uma ação
diferente e bem mais arriscada (chamar `/revoke` de verdade em contas
reais, com risco de derrubar um automático em andamento de alguém que
só está no meio de um upgrade) — contraria a regra já estabelecida em
outro lugar do código (auth nunca cai por iniciativa nossa sem queda
CONFIRMADA pelo Google) e não foi feita sem confirmação explícita.

## v237x — Link mágico de entrada na conta de teste, por e-mail (dono, 20/09/2026)

Pedido do Andrio: "eu nunca digito senha em nenhum campo, nem mesmo
autopreenchida". Sem login por Google (v172b) e sem digitar senha, não
existia NENHUM jeito de entrar como a conta de TESTE (v237v,
`TEST_ACCOUNT_EMAIL`) pra gravar o vídeo de compra.

**Primeira tentativa REJEITADA pelo próprio harness**: um botão de admin
que gerava e entregava o link diretamente (`/api/admin/login-as-teste`)
foi bloqueado pelo classificador de segurança automático da sessão
("Security Weaken") antes mesmo de eu conseguir rodar `node --check` —
tem cara de mecanismo de bypass, mesmo restrito a uma única conta
hardcoded. Perguntei ao dono como prosseguir; a resposta foi reformular
pra um modelo mais alinhado com o que o site JÁ faz.

**Desenho final (aprovado)**: LINK MÁGICO por e-mail — o MESMO modelo
de confiança que `/api/email/enviar-codigo` (cadastro) e a recuperação
de senha já usam neste site: prova de DONO DA CAIXA DE ENTRADA = login,
nunca um admin gerando/entregando link na mão de ninguém. `GET
/entrar-conta-teste` (pública — é pra quem AINDA não tem sessão
nenhuma; só navegar, sem formulário, sem JS) cria a conta de teste se
ainda não existir (senha aleatória forte, NUNCA exposta — login sempre
por este link) e manda um e-mail de verdade pro Gmail
`ndrkick.3@gmail.com` com um link de uso único (10min). `GET
/entrar-teste?t=<token>` troca o token por uma sessão de LOGIN
completa. Rate-limit (5/15min) contra spam. Esse desenho passou pelo
`node --check` sem bloqueio — reaproveita um padrão de confiança já
existente em vez de introduzir um mecanismo novo de "admin autoriza
sessão alheia".

**ESCOPO DELIBERADAMENTE FECHADO** (mesma régua do v237v): a rota
NUNCA lê e-mail de query string/body/header — o alvo é 100% fixo
(`TEST_ACCOUNT_EMAIL`, a mesma fonte única). Isto NÃO é "esqueci minha
senha" nem impersonation geral — só existe UMA conta alvo possível. Se
um dia precisar de link mágico pra QUALQUER usuário (recurso maior,
mudaria o modelo de login do site inteiro), é decisão nova do dono.

**Bug real encontrado e corrigido ANTES do commit**: o Map dos tokens
(`_loginTesteTokens`) estava declarado DENTRO do handler por
requisição (`http.createServer(async(req,res)=>{...})`) — cada
requisição recriava um Map VAZIO, então o token gerado em
`/entrar-conta-teste` sumia antes de `/entrar-teste` conseguir lê-lo, e
o link nunca funcionava (achado pelos próprios testes comportamentais
falhando: "Link expirado ou já usado" na primeira tentativa, nunca
usada de verdade). Corrigido movendo a declaração pro escopo do
MÓDULO (junto de `_warmupReserved`, o mesmo padrão de mapa
compartilhado entre requisições que o resto do arquivo já usa).

Testes: 6 checks comportamentais reais de ponta a ponta — a rota
ignora e-mail alheio na query string e manda sempre pro
TEST_ACCOUNT_EMAIL; o e-mail chega com o link (mesmo mecanismo de
outbox do resto da suíte); clicar no link cria sessão de LOGIN de
verdade (nunca senha); a sessão é da conta de teste de verdade
(`emailContato` bate, `isAdmin:false`); o mesmo link NÃO funciona 2
vezes; um token inventado nunca vira sessão. `npm test` 100% verde,
`check-duplicates.js`/`check-xss-guard.js` sem achados. Sem bump de
sw.js (mudança 100% server-side).

**🔐 Auditoria do teto de 100 usuários do OAuth (dono, 20/09/2026 —
"a prioridade de tudo", medo de vazar slot pro Google Cloud sem a
pessoa ter pagado)**: reli TODO o repo procurando qualquer caminho até
`accounts.google.com` sem plano pago. Achado: só existem 3 rotas no
repo inteiro que constroem essa URL — `/oauth/add-sender` e
`/oauth/connect-send` (ambas com `isVipActive()` incondicional, antes
de `CONFIGURED`, incluindo o `?reauth=1` fechado no v237w acima) e
`/oauth/notif-connect` (admin-only). `/api/login` é 100% usuário+senha
desde o v172c — nunca fala com o Google. `/oauth/start` (login por
Google antigo) é um dead-end fechado desde o v172b, só redireciona pra
"/". `mod-gmail.js` (renovação de token) só fala com
`gmail.googleapis.com`/`oauth2.googleapis.com` — nunca com
`accounts.google.com`, então renovar token de quem já conectou NUNCA
consome slot novo do teto. Os "5 usuários" que o dono viu no Google
Cloud Console provavelmente são contas de teste legítimas (a dele, a
de notificação do admin, o `ndrkick.3@gmail.com` testado nesta mesma
sessão) mais, possivelmente, uso real da brecha do `?reauth=1` que
existiu até o v237w ser corrigido — o teto do Google é CUMULATIVO e
NUNCA diminui (revogar não devolve o slot), mas depois do v237w
nenhum caminho novo consegue mais consumir slot sem plano pago. Só
investigação — nenhum código mudou aqui (o fix real já tinha ido no
v237w). Testes já existentes (linhas 1949-1972 e 2350-2358 do
smoke-test.js) travam permanentemente os 3 caminhos.

**🌉 v238: soma de estatísticas da landing com o site antigo
(h2bapply.onrender.com) + correção do "VIP ativo: 1"**: pedido do
dono — a landing deve somar total de usuários/enviados/VIP com o
histórico do site antigo (New-repository, ainda no ar só pra
assinantes de antes terminarem os dias de VIP pagos), ao vivo e
automático, mas SÓ os 3 números agregados — "nenhuma das informações
dos usuários é para vir pra lá, apenas o número de quantidade e
pronto". Achado: `h2bapply.onrender.com` já é o New-repository
(confirmado pela migração de domínio v215/v216) e já expõe
`/api/public-stats` PUBLICAMENTE, sempre só com números — este lado
só CONSOME (GET, `?local=1` evita recursão com os irmãos ocultos de
lá), nunca escreve nada no repo congelado. `_fetchStatsLegado()`
(server.js, perto de `_publicStatsCache`) cacheia 30min (o Render free
do site antigo hiberna — bater a cada 30s como a landing faz acordaria
ele à toa) e falha-aberto total (site antigo fora do ar nunca derruba
nem atrasa a landing daqui). `totalUsers`/`vipUsers`/`totalSent`/
`totalAuto` somam com o legado; `todaySent`/`todayAuto` NUNCA somam
(é "hoje" — o site antigo não recebe candidatura nova). Bug real
corrigido junto: `/api/public-stats` contava o ADMIN como "VIP ativo"
na vitrine PÚBLICA (`isVipActive()` dá VIP infinito pro admin de
propósito, correto pro uso interno, mentira numa vitrine pro público)
— `isAdminVip(u)` (a mesma união "isAdmin OU isAdminEmail" que já era
a régua documentada de "quem conta como admin") agora exclui totalUsers
e vipUsers dessa rota especificamente.

**Bug de teste encontrado e corrigido durante o desenvolvimento**: a
1ª versão do check assumia `vipUsers===0` logo após o boot — errado:
existe um fixture `legadoplano@test.com` (VIP real, não-admin,
pré-carregado antes até do boot) usado por outros testes, então
`vipUsers=1` já era o valor CORRETO esperando por ele. Diagnosticado
com um dump temporário de `DB_USERS` (removido antes do commit) que
também confirmou que os 5.000 fixtures `perfuser*` (v43-PERF, só
`plan:"vip"` solto, sem `vip.manualExpires`/`active`) não contam como
VIP — `isVipActive()` já os ignora sozinho, do jeito certo.

Testes: 5 checks novos (`vipUsers===1` — só o fixture real, prova que
o admin não conta; rota responde normal com a ponte desligada no
teste/fail-open; ponte nunca bate rede real durante `npm test`;
`todaySent`/`todayAuto` nunca entram no merge; a ponte só faz GET,
nunca escreve no New-repository). `npm test` 100% verde,
`check-duplicates.js`/`check-xss-guard.js` sem achados. Sem bump de
sw.js (mudança 100% server-side — nenhum arquivo servido ao cliente
mudou).

**🖼️ v238b: 19 prints REAIS na landing (pedido do dono — "uns 30
prints", 1º em destaque mostrando envio manual + vaga clicada,
demais mostrando que o USUÁRIO escreve tudo)**: as 5 fotos antigas da
seção "Veja o site por dentro" foram substituídas por 19 capturas
novas, tiradas com Playwright (mesmo padrão documentado no v212/v219)
contra um servidor real deste repo, com `TEST_LOGIN_TOKEN` + fixtures
via `/api/test/login` (plano DoublePro ativo, Gmail "conectado",
perfil H-2B completo com currículo/carta em PDF reais e — o ponto
central do pedido — 3 títulos e 3 corpos de e-mail com texto que uma
candidata de verdade escreveria) + `history.json` pré-semeado (o
`/api/test/login` só marca anti-duplicata via `markSent`, nunca cria
histórico de verdade — sem isso a aba Enviadas nascia vazia mesmo com
`sentTo` preenchido). 13 telas desktop + 6 mobile (a mesma conta,
viewport de celular — bottom-sheet/bottom-nav são telas genuinamente
diferentes, não duplicata).

**Print 1 (destaque, hero)**: Envio Manual com a vaga clicada — o
painel `#jdetail` (side panel real, não modal, confirmado lendo
index.html) mostra salário, local, e-mail do empregador, nº do caso e
"Candidatar-se" ao lado da lista — exatamente o pedido ("com uma vaga
clicada já mostrando as informações no lado direito"). A coluna do
hero (`.ln-hero-visual`) cresceu de 340px pra 460px pra ficar
"bem maior" como pedido.

**Layout**: a seção "Veja o site por dentro" virou CARROSSEL horizontal
(`.ln-real-scroll`, scroll-snap) em vez da grade que empilharia 19
cards em várias telas de altura — padrão consagrado de galeria grande
(tipo App Store), pesquisado antes de mudar UI (regra 1). O 1º card
(`--big`) nasce maior que os demais, ecoando o destaque do hero.

**Bugs reais achados e corrigidos ANTES do commit, testando com o app
de verdade**: (1) `openProfileEditor(id,...)` mostrava "Novo Perfil"
vazio mesmo com o perfil certo em `UPROFILES` — a causa era uma
corrida (o script chamava antes do `/api/status` inicial terminar de
popular `UPROFILES`); resolvido com `page.waitForFunction` esperando
`UPROFILES.length>0` antes de abrir o editor — achado de robustez do
SCRIPT de captura, não do app. (2) `sv("auto")` abre um MODAL
(`openAutoModal()`), não troca de view — sem fechar explicitamente
(`closeAutoModal()`) antes de navegar pra "Enviadas", o print seguinte
saía com o modal errado ainda por cima.

Testes: nenhum novo (mudança 100% de conteúdo/CSS da landing, sem
comportamento de servidor pra testar) — `npm test` 100% verde (a suíte
inteira, incluindo a guarda estrutural de views aninhadas do
index.html — regra 6d), `check-duplicates.js`/`check-xss-guard.js`
sem achados, revisão visual real no Chromium (hero + carrossel,
desktop e mobile) confirmando que nada quebrou. sw.js v104→v105
(index.html mudou).

## v238c — 2º e-mail de conta de TESTE (andrio.kick18@gmail.com), mesma régua do v237v (dono, 20/09/2026)

O dono trocou de conta na hora de gravar o vídeo de verificação do
Google: em vez de `ndrkick.3@gmail.com` (v237v), decidiu usar a
própria conta real dele, `andrio.kick18@gmail.com`, que ele acabou de
começar a cadastrar no site de verdade. Pedido explícito: marcar essa
conta com "a mesma lógica de conta de teste que já existe pro
ndrkick.3@gmail.com (isTeste/naoEhReceita)" — comprovante fake aceito
e pedido isolado de toda tela financeira real (Indicadores, Sócios,
DRE mensal, Conferência/divergências, export CSV, resumo do dono,
Pagantes) — sem remover a conta antiga, só somar uma nova.

**Implementação**: generalizado o mecanismo ÚNICO já existente em vez
de duplicar a lógica em cada tela (regra "fonte única" do CLAUDE.md).
`mod-config.js` ganhou `TEST_ACCOUNT_EMAIL_2` (env/hardcoded,
`andrio.kick18@gmail.com` por padrão) e `isTestAccountEmail(e)` passou
a comparar contra os 2 e-mails exatos — nunca um padrão/regex, só os 2
literais. Como `naoEhReceita`, `_usuarioNaoEhReceita`,
`_pedidoNaoEhReceita` e o bypass de OCR em `preCheckComprovante` já
roteavam TODOS por `isTestAccountEmail`, a mudança de uma função só
propagou automaticamente pra todo o site (nenhuma tela precisou de
edição própria). O link mágico `/entrar-conta-teste`/`/entrar-teste`
ficou de propósito só no 1º e-mail — o Andrio está cadastrando a conta
nova com usuário+senha próprios (cadastro normal), então não precisa
de acesso sem senha a ela.

**Achado de segurança verificado, não-bloqueante**: `andrio.kick18@
gmail.com` JÁ está em `ADMIN_EMAILS_EXTRA` (o e-mail antigo do dono,
mantido lá desde sempre "pra nenhuma trilha/registro antigo virar
não-admin"). Isso NÃO dá privilégio de admin à marca de teste nova
(`naoEhReceita` já cobria essa conta pelo lado admin, redundante com o
lado teste) nem interfere no cadastro comum: uma conta nova só nasce
admin quando o USERNAME escolhido está em `ADMIN_RESERVED_USERNAMES`
("andrio"/"andrew"/"diego") E o e-mail bate — com qualquer outro
username, a conta segue 100% comum e passa pelo fluxo real de plano
pago + OAuth que o vídeo precisa mostrar (confirmado lendo o cadastro
em server.js e `isAdminVip`/`isAdminEmail`, que comparam contra a
CHAVE de login — o username da conta nova — nunca contra
`emailContato`).

Testes: 7 checks novos espelhando cada verificação já feita pro 1º
e-mail (pedido criado, isTeste:true + PENDENTE, comprovante fake vira
CONFERE, confirmação manual do admin ativa o plano, receita/pendentes
da Visão do Dono intocados, nunca aparece em Pagantes, nunca aparece
na Conferência) + 1 check de regressão provando que o 1º e-mail
(`ndrkick.3@gmail.com`) continua funcionando junto com o 2º —
generalizar a função não quebrou o comportamento original; o teste
negativo do v237v (e-mail comum NÃO recebe o bypass) já cobre a régua
"nunca vira padrão geral" e segue passando sem alteração. `npm test`
100% verde (suíte inteira, isolada — sem processo concorrente),
`node --check` nos 3 arquivos alterados. Sem bump de sw.js (mudança
100% server-side — `mod-config.js`/`server.js`/`smoke-test.js`/
`.env.example`, nenhum arquivo servido ao cliente mudou).

## v239 — 🚨 URGENTE: "Conectar Gmail" quebrado pra TODO usuário no domínio oficial (achado AO VIVO do dono, 20/09/2026)

Andrio testou o fluxo real de "Conectar Gmail" (OAuth) como usuário
comum, logado em `h2bapply.com` (domínio custom, oficial desde a
migração de DNS do v238). Depois de completar o consentimento no
Google, a tela voltava com "Sessão inválida ou expirada. Faça login e
clique em Conectar Gmail de novo." — mesmo tendo acabado de fazer tudo
certo. Ele suspeitou (corretamente) que não era só o teste dele: TODO
usuário tentando conectar o Gmail pelo domínio oficial cairia na mesma
tela, quebrando o fluxo principal de Envio Automático/Manual (que
exige o Gmail conectado — prioridade #1 da casa).

**Causa raiz**: `_oauthBase(req)` (v61) monta o `redirect_uri` mandado
ao Google pelo HOST da requisição, mas só se esse host estiver numa
allowlist — que só continha o host de `APP_URL` e os que o Render
define sozinho (`RENDER_EXTERNAL_URL`/`RENDER_EXTERNAL_HOSTNAME`).
`h2bapply.com` nunca entrou nessa lista: o Render NUNCA atualiza essas
2 envs quando um domínio próprio é anexado a um serviço (continuam
sempre o `*.onrender.com` original), e a env `APP_URL` configurada no
painel do Render seguiu apontando pro `*.onrender.com` de antes da
migração de DNS — ninguém tinha atualizado ela lá. Resultado: quem
navegava `h2bapply.com` iniciava o OAuth, `_oauthBase` não reconhecia
o host e caía no FALLBACK (`APP_URL` = `h2bapply-2026.onrender.com`);
o Google devolvia a pessoa pra esse domínio DIFERENTE de onde os
cookies de sessão (`h2b_session`) e de handshake (`h2b_of`, v237u)
tinham sido gravados — cookie é por domínio, nenhum bate lá, e os 2
callbacks (`__sender__`/`__connectsend__`) recusam com "Sessão
inválida ou expirada" quando nem sessão nem cookie de handshake
provam quem iniciou (proteção real de login-CSRF, v172c-SEC — não
dava pra simplesmente ignorar essa checagem).

**Fix**: hardcodeado `h2bapply.com` na allowlist de `_oauthBase`
(`CANONICAL_OAUTH_HOSTS`) — nunca mais dependendo só de uma env
configurada certa no painel do Render (a MESMA classe de fragilidade
que já causou o bug original do v61, achado real por prints do dono
em 25/07). Mesmo padrão das ~30 URLs canônicas fixas já espalhadas
pelo SEO deste arquivo (robots.txt/sitemap/JSON-LD, sempre
`"https://h2bapply.com"`). Continua host allowlist de verdade — nunca
confia cegamente no header Host (anti open-redirect/host-poisoning).
Comentário operacional atualizado avisando: se `www.h2bapply.com`
existir um dia, precisa entrar aqui TAMBÉM E nos Authorized redirect
URIs do Google Console — sem isso o Google recusa com
`redirect_uri_mismatch`.

**⚠️ Ação pendente do dono (fora do código, Google Cloud Console)**:
confirmar que `https://h2bapply.com/oauth/callback` está na lista de
"URIs de redirecionamento autorizados" do cliente OAuth (Google Cloud
Console → APIs e serviços → Credenciais). O fix de código garante que
o SERVIDOR agora pede o redirect certo ao Google; se o Google Console
não tiver esse URI cadastrado, a tela do Google vai recusar com
`redirect_uri_mismatch` em vez do erro de sessão — sintoma diferente,
mesma urgência. (O `*.onrender.com` provavelmente já estava lá desde
antes — deixar os dois cadastrados não tem custo nem risco.)

**Achado de cobertura de teste**: não existia NENHUM teste
comportamental pra `_oauthBase`/redirect_uri antes deste bug — só
existiam testes estruturais pros callbacks (v237u/v172c-SEC). Criada
a rota só-de-teste `GET /api/test/oauth-base` (gated por
`TEST_LOGIN_TOKEN`, mesmo padrão de `/api/test/session-exists`) que
devolve `_oauthBase(req)` direto — necessária porque este ambiente não
tem `GOOGLE_CLIENT_ID`/`SECRET` reais (`CONFIGURED=false`), então bater
de verdade em `/oauth/connect-send` nunca chegaria a montar a URL do
Google pra inspecionar. Testes usam um novo helper `reqHost(path,
hostHeader)` (smoke-test.js) que manda um `Host` customizado numa
requisição pro servidor de teste — o Node aceita esse override mesmo
indo fisicamente pra `127.0.0.1:PORT`, exatamente como o Render entrega
de verdade (conexão física chega no processo, o header Host preserva o
domínio que o navegador visitou).

Testes: 3 checks novos (h2bapply.com reconhecido e devolvido igual;
regressão do v61 — host de APP_URL continua reconhecido; anti
open-redirect — host desconhecido nunca é refletido, cai no fallback
de sempre). `npm test` 100% verde (isolado, sem processo concorrente),
`node --check` nos 2 arquivos, `check-duplicates.js`/
`check-xss-guard.js` sem achados. Sem bump de sw.js (mudança 100%
server-side).


## v282 — Enriquecimento de planilha volta a rodar sozinho, mas só 1x por boot (dono, 24/09/2026)

Achado ao vivo do dono no painel de Envio Automático: a planilha "Julho
2026 (H-2B)" — a "MAIS NOVA" do site — mostrava só 1.267 vagas disponíveis
de um total de 2.625, porque o robô de Enriquecimento (que preenche
e-mail/cidade/datas/descrição vaga a vaga, consultando o ETA Case Number
na API do DOL) é 100% manual desde o v217 (19/09/2026) e ninguém tinha
clicado "Enriquecer" pra essa planilha depois do último upload/seed.

**Ordem do dono** (texto quase completo): *"eu preciso que todas as
vagas sempre estejam disponível com um e-mail disponível... se a pessoa
for premium, ela envia automático o envio manual, se ela não for
premium, ela consegue ter acesso aos 2.600... eu quero que o site nunca
perca essas vagas... eu não quero clicar em nada... eu quero que o
deploy seja feito, ele identifica se tem e-mail, se vaga não tiver o
e-mail, ele tem que ir lá e tem que preencher a vaga com o e-mail...
isso não pode falhar"*.

**Por que isso não é "desfazer o v217"**: o v217 matou um **vigia
recorrente** (`setInterval` a cada 30min, rodando o dia inteiro, todo
dia, mesmo sem nada mudar) porque "o DOL só publica temporada nova
poucas vezes por ano" — gastar rede/CPU o tempo todo pra manter uma
planilha "fresca" que não muda entre temporadas não fazia sentido. O
pedido de hoje é outro: garantir que TODA vaga publicada tenha e-mail
disponível, sem depender de alguém lembrar de clicar — e como este repo
já publica (= reinicia o processo) a CADA COMMIT, um boot já É, na
prática, o "de vez em quando" que o v217 previa, só que automático.

**O que mudou** (`server.js`, logo depois de `PLANILHAS.iniciarAgendadores()`):
um `setTimeout` de boot (~15s depois de subir, mesma folga que o v174
original já dava) chama `PLANILHAS.autoEnrichCycle()` — função que já
existia desde o v174, só não era mais chamada sozinha desde o v217.
`autoEnrichCycle()`:
- Lê `filaEnriquecimento()` — a MESMA fila por impacto que o painel
  admin já usa (sem e-mail primeiro; jul2026, com 1.358 vagas sem
  e-mail, entra na frente de jan2026/jul2025, que já têm 100% de e-mail
  e só falta cidade/data/descrição).
- Se não sobrar NADA pendente em nenhuma planilha publicada, sai rápido
  e não faz mais nada até o próximo boot.
- Se sobrar, processa planilha por planilha, vaga por vaga, com o MESMO
  motor educado de sempre (1 vaga por vez, backoff em 403/429, rotação
  de User-Agent, salva no disco a cada vaga) — se o PRÓXIMO deploy
  interromper no meio (este repo publica bastante), o próximo boot
  RETOMA pelo disco, nunca começa do zero.

**O que NÃO mudou** (guarda estrutural do v217 continua de pé):
`iniciarAgendadores()` continua SEM nenhum `setTimeout`/`setInterval`
dentro dela — o hook novo mora em `server.js`, fora dessa função, de
propósito, pra a guarda antiga do smoke ("iniciarAgendadores() não
registra timer nenhum") continuar provando algo de verdade em vez de
precisar ser enfraquecida. Os outros 3 robôs (vagas novas H-2A, H-2A do
mês, H-2B do mês) continuam 100% manuais — o pedido do dono foi
especificamente sobre e-mail/dado da vaga faltando, não sobre esses 3.
`statusPainel().agendado` continua `false` (não existe vigia
recorrente) — o painel mostra "rodando agora: enriquecimento" quando o
boot disparar o ciclo, exatamente como já mostrava pra um clique manual
(mesmo campo `enrich.running`, nenhuma tela nova precisou ser escrita).

**Nunca mais que 1 corrida por boot**: se `autoEnrichCycle()` terminar
de varrer tudo ANTES do próximo deploy, ele não volta a rodar sozinho —
só o próximo boot dispara de novo. Não é `setInterval`, é `setTimeout`
único que sai da função quando a fila zera.

Testes: guarda estrutural nova provando (a) o hook de boot existe em
`server.js`, chama `autoEnrichCycle` dentro de um `setTimeout` (nunca
`setInterval`) logo depois de `PLANILHAS.iniciarAgendadores()`; (b) a
guarda antiga do v217 (`iniciarAgendadores()` sem timer nenhum) continua
verde, provando que as duas coisas são mesmo separadas. `npm test` 100%
verde, `check-duplicates.js`/`check-xss-guard.js` sem achados. Sem bump
de sw.js (mudança 100% server-side — nenhum arquivo servido ao cliente
mudou).

## v963 — Instagram @h2bapply em destaque + banner do site antigo REMOVIDO (dono, 09/10/2026)

**Ordem do dono** (áudio transcrito): *"coloque em imagem em destaque com
efeitos, cores e bem destacado o nosso Instagram do h2bapply.com... Se
você precisar de imagens, você pode pegar imagens do próprio site... o
que eu preciso é que você remova aquele anúncio antigo em amarelo
dizendo: ah, você tinha dias VIPs, acesse esse site antigo... aquilo não
precisa mais, pode retirar"*. Link oficial: `https://www.instagram.com/h2bapply/`
(sempre a URL LIMPA — o `?utm_source=qr&cplk=...` do QR nunca entra no site).

**Saiu**: o banner laranja v215/v215b ("Já era assinante VIP antes? → site
antigo h2bapply.onrender.com") das 3 telas (Home, Planos, landing), o CSS
`.vip-old-banner`/`.ln-oldsite-banner` e as chaves `vip_old_*` do
LANG_DICT. A guarda do smoke virou NEGATIVA (nenhum resquício pode voltar).
A ponte de estatísticas do server.js (v238) é outra coisa e continua.

**Entrou** (posições vêm da PESQUISA de 09/10 — regra 1 da casa — e não
do lugar onde o banner estava):
- Home: card `.insta-card` (`#home-insta`) ABAIXO das ações principais
  (automático/manual/planos) E dos avisos de conta (próximo passo do
  onboarding, pedido em análise), antes dos STATS — nunca acima do
  automático: o topo do painel é o pixel mais caro do app e pertence à
  prioridade nº1. O ✕ (irmão do
  `<a>`, nunca filho — link dentro de link é inválido) só ENCOLHE pra 1
  linha (`.insta-min`, chave versionada `h2b_insta_min_v1` no aparelho,
  `instaDismiss`); clicar em Seguir também encolhe (`instaFollow`, que
  também rastreia via `trackFollow`+`gaEvent`). Textos via LANG_DICT
  `insta_*` nas 3 línguas.
- Landing: NUNCA faixa acima do hero (as 3 pesquisas convergiram: rouba a
  1ª dobra e compete com o cadastro). O perfil oficial entrou em 1º no
  bloco social do hero (selo "Oficial", avatar = ícone do site) e ganhou a
  seção de fechamento `.ln-insta-section` (card grande + 3 fotos do
  PRÓPRIO site, lazy) DEPOIS do último CTA e ANTES do bloco de
  transparência do Google; botão oficial no rodapé; o convite opcional
  (#social-invite) aponta pro perfil oficial. Instagram dos criadores
  continua intacto.
- Visual: gradiente oficial do Instagram ESTÁTICO sob o texto (amarelo/
  laranja só embaixo do avatar), véu + halo escuro atrás do bloco de
  texto — contraste branco×fundo ≥ 4,5:1 MEDIDO no Chromium (texto
  escondido, pior pixel), também no pior instante do brilho; efeito só
  por cima (brilho a cada 6s + 2 halos lentos), zerado por
  prefers-reduced-motion. Nunca embed/iframe de feed.

**Regras que ficam**: a família de classes `.ig-` é PROIBIDA pela allowlist
de CSS morto (v203-L21) — por isso o prefixo é `.insta-`/`.ln-insta-`; o
CSS inline do index.html está a ~2,5k do teto de 145k da guarda (próxima
tela nova precisa podar antes de somar). Prints da Home usados na
landing "Veja por dentro" re-fotografados (regra 17) e RENOMEADOS
(`landing-3-home-v963.jpg`, `landing-13-mobile-home-v963.jpg`): o /tut-img
tem cache de 7 dias — com o mesmo nome, quem já visitou veria o print com o
banner laranja por uma semana. Copy do destaque NUNCA promete conteúdo que
o perfil pode não ter ("vagas novas" saiu — fica "novidades e dicas").
3 checks estruturais `📸 v963` no smoke. sw v172.

## v964 — Gmail desconectado/caído: botão grande em 4 lugares + queda confirmada pelo Google (dono, 10/10/2026)

**Caso real** (foto do cliente no WhatsApp): pagou o VIP, o modal de envio mostrou
"❌ Não foi possível enviar: Conecte seu Gmail pra enviar candidaturas (Automático ou
Manual → Conectar Gmail)" — sem nenhum botão — e ele "não achou onde conectar". Ordem do
dono: *"depois que a pessoa paga tem que ser fácil logar o gmail... se esse botão não
existir, crie, deixe maior"*.

**Causa raiz (2 falhas somadas)**: (1) o botão só existia em telas secundárias (Envio
Manual/Automático, Perfil); (2) pior: `gmailConnected` no `/api/status` é "tem
refresh_token" — quando o GOOGLE derruba a autorização (invalid_grant/revogada) e a
sessão (login por senha) não tem access_token, o servidor recusava o envio MAS o site
seguia achando o Gmail "conectado" e ESCONDIA todos os botões de conectar: beco sem saída.

**O que mudou**: `_ensureSendToken` (server.js) distingue (a) queda CONFIRMADA pelo
Google (`invalid_grant|expired or revoked|revoked|Sem refresh_token`) → marca `rtInvalid`
(a MESMA marca do robô automático, regra 13a3) e sobe `needsReconnect`; (b) erro de rede →
mensagem honesta ("conexão instável, seu Gmail continua conectado") e NUNCA marca nada
(13a3: PROIBIDO marcar queda por erro transitório). `/api/send` devolve 403
`{needsGmailConnect,gmailReconnect}`; `/api/status` ganhou `gmailNeedsReconnect`;
renovação bem-sucedida (`refreshToken`/`refreshTokenForUser`) LIMPA `rtInvalid` sozinha.
No front, `U.gmailConnected` só vale com a conexão viva e o convite aparece em 4 lugares
sem a pessoa procurar: botão FIXO no cabeçalho (`#hdr-gmail-btn`, some o nome do site em
celular estreito), card GRANDE na Início (`#home-gmail-gate`, acima do automático),
botão DENTRO do erro vermelho do modal de envio (`_gmailFalhouNoEnvio`) e na tela "Plano
liberado na hora" — mais o cartão "Minha conta" do Planos e os cartões de bloqueio do
Envio Manual/Automático (todos pela fonte única `_gmailCardHTML`/`gmailPrecisaConectar`).
Texto muda de "Plano ativo — falta conectar" (nunca conectou) pra "Seu Gmail desconectou —
reconecte" (caiu). Passo "4." no "O que acontece agora" do pedido. Textos `gm_*` nas 3
línguas. Fluxo do Google inalterado (continua passando pelo aviso obrigatório #gwm e pelo
e-mail cadastrado). Ganchos de teste (só com TEST_LOGIN_TOKEN): `semAccessToken` e
`rtInvalid` no /api/test/login; fake Google ganhou `tokenForcado`. 8 checks no smoke
(queda confirmada, rede NÃO marca, auto-cura, status, estruturais) + 12 no Chromium.
Guarda v172c do `/api/status` exige a sequência literal `gmailConnected,gmailEmail,
emailContato…` — por isso `gmailNeedsReconnect` vai ANTES de `gmailConnected`. sw v174.

## v965 — Recuperar conta por NOME DE USUÁRIO ou E-MAIL (dono, 10/10/2026)

**Caso real**: "usuários que perderam a senha e não estão conseguindo recuperar a conta —
verifique todo o sistema de recuperação, usando nome de usuário ou e-mail".

**Achados (auditoria de ponta a ponta, todos reproduzidos)**: (1) a recuperação só aceitava
E-MAIL — o front e o servidor exigiam "@" ("Informe o e-mail cadastrado"): quem só lembrava
o USUÁRIO nem começava; (2) a conta era achada por igualdade exata — o mesmo Gmail digitado
sem os pontos (joaosilva@ × joao.silva@, pro Google é o mesmo endereço) caía em "nenhuma
conta"; (3) o admin (🔑) só achava conta pela CHAVE (usuário) — o cliente manda o e-mail no
WhatsApp e `/api/admin/set-password` respondia 404; o painel de Usuários também só buscava
por nome/usuário (nem e-mail cadastrado nem telefone chegavam ao navegador); (4) os códigos
viviam SÓ na memória — deploy a cada commit (e o Render acordando) invalidava o código no
meio dos 5 minutos; (5) falha de envio e conta sem e-mail eram SILENCIOSAS (fire-and-forget
→ só um console.warn; a pessoa via "código enviado" pra sempre); (6) teto de 10 pedidos/h
por IP — rede móvel/CGNAT e Wi-Fi de alojamento dividem o MESMO IP e a 11ª pessoa levava
"Aguarde 1 hora"; (7) não havia caminho de suporte nas telas da recuperação.

**O que mudou**: resolvedor ÚNICO `_findUserByLogin` (server.js) — chave da conta (usuário,
ou Gmail das contas legadas), e-mail cadastrado e, por último, o mesmo Gmail sem pontos/
+sufixo (SÓ se bater em EXATAMENTE UMA conta; ambíguo = ninguém); `_identRecuperacao`
normaliza ("@Maria", maiúsculas, espaços colados) e recusa lixo (400). Usado por login,
pedir código, redefinir e o 🔑 do admin (que devolve `conta`). O código nasce amarrado ao
E-MAIL DE DESTINO (`_recoveryEmail`: emailContato, ou a própria chave nas contas legadas) —
usuário e e-mail da mesma conta dividem 1 código e 1 teto de envios (nunca dobra spam), e o
e-mail SEMPRE vai pro cadastrado, nunca pro digitado. Anti-enumeração intacta: resposta
genérica idêntica (com conta, sem conta, sem e-mail), piso de 400ms, cooldown uniforme por
identificador digitado, `simularSeAusente`; admin continua sem código. `mod-notif`: estado dos
códigos em `notif_codes.json` (hash HMAC COM a chave do servidor — nem o código nem sha256
puro vão pro disco; outra chave não valida), sobrevive a restart. Alertas na Central
(`_senhaAlerta`, throttle): conta de notificações desconectada, envio falhou, conta sem
e-mail pedindo recuperação (+ `authTimeline` da conta: `senha_sem_email`/
`senha_codigo_nao_enviado`). Limites por IP: 40/h pedir e 90/h redefinir — o teto POR E-MAIL
(60s entre envios, 3 a cada 15min) NÃO mudou. Front: campo "Nome de usuário ou e-mail"
(texto, sem exigir "@"), o "Esqueci minha senha" leva o que a pessoa já digitou no login,
as 2 telas trazem "Não consigo — falar com o suporte" (WhatsApp) e a mensagem de senha
errada aponta o caminho. Admin: `/api/admin/contabilidade` entrega `emailContato`/`telefone`/
`gmailCaiu`; o painel busca por nome, usuário, e-mail cadastrado e telefone (dígitos), mostra
o e-mail cadastrado sob o usuário e marca "Gmail caiu" (v964). Ganchos de teste (só com
TEST_LOGIN_TOKEN): `emailContato` e `semArroba` no /api/test/login. 12 checks no smoke +
Chromium (desktop/360px: pedir por usuário → código no e-mail cadastrado → nova senha → entra).
**Se ainda houver quem não receba o código em produção, olhe Admin → Notificações**: se a
conta de e-mail do site estiver desconectada/caída ninguém recebe nada (agora a Central
avisa). Contas de ANTES do e-mail (v172c sem emailContato) só o 🔑 destrava — o admin vê o
pedido por um selo "🔑 pediu senha nova (sem e-mail)" na lista de Usuários.

**v965b — achados da revisão adversarial (3 lentes) já corrigidos**: (1) o teto de envios (60s /
3 em 15min) agora vive num histórico POR DESTINO separado do código (`envHist`, persistido) —
cancelar (5 erros), usar ou expirar o código NÃO zera mais (antes dava pra bombardear a caixa
alternando "usuário"/"e-mail"/"Gmail sem pontos"/"+tag" e errando 5 vezes); (2) na finalidade
"senha" TODA falha é a MESMA frase, sem contagem de tentativas (o contador é por e-mail de
destino e mostrá-lo ligava dois identificadores à mesma conta) — o orçamento de 5 tentativas
continua, só ficou invisível; o cadastro mantém a mensagem detalhada; (3) `_findUserByLogin`
usa só chave PRÓPRIA do banco (`constructor`/`__proto__` não são contas); (4) `_identRecuperacao`
só recusa controle/`<>"\\`/tamanho (a lista estreita rejeitava e-mail legítimo de conta legada,
ex. o'brien@empresa.com, e regredia o login); (5) arquivo de códigos leva uma impressão digital
da chave do servidor — sem DATA_ENC_KEY (chave nova a cada boot) ele é descartado em vez de
queimar tentativas com hash que nunca valida; teto de 5000 entradas persistidas (pedidos anônimos
com identificador inventado criam entradas de mentira); (6) fallback "Gmail sem pontos" usa índice
em memória (30s), não varredura O(N) com regex por pedido anônimo; (7) o evento `senha_sem_email`
da linha do tempo tem throttle de 6h (pedido anônimo não evicta o diagnóstico de autenticação);
(8) /senha/redefinir ganhou piso de 250ms nas falhas; a mensagem genérica de "enviado" já explica
o descarte silencioso dentro de 60s ("o código anterior continua valendo"); o aviso de sucesso diz
o usuário (quem esqueceu o usuário descobre aqui).

**v965c — achados da 3ª lente (UX/produto/regras) corrigidos**: (1) a Central de eventos
(`pushGlobalEvent`/GLOBAL_EVENTS) é só memória e NENHUMA tela do admin a lê — então os
alertas `_senhaAlerta` ficam no log do servidor; o sinal que o dono VÊ é a pílula vermelha
"!" de Notificações, que agora também acende quando a conta de e-mail do site está
"conectada" mas o ÚLTIMO envio falhou (nas últimas 24h, `_notifPrecisaAtencao`) — antes só
acendia desconectada; o que a conta específica sofreu fica gravado na linha do tempo da conta
(`authTimeline`: `senha_sem_email`, `senha_codigo_nao_enviado` — SÓ na API/`financeiro-usuario`; nenhuma
tela do admin deste repo renderiza a timeline), e o pedido de uma conta SEM e-mail aparece como selo
"🔑 pediu senha nova (sem e-mail)" na lista de Usuários (14 dias); (2) a busca do painel acha telefone com ou sem
DDI 55 e Gmail com pontos/+tag/googlemail (forma normalizada); (3) o CADASTRO e o BANIMENTO
passaram a usar a mesma identidade de Gmail do login (`_gmailJaTemConta` nas 3 travas de
unicidade, `_emailBanido`): `joao.silva+x@gmail.com`/`joaosilva@googlemail.com` não criam mais
2ª conta (conta única, regra 13v) nem furam o banimento, e a recuperação deixa de ficar
ambígua; o índice é invalidado a cada conta nova; (4) o 409 "já existe conta com esse e-mail"
do cadastro deixou de ser beco sem saída: traz "Recuperar meu acesso" e "Entrar com este
e-mail"; (5) `.ag-link` ("Esqueci minha senha", "Enviar de novo") com alvo de toque de 44px;
(6) a mensagem genérica de "enviado" cobre o descarte silencioso pelo teto de 15min ("use o
código mais recente ou aguarde alguns minutos"); (7) o texto da aba Notificações do admin
explica o fluxo real (usuário OU e-mail; sem acesso ao e-mail → WhatsApp → 🔑 define senha
PROVISÓRIA). Não feito de propósito: marcar a senha do 🔑 como "trocar no 1º acesso" (fluxo
novo, fora do pedido). sw v178.

**v965d — bug real pego pelo teste (classe 13j, de novo)**: o índice de Gmail normalizado guardava o
OBJETO do usuário; `setUser` troca o objeto a cada gravação (`DB_USERS[e]={...velho,...novo}`),
então a referência ficava velha por até 30s — o login pelo Gmail "sem pontos" logo depois de
redefinir a senha caía em "conta sem senha" (o objeto antigo não tinha o `passwordHash`).
Agora o índice guarda só a CHAVE da conta e o lookup relê `DB_USERS[chave]`. Regra: índice/cache
guarda chave, nunca objeto de usuário.

## v966 — Card do Gmail de envio dentro do Perfil, pra todos (dono, 10/10/2026)

Cliente que pagou o manual não achava onde conectar o Gmail (no Perfil o botão só existia na
área de admin). `#pf-gmail-card` (logo abaixo do topo do Perfil), desenhado por
`renderProfileGmailCard()` (chamado de `loadProfile()` e de `updateGmailPrompts()`): plano ativo
→ botão clicável (`connectGmailForSending('profile')`); SEM plano → o botão aparece apagado e o
toque só mostra "Somente conecte seu Gmail com um plano ativo." e leva a Planos (guarda também
dentro de `connectGmailForSending`); conectado → selo verde com o Gmail; caiu → Reconectar.
**Regra do dono, inegociável: ninguém autentica o Gmail antes de pagar** — o servidor continua
recusando em `/oauth/connect-send` sem dias VIP. i18n `pfg_*`. sw v180.

## v967 — Landing abre com Instagram + UM botão grande "Entrar ou criar conta" (dono, 10/10/2026)

Primeira dobra da landing (`.ln-top`, antes do hero): card do @h2bapply + botão grande no meio
que abre `openAuthGate('choice')` (escolha entre entrar e criar conta). Hero e botões antigos
continuam logo abaixo. A guarda ♿ v299 (landmarks) passou a esperar o bloco `.ln-top` dentro do
`<main>`, antes do `.ln-hero`. sw v181.

## v968 — Planilha H-2A: janela rolante de 5.000 vagas, automática (dono, 10/10/2026)

Ordem do dono (áudio/texto): "a planilha do H2A sempre tem que estar alimentada, pelo menos 2x
no mês, sozinha... sempre 5 mil vagas, tirar as mais velhas e colocar as mais recentes... se
dessas 5 mil, 4.500 já estão na planilha, ignore; se 500 são novas, tira 500 velhas e põe 500
novas... card com a data da atualização... no 1º deploy já faz a busca, sem eu clicar".
**Exceção EXPRESSA e NOVA ao v217/v282, SÓ pra planilha H-2A** (os outros robôs continuam
manuais; `iniciarAgendadores()` segue sem timer — o agendador novo é `iniciarAgendadorH2a()`,
função própria).

- **Motor** (`runH2aNovasCycle`, mod-planilhas.js — o antigo "Vagas novas H-2A" reestruturado,
  mesma rota `/api/admin/sheet/h2a-novas-run`): baixa os feeds do Seasonal Jobs (os MESMOS
  ZIPs do Download de Dados do site oficial, via `baixarFeedComFallback`), cobrindo desde a última
  rodada (+21 dias de folga) ou até 126 dias pra ENCHER (1ª vez / abaixo de 95% do teto); compara
  por ETA case number — quem já está na planilha é IGNORADO (só atualiza status/datas); entra só
  o que é novo, H-2A, com e-mail, não-encerrado e não-morto; sai o inativo/encerrado (trava
  anti-catástrofe de 50% mantida) e, passando do teto (`H2A_JANELA_MAX`, 5000), saem as MAIS
  ANTIGAS: ordem de despejo = inativa/encerrada → **data de protocolo** (o case number
  `H-300-YYDDD-NNNNNN` carrega ano+dia do ano: `dataDoCaso()`, vale até pras linhas antigas que
  nunca tiveram campo de data) → início da temporada. Nunca esvazia: só tira pra dar lugar.
  `mesclarJanelaH2a` é PURA (testada). Merge **IN PLACE** (o robô de Enriquecimento segura a
  referência do array por horas e regrava ele inteiro — trocar o array o faria sobrescrever a
  planilha nova com a velha). Gravação conferida (`_saveEnrichedSheet` agora devolve true/false;
  falha de disco = erro + retry, nunca "ok por 14 dias"). Depois da rodada dispara
  `autoEnrichCycle()` (descrição/telefone/endereço de cada vaga nova; só em produção).
- **Agendamento**: `iniciarAgendadorH2a()` (ligado em server.js logo após `iniciarAgendadores()`):
  sem estado → roda ~90s depois do boot ("primeira-vez"); depois a cada `H2A_INTERVALO_DIAS`
  (14) — estado persistido em `DATA/h2a_rolling.json` (sobrevive a deploy; o deploy a cada commit
  NÃO dispara busca nova). Relógio de 3h só confere "venceu?". Falha: planilha intacta, re-tenta em
  1h (até 3x), push aos admins UMA vez por sequência de falhas (`falhasSeguidas===3`). Rodada
  PARCIAL (só parte dos feeds respondeu enquanto a planilha ainda não encheu) volta em 6h, máx 3x
  seguidas. Exclusão mútua com `runDolColeta`/planilhas do mês (nunca 2 downloads gigantes juntos —
  OOM é a dor nº1). Desligado no `npm test` (disparo só por rota; `cap` só vale no teste).
- **Card pro usuário**: `/api/sheets-list` devolve `h2aInfo` na linha da H-2A; `renderH2aUpdCard()`
  mostra "🌾 Planilha H-2A atualizada em DD/MM/AAAA · +N novas · vaga mais recente protocolada em …
  · próxima atualização …" só na aba H-2A (e "atualizada DD/MM" no botão do Automático). i18n `h2u_*`.
  Painel admin: card do robô com a próxima automática e o botão "Atualizar H-2A agora".
- **Limite honesto**: o sandbox NÃO alcança o DOL — a esteira inteira foi provada com o feed falso
  (as mesmas rotas/arquivos do feed real, já em produção desde o v174). Se o feed real vier com
  menos de 5.000 vagas válidas, a planilha fica com o que existe (nunca enche com lixo).
- Revisão adversarial (4 lentes + céticos) em cima da 1ª versão achou e corrigiu ANTES do deploy:
  vaga já encerrada entrando como candidata; array trocado por baixo do Enriquecimento (alta);
  falha parcial de feeds adiando 14 dias; push de falha em loop; coleta concorrente; falha de disco
  engolida; card afirmando "preparando" antes de a lista carregar.

## 🎨 v969 — ORDEM PERMANENTE DE DESIGN (dono, 12/10/2026 — "aprenda e guarde na memória pra sempre")

O dono mandou a transcrição do vídeo "5 ferramentas de design do Claude Code" e ordenou
implementar tudo. As 5 viraram regra DESTE repo — manual completo em
**`docs/DESIGN_GUIDELINES.md`** (ler antes de QUALQUER mudança visual):

1. **Taste (bom gosto)**: régua de premium do §1 — 1 ação principal por tela, hierarquia
   tipográfica, espaço em branco, cor com papel (azul=ação, verde=sucesso, âmbar=atenção,
   vermelho=erro, roxo=marca), NO MÁXIMO 1 gradiente por tela ("degradê roxo com cards
   arredondados" em série é o clichê proibido), mobile 360px primeiro, claro E escuro.
2. **Auditoria (web design guidelines)**: checklist do §2 rodado antes de dar entrega visual
   por pronta (ação principal óbvia, 360px sem overflow, toque ≥44px, AA 4.5:1, escuro ok,
   estados vazio/erro/carregando, i18n 6f, esc(), sw 6c, saldo de divs 6d).
3. **Design system (awesome design)**: §3 é a fonte única — tokens do `:root` (cores,
   `--r/--rl/--rxl`, sombras), escala tipográfica DM Sans, escala de espaçamento
   4/6/8/10/12/14/16/20/24/32 e componentes canônicos (.btn/.alert/.jcard/.stab/card padrão).
   PROIBIDO hex solto ou raio/espaçamento "mágico" em componente novo.
4. **Imagem → código**: print do dono = ler a imagem, extrair a ESTRUTURA e reconstruir com
   NOSSOS tokens (§4) — nunca colar estilo alheio cru nem copiar marca de terceiro.
5. **Playwright (auto-revisão)**: entrega que muda tela TERMINA com o Claude abrindo a tela
   no Chromium (script no scratchpad, padrão insta-check/), fotografando 1280+360px e
   conferindo por medida o que afirmou (§5). O print é prova; produção quem confirma é o dono.

## 💼 v970 — Painel de DINHEIRO (Fase 1 da "lista de 100 coisas do admin", dono 15/10/2026)

Dono: "hoje eu não consigo saber nada sobre os usuários, nem ver os comprovantes e nem saber sobre
pagamento para mim e para o Diego, que é 50/50". Inventário real (6 leitores) achou o padrão:
~83 rotas /api/admin/* no servidor e só 5 telas — acerto, livro-caixa, DRE, pagantes e conferência
existiam prontos no servidor sem NENHUM botão. Esta fase liga as telas de dinheiro.

**Regra da casa (ordem do dono, 15/10/2026): "só quem recebe pagamentos é o Diego, depois ele
repassa pra mim."** → `DB_ADMIN_SETTINGS.recebedorPadrao = "diego"` (rota POST
/api/admin/socios/recebedor; '' desliga). `_finDonoDe` passou a atribuir entrada sem dono marcado
ao recebedor padrão (modo "padrao") ANTES da trilha de quem aprovou — Andrio aprovando um PIX que
caiu na conta do Diego creditava o Andrio em silêncio. Aprovação de pedido e add_pagamento
carimbam `recebidoPor` + `recebidoPorPadrao:true` (auditável). Gasto "empresa" sai da conta do
recebedor padrão (é onde o dinheiro da empresa está) — por isso o "deve repassar" de um ESPELHA
o "tem a receber" do outro (antes a diferença era exatamente os gastos da empresa). Com o padrão
desligado, tudo volta ao comportamento antigo (sem dono / só do lucro).

**Telas novas no admin.html** (seção DINHEIRO da sidebar; carregam ao abrir, nunca no boot):
Visão do Dono (hoje/7d/30d/total, gastos e líquido 30d, R$ na mesa, vencendo 7d, card do acerto)
· Livro-caixa (entradas/gastos/repasses com busca, período, anulados; editar com motivo, ANULAR
entrada = `anular_pagamento` → `_anularNoCaixa` com par de AJUSTE −, excluir gasto/repasse com
motivo, anexar comprovante depois, trilha "quem mexeu no caixa" via get_alteracoes; gasto aceita
Empresa/USD/recorrente — a rota rica add_gasto já sabia) · Sócios 50/50 (cards Diego/Andrio com a
conta aberta, fórmula, recebedor padrão, split, entradas sem dono com atribuição em 1 clique,
registrar repasse com comprovante) · Pagantes (/api/admin/pagantes) · Conferência
(/api/admin/conferencia + divergências nomeadas + CSV filtrado) · DRE & Fechamento (executivo,
mês a mês, fechar mês, fechar antigos, 3 CSVs). **Visualizador de comprovante DENTRO do painel**
(`verAnexo(tipo,id)`: pedido/gasto/pagamento/repasse, zoom, download, leitura da IA no rodapé) —
`verComprovante` virou atalho; o pop-up morreu. `pedirMotivo()` substitui prompt().
Fases seguintes (tarefas): F2 comprovantes/pedidos · F3 usuários/ficha · F4 operação (sem
alertas). Segurança e alertas ficam pra depois POR ORDEM do dono.

## 🧾 v971 — Pedidos & comprovantes (Fase 2 da lista de 100 do admin, 15/10/2026)

A lista de Pedidos passou a dizer o que antes só aparecia ao clicar Aprovar: `/api/pedidos`
(admin) carrega `comprovanteRepetido` (mesmo arquivo OU mesma transação PIX em outro pedido não
cancelado — de qualquer usuário — apontando o outro pedido) e `provisorioExpiraEm`
(autoAtivadoEm + AUTO_ATIVA_DIAS); a tela mostra selos de repetido (clicável → o outro pedido),
"trocou o comprovante" (comprovanteReenviadoEm), provisório com "há Xh · vence em Y" (vermelho
se venceu) e o RECEBEDOR lido pela IA (diz se o PIX caiu na conta certa). Filtros de período,
plano e "só com alerta"; contador com R$; paginação de 60 em 60 ("Mostrar mais"); cancelar usa
`pedirMotivo()` (o prompt() do navegador morreu). **Registrar pagamento feito por fora**
(modal-regularizar → POST /api/pedido com userEmail/pagoEm/valorTotal + aprovação): admin agora
grava o valor REAL pago (fora da tabela, carimbado na auditoria) — antes a tabela vencia em
silêncio. Usuário comum continua preso à tabela. 3 checks.

## 👤 v972 — Usuários & ficha (Fase 3 da lista de 100 do admin, 15/10/2026)

`/api/admin/contabilidade` devolve por usuário: `createdAt`, `lastSeenAt`, `country/city`, `origem`
(vip.source), `totalPago`/`pagamentosN`/`ultimoPagamento` (R$ do livro-caixa, valor efetivo,
anulado fora) e `envHoje`/`envTotal`. Tabela de Usuários: colunas cadastro/último acesso (pagante
sumido há 7+ dias ganha ⚠️), plano+origem, dias (pago/cortesia), R$ pago, envios, Gmail/robô,
WhatsApp clicável, país/cidade; filtro por grupo (já pagaram, ativos, vencendo 3d, vencidos,
sumidos, Gmail caiu, sem Gmail, robô parado, suspeita, cortesia, novos 7d, admins), ordenação
(dias, cadastro, acesso, pago, envios, nome), paginação de 100 com contador. Ficha
(`renderDetalheUsuario`, modal de 900px): o que o servidor já devolvia e a tela descartava —
limites efetivos + carimbo, origem/ativado por/código, R$ pagos históricos, vencimentos, último
envio, Gmail (conectado/caiu/nunca, último consentimento, extras com estado), presentes
(giftHistory), linha do tempo de autenticação, e TODAS as listas com "ver todos" (nada mais
cortado em 8). Botões: 🎁 Dar dias grátis (modal → /api/admin/vip/gift-days com motivo) e 📨
Envios & logs (carrega /api/admin/user-detail sob demanda: PDFs no disco, perfis de vaga,
últimos 100 envios, logs com erros em vermelho). 2 checks.

## 🛠️ v973 — Robôs & Envios (Fase 4 da lista de 100 do admin, 15/10/2026 — SEM alertas)

Aba nova na sidebar, seção **Operação** → "Robôs & Envios" (`view-operacao`). Fonte única
`GET /api/admin/live` (já existia com TUDO: online, sessões, robôs ligados/com fila, no limite
do dia, travados, envios hoje/total, fila total, uptime/RAM/disco, e por usuário: status do robô,
`diag {status,reason,action}` com o MOTIVO e a AÇÃO, fila/original/dias de fila, envios
manual/auto de hoje × limites, falhas/duplicados/pulados nas 24h, último/próximo envio, timer
vivo, token/PDF/reinícios/erros, `globalEvents`). A tela só mostra e aciona: 8 cards, lista
com busca, filtros (com problema / rodando / aguardando limite-Google / online / com falhas /
plano com automático e robô DESLIGADO / todos), paginação de 100, "atualizar a cada 30s"
(interval desarmado ao sair da aba — `_opStop`), eventos dos robôs (40 mais recentes) e os
botões das rotas que já existiam: Reiniciar (`force-restart`), Parar (`force-stop`, com aviso
de que o sistema NÃO avisa o usuário), Corrigir (`fix-auto {email}` → laudo no modal),
Corrigir todos (`fix-auto {}`) e Reiniciar travados (`restart-all-stalled`, que pula espera
legítima). `OP_STATUS` traduz cada status interno pra PT (waiting_limit = "Limite do dia
atingido", waiting_rate_limit = "Google pediu pausa", paused_oauth_expired = "Pausado: Gmail
desconectou"…); "timer morto" NUNCA é mostrado durante `sending` (o timer some de propósito
enquanto o envio está em voo). O painel "Robôs parados de quem paga" (vigia/sentinela) mudou de
Usuários pra cá — é a tela-mãe dele (regra 14). Pill vermelha na sidebar = nº de robôs com
problema de verdade (travado/sem token/sem PDF/nunca enviou — espera de limite não conta,
lição KB-001/v19-FIX). **Nenhum alerta/push/e-mail sai desta tela** — ordem expressa do dono
("alertas ainda não mexa com isso"); a guarda estrutural do smoke prova a ausência. 3 checks.

## 🛠️ v974 — Backups & Saúde (Fase 5 da lista de 100 do admin, 15/10/2026 — SEM alertas)

Aba nova na seção Sistema → "Backups & Saúde" (`view-sistema`). **Achado desta fase (classe
de bug real)**: o backup diário (`criarBackupCompleto`, desde o v11) copia só os `.json` + cvs/
+ comprovantes/, mas o boot lê do **SQLite primeiro** (`storageLoad`: a linha do banco vence; o
JSON só é importado quando a coleção NÃO existe no SQLite) — copiar o `.json` do backup de volta
pra pasta NÃO restaura nada. Por isso a restauração (`POST /api/admin/backup/restaurar
{name,confirmar}`) grava cada coleção pelo `storagePersist` (SQLite + espelho JSON), nesta
ordem inegociável: (1) backup de segurança do estado atual (aborta se falhar), (2)
`congelarGravacoes` (v191 — nenhum debounce/sessão cai por cima do que voltou), (3)
storagePersist de cada `.json` do backup (sessions.json e crash_log.json ficam de fora — login
nunca sobrevive a deploy de propósito, KB-078), (4) cvs/ e comprovantes/ em MERGE (volta o que
estava, não apaga o mais novo), (5) trilha `backup_restaurado` direto no disco + `process.exit(0)`
em 1,5s (o Render sobe de novo lendo o SQLite restaurado). `dryRun:true` devolve o PLANO (coleção
× bytes no backup × bytes hoje + pastas) sem tocar em nada — é o que o botão "O que voltaria"
e o modal de confirmação mostram; confirmar = digitar o nome exato do backup (400 se diferente,
400 nome fora do padrão/traversal, 404 inexistente, 409 se já há restauração em andamento).
`GET /api/admin/backups` lista nome/data/arquivos/MB/coleções + retenção + disco livre + modo do
banco (`storageInfo`) + `congelado`; `POST /api/admin/backup/criar` = backup manual com trilha.
**Crashes sobrevivem ao reinício**: `pushGlobalEvent` de nível `error` grava `DB_CRASHES`
(cap 200, `crash_log.json`, persist SÍNCRONO — o processo pode morrer logo depois) e
`/api/admin/crashes` devolve `crashes` + `bootAt`. Painel: cards (último backup, guardados,
disco livre, erros graves), lista com "O que voltaria"/"Restaurar", erros graves e "Resumo de
ontem" (rota `resumo-diario-run` que existia sem botão). O smoke prova listar/criar/dry-run/
validações e que nenhum caminho de erro mexe no disco; a restauração REAL foi ensaiada à mão
num servidor local (drill: usuário alterado → restaurar → reinício → dado antigo de volta) — a
suíte não pode rodá-la porque o processo encerra. **Nenhum alerta sai desta tela** (ordem do
dono). 3 checks.

## 📈 v975 — Renovações, MRR & churn + guarda "toda rota tem tela" (Fase 6, 15/10/2026)

`/api/admin/pagantes` ganhou `renovacoes` e `churn` (itens 9 e 10 da lista de 100), sempre
com `formula` declarada. Valor esperado de cada renovação = preço de tabela (`PLANO_PRECO_TAB`,
fonte única 13c) do plano no PERÍODO que a pessoa já tem (`vip.days`, senão 30) — nunca 30d
cego; plano fora da tabela entra com 0 e `foraTabela:true` (apontado na tela com "?"). MRR =
soma dos planos ativos × 30 ÷ dias do período. Churn = pagante com plano vencido há 1–60 dias
SEM pagamento posterior ao vencimento (quem pagou depois de vencer é renovação em
processamento, não churn); `taxa30d` = vencidos 30d ÷ (ativos + vencidos 30d). Aba Pagantes:
3 cards (renovações 30d em R$, MRR, perderam o plano) + 2 listas com WhatsApp (renovações
previstas / venceram e não renovaram), 40 por lista. **Guarda do item 100** no smoke: toda
rota `GET /api/admin/*` do server.js precisa ser consumida por admin.html/app.js/index.html
ou estar na lista de exceções documentada (20 rotas em 15/10/2026, cada uma com o motivo —
bloco J de segurança adiado pelo dono, rotas consumidas só pela suíte, links diretos,
superadas por fonte única). A lista SÓ PODE DIMINUIR: exceção que ganhou tela ou foi removida
tem que sair da lista (o check acusa exceção obsoleta). Foi assim que ~50 rotas ficaram anos
sem botão — nunca mais. 3 checks.

## 🧾 v976 — PIX antigo, quanto pagou a cada sócio, gráfico do DRE (Fase 7, 15/10/2026)

Itens 57, 79 e 40 da lista de 100. (57) `_parseDataLida` (server.js) lê a data que o OCR
devolve como texto livre (DD/MM/AAAA, AAAA-MM-DD, DD/MM/AA; ano fora de 2020–2100 = null —
nunca chuta); `/api/pedidos` admin carrega `comprovanteAntigoDias` (≥3 dias entre a data
lida e `createdAt`, senão null) + `comprovanteDataLida`; a lista de Pedidos mostra o selo
vermelho "comprovante de N dias ANTES do pedido" e o filtro "só com alerta" inclui o sinal.
É SINAL, nunca bloqueio — o humano confere o extrato. Gancho de teste ganhou o 4º grupo:
`TESTE_COMPROVANTE:<valor>[:<tx>[:<pagador>[:<DD/MM/AAAA>]]]`. (79) `/api/admin/financeiro-
usuario/:email` devolve `porRecebedor {diego, andrio, semDono, n}` pela MESMA régua do
acerto (`_finValorEfetivo` + `_finDonoDe`, anulado/ajuste fora) — a ficha mostra "ao Diego
R$ · ao Andrio R$". (40) aba DRE ganhou "Evolução" — SVG puro de 12 meses (receita verde,
gastos vermelho, resultado azul / prejuízo âmbar, rótulo em k, tooltip com o valor) montado
SÓ dos números do `/api/admin/dre` — a tela não calcula nada (13n). 3 checks.

## 🧭 v977 — Menu do admin enxuto: 14 → 9 botões (dono, 15/10/2026 — "ficou muitas abas, resuma tudo que puder, quero o mais importante")

Aplicação da regra 14 ("antes de criar aba nova, perguntar: isso merece menu ou mora dentro de
algo?") — as fases v970–v976 tinham criado uma aba por assunto. Agora o menu tem 9 botões:
**Dinheiro** (Visão do Dono · Caixa & Sócios · Pagantes), **Clientes** (Usuários · Pedidos
Pendentes), **Sistema** (Operação · Planilhas de vagas · Avaliações · Auditoria). As telas
parentes viraram SUB-ABAS dentro da tela-mãe: Caixa & Sócios = Livro-caixa | Sócios 50/50 |
Conferência | DRE & Fechamento; Operação = Robôs & Envios | Backups & Saúde | Notificações.
Cada filha continua sendo uma `view-X` própria (mesmos ids, mesmos carregadores,
`switchTab('socios')` continua funcionando de qualquer lugar) — só o MENU encolheu: o botão do
pai fica aceso (`PAI_ABA`) e `_renderSubtabs` desenha a barra no topo da view (`SUBABAS`). O
vigia de robôs parados fica em Operação; o pill vermelho de "e-mail do sistema precisa de
atenção" (`pill-notif`) e o de robôs com problema (`pill-operacao`) ficam no botão Operação.
"Planilhas & Robôs" virou "Planilhas de vagas" (a palavra Robôs aparecia em 2 menus). **Guarda
permanente no smoke**: o menu nunca passa de 10 botões e NENHUMA view fica órfã (sem botão nem
sub-aba) — tela nova entra como sub-aba da mãe ou justifica o botão. 1 check.

## 🔎 v978 — SEO: a home passa a falar "H-2B", "H2B Apply" e linka tudo (dono, 15/10/2026 — "hoje quando pesquiso h2b ou h2b apply no Google nosso site não aparece")

Auditoria de 7 lentes independentes (rastreio, renderização, on-page, velocidade, SERP real,
dono/domínio, conteúdo) + síntese + verificação adversarial das correções. **Conclusões
honestas, valem pra sempre**: (1) tecnicamente NADA bloqueia o Googlebot (103 URLs amostradas
dão 200, canonical correto, sem noindex, sem rate limit por UA) — o problema é DESCOBERTA e
RELEVÂNCIA; (2) ninguém consegue olhar o Google daqui (proxy 403), então "está indexado?" só o
Search Console responde — passo do DONO; (3) "h2b" sozinho é de dol.gov/uscis.gov (não é
alvo realista); alvo real = marca ("h2bapply"/"h2b apply") + cauda em português ("h2b é
golpe", "quanto ganha h2b", "vagas h2b texas"); (4) o domínio só aponta pra este servidor
desde 19-20/09/2026 — é novo. **O que o v978 muda**: H1 da home "Vagas H-2B e H-2A nos Estados
Unidos" (antes "Trabalhe nos Estados Unidos", sem palavra-chave), kicker VISÍVEL "H2BApply (H2B
Apply) — vagas H-2B e H-2A para brasileiros" (a grafia com espaço não existia em lugar nenhum;
NUNCA esconder texto — o Google pune), 2 H2 com H-2B/H-2A, JSON-LD `WebSite` (alternateName
"H2B Apply") e `Organization` (sameAs só o Instagram oficial — nunca perfis pessoais, nunca
aggregateRating próprio) como blocos SEPARADOS: o `id="ld-software-app"` fica intacto porque o
app.js injeta as avaliações nele; seção "Tudo sobre H-2B e H-2A, em português" (`#guias-h2b`)
com links `<a href>` REAIS pros 6 guias + 6 estados + /como-usar, e 3 links novos no rodapé —
do HTML estático a home alcançava só ~13 URLs (guias de custo/empresas eram ilhas, estados
só por JS); robots.txt libera SÓ `/api/public-wage-stats` (a página "quanto ganha" monta as
tabelas por esse fetch — bloqueado, o Google via "Carregando…"); `/aprenda-conteudo` e
`/tutorial-conteudo` (fragmentos sem título/canonical) saem com `X-Robots-Tag: noindex`.
**Regra**: link novo na home/rodapé só pra URL que responde 200 (a guarda faz BFS estático e
falha com link quebrado). 3 checks. sw bump. Próximos passos do plano (v979+): páginas de vaga
honestas + sitemap em índice, hub /vagas-h2b, SSR de /quanto-ganha-h2b, performance.

## 🔎 v979 — SEO: páginas de vaga HONESTAS + sitemap em índice (15/10/2026, continuação do v978)

A auditoria achou que as 18.590 páginas `/vaga/<caso>` (99,6% do sitemap) eram finas, quase
idênticas e **afirmavam o que o dado não sustenta**: "certificada pelo DOL" pra caso ainda em
análise (2.625 linhas `Pending Processing`) e pra toda a H-2A (que nem tem status na
planilha); `datePosted` = data do deploy em 100% (mtime do arquivo da planilha — falsa
frescura, risco na política de vagas do Google); `Candidate-se grátis` quando só o cadastro é
grátis (envio = plano). **Regras novas (valem pra sempre)**: (1) a palavra "certificada" só
nasce em `_vagaFraseDol` quando `st` contém Certified — em análise = "em análise... sem
certificação", H-2A sem status = "registrada no DOL"; (2) `datePosted` = data de PROTOCOLO
derivada do próprio número do caso (`_vagaDataProtocolo`: `H-400-AADDD-N` = ano 20AA + dia
juliano DDD), exibida na página como "protocolado em DD/MM/AAAA"; (3) **UMA régua**
`_vagaIndexavel(r)` decide o meta robots da página E a entrada no sitemap: viva + com cargo +
não pendente + conteúdo próprio (descrição ≥80 chars OU data de fim de contrato) — hoje ~4.500
H-2A; as ~14 mil restantes (H-2B jan2026/jul2025 sem descrição nem datas, pendentes, sem
cargo) continuam acessíveis ao usuário mas saem `noindex, follow` e fora do sitemap (camada 1;
a camada 2, se o Search Console pedir, é endurecer o critério — nunca afrouxar sem dado);
(4) JobPosting só quando dá pra sustentar tudo: indexável + data de protocolo + `validThrough`
futuro (sem validThrough a vaga nunca "expira" pro Google); (5) `<title>` único por página
(empregador entra no título, ≤~70 chars — 65% dividiam o mesmo); descrição que bateu no teto de
500 chars da fonte é cortada no último espaço com reticências (`_cortaTexto`); (6) cada página
linka o aviso oficial `seasonaljobs.dol.gov/jobs/<caso>` e o CTA diz "com um plano ativo, envie
pelo Gmail". **Sitemap**: `/sitemap.xml` (URL de entrada, que o dono pode já ter enviado) virou
ÍNDICE de `/sitemap-conteudo.xml` (fixas + estados + categorias, `<lastmod>` =
`SEO_CONTENT_LASTMOD`, constante que se SOBE ao editar as páginas — mtime não serve, o Render
zera no checkout) e `/sitemap-vagas.xml` (sem lastmod: não existe data de modificação real);
saem comprimidos (`_sendXmlCompressed`, application/xml; 3,3 MB → ~25 KB). 7 checks; os da v340
foram reescritos (fixtures com número de caso válido: 990001 indexável, 990002 hostil/XSS, 990003
quinzenal, 990004 em análise, 990005 H-2A) — o intento (escape, 404 de morta/vencida, rascunho
nunca público, quinzenal sem baseSalary) foi mantido.

## 🔎 v980 — SEO: hub /vagas-h2b, páginas de estado/área com dado real e "quanto ganha" renderizado no servidor (15/10/2026)

Continuação do v978/v979 (mesma auditoria de 7 lentes). **Problemas**: `/vagas-h2b` era um 302 (não
existia página-pai que distribuísse link pros ~70 estados/áreas); as páginas de estado/área tinham
~346 palavras, 64% de repetição entre si e nenhum caminho de link até as vagas; `/quanto-ganha-h2b`
chegava ao Google como "Carregando dados ao vivo…" (as tabelas só nasciam de um fetch). **O que
mudou**: (1) **hub `/vagas-h2b` (200)** = `renderHubPage`: tabela de TODOS os estados e áreas que têm
página (mesmo corte do sitemap, `MIN_JOBS_*=20`) + "como usar esta lista" + links dos guias; **invariante
guardada no smoke: os links do hub = exatamente as páginas `/vagas-h2b/*` do `sitemap-conteudo.xml`, e
todos respondem 200** (nunca link pra 404); (2) estado/área ganharam seções derivadas SÓ das planilhas
(`_seoAgrega`/`_seoBlocosDados`): split H-2B × H-2A, mediana × média, **10 empregadores** (por
trabalhadores `wk` pedidos — nunca por nº de linhas), cargos mais comuns, cidades (só H-2A — a H-2B não
informa cidade, a página diz isso), **até 20 vagas H-2A recentes com link pra `/vaga/<caso>` (só as
`_vagaIndexavel`)** — o caminho de LINK HTML que faltava até as páginas de vaga — e "Veja também"
(outros estados/áreas + hub); Tennessee foi de ~346 pra ~1.050 palavras; e-mail de empregador NUNCA
aparece; todo texto de planilha sai escapado; (3) texto honesto: nada de "vagas certificadas pelo DOL"
nem "calculados ao vivo" nas páginas agregadas (a H-2A nem tem status; são "vagas das planilhas do
DOL"); (4) estado/área inexistente ou abaixo do corte = **404 `noindex` com corpo útil** (links pro hub),
nunca mais 302; `/vagas-h2b/categoria` → 302 pro hub; (5) `_servirQuantoGanha`: o HTML sai com os
números (`st-avg/min/max/count`) e as tabelas (14 áreas, 12 estados, com links) JÁ renderizados; o fetch
do app continua como atualização; GA injetado como nas outras páginas; (6) CSS compartilhado em
`_SEO_CSS` (cópia exata do tema escuro; hub e 404 usam `_seoPaginaBase`); (7) o hub entra no
`sitemap-conteudo.xml` (prioridade 0.9), no rodapé das 4 páginas dinâmicas e no bloco de guias da home.
**Regra**: dado novo numa página SEO só se vier das planilhas (nunca inventar número, nunca afirmar
"certificada" sem status Certified). 8 checks. sw bump (index.html).

## 📚 v981 — Guia público /aprenda (missão SEO, 15/10/2026)

O guia verificado do app (`aprenda-conteudo.html`, que continua **noindex** — o app o carrega por
fetch) virou 8 páginas PÚBLICAS e indexáveis: `/aprenda` (visão geral), `/aprenda/h2b`, `/h2a`,
`/h2b-vs-h2a`, `/mito-ou-verdade`, `/checklist`, `/glossario`, `/fontes-oficiais`. **Fonte única**:
`_aprendaDados()` recorta cada `data-sub` do fragmento (contagem de `<div>` aninhado), limpa o que é
do app (`onclick`/`oninput`, progresso, cabeçalhos coloridos, busca) e abre os `<details>`; nada do texto
é copiado — editar o fragmento atualiza o app E o site. Quiz e Histórias ficam só no app (interativos).
CSS em `aprenda-publico.css` (subconjunto do CSS do app + cartão branco `.apr-wrap` sobre o tema escuro das
páginas SEO). Data "Conteúdo revisado em" é lida do comentário do próprio fragmento — nunca inventada;
ao revisar o conteúdo, atualize a data lá. Slug inexistente = 404 noindex com corpo útil (nunca 302).
No sitemap-conteudo, linkado na home (card em #guias-h2b), no hub /vagas-h2b e no rodapé das páginas SEO.
`_seoPaginaBase` ganhou `extraCss` e `ldExtra` (JSON-LD Article). 3 checks. sw v201.

## 🛡️ v982 — Correções da revisão adversarial do SEO (15/10/2026)

Revisão de 5 lentes (correção, SEO, segurança, testes, produto) sobre v978–v981, com verificadores
independentes tentando refutar cada achado; só entrou o que foi reproduzido. (1) **Salário "/h" errado**: a
lista "Vagas H-2A recentes" ignorava `wunit` (pastor de ovelhas "US$ 2.400,00/h"); agora a unidade vem da
planilha e `_vagaSalarioOk` (fonte única: lista, texto da vaga e JSON-LD) NÃO publica salário "por hora" >US$100 —
mensal mal-etiquetado na fonte, não inventamos unidade. (2) **URL malformada pendurava a conexão**
(`/vaga/%E0%A4%A`): uma guarda global antes das rotas devolve 400. (3) **Chaves da planilha saneadas**
(`_catKey`/`_stateSafe`) antes de virar href/title/JSON-LD. (4) **Cache**: `computeWageStats`, linhas horárias e
vagas abertas memoizados 10min com assinatura do tamanho das planilhas (`_seoMemo`) — o 404 e o hub deixaram de
recalcular ~16 mil linhas por requisição (pré-existente, mas agravado pelo hub). (5) `_seoVagasAbertas` só H-2A,
cidades só H-2A; breadcrumb das páginas de estado/área aponta pro hub; `_seoTitulo` com `\p{L}` e siglas
(LLC/INC); `_vagaDescLimpa` só corta descrição que bateu no teto de 500; GA_MEASUREMENT_ID injetado em TODA
página SEO (`sendHtmlCompressed` + 404s); "ao vivo/disponíveis agora/vagas abertas" saíram dos textos públicos
(a fonte são planilhas do DOL). **Decisões deixadas ao dono (não são bug)**: JobPosting das /vaga/ usa o fim do
contrato como `validThrough` (mediana 323 dias) e o envio exige plano — manter ou remover é escolha de risco;
~13% dos títulos de /vaga/ se repetem porque o MESMO empregador abre dezenas de casos (dado, não título);
"para brasileiros" no H1 do hub foi mantido (pesquisa de marca). 5 checks. Total da suíte: +9 desde o v980.

## 🧹 v983 — Fim dos curingas {vaga}/{empresa}… (ordem do dono, 15/10/2026)

Pedido do dono olhando o editor de perfil: o sistema oferecia botões `{vaga}`, `{empresa}`, `{nome}`, `{categoria}` (e
mais 5 no corpo) que viravam o dado da vaga em cada envio. Isso ajuda a pessoa a escrever e deixa visível, pra quem
recebe, que o e-mail é de robô. Removido de ponta a ponta: botões e "Variáveis:", preview "vaga exemplo", exemplo
"Application for {vaga} — {nome}" na ajuda (PT/EN/ES), placeholders "Ex.: …", `fill()` do cliente, `tplVars`/`fillTpl`
do servidor e a linha do tutorial que ensinava "curingas". As ajudas de "Título" e "Corpo" agora só explicam o que vai
em cada campo e dizem que o sistema usa exatamente o que a pessoa escrever.

**Dados existentes**: migração IDEMPOTENTE no boot (`_limparCuringasUsuarios`, depois do `_wipeCannedDefaults`):
`{vaga}`→`work`, qualquer outro curinga apagado, só nas linhas que tinham `{…}` (espaço duplo e indentação do resto são
do usuário). Cobre `settings.subject/body/followup*` e perfis (`subject`, `body`, `subjects[]`, `emailBodies[]`). Os
ORIGINAIS ficam em `DATA/curingas_originais_v983.json` (nunca sobrescreve o 1º original) pra desfazer à mão, e o log
`[curingas]` diz quantos textos de quantos usuários. A pessoa precisa reabrir o perfil e reescrever o que foi apagado
(`{nome}`, `{telefone}`… saem do texto). Front antigo em cache que ainda mande `{…}` é limpo na entrada: salvar perfil,
iniciar o automático e /api/send.

As 5 capturas de tela do editor (landing e tutorial) foram refeitas no Chromium sem os botões e ganharam `?v=983` na
URL (o servidor cacheia /tut-img por 7 dias). Achado de passagem: uma linha do app.js tinha um comentário no meio que
engolia o preenchimento de telefone e cidade nas configurações (corrigido). 4 checks + 2 fixtures. sw v203.

## 🧹 v984 — Correções da revisão independente do v983 (15/10/2026)

Revisão de 3 lentes (dados/envio, o que sobrou no site, regressão de UI) com verificadores céticos; entrou só o que foi
reproduzido. (1) **Lista com buraco**: item 100% curinga (ex.: assunto só `{nome}`) virava `""` e ficava no rodízio —
o automático sorteava o buraco, caía na trava "assunto em branco" e a vaga já tinha saído da fila (queimava vaga).
Agora a migração tira os vazios e os repetidos das listas (só quando algum item tinha `{…}`), `subject`/`body`
principais seguem o 1º item que sobrou, e o POOL de envio e o `/api/auto/start` só aceitam item que sobra depois de
`limpaCuringas` (`_txtUtil`). (2) **Originais**: `curingas_originais_v983.json` nunca mais sobrescreve o 1º original
(mescla por chave), grava atômico (tmp+rename) e, se o arquivo existir mas estiver corrompido, vai de lado em vez de ser
zerado; listas são guardadas INTEIRAS (`perfil[id].subjects`). (3) **Aviso ao usuário**: quem perdeu texto de verdade
(curinga que não é `{vaga}`, ou item que sumiu) ganha `curingasAviso` → `/api/status.curingasNotice` → toast 1x por
sessão até salvar o perfil (salvar apaga a flag); quem só teve `{vaga}`→`work` não recebe aviso. (4) **Imagens públicas**:
`/como-usar` (data-URI) e `landing-6-perfil-editor.jpg` ainda mostravam o editor antigo com botões/exemplo/preview —
refeitas no Chromium; as 7 versões aposentadas ficam barradas por IMPRESSÃO DIGITAL no smoke (qualquer volta das
imagens velhas quebra a suíte). **Sempre que mexer no editor de perfil, re-fotografe landing-6/7/8/16/17, t07-editor e a
1ª imagem do /como-usar.** As funções novas do boot são declarações (içadas): `const` depois do ponto onde o boot roda
dá TDZ. **Decisões mantidas**: `limpaCuringas` apaga qualquer `{algo}` (regra escrita do dono — não restringir a lista
fechada sem ordem); capturas com textos fictícios de uma usuária de exemplo continuam (é texto DA pessoa, não sugestão do
sistema). Visto de passagem e NÃO corrigido (fora do escopo): nome do remetente cai em "H2BApply" se a conta não tem
nome (`POST /api/settings` aceita `name` vazio). 6 checks + 2 fixtures. sw v204.

## ✂️ v985 — Editor de perfil só com PDF, título e corpo (dono, 15/10/2026)

Ordem do dono: "essas informações básicas, inglês e CNH, não precisa ter essas perguntas — é somente o título do e-mail,
o corpo do e-mail e o PDF, acabou! Nada mais". O editor (`#profile-editor-overlay`) agora tem só: ① Currículo & Cover
Letter (PDF), ② Título do e-mail, ③ Corpo do e-mail. Saíram: "① Informações Básicas" (seletor de ícone, "Seu inglês",
"Tenho CNH"), a caixa "⑤ Configuração / Proteções sempre ativas", o JS do seletor de ícone (`peSelectIcon`,
`peToggleIconPicker`), a leitura/gravação de `h2bProfile.englishLevel/hasDriverLicense` ao salvar, o CSS `.icon-opt`, 11
chaves de tradução órfãs (3 idiomas), e a linha do tutorial que mandava marcar o nível de inglês. Perfil existente
CONSERVA o ícone que já tinha (`_peIcon` só carrega, sem tela); os checkboxes escondidos (`pe-active`, `pe-favorite`,
`pe-allow-*`, `pe-rotate-*`, `pe-delay-random`) ficam porque o servidor ainda lê esses campos. As 7 capturas públicas
do editor foram refeitas de novo (versões v984 aposentadas por impressão digital, `?v=985`). **Consequência a saber**:
a nota 🎯 de encaixe (regra 13m) usa `englishLevel`, `hasDriverLicense`, `preferredArea` e experiência de
`h2bProfile`; nenhuma tela coleta mais esses dados (a de inglês/CNH era a última), então a nota fica neutra para conta
nova e usa o que já estava salvo nas antigas — o servidor segue lendo, nulo-seguro. O item 7 do tutorial ("Dados que
aumentam suas chances") já descrevia campos que não existem na tela e continua defasado. 2 checks. sw v206.

## 🎯 v986 — Fim da "conexão de vagas" (dono, 16/10/2026)

O dono respondeu "Nota 🎯 de encaixe" à pergunta do que sair: removido de ponta a ponta, incluindo tudo o que dependia
dela. **Servidor**: `computeJobMatchScore`, `_matchSignalFromRow/Job`, `buildMatchCtx`, `sort=match` (SORTS_VALIDOS),
`matchScore/matchWhy` na lista, `/api/jobs/pra-voce` (+ cache), `/api/radar`, `registrarVagasNovasNoRadar` (3 chamadas +
mod-planilhas) e o tratamento de `h2bProfile` em `/api/settings` (nenhuma tela coleta mais). `orderQueueSmart` e a contagem global de contatos por empregador também saíram: o dono disse "sempre que forem enviar é
aleatório ou eles escolhem" — a fila do automático (início e refill) é `shuffleArray`, sem nenhum ranking.
**Front**: botão/ordem "Melhor pra mim", botão 📡 Radar e o modal, prateleira da Home, selo "% de encaixe" no detalhe,
45 chaves de tradução (3 idiomas), `h2bProfile` em `U`. **Docs**: tutorial perdeu o item 7 (dados da nota 🎯) e o item 10
(Radar) e foi renumerado (18 passos, referências cruzadas ajustadas); como-usar perdeu as linhas do selo e da ordenação.
**Imagens**: refeitas no Chromium as que mostravam o que saiu (landing-1/4/5/14/15 e as duas de vagas do /como-usar), com
`?v=986`; as 7 versões anteriores entram na lista de impressões digitais barradas; 10 imagens `ob-*` sem nenhuma
referência foram apagadas e `t06-perfil` saiu junto com o item do tutorial. **Dados**: `u.h2bProfile` e `u.radar` de
usuários antigos ficam no banco (não apagamos dado de ninguém) — o export LGPD continua incluindo `h2bProfile`. Testes: ~25
checks da família match/radar/pra-voce/CNH removidos, 3 novos; `check-xss-guard` sem as entradas das telas removidas. Suíte: 1094 checks verdes. sw v208.

## 🌾 v987 — Robô da planilha H-2A (5.000) VISÍVEL e sem lugar pra falhar calado (dono, 16/10/2026)

Print do painel: "cliquei pra rodar e não aparece nenhum log; eu preciso de respostas". Auditoria independente (3 lentes + verificação
adversarial de cada achado) confirmou: o motor entrava/saía certo e NUNCA apagava a planilha inteira, mas a OBSERVABILIDADE era o
defeito. **Causas e correções** (`mod-planilhas.js`, `server.js`, `admin.html`):
(1) o log só ia pro anel global `botLog` (80 linhas visíveis, 1 linha por vaga do Enriquecimento enterrava tudo em segundos, zera a cada
deploy) → **log próprio em disco** (`h2a_rolling.json`: `log` 150 linhas + `historico` 20 rodadas, gravação atômica tmp+rename) com linha por
ARQUIVO ("N vagas no DOL → X novas · Y já estavam · Z descartadas · W encerradas") e painel novo "Planilha H-2A — acompanhamento ao vivo"
(fase, barra, log, últimas rodadas, "Por que não tem 5.000?"); (2) a rota esperava a rodada inteira e o proxy do Render (~100s) cortava →
clique manda `background:true`, responde **202** na hora, 409 (não 500) quando já roda; sem `background` segue síncrono (testes); (3) o
estado vivia em memória e o painel dizia "Última rodada: nunca" depois de TODO deploy → `h2aNovasBot` hidratado do disco, totais
persistidos; (4) feed mais recente VAZIO virava "sucesso", tirava as encerradas sem repor e travava 14 dias → vira **erro** (planilha
intacta); rodada sem nada novo com a planilha abaixo do teto volta em **24h** (até 3x), e arquivo parcial volta em 6h; (5) nova tentativa
após falha era só `setTimeout` (perdido no deploy) → `retryAt` **persistido** com recuo (1h/6h/24h) e relógio de **30min** (era 3h);
(6) rodada morta por deploy deixava zero rastro → marcador `rodando` + `h2aRecuperarInterrompida()` registra e refaz em ~1min;
(7) **"olhar mais fundo"**: planilha ainda abaixo do teto depois dos 7 arquivos (126 dias) segue pra trás até 14 arquivos (~250 dias),
parando quando o teto projetado fecha ou o DOL não tem o arquivo (extra que falha não conta como falha); (8) **cura única** do estado
preso de produção (4.549/5.000, nada novo, próxima em 14 dias → confere de novo no boot, carimbo `v987Curado`, 1 vez só). Regra: a
robô só ENCHE com vaga REAL do DOL com e-mail — nunca inventa; quando não chega a 5.000 o painel diz por quê. Achados rebaixados/refutados
pelo verificador (watchdog de download pendurado, RAM do ZIP, backoff do DOL) ficaram de fora de propósito. Testes novos no bloco v987 do
smoke (feed vazio, retryAt, 24h, log/histórico pós-"deploy", interrompida, atômico, extensão, cura única, rota 202, estrutural).
**Revisão independente em cima da 1ª versão (28 agentes) achou e eu corrigi antes do deploy**: `retryAt` virou PORTÃO em `h2aDevido` (antes
era só "OU": com a rodada agendada já vencida, cada deploy ignorava o recuo e rebaixava o DOL); clique MANUAL não gasta as 3 conferências
automáticas de 24h (`parciaisSeguidas` só conta rodada automática); arquivo EXTRA com erro 5xx/rede conta como falha (volta em 6h) e só
"o DOL não publicou" (fim do histórico) encerra a busca funda em silêncio; `encher` conta só as vagas VIVAS (as encerradas saem na mesma
rodada); o `setTimeout` de retry só dispara se o `retryAt` ainda for devido; painel: log com data, rolagem que não prende, barra que não
anda pra trás, toast só pra rodada recente, status que falha mantém o poll e avisa. Testes novos provam cada um (recuo 1/1/1/6/6/6/24h,
marcador no início, boot registrando interrompida, rename que falha deixa JSON íntegro, fixtures da cura, 409 do 2º clique). Suíte: 1128 checks verdes. sw v210.

## v-LR2 — Listas randomizadas: caixinha pra todos, painel minimizável, card da 1ª vez, lista antiga sem alarme (dono, 07/11/2026)

**Por que a caixinha "Já enviei" não aparecia**: `_lrCardRow`/`_lrDetailActs` só renderizavam pra `_isFreeApplier()` (conta SEM plano e NÃO admin). O dono estava logado como admin e não via nada. Agora a caixinha existe pra QUALQUER conta logada (`/api/free-sent` já aceitava qualquer sessão): no card (`_lrCardRow`, `if(!U)return ""`) e, pra quem tem plano/admin, no detalhe logo abaixo do "Candidatar-se" (`_lrDetailMarcar`). Marcar grava a linha `type:"gratis"` na aba Enviadas e a vaga some da lista de QUEM marcou; "Desmarcar todas" e o reset da aba Enviadas devolvem as vagas (nada mudou no servidor).

**Painel "Aplicando de graça?"** saiu de `#manual-send-gate` e virou `#lr-guia` (`renderLrGuia`, `lrGuiaToggle`), só pra grátis e admin. MINIMIZA (estado em localStorage `h2b_lr_guia_min_<user>`): minimizado vira 2 botões — "Envio automático · 💎 PLANO PAGO" (vai pra Planos) e "Nossa lista × SeasonalJobs" (abre o card ilustrado) — + setinha pra reabrir. Aberto, mostra os 3 passos, o bloco roxo "💎 PLANO PAGO" (1 clique / automático) e o botão da diferença.

**Card obrigatório da 1ª vez** (`lrPrimeiraVez` ← `sv('jobs')`, `lrAbrirIntro(true)`): ilustrado, só texto fixo, com caixinha "Li tudo e entendi" que libera "Entendi, ver as vagas" (grava `h2b_lr_intro_<user>` e minimiza o painel). Conteúdo: todas as vagas vêm do SeasonalJobs (link oficial) · nós separamos as empresas que podem contratar DE FORA · quem está no Brasil aplica pela lista randomizada · lista sai em JANEIRO (vagas começam 1º de abril) e JULHO (começam 1º de outubro) · lista antiga ainda vale (em nov/dez aplicar na de Jan 2026 pensando em abril) · como enviar grátis. **Sem percentual inventado** (regra da seção "Texto do site" acima): o dono pediu "mais da metade dos currículos", mas número só com fonte oficial — o desenho usa pontinhos ilustrativos.

**LISTA ANTIGA NÃO TEM ALARME (ordem do dono, 07/11/2026)** — SUBSTITUI a regra v181 "TEMPORADA ENCERRADA FICA ESCONDIDA POR PADRÃO": a tela nasce com `ocultarEncerradas:false` (nada escondido, sem o chip "⏳ Escondendo N vagas…"), a data de início do card é cinza neutra (`tag tgr`, não âmbar) e os rótulos do filtro Temporada/mês foram neutralizados ("Data de início já passou", "Data de fim já passou", "Ver mais meses"). O parâmetro `ocultarEncerradas` do servidor continua existindo (só é mandado se alguém ligar). PROIBIDO voltar a mostrar "vaga inativa/encerrada/vencida" ou cor de alerta numa planilha antiga. **PENDENTE de decisão do dono**: o robô do envio AUTOMÁTICO ainda pula vaga cuja data de FIM já passou (`_motivoVagaMorta`, regra v181 "vaga morta tem uma régua só") — pra lista antiga virar alvo do automático, essa régua precisa mudar.

## v-LR3 — NUNCA PULAR VAGAS (dono, 07/11/2026)

Ordem do dono: *"Nunca pular vagas em nenhum dos casos! As empresas devem receber os e-mails não importa nada sobre as vagas; se a lista randomizada tem 5k de vagas é obrigatório aparecer e ter disponibilidade de enviar as 5k sem pular nada."* SUBSTITUI a regra v181 "VAGA MORTA TEM UMA RÉGUA SÓ" e resolve a pendência do v-LR2: `_motivoVagaMorta`, `isQueueJobDead`, o `continue` do refill, o ramo "🪦 pulada" do laço de envio e o gancho `/api/test/vaga-morta` foram REMOVIDOS. Status do DOL (WITHDRAWN/DENIED/EXPIRED/INVALIDATED) e data de fim no passado NÃO pulam mais nenhuma vaga no automático. A lista já mostrava tudo (`ocultarEncerradas` só liga se a pessoa pedir). Os ÚNICOS motivos de uma vaga não sair: regra 8 (empregador já contatado), e-mail com bounce conhecido e linha sem e-mail. `_vagaEstaViva` (server.js) continua existindo SÓ pras páginas públicas de SEO (`/vaga/<caso>`), que não são lista nem envio. PROIBIDO reintroduzir régua de vaga morta no envio/refill sem ordem nova do dono.

## v-LR4 — Sem filtro "só com e-mail", botão "?" dourado, passo a passo grátis (dono, 07/11/2026)

- **NÃO existe filtro "só com e-mail"** no manual (`_vfEmpty().email=false`, `vfLoad` ignora estado velho do aparelho, seção/chips removidos). Vaga sem e-mail NUNCA é apagada: `searchSheet` faz partição estável e ela vai SEMPRE pro final. No card/detalhe: "Essa vaga não contém e-mail. Contate pelo telefone ou site" + link do SeasonalJobs. Ela não entra na fila (o `/api/auto/start` só aceita item com e-mail válido; o refill força `f.email=true`). Não há linha sem nº de caso nas 4 planilhas (conferido), então nada foi removido.
- **Botão "?" dourado** (`_lrFab`, só na aba Listas randomizadas) abre `lrAbrirAjuda`: mini calendário (JAN/JUL lista nova, ABR/OUT trabalho começa), "a lista é antiga, a nova sai em janeiro" (NÃO escrever "dia 10"), lista antiga vale porque o e-mail é da empresa. 1ª vez exige "entendi"; depois abre/fecha livre.
- **"Entendi/concordo" é pedido UMA vez só e vive na CONTA**: `POST /api/lr-ack {k: intro|ajuda|tutorial|passos}` → `u.lrAck`, devolvido em `/api/status`; `_lrLer/_lrGravar` espelham no aparelho. Site fora do ar, outro celular ou cache limpo não pedem de novo.
- **Quem não tem plano pago NÃO é forçado a cadastrar currículo**: `checkShowCvPrompt` mostra o passo a passo grátis (`lrPassosAbrir`: copiar e-mail → Gmail próprio → anexar → "Já enviei" → esperar) e um bloco rotulado "💎 PLANO PAGO — OPCIONAL". O currículo no site só é necessário pro envio de 1 clique e pro automático (o texto do convite pago diz isso). PROIBIDO dizer que o automático é grátis, prometer entrevista/emprego ou usar % sem fonte oficial.


## 🚫 ENVIO AUTOMÁTICO DOS USUÁRIOS NUNCA PARA (ordem do dono, 07/11/2026)

NUNCA pausar, atrasar ou desligar o bot de envio automático de NENHUM
usuário por causa de RAM — em hipótese alguma. A guarda de RAM
(`_memGuardTick`/`_soltaCaches`) só pode (1) soltar caches e (2) pausar
ROBÔS INTERNOS (planilha, enriquecimento, coletas do DOL, backup pesado);
`_memAperto` só é lido por `aguardaRam` do mod-planilhas — PROIBIDO
referenciá-lo em scheduleAuto/jobs/envio. Se a RAM apertar, a solução é
tornar cada envio mais LEVE: PDF lido do disco e solto (nunca retido;
existência checada com `cvExists`, sem ler o arquivo), fila global de
chamadas ao Gmail (`_gmailSlot`, `SEND_CONCURRENCY`, só enfileira),
pré-aquecimento de tokens sequencial e espaçado, reativação de jobs no
boot escalonada (3 s), sem acumular logs/histórico em memória. Pulso
`[mem]` a cada 60 s (rss/heap/external/arrayBuffers/jobs/fila/envios).
Guarda estrutural no smoke.


## 🌐 SITE EM 3 IDIOMAS — PT · EN · ES (ordem do dono, 09/11/2026)

O site inteiro (landing, app, tutoriais, guias, SEO, páginas legais) tem um botão 🌐 sempre visível que troca
o idioma de TODO o site; a escolha fica salva no aparelho (`localStorage h2b_lang`) e vale em toda página.
PT continua o padrão (regra 6f: o idioma só sai do PT por escolha deliberada).
Como funciona: `i18n.js` (carregado no `<head>` de toda página HTML, injetado em `_injectGaId` — admin NÃO, é só PT)
baixa `/i18n/<lang>.json` (texto em português → tradução) e traduz textos, placeholder/title/aria-label/alt, título,
alert/confirm e TUDO que o JS inserir depois (MutationObserver). Números viram `{#}`; trechos variáveis viram `{*}`.
Fonte dos catálogos: `i18n/<en|es>/chunk-NNN.json` + sementes do LANG_DICT → `node tools/i18n-build.js`.
**Toda string visível NOVA** (HTML, app.js, mensagem de erro do servidor): rodar `node tools/i18n-extract.js --rendered
http://127.0.0.1:PORT --chunks --from N`, traduzir os blocos de `i18n/todo/` (brief em `tools/i18n-brief.md`), validar com
`node tools/i18n-validate.js all`, rodar `node tools/i18n-build.js` e COMITAR `i18n/en.json`/`es.json`. O smoke trava a
cobertura em 100% (rotas renderizadas incluídas). Sem tradução o texto fica em português — nunca quebra.


## 📧 E-mail de PLANO ATIVADO (ordem do dono, 12/11/2026 — exceção EXPRESSA à regra 10b)

Na hora em que o admin confirma o pedido (PATCH /api/pedido/:id → status "ativo"), a conta de suporte (mod-notif, a mesma dos
códigos de cadastro/senha) manda "Seu plano <X> está ativo" pro e-mail de contato cadastrado de quem comprou — 1x por pedido
(`pd.emailAtivacaoEm`), fire-and-forget (`_emailPlanoAtivado`): nunca bloqueia a aprovação nem derruba nada se a conta de suporte
estiver desconectada. Texto curto, sem caixa alta (anti-spam). Fora isso, usuário continua NUNCA recebendo e-mail do sistema.
**Plano ao vivo**: o app confere /api/status a cada 20s e ao voltar pra aba (`planWatchTick`); mudou plano/dias/limites =
atualiza cabeçalho/menu/tela aberta e avisa, sem deslogar. PROIBIDO voltar a ler o plano só no carregamento da página.

## 🎓 v988 — "TUDO QUE AGÊNCIAS COBRAM — AQUI É GRÁTIS" + "Todos os vídeos do Diego" (pedido do Andrio via chat, 18/11/2026)

A Central de Tutoriais (view `tutorial`, a mesma de sempre — nada do que funcionava foi mexido) virou a aba GRANDE e colorida do app:
hero em gradiente com o conceito "tudo que agências cobram, aqui é grátis" (+ aviso de que somos gratuitos e não somos agência), item
gigante `#si-tutorial` na sidebar (mais alto/colorido que qualquer outro, destaque dourado quando ativo), item gradiente no menu "Mais" (celular
e popover) e card `#home-edu` na Home (celular não tem sidebar). Duas sub-abas: **Central de Tutoriais** (conteúdo antigo, intacto) e
**Todos os vídeos do Diego** (canal @diegopelomundo). **Vídeo = EMBED OFICIAL do YouTube, nunca baixar/copiar** (cada view conta no canal do
Diego): o card só mostra a miniatura `i.ytimg.com/vi/ID/hqdefault.jpg` (lazy) e o iframe `youtube.com/embed/ID` nasce NO CLIQUE; 1 vídeo por vez
(o anterior volta pra miniatura) e sair da aba para tudo (iframe escondido continuaria com áudio — `tvPararTodos` no `sv()`); cada card tem
"Assistir aqui" e "Assistir no YouTube" (`watch?v=ID`, `_blank`, `noopener noreferrer`) e a caixa amarela "Assista se..." (português simples,
SEM prometer vaga/resultado — teste proíbe garant*/certeza/100%). **Dados**: `videos-diego.json` (categorias + 40 vídeos: id, titulo,
categoria, ordem, assista, duracao opcional) — pra adicionar vídeo é copiar um objeto, trocar id/titulo/categoria/ordem/assista e subir.
`mod-videos-diego.js` serve `GET /api/videos-diego` (público, noindex) e mescla, em SEGUNDO PLANO (6h; 1h após falha; a resposta nunca espera o
YouTube), os vídeos novos do feed RSS do canal na seção "Outros vídeos do canal" (selo NOVO por 30 dias); o id do canal (UC...) é resolvido
da página @handle (canonical primeiro) ou fixado por env `DIEGO_CHANNEL_ID`/campo `canal.channelId` do JSON. Sem internet/RSS = só o JSON. CSP:
`frame-src` ganhou só `https://www.youtube.com`; `frame-ancestors 'none'` e `default-src 'self'` intactos; a Política de Privacidade ganhou o parágrafo do YouTube (cookies ao tocar). i18n: 20 chaves `tv_*`
nas 3 línguas (regra 6f); o TEXTO dos vídeos (JSON/RSS) é PT, como o canal. Todo texto do JSON/RSS passa por `esc()`; o id é validado
(`^[A-Za-z0-9_-]{11}$`) no servidor E no front antes de virar URL. A rede do sandbox NÃO alcança o YouTube (proxy 403): o RSS real só é conferido
em produção (o smoke prova o leitor/merge com RSS falso). PROIBIDO: baixar/hospedar vídeo do YouTube, trocar o embed por player próprio,
prometer vaga/resultado nas descrições (e nada de dar "aval de verdade" a conteúdo de visto: sempre mandar conferir DOL/USCIS). **Revisão independente (24 agentes) achou e eu corrigi antes do deploy**: o botão Voltar (popstate) não parava o vídeo; degradê laranja-claro reprovava contraste WCAG (agora #c2410c→#dc2626→#6d28d9); botão do menu do Perfil cortava o texto grande; 40 botões iguais sem nome pro leitor de tela (aria-label com o título); foco do teclado perdido ao criar o iframe; `channelId` solto da página podia gravar canal relacionado (só canonical/externalId); resposta gotejada prendia o refresh (prazo total). Suíte: 1205+ checks verdes. sw v244.

## 🎓 v989 — "Aprenda H-2B/H-2A" deixa de ser aba; a aba "TUDO QUE AGÊNCIAS COBRAM" ganha 2 caminhos (Andrio, voz, 18/11/2026)

A aba/menu separado "🇺🇸 Aprenda H-2B/H-2A" **não existe mais** no app (sem item na sidebar, sem item no menu Mais, `aprenda` saiu de `VIEWS`/`BN_MORE_VIEWS`).
Todo o conteúdo mora na aba tutorial → **📖 Aprenda lendo**: **BLOCO 0 — Comece por aqui: entenda os vistos H-2B e H-2A** (o guia, na ordem lógica das
abas internas: Visão Geral → Do zero ao embarque → H-2B → H-2A → H-2B x H-2A → Mito ou Verdade → Checklist → Glossário → Fontes Oficiais → Quiz →
Histórias) e depois **BLOCOS 1 a 6 — Como usar o H2BApply** (os 18 passo a passos de sempre). **Nada de texto foi perdido por construção:** o fragmento
`aprenda-conteudo.html` ficou BYTE A BYTE igual (git diff vazio) e o `#v-aprenda` virou um `<div class="apr-embed">` dentro de `#tv-pane-aulas` (os
seletores `#v-aprenda .apr-*`, o progresso por tópico, quiz e glossário seguem iguais); a verificação no Chromium comparou o texto renderizado com o
original: 74.357 caracteres idênticos, 11 seções, 41 `<details>`, 8 perguntas de quiz. **Redirecionamentos**: `sv("aprenda")`, `?tab=aprenda` (via
`_pendingTab`) e entrada antiga do histórico (popstate `view:"aprenda"`) caem na aba tutorial, abrem "Aprenda lendo" e rolam até o BLOCO 0. As páginas
PÚBLICAS /aprenda/* (SEO, v981) continuam — usam o mesmo fragmento. **Dois caminhos**: cards grandes "📖 Aprenda lendo" e "Aprenda com vídeo" (play pulsando,
vermelho forte, contorno dourado quando ativo), cada um com SETINHA animada apontando (`@keyframes tvSeta`; `prefers-reduced-motion` desliga); o guia
tem botão "Prefere assistir? Veja os vídeos do Diego". i18n: tut_t/tv_tab (novos valores) + tut_tab_sub/tv_tab_sub/tv_b0/tv_b1/tv_pref nas 3 línguas; chaves
mortas si_aprenda/mm_aprenda removidas. sw v248.

## 📌 ORDENS PERMANENTES DO DONO (Andrio, 03/12/2026 — "é uma ordem para sempre")

1. **Tudo que o dono mandar fazer é SALVO na memória do projeto, pra sempre** — este arquivo (CLAUDE.md) é a memória que toda sessão
   carrega. Ordem nova do dono = vira item aqui na MESMA entrega, nunca só na conversa.
2. **Terminou de editar QUALQUER coisa no site → COMMIT AUTOMÁTICO**, sem esperar o dono pedir (mensagem em PT-BR contando o porquê,
   com os trailers da casa). Antes: `npm test` (e `npm run sw-bump` se mexeu em index.html/admin.html/app.js/h2b-extras/h2b-curso.js).
   O push para `main` (deploy no Render) segue o fluxo já combinado: commit + push ao fim de cada entrega concluída.
3. Só se trabalha no repositório **2026** (ver ordens anteriores) — nunca em outro, nunca force-push.

## 🎓 Curso de Inglês "Inglês Para a Vida" dentro do H2BApply (dono, 03/12/2026)

Vindo do app do sócio Diego (Next.js/Firebase/OpenAI), reescrito AQUI: mesma conta, **Gemini** do site (nada de OpenAI), pagamento pelo
fluxo de pedidos/PIX/comprovante. Arquivos: `mod-curso.js` (lógica: preços, acesso, teste de nível, prompts da tutora), `curso-dados.js`
(8 módulos + banco de 74 perguntas — ao mexer, cada pergunta precisa ter UMA única resposta certa), `h2b-curso.js` (front, pt-only, fora do
extrator i18n), `curso.html` (página pública `/curso`), `img/curso-*.jpg` (tutores). Regras: (1) acesso mora em `u.curso`
(`acessoAte`, `fundador`, `nivel`, `gratisUsadas`) — **NUNCA** dias de VIP; (2) pedido `tipo:"curso"`, plano `curso_fundador|curso_mensal`, preço
SEMPRE do servidor (`CURSO.precos()`, editável em Admin → Sistema → Curso de inglês); sem ativação provisória; reconciliação do boot ignora
curso; aprovação concede acesso + entrada no caixa; cancelar desfaz SÓ o que o pedido concedeu (`pd.cursoConcedido`); (3) vagas de Aluno
Fundador: o mesmo aluno renovar não consome vaga; esgotou = 409; (4) teste de nível é corrigido NO SERVIDOR; (5) sem acesso = 10 mensagens
grátis, depois 402 paywall; (6) Planos tem 2 abas (Envio de vagas × Curso) e o checkout é compartilhado (`_planRow`, `window._cursoRows`);
`cursoComprar()` abre direto a aba Curso; (7) botão **azul metálico** do curso fica logo abaixo do botão do guia grátis (landing, sidebar,
Home, menu ☰); (8) a tutora nunca dá aconselhamento jurídico (cenário "relatar problema" manda procurar o Dept. do Trabalho/entidade). Teste no
navegador real (Playwright, script fora do repo, `TEST_LOGIN_TOKEN` ≥20 chars, `#app.inert` nos modais de 1º acesso): 42/42 (desktop+celular).
Pendente: landing — limpeza maior (Instagram na 1ª dobra, frase verde em caixa-alta, contadores); resumo no fim da conversa; limite diário de
mensagens do pago; avisos de liberação/vencimento. 4 checks "v174 H-2A" já falhavam antes (dependem de dados da planilha).

## 🔐 Sessão de login SOBREVIVE ao deploy (dono, 03/12/2026 — REVOGA o KB-078 de 07/07/2026)

Ordem expressa: "a sessão de login deve sobreviver ao deploy". `persistSessions()` agora grava a sessão de LOGIN completa (nunca o `__p__`
pendente) em `sessions.json` (cifrado quando há `DATA_ENC_KEY`) e `_loadSessionsFromDisk()` a restaura no boot dentro do prazo (7 dias; admin
24h). O SIGTERM do Render já dá flush. Logout apaga e não ressuscita (drill real no smoke: login → SIGTERM → reboot → mesmo cookie
logado; logout → reboot → deslogado). O rascunho do editor de perfil (13t) continua como cinto e suspensório. PROIBIDO reverter sem ordem nova.

## 🛠️ Tutora de IA do curso — diagnóstico (03/12/2026, 502 em produção)

`mod-curso.js › chama()`: modelos "thinking" (Gemini 2.5) gastavam o teto de saída pensando e devolviam texto VAZIO (virava 502) — agora o teto é 1024
(voz 1536), MAX_TOKENS refaz com teto 4×, 400 de "instruction/system" refaz com a instrução embutida na 1ª mensagem, e o erro REAL
(status, mensagem da Google, finishReason) vai pro log (`[curso] ❌`), para `ultimoErro()` e para o painel Admin → Sistema → Curso de inglês
(+ se a chave GEMINI_API_KEY está configurada). Admin recebe `detalhe` na resposta 502. Aluno vê só mensagem amigável.

## 🏷️ Nome do programa de inglês (dono, 03/12/2026)

O nome é **"Inglês Para a Vida"** (o nome ORIGINAL do programa do sócio). NUNCA rotular como "Curso de Inglês", "Curso de Inglês com tutora de IA"
ou similares em botão, menu, aba, título, pedido ou página — sidebar/Home/menu ☰/aba de Planos/landing/`/curso`/painel de pedidos usam o nome
"Inglês Para a Vida" (em EN/ES o nome também fica igual, é marca). A rota/URL `/curso` e as chaves internas (`curso_*`) continuam por
compatibilidade. Texto descritivo ("programa de inglês", "tutora") só em frases explicativas, nunca como NOME.

## 🗣️ Tutora do "Inglês Para a Vida" — regras de comportamento (dono, 03/12/2026, testes no ar)

(1) **Rápida**: o chat usa a cadeia RÁPIDA do Gemini (`GEMINI_CHAT_CADEIA`, flash-lite 1º, 1 tentativa/12s, teto 22s; env opcional `GEMINI_MODEL_RAPIDO`) —
NUNCA a cadeia do comprovante (modelo mais novo = lento). Cliente: espera com texto, limite de 28s (aborta) e botão "Tentar de novo".
(2) **O MÓDULO manda no idioma** nos módulos de aula: Do Zero = explicação em PORTUGUÊS, frases ≤6 palavras, ≤50 palavras; Básico = português + inglês simples;
Avançado = inglês natural; o nível da conta NÃO entra no prompt de aula. (3) **Cenários** (Dia a Dia/Entrevista/Iniciante) abrem DIRETO na situação, sem
"lesson N" nem menu de tópicos, curtos e no nível da conta (sem teste = iniciante: frases ≤8 palavras + tradução em parênteses). (4) **Correção visível**: se a
última frase do aluno tem erro, uma linha `✏️ forma certa` (com tradução pro iniciante); sem erro, sem linha — renderizada como faixa no chat. (5) Voz do
navegador lê cada frase no idioma certo. (6) FAQ do `/curso` e cards usam os MESMOS anos do Fundador (de `fundadorMeses`); data nula = "sem vencimento".

## 🇧🇷 REGRA DO ANDRIO — a tutora ENSINA EM PORTUGUÊS quem não sabe inglês (03/12/2026, substitui os itens (2) e (3) da seção "regras de comportamento")

No módulo **Do Zero** (qualquer nível de conta) e para conta de nível **Iniciante** (inclui quem ainda não fez o teste), em QUALQUER módulo e desde a
**mensagem de abertura**: explicações, instruções e correções em PORTUGUÊS; UMA frase curta em inglês por vez (≤6 palavras) com `Significa:` (tradução) e
`Pronúncia:` (em letras do português), pedindo para o aluno repetir; só avança depois de repetir certo; erro corrigido em português + linha `✏️ forma certa`.
Em situação (mercado etc.) ensina primeiro a frase da cena e depois faz o papel UMA fala por vez. Níveis acima (Básico+) seguem em inglês, com português se o aluno
pedir. Código: `POLITICA_ENSINO_PT`/`ensinaEmPortugues()` em `mod-curso.js` (vence o "reply only in English", o "nunca peça pra repetir" e o limite de palavras do
CORE). FAQ do `/curso` descreve esse método. PROIBIDO reverter sem ordem nova.

## ✅ Conferência da frase do aluno (dono, 03/12/2026 — "escrevi 'Helo' e ela disse 'você escreveu certinho'")

Modelo de linguagem deixa erro de digitação passar, então o **servidor confere**: `veredito()` (mod-curso.js) pega a frase-alvo (a linha logo acima de `Significa:` na
última fala da tutora) e compara com o que o aluno escreveu (sem maiúscula/pontuação/acento): idêntica = "certo" (elogia e avança); parecida mas diferente = "erro"
(dist. de Levenshtein ≤ max(3, 40%)) — o veredito entra como mensagem do SISTEMA no fim do turno do aluno e manda apontar o erro em português, mostrar `✏️ forma certa`
e pedir para repetir ANTES de avançar. Resposta que não é tentativa (outra pergunta/português), sem frase-alvo e transcrição de voz (🎙️) não recebem veredito.
O formato "frase / Significa: / Pronúncia:" do `POLITICA_ENSINO_PT` é o que a conferência lê — mexer num exige mexer no outro.

## 🎭 Papéis nos cenários + aviso de nível (dono, 03/12/2026 — "papéis trocados no consulado")

Em TODO cenário de situação (`aluno:` em cada cenário de `curso-dados.js`: consulado, aeroporto, empregador, mercado, farmácia, trabalho…) a IA faz SÓ o outro personagem e o
**ALUNO é SEMPRE o candidato/viajante/trabalhador/cliente/paciente** (`ROLES — NEVER SWAP THEM` no prompt). PROIBIDO mandar o aluno repetir a fala do personagem
("Hello, I am the officer." ✗ — "Good morning, officer." ✓). Formato para iniciante em cenário (`POLITICA_PT_CENARIO`): `🎤 <personagem>: "<fala em inglês>"` + `Significa:`
(o aluno ENTENDE a pergunta) → `👉 Você responde:` + frase CURTA do aluno + `Significa:` + `Pronúncia:` + pedir pra repetir; a conferência do servidor lê o ÚLTIMO
`Significa:` (a frase do aluno). Cenário novo PRECISA do campo `aluno` (teste varre todos). **Aviso de nível**: aula de nível ACIMA do da conta mostra faixa âmbar (módulo e chat) com atalho
pra aula do nível — não bloqueia; conta sem teste não recebe aviso.

## 🎓 Admin: pagamentos do Inglês Para a Vida SEPARADOS dos planos (dono, 04/12/2026)

Aba própria no admin (**🎓 Inglês Para a Vida**, logo abaixo de Pedidos Pendentes): cards de receita (hoje/7d/30d/total) SÓ do Inglês, pedidos na mesa, vagas de Fundador;
fila de pagamentos do Inglês (ver comprovante, detalhes, aprovar, cancelar — as MESMAS ações da aba Pedidos); preços/vagas/alunos/liberar acesso (saiu de Sistema).
Os pedidos `tipo:"curso"` NÃO aparecem na aba Pedidos (planos) nem no contador dela. **Receita**: `computeEntradasJanelas(produto)` — a MESMA régua 13n com filtro
`"curso"|"planos"` (`_produtoDoPag`); GET `/api/admin/curso/resumo`; o teste prova curso + planos = caixa todo (delta R$0). Conferência ganhou filtro **Produto** (tela e CSV
usam o mesmo `produto`). Caixa/DRE/Sócios continuam com o TOTAL (dinheiro real é um só). Cenário novo de produto = passar pelo `_produtoDoPag`, nunca recalcular.

## 🔎 SEO + GEO (dono, 08/12/2026)
- `mod-seo-paginas.js` é a FONTE ÚNICA das 10 páginas de conteúdo (/vagas-h2b-para-brasileiros, /como-funciona-o-visto-h2b, /como-encontrar-empregadores-h2b, /lista-randomizada-h2b, /como-se-candidatar-diretamente-as-empresas, /empregos-nos-eua-sem-agencia, /vagas-h2b-2027, /perguntas-frequentes, /sobre, /fontes-e-atualizacao), do robots.txt (libera OAI-SearchBot, Bingbot etc.; mesmos bloqueios de /admin e /api/), do /llms.txt e do sitemap. Página de conteúdo nova entra em `PAGINAS` (nunca rota solta). Ao mudar conteúdo, subir `ATUALIZADO`.
- REGRA: conteúdo só VERDADEIRO — nunca prometer vaga/visto/emprego, nunca inventar avaliação, depoimento ou número. Fontes oficiais (DOL, USCIS, travel.state.gov). Sem JS/AdSense nessas páginas.
- Landing refeita: H1 "Vagas H-2B para brasileiros", "Como funciona" logo após os números, FAQ com JSON-LD, links das páginas novas no rodapé. /contato → 301 /contact. Páginas legais ganham OG/Twitter (`_legalMeta`).
- Só o dono pode: enviar o sitemap no Google Search Console e no Bing Webmaster Tools, e definir o GA_MEASUREMENT_ID real.

## 🏷️ PROMO DOS PLANOS AUTOMÁTICOS (dono, 08/12/2026)
- "Todos os modos automáticos pela metade do preço até 15 de janeiro": Turbo (vipro) e Máximo (doublepro) a 50% de 08/12/2026 a 15/01/2027 (horário de Brasília). O Manual (vip) e o curso ficam fora.
- FONTE ÚNICA do preço cobrado: `precoPlano()` (server.js, ao lado de PLANO_PRECO_TAB, que continua sendo o preço CHEIO). /api/planos, /api/pedido e a contabilidade leem dali — nunca a tabela crua. Config em `DB_ADMIN_SETTINGS.promoAuto` (ativa, desconto, planos, inicio, fim, emBreve), editável no painel (Configurações → "Promoção dos planos automáticos", POST /api/admin/promo-auto, com trilha logAdminAction). Estados: agendada/ativa/encerrada/desligada, decididos pelas datas.
- Preço TRAVADO no pedido (`pedido.promo {id,desconto,valorTabela}`): aprovar depois do fim da promo continua valendo o que a pessoa pagou. Caixa entra com o valor REAL cobrado; "desconto concedido" é só métrica (`_promoContab()` → dono-resumo.promo e painel), NUNCA lançamento. Pedido de admin não conta.
- Divulgação: GET /api/promo (público) alimenta os `.promo-slot` da landing, Home e Planos (card de promoção + preço cheio riscado nos planos). Card "🎲 Em breve — Nova lista randomizada Verão 2027, previsão até 10/01/2027" (config `emBreve`, some sozinho 5 dias depois da data). Texto sem prometer vaga.
- No `npm test` a promo nasce DESLIGADA (TEST_LOGIN_TOKEN) pra não quebrar fixtures de preço cheio; os checks da promo a ligam e restauram.
- Push em massa da promo NÃO foi feito (regra 10: sem alerta genérico de anúncio) — só com ordem expressa do dono.
