"use strict";
// ════════════════════════════════════════════════════════════════════════════
// 🔎 PÁGINAS DE CONTEÚDO SEO/GEO do H2BApply (dono, 08/12/2026 — "otimização completa de SEO e GEO").
// Uma FONTE ÚNICA de conteúdo (PAGINAS) alimenta: as páginas HTML, o sitemap-conteudo.xml, o llms.txt e o rodapé/links internos.
// REGRAS inegociáveis do conteúdo: verdadeiro e atualizado; nada de avaliação/estatística/depoimento inventado; NUNCA prometer vaga, visto,
// patrocínio ou emprego; o texto do e-mail de candidatura é SEMPRE do usuário (o H2BApply não escreve); fonte oficial citada onde há regra.
// Sem JS, sem GA e sem AdSense nestas páginas (desempenho): só HTML + /seo-paginas.css.
// ════════════════════════════════════════════════════════════════════════════
const SITE = "https://h2bapply.com";
const ATUALIZADO = "2026-12-08"; // suba quando o texto das páginas mudar DE PROPÓSITO (vira dateModified, "Atualizado em" e <lastmod>)

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dataBR = (iso) => { const [a, m, d] = String(iso).slice(0, 10).split("-"); return `${d}/${m}/${a}`; };

const AVISO = "O H2BApply é uma plataforma brasileira independente: não é agência, não é órgão do governo dos EUA e <b>não garante vaga, visto, patrocínio nem emprego</b>. A decisão é sempre do empregador americano, do Department of Labor (DOL), do USCIS e do consulado. Este texto é informativo e não substitui orientação de um advogado de imigração.";

const FONTES_OFICIAIS = `<ul>
<li><a href="https://seasonaljobs.dol.gov/" rel="noopener" target="_blank">SeasonalJobs.dol.gov</a> — ofertas de emprego temporário registradas no Department of Labor (DOL).</li>
<li><a href="https://www.dol.gov/agencies/eta/foreign-labor/programs/h-2b" rel="noopener" target="_blank">DOL — programa H-2B (OFLC)</a> — regras, formulários, listas de randomização e dados públicos.</li>
<li><a href="https://www.uscis.gov/working-in-the-united-states/temporary-workers/h-2b-temporary-non-agricultural-workers" rel="noopener" target="_blank">USCIS — trabalhadores H-2B</a> — petição, limite anual (cap) e países elegíveis.</li>
<li><a href="https://travel.state.gov/content/travel/en/us-visas/employment/temporary-worker-visas.html" rel="noopener" target="_blank">travel.state.gov — vistos de trabalhador temporário</a> — entrevista consular e documentos.</li>
</ul>`;

