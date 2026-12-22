/* =========================================================================
   Gap Analysis — Status executivo do projeto (3 slides)
   Os slides são descritos uma vez, como formas simples (retângulo e texto)
   numa área de 1280 × 720, e desenhados de dois jeitos:
   - na tela (#/projeto/:id/status), em HTML — também vira PDF pela impressão;
   - em PowerPoint (.pptx), com formas nativas e editáveis.
   Cores: verde escuro, verde, vermelho e branco.
   ========================================================================= */
(function () {
  'use strict';
  const C = {
    g9: '0B4A2E', g7: '14633D', g6: '1E7B45', g1: 'E6F1EA', g0: 'F3F8F5', r: 'C8102E', r1: 'FBEAEC',
    ink: '1F2A24', muted: '5E6B64', gray: 'A7B1AC', line: 'DCE5DF', w: 'FFFFFF', onDark: 'CFE6D7', onDark2: '9CCBAE', darkLine: '2D6B4B', redLight: 'F07A8A',
  };
  const W = 1280, H = 720, M = 56;

  /* ----- Dados ----- */
  const pct = x => Math.round(x * 100) + '%';
  const share = (a, b) => (b ? a / b : 0);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  function model(p) {
    const cov = Store.coverage(p), d = Store.devSummary(p);
    const allocIds = new Set(p.allocations.map(a => a.reqId));
    // Backlog fica fora do que será desenvolvido agora (mas não é gap)
    const nowIds = new Set(p.allocations.filter(a => !a.backlog).map(a => a.reqId));
    const scope = Store.scopeOf(p);
    const allocated = Store.state.requirements.filter(r => nowIds.has(r.id));
    const blocoOf = r => Store.getBloco(r.bloco);
    const rows = Store.state.blocos.map(b => ({ id: b.id, name: b.name })).concat([{ id: null, name: 'Sem bloco' }]).map(b => {
      const mine = allocated.filter(r => (blocoOf(r)?.id || null) === b.id);
      const dev = mine.filter(r => r.core === false).length, core = mine.filter(r => r.core === true).length;
      const gap = scope.filter(r => !allocIds.has(r.id) && (blocoOf(r)?.id || null) === b.id).length;
      return { name: b.name, dev, core, ni: mine.length - dev - core, total: mine.length, gap };
    }).filter(x => x.total || x.gap).sort((a, b) => b.dev - a.dev || b.total - a.total);
    const devReqs = d.reqs.dev.slice().sort(Store.byBloco);
    return {
      p, cov, d, rows, devReqs, backlog: Store.backlogOf(p).length, ss: Store.statusSummary(p),
      sections: cov.bySection.filter(s => s.total),
      produtos: Store.projectProdutos(p).length,
      ramos: (p.ramos || []).map(id => Store.getRamo(id)?.name).filter(Boolean),
      date: new Date().toLocaleDateString('pt-BR'),
      blocoName: r => blocoOf(r)?.name || 'Sem bloco',
    };
  }

  /* ----- Formas ----- */
  const clip = (s, w, size) => { s = String(s || ''); const n = Math.max(4, Math.floor(w / (size * 0.53))); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };
  /** Texto: string (\n = novo parágrafo) ou parágrafos de trechos [{ s, b, c, size }]. */
  const paras = (text, o) => (typeof text === 'string' || typeof text === 'number' ? String(text).split('\n').map(l => [{ s: l }]) : Array.isArray(text[0]) ? text : [text])
    .map(runs => runs.map(r => ({ s: String(r.s), b: r.b ?? o.bold ?? false, c: r.c || o.color || C.ink, size: r.size || o.size || 14 })));

  function slideBase(m, i, eyebrow, title) {
    const S = [];
    const R = (x, y, w, h, fill, o = {}) => S.push({ t: 'rect', x, y, w, h, fill, r: o.r || 0, line: o.line || null });
    const T = (x, y, w, h, text, o = {}) => S.push({ t: 'text', x, y, w, h, paras: paras(text, o), align: o.align || 'l', valign: o.valign || 't' });
    R(0, 0, W, 8, C.g9);
    T(M, 30, 900, 18, eyebrow.toUpperCase(), { size: 12, bold: true, color: C.g6 });
    T(M, 52, W - 2 * M, 72, title, { size: 28, bold: true, color: C.g9, valign: 'm' });
    R(M, 132, 56, 4, C.r);
    T(M + 72, 126, W - 2 * M - 72, 18, clip([m.p.name, m.ramos.length ? 'Ramo: ' + m.ramos.join(', ') : 'Todos os ramos'].join(' · '), W - 2 * M - 72, 13), { size: 13, color: C.muted, valign: 'm' });
    R(M, 676, W - 2 * M, 1, C.line);
    T(M, 684, 900, 16, `Gap Analysis · ${m.doc || 'Status executivo'} · ${m.date}`, { size: 10.5, color: C.muted });
    T(W - M - 100, 684, 100, 16, `${i} / 3`, { size: 10.5, color: C.muted, align: 'r' });
    return { S, R, T };
  }

  function slide1(m) {
    const { cov, d } = m;
    const title = cov.total
      ? `${pct(cov.pct)} do escopo já especificado; ${d.dev ? plural(d.dev, 'requisito precisa', 'requisitos precisam') + ' ser desenvolvidos' : d.total ? 'nada a desenvolver até aqui' : 'nenhum requisito alocado ainda'}`.replace('precisa ser desenvolvidos', 'precisa ser desenvolvido')
      : 'Projeto sem requisitos no escopo';
    const { S, R, T } = slideBase(m, 1, 'Status executivo · visão geral', title);
    const cards = [
      { label: 'Escopo do projeto', v: cov.total, extra: '', sub: 'requisitos da biblioteca que valem para o ramo', ac: C.g9, vc: C.g9 },
      { label: 'Especificados', v: cov.allocated, extra: pct(cov.pct), sub: `alocados no projeto · ${plural(cov.missing, 'em gap', 'em gap')}${m.backlog ? ` · ${m.backlog} no backlog` : ''}`, ac: C.g6, vc: C.g9 },
      { label: 'A desenvolver', v: d.dev, extra: d.total ? pct(share(d.dev, d.total)) : '', sub: 'não existem no sistema core', ac: C.r, vc: C.r },
      { label: 'Já existe no core', v: d.core, extra: d.total ? pct(share(d.core, d.total)) : '', sub: 'atendidos sem desenvolvimento', ac: C.g6, vc: C.g6 },
    ];
    const cw = (W - 2 * M - 3 * 20) / 4;
    cards.forEach((c, k) => {
      const x = M + k * (cw + 20);
      R(x, 168, cw, 136, C.g0, { r: 10 }); R(x, 168, 6, 136, c.ac);
      T(x + 24, 184, cw - 40, 16, c.label.toUpperCase(), { size: 11, bold: true, color: C.muted });
      T(x + 24, 204, cw - 40, 52, [{ s: c.v, size: 40, b: true, c: c.vc }, ...(c.extra ? [{ s: '  ' + c.extra, size: 18, b: true, c: c.ac === C.r ? C.r : C.g6 }] : [])], { valign: 'b' });
      T(x + 24, 262, cw - 40, 34, c.sub, { size: 12, color: C.muted });
    });
    // Desenvolvimento × core
    const bx = M, bw = 560;
    R(bx, 328, bw, 330, C.w, { r: 10, line: C.line });
    T(bx + 24, 346, bw - 48, 20, 'Especificados: desenvolvimento × sistema core', { size: 15, bold: true });
    T(bx + 24, 370, bw - 48, 18, `Dos ${plural(d.total, 'requisito alocado', 'requisitos alocados')} no projeto${m.backlog ? ` (fora os ${m.backlog} do backlog)` : ''}`.replace('fora os 1 do', 'fora o 1 do'), { size: 12, color: C.muted });
    const segs = [['A desenvolver', d.dev, C.r], ['Já existe no core', d.core, C.g6], ['Não avaliado', d.ni, C.gray]];
    let sx = bx + 24; const sw = bw - 48;
    if (!d.total) R(sx, 406, sw, 40, C.g1, { r: 6 });
    segs.forEach(([, n, c]) => { if (!n) return; const w = sw * share(n, d.total); R(sx, 406, w, 40, c); if (w > 34) T(sx, 406, w, 40, n, { size: 15, bold: true, color: C.w, align: 'c', valign: 'm' }); sx += w; });
    segs.forEach(([l, n, c], k) => {
      const y = 466 + k * 34;
      R(bx + 24, y + 4, 12, 12, c, { r: 3 });
      T(bx + 46, y, 300, 20, l, { size: 13 });
      T(bx + bw - 24 - 160, y, 160, 20, [{ s: n, b: true }, { s: d.total ? '  ·  ' + pct(share(n, d.total)) : '', c: C.muted }], { size: 13, align: 'r' });
    });
    R(bx + 24, 572, sw, 1, C.line);
    T(bx + 24, 584, sw, 60, (cov.missing ? `${plural(cov.missing, 'requisito do escopo ainda não foi alocado', 'requisitos do escopo ainda não foram alocados')} (gap). ${d.ni ? `${plural(d.ni, 'requisito alocado está', 'requisitos alocados estão')} sem avaliação de core.` : ''}`
      : `Todo o escopo está alocado. ${d.ni ? `${plural(d.ni, 'requisito está', 'requisitos estão')} sem avaliação de core.` : 'Todos os requisitos têm a avaliação de core.'}`)
      + (m.backlog ? ` Backlog: ${plural(m.backlog, 'requisito fica', 'requisitos ficam')} para um segundo momento — não ${m.backlog === 1 ? 'entra' : 'entram'} nesta entrega.` : ''), { size: 12, color: C.muted });
    // Cobertura por jornada
    const rx = M + bw + 24, rw = W - M - rx;
    R(rx, 328, rw, 330, C.w, { r: 10, line: C.line });
    T(rx + 24, 346, rw - 48, 20, 'Cobertura por jornada', { size: 15, bold: true });
    T(rx + 24, 370, rw - 48, 18, 'Requisitos alocados / previstos em cada jornada', { size: 12, color: C.muted });
    const secs = m.sections, rh = Math.min(32, 236 / Math.max(1, secs.length));
    secs.forEach((s, k) => {
      const y = 404 + k * rh, bxx = rx + 170, bww = rw - 170 - 100;
      T(rx + 24, y, 140, rh, clip(s.section.name, 140, 13), { size: 13, valign: 'm' });
      R(bxx, y + rh / 2 - 5, bww, 10, C.g1, { r: 5 });
      if (s.done) R(bxx, y + rh / 2 - 5, Math.max(10, bww * s.pct), 10, s.done === s.total ? C.g6 : C.g9, { r: 5 });
      T(rx + rw - 24 - 80, y, 80, rh, [{ s: `${s.done}`, b: true }, { s: ` / ${s.total}`, c: C.muted }], { size: 12.5, align: 'r', valign: 'm' });
    });
    return S;
  }

  function slide2(m) {
    const { d } = m;
    const withDev = m.rows.filter(r => r.dev);
    let title;
    if (!d.dev) title = d.total ? 'Nenhum requisito especificado precisa ser desenvolvido' : 'Ainda não há requisitos especificados';
    else if (withDev.length === 1) title = `Todo o desenvolvimento está em “${withDev[0].name}”`;
    else { const top = withDev.slice(0, 2), n = top[0].dev + top[1].dev; title = `“${top[0].name}” e “${top[1].name}” concentram ${pct(share(n, d.dev))} do desenvolvimento`; }
    const { S, R, T } = slideBase(m, 2, 'Status executivo · onde está o desenvolvimento', clip(title, 2 * (W - 2 * M), 28));
    // Barras por bloco
    const bx = M, bw = 784, by = 168, bh = 490;
    R(bx, by, bw, bh, C.w, { r: 10, line: C.line });
    T(bx + 24, by + 18, 420, 20, 'Requisitos especificados por bloco', { size: 15, bold: true });
    [['A desenvolver', C.r], ['No core', C.g6], ['Não avaliado', C.gray]].forEach(([l, c], k) => {
      const x = bx + bw - 24 - (3 - k) * 116; R(x, by + 24, 10, 10, c, { r: 2 }); T(x + 16, by + 20, 100, 18, l, { size: 11, color: C.muted });
    });
    T(bx + 24, by + 54, 240, 14, 'BLOCO', { size: 10, bold: true, color: C.muted });
    T(bx + 284, by + 54, 300, 14, 'COMPOSIÇÃO DOS ESPECIFICADOS', { size: 10, bold: true, color: C.muted });
    T(bx + bw - 24 - 150, by + 54, 60, 14, 'TOTAL', { size: 10, bold: true, color: C.muted, align: 'r' });
    T(bx + bw - 24 - 90, by + 54, 90, 14, 'A DESENV.', { size: 10, bold: true, color: C.muted, align: 'r' });
    let rows = m.rows.filter(r => r.total);
    if (rows.length > 10) { const rest = rows.slice(9); rows = rows.slice(0, 9).concat([{ name: `Outros ${rest.length} blocos`, dev: rest.reduce((n, r) => n + r.dev, 0), core: rest.reduce((n, r) => n + r.core, 0), ni: rest.reduce((n, r) => n + r.ni, 0), total: rest.reduce((n, r) => n + r.total, 0) }]); }
    const rh = Math.min(38, (bh - 96) / Math.max(1, rows.length));
    const barX = bx + 284, barW = bw - 284 - 24 - 170;
    if (!rows.length) T(bx + 24, by + 90, bw - 48, 40, 'Nenhum requisito alocado no projeto ainda.', { size: 13, color: C.muted });
    rows.forEach((r, k) => {
      const y = by + 78 + k * rh;
      if (k) R(bx + 24, y, bw - 48, 1, C.g1);
      T(bx + 24, y, 250, rh, clip(r.name, 250, 13), { size: 13, valign: 'm' });
      let x = barX;
      [[r.dev, C.r], [r.core, C.g6], [r.ni, C.gray]].forEach(([n, c]) => { if (!n) return; const w = barW * n / r.total; R(x, y + rh / 2 - 8, w, 16, c); if (w > 22) T(x, y + rh / 2 - 8, w, 16, n, { size: 10.5, bold: true, color: C.w, align: 'c', valign: 'm' }); x += w; });
      T(bx + bw - 24 - 150, y, 60, rh, r.total, { size: 12, color: C.muted, align: 'r', valign: 'm' });
      T(bx + bw - 24 - 60, y, 60, rh, r.dev ? r.dev : '—', { size: 14, bold: !!r.dev, color: r.dev ? C.r : C.gray, align: 'r', valign: 'm' });
    });
    // Painel à direita
    const px = bx + bw + 24, pw = W - M - px;
    R(px, by, pw, bh, C.g9, { r: 12 });
    T(px + 26, by + 24, pw - 52, 16, 'A DESENVOLVER', { size: 11, bold: true, color: C.onDark2 });
    T(px + 26, by + 42, pw - 52, 66, d.dev, { size: 56, bold: true, color: C.w, valign: 'm' });
    T(px + 26, by + 112, pw - 52, 36, `de ${plural(d.total, 'requisito especificado', 'requisitos especificados')}${d.total ? ` (${pct(share(d.dev, d.total))})` : ''}`, { size: 13, color: C.onDark });
    R(px + 26, by + 162, pw - 52, 1, C.darkLine);
    T(px + 26, by + 178, pw - 52, 16, 'ONDE SE CONCENTRA', { size: 11, bold: true, color: C.onDark2 });
    withDev.slice(0, 4).forEach((r, k) => {
      const y = by + 204 + k * 50;
      T(px + 26, y, pw - 52 - 50, 20, clip(r.name, pw - 52 - 50, 14), { size: 14, bold: true, color: C.w });
      T(px + pw - 26 - 50, y, 50, 20, r.dev, { size: 14, bold: true, color: C.w, align: 'r' });
      R(px + 26, y + 26, pw - 52, 5, C.darkLine, { r: 2 }); R(px + 26, y + 26, Math.max(5, (pw - 52) * share(r.dev, d.dev)), 5, C.redLight, { r: 2 });
    });
    if (!withDev.length) T(px + 26, by + 204, pw - 52, 40, 'Nenhum bloco com desenvolvimento.', { size: 13, color: C.onDark });
    R(px + 26, by + bh - 92, pw - 52, 1, C.darkLine);
    T(px + 26, by + bh - 78, pw - 52, 60, [[{ s: `${d.core}`, b: true, c: C.w }, { s: ` ${d.core === 1 ? 'requisito já atendido' : 'requisitos já atendidos'} pelo core` }], [{ s: `${m.produtos}`, b: true, c: C.w }, { s: ` ${m.produtos === 1 ? 'produto afetado' : 'produtos afetados'}` }]], { size: 13, color: C.onDark });
    return S;
  }

  /** Quantas linhas o texto ocupa quebrando por palavra (estimativa para o espaçamento). */
  const wrapCount = (text, max) => { let n = 1, len = 0; String(text).split(' ').forEach(w => { if (len && len + 1 + w.length > max) { n++; len = w.length; } else len += (len ? 1 : 0) + w.length; }); return n; };
  function slide3(m) {
    const { cov, d } = m;
    const incomplete = m.sections.filter(s => s.done < s.total);
    const title = cov.missing || d.ni
      ? `Para fechar o escopo: ${[cov.missing ? plural(cov.missing, 'requisito em gap', 'requisitos em gap') : '', d.ni ? plural(d.ni, 'sem avaliação de core', 'sem avaliação de core') : ''].filter(Boolean).join(' e ')}`
      : 'Escopo fechado: próximo passo é a estimativa com a TI';
    const { S, R, T } = slideBase(m, 3, 'Status executivo · pendências e próximos passos', title);
    const top = 168;
    // Pontos de atenção
    const cx = M, cw = 360;
    T(cx, top, cw, 20, 'Pontos de atenção', { size: 15, bold: true });
    const att = [
      { n: cov.missing, l: cov.missing ? 'requisitos do escopo em gap' : 'Nenhum requisito em gap', s: cov.missing ? 'Ainda não alocados no projeto' : 'Todo o escopo do ramo está alocado' },
      { n: d.ni, l: d.ni ? 'sem avaliação de sistema core' : d.total ? 'Todos avaliados no core' : 'Nada alocado para avaliar', s: d.ni ? 'Não se sabe ainda se precisam ser desenvolvidos' : d.total ? 'Cada requisito diz se existe no core' : 'A avaliação de core começa após a alocação' },
      { n: incomplete.length, l: incomplete.length ? (incomplete.length === 1 ? 'jornada com requisitos pendentes' : 'jornadas com requisitos pendentes') : 'Todas as jornadas completas', s: incomplete.length ? clip(incomplete.map(x => x.section.name).join(', '), 2 * 260, 11.5) : 'Cobertura de 100% em cada jornada' },
    ];
    att.forEach((a, k) => {
      const y = top + 34 + k * 154, bad = a.n > 0;
      R(cx, y, cw, 140, bad ? C.r1 : C.g0, { r: 10 }); R(cx, y, 6, 140, bad ? C.r : C.g6);
      T(cx + 24, y + 16, 90, 56, bad ? a.n : '✓', { size: bad ? 40 : 34, bold: true, color: bad ? C.r : C.g6, valign: 'm' });
      T(cx + 24, y + 76, cw - 48, 20, a.l, { size: 14, bold: true });
      T(cx + 24, y + 100, cw - 48, 34, a.s, { size: 11.5, color: C.muted });
    });
    // Requisitos a desenvolver
    const lx = cx + cw + 24, lw = 444;
    T(lx, top, lw, 20, [{ s: 'Requisitos a desenvolver' }, { s: d.dev ? `  ${d.dev}` : '', c: C.r }], { size: 15, bold: true });
    R(lx, top + 34, lw, 456, C.w, { r: 10, line: C.line });
    const list = d.dev > 10 ? m.devReqs.slice(0, 9) : m.devReqs;
    if (!list.length) T(lx + 20, top + 54, lw - 40, 40, 'Nenhum requisito marcado como “a desenvolver”.', { size: 13, color: C.muted });
    list.forEach((r, k) => {
      const y = top + 48 + k * 42;
      if (k) R(lx + 20, y - 4, lw - 40, 1, C.g1);
      T(lx + 20, y, 78, 18, r.code, { size: 11, bold: true, color: C.r });
      T(lx + 100, y, lw - 120, 18, clip(r.name, lw - 120, 13), { size: 13 });
      T(lx + 100, y + 18, lw - 120, 16, clip(m.blocoName(r), lw - 120, 10.5), { size: 10.5, color: C.muted });
    });
    if (d.dev > 10) T(lx + 20, top + 48 + 9 * 42 + 4, lw - 40, 18, `e mais ${d.dev - 9} — lista completa no Excel e na especificação`, { size: 11.5, color: C.muted });
    // Próximos passos
    const nx = lx + lw + 24, nw = W - M - nx;
    R(nx, top, nw, 490, C.g9, { r: 12 });
    T(nx + 24, top + 24, nw - 48, 16, 'PRÓXIMOS PASSOS', { size: 11, bold: true, color: C.onDark2 });
    const topDev = m.rows.filter(r => r.dev).slice(0, 2).map(r => r.name);
    const steps = [
      cov.missing && `Alocar os ${cov.missing} requisitos em gap — ou registrar que ficam fora do escopo.`,
      d.ni && `Avaliar com a TI se ${d.ni === 1 ? 'o requisito não avaliado já existe' : `os ${d.ni} requisitos não avaliados já existem`} no sistema core.`,
      d.dev && `Estimar com a TI os ${d.dev} requisitos a desenvolver${topDev.length ? `, começando por ${topDev.join(' e ')}` : ''}.`,
      m.ss.pending && `Concluir a escrita de ${m.ss.pending === 1 ? '1 requisito com pendência' : `${m.ss.pending} requisitos com pendência`} (em definição, em aprovação ou com revisão da TI).`,
      'Enviar a especificação para validação das áreas e da TI.',
      m.backlog && `Backlog: ${plural(m.backlog, 'requisito fica', 'requisitos ficam')} para um segundo momento — não ${m.backlog === 1 ? 'entra' : 'entram'} agora.`,
    ].filter(Boolean).map(s => s.replace('Alocar os 1 requisitos', 'Alocar o requisito').replace('Estimar com a TI os 1 requisitos', 'Estimar com a TI o requisito'));
    let sy = top + 58;
    steps.forEach((s, k) => {
      const y = sy, lines = wrapCount(s, Math.floor((nw - 90) / (13.5 * 0.47)));
      sy += Math.max(46, lines * 16.6 + 20);
      R(nx + 24, y, 30, 30, C.w, { r: 15 });
      T(nx + 24, y, 30, 30, k + 1, { size: 14, bold: true, color: C.g9, align: 'c', valign: 'm' });
      T(nx + 66, y + 5, nw - 90, lines * 16.2 + 8, s, { size: 13.5, color: C.w });
    });
    return S;
  }

  const slides = p => { const m = model(p); return [slide1(m), slide2(m), slide3(m)]; };

  /* ----- HTML ----- */
  const escH = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function shapeHTML(s) {
    const box = `left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px`;
    if (s.t === 'rect') return `<div class="sx-r" style="${box};background:#${s.fill};${s.r ? `border-radius:${s.r}px;` : ''}${s.line ? `box-shadow:inset 0 0 0 1px #${s.line};` : ''}"></div>`;
    const jc = { t: 'flex-start', m: 'center', b: 'flex-end' }[s.valign], ta = { l: 'left', c: 'center', r: 'right' }[s.align];
    return `<div class="sx-t" style="${box};justify-content:${jc};text-align:${ta}">${s.paras.map(p => `<p>${p.map(r => `<span style="font-size:${r.size}px;color:#${r.c};font-weight:${r.b ? 700 : 400}">${escH(r.s) || '&nbsp;'}</span>`).join('')}</p>`).join('')}</div>`;
  }
  const htmlOf = list => list.map((S, i) => `<div class="sx-wrap"><div class="sx-slide" aria-label="Slide ${i + 1} de ${list.length}">${S.map(shapeHTML).join('')}</div></div>`).join('');
  const html = p => htmlOf(slides(p));

  /* ----- PowerPoint (.pptx) ----- */
  const EMU = 9525; // 1 px (em 1280 × 720) = 9525 EMU → 13,333 × 7,5 pol (16:9)
  const e = v => Math.round(v * EMU);
  const escX = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
  const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const GRP = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';

  function shapeXML(s, id) {
    const xfrm = `<a:xfrm><a:off x="${e(s.x)}" y="${e(s.y)}"/><a:ext cx="${Math.max(1, e(s.w))}" cy="${Math.max(1, e(s.h))}"/></a:xfrm>`;
    if (s.t === 'rect') {
      const geom = s.r ? `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${Math.min(50000, Math.round(s.r / Math.min(s.w, s.h) * 100000))}"/></a:avLst></a:prstGeom>` : '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>';
      const ln = s.line ? `<a:ln w="9525"><a:solidFill><a:srgbClr val="${s.line}"/></a:solidFill></a:ln>` : '<a:ln><a:noFill/></a:ln>';
      return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Forma ${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm}${geom}<a:solidFill><a:srgbClr val="${s.fill}"/></a:solidFill>${ln}</p:spPr></p:sp>`;
    }
    const anchor = { t: 't', m: 'ctr', b: 'b' }[s.valign], algn = { l: 'l', c: 'ctr', r: 'r' }[s.align];
    const ps = s.paras.map(p => `<a:p><a:pPr algn="${algn}"><a:lnSpc><a:spcPct val="100000"/></a:lnSpc></a:pPr>${p.map(r =>
      `<a:r><a:rPr lang="pt-BR" sz="${Math.round(r.size * 75)}" b="${r.b ? 1 : 0}" dirty="0"><a:solidFill><a:srgbClr val="${r.c}"/></a:solidFill><a:latin typeface="Arial"/><a:cs typeface="Arial"/></a:rPr><a:t>${escX(r.s)}</a:t></a:r>`).join('')}</a:p>`).join('');
    return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Texto ${id}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${xfrm}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>`
      + `<p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="${anchor}"><a:noAutofit/></a:bodyPr><a:lstStyle/>${ps}</p:txBody></p:sp>`;
  }

  const THEME = `${HEAD}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Gap Analysis"><a:themeElements>`
    + `<a:clrScheme name="Gap Analysis"><a:dk1><a:srgbClr val="${C.ink}"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="${C.g9}"/></a:dk2><a:lt2><a:srgbClr val="${C.g0}"/></a:lt2>`
    + `<a:accent1><a:srgbClr val="${C.g9}"/></a:accent1><a:accent2><a:srgbClr val="${C.g6}"/></a:accent2><a:accent3><a:srgbClr val="${C.r}"/></a:accent3><a:accent4><a:srgbClr val="${C.gray}"/></a:accent4><a:accent5><a:srgbClr val="${C.g7}"/></a:accent5><a:accent6><a:srgbClr val="${C.redLight}"/></a:accent6>`
    + `<a:hlink><a:srgbClr val="${C.g6}"/></a:hlink><a:folHlink><a:srgbClr val="${C.g9}"/></a:folHlink></a:clrScheme>`
    + '<a:fontScheme name="Arial"><a:majorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>'
    + '<a:fmtScheme name="Office"><a:fillStyleLst>' + '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'.repeat(3) + '</a:fillStyleLst>'
    + '<a:lnStyleLst>' + '<a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>'.repeat(3) + '</a:lnStyleLst>'
    + '<a:effectStyleLst>' + '<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3) + '</a:effectStyleLst>'
    + '<a:bgFillStyleLst>' + '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'.repeat(3) + '</a:bgFillStyleLst></a:fmtScheme>'
    + '</a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>';

  /** S: lista de slides (cada um, uma lista de formas). Também usado pela apresentação de contratação. */
  function pptxFiles(S, titulo) {
    const n = S.length;
    const rel = (id, type, target) => `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`;
    const rels = list => `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.join('')}</Relationships>`;
    const CT = 'application/vnd.openxmlformats-officedocument.presentationml.';
    const files = [];
    const add = (name, data) => files.push({ name, data });
    add('[Content_Types].xml', `${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>`
      + `<Override PartName="/ppt/presentation.xml" ContentType="${CT}presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="${CT}slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="${CT}slideLayout+xml"/>`
      + S.map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="${CT}slide+xml"/>`).join('')
      + `<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/ppt/presProps.xml" ContentType="${CT}presProps+xml"/><Override PartName="/ppt/viewProps.xml" ContentType="${CT}viewProps+xml"/><Override PartName="/ppt/tableStyles.xml" ContentType="${CT}tableStyles+xml"/>`
      + '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>');
    add('_rels/.rels', rels([rel('rId1', 'officeDocument', 'ppt/presentation.xml'), '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>', rel('rId3', 'extended-properties', 'docProps/app.xml')]));
    const iso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    add('docProps/core.xml', `${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">`
      + `<dc:title>${escX(titulo)}</dc:title><dc:creator>${escX(Store.author || 'Gap Analysis')}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${iso}</dcterms:modified></cp:coreProperties>`);
    add('docProps/app.xml', `${HEAD}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Gap Analysis</Application><Slides>${n}</Slides></Properties>`);
    add('ppt/presentation.xml', `${HEAD}<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>`
      + S.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${10 + i}"/>`).join('') + '</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>');
    add('ppt/_rels/presentation.xml.rels', rels([rel('rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'), rel('rId2', 'theme', 'theme/theme1.xml'), rel('rId3', 'presProps', 'presProps.xml'), rel('rId4', 'viewProps', 'viewProps.xml'), rel('rId5', 'tableStyles', 'tableStyles.xml')]
      .concat(S.map((_, i) => rel(`rId${10 + i}`, 'slide', `slides/slide${i + 1}.xml`)))));
    add('ppt/presProps.xml', `${HEAD}<p:presentationPr ${NS}/>`);
    add('ppt/viewProps.xml', `${HEAD}<p:viewPr ${NS}><p:normalViewPr><p:restoredLeft sz="15620"/><p:restoredTop sz="94660"/></p:normalViewPr><p:gridSpacing cx="76200" cy="76200"/></p:viewPr>`);
    add('ppt/tableStyles.xml', `${HEAD}<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>`);
    add('ppt/theme/theme1.xml', THEME);
    const lvl = sz => `<a:lvl1pPr><a:defRPr sz="${sz}"><a:latin typeface="+mn-lt"/></a:defRPr></a:lvl1pPr>`;
    add('ppt/slideMasters/slideMaster1.xml', `${HEAD}<p:sldMaster ${NS}><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree>${GRP}</p:spTree></p:cSld>`
      + '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>'
      + `<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle>${lvl(3200)}</p:titleStyle><p:bodyStyle>${lvl(1800)}</p:bodyStyle><p:otherStyle>${lvl(1800)}</p:otherStyle></p:txStyles></p:sldMaster>`);
    add('ppt/slideMasters/_rels/slideMaster1.xml.rels', rels([rel('rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'), rel('rId2', 'theme', '../theme/theme1.xml')]));
    add('ppt/slideLayouts/slideLayout1.xml', `${HEAD}<p:sldLayout ${NS} type="blank" preserve="1"><p:cSld name="Em branco"><p:spTree>${GRP}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`);
    add('ppt/slideLayouts/_rels/slideLayout1.xml.rels', rels([rel('rId1', 'slideMaster', '../slideMasters/slideMaster1.xml')]));
    S.forEach((shapes, i) => {
      add(`ppt/slides/slide${i + 1}.xml`, `${HEAD}<p:sld ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${GRP}`
        + shapes.map((s, k) => shapeXML(s, k + 2)).join('') + '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>');
      add(`ppt/slides/_rels/slide${i + 1}.xml.rels`, rels([rel('rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml')]));
    });
    return files;
  }

  const MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  const slug = s => UI.normalizeText(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'projeto';
  const pptxOf = (S, titulo) => XLSX.zip(pptxFiles(S, titulo));
  /** { name, data: Promise<Uint8Array> } */
  const pptx = p => ({ name: `status-executivo-${slug(p.name)}.pptx`, data: pptxOf(slides(p), 'Status executivo — ' + p.name) });
  async function download(p) { const f = pptx(p); UI.download(f.name, await f.data, MIME); }

  window.Status = { model, slides, html, pptx, download, W, H,
    kit: { C, W, H, M, clip, pct, share, plural, wrapCount, slideBase, htmlOf, pptxOf, slug, MIME } };
})();
