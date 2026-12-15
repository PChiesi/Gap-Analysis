/* Grava os tutoriais em vídeo da página Aprender (#/aprender).
   Uso:  node tools/tutoriais/gravar.js <id ...|todos> [--url http://localhost:8765/]
   Precisa do app servido (ex.: python3 -m http.server 8765), do ffmpeg e, para o
   tutorial "exportar", do LibreOffice (soffice) e do pdftoppm (imagem da planilha).
   Para cada id gera tutoriais/<id>.mp4 e tutoriais/<id>.jpg (capa) e grava os
   tempos dos passos em tools/tutoriais/capitulos.json — copie-os para assets/js/tutoriais.js. */
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');

const args = process.argv.slice(2);
const URL = (args.includes('--url') ? args[args.indexOf('--url') + 1] : 'http://localhost:8765/');
const ROOT = path.resolve(__dirname, '../..');
const OUT = path.join(ROOT, 'tutoriais');
const W = 1280, H = 800;

/* ---------- Camada desenhada por cima do app (só na gravação) ---------- */
function overlay() {
  const css = `
    #tt-cursor { position: fixed; z-index: 2147483647; width: 26px; height: 26px; pointer-events: none; left: -40px; top: -40px; transition: transform .08s; filter: drop-shadow(0 2px 3px rgba(0,0,0,.35)); }
    #tt-cursor.down { transform: scale(.85); }
    .tt-ripple { position: fixed; z-index: 2147483646; width: 44px; height: 44px; margin: -22px 0 0 -22px; border-radius: 50%; pointer-events: none;
      border: 3px solid rgba(154,74,50,.85); background: rgba(154,74,50,.15); animation: ttR .55s ease-out forwards; }
    @keyframes ttR { from { transform: scale(.3); opacity: 1; } to { transform: scale(1.5); opacity: 0; } }
    #tt-cap { position: fixed; z-index: 2147483645; right: 22px; bottom: 22px; width: 430px; pointer-events: none; display: flex; gap: 14px; align-items: center;
      padding: 14px 20px; border-radius: 16px; background: rgba(35,40,54,.94); color: #fff; font: 500 17px/1.35 "Instrument Sans", system-ui, sans-serif;
      box-shadow: 0 18px 40px -18px rgba(0,0,0,.6); transition: opacity .25s; }
    #tt-cap.left { right: auto; left: 22px; }
    #tt-cap .n { flex: none; min-width: 44px; height: 30px; padding: 0 10px; border-radius: 99px; background: #E2D8C7; color: #232836; font-weight: 700; font-size: 14px; display: grid; place-items: center; }
    #tt-cap b { color: #F2E6CF; }
    #tt-cap.hide { opacity: 0; }
    .tt-spot { outline: 3px solid rgba(154,74,50,.9) !important; outline-offset: 4px !important; border-radius: 10px; transition: outline-color .2s; }
    #tt-shade { position: fixed; inset: 0; z-index: 2147483600; background: rgba(20,23,29,.55); display: grid; place-items: center; animation: ttF .25s ease-out; }
    @keyframes ttF { from { opacity: 0; } to { opacity: 1; } }
    #tt-shade .tt-pic { max-width: 1040px; max-height: 640px; border-radius: 12px; box-shadow: 0 30px 80px -20px rgba(0,0,0,.7); background: #fff; }
    #tt-shade .tt-tag { position: absolute; top: 18px; left: 50%; transform: translateX(-50%); background: #E2D8C7; color: #232836; font: 700 13px system-ui; padding: 6px 12px; border-radius: 99px; }
    .tt-dlg { width: 620px; background: #fff; border-radius: 10px; box-shadow: 0 30px 80px -20px rgba(0,0,0,.7); font: 13px system-ui, sans-serif; color: #222; overflow: hidden; }
    .tt-dlg .hd { padding: 10px 14px; background: #F3F3F3; border-bottom: 1px solid #ddd; font-weight: 600; }
    .tt-dlg .bd { display: grid; grid-template-columns: 170px 1fr; min-height: 220px; }
    .tt-dlg .nav { background: #FAFAFA; border-right: 1px solid #eee; padding: 10px; line-height: 2; color: #444; }
    .tt-dlg .nav .on { background: #E5EEF9; border-radius: 4px; padding: 0 6px; margin: 0 -6px; }
    .tt-dlg .files { padding: 10px 14px; color: #555; line-height: 2; }
    .tt-dlg .ft { display: flex; gap: 8px; align-items: center; padding: 10px 14px; border-top: 1px solid #eee; background: #FAFAFA; }
    .tt-dlg .ft input { flex: 1; border: 1px solid #bbb; border-radius: 4px; padding: 6px 8px; font: inherit; }
    .tt-dlg .ft button { border: 1px solid #bbb; border-radius: 4px; padding: 6px 16px; background: #fff; font: inherit; }
    .tt-dlg .ft button.pri { background: #2F5FA8; border-color: #2F5FA8; color: #fff; }`;
  const add = () => {
    if (document.getElementById('tt-cursor')) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const c = document.createElement('div'); c.id = 'tt-cursor';
    c.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l15 11-6.5 1.2L16 21l-3 1.4-3.4-6.8L4 20z" fill="#fff" stroke="#232836" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.body.appendChild(c);
    const cap = document.createElement('div'); cap.id = 'tt-cap'; cap.className = 'hide'; document.body.appendChild(cap);
    addEventListener('mousemove', e => { c.style.left = e.clientX - 3 + 'px'; c.style.top = e.clientY - 2 + 'px'; }, true);
    addEventListener('mousedown', e => { c.classList.add('down'); const r = document.createElement('div'); r.className = 'tt-ripple'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 600); }, true);
    addEventListener('mouseup', () => c.classList.remove('down'), true);
  };
  window.__ttCap = (n, total, html, left) => { const el = document.getElementById('tt-cap'); if (!el) return; el.innerHTML = n ? `<span class="n">${n}/${total}</span><span>${html}</span>` : `<span>${html}</span>`; el.classList.toggle('hide', !html); el.classList.toggle('left', !!left); };
  window.__ttSpot = sel => { document.querySelectorAll('.tt-spot').forEach(x => x.classList.remove('tt-spot')); const el = sel && document.querySelector(sel); if (el) el.classList.add('tt-spot'); };
  window.__ttShade = (html, tag) => { document.getElementById('tt-shade')?.remove(); if (!html) return; const d = document.createElement('div'); d.id = 'tt-shade'; d.innerHTML = (tag ? `<span class="tt-tag">${tag}</span>` : '') + html; document.body.appendChild(d); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
}