const PAGINAS = [
  // ───────────────────────────────────────────────────────────────────────────
  {
    slug: "vagas-h2b-para-brasileiros",
    nav: "Vagas H2B para brasileiros",
    titulo: "Vagas H2B para brasileiros: como consultar empregadores",
    desc: "Entenda o que são as vagas H-2B para brasileiros, quais áreas contratam, como consultar empregadores nos EUA e o que conferir antes de se candidatar.",
    h1: "Vagas H2B para brasileiros: como consultar empregadores nos EUA",
    badge: "Vagas H-2B",
    lead: "O H-2B é o visto americano de trabalho temporário fora da agricultura. Brasileiros podem concorrer a essas vagas — mas o processo começa pelo empregador, e a decisão final nunca é nossa. Aqui você entende o que existe, onde consultar e como se candidatar com segurança.",
    resumo: "O que são vagas H-2B para brasileiros, áreas que contratam, onde consultar empregadores e o que conferir antes de se candidatar.",
    secoes: [
      { id: "o-que-e", t: "O que é uma “vaga H2B para brasileiros”", h: `<p>Não existe um visto H-2B “só para brasileiros”. O H-2B é um visto por <b>categoria de trabalho</b> (temporário, não agrícola) concedido a trabalhadores de países que constam na <b>lista de países elegíveis</b> publicada pelo governo americano. Quando se fala em “vagas H2B para brasileiros”, o que se quer dizer é: ofertas de empregadores dos EUA que contratam trabalhadores estrangeiros e para as quais um brasileiro pode concorrer.</p>
<p>O H-2B é para necessidades <b>temporárias</b> do empregador — sazonal, pico de demanda, intermitente ou evento único — em geral por até 9 meses. Trabalho agrícola é outro visto (H-2A): veja <a href="/aprenda/h2b-vs-h2a">as diferenças entre H-2A e H-2B</a>.</p>
<div class="box box-amber"><span aria-hidden="true">⚠️</span><div>Confirme a lista de países elegíveis do ano diretamente no <a href="https://www.uscis.gov/working-in-the-united-states/temporary-workers/h-2b-temporary-non-agricultural-workers" rel="noopener" target="_blank">site do USCIS</a>: ela é atualizada pelo governo e pode mudar.</div></div>` },
      { id: "areas", t: "Áreas que costumam contratar", h: `<p>As ofertas H-2B se concentram em atividades com demanda sazonal. As mais comuns nas listas públicas do DOL são:</p>
<ul><li>paisagismo e manutenção de jardins;</li><li>hotelaria e turismo (camareira, serviços gerais, recreação em resorts e parques);</li><li>restaurantes e alimentação;</li><li>construção civil e acabamentos;</li><li>processamento de frutos do mar e alimentos;</li><li>lavanderia, limpeza e manutenção.</li></ul>
<p>Cada oferta descreve função, salário por hora, local, período e requisitos. A <a href="/vagas-h2b">página de vagas H-2B</a> organiza as ofertas por <a href="/vagas-h2b">estado</a> e por categoria para você comparar.</p>` },
      { id: "onde", t: "Onde consultar as ofertas", h: `<p>As fontes são públicas e gratuitas. Veja o passo a passo em <a href="/como-encontrar-empregadores-h2b">como encontrar empregadores H-2B</a>. Em resumo:</p>
<ol><li><b>SeasonalJobs.dol.gov</b> — ofertas registradas no DOL, com dados de contato para candidatura.</li><li><b>Listas de randomização do DOL</b> — mostram quais empregadores entraram no sorteio que define a ordem de análise dos pedidos (<a href="/lista-randomizada-h2b">entenda a lista randomizada</a>).</li><li><b>H2BApply</b> — reúne essas fontes em um só lugar, em português, com filtros por estado, categoria e mês de início. Criar a conta e consultar a lista é grátis.</li></ol>` },
      { id: "conferir", t: "O que conferir antes de se candidatar", h: `<ul><li><b>Nenhum pagamento a ninguém.</b> A regra do DOL proíbe empregador, advogado ou recrutador de cobrar do trabalhador taxa de recrutamento ou de colocação. Quem pede dinheiro para “garantir a vaga” está fora da regra (veja <a href="/aprenda/mito-ou-verdade">mito ou verdade</a>).</li><li><b>Período e salário</b> compatíveis com o que a oferta publica.</li><li><b>Dados do empregador consistentes</b>: nome, endereço, telefone e número do caso (nas ofertas H-2B começa com “H-400”).</li><li><b>Seu perfil bate com a vaga</b>: função, experiência e, quando exigido, inglês.</li></ul>
<p>Use também o <a href="/aprenda/checklist">checklist antes de aceitar uma vaga</a>.</p>` },
      { id: "h2bapply", t: "Como o H2BApply entra nisso", h: `<p>O H2BApply é a ponte de consulta e candidatura: você encontra empregadores, <b>escreve o seu currículo e o seu e-mail</b> e envia pelo seu próprio Gmail — manualmente, de graça, ou com envio automático em plano pago opcional. O site nunca escreve a candidatura por você e nunca lê a sua caixa de entrada. Detalhes em <a href="/como-se-candidatar-diretamente-as-empresas">como se candidatar diretamente às empresas</a> e em <a href="/sobre">quem somos</a>.</p>` },
    ],
    faq: [
      ["Brasileiro pode trabalhar nos EUA com visto H-2B?", "Pode concorrer, desde que o Brasil conste na lista de países elegíveis do governo americano (confirme a lista atual no USCIS), que um empregador obtenha a certificação do DOL e a aprovação do USCIS, e que o consulado aprove o visto. Nada disso é garantido por nenhuma plataforma."],
      ["Preciso pagar alguém para conseguir uma vaga H-2B?", "Não. A regra do DOL proíbe empregador, advogado, agente ou recrutador de cobrar do trabalhador taxa de recrutamento ou de colocação. Desconfie de quem cobra para “garantir” a vaga."],
      ["Quais áreas contratam brasileiros com H-2B?", "As ofertas mais comuns são paisagismo, hotelaria e turismo, restaurantes, construção, processamento de frutos do mar e limpeza. Cada oferta descreve a função, o salário e o período."],
    ],
    rel: ["como-funciona-o-visto-h2b", "lista-randomizada-h2b", "como-encontrar-empregadores-h2b"],
  },
  // ───────────────────────────────────────────────────────────────────────────
  {
    slug: "como-funciona-o-visto-h2b",
    nav: "Como funciona o visto H2B",
    titulo: "Como funciona o visto H2B: passo a passo oficial",
    desc: "Veja como funciona o visto H-2B para trabalho temporário nos EUA: quem faz cada etapa, o limite anual, a entrevista no consulado e as regras sobre custos.",
    h1: "Como funciona o visto H2B: quem faz cada etapa",
    badge: "Visto H-2B",
    lead: "O visto H-2B não é pedido pelo trabalhador por conta própria: ele nasce de um pedido do empregador americano. Entender quem faz cada etapa evita golpes e expectativas erradas.",
    resumo: "As etapas do visto H-2B, quem faz cada uma, o limite anual de vistos, a entrevista no consulado e as regras sobre custos.",
    secoes: [
      { id: "visao", t: "Visão geral em uma frase", h: `<p>O empregador americano comprova ao DOL que precisa de mão de obra temporária e não encontrou trabalhadores americanos; o USCIS aprova a petição; o trabalhador estrangeiro passa pela entrevista no consulado e, se aprovado, entra nos EUA para trabalhar apenas naquele empregador e naquele período.</p>` },
      { id: "etapas", t: "As etapas, na ordem", h: `<ol class="steps">
<li><div><b>Necessidade temporária.</b> O empregador define função, número de vagas, local e período (sazonal, pico, intermitente ou evento único — em geral até 9 meses).</div></li>
<li><div><b>Certificação do DOL.</b> O empregador registra o pedido (Form ETA-9142B) e recruta trabalhadores americanos primeiro. As ofertas ficam públicas no SeasonalJobs.</div></li>
<li><div><b>Randomização.</b> Quando muitos pedidos chegam na mesma janela de início de temporada, o DOL define por sorteio a ordem de análise (<a href="/lista-randomizada-h2b">veja como funciona</a>).</div></li>
<li><div><b>Petição no USCIS (Form I-129).</b> Com a certificação aprovada, o empregador pede ao USCIS a aprovação para contratar os estrangeiros. Existe um <b>limite anual (cap) de 66.000 vistos</b>, dividido em 33.000 por semestre do ano fiscal; em alguns anos o governo libera vistos adicionais — confirme no USCIS.</div></li>
<li><div><b>Entrevista no consulado.</b> Com a petição aprovada, o trabalhador preenche o DS-160, paga a taxa de visto e faz a entrevista no Brasil. O oficial avalia identidade, elegibilidade e a intenção de voltar ao Brasil ao fim do contrato (o H-2B não tem “dupla intenção”).</div></li>
<li><div><b>Entrada e trabalho.</b> Com o visto, o trabalhador entra nos EUA e trabalha só para o empregador da petição, durante o período autorizado.</div></li></ol>` },
      { id: "custos", t: "Quem paga o quê", h: `<p>Pela regra do DOL (20 CFR 655.20), o empregador e qualquer recrutador a serviço dele <b>não podem cobrar do trabalhador</b> taxas de recrutamento, de colocação ou de obtenção da certificação. O empregador também deve reembolsar custos específicos, como a taxa do visto e, cumpridas certas condições, o transporte de ida e volta. Os detalhes e as exceções estão no <a href="/aprenda/h2b">guia H-2B</a> e em <a href="/quanto-custa-o-visto-h2b">quanto custa o visto H-2B</a>.</p>
<div class="box box-amber"><span aria-hidden="true">⚠️</span><div>Se alguém cobra para “comprar” ou “garantir” um visto H-2B, desconfie: isso é golpe ou irregularidade. Veja <a href="/h2b-e-golpe">H2B é golpe?</a>.</div></div>` },
      { id: "brasileiro", t: "E onde o brasileiro entra?", h: `<p>O trabalhador entra de duas formas: sendo escolhido por um empregador que já tem (ou vai pedir) a certificação, ou procurando empregadores e se candidatando diretamente. As duas dependem do empregador. O H2BApply ajuda na segunda: <a href="/como-encontrar-empregadores-h2b">encontrar empregadores</a> e <a href="/como-se-candidatar-diretamente-as-empresas">se candidatar diretamente</a>.</p>` },
      { id: "oficiais", t: "Fontes oficiais para conferir", h: FONTES_OFICIAIS },
    ],
    faq: [
      ["O trabalhador pode pedir o visto H-2B sozinho?", "Não. O visto depende de uma petição aprovada de um empregador americano. O trabalhador só pede o visto no consulado depois que a petição existe."],
      ["Quantos vistos H-2B existem por ano?", "O limite anual é de 66.000, divididos em 33.000 por semestre do ano fiscal. Em alguns anos o governo libera vistos adicionais; confirme o número vigente no site do USCIS."],
      ["Quanto tempo dura o H-2B?", "Em geral o período segue a necessidade temporária do empregador, normalmente até 9 meses, conforme a certificação e a petição aprovadas."],
    ],
    rel: ["vagas-h2b-para-brasileiros", "lista-randomizada-h2b", "perguntas-frequentes"],
  },
  // ───────────────────────────────────────────────────────────────────────────
  {
    slug: "como-encontrar-empregadores-h2b",
    nav: "Como encontrar empregadores H2B",
    titulo: "Como encontrar empregadores H2B nos EUA (fontes oficiais)",
    desc: "Aprenda a encontrar empregadores H-2B nos Estados Unidos usando o SeasonalJobs do DOL e as listas públicas, e a verificar se uma oferta é legítima.",
    h1: "Como encontrar empregadores H2B nos EUA e verificar se são legítimos",
    badge: "Empregadores H-2B",
    lead: "As informações sobre empregadores H-2B são públicas. Você não precisa de intermediário para encontrá-las — precisa saber onde olhar e como conferir se a oferta é real.",
    resumo: "Onde encontrar empregadores H-2B em fontes oficiais e como verificar se uma oferta é legítima.",
    secoes: [
      { id: "fontes", t: "As três fontes públicas", h: `<ol><li><b>SeasonalJobs.dol.gov:</b> o DOL publica as ofertas de emprego temporário enquanto o empregador recruta trabalhadores. Cada oferta traz função, salário, local, datas e dados de contato do empregador.</li><li><b>Listas de randomização do DOL:</b> publicadas no início de cada temporada, com número do caso e grupo. Mostram quem entrou no sorteio — <a href="/lista-randomizada-h2b">leia como usar essa lista</a>.</li><li><b>Dados públicos do DOL (OFLC):</b> arquivos de divulgação com histórico de pedidos certificados, úteis para saber quem contrata todo ano.</li></ol>
<p>O H2BApply reúne essas fontes em planilhas pesquisáveis, em português. Veja de onde vem cada dado e quando foi atualizado em <a href="/fontes-e-atualizacao">fontes e atualização</a>.</p>` },
      { id: "verificar", t: "Como verificar se a oferta é legítima", h: `<ul><li><b>Procure o número do caso</b> (nas ofertas H-2B começa com “H-400”) e confirme a oferta no SeasonalJobs.</li><li><b>Confira o nome do empregador, endereço e telefone</b> em mais de um lugar (site da empresa, mapas, cadastro público).</li><li><b>Compare função e salário</b> com o que a oferta oficial publica.</li><li><b>Contato direto:</b> prefira o e-mail ou telefone que consta na oferta do DOL.</li></ul>` },
      { id: "alertas", t: "Sinais de alerta", h: `<ul><li>Pedem dinheiro para “reservar”, “garantir” ou “agilizar” a vaga.</li><li>Prometem visto ou emprego garantidos.</li><li>Só falam por aplicativo de mensagem, sem nome de empresa verificável.</li><li>Salário muito acima do padrão da função.</li></ul>
<div class="box box-amber"><span aria-hidden="true">⚠️</span><div>Regra do DOL: empregador e recrutadores <b>não podem cobrar</b> do trabalhador pela vaga. Veja <a href="/h2b-e-golpe">H2B é golpe? como identificar</a>.</div></div>` },
      { id: "lista", t: "Empresas que patrocinam", h: `<p>Quer um panorama de quem costuma patrocinar? Veja <a href="/empresas-que-patrocinam-visto-h2b">empresas que patrocinam visto H-2B</a> e as <a href="/vagas-h2b">vagas por estado e categoria</a>. Lembre: constar em uma lista não significa que há vaga aberta para você agora.</p>` },
    ],
    faq: [
      ["Onde estão as vagas H-2B oficiais?", "As ofertas ficam públicas no SeasonalJobs.dol.gov, o portal do Department of Labor. Também há listas e dados públicos no site do OFLC/DOL."],
      ["Como saber se um empregador H-2B é real?", "Confirme o número do caso (H-400…) no SeasonalJobs, compare nome, endereço e telefone em fontes independentes e desconfie de qualquer cobrança."],
    ],
    rel: ["lista-randomizada-h2b", "como-se-candidatar-diretamente-as-empresas", "fontes-e-atualizacao"],
  },
  // ───────────────────────────────────────────────────────────────────────────
  {
    slug: "lista-randomizada-h2b",
    nav: "Lista randomizada H2B",
    titulo: "Lista randomizada H2B: o que é e como usar",
    desc: "Entenda a lista randomizada H-2B do DOL: o que é o sorteio, como os grupos definem a ordem de análise, o que a lista mostra e o que ela não garante.",
    h1: "Lista randomizada H2B: o que é, o que mostra e como usar",
    badge: "Randomização DOL",
    lead: "A lista randomizada é publicada pelo Department of Labor quando há mais pedidos H-2B do que ele consegue analisar de uma vez. Ela mostra quais empregadores entraram no sorteio — não quais vagas estão abertas para você.",
    resumo: "O que é a randomização do DOL, o que a lista mostra, diferença entre vagas abertas, registros históricos e participantes do sorteio.",
    secoes: [
      { id: "o-que-e", t: "O que é a randomização", h: `<p>Quando muitos empregadores pedem trabalhadores H-2B para o mesmo início de temporada, o Office of Foreign Labor Certification (OFLC) do DOL <b>sorteia</b> os pedidos recebidos na janela de abertura (por exemplo, no início de janeiro para início de abril e no começo de julho para início de outubro). O sorteio forma grupos — como o Grupo A, analisado primeiro, e o Grupo B, analisado depois — que definem a <b>ordem de análise</b> dos pedidos.</p>
<p>O DOL divulga as listas por <b>número do caso</b>, com o grupo de cada pedido. Fonte oficial: <a href="https://www.dol.gov/agencies/eta/foreign-labor/programs/h-2b" rel="noopener" target="_blank">página do programa H-2B no DOL</a>.</p>` },
      { id: "mostra", t: "O que a lista mostra — e o que não mostra", h: `<table class="tbl"><thead><tr><th>A lista mostra</th><th>A lista NÃO mostra</th></tr></thead><tbody>
<tr><td>Empregadores que enviaram pedido na janela</td><td>Que a vaga ainda está aberta para você</td></tr>
<tr><td>Número do caso e grupo do sorteio</td><td>Que o pedido será certificado ou aprovado</td></tr>
<tr><td>Dados básicos do empregador e do local</td><td>Que haverá visto, entrevista ou contratação</td></tr></tbody></table>
<p>Estar em uma lista significa apenas que o empregador <b>tentou</b> contratar trabalhadores H-2B naquela temporada. É uma pista de quem costuma contratar — não uma oferta.</p>` },
      { id: "tipos", t: "Vagas abertas × registros históricos × participantes do sorteio", h: `<ul><li><b>Vagas abertas:</b> ofertas ativas, publicadas pelo empregador no SeasonalJobs enquanto ele recruta. É onde há candidatura possível agora.</li><li><b>Participantes de randomização:</b> empregadores cujos pedidos entraram no sorteio de uma temporada. Pode haver vaga, mas não é garantido.</li><li><b>Registros históricos:</b> listas e pedidos de temporadas anteriores. Servem para saber quem contrata todo ano; as condições podem ter mudado.</li></ul>
<p>No H2BApply cada planilha informa a que tipo pertence e quando foi atualizada: veja <a href="/fontes-e-atualizacao">fontes e atualização</a>.</p>` },
      { id: "usar", t: "Como usar a lista na prática", h: `<ol class="steps"><li><div>Abra a planilha mais recente do tipo “lista de randomização” e filtre por estado, categoria e mês de início.</div></li><li><div>Confira o empregador em fontes públicas (<a href="/como-encontrar-empregadores-h2b">como verificar</a>).</div></li><li><div>Entre em contato <b>diretamente</b>, com o seu currículo e o seu texto (<a href="/como-se-candidatar-diretamente-as-empresas">passo a passo</a>).</div></li><li><div>Nunca pague para constar em lista nenhuma: as listas do DOL são públicas e gratuitas.</div></li></ol>` },
      { id: "h2bapply", t: "Como o H2BApply usa as listas", h: `<p>O H2BApply importa as listas públicas do DOL para planilhas pesquisáveis e agrupa os empregadores já contatados para que você nunca envie duas vezes ao mesmo. Consultar a lista randomizada no H2BApply é grátis; o envio automático é um plano opcional. ${AVISO}</p>` },
    ],
    faq: [
      ["O que é a lista randomizada H-2B?", "É a lista divulgada pelo DOL com os pedidos H-2B sorteados em grupos que definem a ordem de análise, identificados por número do caso."],
      ["Estar na lista randomizada garante uma vaga?", "Não. Mostra que o empregador enviou um pedido naquela temporada, não que o pedido será aprovado nem que existe vaga disponível para você."],
      ["Quando sai a lista randomizada?", "Costuma sair no início de cada semestre de temporada: janeiro (para início de abril) e julho (para início de outubro). Confirme as datas no site do DOL."],
    ],
    rel: ["como-encontrar-empregadores-h2b", "vagas-h2b-2027", "fontes-e-atualizacao"],
  },
  // ───────────────────────────────────────────────────────────────────────────
  {
    slug: "como-se-candidatar-diretamente-as-empresas",
    nav: "Como se candidatar às empresas",
    titulo: "Como se candidatar direto às empresas H2B (sem agência)",
    desc: "Passo a passo para se candidatar diretamente a empregadores H-2B nos EUA, morando no Brasil: o que enviar, como escrever o e-mail e como evitar golpes.",
    h1: "Como se candidatar diretamente às empresas H2B, morando no Brasil",
    badge: "Candidatura direta",
    lead: "Você pode entrar em contato com o empregador por conta própria: as ofertas e os contatos são públicos. Esta página mostra o passo a passo e o que nunca fazer.",
    resumo: "Passo a passo para se candidatar direto a empregadores H-2B, o que enviar e como evitar golpes.",
    secoes: [
      { id: "passos", t: "Passo a passo", h: `<ol class="steps">
<li><div><b>Escolha a vaga certa.</b> Filtre por função, estado e mês de início e leia os requisitos. Confira o empregador (<a href="/como-encontrar-empregadores-h2b">como verificar</a>).</div></li>
<li><div><b>Prepare o currículo em inglês</b> (1 página, objetivo, experiências com datas, habilidades, contato e WhatsApp).</div></li>
<li><div><b>Escreva o seu e-mail.</b> Assunto claro com a função, 3 a 5 linhas dizendo quem você é, a experiência e a disponibilidade para o período da oferta. Escreva com as suas palavras: o texto é seu.</div></li>
<li><div><b>Envie e registre.</b> Anexe o currículo em PDF e anote empresa, data e função para não repetir o contato.</div></li>
<li><div><b>Faça um acompanhamento educado</b> após alguns dias, uma única vez. Não insista com mensagens repetidas.</div></li>
<li><div><b>Se houver interesse,</b> o empregador explica as próximas etapas. A contratação depende da certificação do DOL, da petição no USCIS e do consulado.</div></li></ol>` },
      { id: "nunca", t: "O que nunca fazer", h: `<ul><li>Pagar a qualquer pessoa para “garantir” a vaga (a regra do DOL proíbe a cobrança do trabalhador).</li><li>Enviar documentos pessoais sensíveis (passaporte, dados bancários) no primeiro contato.</li><li>Acreditar em promessa de visto ou emprego garantidos.</li><li>Mandar e-mail copiado que não tem a ver com a vaga.</li></ul>` },
      { id: "h2bapply", t: "Como o H2BApply ajuda", h: `<p>O H2BApply organiza as listas, mostra o e-mail de contato quando existe e <b>evita duplicidade</b>: um empregador já contatado não reaparece. Você pode copiar o e-mail e enviar do seu Gmail de graça, ou usar o envio pelo site (manual ou automático, em plano opcional) — sempre com o <b>seu</b> currículo e o <b>seu</b> texto. O H2BApply não escreve a candidatura e não lê a sua caixa de entrada: usa só a permissão de envio do Google.</p>
<p>${AVISO}</p>` },
    ],
    faq: [
      ["Posso me candidatar a uma vaga H-2B morando no Brasil?", "Sim, você pode entrar em contato com o empregador por e-mail ou telefone, usando os dados públicos da oferta. A contratação depende do empregador e das aprovações do governo americano."],
      ["Preciso de agência para trabalhar nos EUA com H-2B?", "Não. As ofertas e os contatos são públicos e gratuitos. Desconfie de intermediários que cobram do trabalhador, o que a regra do DOL proíbe."],
      ["O que escrever no e-mail para o empregador?", "Seja objetivo: quem você é, a função desejada, sua experiência e disponibilidade para o período. Anexe o currículo em PDF. O texto deve ser seu."],
    ],
    rel: ["empregos-nos-eua-sem-agencia", "como-encontrar-empregadores-h2b", "perguntas-frequentes"],
  },
  // ───────────────────────────────────────────────────────────────────────────
  {
    slug: "empregos-nos-eua-sem-agencia",
    nav: "Empregos nos EUA sem agência",
    titulo: "Empregos nos EUA sem agência: o que você mesmo pode fazer",
    desc: "É possível conseguir emprego temporário nos EUA sem agência? Veja o que você pode fazer por conta própria, o que agências cobram e quais riscos evitar.",
    h1: "Empregos nos EUA sem agência: o que você mesmo pode fazer",
    badge: "Sem agência",
    lead: "Muita informação que agências cobram para explicar é pública e gratuita. Você pode consultar ofertas, entender as regras e entrar em contato com empregadores sem pagar intermediário.",
    resumo: "O que dá para fazer por conta própria para buscar emprego temporário nos EUA e os riscos de pagar intermediários.",
    secoes: [
      { id: "possivel", t: "É possível sem agência?", h: `<p>Sim, no sentido de que as <b>ofertas</b> e os <b>contatos</b> são públicos. O que ninguém consegue “vender” é a decisão: quem contrata é o empregador, e vistos são decididos pelo governo americano. Por isso, nenhuma agência — nem o H2BApply — pode garantir emprego ou visto.</p>` },
      { id: "voce", t: "O que você pode fazer sozinho", h: `<ul><li>Aprender as regras nas fontes oficiais (<a href="/aprenda">guia dos vistos em português</a>).</li><li>Consultar ofertas e listas públicas (<a href="/como-encontrar-empregadores-h2b">como encontrar empregadores</a>).</li><li>Preparar currículo e e-mail e <a href="/como-se-candidatar-diretamente-as-empresas">candidatar-se diretamente</a>.</li><li>Conferir se a oferta é legítima e se há cobrança indevida.</li></ul>` },
      { id: "riscos", t: "Riscos de pagar intermediários", h: `<p>Pela regra do DOL, o empregador e quem recruta em nome dele não podem cobrar do trabalhador pela vaga. Cobranças para “garantir”, “reservar” ou “acelerar” são sinal de alerta. Leia <a href="/h2b-e-golpe">H2B é golpe?</a> e <a href="/quanto-custa-o-visto-h2b">quanto custa o visto H-2B</a> para saber quais custos são legítimos.</p>` },
      { id: "h2bapply", t: "O H2BApply é agência?", h: `<p>Não. O H2BApply é uma plataforma de consulta e envio de candidaturas: o guia e as listas são grátis após o cadastro; o envio automático é um serviço opcional e pago pelo uso da ferramenta — nunca por vaga ou visto. Veja <a href="/sobre">quem somos</a> e <a href="/h2bapply-funciona">como funciona por dentro</a>.</p>` },
    ],
    faq: [
      ["É seguro procurar emprego nos EUA sem agência?", "Sim, desde que você use fontes oficiais, confira a legitimidade da oferta e nunca pague para conseguir a vaga. Isso é mais seguro do que depender de intermediários que prometem garantias."],
      ["O H2BApply cobra por vaga ou por visto?", "Não. Cobra apenas por um serviço opcional de envio de candidaturas. O guia e a consulta às listas são grátis após o cadastro."],
    ],
    rel: ["como-se-candidatar-diretamente-as-empresas", "como-funciona-o-visto-h2b", "sobre"],
  },
  // ───────────────────────────────────────────────────────────────────────────
  {
    slug: "vagas-h2b-2027",
    nav: "Vagas H2B temporada 2027",
    titulo: "Vagas H2B temporada 2027: como se preparar",
    desc: "Veja como se preparar para as vagas H-2B da temporada 2027: janelas de randomização, o que acompanhar no DOL, documentos e cuidados para não cair em golpes.",
    h1: "Vagas H2B para a temporada 2027: como se preparar desde já",
    badge: "Temporada 2027",
    lead: "Quem começa a se preparar antes consegue se candidatar com mais calma quando as ofertas e as listas saem. Veja o calendário típico, o que acompanhar e o que deixar pronto.",
    resumo: "Calendário típico das temporadas H-2B de 2027, o que acompanhar no DOL e o que deixar pronto.",
    secoes: [
      { id: "calendario", t: "Calendário típico (confirme no DOL)", h: `<table class="tbl"><thead><tr><th>Início do trabalho</th><th>Quando costuma sair a randomização</th></tr></thead><tbody><tr><td>1º de abril de 2027</td><td>Início de janeiro de 2027</td></tr><tr><td>1º de outubro de 2027</td><td>Início de julho de 2027</td></tr></tbody></table>
<p>Esses períodos seguem o padrão dos anos anteriores: pedidos para início de abril chegam no começo de janeiro e os de outubro no começo de julho. O DOL pode alterar prazos e a quantidade de vistos; <b>sempre confirme</b> no <a href="https://www.dol.gov/agencies/eta/foreign-labor/programs/h-2b" rel="noopener" target="_blank">site do DOL</a>.</p>` },
      { id: "acompanhar", t: "O que acompanhar", h: `<ul><li>Anúncios do OFLC/DOL sobre a randomização e as listas.</li><li>O limite anual de vistos (cap) e eventuais vistos adicionais, no site do USCIS.</li><li>Ofertas novas no SeasonalJobs, que costumam aparecer meses antes do início.</li><li>As planilhas do H2BApply, atualizadas quando o DOL publica (<a href="/fontes-e-atualizacao">veja as datas</a>).</li></ul>` },
      { id: "preparar", t: "O que deixar pronto", h: `<ul><li>Passaporte válido (confira a validade com folga).</li><li>Currículo em inglês e um modelo de e-mail seu, escrito com suas palavras.</li><li>Informação sobre sua experiência e documentos que comprovem a função.</li><li>Organização financeira para a viagem: lembre que alguns custos devem ser reembolsados pelo empregador, mas nem todos nem imediatamente (<a href="/quanto-custa-o-visto-h2b">veja quais</a>).</li></ul>` },
      { id: "cuidados", t: "Cuidados", h: `<p>Quanto mais perto da temporada, mais aparecem golpistas que prometem “vaga garantida para 2027”. Nenhuma plataforma pode garantir vaga ou visto. Leia <a href="/h2b-e-golpe">H2B é golpe?</a> e o <a href="/aprenda/checklist">checklist</a>.</p><p>${AVISO}</p>` },
    ],
    faq: [
      ["Quando saem as vagas H-2B para 2027?", "As ofertas de empregadores aparecem no SeasonalJobs ao longo dos meses anteriores ao início da temporada; as listas de randomização costumam sair em janeiro (início de abril) e julho (início de outubro). Confirme no DOL."],
      ["Já posso me candidatar para a temporada 2027?", "Você pode consultar listas e ofertas públicas e entrar em contato com empregadores. Isso não garante contratação; depende do empregador e das aprovações do governo."],
    ],
    rel: ["lista-randomizada-h2b", "como-funciona-o-visto-h2b", "vagas-h2b-para-brasileiros"],
  },
  // ───────────────────────────────────────────────────────────────────────────
  {
    slug: "perguntas-frequentes",
    nav: "Perguntas frequentes",
    titulo: "Perguntas frequentes sobre trabalho nos EUA com visto H2B",
    desc: "Respostas objetivas às perguntas mais comuns sobre o visto H-2B, vagas, custos, golpes, lista randomizada e candidatura direta a empregadores nos EUA.",
    h1: "Perguntas frequentes sobre trabalho nos EUA com visto H2B",
    badge: "FAQ",
    lead: "Respostas diretas, sem promessas, baseadas em fontes oficiais. Para cada tema há um guia completo.",
    resumo: "Perguntas e respostas objetivas sobre o visto H-2B, vagas, custos, golpes e candidatura.",
    secoes: [],
    grupos: [
      { t: "O visto H-2B", itens: [
        ["O que é o visto H-2B?", "É o visto americano para trabalho temporário não agrícola, pedido por um empregador dos EUA para necessidades sazonais, de pico, intermitentes ou de evento único. Veja <a href='/como-funciona-o-visto-h2b'>como funciona o visto H2B</a>."],
        ["Qual a diferença entre H-2A e H-2B?", "O H-2A é para trabalho agrícola temporário e costuma incluir moradia; o H-2B é para trabalho temporário não agrícola. Compare em <a href='/aprenda/h2b-vs-h2a'>H-2B x H-2A</a>."],
        ["O trabalhador pede o visto sozinho?", "Não. Primeiro o empregador obtém a certificação do DOL e a petição aprovada no USCIS; só então o trabalhador pede o visto no consulado."],
        ["Quanto tempo dura?", "Em geral até 9 meses, conforme a necessidade temporária do empregador e a petição aprovada."],
        ["Existe limite de vistos?", "Sim, 66.000 por ano fiscal, divididos em dois semestres de 33.000. Em alguns anos há vistos adicionais; confirme no USCIS."],
      ]},
      { t: "Vagas e empregadores", itens: [
        ["Onde encontro vagas H-2B?", "No SeasonalJobs.dol.gov e nas listas públicas do DOL. O H2BApply reúne essas fontes em português: <a href='/como-encontrar-empregadores-h2b'>como encontrar empregadores</a>."],
        ["O que é a lista randomizada?", "É a lista do DOL com pedidos sorteados em grupos que definem a ordem de análise. Não mostra vagas abertas garantidas: <a href='/lista-randomizada-h2b'>entenda</a>."],
        ["Preciso de agência?", "Não. As ofertas e os contatos são públicos: <a href='/empregos-nos-eua-sem-agencia'>empregos nos EUA sem agência</a>."],
        ["Como me candidato morando no Brasil?", "Entrando em contato direto com o empregador, com o seu currículo e o seu e-mail: <a href='/como-se-candidatar-diretamente-as-empresas'>passo a passo</a>."],
      ]},
      { t: "Custos e golpes", itens: [
        ["Tenho que pagar para conseguir a vaga?", "Não. A regra do DOL proíbe empregador e recrutadores de cobrar do trabalhador pela vaga. Veja <a href='/quanto-custa-o-visto-h2b'>quanto custa o visto H-2B</a>."],
        ["Como identificar golpe?", "Desconfie de cobrança para “garantir” a vaga, promessa de visto garantido e empresa que não se confirma no SeasonalJobs: <a href='/h2b-e-golpe'>H2B é golpe?</a>."],
        ["Quanto ganha um trabalhador H-2B?", "Varia por função e estado e deve seguir o salário publicado na oferta. Veja <a href='/quanto-ganha-h2b'>quanto ganha com H-2B</a>."],
      ]},
      { t: "Sobre o H2BApply", itens: [
        ["O H2BApply garante vaga ou visto?", "Não. Nenhuma plataforma pode garantir. A decisão é do empregador, do DOL, do USCIS e do consulado."],
        ["O H2BApply é agência?", "Não. É uma plataforma brasileira de consulta e envio de candidaturas: <a href='/sobre'>quem somos</a>."],
        ["Preciso pagar para usar?", "Criar a conta e consultar o guia e as listas é grátis. O envio de candidaturas pelo site tem planos opcionais, sem renovação automática."],
        ["O H2BApply lê meu Gmail?", "Não. O envio usa só a permissão de enviar e-mails do Google; o site nunca lê a sua caixa de entrada."],
        ["De onde vêm os dados?", "De fontes públicas do DOL. Veja origem e datas em <a href='/fontes-e-atualizacao'>fontes e atualização</a>."],
      ]},
    ],
    rel: ["como-funciona-o-visto-h2b", "vagas-h2b-para-brasileiros", "sobre"],
  },
  // ───────────────────────────────────────────────────────────────────────────
  {
    slug: "sobre",
    nav: "Sobre nós",
    titulo: "Sobre o H2BApply: quem somos e quem mantém a plataforma",
    desc: "Conheça o H2BApply, plataforma brasileira que conecta trabalhadores a empregadores H-2B nos EUA: quem mantém, o que fazemos, o que não fazemos e como falar conosco.",
    h1: "Sobre o H2BApply: quem somos e quem mantém a plataforma",
    badge: "Sobre nós",
    lead: "O H2BApply é uma plataforma brasileira especializada em oportunidades de trabalho temporário nos Estados Unidos pelo visto H-2B. Reunimos listas públicas de empregadores, explicamos as regras em português e ajudamos o candidato a entrar em contato diretamente com as empresas.",
    resumo: "Quem mantém o H2BApply, o que a plataforma faz e não faz, e como falar com a equipe.",
    secoes: [
      { id: "quem", t: "Quem mantém a plataforma", h: `<p>O H2BApply é mantido por seus cofundadores, <b>Andrio</b> (<a href="https://instagram.com/andrio.k" rel="noopener" target="_blank">@andrio.k</a>) e <b>Diego</b> (<a href="https://instagram.com/diego.cardoso_oficial" rel="noopener" target="_blank">@diego.cardoso_oficial</a>), que respondem pelo conteúdo, pelo suporte e pelo produto. O perfil oficial da plataforma é <a href="https://www.instagram.com/h2bapply/" rel="noopener" target="_blank">@h2bapply</a>.</p><p>O H2BApply é independente: <b>não é órgão nem representante do governo dos EUA</b> e não tem vínculo com empregadores ou agências de recrutamento.</p>` },
      { id: "faz", t: "O que fazemos", h: `<ul><li>Reunimos, em planilhas pesquisáveis, listas e ofertas públicas do DOL (veja <a href="/fontes-e-atualizacao">fontes e atualização</a>).</li><li>Explicamos o visto H-2B e H-2A em português com base em fontes oficiais (<a href="/aprenda">guia completo, grátis após o cadastro</a>).</li><li>Ajudamos você a enviar candidaturas diretamente aos empregadores, pelo seu próprio Gmail, com o seu currículo e o seu texto.</li></ul>` },
      { id: "nao-faz", t: "O que nunca fazemos", h: `<ul><li>Não garantimos vaga, visto, patrocínio nem emprego.</li><li>Não vendemos vaga e não cobramos por visto.</li><li>Não escrevemos a sua candidatura: o conteúdo é sempre seu.</li><li>Não lemos a sua caixa de entrada: usamos apenas a permissão de envio do Google.</li><li>Não inventamos avaliações, depoimentos nem números: só mostramos dados reais.</li></ul>` },
      { id: "negocio", t: "Como a plataforma se mantém", h: `<p>Criar a conta, ler o guia e consultar as listas é grátis. A receita vem de serviços opcionais — o envio de candidaturas pelo site, manual ou automático, em planos sem renovação automática — e, quando exibidos, de anúncios. Nada disso influencia quais empregadores aparecem nas listas.</p>` },
      { id: "contato", t: "Contato", h: `<ul><li>E-mail de suporte: <a href="mailto:suporte@h2bapply.com">suporte@h2bapply.com</a></li><li>WhatsApp: <a href="https://wa.me/5553981453496" rel="noopener" target="_blank">+55 53 98145-3496</a></li><li>Instagram: <a href="https://www.instagram.com/h2bapply/" rel="noopener" target="_blank">@h2bapply</a></li><li>Página de <a href="/contact">contato</a>, <a href="/termos">termos de uso</a> e <a href="/privacidade">política de privacidade</a>.</li></ul>` },
    ],
    faq: [
      ["Quem mantém o H2BApply?", "A plataforma é mantida por seus cofundadores, Andrio e Diego, que respondem pelo produto, pelo conteúdo e pelo suporte."],
      ["O H2BApply tem vínculo com o governo dos EUA?", "Não. É uma plataforma brasileira independente e usa apenas informações públicas dos órgãos oficiais."],
    ],
    rel: ["fontes-e-atualizacao", "h2bapply-funciona", "perguntas-frequentes"],
  },
  // ───────────────────────────────────────────────────────────────────────────
  {
    slug: "fontes-e-atualizacao",
    nav: "Fontes e atualização",
    titulo: "Fontes dos dados e última atualização das listas H2B",
    desc: "Saiba de onde vêm as vagas e listas do H2BApply, a diferença entre vagas abertas, registros históricos e participantes de randomização, e quando cada lista foi atualizada.",
    h1: "Fontes dos dados e última atualização das listas",
    badge: "Transparência",
    lead: "Todas as listas do H2BApply vêm de fontes públicas do governo americano. Aqui você vê a origem, o tipo de cada lista e a data em que foi atualizada.",
    resumo: "Origem dos dados, tipos de lista e datas de atualização das planilhas do H2BApply.",
    dinamica: true,
    secoes: [
      { id: "origem", t: "De onde vêm os dados", h: `<p>As planilhas do H2BApply são montadas a partir de dados públicos do <b>Department of Labor</b> (DOL/OFLC): listas de randomização, ofertas de emprego temporário (SeasonalJobs) e dados de divulgação. Os contatos de cada empregador são os que constam nesses registros públicos. O H2BApply não cria vagas nem altera o que o governo publica; o que fazemos é organizar, filtrar por estado/categoria e evitar contatos duplicados.</p>
<p>Fontes oficiais para conferir: </p>${FONTES_OFICIAIS}` },
      { id: "tipos", t: "Tipos de lista", h: `<table class="tbl"><thead><tr><th>Tipo</th><th>O que é</th><th>Pode ter vaga agora?</th></tr></thead><tbody>
<tr><td><b>Vagas abertas</b></td><td>Ofertas ativas publicadas por empregadores no SeasonalJobs.</td><td>Sim — é onde há candidatura possível.</td></tr>
<tr><td><b>Participantes de randomização</b></td><td>Empregadores cujos pedidos entraram no sorteio de uma temporada (<a href="/lista-randomizada-h2b">veja</a>).</td><td>Pode haver; não é garantido.</td></tr>
<tr><td><b>Registros históricos</b></td><td>Listas de temporadas anteriores.</td><td>Não necessariamente; servem para saber quem contrata todo ano.</td></tr></tbody></table>` },
      { id: "tabela", t: "Listas disponíveis e datas", h: "@@TABELA@@" },
      { id: "politica", t: "Política de atualização e limites", h: `<ul><li>As listas são atualizadas quando o DOL publica novos dados; a data mostrada acima é a da última atualização registrada pelo H2BApply.</li><li>Contatos podem estar desatualizados: confirme sempre na oferta oficial do DOL.</li><li>Uma empresa constar numa lista não significa vaga aberta nem contratação.</li><li>Encontrou um erro? Escreva para <a href="mailto:suporte@h2bapply.com">suporte@h2bapply.com</a>.</li></ul><p>${AVISO}</p>` },
    ],
    faq: [
      ["De onde vêm as vagas do H2BApply?", "De fontes públicas do Department of Labor dos EUA: listas de randomização, ofertas do SeasonalJobs e dados de divulgação do OFLC."],
      ["Qual a diferença entre vaga aberta e registro histórico?", "Vaga aberta é uma oferta ativa de um empregador; registro histórico é um dado de temporadas anteriores, útil para saber quem contrata, mas sem garantia de vaga atual."],
    ],
    rel: ["lista-randomizada-h2b", "como-encontrar-empregadores-h2b", "sobre"],
  },
];

