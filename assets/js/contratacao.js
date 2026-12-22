/* =========================================================================
   Gap Analysis — Apresentação de contratação (3 slides para a liderança)
   Usa os números do projeto (o que falta no sistema) e o que a pessoa informa
   na tela (investimento, prazo, horas manuais, ganho). O que não foi informado
   não aparece nos slides: nenhum valor é inventado.
   As formas, a prévia em HTML e o PowerPoint são os do Status executivo.
   ========================================================================= */
(function () {
  'use strict';
  const { C, W, H, M, clip, pct, share, plural, wrapCount, slideBase } = Status.kit;

  const ALVOS = {
    core: { nome: 'Sistema core', falta: 'não existem no sistema core', falta1: 'não existe no sistema core', campos: ['core'] },
    cotador: { nome: 'Cotador', falta: 'não existem no cotador', falta1: 'não existe no cotador', campos: ['cotador'] },
    ambos: { nome: 'Core e cotador', falta: 'não existem no core ou no cotador', falta1: 'não existe no core ou no cotador', campos: ['core', 'cotador'] },
  };

  /* ----- Números digitados: "1.250.000,50", "R$ 250 mil", "1,2 mi" ----- */
  function parseNum(v) {
    let s = String(v == null ? '' : v).toLowerCase().replace(/r\$|\s/g, '');
    if (!s) return null;
    let k = 1;
    const suf = s.match(/(mil|milhão|milhao|milhões|milhoes|mi)$/);
    if (suf) { k = suf[1] === 'mil' ? 1e3 : 1e6; s = s.slice(0, -suf[1].length); }
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return /^\d+(\.\d+)?$/.test(s) ? Number(s) * k : NaN;
  }
  const fmt = (n, d = 0) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: d });
  function money(n) {
    const a = Math.abs(n), sinal = n < 0 ? '−' : '';
    if (a >= 999500) return `${sinal}R$ ${fmt(a / 1e6, 2)} mi`;
    if (a >= 10000) return `${sinal}R$ ${fmt(a / 1e3, a < 1e5 ? 1 : 0)} mil`;
    return `${sinal}R$ ${fmt(a)}`;
  }

  /* ----- Dados ----- */
  /** De qual sistema são as faltas, quando a pessoa ainda não escolheu. */
  function alvoPadrao(p) {
    const ids = new Set(p.allocations.filter(a => !a.backlog).map(a => a.reqId));
    const reqs = Store.state.requirements.filter(r => ids.has(r.id));
    const core = reqs.some(r => r.core === false), cot = reqs.some(r => r.cotador === false);
    return core && cot ? 'ambos' : cot ? 'cotador' : 'core';
  }

  function model(p, o = p.contratacao || {}) {
    const alvoId = ALVOS[o.alvo] ? o.alvo : alvoPadrao(p), alvo = ALVOS[alvoId];
    // Mesma regra do Status executivo: o backlog não entra na conta
    const allocs = new Map(p.allocations.filter(a => !a.backlog).map(a => [a.reqId, a]));
    const reqs = Store.state.requirements.filter(r => allocs.has(r.id));
    const falta = reqs.filter(r => alvo.campos.some(c => r[c] === false));
    const atende = reqs.filter(r => alvo.campos.every(c => r[c] === true));
    const faltaIds = new Set(falta.map(r => r.id));
    const jornadas = Store.SECTIONS.map(s => {
      const mine = reqs.filter(r => allocs.get(r.id).sections.includes(s.id));
      return { name: s.name, total: mine.length, falta: mine.filter(r => faltaIds.has(r.id)).length };
    }).filter(x => x.total).sort((a, b) => b.falta - a.falta || b.total - a.total);
    const blocos = Store.state.blocos.map(b => ({ id: b.id, name: b.name })).concat({ id: null, name: 'Sem bloco' })
      .map(b => ({ name: b.name, falta: falta.filter(r => (Store.getBloco(r.bloco)?.id || null) === b.id).length }))
      .filter(b => b.falta).sort((a, b) => b.falta - a.falta);
    const produtos = new Map();
    falta.forEach(r => Store.produtosOfReq(p, r).forEach(x => produtos.set(Store.prodKey(x), x.name || x.code)));
    const prio = Store.prioridadesOf(p)[0];
    const num = k => { const n = parseNum(o[k]); return Number.isFinite(n) && n > 0 ? n : null; };
    const inv = num('investimento'), mensal = num('mensal'), prazo = num('prazo'), horas = num('horas'), custoHora = num('custoHora'), ganhoExtra = num('ganho');
    const ganhoHoras = horas && custoHora ? horas * custoHora : 0;
    const ganho = ganhoHoras + (ganhoExtra || 0) || null;
    const liquido = ganho ? ganho - (mensal || 0) : null;
    const m = {
      p, alvoId, alvo, total: reqs.length, falta, atende: atende.length, ni: reqs.length - falta.length - atende.length,
      jornadas, blocos, produtos: [...produtos.values()],
      prontos: falta.filter(r => Store.statusOf(p, r.id) === 'completo').length,
      prio: prio ? { name: prio.name, n: falta.filter(r => allocs.get(r.id).prioridade === prio.id).length } : null,
      backlog: p.allocations.length - allocs.size,
      objeto: String(o.objeto || '').trim() || objetoPadrao(p),
      inv, mensal, prazo, horas, custoHora, ganhoHoras, ganho, liquido,
      payback: inv && liquido > 0 ? inv / liquido : null,
      ramos: (p.ramos || []).map(id => Store.getRamo(id)?.name).filter(Boolean),
      date: new Date().toLocaleDateString('pt-BR'), doc: 'Proposta de contratação', n: 3,
    };
    m.impactos = linhas(o.impactos); if (!m.impactos.length) m.impactos = sugestoes(m);
    m.pedido = String(o.pedido || '').trim() || pedidoPadrao(m);
    return m;
  }
  const linhas = s => String(s || '').split('\n').map(x => x.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean).slice(0, 4);
  const objetoPadrao = p => `Desenvolvimento de ${p.name}`;
  const pedidoPadrao = m => (m.inv ? `Aprovar a contratação, com investimento de ${money(m.inv)}${m.mensal ? ` e ${money(m.mensal)} por mês` : ''}.` : 'Autorizar o pedido de propostas a fornecedores para este escopo.');

  /** Impactos tirados só dos números do projeto e do que foi informado. */
  function sugestoes(m) {
    const n = m.falta.length, j = m.jornadas[0], out = [];
    if (!n) return out;
    if (m.horas) out.push(`${fmt(m.horas)} horas de trabalho manual continuam todo mês${m.ganhoHoras ? `, ao custo de ${money(m.ganhoHoras * 12)} por ano` : ''}.`);
    if (j && j.falta) out.push(`${j.name} é a jornada com mais lacunas: ${j.falta} de ${plural(j.total, 'requisito', 'requisitos')} sem sistema que atenda.`);
    if (m.produtos.length) out.push(`${m.produtos.length === 1 ? '1 produto fica' : m.produtos.length + ' produtos ficam'} com requisitos sem atendimento: ${(m.produtos.length > 3 ? m.produtos.slice(0, 2) : m.produtos).join(', ')}${m.produtos.length > 3 ? ` e mais ${m.produtos.length - 2}` : ''}.`);
    if (m.prio && m.prio.n) out.push(`${plural(m.prio.n, 'requisito que falta está', 'requisitos que faltam estão')} na prioridade mais alta do projeto (${m.prio.name}).`);
    if (m.blocos.length > 2) out.push(`“${m.blocos[0].name}” e “${m.blocos[1].name}” concentram ${pct(share(m.blocos[0].falta + m.blocos[1].falta, n))} do que falta.`);
    else if (m.blocos.length) out.push(`O que falta está em ${m.blocos.map(b => `“${b.name}”`).join(' e ')}.`);
    return out.slice(0, 4);
  }

  /** O que falta informar para a apresentação ficar completa (aviso da tela; não vai para os slides). */
  function faltando(m, o = {}) {
    const out = [];
    if (!m.inv) out.push('investimento');
    if (!m.prazo) out.push('prazo');
    if (!m.ganho) out.push(m.horas && !m.custoHora ? 'custo da hora' : 'ganho (horas manuais × custo da hora, ou outro ganho)');
    return out;
  }

  /* ----- Slides ----- */
  const base = (m, i, eyebrow, title) => slideBase(m, i, 'Proposta de contratação · ' + eyebrow, clip(title, 1.85 * (W - 2 * M), 28));

  function cards(k, list, y, h) {
    const { R, T } = k, gap = 20, cw = (W - 2 * M - (list.length - 1) * gap) / list.length;
    list.forEach((c, i) => {
      const x = M + i * (cw + gap);
      R(x, y, cw, h, C.g0, { r: 10 }); R(x, y, 6, h, c.red ? C.r : C.g6);
      T(x + 24, y + 16, cw - 40, 16, c.label.toUpperCase(), { size: 11, bold: true, color: C.muted });
      const size = Math.min(40, Math.floor((cw - 44) / (String(c.v).length * 0.58)));
      T(x + 24, y + 36, cw - 40, 52, c.v, { size, bold: true, color: c.red ? C.r : C.g9, valign: 'm' });
      T(x + 24, y + 94, cw - 40, h - 100, clip(c.sub, 1.8 * (cw - 40), 12), { size: 12, color: C.muted });
    });
  }

  // 1. Por que contratar
  function slide1(m) {
    const n = m.falta.length;
    const k = base(m, 1, 'por que contratar', n
      ? `${n} de ${plural(m.total, 'requisito', 'requisitos')} do projeto ${n === 1 ? m.alvo.falta1 : m.alvo.falta}`
      : 'Nenhum requisito do projeto está marcado como não atendido');
    const { R, T, S } = k, top = 168, h = 490, lw = 392;
    R(M, top, lw, h, C.g9, { r: 12 });
    T(M + 32, top + 32, lw - 64, 16, 'SEM SISTEMA QUE ATENDA', { size: 12, bold: true, color: C.onDark2 });
    T(M + 32, top + 58, lw - 64, 116, pct(share(n, m.total)), { size: 96, bold: true, color: C.w, valign: 'm' });
    T(M + 32, top + 184, lw - 64, 44, `dos ${plural(m.total, 'requisito que o projeto precisa', 'requisitos que o projeto precisa')}`, { size: 17, color: C.onDark });
    R(M + 32, top + 250, lw - 64, 1, C.darkLine);
    T(M + 32, top + 270, lw - 64, 16, 'O QUE CONTRATAR', { size: 12, bold: true, color: C.onDark2 });
    T(M + 32, top + 294, lw - 64, 80, clip(m.objeto, 2.7 * (lw - 64), 19), { size: 19, bold: true, color: C.w });
    T(M + 32, top + h - 90, lw - 64, 64, [[{ s: String(m.atende), b: true, c: C.w }, { s: ` já ${m.atende === 1 ? 'atendido' : 'atendidos'} hoje` }],
      ...(m.ni ? [[{ s: String(m.ni), b: true, c: C.w }, { s: ' ainda sem avaliação' }]] : [])], { size: 14, color: C.onDark, valign: 'b' });
    const rx = M + lw + 24, rw = W - M - rx;
    R(rx, top, rw, h, C.w, { r: 12, line: C.line });
    T(rx + 32, top + 28, rw - 64, 22, 'Onde está a lacuna, por jornada', { size: 17, bold: true });
    T(rx + 32, top + 54, rw - 64, 18, 'Requisitos sem atendimento / total da jornada', { size: 12.5, color: C.muted });
    const js = m.jornadas.slice(0, 7), rh = Math.min(62, (h - 110) / Math.max(1, js.length)), bx = rx + 190, bw = rw - 190 - 128;
    js.forEach((j, i) => {
      const y = top + 90 + i * rh;
      T(rx + 32, y, 150, rh, clip(j.name, 150, 15), { size: 15, bold: true, valign: 'm' });
      R(bx, y + rh / 2 - 9, bw, 18, C.g1, { r: 4 });
      if (j.falta) R(bx, y + rh / 2 - 9, Math.max(8, bw * share(j.falta, j.total)), 18, C.r, { r: 4 });
      T(rx + rw - 32 - 90, y, 90, rh, [{ s: String(j.falta), b: true, size: 18, c: j.falta ? C.r : C.g6 }, { s: ` / ${j.total}`, size: 13, c: C.muted }], { align: 'r', valign: 'm' });
    });
    return S;
  }

  // 2. Impactos
  function slide2(m) {
    const n = m.falta.length, js = m.jornadas.filter(j => j.falta);
    const alvo = [m.produtos.length && plural(m.produtos.length, 'produto', 'produtos'), js.length && plural(js.length, 'jornada', 'jornadas')].filter(Boolean);
    const k = base(m, 2, 'impactos', n
      ? (m.ganhoHoras ? `Não contratar mantém ${money(m.ganhoHoras * 12)} por ano em trabalho manual e afeta ${alvo[0] || plural(n, 'requisito', 'requisitos')}`
        : `Sem a contratação, ${alvo.join(' e ') || 'o projeto'} ${n && alvo.length === 1 && /^1 /.test(alvo[0]) ? 'continua' : 'continuam'} com lacunas de sistema`)
      : 'Sem lacunas marcadas, não há impacto a mostrar');
    const { R, T, S } = k;
    const list = [
      m.horas && { label: 'Trabalho manual', v: `${fmt(m.horas)} h/mês`, sub: m.ganhoHoras ? `${money(m.ganhoHoras)} por mês` : 'horas gastas hoje com o processo', red: true },
      m.produtos.length && { label: 'Produtos afetados', v: m.produtos.length, sub: 'têm ao menos um requisito sem atendimento', red: true },
      { label: 'Jornadas afetadas', v: `${js.length} de ${m.jornadas.length}`, sub: 'têm ao menos um requisito sem atendimento', red: js.length > 0 },
      { label: 'Requisitos sem sistema', v: n, sub: `${pct(share(n, m.total))} do escopo do projeto`, red: n > 0 },
    ].filter(Boolean);
    cards(k, list, 168, 136);
    const y0 = 328, h = 330;
    R(M, y0, W - 2 * M, h, C.w, { r: 12, line: C.line });
    T(M + 32, y0 + 22, 900, 22, 'O que acontece se não contratarmos', { size: 17, bold: true });
    const rh = Math.min(66, (h - 72) / Math.max(1, m.impactos.length));
    m.impactos.forEach((s, i) => {
      const y = y0 + 58 + i * rh;
      if (i) R(M + 32, y, W - 2 * M - 64, 1, C.g1);
      R(M + 32, y + rh / 2 - 15, 30, 30, C.r1, { r: 15 });
      T(M + 32, y + rh / 2 - 15, 30, 30, i + 1, { size: 14, bold: true, color: C.r, align: 'c', valign: 'm' });
      T(M + 80, y, W - 2 * M - 112, rh, clip(s, 1.85 * (W - 2 * M - 112), 17), { size: 17, valign: 'm' });
    });
    return S;
  }

  // 3. Proposta e decisão
  function slide3(m) {
    const n = m.falta.length;
    const meses = x => { const v = x < 1 ? 1 : Math.ceil(x - 1e-9); return plural(v, 'mês', 'meses'); };
    const k = base(m, 3, 'proposta e decisão', m.payback && m.payback <= 60 ? `O investimento de ${money(m.inv)} se paga em ${meses(m.payback)} de uso`
      : m.inv ? `${money(m.inv)} para atender ${n === 1 ? 'o requisito que falta' : `os ${n} requisitos que faltam`}`
        : `Escopo definido: ${plural(n, 'requisito', 'requisitos')} para levar ao mercado`);
    const { R, T, S } = k;
    const list = [
      m.inv && { label: 'Investimento', v: money(m.inv), sub: m.mensal ? `mais ${money(m.mensal)} por mês de uso` : 'valor único' },
      !m.inv && m.mensal && { label: 'Custo mensal', v: money(m.mensal), sub: 'de uso e manutenção' },
      m.ganho && { label: m.mensal ? 'Ganho líquido' : 'Ganho', v: `${money(m.liquido)}/mês`, sub: m.mensal ? `${money(m.ganho)} de ganho menos o custo mensal` : m.ganhoHoras === m.ganho ? 'horas manuais que deixam de existir' : m.ganhoHoras ? 'horas manuais e outros ganhos' : 'ganho estimado pela área', red: m.liquido < 0 },
      m.payback && { label: 'Retorno', v: meses(m.payback), sub: 'para recuperar o investimento, após a entrega' },
      m.prazo && { label: 'Prazo', v: meses(m.prazo), sub: 'da contratação à entrega' },
      { label: 'Escopo a contratar', v: n, sub: `${n === 1 ? 'requisito que falta hoje' : 'requisitos que faltam hoje'}` },
      { label: 'Fora do custo', v: m.atende, sub: `${m.atende === 1 ? 'requisito já atendido' : 'requisitos já atendidos'} hoje` },
      { label: 'Descrição pronta', v: `${m.prontos} de ${n}`, sub: 'requisitos a contratar já com status Completo' },
    ].filter(Boolean).slice(0, 4);
    cards(k, list, 168, 136);
    const y0 = 328, h = 330, lw = 560;
    R(M, y0, lw, h, C.w, { r: 12, line: C.line });
    T(M + 32, y0 + 22, lw - 64, 22, 'O que entra na contratação', { size: 17, bold: true });
    let bl = m.blocos;
    if (bl.length > 6) bl = bl.slice(0, 5).concat({ name: `Outros ${bl.length - 5} blocos`, resto: true, falta: bl.slice(5).reduce((a, b) => a + b.falta, 0) });
    const max = Math.max(1, ...bl.map(b => b.falta)), rh = Math.min(42, (h - 76) / Math.max(1, bl.length));
    bl.forEach((b, i) => {
      const y = y0 + 58 + i * rh, bx = M + 262, bw = lw - 262 - 82;
      T(M + 32, y, 220, rh, clip(b.name, 220, 14), { size: 14, valign: 'm' });
      R(bx, y + rh / 2 - 7, Math.max(6, bw * b.falta / max), 14, b.resto ? C.gray : C.g6, { r: 3 });
      T(M + lw - 32 - 44, y, 44, rh, b.falta, { size: 15, bold: true, align: 'r', valign: 'm' });
    });
    const rx = M + lw + 24, rw = W - M - rx;
    R(rx, y0, rw, h, C.g9, { r: 12 });
    T(rx + 32, y0 + 26, rw - 64, 16, 'DECISÃO PEDIDA', { size: 12, bold: true, color: C.onDark2 });
    T(rx + 32, y0 + 48, rw - 64, 84, clip(m.pedido, 2.7 * (rw - 64), 21), { size: 21, bold: true, color: C.w });
    R(rx + 32, y0 + 150, rw - 64, 1, C.darkLine);
    T(rx + 32, y0 + 166, rw - 64, 16, 'DEPOIS DA APROVAÇÃO', { size: 12, bold: true, color: C.onDark2 });
    [m.inv ? 'Fechar o contrato e o cronograma com o fornecedor' : 'Enviar a especificação e receber as propostas',
      m.prontos < n ? `Concluir a descrição de ${plural(n - m.prontos, 'requisito', 'requisitos')}` : m.ni ? `Avaliar ${plural(m.ni, 'requisito', 'requisitos')} sem informação` : 'Validar a especificação com o fornecedor',
      m.inv ? 'Acompanhar a entrega por bloco' : 'Voltar com valor, prazo e retorno para aprovação final'].forEach((s, i) => {
      const y = y0 + 194 + i * 40;
      R(rx + 32, y, 28, 28, C.w, { r: 14 });
      T(rx + 32, y, 28, 28, i + 1, { size: 13, bold: true, color: C.g9, align: 'c', valign: 'm' });
      T(rx + 72, y, rw - 104, 28, s, { size: 15, color: C.w, valign: 'm' });
    });
    return S;
  }

  const slides = (p, o) => { const m = model(p, o); return [slide1(m), slide2(m), slide3(m)]; };
  const html = (p, o) => Status.kit.htmlOf(slides(p, o));
  const pptx = (p, o) => ({ name: `proposta-contratacao-${Status.kit.slug(p.name)}.pptx`, data: Status.kit.pptxOf(slides(p, o), 'Proposta de contratação — ' + p.name) });
  async function download(p, o) { const f = pptx(p, o); UI.download(f.name, await f.data, Status.kit.MIME); }

  window.Contratacao = { ALVOS, alvoPadrao, objetoPadrao, pedidoPadrao, sugestoes, faltando, model, slides, html, pptx, download, parseNum, money };
})();
