/* ==========================================================================
   Manual e histórico de alterações
   Fonte única: a tela Manual (#/manual), a aba Histórico de alterações
   (#/manual/historico) e o CHANGELOG.md (gerado por tools/gerar-changelog.js).

   A cada versão nova:
   1. acrescente a versão no INÍCIO de HISTORICO (data, número, resumo e itens);
   2. nos itens, "secao" liga ao trecho do Manual que explica a função;
   3. atualize o texto do Manual (SECOES) — as seções citadas na última versão
      ganham o selo "Novo nesta versão" e o botão Manual avisa quem ainda não viu;
   4. rode: node tools/gerar-changelog.js  e  python3 tools/build-single.py
   ========================================================================== */
(function () {
  'use strict';

  /* ----- Manual: grupos e seções ----- */
  const GRUPOS = [
    { id: 'inicio', nome: 'Começando' },
    { id: 'biblioteca', nome: 'Biblioteca de requisitos' },
    { id: 'projeto', nome: 'Projeto' },
    { id: 'saidas', nome: 'Documentos e exportações' },
    { id: 'ferramenta', nome: 'Ferramenta' },
  ];

  const SECOES = [
    /* ---------------- Começando ---------------- */
    { id: 'o-que-e', grupo: 'inicio', titulo: 'O que é o Gap Analysis', html: `
      <p>É o lugar onde ficam <b>todos os requisitos</b> (a biblioteca) e os <b>projetos</b> de especificação. Em cada projeto você diz quais requisitos entram e em quais jornadas — o que fica de fora é o <b>gap</b>.</p>
      <ul>
        <li><b>Requisito</b>: uma regra ou campo do sistema (ex.: “CPF / CNPJ do segurado”), com código <span class="mono">REQ-001</span>, descrição, jornadas e bloco.</li>
        <li><b>Jornada</b>: a etapa do seguro em que o requisito vale (Cotação, Proposta, Apólice…).</li>
        <li><b>Bloco</b>: o assunto dentro da tela (Dados do segurado, Coberturas…).</li>
        <li><b>Ramo</b>: Auto, Residencial, Vida… Requisito sem ramo vale para todos.</li>
        <li><b>Projeto</b>: uma especificação. Mostra a cobertura (%), o gap, o que precisa ser desenvolvido, o status, as prioridades e as dependências.</li>
      </ul>
      <p>Primeiros passos: cadastre as <a href="#/configuracoes">jornadas, blocos e ramos</a>, crie os requisitos na <a href="#/requisitos">biblioteca</a>, crie um projeto e aloque os requisitos. Para ver funcionando, use <b>Exemplo de Transporte</b> na tela de Projetos.</p>` },
    { id: 'onde-fica', grupo: 'inicio', titulo: 'Onde fica cada coisa', html: `
      <ul>
        <li><b>Barra lateral, de cima para baixo:</b> <b>Novo projeto</b> e <b>Novo requisito</b>; <b>Projetos</b> e <b>Biblioteca de requisitos</b>; <b>Comparar projetos</b>; <b>Configurações</b>; <b>Aprender</b> (vídeos) e <b>Manual</b>; no fim, <b>Equipe</b> (arquivo compartilhado), <b>Arquivos</b> (backup), <b>Atalhos</b> e <b>Tema</b>.</li>
        <li><b>Barra do topo:</b> <b>Voltar</b> (ou Alt + ←), o caminho da tela atual, o <b>Manual</b> e <b>Baixar para usar offline</b>.</li>
        <li><b>Dentro do projeto, no topo:</b> Reunião, Prioridades, Dependências, Editar em lote, Especificação, Status executivo, Contratação, Excel, Editar e o menu <b>⋯</b> (duplicar, comparar, exportar árvore e CSV, excluir).</li>
        <li><b>Abaixo do resumo do projeto:</b> Lista, Árvore ou Blocos — três jeitos de ver os mesmos requisitos.</li>
        <li>No celular, a barra lateral fica recolhida: toque no ícone de menu no topo.</li>
      </ul>` },
    { id: 'dados', grupo: 'inicio', titulo: 'Onde ficam os dados, backup e uso offline', html: `
      <ul>
        <li>Tudo fica salvo <b>neste navegador, neste computador</b>. Nada vai para a internet.</li>
        <li><b>Exportar backup</b> (barra lateral › Arquivos) baixa um arquivo <span class="mono">.json</span> com tudo. <b>Importar backup</b> carrega esse arquivo — use para levar os dados para outra máquina ou guardar uma cópia. Importar <b>substitui</b> os dados atuais.</li>
        <li><b>Backup de qualquer versão</b>: um backup feito numa versão antiga da ferramenta (desde a v1.0) entra na versão atual <b>sem perder nada</b>. Ao importar, a ferramenta reconhece de qual versão ele veio e atualiza os dados (ex.: o status, que ficava no requisito até a v1.3, passa para cada projeto). Uma mensagem avisa quando o backup era de uma versão antiga e se algo precisou de ajuste. O backup traz o <b>número do formato</b> dos dados, para as próximas versões saberem como lê-lo.</li>
        <li><b>Baixar para usar offline</b> (no topo do site) baixa a ferramenta inteira num só arquivo HTML: abre com dois cliques, sem internet e sem instalar nada. Os dados de cada navegador são separados: para levá-los, exporte o backup no site e importe no arquivo baixado.</li>
        <li>Para trabalhar com outras pessoas nos mesmos dados, use a <a href="#/manual?secao=equipe">pasta da equipe</a>.</li>
      </ul>` },

    /* ---------------- Biblioteca ---------------- */
    { id: 'requisito', grupo: 'biblioteca', titulo: 'Cadastrar um requisito', html: `
      <ol>
        <li>Clique em <b>Novo requisito</b> (barra lateral ou dentro da biblioteca). Dentro de um projeto, o botão <b>Novo requisito</b> da lista cadastra e <b>já aloca</b> no projeto.</li>
        <li>Preencha o <b>nome</b>, o <b>bloco</b> (lista suspensa com busca; <b>Novo bloco</b> ao lado cria um sem sair da tela), as <b>jornadas</b> (uma ou mais) e os <b>ramos</b> (nenhum = geral).</li>
        <li>Marque <b>Existe no sistema core</b> e <b>Existe no cotador</b> (Sim, Não ou deixe sem informar).</li>
        <li>Escreva a <b>descrição</b> com o <a href="#/manual?secao=editor">editor com formatação</a> e salve (Ctrl+S).</li>
      </ol>
      <ul>
        <li><b>Regra de nome:</b> não dá para ter dois requisitos com o mesmo nome na mesma jornada e no mesmo bloco. Maiúsculas, acentos e espaços extras não contam como diferença.</li>
        <li><b>Duplicar</b> abre uma cópia preenchida para ajustar antes de salvar.</li>
        <li>O card <b>Projetos e status</b> mostra em quais projetos o requisito está, o status em cada um e os produtos afetados.</li>
      </ul>` },
    { id: 'editor', grupo: 'biblioteca', titulo: 'Descrição com formatação', html: `
      <ul>
        <li>Barra de ferramentas: desfazer/refazer, título e subtítulo, negrito, itálico, sublinhado, tachado, código, cor do texto, marca-texto, listas, recuo, citação, link, tabela, linha divisória, limpar formatação e tela cheia.</li>
        <li>Atalhos: Ctrl+B, Ctrl+I, Ctrl+U, Ctrl+K (link), Ctrl+E (código), Ctrl+Shift+H (marca-texto), Ctrl+Shift+8 e 7 (listas). Tab recua na lista e anda entre as células da tabela.</li>
        <li>Ao digitar no começo da linha: <span class="mono">- </span> lista, <span class="mono">1. </span> numerada, <span class="mono"># </span> título, <span class="mono">&gt; </span> citação.</li>
        <li>Colar do Word, Google Docs ou de páginas da web mantém negrito, listas, tabelas e links e descarta o resto.</li>
      </ul>` },
    { id: 'historico-req', grupo: 'biblioteca', titulo: 'Histórico e comentários do requisito', html: `
      <ul>
        <li>Cada requisito guarda o <b>histórico</b> de tudo o que mudou nele: quem mudou, quando e o quê — nome, jornadas, bloco, ramos, core, cotador, descrição (linha a linha), alocações nos projetos, status, prioridade, dependências, produtos retirados e backlog.</li>
        <li>Mudança só de formatação na descrição aparece como “somente a formatação foi alterada”.</li>
        <li><b>Comentários</b>: só texto, com autor e <b>data e hora automáticas</b>. Os feitos no modo reunião levam a marca <i>Reunião · projeto</i>.</li>
        <li>O nome do autor é pedido uma vez e fica guardado neste computador.</li>
      </ul>` },
    { id: 'biblioteca', grupo: 'biblioteca', titulo: 'Biblioteca: busca, filtros e ordem', html: `
      <ul>
        <li>Mostra todos os requisitos, agrupados por bloco (dá para desligar o agrupamento) e organizados por jornada.</li>
        <li>Busca por código, nome ou descrição. Tecla <b>/</b> leva à busca.</li>
        <li>Filtros por jornada, bloco, ramo, sistema core, cotador e uso (“sem projeto” mostra o que ainda não está em nenhum projeto). Veja <a href="#/manual?secao=filtros">Filtros</a>.</li>
        <li>Clique no cabeçalho da coluna para ordenar.</li>
      </ul>` },
    { id: 'transferir', grupo: 'biblioteca', titulo: 'Levar requisitos para outra máquina', html: `
      <p>Use para passar requisitos de um computador para outro sem levar projetos e sem substituir nada. É diferente do backup, que leva tudo e substitui os dados.</p>
      <ol>
        <li>Na máquina de origem, abra a <b>Biblioteca de requisitos</b> e clique em <b>Exportar requisitos</b>. Se houver filtros ou busca, escolha entre <b>só a lista filtrada</b> ou <b>todos</b>. Baixa um arquivo <span class="mono">.json</span>.</li>
        <li>O arquivo leva só o requisito puro: código, nome, descrição, jornadas, bloco, ramos, sistema core e cotador. <b>Projetos, alocações, status, prioridades, histórico e comentários ficam de fora.</b></li>
        <li>Na outra máquina, na biblioteca, clique em <b>Importar requisitos</b> e escolha o arquivo. A prévia mostra quantos requisitos vêm, quantos já existem aqui e quais nomes de jornada, bloco ou ramo não existem aqui.</li>
        <li>Os requisitos entram <b>no fim da biblioteca</b>, numerados a partir do último código criado aqui (se o último é REQ-040, o primeiro importado é REQ-041). O código antigo fica no histórico do requisito e na tela de ajuste (“era REQ-007”).</li>
        <li><b>Repetidos</b> (mesmo nome, bloco e jornada de um que já existe): escolha não importar ou importar como cópia, com “(importado)” no nome.</li>
      </ol>
      <p><b>Ajustar em lote depois da importação</b></p>
      <ul>
        <li>Logo depois de importar, abre a tela <b>Ajustar requisitos importados</b>. Ela continua disponível pelo aviso no topo da biblioteca até você concluir.</li>
        <li><b>Particularidades do arquivo</b>: cada jornada, bloco ou ramo do arquivo que não existe aqui aparece uma vez, com quantos requisitos o usam. Escolha <b>Criar aqui</b>, <b>usar um que já existe</b> (ex.: o bloco “Dados do cliente” vira o seu “Dados do segurado”) ou <b>Não usar</b>, e clique em <b>Aplicar</b>. Vale para todos os requisitos de uma vez.</li>
        <li><b>Requisitos importados</b>: marque os requisitos (ou todos) e mude em lote o <b>bloco</b>, <b>inclua ou tire jornadas e ramos</b>, e marque <b>sistema core</b> e <b>cotador</b>. Cada mudança fica no histórico do requisito.</li>
        <li><b>Concluir importação</b> tira a marca de importado. Nomes ainda sem decisão são descartados, com aviso antes.</li>
        <li>Também aceita um <b>backup completo</b> como arquivo de origem: só os requisitos são aproveitados.</li>
      </ul>` },

    /* ---------------- Projeto ---------------- */
    { id: 'projeto', grupo: 'projeto', titulo: 'Criar e editar um projeto', html: `
      <ol>
        <li>Clique em <b>Novo projeto</b>. Dê o nome, a descrição e escolha os <b>ramos</b> do projeto.</li>
        <li>O gap e a cobertura consideram os requisitos desses ramos <b>e os gerais</b>. Sem ramo, vale a biblioteca toda.</li>
      </ol>
      <ul>
        <li>No topo do projeto ficam a cobertura (%), os alocados, o gap e a cobertura por jornada. Clique numa jornada para filtrar a lista.</li>
        <li>Menu <b>⋯</b>: duplicar (leva alocações, produtos, prioridades e dependências; o status recomeça em “Em definição”), comparar, exportar e excluir.</li>
        <li>Requisito alocado que é de outro ramo aparece como <b>Outro ramo</b> e não entra na cobertura.</li>
      </ul>` },
    { id: 'alocar', grupo: 'projeto', titulo: 'Alocar requisitos no projeto (Lista)', html: `
      <ul>
        <li>Abas: <b>Gap</b> (o que ainda não está no projeto), <b>Alocados</b>, <b>Backlog</b> e <b>Todos</b>.</li>
        <li><b>Alocar</b> coloca o requisito em todas as jornadas dele. Clique numa jornada da linha para ligar ou desligar só aquela.</li>
        <li>A coluna <b>Alocação</b> diz se o requisito está no projeto: <b>No projeto</b> (em todas as jornadas dele), <b>Parcial</b> (em parte das jornadas), <b>Não alocado</b>, <b>Backlog</b> ou <b>Outro ramo</b>. Ela não tem a ver com a coluna <b>Status</b> ao lado, que diz em que pé está a escrita do requisito neste projeto (Em definição → Completo).</li>
        <li>Selecione vários (ou o bloco inteiro, pela caixa do cabeçalho do bloco) para alocar, remover, mover para o backlog ou <b>definir a prioridade</b> de uma vez.</li>
        <li>Na linha também mudam com um clique: <b>Status</b>, <b>Prioridade</b>, <b>Sistema core</b> e <b>Cotador</b>.</li>
        <li>As marcas <b>depende de N</b> e <b>necessário p/ N</b> levam às <a href="#/manual?secao=dependencias">dependências</a> do requisito.</li>
        <li>Toda ação mostra um aviso com <b>Desfazer</b>.</li>
      </ul>` },
    { id: 'lote', grupo: 'projeto', titulo: 'Editar em lote', html: `
      <ul>
        <li>Botão <b>Editar em lote</b> (ou tecla <b>E</b> no projeto): uma matriz requisito × jornada para marcar o que entra e o que sai.</li>
        <li>Agrupada por bloco; dá para marcar o bloco ou a jornada inteira.</li>
        <li>Antes de aplicar aparece a <b>prévia</b> das mudanças; depois, o aviso traz <b>Desfazer</b>.</li>
      </ul>` },
    { id: 'arvore-blocos', grupo: 'projeto', titulo: 'Árvore e mapa de blocos', html: `
      <ul>
        <li><b>Árvore</b>: projeto no topo → jornadas → blocos (com progresso, “faltam N”) → requisitos. Clique no bloco para abrir; o gap aparece tracejado e o <b>+</b> aloca na hora.</li>
        <li><b>Exportar árvore (HTML)</b> gera um organograma completo, tudo aberto, num arquivo que abre em qualquer navegador, com zoom, “Ajustar à tela”, arrastar e imprimir.</li>
        <li><b>Blocos</b>: mapa bloco × jornada, cada célula com alocados/total colorida pela cobertura. Clique numa célula ou num bloco para abrir a lista já filtrada.</li>
      </ul>` },
    { id: 'produtos', grupo: 'projeto', titulo: 'Produtos afetados por bloco', html: `
      <ul>
        <li>Dentro do projeto, cada bloco pode listar os produtos (código – nome) que ele afeta. Clique na etiqueta <b>Produtos</b> no cabeçalho do bloco (lista ou mapa) ou em <b>Produtos por bloco</b> no topo do projeto.</li>
        <li><b>Retirar um produto de um requisito</b> (só naquele projeto): no requisito, card <i>Projetos e status</i>, clique no produto. Na lista do projeto o requisito ganha a marca <b>−1</b>.</li>
        <li>Os produtos aparecem na especificação, no Excel e no CSV.</li>
      </ul>` },
    { id: 'core-cotador', grupo: 'projeto', titulo: 'Desenvolvimento: sistema core e cotador', html: `
      <ul>
        <li><b>Existe no sistema core</b> e <b>Existe no cotador</b> ficam no requisito (valem para todos os projetos): Sim, Não ou não informado.</li>
        <li>Na lista do projeto aparecem como <b>No core</b> / <b>A desenvolver (core)</b> e <b>No cotador</b> / <b>A desenvolver (cotador)</b>. Clique na etiqueta para mudar.</li>
        <li>O painel <b>Desenvolvimento</b> mostra, dos alocados, quantos são a desenvolver no core, quantos já existem no core e quantos não foram avaliados, e ao lado quantos são <b>a desenvolver no cotador</b> e quantos <b>já existem no cotador</b>, com uma barra para o core e outra para o cotador. Clique num indicador para filtrar a lista.</li>
      </ul>` },
    { id: 'status', grupo: 'projeto', titulo: 'Status do requisito no projeto', html: `
      <ul>
        <li><b>Em definição → Em aprovação → Revisão apontada por TI → Completo.</b></li>
        <li>O status é <b>por projeto</b>: o mesmo requisito pode estar Completo num projeto e Em definição em outro. Todo requisito alocado começa Em definição.</li>
        <li>Muda na lista do projeto, no modo reunião e no card <i>Projetos e status</i> do requisito.</li>
        <li>O painel <b>Requisitos por status</b> mostra onde focar a escrita; clique num status para filtrar.</li>
      </ul>` },
    { id: 'backlog', grupo: 'projeto', titulo: 'Backlog', html: `
      <ul>
        <li>Botão de arquivo na linha do requisito alocado (ou em lote): ele <b>continua no projeto e não vira gap</b>, mas fica para um segundo momento.</li>
        <li>Sai dos painéis de desenvolvimento e status e vai para a aba <b>Backlog</b>.</li>
        <li>Aparece marcado no Excel (aba própria), no CSV, na especificação e no status executivo.</li>
      </ul>` },
    { id: 'prioridades', grupo: 'projeto', titulo: 'Prioridades do projeto', html: `
      <ol>
        <li>No projeto, clique em <b>Prioridades</b>.</li>
        <li>Crie as prioridades com o nome que quiser (Prioridade 1, Alta, MVP…) ou comece com uma lista pronta. A <b>ordem</b> da lista é a ordem de importância; cada prioridade tem uma cor.</li>
        <li>No quadro, <b>arraste</b> os requisitos para a coluna da prioridade — ou clique na etiqueta do cartão.</li>
      </ol>
      <ul>
        <li>A prioridade vale <b>só neste projeto</b>: a biblioteca não muda, e o mesmo requisito pode ter prioridades diferentes em projetos diferentes.</li>
        <li>Na <b>lista do projeto</b>: coluna <b>Prioridade</b> (clique para mudar), filtro <b>Prioridade</b> e o botão <b>Definir prioridade</b> para vários selecionados.</li>
        <li>No <b>modo reunião</b> a prioridade aparece em cada requisito, muda com um clique e tem filtro.</li>
        <li>Excluir uma prioridade deixa os requisitos dela <b>sem prioridade</b> — nada é apagado. Toda mudança fica no histórico do requisito.</li>
        <li>Vai para o Excel e para a especificação.</li>
      </ul>` },
    { id: 'dependencias', grupo: 'projeto', titulo: 'Dependências entre requisitos', html: `
      <ol>
        <li>No projeto, clique em <b>Dependências</b>.</li>
        <li>Em <b>Criar dependência</b>, escolha o <b>requisito</b> e de qual ele <b>depende</b> (o pré-requisito, que precisa ser desenvolvido antes). As listas têm busca.</li>
        <li>Clique em <b>Criar dependência</b>. Para somar outro pré-requisito ao mesmo requisito, é só escolher o próximo.</li>
      </ol>
      <ul>
        <li>Vale <b>só neste projeto</b> e só entre requisitos alocados nele.</li>
        <li><b>Ciclos não são permitidos</b> (A depende de B e B depende de A, mesmo passando por outros). A lista já mostra quais não podem ser escolhidos e por quê.</li>
        <li><b>Ordem de desenvolvimento</b>: as etapas em que dá para desenvolver — a etapa 1 não depende de nada; cada etapa só depende das anteriores; dentro da etapa, pela prioridade.</li>
        <li><b>Pontos de atenção</b>, com correção em um clique: pré-requisito com prioridade menor do que quem depende dele, ou pré-requisito no backlog enquanto o outro está no escopo.</li>
        <li>Clique no × de um pré-requisito para remover a dependência. Tirar um requisito do projeto remove as dependências dele.</li>
        <li>Na lista do projeto e na reunião aparecem as marcas <b>depende de N</b> / <b>necessário p/ N</b>; o Excel e a especificação trazem <i>Depende de</i> e <i>Necessário para</i>.</li>
      </ul>` },
    { id: 'reuniao', grupo: 'projeto', titulo: 'Modo reunião', html: `
      <ul>
        <li>Botão <b>Reunião</b> no projeto: lista com letra grande para compartilhar a tela no Teams.</li>
        <li><b>Pauta da reunião</b> (marcados com a estrela), <b>Todos pendentes</b> (o que ainda não está Completo) e <b>Backlog</b>.</li>
        <li>Separada por bloco (clique no cabeçalho para recolher) e com filtros por status, prioridade, bloco, jornada, core e cotador.</li>
        <li>Status e prioridade mudam com um clique. Clicar no requisito abre o resumo (com dependências) e os <b>comentários</b> — data e hora entram sozinhas —, com <b>Anterior/Próximo</b>.</li>
        <li><b>Tela de apresentação</b> esconde o menu lateral.</li>
      </ul>` },

    /* ---------------- Saídas ---------------- */
    { id: 'especificacao', grupo: 'saidas', titulo: 'Especificação funcional (PDF, Word e HTML)', html: `
      <ul>
        <li>Botão <b>Especificação</b> no projeto: o documento para enviar à TI, organizado <b>por bloco</b>.</li>
        <li>Capa (ramo, versão, data, autor), sumário, visão geral com mapa bloco × jornada, convenções e um capítulo por bloco com cada requisito: jornadas, ramo, core, cotador, status, prioridade, dependências, produtos e a descrição completa.</li>
        <li>Anexos opcionais: pendências do escopo e matriz de rastreabilidade requisito × jornada.</li>
        <li>Sai em <b>PDF</b> (imprimir), <b>Word (.doc)</b> ou <b>HTML</b>. Versão e “Elaborado por” são editáveis na tela.</li>
      </ul>` },
    { id: 'excel', grupo: 'saidas', titulo: 'Excel (.xlsx) e CSV', html: `
      <ul>
        <li><b>No projeto</b>, botão <b>Excel</b>: abas Resumo, Requisitos (com status, prioridade, dependências e alocação por jornada), Alocação por jornada, Mapa de blocos, Pendências, Backlog, Produtos e Descrições.</li>
        <li><b>Em Projetos</b>, <b>Exportar Excel</b>: todos os projetos, a alocação de todos, a biblioteca e os produtos.</li>
        <li>Toda aba de lista tem filtro e cabeçalho congelado; as cores seguem a ferramenta. O arquivo é gerado no navegador, sem internet.</li>
        <li>Menu <b>⋯</b> do projeto › <b>Exportar gap (CSV)</b> e, na comparação, CSV da comparação.</li>
      </ul>` },
    { id: 'status-exec', grupo: 'saidas', titulo: 'Status executivo (PowerPoint e PDF)', html: `
      <ul>
        <li>Botão <b>Status executivo</b> no projeto: três slides montados com os números do projeto — visão geral, onde está o desenvolvimento (por bloco) e pendências com próximos passos.</li>
        <li>Baixa em <b>PowerPoint (.pptx)</b> com formas editáveis ou imprime em <b>PDF</b>.</li>
      </ul>` },
    { id: 'contratacao', grupo: 'saidas', titulo: 'Apresentação de contratação (PowerPoint e PDF)', html: `
      <ul>
        <li>Botão <b>Contratação</b> no projeto: três slides para pedir à liderança a contratação do que falta — <b>por que contratar</b> (quanto do projeto não tem sistema, por jornada), <b>impactos</b> de não contratar e <b>proposta e decisão</b>.</li>
        <li>Os números do escopo vêm do projeto. <b>Falta</b> é o requisito marcado como <b>Não</b> em Existe no sistema core, no cotador ou em qualquer um dos dois: escolha em <b>Contar o que falta em</b>. O backlog fica de fora.</li>
        <li>Informe o que a ferramenta não sabe: investimento, custo mensal, prazo, horas manuais por mês, custo da hora e outro ganho. Aceita <span class="mono">250.000</span>, <span class="mono">250 mil</span> ou <span class="mono">1,2 mi</span>. O que ficar em branco <b>não aparece</b> nos slides.</li>
        <li><b>Contas:</b> ganho por mês = horas × custo da hora + outro ganho. Ganho líquido = ganho − custo mensal. Retorno = investimento ÷ ganho líquido, arredondado para cima.</li>
        <li>Os <b>impactos</b> e a <b>decisão pedida</b> são escritos a partir dos números; dá para trocar pelo seu texto. O que você informa fica salvo no projeto.</li>
        <li>Baixa em <b>PowerPoint (.pptx)</b> com formas editáveis ou imprime em <b>PDF</b>.</li>
      </ul>` },
    { id: 'comparar', grupo: 'saidas', titulo: 'Comparar projetos', html: `
      <ul>
        <li><b>Comparar projetos</b> (barra lateral): projeto A × B — o que está em ambos, só em A, só em B e o que está na biblioteca mas fora dos dois.</li>
        <li>Similaridade, jornadas divergentes, filtros por jornada, ramo e bloco, alocação rápida e exportação CSV.</li>
      </ul>` },

    /* ---------------- Ferramenta ---------------- */
    { id: 'configuracoes', grupo: 'ferramenta', titulo: 'Configurações: jornadas, blocos e ramos', html: `
      <ul>
        <li>As três listas valem para todos os projetos (e para toda a equipe conectada ao arquivo).</li>
        <li>Adicionar (há sugestões), renomear (atualiza tudo), mudar a cor, reordenar (a ordem é a de exibição) e excluir.</li>
        <li>Excluir um bloco deixa os requisitos “Sem bloco”; excluir um ramo tira o ramo de requisitos e projetos — nada é apagado e o histórico registra. Uma jornada só sai quando nenhum requisito a usa.</li>
        <li>As <b>prioridades</b> não ficam aqui: cada projeto tem as suas (veja <a href="#/manual?secao=prioridades">Prioridades</a>).</li>
      </ul>` },
    { id: 'filtros', grupo: 'ferramenta', titulo: 'Filtros', html: `
      <ul>
        <li>Os filtros ficam num painel recolhido (botão <b>Filtros</b>). Recolhido, ele mostra só os filtros ativos, cada um com × para tirar.</li>
        <li>Cada opção mostra quantos requisitos ficam se você escolhê-la.</li>
        <li>Dá para marcar <b>mais de uma opção</b> no mesmo filtro (A <b>ou</b> B). Filtros diferentes somam (bloco <b>e</b> status). <b>Todos</b> limpa o filtro.</li>
      </ul>` },
    { id: 'equipe', grupo: 'ferramenta', titulo: 'Trabalho em equipe (SharePoint)', html: `
      <ol>
        <li>No SharePoint, abra a pasta da equipe e clique em <b>Sincronizar</b> (ou <b>Adicionar atalho a Meus arquivos</b>).</li>
        <li>Barra lateral › <b>Conectar pasta da equipe</b>. Informe seu nome (vai para o histórico).</li>
        <li>Clique em <b>Escolher a pasta</b> e selecione a pasta da equipe. Todos escolhem a mesma pasta. Quando o navegador pedir, escolha <b>Permitir</b>.</li>
      </ol>
      <ul>
        <li><b>Cada computador grava o seu próprio arquivo</b> na pasta (<span class="mono">gap-analysis-equipe--nome-xxxxxx.json</span>) e lê os arquivos de todos. Como ninguém grava no arquivo de outra pessoa, o OneDrive não cria mais cópias em conflito, e nada fica de fora.</li>
        <li>Funciona no Edge ou no Chrome do computador. Grava cerca de 1 s após cada alteração e busca as mudanças dos colegas a cada 15 s e ao voltar para a aba.</li>
        <li>Se duas pessoas mudarem o mesmo requisito, fica a alteração mais recente, com aviso, e o histórico das duas é mantido. Códigos REQ repetidos são ajustados.</li>
        <li>Apagar um item vale para todos. Um arquivo de colega que ainda está baixando, veio vazio ou sumiu nunca apaga nada.</li>
        <li>A pasta leva também as <b>jornadas</b>, os blocos e os ramos, com a ordem de cada lista.</li>
        <li><b>Quem usava o arquivo único da equipe</b> (até a v1.5): clique na equipe na barra lateral e escolha a pasta onde o arquivo está. O arquivo antigo e as cópias em conflito que o OneDrive já tinha criado (com o nome do computador) são lidos, e o que estava no seu computador continua.</li>
        <li>Não apague os arquivos dos colegas da pasta. Ao desconectar, você volta aos dados pessoais deste computador.</li>
      </ul>` },
    { id: 'exemplos', grupo: 'ferramenta', titulo: 'Dados de exemplo', html: `
      <ul>
        <li><b>Exemplo de Transporte</b> (tela de Projetos ou Configurações): 4 projetos completos de seguro de transporte, com mais de 100 requisitos em 16 blocos, produtos, status, backlog e alguns gaps de propósito.</li>
        <li>“Carregar” só acrescenta; “Começar do zero” apaga tudo antes. Os códigos de produto são fictícios.</li>
      </ul>` },
    { id: 'atalhos', grupo: 'ferramenta', titulo: 'Atalhos e navegação', html: `
      <ul>
        <li><b>N</b> novo · <b>E</b> editar em lote (no projeto) · <b>/</b> buscar · <b>Ctrl+S</b> salvar · <b>G P</b> projetos · <b>G R</b> requisitos · <b>G C</b> comparar · <b>?</b> lista de atalhos.</li>
        <li><b>Voltar</b> no topo (ou Alt + ←) volta para a tela anterior; aberto direto por um link, sobe para a tela-pai.</li>
        <li>Passe o mouse (ou o foco do teclado) sobre os ícones <b>ⓘ</b> para ver as dicas.</li>
        <li>Tema claro ou escuro no fim da barra lateral.</li>
      </ul>` },
    { id: 'aprender', grupo: 'ferramenta', titulo: 'Ajuda: Manual, histórico e vídeos', html: `
      <ul>
        <li>O <b>Manual</b> (topo da tela ou barra lateral › Ajuda) explica cada função; a busca encontra o assunto. Os assuntos que mudaram na versão atual ganham o selo <b>Novo nesta versão</b>, e o botão Manual mostra um ponto até você abrir.</li>
        <li>O <a href="#/manual/historico">Histórico de alterações</a> lista tudo o que mudou em cada versão — novidades, melhorias e correções —, cada item com o link para o trecho do Manual.</li>
        <li><a href="#/aprender">Aprender</a> tem uma trilha de vídeos, do começo ao fim de cada tarefa, com o passo a passo ao lado — clique num passo para pular para ele no vídeo.</li>
      </ul>` },
  ];

  /* ----- Histórico de alterações (mais recente primeiro) -----
     tipo: novo | melhoria | correcao. secao: id da seção do Manual (opcional). */
  const HISTORICO = [
    { versao: '1.8', data: '2026-12-22', titulo: 'Apresentação de contratação', itens: [
      { tipo: 'novo', secao: 'contratacao', texto: 'Botão Contratação no projeto: apresentação de 3 slides para a liderança, com o que falta no sistema, os impactos de não contratar, o investimento, o retorno e a decisão pedida. Em PowerPoint editável ou PDF.' },
    ] },
    { versao: '1.7.1', data: '2026-12-15', titulo: 'Cotador no painel Desenvolvimento', itens: [
      { tipo: 'melhoria', secao: 'core-cotador', texto: 'O painel Desenvolvimento do projeto ganha as caixas A desenvolver (cotador) e Existe no cotador, ao lado das do sistema core, com caixas menores e uma barra para o core e outra para o cotador. Clicar numa delas filtra a lista.' },
    ] },
    { versao: '1.7', data: '2026-12-15', titulo: 'Levar requisitos para outra máquina', itens: [
      { tipo: 'novo', secao: 'transferir', texto: 'Exportar requisitos e Importar requisitos na biblioteca: o arquivo leva só o requisito puro (sem projetos, status, histórico e comentários), da lista filtrada ou da biblioteca inteira.' },
      { tipo: 'novo', secao: 'transferir', texto: 'Na importação, os requisitos entram no fim da biblioteca com a numeração seguindo o último código criado. O código de origem fica no histórico. Repetidos podem ficar de fora ou entrar como cópia.' },
      { tipo: 'novo', secao: 'transferir', texto: 'Nova tela Ajustar requisitos importados: decide de uma vez o que fazer com jornadas, blocos e ramos do arquivo que não existem aqui (criar, trocar por um existente ou não usar) e muda em lote bloco, jornadas, ramos, sistema core e cotador.' },
    ] },
    { versao: '1.6', data: '2026-12-15', titulo: 'Pasta da equipe: um arquivo por computador', itens: [
      { tipo: 'melhoria', secao: 'equipe', texto: 'Trabalho em equipe pela pasta do SharePoint: cada computador grava o seu próprio arquivo e lê os de todos. Acaba o problema das versões diferentes do mesmo arquivo (cópias em conflito do OneDrive), que deixavam alterações de fora.' },
      { tipo: 'melhoria', secao: 'equipe', texto: 'Mescla por item: vale a alteração mais recente de cada requisito, projeto, ramo, bloco e jornada; apagar vale para todos; arquivo que ainda está baixando nunca apaga nada.' },
      { tipo: 'correcao', secao: 'equipe', texto: 'O arquivo único antigo e as cópias em conflito que o OneDrive criou são lidos ao conectar a pasta: alterações que tinham ficado nessas cópias voltam.' },
      { tipo: 'melhoria', secao: 'aprender', texto: 'Tutorial em vídeo da equipe regravado com a pasta.' },
      { tipo: 'correcao', secao: 'equipe', texto: 'Código REQ repetido entre o arquivo antigo e uma cópia em conflito (duas pessoas criaram o mesmo número): o requisito criado depois ganha o próximo número, igual em todos os computadores, com registro no histórico.' },
    ] },
    { versao: '1.5', data: '2026-12-15', titulo: 'Backups de versões antigas e alocação No projeto', itens: [
      { tipo: 'melhoria', secao: 'dados', texto: 'Importar backup aceita backups de todas as versões anteriores (v1.0 a v1.4): a ferramenta reconhece a versão do arquivo e atualiza os dados passo a passo, sem perder nada. Uma mensagem avisa quando o backup era de uma versão antiga.' },
      { tipo: 'melhoria', secao: 'dados', texto: 'O backup passa a trazer o número do formato dos dados e a data da exportação. Backups feitos numa versão mais nova também entram, sem descartar o que esta versão não conhece.' },
      { tipo: 'correcao', secao: 'dados', texto: 'Backup da v1.3 com requisito fora de qualquer projeto: o status que ele tinha fica guardado no histórico do requisito, em vez de se perder.' },
      { tipo: 'melhoria', secao: 'alocar', texto: 'Na lista do projeto, no CSV e no Excel, a alocação “Completo” passa a se chamar No projeto, para não confundir com o status Completo do requisito, que fica ao lado.' },
      { tipo: 'correcao', secao: 'equipe', texto: 'Arquivo da equipe passa a levar a lista de jornadas. Antes, uma jornada criada em Configurações não ia para o arquivo e podia sumir dos requisitos de quem sincronizava. Jornadas que já tinham sumido da lista voltam com o nome conhecido.' },
    ] },
    { versao: '1.4', data: '2026-12-10', titulo: 'Prioridades, dependências e Manual', itens: [
      { tipo: 'novo', secao: 'prioridades', texto: 'Prioridades por projeto: cada projeto cria a sua lista (Prioridade 1, 2, 3, Alta/Média/Baixa, MVP… ou o nome que quiser), com cor e ordem de importância, e um quadro para arrastar os requisitos entre as prioridades.' },
      { tipo: 'novo', secao: 'alocar', texto: 'Lista do projeto com coluna e filtro Prioridade e o botão Definir prioridade para vários requisitos de uma vez.' },
      { tipo: 'novo', secao: 'dependencias', texto: 'Dependências entre requisitos dentro do projeto: diga que um requisito depende de outro, com bloqueio de ciclos, ordem de desenvolvimento em etapas e pontos de atenção com correção em um clique.' },
      { tipo: 'melhoria', secao: 'reuniao', texto: 'Modo reunião mostra e muda a prioridade, filtra por prioridade e traz as dependências no resumo do requisito.' },
      { tipo: 'melhoria', secao: 'excel', texto: 'Excel e especificação trazem a prioridade e as colunas Depende de e Necessário para.' },
      { tipo: 'novo', secao: 'aprender', texto: 'Manual completo dentro da ferramenta, com busca, e este Histórico de alterações. O botão Manual avisa quando há novidades.' },
      { tipo: 'novo', secao: 'dados', texto: 'Botão Baixar para usar offline no topo: baixa a ferramenta inteira num só arquivo HTML.' },
    ] },
    { versao: '1.3', data: '2026-12-04', titulo: 'Jornadas, status por projeto, modo reunião e backlog', itens: [
      { tipo: 'novo', secao: 'status-exec', texto: 'Status executivo em 3 slides (visão geral, desenvolvimento por bloco e pendências), na tela, em PowerPoint editável e em PDF.' },
      { tipo: 'melhoria', secao: 'requisito', texto: 'No cadastro do requisito, o bloco passa a ser uma lista suspensa com busca e o botão Novo bloco ao lado.' },
      { tipo: 'melhoria', secao: 'configuracoes', texto: '“Tipo do requisito” passa a se chamar Jornada, e a lista de jornadas fica editável em Configurações.' },
      { tipo: 'novo', secao: 'core-cotador', texto: 'Nova marcação Existe no cotador, como a do sistema core: no cadastro, na biblioteca, na lista do projeto (No cotador / A desenvolver), no Excel, no CSV e na especificação.' },
      { tipo: 'novo', secao: 'historico-req', texto: 'Comentários no requisito, com autor e data e hora automáticas.' },
      { tipo: 'novo', secao: 'reuniao', texto: 'Modo reunião: pauta com estrela, todos pendentes, status com um clique, resumo com comentários e tela de apresentação; depois, separação por bloco e filtros.' },
      { tipo: 'novo', secao: 'backlog', texto: 'Backlog: o requisito continua no projeto (não vira gap), mas fica para um segundo momento — com aba própria no projeto e no Excel.' },
      { tipo: 'melhoria', secao: 'status', texto: 'O status do requisito passa a ser por projeto: cada projeto valida o requisito de novo. Dados antigos foram migrados.' },
      { tipo: 'melhoria', secao: 'alocar', texto: 'Lista do projeto com coluna e filtro Cotador, ações em ícones e o botão Novo requisito que já aloca no projeto.' },
      { tipo: 'novo', secao: 'produtos', texto: 'Retirar um produto de um requisito específico, só naquele projeto (marca −1 na lista).' },
      { tipo: 'melhoria', secao: 'filtros', texto: 'Filtros com várias opções por filtro (A ou B), em todas as telas.' },
      { tipo: 'correcao', secao: 'atalhos', texto: 'Dicas (tooltips) sempre por cima de tudo: não ficam mais atrás de barras fixas nem são cortadas. As 148 dicas foram revisadas.' },
      { tipo: 'melhoria', secao: 'aprender', texto: 'Tutoriais regravados com os termos novos e novo tutorial do modo reunião.' },
    ] },
    { versao: '1.2', data: '2026-12-03', titulo: 'Especificação, Excel, sistema core e tutoriais', itens: [
      { tipo: 'novo', secao: 'especificacao', texto: 'Especificação funcional do projeto para enviar à TI, por bloco, em PDF, Word e HTML.' },
      { tipo: 'novo', secao: 'atalhos', texto: 'Botão Voltar no topo (e Alt + ←).' },
      { tipo: 'novo', secao: 'produtos', texto: 'Produtos afetados por bloco dentro do projeto.' },
      { tipo: 'novo', secao: 'exemplos', texto: 'Exemplo de Transporte: 4 projetos completos com mais de 100 requisitos.' },
      { tipo: 'novo', secao: 'excel', texto: 'Exportação para Excel (.xlsx) com abas, cores, filtros e cabeçalho congelado.' },
      { tipo: 'novo', secao: 'core-cotador', texto: 'Marcação Existe no sistema core no requisito e painel Desenvolvimento no projeto (a desenvolver × no core × não avaliado).' },
      { tipo: 'novo', secao: 'arvore-blocos', texto: 'Exportar a árvore do projeto como organograma em HTML.' },
      { tipo: 'melhoria', secao: 'filtros', texto: 'Filtros recolhíveis em todas as telas.' },
      { tipo: 'novo', secao: 'aprender', texto: 'Página Aprender com 7 tutoriais em vídeo, com o passo a passo ao lado.' },
      { tipo: 'melhoria', texto: 'Revisão visual: nova paleta, uso mínimo de cor, melhor contraste no claro e no escuro e ajustes para celular.' },
      { tipo: 'correcao', secao: 'equipe', texto: 'Dados vindos de backup ou do arquivo da equipe são validados: datas inválidas, ids repetidos e dados malformados não quebram mais a tela.' },
    ] },
    { versao: '1.1', data: '2026-12-02', titulo: 'Ramos, blocos, editor e trabalho em equipe', itens: [
      { tipo: 'novo', secao: 'arvore-blocos', texto: 'Visão em árvore do projeto: projeto → jornadas → requisitos, com alocação pela caixa.' },
      { tipo: 'novo', secao: 'lote', texto: 'Editar em lote: matriz requisito × jornada com prévia e desfazer.' },
      { tipo: 'melhoria', secao: 'requisito', texto: 'Duplicar requisito abre uma cópia preenchida; nome repetido na mesma jornada é bloqueado.' },
      { tipo: 'novo', secao: 'dados', texto: 'Versão em arquivo único (dist/gap-analysis.html), para mandar por e-mail.' },
      { tipo: 'novo', secao: 'equipe', texto: 'Arquivo da equipe: várias pessoas trabalhando nos mesmos dados por um arquivo no SharePoint.' },
      { tipo: 'novo', secao: 'editor', texto: 'Editor com formatação na descrição do requisito.' },
      { tipo: 'novo', secao: 'configuracoes', texto: 'Ramos (Auto, Residencial, Vida…) em Configurações, nos requisitos, nos projetos e nos filtros.' },
      { tipo: 'novo', secao: 'arvore-blocos', texto: 'Blocos: requisitos amarrados a blocos, árvore jornada → bloco → requisito e o mapa de blocos.' },
      { tipo: 'melhoria', secao: 'filtros', texto: 'Barra de filtros mais clara, com contagens.' },
    ] },
    { versao: '1.0', data: '2026-12-02', titulo: 'Primeira versão', itens: [
      { tipo: 'novo', secao: 'o-que-e', texto: 'Projetos, biblioteca de requisitos, cadastro com histórico de alterações, alocação por jornada e comparação entre projetos.' },
      { tipo: 'novo', texto: 'Identidade visual do Roadmap de projetos, com tema claro e escuro.' },
    ] },
  ];

  const ATUAL = HISTORICO[0];
  /** Seções do Manual com novidade na versão atual. */
  const NOVAS = [...new Set(ATUAL.itens.map(x => x.secao).filter(Boolean))];
  const VISTO_KEY = 'gap-analysis:manual-visto';
  const novId = ATUAL.versao + ' ' + ATUAL.data;
  const viu = () => { try { return localStorage.getItem(VISTO_KEY) === novId; } catch (e) { return true; } };
  const marcarVisto = () => { try { localStorage.setItem(VISTO_KEY, novId); } catch (e) { /* sem armazenamento */ } };

  window.Manual = { GRUPOS, SECOES, HISTORICO, ATUAL, NOVAS, viu, marcarVisto };
})();