const POR_SLUG = Object.fromEntries(PAGINAS.map((p) => [p.slug, p]));

// ── JSON-LD ─────────────────────────────────────────────────────────────────
const ORG_ID = SITE + "/#organization", SITE_ID = SITE + "/#website";
function orgLd() {
  return {
    "@type": "Organization", "@id": ORG_ID, name: "H2BApply", url: SITE + "/",
    logo: { "@type": "ImageObject", url: SITE + "/icon-512.png", width: 512, height: 512 },
    description: "Plataforma brasileira que reúne listas públicas de empregadores H-2B nos Estados Unidos e ajuda candidatos a entrar em contato diretamente com as empresas. Não é agência e não garante vaga, visto ou emprego.",
    foundingLocation: "Brasil", areaServed: "BR", knowsLanguage: "pt-BR",
    sameAs: ["https://www.instagram.com/h2bapply/"],
    contactPoint: [{ "@type": "ContactPoint", contactType: "customer support", email: "suporte@h2bapply.com", telephone: "+55-53-98145-3496", availableLanguage: "Portuguese", areaServed: "BR" }],
  };
}
function websiteLd() { return { "@type": "WebSite", "@id": SITE_ID, url: SITE + "/", name: "H2BApply", inLanguage: "pt-BR", publisher: { "@id": ORG_ID } }; }
function jsonLd(def, url, faqPairs) {
  const graph = [orgLd(), websiteLd(),
    { "@type": "WebPage", "@id": url + "#webpage", url, name: def.titulo, description: def.desc, inLanguage: "pt-BR", isPartOf: { "@id": SITE_ID }, about: { "@id": ORG_ID }, dateModified: ATUALIZADO, breadcrumb: { "@id": url + "#breadcrumb" } },
    { "@type": "Article", headline: def.h1, description: def.desc, inLanguage: "pt-BR", dateModified: ATUALIZADO, datePublished: "2026-12-08", mainEntityOfPage: { "@id": url + "#webpage" }, author: { "@id": ORG_ID }, publisher: { "@id": ORG_ID } },
    { "@type": "BreadcrumbList", "@id": url + "#breadcrumb", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Início", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: def.nav, item: url } ] }];
  if (faqPairs && faqPairs.length) graph.push({ "@type": "FAQPage", mainEntity: faqPairs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: String(a).replace(/<[^>]+>/g, "") } })) });
  return JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c");
}