/* Janela de pastas do sistema: o navegador gravado não tem uma; simula a pasta da equipe */
function fakePicker() {
  const files = new Map();
  const fh = n => ({
    kind: 'file', name: n,
    getFile: async () => { const f = files.get(n); return new File([f.text], n, { type: 'application/json', lastModified: f.t }); },
    createWritable: async () => { let buf = ''; return { write: async d => { buf += typeof d === 'string' ? d : await new Blob([d]).text(); }, close: async () => { files.set(n, { text: buf, t: Date.now() }); } }; },
  });
  const dir = {
    kind: 'directory', name: 'Gap Analysis',
    async *entries() { for (const n of [...files.keys()]) yield [n, fh(n)]; },
    getFileHandle: async (n, { create = false } = {}) => { if (!files.has(n)) { if (!create) throw new DOMException('não existe', 'NotFoundError'); files.set(n, { text: '', t: Date.now() }); } return fh(n); },
    queryPermission: async () => 'granted', requestPermission: async () => 'granted', isSameEntry: async o => o === dir,
  };
  window.showDirectoryPicker = async () => {
    if (window.__ttPicker) await window.__ttPicker();
    return dir;
  };
}

/* ---------- Roteiros ---------- */
const S = {};

S['criar-requisito'] = {
  total: 8, start: () => '#/',
  async run({ pg, step, click, type, wait, spotOff, cap, moveTo, scrollTo }) {
    await step(1, 'Os requisitos ficam na <b>Biblioteca de requisitos</b>. Clique nela, na barra lateral.', '[data-nav=library]');
    await click('[data-nav=library]'); await spotOff(); await wait(900);
    await step(2, 'Clique em <b>Novo requisito</b> para abrir o cadastro.', '.ds-page-head [data-act=new]');
    await click('.ds-page-head [data-act=new]'); await spotOff(); await wait(900);
    await step(3, 'Dê um <b>nome</b> claro ao requisito — é por ele que todos vão encontrá-lo.', '#rq-name');
    await click('#rq-name'); await type('Data de nascimento do segurado'); await spotOff(); await wait(700);
    const bloco = await pg.evaluate(() => Store.state.blocos.find(b => b.name === 'Dados do segurado').id);
    await step(4, 'Abra a lista e escolha o <b>bloco</b>: a parte da tela em que o requisito fica (aqui, <b>Dados do segurado</b>).', '#rq-bloco-box');
    await click('#rq-bloco'); await wait(400); await type('segurado', 70); await wait(400);
    await click(`[data-bloco-pick="${bloco}"]`); await spotOff(); await wait(700);
    await step(5, 'Marque as <b>jornadas</b> em que ele vale. Pode ser mais de uma: Cotação, Proposta e Apólice.', '#rq-secs');
    for (const s of ['cotacao', 'proposta', 'apolice']) await click(`#rq-secs [data-chip="${s}"]`);
    await spotOff(); await wait(500);
    await pg.evaluate(() => document.querySelector('#rq-core').scrollIntoView({ block: 'center', behavior: 'smooth' })); await wait(700);
    await step(6, 'Sem <b>ramo</b> marcado, o requisito vale para todos os ramos. Diga se ele já <b>existe no sistema core</b>.', '#rq-core');
    await click('#rq-core [data-core="nao"]'); await spotOff(); await wait(700);
    await step(7, 'Descreva as <b>regras</b>: validações, exceções, exemplos. A barra permite negrito, listas e tabelas.', '#rq-desc');
    await click('#rq-desc .rte-body');
    await type('Obrigatório para pessoa física. ', 35);
    await pg.keyboard.press('Control+b'); await type('Idade mínima de 18 anos', 35); await pg.keyboard.press('Control+b');
    await type(' na data da cotação; não aceitar data futura.', 35);
    await spotOff(); await wait(900);
    await step(8, 'Clique em <b>Salvar requisito</b>. Ele ganha um código (REQ-…) e entra na biblioteca, pronto para os projetos.', '#rq-save');
    await click('#rq-save'); await spotOff(); await wait(1800);
    if (!/#\/requisito\/(?!novo)/.test(pg.url())) throw new Error('O requisito não foi salvo');
    await cap('✓ Pronto! O requisito tem código, histórico e já pode ser <b>alocado em projetos</b>.');
    await moveTo('.ds-page-head [data-act=alloc]'); await wait(2600);
  },
};

S['criar-projeto'] = {
  total: 7, start: () => '#/',
  async run({ pg, step, click, type, wait, spotOff, cap, moveTo, scrollTo }) {
    await step(1, 'Cada <b>projeto</b> é uma especificação. Na tela <b>Projetos</b>, clique em <b>Novo projeto</b>.', '.ds-page-head [data-act=new]');
    await click('.ds-page-head [data-act=new]'); await spotOff(); await wait(800);
    await step(2, 'Dê um <b>nome</b> ao projeto — ex.: o produto ou a entrega.', '#pf-name');
    await click('#pf-name'); await type('Seguro de Carga Expressa'); await spotOff(); await wait(500);
    await step(3, 'A <b>descrição</b> é opcional: objetivo, escopo, produto.', '#pf-desc');
    await click('#pf-desc'); await type('Cotação e emissão on-line para embarques avulsos de carga fracionada.', 30); await spotOff(); await wait(500);
    const ramo = await pg.evaluate(() => Store.state.ramos.find(r => r.name === 'Transporte Nacional Avulso').id);
    await step(4, 'Escolha o <b>ramo</b>. O gap passa a considerar os requisitos desse ramo e os <b>gerais</b>.', `.modal [data-group="pf-ramo"][data-chip="${ramo}"]`);
    await click(`.modal [data-group="pf-ramo"][data-chip="${ramo}"]`); await spotOff(); await wait(700);
    await step(5, 'Clique em <b>Criar projeto</b>.', '.modal [data-save]');
    await click('.modal [data-save]'); await spotOff(); await wait(1500);
    await step(6, 'O projeto abre <b>zerado</b>: a cobertura mostra quanto da biblioteca já está nele.', '#pj-summary');
    await wait(1600); await spotOff();
    await scrollTo('#pj-tabs', 330);
    await step(7, 'A aba <b>Gap</b> lista tudo o que ainda falta alocar. Nome, descrição e ramo mudam em <b>Editar</b>.', '#pj-tabs');
    await moveTo('[data-tab=gap]'); await wait(1800); await spotOff();
    await cap('✓ Pronto! Agora é <b>alocar os requisitos</b> — veja o próximo tutorial.'); await wait(2600);
  },
};

S['alocar'] = {
  total: 7,
  prep: () => { const r = Store.state.ramos.find(x => x.name === 'Transporte Nacional Avulso'); const p = Store.createProject({ name: 'Seguro de Carga Expressa', description: 'Cotação e emissão on-line para embarques avulsos de carga fracionada.', ramos: [r.id] }); return { pid: p.id }; },
  start: ids => '#/projeto/' + ids.pid,
  async run({ pg, step, click, wait, spotOff, cap, moveTo, scrollTo }) {
    await scrollTo('#pj-listcard', 70);
    await step(1, 'A aba <b>Gap</b> mostra o que falta. Cada linha traz as jornadas do requisito.', '#pj-tabs');
    await spotOff();
    await step(2, 'Clique em <b>Alocar</b> para trazer o requisito em <b>todas as jornadas</b> dele.', '#pj-list tr[data-id] [data-alloc]');
    await click('#pj-list tr[data-id] [data-alloc]'); await spotOff(); await wait(900);
    await step(3, 'Na aba <b>Alocados</b>, clique numa jornada para <b>ligar ou desligar</b> só ela.', '[data-tab=alloc]');
    await click('[data-tab=alloc]'); await spotOff(); await wait(600);
    await click('#pj-list tr[data-id] [data-toggle]:last-of-type'); await wait(900);
    await step(4, 'Para vários de uma vez, marque a caixa do <b>bloco</b> e use <b>Alocar</b> na barra que aparece.', '[data-tab=gap]');
    await click('[data-tab=gap]'); await spotOff(); await wait(600);
    await click('#pj-list [data-selblock]'); await wait(500);
    await click('[data-bulk=alloc]'); await wait(1000);
    await scrollTo('.ds-page-head', 0);
    await step(5, 'A <b>edição em lote</b> abre a matriz requisito × jornada (atalho <kbd>E</kbd>).', '.ds-page-head [data-act=batch]');
    await click('.ds-page-head [data-act=batch]'); await spotOff(); await wait(900);
    await step(6, 'Marque e desmarque à vontade: nada é salvo até <b>Aplicar alterações</b>.', '#bm-table');
    const cells = await pg.$$('#bm-table tr.bm-row button.bm-box[data-cell]:not(.on)');
    for (const c of cells.slice(0, 5)) { const r = await c.boundingBox(); if (!r) continue; await moveToBox(pg, r); await pg.mouse.down(); await wait(70); await pg.mouse.up(); await wait(350); }
    await spotOff(); await wait(500);
    await click('[data-bm=apply]'); await wait(1300);
    await step(7, 'A <b>cobertura</b> sobe a cada alocação — por requisito e por jornada.', '#pj-summary');
    await wait(1800); await spotOff();
    await cap('✓ Pronto! Tudo fica no <b>histórico</b> de cada requisito.'); await wait(2400);
  },
};

S['core'] = {
  total: 6, start: ids => '#/projeto/' + ids.pid,
  prep: () => { const p = Store.state.projects.find(x => x.name.startsWith('Produtos de RC')); return { pid: p.id }; },
  async run({ pg, step, click, wait, spotOff, cap, scrollTo }) {
    await scrollTo('#pj-dev', 80);
    await step(1, 'O painel <b>Desenvolvimento</b> mostra, dos alocados, o que <b>precisa ser desenvolvido</b> e o que já <b>existe no core</b>.', '#pj-dev');
    await wait(1200); await spotOff();
    await step(2, 'Clique num indicador — aqui, <b>A desenvolver</b> — para filtrar a lista.', '.dev-tile[data-pcore=nao]');
    await click('.dev-tile[data-pcore=nao]'); await spotOff(); await wait(1400);
    await step(3, 'Na coluna <b>Sistema core</b>, clique na etiqueta para mudar a marcação ali mesmo.', '#pj-list tr[data-id] [data-core-set]');
    await click('#pj-list tr[data-id] [data-core-set]'); await spotOff(); await wait(900);
    await click('.menu-list button:nth-child(2)'); await wait(1200);
    await scrollTo('#pj-dev', 80);
    await step(4, '<b>Não avaliado</b> é o que falta decidir. Use <b>Ver não avaliados</b> para resolver um a um.', '.dev-alert');
    await click('.dev-alert [data-pcore]'); await spotOff(); await wait(1200);
    await click('#pj-list tr[data-id] [data-core-set]'); await wait(700);
    await click('.menu-list button:nth-child(1)'); await wait(1200);
    await step(5, 'O filtro ativo aparece em <b>Filtros</b>; o <b>×</b> tira o filtro.', '.fpanel[data-fpanel=proj-list] .fp-head');
    await click('.fpanel[data-fpanel=proj-list] .fp-chip'); await spotOff(); await wait(1000);
    await scrollTo('#pj-dev', 80);
    await step(6, 'Os números entram também no <b>Excel</b>, na <b>especificação</b> e nos cartões de Projetos.', '#pj-dev');
    await wait(1500); await spotOff();
    await cap('✓ Pronto! Toda mudança de marcação fica no <b>histórico</b> do requisito.'); await wait(2400);
  },
};

S['arvore'] = {
  total: 7, start: ids => '#/projeto/' + ids.pid,
  prep: () => { const p = Store.state.projects.find(x => x.name.startsWith('Produtos de RC')); return { pid: p.id }; },
  async run({ pg, step, click, wait, spotOff, cap, scrollTo, moveTo, ctx }) {
    await scrollTo('.view-bar', 70);
    await step(1, 'Troque a visão para <b>Árvore</b>.', '.view-bar [data-view=tree]');
    await click('.view-bar [data-view=tree]'); await spotOff(); await wait(900);
    await scrollTo('.tn-root', 90);
    await step(2, 'No topo, o <b>projeto</b>; embaixo, as <b>jornadas</b> e, dentro delas, os <b>blocos</b> com o progresso.', '.tn-root');
    await wait(1200); await spotOff();
    await step(3, 'Clique num <b>bloco</b> para abrir os requisitos. Tracejado = <b>gap</b>.', '[data-tblock]');
    await click('[data-tblock]'); await spotOff(); await wait(900);
    await step(4, 'Passe o mouse num requisito: ele <b>acende</b> em todas as jornadas em que está.', '.tn-bloco.open .tn-req');
    await moveTo('.tn-bloco.open .tn-req'); await spotOff(); await wait(1800);
    await scrollTo('.view-bar', 70);
    await step(5, 'A visão <b>Blocos</b> mostra o mapa bloco × jornada, com o que falta em cada um.', '.view-bar [data-view=blocks]');
    await click('.view-bar [data-view=blocks]'); await spotOff(); await wait(2200);
    await click('.view-bar [data-view=tree]'); await wait(700);
    await step(6, '<b>Exportar árvore (HTML)</b> gera um organograma completo, aberto até os requisitos.', '[data-act=tree-html]');
    const [dl] = await Promise.all([pg.waitForEvent('download'), click('[data-act=tree-html]')]);
    const file = path.join(os.tmpdir(), 'tt-arvore.html'); await dl.saveAs(file); await spotOff(); await wait(800);
    await pg.goto('file://' + file); await wait(900);
    await step(7, 'O arquivo abre em qualquer navegador: <b>arraste</b> para navegar, use o <b>zoom</b> ou <b>Ajustar à tela</b>.', '.tools');
    await pg.mouse.move(700, 520, { steps: 12 }); await pg.mouse.down();
    await pg.mouse.move(380, 380, { steps: 30 }); await pg.mouse.up(); await wait(700);
    await click('[data-z=fit]'); await wait(1500); await click('[data-z="1"]'); await wait(900); await spotOff();
    await cap('✓ Pronto! Dá para imprimir ou mandar o arquivo para quem não usa a ferramenta.'); await wait(2400);
  },
};

S['exportar'] = {
  total: 7, start: ids => '#/projeto/' + ids.pid,
  prep: () => { const p = Store.state.projects.find(x => x.name.startsWith('Produtos de RC')); return { pid: p.id }; },
  async beforeRecord({ prep, ids }) {
    // Imagem da planilha (aba Resumo) para mostrar no vídeo
    const bytes = await prep.evaluate(async id => { const f = Excel.project(Store.getProject(id)); return Array.from(await f.data); }, ids.pid);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tt-xl-'));
    const x = path.join(dir, 'planilha.xlsx'); fs.writeFileSync(x, Buffer.from(bytes));
    execFileSync('soffice', ['--headless', '--convert-to', 'pdf', '--outdir', dir, x], { stdio: 'ignore' });
    execFileSync('pdftoppm', ['-png', '-r', '80', '-f', '1', '-l', '1', path.join(dir, 'planilha.pdf'), path.join(dir, 'p')]);
    const pngs = fs.readdirSync(dir).filter(f => f.startsWith('p') && f.endsWith('.png')).sort();
    return { sheets: pngs.map(f => 'data:image/png;base64,' + fs.readFileSync(path.join(dir, f)).toString('base64')) };
  },
  async run({ pg, step, click, wait, spotOff, cap, scrollTo, extra }) {
    await step(1, 'No projeto, o botão <b>Especificação</b> monta o documento para a TI, organizado por bloco.', '.ds-page-head a[href$="/especificacao"]');
    await click('.ds-page-head a[href$="/especificacao"]'); await spotOff(); await wait(1200);
    await step(2, 'Preencha <b>versão</b> e <b>autor</b>; escolha os anexos. A prévia ao lado já é o documento.', '#spec-ver');
    await click('#spec-ver'); await pg.keyboard.press('Control+a'); await pg.keyboard.type('1.1', { delay: 90 }); await spotOff(); await wait(600);
    await pg.evaluate(() => document.querySelector('#spec-doc')?.scrollBy({ top: 900, behavior: 'smooth' })); await wait(1500);
    await step(3, 'Saia em <b>PDF</b> (imprimir), <b>Word</b> ou <b>HTML</b>.', '[data-act=word]');
    await Promise.all([pg.waitForEvent('download'), click('[data-act=word]')]); await spotOff(); await wait(900);
    await step(4, 'Volte ao projeto e clique em <b>Excel</b> para a planilha completa.', '#back-btn');
    await click('#back-btn'); await spotOff(); await wait(1000);
    await step(5, 'O botão <b>Excel</b> baixa um .xlsx com 8 abas.', '.ds-page-head [data-act=xlsx]');
    await Promise.all([pg.waitForEvent('download'), click('.ds-page-head [data-act=xlsx]')]); await spotOff(); await wait(700);
    await step(6, 'Assim fica a planilha: <b>cores</b> de status, <b>filtros</b> no cabeçalho e cabeçalho fixo.', null);
    await pg.evaluate(src => window.__ttShade(`<img class="tt-pic" src="${src}">`, 'A planilha aberta (aba Resumo)'), extra.sheets[0]); await wait(4200);
    await pg.evaluate(() => window.__ttShade(null));
    await click('[data-nav=projects]'); await wait(900);
    await step(7, 'Em <b>Projetos</b>, <b>Exportar Excel</b> junta todos os projetos, a biblioteca e os produtos.', '.ds-page-head [data-act=xlsx-all]');
    await Promise.all([pg.waitForEvent('download'), click('.ds-page-head [data-act=xlsx-all]')]); await spotOff(); await wait(900);
    await cap('✓ Pronto! O CSV do gap fica no menu <b>⋯</b> do projeto.'); await wait(2400);
  },
};

S['reuniao'] = {
  total: 8, start: ids => '#/projeto/' + ids.pid,
  prep: () => { const p = Store.state.projects.find(x => x.name.startsWith('Produtos de RC')); Store.setAuthor('Ana Ribeiro'); return { pid: p.id }; },
  async run({ pg, step, click, type, wait, spotOff, cap, scrollTo }) {
    await scrollTo('#pj-status', 80);
    await step(1, 'O painel <b>Requisitos por status</b> mostra, dos alocados, o que já está <b>completo</b> e onde ainda falta escrever.', '#pj-status');
    await wait(1200); await spotOff();
    await step(2, 'Clique num status — aqui, <b>Em definição</b> — para ver só esses requisitos na lista.', '.st-tile[data-pstatus=definicao]');
    await click('.st-tile[data-pstatus=definicao]'); await spotOff(); await wait(1400);
    await step(3, 'O ícone de <b>backlog</b> (caixa), no fim da linha, tira o requisito da entrega atual sem virar gap: ele fica para um segundo momento, na aba Backlog.', '#pj-list tr[data-id] [data-backlog=on]');
    await click('#pj-list tr[data-id] [data-backlog=on]'); await spotOff(); await wait(1200);
    await scrollTo('.ds-page-head', 80);
    await step(4, 'Para a reunião com negócio e TI, clique em <b>Reunião</b>.', '.ds-page-head a[href$="/reuniao"]');
    await click('.ds-page-head a[href$="/reuniao"]'); await spotOff(); await wait(1200);
    await step(5, 'Em <b>Todos pendentes</b> estão os requisitos que não estão completos. A <b>estrela</b> põe o requisito na pauta de hoje.', '[data-mode=todos]');
    await click('[data-mode=todos]'); await spotOff(); await wait(900);
    await click('.mt-row:not(.is-pauta) [data-star]'); await wait(1000);
    await step(6, 'Em <b>Pauta da reunião</b> fica só o que vai ser discutido, separado por bloco. <b>Filtros</b> e <b>Tela de apresentação</b> ajudam ao compartilhar no Teams.', '[data-mode=pauta]');
    await click('[data-mode=pauta]'); await spotOff(); await wait(700);
    await click('[data-mact=focus]'); await wait(1200);
    await step(7, 'Clique num requisito: o resumo abre com os <b>comentários</b> — a data e a hora entram sozinhas.', '.mt-row', true);
    await click('.mt-row .mt-name'); await spotOff(); await wait(900);
    await click('.modal [data-cmt-text]'); await type('Negócio validou a regra. TI detalha o cálculo até sexta.', 35); await wait(300);
    await click('.modal [data-cmt-add]'); await wait(1200);
    await step(8, 'Mude o <b>status</b> ali mesmo e passe para o <b>Próximo</b> da pauta.', '.modal #mt-st', true);
    await click('.modal #mt-st [data-status=aprovacao]'); await spotOff(); await wait(1000);
    await click('.modal [data-m=next]'); await wait(1600);
    await cap('✓ Pronto! Status, comentários e backlog aparecem no <b>Excel</b>, na <b>especificação</b> e no <b>status executivo</b>.'); await wait(2800);
  },
};

S['equipe'] = {
  total: 6, start: () => '#/', picker: true,
  async run({ pg, step, click, type, wait, spotOff, cap, moveTo, scrollTo }) {
    await step(1, 'Para trabalhar junto, a equipe usa <b>uma pasta</b> do SharePoint. Clique em <b>Conectar pasta da equipe</b>.', '[data-team=connect]');
    await click('[data-team=connect]'); await spotOff(); await wait(900);
    await step(2, 'Sincronize a pasta do SharePoint no computador (botão <b>Sincronizar</b>). O passo a passo está aqui.', '.modal .team-steps');
    await wait(1800); await spotOff();
    await step(3, 'Informe <b>seu nome</b>: ele aparece no histórico das alterações.', '#tm-author');
    await click('#tm-author'); await type('Ana Ribeiro'); await spotOff(); await wait(500);
    await step(4, 'Clique em <b>Escolher a pasta</b>. Todos escolhem a mesma pasta da equipe.', '.modal [data-tm=pasta]');
    await pg.evaluate(() => { window.__ttPicker = () => new Promise(res => { window.__ttPickerDone = res; }); });
    await click('.modal [data-tm=pasta]'); await spotOff(); await wait(400);
    await step(5, 'Na janela do Windows, escolha a <b>pasta sincronizada</b> e, depois, <b>Permitir</b>.', null, true);
    await pg.evaluate(() => window.__ttShade(`<div class="tt-dlg"><div class="hd">Selecionar pasta</div><div class="bd"><div class="nav">Área de Trabalho<br>Documentos<br><span class="on">OneDrive – Empresa › Equipe › Gap Analysis</span><br>Downloads</div><div class="files">(nenhum item corresponde à pesquisa)</div></div>
      <div class="ft"><input value="Gap Analysis"><button class="pri" id="tt-save">Selecionar pasta</button><button>Cancelar</button></div></div>`, 'Ilustração da janela de pastas'));
    await wait(1600); await click('#tt-save'); await pg.evaluate(() => { window.__ttShade(null); window.__ttPickerDone(); }); await wait(1800);
    await step(6, 'Conectado: cada computador grava <b>o seu próprio arquivo</b> na pasta e lê o dos colegas a cada 15 s. Assim, ninguém grava por cima de ninguém.', '#team-box');
    await wait(2600); await moveTo('[data-team=off]'); await wait(900); await spotOff();
    await cap('✓ Pronto! <b>Desconectar</b> volta aos dados deste computador; os arquivos continuam na pasta.'); await wait(2600);
  },
};

async function moveToBox(pg, r) {
  const x = r.x + r.width / 2, y = r.y + r.height / 2;
  await pg.mouse.move(x, y, { steps: 10 });
}

async function record(id, b) {
  const sc = S[id]; if (!sc) throw new Error('Tutorial desconhecido: ' + id);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tt-'));
  // Dados: exemplo de Transporte (+ o que o roteiro precisar), preparados fora da gravação
  const prep = await b.newPage();
  await prep.goto(URL); await prep.evaluate(() => { localStorage.clear(); localStorage.setItem('gap-analysis:theme', 'light'); });
  await prep.reload(); await prep.evaluate(() => SeedTransporte.run());
  const ids = sc.prep ? await prep.evaluate(`(${sc.prep.toString()})()`) : {};
  const extra = sc.beforeRecord ? await sc.beforeRecord({ prep, ids }) : {};
  const storage = await prep.evaluate(() => JSON.stringify(Object.assign({}, localStorage)));
  await prep.close();

  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, acceptDownloads: true, recordVideo: { dir: tmp, size: { width: W, height: H } } });
  await ctx.addInitScript(s => { if (location.protocol !== 'file:' || !sessionStorage.getItem('tt-ok')) { if (!sessionStorage.getItem('tt-ok')) { const o = JSON.parse(s); Object.keys(o).forEach(k => localStorage.setItem(k, o[k])); sessionStorage.setItem('tt-ok', '1'); } } }, storage);
  await ctx.addInitScript(overlay);
  if (sc.picker) await ctx.addInitScript(fakePicker);
  const pg = await ctx.newPage();
  const t0 = Date.now();
  await pg.goto(URL + sc.start(ids)); await pg.waitForTimeout(900);
  const tStart = (Date.now() - t0) / 1000;

  let mx = 640, my = 400;
  const wait = ms => pg.waitForTimeout(ms);
  const moveTo = async (sel, { dx = 0, dy = 0 } = {}) => {
    const el = await pg.waitForSelector(sel, { state: 'visible', timeout: 8000 });
    const off = await el.evaluate(e => { const r = e.getBoundingClientRect(); return r.top < 90 || r.bottom > innerHeight * 0.72 || r.right > innerWidth - 8 || r.left < 0; });
    if (off) { await el.evaluate(e => e.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' })); await pg.waitForTimeout(700); }
    const r = await el.boundingBox();
    const x = r.x + r.width / 2 + dx, y = r.y + r.height / 2 + dy;
    const steps = Math.max(12, Math.round(Math.hypot(x - mx, y - my) / 14));
    await pg.mouse.move(x, y, { steps }); mx = x; my = y;
  };
  const click = async (sel, opt) => { await moveTo(sel, opt); await wait(250); await pg.mouse.down(); await wait(90); await pg.mouse.up(); await wait(450); };
  const type = (text, delay = 55) => pg.keyboard.type(text, { delay });
  const scrollTo = async (sel, offset = 80) => { await pg.evaluate(([s, o]) => { const el = document.querySelector(s); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - o, behavior: 'smooth' }); }, [sel, offset]); await wait(800); };
  const chapters = [];
  const step = async (n, html, spot, left) => {
    chapters.push(+Math.max(0, (Date.now() - t0) / 1000 - tStart).toFixed(1));
    await pg.evaluate(([n, total, h, l]) => window.__ttCap(n, total, h, l), [n, sc.total, html, !!left]);
    await pg.evaluate(s => window.__ttSpot(s), spot || null);
    await wait(1500);
  };
  const spotOff = () => pg.evaluate(() => window.__ttSpot(null));
  const cap = html => pg.evaluate(h => { window.__ttSpot(null); window.__ttCap(0, 0, h); }, html);

  await sc.run({ pg, ctx, ids, extra, step, click, moveTo, type, wait, spotOff, cap, scrollTo });
  const tEnd = (Date.now() - t0) / 1000 - tStart;
  await ctx.close();

  const webm = fs.readdirSync(tmp).filter(f => f.endsWith('.webm')).map(f => path.join(tmp, f))[0];
  const mp4 = path.join(OUT, id + '.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(tStart), '-i', webm, '-t', String(tEnd.toFixed(1)),
    '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-movflags', '+faststart', '-an', mp4]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(Math.min(3, tEnd / 3)), '-i', mp4, '-frames:v', '1', '-q:v', '4', path.join(OUT, id + '.jpg')]);
  fs.rmSync(tmp, { recursive: true, force: true });
  const d = Math.round(tEnd);
  return { id, kb: Math.round(fs.statSync(mp4).size / 1024), duration: `${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')}`, chapters };
}

(async () => {
  const ids = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--url');
  const list = !ids.length || ids.includes('todos') ? Object.keys(S) : ids;
  fs.mkdirSync(OUT, { recursive: true });
  const jf = path.join(__dirname, 'capitulos.json');
  const all = fs.existsSync(jf) ? JSON.parse(fs.readFileSync(jf, 'utf8')) : {};
  const b = await chromium.launch();
  for (const id of list) {
    const r = await record(id, b);
    all[id] = { duration: r.duration, chapters: r.chapters };
    fs.writeFileSync(jf, JSON.stringify(all, null, 2) + '\n');
    console.log(JSON.stringify(r));
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
