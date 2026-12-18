/* =========================================================================
   Gap Analysis — trilha de tutoriais (página #/aprender)
   Cada tutorial tem um vídeo curto (gravado por tools/tutoriais/gravar.js) e os
   passos com o segundo em que começam no vídeo: clicar num passo pula para ele.
   ========================================================================= */
(function () {
  'use strict';
  // Endereço publicado (GitHub Pages): usado quando o app é aberto pelo arquivo único,
  // em que a pasta tutoriais/ não vai junto.
  // audio: true = vídeo narrado; não começa sozinho (o navegador só deixa começar sem som).
  const ONLINE = 'https://pchiesi.github.io/Gap-Analysis/';

  const LIST = [
    {
      id: 'visao-geral', title: 'Visão geral da ferramenta', level: 'Visão geral', icon: 'sparkles', duration: '2:32', ready: true, audio: true,
      video: 'tutoriais/visao-geral.mp4', poster: 'tutoriais/visao-geral.jpg', try: { href: '#/', label: 'Experimentar agora: abrir os projetos' },
      summary: 'Todas as funções do Gap Analysis em dois minutos e meio, com narração e legenda. Comece por aqui.',
      steps: [
        { t: 3.1, title: 'Projetos', text: 'A tela inicial mostra cada projeto com a <b>cobertura</b>, o <b>gap</b> e o que precisa ser desenvolvido. Para ver funcionando, use <b>Exemplo de Transporte</b>.' },
        { t: 12, title: 'Biblioteca de requisitos', text: 'Todos os requisitos ficam num só lugar e são reaproveitados pelos projetos. Cada um tem jornada, bloco, ramo, descrição com formatação, histórico e a marcação de sistema core e cotador.' },
        { t: 25.6, title: 'Nome repetido e Configurações', text: 'Dois requisitos não podem ter o mesmo nome no mesmo bloco e na mesma jornada. Em <b>Configurações</b> você cria, renomeia, reordena e muda a cor das jornadas, blocos e ramos.' },
        { t: 43.8, title: 'Alocar e editar em lote', text: 'No projeto, a aba <b>Gap</b> mostra o que falta. <b>Alocar</b> traz o requisito; <b>Editar em lote</b> abre a matriz requisito × jornada.' },
        { t: 56.1, title: 'Lista, árvore e mapa de blocos', text: 'O mesmo projeto visto de três jeitos: a lista com filtros, a <b>árvore</b> e o <b>mapa de blocos</b>.' },
        { t: 64.3, title: 'Painel Desenvolvimento', text: 'O que já existe no <b>sistema core</b> e no <b>cotador</b> e o que precisa ser desenvolvido. Clicar numa caixa filtra a lista.' },
        { t: 72.2, title: 'Prioridades e dependências', text: 'Cada projeto cria as suas <b>prioridades</b> (MVP, Fase 2…) e diz que requisito <b>depende</b> de qual, com a ordem de desenvolvimento.' },
        { t: 83, title: 'Modo reunião', text: 'A lista fica grande para compartilhar no Teams: monte a pauta, mude o status com um clique e registre comentários com data e hora.' },
        { t: 95, title: 'Especificação, Excel e status', text: 'Um clique gera a <b>especificação</b> funcional para a TI (PDF ou Word), a planilha <b>Excel</b> e o <b>status executivo</b> em PowerPoint.' },
        { t: 104.9, title: 'Comparar projetos', text: '<b>Comparar projetos</b> mostra o que é comum e o que é só de cada um.' },
        { t: 110.9, title: 'Equipe e outra máquina', text: 'A <b>pasta da equipe</b> no SharePoint junta o trabalho de todos. <b>Exportar</b> e <b>Importar requisitos</b> levam os requisitos para outra máquina.' },
        { t: 124.4, title: 'Backup e uso offline', text: '<b>Arquivos</b> faz e restaura o backup, inclusive de versões antigas. <b>Baixar para usar offline</b> leva a ferramenta num só arquivo.' },
        { t: 136.8, title: 'Manual e Aprender', text: 'O <b>Manual</b> explica cada função, o <b>Histórico de alterações</b> mostra o que mudou e aqui em <b>Aprender</b> estão os vídeos de cada tarefa.' },
      ],
    },
    {
      id: 'criar-requisito', title: 'Criar um requisito', level: 'Primeiros passos', icon: 'file', duration: '0:54', ready: true,
      video: 'tutoriais/criar-requisito.mp4', poster: 'tutoriais/criar-requisito.jpg', try: { href: '#/requisito/novo', label: 'Experimentar agora: criar um requisito' },
      summary: 'Do começo: onde ficam os requisitos, como abrir o cadastro, preencher cada campo e salvar.',
      steps: [
        { t: 0, title: 'Abra a Biblioteca de requisitos', text: 'Na barra lateral, clique em <b>Biblioteca de requisitos</b>. É ali que ficam todos os requisitos, reaproveitados por todos os projetos.' },
        { t: 4.5, title: 'Clique em Novo requisito', text: 'O botão fica no canto de cima, à direita. Atalho: <kbd>N</kbd> na biblioteca.' },
        { t: 11.2, title: 'Dê um nome ao requisito', text: 'Use um nome claro e curto (ex.: <i>Data de nascimento do segurado</i>). Dois requisitos não podem ter o mesmo nome no mesmo bloco e na mesma jornada.' },
        { t: 17.7, title: 'Escolha o bloco', text: 'O <b>bloco</b> é a parte da tela em que o requisito fica — ex.: <i>Dados do segurado</i>. Abra a lista e digite parte do nome para achar mais rápido. Se ele não existir, use <b>Novo bloco</b>, ao lado.' },
        { t: 23.9, title: 'Marque as jornadas', text: 'As <b>jornadas</b> são as etapas em que o requisito vale: Cotação, Proposta, Apólice, Endosso… Marque uma ou mais.' },
        { t: 30.4, title: 'Ramo e sistema core', text: 'Sem <b>ramo</b> marcado, o requisito vale para todos os ramos. Diga se ele já <b>existe no sistema core</b> (Sim) ou se precisa ser desenvolvido (Não).' },
        { t: 34, title: 'Descreva as regras', text: 'Na <b>descrição</b> vão as regras de negócio, validações, exceções e exemplos. A barra tem negrito (<kbd>Ctrl</kbd>+<kbd>B</kbd>), listas e tabelas.' },
        { t: 42.6, title: 'Salve', text: 'Clique em <b>Salvar requisito</b> (ou <kbd>Ctrl</kbd>+<kbd>S</kbd>). Ele recebe um código <span class="mono">REQ-…</span>, entra na biblioteca e fica pronto para ser alocado nos projetos.' },
      ],
    },
    {
      id: 'criar-projeto', title: 'Criar um projeto', level: 'Primeiros passos', icon: 'folder', duration: '0:40', ready: true,
      video: 'tutoriais/criar-projeto.mp4', poster: 'tutoriais/criar-projeto.jpg', try: { href: '#/', label: 'Experimentar agora: criar um projeto' },
      summary: 'Nome, descrição e ramo do projeto — e o que o ramo muda no gap.',
      steps: [
        { t: 0, title: 'Clique em Novo projeto', text: 'Na tela <b>Projetos</b>, o botão fica no canto de cima, à direita. Cada projeto é uma especificação.' },
        { t: 4.7, title: 'Dê um nome', text: 'Use o nome do produto ou da entrega (ex.: <i>Seguro de Carga Expressa</i>).' },
        { t: 12.6, title: 'Descrição (opcional)', text: 'Objetivo, escopo, produto — o que ajuda quem vai ler a especificação.' },
        { t: 18.8, title: 'Escolha o ramo', text: 'O gap passa a considerar os requisitos desse <b>ramo</b> e os <b>gerais</b> (sem ramo). Sem ramo marcado, vale a biblioteca toda.' },
        { t: 22.8, title: 'Crie o projeto', text: 'Clique em <b>Criar projeto</b>. Ele abre na hora.' },
        { t: 28.4, title: 'Projeto zerado', text: 'A <b>cobertura</b> mostra quanto da biblioteca já está no projeto — no começo, 0%.' },
        { t: 32.4, title: 'Aba Gap', text: 'A aba <b>Gap</b> lista o que falta alocar. Nome, descrição e ramo mudam depois em <b>Editar</b>.' },
      ],
    },
    {
      id: 'alocar', title: 'Alocar requisitos no projeto', level: 'Primeiros passos', icon: 'link', duration: '0:53', ready: true,
      video: 'tutoriais/alocar.mp4', poster: 'tutoriais/alocar.jpg', try: { href: '#/', label: 'Experimentar agora: abrir um projeto' },
      summary: 'Abas Gap e Alocados, jornadas por requisito e edição em lote.',
      steps: [
        { t: 0, title: 'A aba Gap', text: 'Mostra os requisitos que ainda não estão no projeto, com as jornadas de cada um.' },
        { t: 2.3, title: 'Alocar um requisito', text: 'O botão <b>Alocar</b> traz o requisito em <b>todas as jornadas</b> dele.' },
        { t: 8.9, title: 'Ligar e desligar jornadas', text: 'Na aba <b>Alocados</b>, clique numa jornada do requisito para ligar ou desligar só ela.' },
        { t: 18.7, title: 'Vários de uma vez', text: 'Marque a caixa do <b>bloco</b> (ou de cada linha) e use <b>Alocar em todas as jornadas</b> na barra que aparece.' },
        { t: 28.8, title: 'Edição em lote', text: '<b>Editar em lote</b> (atalho <kbd>E</kbd>) abre a matriz requisito × jornada.' },
        { t: 33, title: 'Aplique as alterações', text: 'Marque e desmarque à vontade: nada é salvo até <b>Aplicar alterações</b>.' },
        { t: 47.8, title: 'Cobertura', text: 'A cobertura sobe a cada alocação, por requisito e por jornada. Tudo fica no histórico.' },
      ],
    },
    {
      id: 'core', title: 'Marcar o que existe no sistema core', level: 'No dia a dia', icon: 'code', duration: '0:41', ready: true,
      video: 'tutoriais/core.mp4', poster: 'tutoriais/core.jpg', try: { href: '#/', label: 'Experimentar agora: abrir um projeto' },
      summary: 'O painel Desenvolvimento: o que precisa ser desenvolvido e o que já existe.',
      steps: [
        { t: 0, title: 'Painel Desenvolvimento', text: 'Dos requisitos alocados, mostra quantos são <b>a desenvolver</b>, quantos já <b>existem no core</b> e quantos não foram avaliados.' },
        { t: 3.5, title: 'Filtre pelo indicador', text: 'Clique num indicador (ex.: <b>A desenvolver</b>) para ver só esses requisitos na lista.' },
        { t: 8.1, title: 'Mude na lista', text: 'Na coluna <b>Sistema core</b>, clique na etiqueta e escolha a nova marcação. Dá para desfazer pelo aviso.' },
        { t: 17.9, title: 'Resolva os não avaliados', text: '<b>Ver não avaliados</b> lista o que falta decidir, para marcar um a um.' },
        { t: 29.1, title: 'Tire o filtro', text: 'O filtro ativo aparece em <b>Filtros</b>; o <b>×</b> remove.' },
        { t: 35.3, title: 'Onde mais aparece', text: 'Os números vão para o <b>Excel</b>, a <b>especificação</b> e os cartões de <b>Projetos</b>.' },
      ],
    },
    {
      id: 'arvore', title: 'Ler a árvore e o mapa de blocos', level: 'No dia a dia', icon: 'tree', duration: '0:44', ready: true,
      video: 'tutoriais/arvore.mp4', poster: 'tutoriais/arvore.jpg', try: { href: '#/', label: 'Experimentar agora: abrir um projeto' },
      summary: 'Visões Árvore e Blocos e a exportação do organograma.',
      steps: [
        { t: 0, title: 'Visão Árvore', text: 'Acima da lista, troque a visão para <b>Árvore</b>.' },
        { t: 6.4, title: 'Como ler', text: 'No topo, o projeto; embaixo, as <b>jornadas</b> e, dentro delas, os <b>blocos</b> com o progresso.' },
        { t: 9.1, title: 'Abra um bloco', text: 'Clique no bloco para ver os requisitos. Tracejado indica <b>gap</b>.' },
        { t: 12.9, title: 'Requisito em várias jornadas', text: 'Passe o mouse num requisito: ele acende em todas as jornadas em que está.' },
        { t: 18.3, title: 'Visão Blocos', text: 'O mapa bloco × jornada mostra, em cada célula, o que já está alocado e o que falta.' },
        { t: 26.1, title: 'Exporte o organograma', text: '<b>Exportar árvore (HTML)</b> gera um arquivo com a árvore inteira, aberta até os requisitos.' },
        { t: 32.7, title: 'Navegue no arquivo', text: 'Abre em qualquer navegador: arraste para navegar, use o zoom, <b>Ajustar à tela</b> ou imprima.' },
      ],
    },
    {
      id: 'exportar', title: 'Gerar a especificação e o Excel', level: 'No dia a dia', icon: 'grid', duration: '0:40', ready: true,
      video: 'tutoriais/exportar.mp4', poster: 'tutoriais/exportar.jpg', try: { href: '#/', label: 'Experimentar agora: abrir um projeto' },
      summary: 'Documento para a TI (PDF/Word/HTML) e a planilha com cores e filtros.',
      steps: [
        { t: 0, title: 'Abra a Especificação', text: 'No projeto, o botão <b>Especificação</b> monta o documento para a TI, organizado por bloco.' },
        { t: 4.1, title: 'Versão, autor e anexos', text: 'Preencha <b>versão</b> e <b>elaborado por</b>; ligue ou desligue sumário, pendências e matriz. A prévia já é o documento.' },
        { t: 9.4, title: 'PDF, Word ou HTML', text: '<b>Imprimir / salvar PDF</b>, <b>Baixar Word</b> ou <b>Baixar HTML</b>.' },
        { t: 13.3, title: 'Volte ao projeto', text: 'Use <b>Voltar</b> para retornar ao projeto.' },
        { t: 18.1, title: 'Excel do projeto', text: 'O botão <b>Excel</b> baixa um .xlsx com 8 abas: resumo, requisitos (com status e cotador), alocação, mapa de blocos, pendências, backlog, produtos e descrições.' },
        { t: 22.9, title: 'Como fica a planilha', text: 'Cores de status, <b>filtros</b> no cabeçalho e cabeçalho fixo em cada aba.' },
        { t: 32.2, title: 'Todos os projetos', text: 'Em <b>Projetos</b>, <b>Exportar Excel</b> junta todos os projetos, a biblioteca e os produtos. O CSV do gap fica no menu <b>⋯</b> do projeto.' },
      ],
    },
    {
      id: 'reuniao', title: 'Conduzir a reunião: status, pauta e backlog', level: 'No dia a dia', icon: 'users', duration: '1:19', ready: true,
      video: 'tutoriais/reuniao.mp4', poster: 'tutoriais/reuniao.jpg', try: { href: '#/', label: 'Experimentar agora: abra um projeto e clique em Reunião' },
      summary: 'Ver onde focar a escrita, mover para o backlog e usar o modo reunião com negócio e TI — pauta, status e comentários.',
      steps: [
        { t: 0, title: 'Requisitos por status', text: 'No projeto, o painel <b>Requisitos por status</b> mostra, dos alocados, quantos estão <i>Em definição</i>, <i>Em aprovação</i>, com <i>Revisão apontada por TI</i> e <i>Completos</i>.' },
        { t: 3.5, title: 'Filtre por status', text: 'Clique num status para ver só esses requisitos na lista — é onde focar a escrita. Na coluna <b>Status</b>, clique na etiqueta para mudar. O status é <b>deste projeto</b>: cada projeto valida o requisito de novo.' },
        { t: 8.5, title: 'Mover para o backlog', text: '<b>Backlog</b> tira o requisito da entrega atual sem virar gap: ele continua no projeto, na aba <b>Backlog</b>, e aparece marcado como backlog no Excel, na especificação e no status executivo.' },
        { t: 17.2, title: 'Abra o modo reunião', text: 'O botão <b>Reunião</b> fica no topo do projeto. Feito para compartilhar a tela no Teams.' },
        { t: 23, title: 'Monte a pauta', text: 'Em <b>Todos pendentes</b> estão os requisitos que não estão completos. A <b>estrela</b> põe o requisito na pauta de hoje.' },
        { t: 29.9, title: 'Pauta e tela de apresentação', text: 'Alterne entre <b>Pauta da reunião</b>, <b>Todos pendentes</b> e <b>Backlog</b>. A lista vem <b>separada por bloco</b> (clique no bloco para recolher) e os <b>Filtros</b> trazem status, bloco, jornada, core e cotador. <b>Tela de apresentação</b> esconde o menu lateral.' },
        { t: 36.5, title: 'Comente', text: 'Clique num requisito: abre o resumo com os <b>comentários</b>. A data e a hora entram sozinhas, com a marca da reunião.' },
        { t: 53.9, title: 'Status e próximo', text: 'Mude o <b>status</b> ali mesmo e siga para o <b>Próximo</b> requisito da pauta.' },
      ],
    },
    {
      id: 'equipe', title: 'Trabalhar em equipe (SharePoint)', level: 'Avançado', icon: 'refresh', duration: '0:34', ready: true,
      video: 'tutoriais/equipe.mp4', poster: 'tutoriais/equipe.jpg', try: { href: '#/', label: 'Experimentar agora: Conectar pasta da equipe (barra lateral)' },
      summary: 'Conectar a pasta da equipe, sincronizada do SharePoint: cada computador grava o seu arquivo e lê o dos colegas.',
      steps: [
        { t: 0, title: 'Conectar pasta da equipe', text: 'A equipe usa <b>uma pasta</b> do SharePoint. O botão fica na barra lateral, em <b>Equipe</b>.' },
        { t: 5.3, title: 'Sincronize a pasta', text: 'No SharePoint, clique em <b>Sincronizar</b> para a pasta aparecer no Explorador de Arquivos. O passo a passo está na janela.' },
        { t: 8.6, title: 'Seu nome', text: 'Ele aparece no <b>histórico</b> de cada alteração que você fizer.' },
        { t: 14.4, title: 'Escolher a pasta', text: 'Todos clicam em <b>Escolher a pasta</b> e escolhem a mesma pasta da equipe.' },
        { t: 18.9, title: 'Selecione e permita', text: 'Na janela do Windows, escolha a <b>pasta sincronizada</b> e, se o navegador pedir, clique em <b>Permitir</b>. (No vídeo, a janela é uma ilustração.)' },
        { t: 25, title: 'Conectado', text: 'Cada computador grava <b>o seu próprio arquivo</b> na pasta e lê o dos colegas a cada 15 s: ninguém grava por cima de ninguém. <b>Desconectar</b> volta aos dados deste computador.' },
      ],
    },
  ];

  /** Fontes do vídeo, na ordem: ao lado do app, um nível acima (dist/) e o site publicado. */
  const sources = rel => {
    const out = [rel, '../' + rel];
    if (location.protocol === 'file:' || !location.href.startsWith(ONLINE)) out.push(ONLINE + rel);
    return [...new Set(out)];
  };

  window.Tutoriais = { LIST, sources, ONLINE, get: id => LIST.find(t => t.id === id) };
})();