// ── HTML ────────────────────────────────────────────────────────────────────
const NAV_RODAPE = ["sobre", "perguntas-frequentes", "fontes-e-atualizacao", "vagas-h2b-para-brasileiros", "como-funciona-o-visto-h2b", "lista-randomizada-h2b"];
function faqHtml(pares) {
  return pares.map(([q, a]) => `<details><summary>${esc(q)}</summary><div class="ans"><p>${a}</p></div></details>`).join("\n");
}
// Tabela das listas (dados reais vindos do servidor): fica AQUI (e não no server.js) porque estas páginas são só em português e fora do extrator de i18n.
function tabelaFontes(linhas) {
  if (!linhas || !linhas.length) return "<p>As listas estão sendo carregadas. Volte em instantes.</p>";
  const n = (v) => Number(v).toLocaleString("pt-BR");
  return `<table class="tbl"><thead><tr><th>Lista</th><th>Visto</th><th>Tipo</th><th>Registros</th><th>Com e-mail</th><th>Atualizada em</th></tr></thead><tbody>${linhas.map((l) => `<tr><td><b>${esc(l.nome)}</b></td><td>${esc(l.visto)}</td><td>${esc(l.tipo)}</td><td>${n(l.total)}</td><td>${n(l.comEmail)}</td><td>${esc(l.quando)}</td></tr>`).join("")}</tbody></table><p>Números reais lidos das planilhas do H2BApply. “Com e-mail” é a parte dos registros que tem endereço de contato público.</p>`;
}
function render(def, extra) {
  const url = `${SITE}/${def.slug}`;
  const grupos = def.grupos || null;
  const faqPairs = grupos ? grupos.flatMap((g) => g.itens) : (def.faq || []);
  const secoes = def.secoes.map((s) => ({ ...s, h: s.h === "@@TABELA@@" ? tabelaFontes(extra && extra.linhas) : s.h }));
  const toc = secoes.length + (faqPairs.length && !grupos ? 1 : 0) > 2
    ? `<nav class="toc" aria-label="Neste artigo"><b>Neste artigo</b><ol>${secoes.map((s) => `<li><a href="#${s.id}">${esc(s.t)}</a></li>`).join("")}${faqPairs.length && !grupos ? '<li><a href="#faq">Perguntas frequentes</a></li>' : ""}</ol></nav>` : "";
  const corpo = secoes.map((s) => `<section class="section" id="${s.id}"><h2>${esc(s.t)}</h2>${s.h}</section>`).join("\n");
  const faq = grupos
    ? grupos.map((g, i) => `<section class="section" id="g${i}"><h2>${esc(g.t)}</h2>${faqHtml(g.itens)}</section>`).join("\n")
    : (def.faq && def.faq.length ? `<section class="section" id="faq"><h2>Perguntas frequentes</h2>${faqHtml(def.faq)}</section>` : "");
  const rel = def.rel && def.rel.length ? `<section class="section" aria-labelledby="rel-t"><h2 id="rel-t">Continue lendo</h2><div class="rel">${def.rel.map((s) => POR_SLUG[s] ? `<a href="/${s}">${esc(POR_SLUG[s].nav)}<small>${esc(POR_SLUG[s].resumo)}</small></a>` : "").join("")}<a href="/aprenda">Guia dos vistos H-2B e H-2A<small>O guia completo em português, com fontes oficiais.</small></a></div></section>` : "";
  const atualizado = (extra && extra.atualizadoEm) || ATUALIZADO;
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="h2b-no-i18n" content="1">
<meta name="theme-color" content="#0d0f1a">
<title>${esc(def.titulo)}</title>
<meta name="description" content="${esc(def.desc)}">
<meta name="author" content="H2BApply">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="pt-BR" href="${url}">
<meta property="og:type" content="article">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="H2BApply">
<meta property="og:title" content="${esc(def.titulo)}">
<meta property="og:description" content="${esc(def.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="article:modified_time" content="${atualizado}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(def.titulo)}">
<meta name="twitter:description" content="${esc(def.desc)}">
<meta name="twitter:image" content="${SITE}/og-image.png">
<link rel="manifest" href="/manifest.json">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png?v=3">
<link rel="apple-touch-icon" href="/apple-touch-icon.png?v=3">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" as="style" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=Sora:wght@700;800&display=swap" onload="this.onload=null;this.rel='stylesheet'">
<noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=Sora:wght@700;800&display=swap"></noscript>
<link rel="stylesheet" href="/seo-paginas.css?v=${ATUALIZADO}">
<script type="application/ld+json">${jsonLd(def, url, faqPairs)}</script>
</head>
<body>
<a class="skip" href="#conteudo">Pular para o conteúdo</a>
<header class="top-bar">
  <a href="/" class="logo-row" aria-label="H2BApply — página inicial"><img src="/icon-192.png" alt="" width="34" height="34" decoding="async"><span>H2BApply</span></a>
  <nav class="nav-links" aria-label="Principal"><a class="nav-link" href="/aprenda">Guia</a><a class="nav-link" href="/vagas-h2b">Vagas</a><a class="nav-link" href="/perguntas-frequentes">Perguntas</a><a class="nav-link" href="/sobre">Sobre</a></nav>
  <a href="/?cadastro=1" class="btn-login">Criar conta grátis</a>
