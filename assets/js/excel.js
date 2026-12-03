/* ==========================================================================
   Excel — exportação estruturada para .xlsx (usa XLSX.build)
   Excel.project(p): todas as informações de um projeto, uma aba por visão.
   Excel.all():      todos os projetos e a biblioteca, para análise cruzada.
   Cada aba de lista tem cabeçalho fixo e filtro automático; as situações
   (alocado, gap, não se aplica) vêm coloridas para leitura rápida.
   ========================================================================== */
(function () {
  'use strict';

  const SECS = () => Store.SECTIONS;
  const secName = id => Store.SECTION_MAP[id]?.name || id;
  const secNames = ids => (ids || []).map(secName).join(', ');
  const blocoName = id => Store.getBloco(id)?.name || 'Sem bloco';
  const ramoNames = ids => (ids || []).map(id => Store.getRamo(id)?.name).filter(Boolean).join(', ');
  const ramoText = ids => (ids || []).length ? ramoNames(ids) : 'Todos (geral)';
  const plain = html => RichText.toText(html || '').replace(/\n{3,}/g, '\n\n').trim();
  const prodLabel = x => [x.code, x.name].filter(Boolean).join(' – ');
  const fmtDate = v => (v && !isNaN(new Date(v)) ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '');
  const fileSafe = s => UI.normalizeText(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'projeto';

  /* ----- Estilos (paleta Moon haze) ----- */
  const INK = '#232836', GRAPH = '#3A404E', MUTED = '#5E6270', SAND = '#E2D8C7', LINE = '#E2DCD1', SOFT = '#F5F2EC';
  const STYLES = {
    title:   { b: true, sz: 18, color: INK },
    sub:     { sz: 10, color: MUTED },
    h2:      { b: true, sz: 12, color: INK, borderBottom: GRAPH },
    head:    { b: true, color: '#FFFFFF', fill: GRAPH, border: '#3A404E', wrap: true, v: 'center' },
    headC:   { b: true, color: '#FFFFFF', fill: GRAPH, border: '#3A404E', wrap: true, h: 'center' },
    key:     { b: true, color: GRAPH, fill: SOFT, border: LINE, v: 'top' },
    cell:    { border: LINE, v: 'top' },
    cellW:   { border: LINE, wrap: true, v: 'top' },
    cellC:   { border: LINE, h: 'center' },
    code:    { border: LINE, color: MUTED, v: 'top' },
    strong:  { b: true, border: LINE, v: 'top' },
    num:     { border: LINE, h: 'center', fmt: '0' },
    numB:    { b: true, border: LINE, h: 'center', fmt: '0' },
    pct:     { border: LINE, h: 'center', fmt: '0%' },
    pctB:    { b: true, border: LINE, h: 'center', fmt: '0%' },
    big:     { b: true, sz: 16, color: INK, border: LINE, h: 'center' },
    bigPct:  { b: true, sz: 16, color: INK, border: LINE, h: 'center', fmt: '0%' },
    bigLbl:  { sz: 9, color: MUTED, border: LINE, h: 'center', wrap: true },
    ok:      { color: '#2F6B4E', fill: '#E6F0E9', border: LINE, h: 'center' },
    gap:     { b: true, color: '#85590C', fill: '#F6EEDD', border: LINE, h: 'center' },
    part:    { color: '#6B4E12', fill: '#FBF5E8', border: LINE, h: 'center' },
    na:      { color: '#A19D98', fill: '#FAF8F5', border: LINE, h: 'center' },
    stOk:    { b: true, color: '#2F6B4E', fill: '#E6F0E9', border: LINE },
    stPart:  { b: true, color: '#85590C', fill: '#FBF5E8', border: LINE },
    stGap:   { b: true, color: '#85590C', fill: '#F6EEDD', border: LINE },
    stOut:   { b: true, color: '#4E5466', fill: '#ECEAE5', border: LINE },
    grp:     { b: true, color: INK, fill: SAND, border: LINE },
    note:    { i: true, sz: 9, color: MUTED, wrap: true, v: 'top' },
    desc:    { border: LINE, wrap: true, v: 'top' },
  };
  const statusStyle = s => ({ 'Completo': 'stOk', 'Parcial': 'stPart', 'Não alocado': 'stGap', 'Outro ramo': 'stOut' }[s] || 'cell');
  const c = (v, s) => ({ v, s });
  const core = r => c(Store.coreLabel(Store.coreValue(r.core)), r.core === true || r.core === false ? 'cell' : 'na');

  /** Situação do requisito no projeto (mesma regra da tela). */
  function reqStatus(p, r, inScope) {
    const a = Store.allocOf(p, r.id), al = a ? a.sections : [];
    const gap = r.sections.filter(s => !al.includes(s));
    const status = !inScope ? 'Outro ramo' : !a ? 'Não alocado' : gap.length ? 'Parcial' : 'Completo';
    return { a, al, gap, status };
  }

  /** Lista de cabeçalho + linhas → aba com filtro, cabeçalho congelado e larguras. */
  function listSheet({ name, tab, head, widths, rows, freezeCol = 0, headStyles = {}, pre = [] }) {
    const top = pre.length;
    const all = pre.concat([head.map((h, i) => c(h, headStyles[i] || 'head'))], rows);
    const last = XLSX.ref(top + Math.max(rows.length, 1), head.length - 1);
    return { name, tab, cols: widths, rows: all, freeze: { row: top + 1, col: freezeCol }, filter: `A${top + 1}:${last}`, heights: { [top]: 30 } };
  }
  const intro = (title, text) => [[c(title, 'title')], [c(text, 'sub')], []];

  /* ======================= Um projeto ======================= */
  function project(p) {
    const scopeIds = new Set(Store.scopeOf(p).map(r => r.id));
    const reqs = Store.state.requirements.filter(r => scopeIds.has(r.id) || Store.allocOf(p, r.id)).sort(Store.byBloco);
    const info = new Map(reqs.map(r => [r.id, reqStatus(p, r, scopeIds.has(r.id))]));
    const cov = Store.coverage(p), mx = Store.blockMatrix(p);
    const prods = Store.projectProdutos(p);
    const S = SECS();
    const sheets = [];
    const counts = { 'Completo': 0, 'Parcial': 0, 'Não alocado': 0, 'Outro ramo': 0 };
    reqs.forEach(r => { counts[info.get(r.id).status]++; });

    /* --- Resumo --- */
    const R = [];
    R.push([c(p.name, 'title')]);
    R.push([c(`Gap analysis exportado em ${fmtDate(new Date().toISOString())}${Store.author ? ' por ' + Store.author : ''}`, 'sub')]);
    R.push([]);
    const kv = (k, v) => R.push([c(k, 'key'), c(v, 'cellW'), c(null, 'cellW'), c(null, 'cellW'), c(null, 'cellW'), c(null, 'cellW')]);
    const merges = [];
    // Célula mesclada não ajusta a altura sozinha no Excel: calcula pelas linhas de texto (~95 caracteres por linha)
    const tall = {};
    const fit = (text, perLine = 95) => { const n = String(text).split('\n').reduce((a, l) => a + Math.max(1, Math.ceil(l.length / perLine)), 0); if (n > 1) tall[R.length - 1] = Math.min(15 * n + 3, 400); };
    const kvRow = (k, v) => { kv(k, v); merges.push(`B${R.length}:F${R.length}`); fit(v); };
    kvRow('Descrição', p.description || '—');
    kvRow('Ramo', p.ramos.length ? ramoNames(p.ramos) + ' (e requisitos gerais)' : 'Todos os ramos');
    kvRow('Produtos', prods.length ? prods.map(prodLabel).join('; ') : 'Nenhum informado');
    const dv = Store.devSummary(p);
    kvRow('Desenvolvimento', dv.total ? `Dos ${dv.total} requisitos alocados: ${dv.dev} a desenvolver (não existem no core) · ${dv.core} já existem no sistema core · ${dv.ni} não avaliados` : 'Nenhum requisito alocado');
    kvRow('Criado em', fmtDate(p.createdAt));
    kvRow('Última alteração', fmtDate(p.updatedAt));
    R.push([]);
    R.push([c('Indicadores', 'h2'), c(null, 'h2'), c(null, 'h2'), c(null, 'h2'), c(null, 'h2'), c(null, 'h2')]);
    R.push([c(cov.total, 'big'), c(cov.allocated, 'big'), c(cov.pct, 'bigPct'), c(cov.pairsPct, 'bigPct'), c(mx.complete, 'big'), c(counts['Não alocado'] + counts['Parcial'], 'big')]);
    R.push([c('Requisitos no escopo', 'bigLbl'), c('Alocados', 'bigLbl'), c('Cobertura (requisitos)', 'bigLbl'), c('Cobertura (itens por seção)', 'bigLbl'), c(`Blocos completos de ${mx.blocks}`, 'bigLbl'), c('Com gap (parcial ou não alocado)', 'bigLbl')]);
    const kpiRow = R.length - 2;
    R.push([]);
    R.push([c('Cobertura por seção', 'h2'), c(null, 'h2'), c(null, 'h2'), c(null, 'h2'), c(null, 'h2'), c(null, 'h2')]);
    const secHead = R.length;
    R.push(['Seção', 'No escopo', 'Alocados', 'Em gap', 'Cobertura', 'Situação'].map((h, i) => c(h, i ? 'headC' : 'head')));
    cov.bySection.forEach(b => {
      const gap = b.total - b.done;
      R.push([c(b.section.name, 'strong'), c(b.total, 'num'), c(b.done, 'num'), c(gap, gap ? 'gap' : 'num'), c(b.total ? b.pct : null, 'pct'),
        b.total ? c(gap ? (b.done ? 'Parcial' : 'Nada alocado') : 'Completo', gap ? (b.done ? 'part' : 'gap') : 'ok') : c('Não se aplica', 'na')]);
    });
    R.push([c('Total', 'grp'), c(cov.pairsTotal, 'numB'), c(cov.pairsDone, 'numB'), c(cov.pairsTotal - cov.pairsDone, 'numB'), c(cov.pairsPct, 'pctB'), c(null, 'grp')]);
    R.push([]);
    R.push([c('Situação dos requisitos', 'h2'), c(null, 'h2'), c(null, 'h2'), c(null, 'h2'), c(null, 'h2'), c(null, 'h2')]);
    R.push([c('Situação', 'head'), c('Requisitos', 'headC')]);
    Object.entries(counts).forEach(([k, n]) => R.push([c(k, statusStyle(k)), c(n, 'num')]));
    R.push([]);
    R.push([c('Abas deste arquivo', 'h2'), c(null, 'h2'), c(null, 'h2'), c(null, 'h2'), c(null, 'h2'), c(null, 'h2')]);
    [['Requisitos', 'Um requisito por linha, com o status e uma coluna por seção (Alocado / Gap / —). Use o filtro do cabeçalho: ex. coluna "Proposta" = Gap.'],
      ['Alocação por seção', 'Uma linha por requisito × seção. Ideal para tabela dinâmica e para filtrar por seção, bloco ou situação.'],
      ['Mapa de blocos', 'Quantos requisitos de cada bloco estão alocados em cada seção (alocados/total).'],
      ['Pendências', 'Só o que falta: requisitos do escopo não alocados ou com seções em gap.'],
      ['Produtos', 'Produtos afetados por bloco neste projeto.'],
      ['Descrições', 'Texto completo de cada requisito, para leitura.']]
      .forEach(([k, v]) => { R.push([c(k, 'key'), c(v, 'cellW'), c(null, 'cellW'), c(null, 'cellW'), c(null, 'cellW'), c(null, 'cellW')]); merges.push(`B${R.length}:F${R.length}`); fit(v); });
    R.push([]);
    R.push([c('Legenda: Alocado = o requisito está no projeto nessa seção · Gap = existe na biblioteca para essa seção, mas não está no projeto · — = o requisito não se aplica à seção.', 'note')]);
    merges.push(`A${R.length}:F${R.length}`);
    merges.push('A1:F1', 'A2:F2');
    sheets.push({ name: 'Resumo', tab: GRAPH, active: true, grid: false, cols: [26, 18, 18, 18, 18, 22], rows: R, merges, heights: Object.assign(tall, { 0: 28, [kpiRow]: 30, [kpiRow + 1]: 30, [secHead]: 20, [R.length - 1]: 30 }) });

    /* --- Requisitos --- */
    const head = ['Código', 'Requisito', 'Bloco', 'Produtos (bloco)', 'Ramo', 'Existe no core', 'Status', ...S.map(s => s.name), 'Seções alocadas', 'Seções em gap', 'Nº de seções em gap', 'Descrição (resumo)', 'Última alteração'];
    const rows = reqs.map(r => {
      const i = info.get(r.id);
      const desc = plain(r.description).replace(/\s+/g, ' ');
      return [c(r.code, 'code'), c(r.name, 'strong'), c(blocoName(r.bloco), 'cell'),
        c(Store.produtosOf(p, r.bloco || '__sem').map(x => x.code || x.name).join(', '), 'cell'), c(ramoText(r.ramos), 'cell'), core(r), c(i.status, statusStyle(i.status)),
        ...S.map(s => !r.sections.includes(s.id) ? c('—', 'na') : i.al.includes(s.id) ? c('Alocado', 'ok') : c('Gap', 'gap')),
        c(secNames(i.al), 'cell'), c(secNames(i.gap), i.gap.length ? 'cell' : 'cell'), c(i.gap.length, i.gap.length ? 'gap' : 'num'),
        c(desc.length > 300 ? desc.slice(0, 297) + '…' : desc, 'cell'), c(fmtDate(r.updatedAt), 'cell')];
    });
    sheets.push(listSheet({
      name: 'Requisitos', tab: '#747883', head, rows, freezeCol: 2,
      widths: [11, 44, 24, 18, 26, 13, 14, ...S.map(() => 12), 32, 28, 11, 60, 16],
      headStyles: Object.fromEntries(S.map((s, k) => [7 + k, 'headC']).concat([[S.length + 9, 'headC'], [5, 'headC']])),
      pre: intro('Requisitos do projeto', `${p.name} · ${reqs.length} requisitos · filtre pelo cabeçalho (ex.: Status = Parcial, ou uma seção = Gap)`),
    }));

    /* --- Alocação por seção (formato longo) --- */
    const long = [];
    reqs.forEach(r => {
      const i = info.get(r.id);
      r.sections.forEach(sid => {
        const on = i.al.includes(sid);
        long.push([c(r.code, 'code'), c(r.name, 'cell'), c(blocoName(r.bloco), 'cell'), c(ramoText(r.ramos), 'cell'), core(r), c(secName(sid), 'cell'),
          c(on ? 'Alocado' : 'Gap', on ? 'ok' : 'gap'), c(i.status, statusStyle(i.status)), c(on ? 1 : 0, 'num')]);
      });
    });
    sheets.push(listSheet({
      name: 'Alocação por seção', tab: '#A19D98', head: ['Código', 'Requisito', 'Bloco', 'Ramo', 'Existe no core', 'Seção', 'Situação na seção', 'Status do requisito', 'Alocado (1/0)'],
      rows: long, widths: [11, 44, 24, 26, 13, 14, 16, 18, 12], freezeCol: 2, headStyles: { 4: 'headC', 6: 'headC', 8: 'headC' },
      pre: intro('Alocação por seção', 'Uma linha por requisito em cada seção da biblioteca. Some a coluna "Alocado (1/0)" numa tabela dinâmica para ter a cobertura.'),
    }));

    /* --- Mapa de blocos --- */
    const M = intro('Mapa de blocos', 'Alocados / total de requisitos do escopo, por bloco e seção. Verde = completo · âmbar claro = parcial · âmbar = nada alocado · cinza = não se aplica.');
    const mh = ['Bloco', 'Produtos', ...mx.sections.map(s => s.name), 'Alocados', 'Total', 'Cobertura', 'Situação'];
    M.push(mh.map((h, i) => c(h, i > 1 ? 'headC' : 'head')));
    mx.rows.forEach(row => {
      const key = row.bloco ? row.bloco.id : '__sem';
      M.push([c(row.bloco ? row.bloco.name : 'Sem bloco', 'strong'), c(Store.produtosOf(p, key).map(x => x.code || x.name).join(', '), 'cell'),
        ...mx.sections.map(sec => { const x = row.cells[sec.id]; if (!x) return c('—', 'na'); return c(`${x.done}/${x.total}`, x.done === x.total ? 'ok' : x.done ? 'part' : 'gap'); }),
        c(row.done, 'num'), c(row.total, 'num'), c(row.total ? row.done / row.total : null, 'pct'),
        c(row.complete ? 'Completo' : row.done ? 'Parcial' : 'Nada alocado', row.complete ? 'stOk' : row.done ? 'stPart' : 'stGap')]);
    });
    const totS = sec => mx.rows.reduce((a, r) => { const x = r.cells[sec.id]; if (x) { a.d += x.done; a.t += x.total; } return a; }, { d: 0, t: 0 });
    M.push([c('Total por seção', 'grp'), c(null, 'grp'), ...mx.sections.map(sec => { const t = totS(sec); return c(`${t.d}/${t.t}`, 'grp'); }),
      c(cov.pairsDone, 'numB'), c(cov.pairsTotal, 'numB'), c(cov.pairsPct, 'pctB'), c(null, 'grp')]);
    sheets.push({ name: 'Mapa de blocos', tab: '#5E9C7A', cols: [30, 18, ...mx.sections.map(() => 12), 10, 10, 11, 14], rows: M,
      freeze: { row: 4, col: 1 }, filter: `A4:${XLSX.ref(3 + mx.rows.length, mh.length - 1)}`, heights: { 3: 30 } });

    /* --- Pendências --- */
    const pend = reqs.filter(r => { const i = info.get(r.id); return i.status === 'Parcial' || i.status === 'Não alocado'; });
    sheets.push(listSheet({
      name: 'Pendências', tab: '#C08A2E', head: ['Código', 'Requisito', 'Bloco', 'Ramo', 'Existe no core', 'Status', 'Seções em gap', 'Nº de seções em gap', 'Seções já alocadas', 'Produtos afetados (bloco)'],
      rows: pend.map(r => { const i = info.get(r.id); return [c(r.code, 'code'), c(r.name, 'strong'), c(blocoName(r.bloco), 'cell'), c(ramoText(r.ramos), 'cell'), core(r), c(i.status, statusStyle(i.status)),
        c(secNames(i.gap), 'cellW'), c(i.gap.length, 'gap'), c(secNames(i.al) || '—', 'cell'), c(Store.produtosOf(p, r.bloco || '__sem').map(prodLabel).join('; '), 'cell')]; }),
      widths: [11, 44, 24, 26, 13, 14, 36, 11, 32, 34], freezeCol: 2, headStyles: { 4: 'headC', 7: 'headC' },
      pre: intro('Pendências do escopo', pend.length ? `${pend.length} requisitos do escopo com gap. Filtre por bloco ou status para distribuir o trabalho.` : 'Nenhuma pendência: todo o escopo está alocado.'),
    }));

    /* --- Produtos --- */
    const prodRows = [];
    mx.rows.concat(Store.state.blocos.filter(b => !mx.rows.some(r => r.bloco && r.bloco.id === b.id)).map(b => ({ bloco: b, reqs: [], done: 0, total: 0 })))
      .forEach(row => {
        const key = row.bloco ? row.bloco.id : '__sem';
        Store.produtosOf(p, key).forEach(x => prodRows.push([c(x.code, 'strong'), c(x.name, 'cell'), c(row.bloco ? row.bloco.name : 'Sem bloco', 'cell'),
          c(row.reqs.length, 'num'), c(row.total ? row.done / row.total : null, 'pct')]));
      });
    sheets.push(listSheet({
      name: 'Produtos', tab: '#A8875A', head: ['Código do produto', 'Produto', 'Bloco afetado', 'Requisitos do bloco', 'Cobertura do bloco'],
      rows: prodRows, widths: [16, 40, 30, 14, 14], headStyles: { 3: 'headC', 4: 'headC' },
      pre: intro('Produtos afetados', prods.length ? `${prods.length} produtos · uma linha por produto em cada bloco. Filtre por produto para ver todos os blocos que ele impacta.` : 'Nenhum produto informado neste projeto.'),
    }));

    /* --- Descrições --- */
    const D = intro('Descrições dos requisitos', 'Texto completo, agrupado por bloco.');
    D.push(['Código', 'Requisito', 'Bloco', 'Seções neste projeto', 'Descrição'].map(h => c(h, 'head')));
    let lastB;
    reqs.forEach(r => {
      if ((r.bloco || null) !== lastB) { lastB = r.bloco || null; D.push([c(blocoName(r.bloco), 'grp'), c(null, 'grp'), c(null, 'grp'), c(null, 'grp'), c(null, 'grp')]); }
      D.push([c(r.code, 'code'), c(r.name, 'strong'), c(blocoName(r.bloco), 'cell'), c(secNames(info.get(r.id).al) || '—', 'cellW'), c(plain(r.description) || '—', 'desc')]);
    });
    sheets.push({ name: 'Descrições', tab: '#232836', cols: [11, 36, 22, 26, 110], rows: D, freeze: { row: 4, col: 2 }, heights: { 3: 22 } });

    return { name: `gap-${fileSafe(p.name)}.xlsx`, data: XLSX.build({ title: p.name, author: Store.author, styles: STYLES, sheets }) };
  }

  /* ======================= Todos os projetos ======================= */
  function all() {
    const st = Store.state, S = SECS();
    const sheets = [];

    // Projetos
    const P = st.projects.map(p => {
      const cov = Store.coverage(p), mx = Store.blockMatrix(p);
      const prods = Store.projectProdutos(p);
      return [c(p.name, 'strong'), c(p.ramos.length ? ramoNames(p.ramos) : 'Todos os ramos', 'cell'), c(prods.map(prodLabel).join('; '), 'cell'),
        c(cov.total, 'num'), c(cov.allocated, 'num'), c(cov.missing, cov.missing ? 'gap' : 'num'), c(cov.pct, 'pct'),
        c(cov.pairsDone, 'num'), c(cov.pairsTotal, 'num'), c(cov.pairsPct, 'pct'),
        ...cov.bySection.map(b => b.total ? c(b.pct, b.done === b.total ? 'ok' : b.done ? 'part' : 'gap') : c('—', 'na')),
        c(`${mx.complete}/${mx.blocks}`, 'cellC'), c(fmtDate(p.updatedAt), 'cell')];
    });
    const pSheet = listSheet({
      name: 'Projetos', tab: GRAPH, head: ['Projeto', 'Ramo', 'Produtos', 'Requisitos no escopo', 'Alocados', 'Não alocados', 'Cobertura', 'Itens alocados', 'Itens no escopo', 'Cobertura (itens)', ...S.map(s => s.name), 'Blocos completos', 'Última alteração'],
      rows: P, widths: [46, 26, 40, 12, 10, 11, 11, 11, 11, 11, ...S.map(() => 11), 11, 16], freezeCol: 1,
      headStyles: Object.fromEntries(Array.from({ length: 8 + S.length }, (_, i) => [3 + i, 'headC'])),
      pre: intro('Projetos', `${st.projects.length} projetos · ${st.requirements.length} requisitos na biblioteca · exportado em ${fmtDate(new Date().toISOString())}. Nas colunas de seção, a cobertura daquela seção (verde = completa).`),
    });
    // as colunas de seção são porcentagens
    pSheet.rows.slice(4).forEach(r => r.forEach((cell, i) => { if (i >= 10 && i < 10 + S.length && typeof cell.v === 'number') cell.s = cell.s + 'Pct'; }));
    sheets.push(Object.assign(pSheet, { active: true }));

    // Alocação de todos (longo)
    const L = [];
    st.projects.forEach(p => {
      const scopeIds = new Set(Store.scopeOf(p).map(r => r.id));
      st.requirements.filter(r => scopeIds.has(r.id) || Store.allocOf(p, r.id)).sort(Store.byBloco).forEach(r => {
        const i = reqStatus(p, r, scopeIds.has(r.id));
        r.sections.forEach(sid => {
          const on = i.al.includes(sid);
          L.push([c(p.name, 'cell'), c(r.code, 'code'), c(r.name, 'cell'), c(blocoName(r.bloco), 'cell'), c(ramoText(r.ramos), 'cell'), core(r), c(secName(sid), 'cell'),
            c(on ? 'Alocado' : 'Gap', on ? 'ok' : 'gap'), c(i.status, statusStyle(i.status)), c(on ? 1 : 0, 'num')]);
        });
      });
    });
    sheets.push(listSheet({
      name: 'Alocação', tab: '#A19D98', head: ['Projeto', 'Código', 'Requisito', 'Bloco', 'Ramo', 'Existe no core', 'Seção', 'Situação na seção', 'Status do requisito', 'Alocado (1/0)'],
      rows: L, widths: [32, 11, 42, 24, 26, 13, 14, 16, 18, 12], freezeCol: 3, headStyles: { 5: 'headC', 7: 'headC', 9: 'headC' },
      pre: intro('Alocação de todos os projetos', 'Uma linha por projeto × requisito × seção. Use filtros ou uma tabela dinâmica (Projeto nas colunas, Seção nas linhas, soma de "Alocado").'),
    }));

    // Biblioteca
    const B = st.requirements.slice().sort(Store.byBloco).map(r => {
      const used = st.projects.filter(p => Store.allocOf(p, r.id));
      return [c(r.code, 'code'), c(r.name, 'strong'), c(blocoName(r.bloco), 'cell'), c(ramoText(r.ramos), 'cell'), core(r),
        ...S.map(s => r.sections.includes(s.id) ? c('Sim', 'ok') : c('—', 'na')),
        c(used.length, used.length ? 'num' : 'gap'), c(used.map(p => p.name).join('; '), 'cell'),
        c(plain(r.description).replace(/\s+/g, ' ').slice(0, 300), 'cell'), c(fmtDate(r.createdAt), 'cell'), c(fmtDate(r.updatedAt), 'cell')];
    });
    sheets.push(listSheet({
      name: 'Biblioteca', tab: '#747883', head: ['Código', 'Requisito', 'Bloco', 'Ramo', 'Existe no core', ...S.map(s => s.name), 'Nº de projetos', 'Projetos', 'Descrição (resumo)', 'Criado em', 'Última alteração'],
      rows: B, widths: [11, 44, 24, 26, 13, ...S.map(() => 11), 11, 40, 60, 16, 16], freezeCol: 2,
      headStyles: Object.fromEntries(S.map((s, k) => [5 + k, 'headC']).concat([[5 + S.length, 'headC'], [4, 'headC']])),
      pre: intro('Biblioteca de requisitos', `${st.requirements.length} requisitos · colunas de seção: Sim = o requisito existe naquela seção.`),
    }));

    // Produtos de todos os projetos
    const PR = [];
    st.projects.forEach(p => Store.state.blocos.map(b => b.id).concat('__sem').forEach(k => Store.produtosOf(p, k).forEach(x =>
      PR.push([c(p.name, 'cell'), c(x.code, 'strong'), c(x.name, 'cell'), c(blocoName(k === '__sem' ? null : k), 'cell')]))));
    sheets.push(listSheet({
      name: 'Produtos', tab: '#A8875A', head: ['Projeto', 'Código do produto', 'Produto', 'Bloco afetado'], rows: PR, widths: [36, 16, 40, 30],
      pre: intro('Produtos afetados', 'Uma linha por produto em cada bloco de cada projeto.'),
    }));

    return { name: `gap-analysis-todos-os-projetos.xlsx`, data: XLSX.build({ title: 'Gap Analysis — todos os projetos', author: Store.author, styles: Object.assign({}, STYLES, { okPct: Object.assign({}, STYLES.ok, { fmt: '0%' }), partPct: Object.assign({}, STYLES.part, { fmt: '0%' }), gapPct: Object.assign({}, STYLES.gap, { fmt: '0%' }) }), sheets }) };
  }

  const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  async function download(file) { UI.download(file.name, await file.data, MIME); }

  window.Excel = { project, all, download, MIME };
})();
