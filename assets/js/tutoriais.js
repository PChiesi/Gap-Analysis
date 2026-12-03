/* =========================================================================
   Gap Analysis — trilha de tutoriais (página #/aprender)
   Cada tutorial tem um vídeo curto (gravado por tools/tutoriais/*.js) e os
   passos com o segundo em que começam no vídeo: clicar num passo pula para ele.
   ========================================================================= */
(function () {
  'use strict';
  // Endereço publicado (GitHub Pages): usado quando o app é aberto pelo arquivo único,
  // em que a pasta tutoriais/ não vai junto.
  const ONLINE = 'https://pchiesi.github.io/Gap-Analysis/';

  const LIST = [
    {
      id: 'criar-requisito', title: 'Criar um requisito', level: 'Primeiros passos', icon: 'file', duration: '0:51', ready: true,
      video: 'tutoriais/criar-requisito.mp4', poster: 'tutoriais/criar-requisito.jpg',
      summary: 'Do começo: onde ficam os requisitos, como abrir o cadastro, preencher cada campo e salvar.',
      steps: [
        { t: 0, title: 'Abra a Biblioteca de requisitos', text: 'Na barra lateral, clique em <b>Biblioteca de requisitos</b>. É ali que ficam todos os requisitos, reaproveitados por todos os projetos.' },
        { t: 4.7, title: 'Clique em Novo requisito', text: 'O botão fica no canto de cima, à direita. Atalho: <kbd>N</kbd> na biblioteca.' },
        { t: 11, title: 'Dê um nome ao requisito', text: 'Use um nome claro e curto (ex.: <i>Data de nascimento do segurado</i>). Dois requisitos não podem ter o mesmo nome no mesmo bloco e na mesma seção.' },
        { t: 17.3, title: 'Escolha o bloco', text: 'O <b>bloco</b> é a parte da tela em que o requisito fica — ex.: <i>Dados do segurado</i>. Dá para criar um bloco novo ali mesmo.' },
        { t: 20.8, title: 'Marque as seções', text: 'As <b>seções</b> são as etapas em que o requisito vale: Cotação, Proposta, Apólice, Endosso… Marque uma ou mais.' },
        { t: 28, title: 'Ramo e sistema core', text: 'Sem <b>ramo</b> marcado, o requisito vale para todos os ramos. Diga se ele já <b>existe no sistema core</b> (Sim) ou se precisa ser desenvolvido (Não).' },
        { t: 31.6, title: 'Descreva as regras', text: 'Na <b>descrição</b> vão as regras de negócio, validações, exceções e exemplos. A barra tem negrito (<kbd>Ctrl</kbd>+<kbd>B</kbd>), listas e tabelas.' },
        { t: 40.3, title: 'Salve', text: 'Clique em <b>Salvar requisito</b> (ou <kbd>Ctrl</kbd>+<kbd>S</kbd>). Ele recebe um código <span class="mono">REQ-…</span>, entra na biblioteca e fica pronto para ser alocado nos projetos.' },
      ],
    },
    { id: 'criar-projeto', title: 'Criar um projeto', level: 'Primeiros passos', icon: 'folder', summary: 'Nome, descrição e ramo do projeto — e o que o ramo muda no gap.' },
    { id: 'alocar', title: 'Alocar requisitos no projeto', level: 'Primeiros passos', icon: 'link', summary: 'Abas Gap e Alocados, seções por requisito e edição em lote.' },
    { id: 'core', title: 'Marcar o que existe no sistema core', level: 'No dia a dia', icon: 'code', summary: 'O painel Desenvolvimento: o que precisa ser desenvolvido e o que já existe.' },
    { id: 'arvore', title: 'Ler a árvore e o mapa de blocos', level: 'No dia a dia', icon: 'tree', summary: 'Visões Árvore e Blocos, filtros e a exportação do organograma.' },
    { id: 'exportar', title: 'Gerar a especificação e o Excel', level: 'No dia a dia', icon: 'grid', summary: 'Documento para a TI (PDF/Word) e a planilha com cores e filtros.' },
    { id: 'equipe', title: 'Trabalhar em equipe (SharePoint)', level: 'Avançado', icon: 'refresh', summary: 'Conectar o arquivo da equipe, sincronização e conflitos.' },
  ];

  /** Fontes do vídeo, na ordem: ao lado do app, um nível acima (dist/) e o site publicado. */
  const sources = rel => {
    const out = [rel, '../' + rel];
    if (location.protocol === 'file:' || !location.href.startsWith(ONLINE)) out.push(ONLINE + rel);
    return [...new Set(out)];
  };

  window.Tutoriais = { LIST, sources, ONLINE, get: id => LIST.find(t => t.id === id) };
})();