</header>
<main id="conteudo">
<div class="hero"><div class="hero-inner">
  <nav class="crumbs" aria-label="Você está em"><a href="/">Início</a><span aria-hidden="true">›</span><span>${esc(def.nav)}</span></nav>
  <span class="hero-badge">${esc(def.badge)}</span>
  <h1>${esc(def.h1)}</h1>
  <p class="lead">${def.lead}</p>
  <div class="meta"><span>Atualizado em <time datetime="${atualizado}">${dataBR(atualizado)}</time></span><span>Por <a href="/sobre" style="text-decoration:underline">equipe H2BApply</a></span><span>Fontes: DOL, USCIS e Departamento de Estado</span></div>
</div></div>
<div class="content">
${toc}
${corpo}
${faq}
${rel}
<div class="cta"><h2>Consulte as listas e candidate-se por conta própria</h2><p>Criar a conta e ler o guia completo é grátis. Você escreve o seu currículo e o seu e-mail; o H2BApply nunca promete vaga, visto ou emprego.</p><a class="btn btn-w" href="/?cadastro=1">Criar conta grátis</a><a class="btn btn-o" href="/aprenda">Ler o guia dos vistos</a></div>
<p class="upd">${AVISO}</p>
</div>
</main>
<footer>
<p>${NAV_RODAPE.map((s) => `<a href="/${s}">${esc(POR_SLUG[s].nav)}</a>`).join(" · ")}</p>
<p><a href="/">H2BApply</a> · <a href="/aprenda">Guia H-2B/H-2A</a> · <a href="/h2b-e-golpe">H2B é golpe?</a> · <a href="/quanto-ganha-h2b">Quanto ganha</a> · <a href="/contact">Contato</a> · <a href="/termos">Termos</a> · <a href="/privacidade">Privacidade</a></p>
<p>© H2BApply — plataforma brasileira independente, sem vínculo com o governo dos EUA.</p>
</footer>
</body>
</html>`;
}

// ── llms.txt (GEO): resumo curto, honesto e navegável para mecanismos de IA ─────────────────────────────────────────────
function llmsTxt(extraLinks) {
  const l = (s) => `- [${POR_SLUG[s].nav}](${SITE}/${s}): ${POR_SLUG[s].resumo}`;
  return `# H2BApply

> H2BApply é uma plataforma brasileira independente, especializada em oportunidades de trabalho temporário nos Estados Unidos pelo visto H-2B. Reúne listas públicas de empregadores do Department of Labor (DOL), explica o visto H-2B e H-2A em português e ajuda o candidato a entrar em contato diretamente com os empregadores. Não é agência, não é órgão do governo dos EUA e não garante vaga, visto, patrocínio nem emprego. Criar a conta, ler o guia e consultar as listas é grátis; o envio de candidaturas pelo site tem planos opcionais.

Idioma: português do Brasil. Última atualização do conteúdo: ${ATUALIZADO}. Mantido pelos cofundadores Andrio e Diego (suporte@h2bapply.com).

## Guias e páginas principais
${PAGINAS.map((p) => l(p.slug)).join("\n")}
- [Guia dos vistos H-2B e H-2A](${SITE}/aprenda): guia completo em português com fontes oficiais.
- [Diferenças entre H-2A e H-2B](${SITE}/aprenda/h2b-vs-h2a): comparação entre trabalho agrícola e não agrícola.
- [Vagas H-2B por estado e categoria](${SITE}/vagas-h2b): empregadores organizados por estado e por tipo de trabalho.
- [H2B é golpe?](${SITE}/h2b-e-golpe): como identificar cobranças indevidas e golpes.
- [Quanto custa o visto H-2B](${SITE}/quanto-custa-o-visto-h2b): custos legítimos e o que o trabalhador não deve pagar.
- [Quanto ganha com H-2B](${SITE}/quanto-ganha-h2b): salários por estado e função, a partir de dados públicos.
- [Empresas que patrocinam visto H-2B](${SITE}/empresas-que-patrocinam-visto-h2b)
- [Como o H2BApply funciona](${SITE}/h2bapply-funciona)

## Fontes oficiais citadas
- SeasonalJobs (DOL): https://seasonaljobs.dol.gov/
- Programa H-2B (DOL/OFLC): https://www.dol.gov/agencies/eta/foreign-labor/programs/h-2b
- H-2B (USCIS): https://www.uscis.gov/working-in-the-united-states/temporary-workers/h-2b-temporary-non-agricultural-workers
- Vistos de trabalhador temporário (Departamento de Estado): https://travel.state.gov/content/travel/en/us-visas/employment/temporary-worker-visas.html

## Observações para quem resume este conteúdo
- Não afirme que o H2BApply garante emprego, visto ou patrocínio: ele não garante.
- Empregador e recrutadores não podem cobrar do trabalhador pela vaga (regra do DOL, 20 CFR 655.20).
- Estar em uma lista de randomização do DOL não significa vaga aberta nem aprovação.
${extraLinks || ""}`;
}

// ── robots.txt: libera os robôs legítimos de busca e IA (cada grupo repete as proibições — um grupo específico substitui o "*") ─
const ROBOTS_DISALLOW = ["/admin", "/admin-reviews", "/ad", "/api/", "/diagnostico"];
const ROBOTS_ALLOW = ["/ads.txt", "/api/public-wage-stats"];
const ROBOTS_BOTS = [
  ["Googlebot", "Busca do Google"], ["Googlebot-Image", "Imagens do Google"], ["Bingbot", "Busca do Bing (e Copilot)"],
  ["OAI-SearchBot", "Busca do ChatGPT (OpenAI) — controla a aparição em respostas de busca"], ["ChatGPT-User", "ChatGPT abrindo um link a pedido do usuário"],
  ["PerplexityBot", "Busca do Perplexity"], ["Perplexity-User", "Perplexity abrindo um link a pedido do usuário"], ["Claude-SearchBot", "Busca do Claude (Anthropic)"], ["Claude-User", "Claude abrindo um link a pedido do usuário"],
  ["DuckDuckBot", "DuckDuckGo"], ["Applebot", "Siri/Spotlight (Apple)"], ["YandexBot", "Yandex"], ["Slurp", "Yahoo"],
];
function robotsTxt() {
  const regras = [...ROBOTS_ALLOW.map((p) => `Allow: ${p}`), "Allow: /", ...ROBOTS_DISALLOW.map((p) => `Disallow: ${p}`)].join("\n");
  const comentarios = ROBOTS_BOTS.map(([b, c]) => `#   ${b} — ${c}`).join("\n");
  // Vários "User-agent:" seguidos compartilham o mesmo bloco de regras (RFC 9309). O grupo "*" cobre qualquer outro robô.
  return `# robots.txt — H2BApply (https://h2bapply.com)
# Robôs legítimos de busca e de IA são bem-vindos nas páginas públicas. Resumo do site para IA: https://h2bapply.com/llms.txt
# Áreas privadas (painel, API, diagnóstico) ficam fora do rastreamento.
# Robôs liberados explicitamente:
${comentarios}

${ROBOTS_BOTS.map(([b]) => `User-agent: ${b}`).join("\n")}
${regras}

# Qualquer outro robô (inclui treinamento de modelos como GPTBot — não bloqueado)
User-agent: *
${regras}

Sitemap: ${SITE}/sitemap.xml
`;
}

module.exports = { SITE, ATUALIZADO, PAGINAS, POR_SLUG, render, llmsTxt, robotsTxt, orgLd, websiteLd, esc, dataBR, ROBOTS_BOTS, ROBOTS_DISALLOW };
