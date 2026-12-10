/* ==========================================================================
   Spec — especificação funcional de um projeto (para enviar à TI)
   --------------------------------------------------------------------------
   Monta um documento a partir das alocações do projeto, organizado por bloco:
     capa → sumário → visão geral (escopo e mapa bloco × jornada) → convenções →
     um capítulo por bloco (jornadas, ramo e cada requisito com a descrição
     completa) → anexos (pendências e matriz de rastreabilidade).
   O mesmo HTML serve para a prévia na tela, para imprimir/salvar em PDF e para
   o arquivo do Word (.doc). Por isso o CSS usa tabelas e classes simples, que o
   Word também entende. Todo texto passa por UI.esc; as descrições passam pelo
   sanitize do editor.
   ========================================================================== */
(function () {
  'use strict';

  const esc = v => UI.esc(v);
  const SEC = Store.SECTION_MAP;
  const C = { title: '#232836', accent: '#3A404E', text: '#232836', muted: '#5E6270', border: '#E2DCD1', soft: '#F5F2EC', ok: '#2F6B4E', warn: '#85590C' };
  const longDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' });
  const fileSafe = s => UI.normalizeText(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'projeto';
  const ramoNames = ids => (ids || []).map(id => Store.getRamo(id)?.name).filter(Boolean).join(', ');

  /* ----- Dados do documento ----- */
  function collect(p) {
    const scope = new Set(Store.scopeOf(p).map(r => r.id));
    const allIn = Store.state.requirements.filter(r => Store.allocOf(p, r.id)).sort(Store.byBloco);
    // Backlog: continua no projeto, mas fica para um segundo momento — sai dos capítulos e ganha uma seção própria
    const reqs = allIn.filter(r => !Store.isBacklog(p, r.id));
    const item = r => {
      const secs = Store.allocOf(p, r.id).sections.slice();
      return { r, secs, outside: r.sections.filter(s => !secs.includes(s)), outOfScope: !scope.has(r.id) };
    };
    const groups = Store.state.blocos.map(b => ({ bloco: b, items: reqs.filter(r => r.bloco === b.id).map(item) }))
      .concat([{ bloco: null, items: reqs.filter(r => !r.bloco).map(item) }])
      .filter(g => g.items.length);
    groups.forEach(g => {
      g.sections = Store.sectionOrder([...new Set(g.items.flatMap(x => x.secs))]);
      g.ramos = Store.ramoOrder([...new Set(g.items.flatMap(x => x.r.ramos))]);
      g.hasGeneral = g.items.some(x => !x.r.ramos.length);
      g.produtos = Store.produtosOf(p, g.bloco ? g.bloco.id : '__sem');
    });
    const sections = Store.SECTIONS.filter(s => reqs.some(r => Store.allocOf(p, r.id).sections.includes(s.id)));
    // Pendências: do escopo do projeto (ramo), com alguma jornada da biblioteca ainda fora do projeto
    const pend = Store.scopeOf(p).map(r => {
      const a = Store.allocOf(p, r.id), al = a ? a.sections : [];
      return { r, missing: r.sections.filter(s => !al.includes(s)), allocated: !!a };
    }).filter(x => x.missing.length).sort((a, b) => Store.byBloco(a.r, b.r));
    // Produtos afetados: só os dos blocos que entram no documento
    const inDoc = new Set(groups.map(g => (g.bloco ? g.bloco.id : null)));
    const produtos = Store.projectProdutos(p).map(x => Object.assign({}, x, { blocos: x.blocos.filter(b => inDoc.has(b)) })).filter(x => x.blocos.length);
    const backlog = allIn.filter(r => Store.isBacklog(p, r.id)).map(item);
    return { reqs, groups, sections, pend, produtos, backlog, cov: Store.coverage(p) };
  }

  /* ----- Pedaços de HTML ----- */
  const secTag = id => SEC[id] ? `<span class="sd-sec"><span style="color:${SEC[id].color}">■</span>&nbsp;${esc(SEC[id].name)}</span>` : '';
  const secList = ids => ids.length ? ids.map(secTag).join(' &nbsp; ') : '<span class="sd-muted">—</span>';
  const ramoText = ids => ids.length ? esc(ramoNames(ids)) : 'Todos os ramos (requisito geral)';
  const blocoTitle = g => g.bloco ? esc(g.bloco.name) : 'Requisitos sem bloco';
  const blocoRamos = g => {
    if (!g.ramos.length) return 'Todos os ramos (requisitos gerais)';
    return esc(ramoNames(g.ramos)) + (g.hasGeneral ? ' e requisitos gerais (todos os ramos)' : '');
  };
  const statusText = (p, r) => { const x = Store.STATUS_MAP[Store.statusOf(p, r.id)] || Store.STATUS_MAP.definicao; return `<b style="color:${x.color}">●</b>&nbsp;${esc(x.name)}`; };
  const cotText = r => r.cotador === true ? '<b>Sim</b> — já existe no cotador' : r.cotador === false ? '<b>Não</b>' : '<span class="sd-muted">Não avaliado</span>';
  const prodText = x => `<b>${esc(x.code)}</b> – ${esc(x.name)}`;
  /** Coluna Ramo da lista: até 2 nomes; acima disso, o ramo do projeto e "+N" (a lista completa fica no requisito). */
  const ramoShort = (ids, p) => {
    if (!ids.length) return 'Geral';
    if (ids.length <= 2) return esc(ramoNames(ids));
    const first = ids.filter(id => p.ramos.includes(id)).concat(ids.filter(id => !p.ramos.includes(id))).slice(0, 1);
    return `${esc(ramoNames(first))} <span class="sd-muted">+${ids.length - 1}</span>`;
  };
  const row = (k, v) => `<tr><th class="sd-k">${k}</th><td class="sd-v">${v}</td></tr>`;

  /** Descrição: HTML limpo do editor, com as cores da paleta como estilo (o Word não lê as classes do app). */
  function richForDoc(stored) {
    const html = RichText.toHtml(stored || '');
    if (!RichText.toText(html).trim() && !/<(table|hr)/i.test(html)) return '<p class="sd-muted"><i>Sem descrição cadastrada.</i></p>';
    const hex = Object.fromEntries(RichText.COLORS.map(c => [c.id, c.hex]));
    return html
      .replace(/<span class="tx-(\w+)">/g, (m, id) => hex[id] ? `<span style="color:${hex[id]}">` : '<span>')
      .replace(/<mark>/g, '<span style="background:#FFE066">').replace(/<\/mark>/g, '</span>')
      .replace(/<table>/g, '<table class="sd-rt" border="1" cellspacing="0" cellpadding="6">');
  }

  /**
   * Gera o corpo do documento.
   * opts: { version, author, toc, pend, matrix }; target: 'screen' (prévia/PDF) ou 'word'.
   */
  function body(p, opts, target = 'screen') {
    const d = collect(p);
    const pb = target === 'word' ? '<br clear="all" style="mso-special-character:line-break;page-break-before:always">' : '<div class="sd-pb"></div>';
    const today = longDate.format(new Date());
    const n0 = 3; // capítulos dos blocos começam depois de "Visão geral" e "Convenções"
    let out = '';

    // Capa
    out += `<div class="sd-cover">
      <table class="sd-band" width="100%" cellspacing="0" cellpadding="0"><tr><td bgcolor="${C.accent}" style="background:${C.accent};height:8px;font-size:1px;line-height:1px">&nbsp;</td></tr></table>
      <p class="sd-eyebrow">Especificação funcional</p>
      <h1 class="sd-h1">${esc(p.name)}</h1>
      ${p.description ? `<p class="sd-lead">${esc(p.description)}</p>` : ''}
      <table class="sd-meta" cellspacing="0" cellpadding="0">
        ${row('Ramo', p.ramos.length ? esc(ramoNames(p.ramos)) : 'Todos os ramos')}
        ${d.produtos.length ? row('Produtos', d.produtos.map(prodText).join('<br>')) : ''}
        ${row('Versão', esc(opts.version || '1.0'))}
        ${row('Data', today)}
        ${opts.author ? row('Elaborado por', esc(opts.author)) : ''}
        ${row('Conteúdo', `${UI.plural(d.reqs.length, 'requisito', 'requisitos')} em ${UI.plural(d.groups.length, 'bloco', 'blocos')}${d.backlog.length ? ` · <span class="sd-bl">+ ${d.backlog.length} no backlog (segundo momento — não serão feitos agora)</span>` : ''}`)}
      </table>
      <p class="sd-note">Documento gerado pelo Gap Analysis a partir dos requisitos alocados no projeto. A referência de cada requisito é o código (REQ-…), que é único na biblioteca.</p>
    </div>`;

    // Sumário
    if (opts.toc) {
      out += pb + `<h2 class="sd-h2 sd-nonum">Sumário</h2><table class="sd-toc" width="100%" cellspacing="0" cellpadding="0">
        <tr><td class="sd-toc-n">1</td><td class="sd-toc-t"><a href="#sd-visao">Visão geral e escopo</a></td></tr>
        <tr><td class="sd-toc-n">2</td><td class="sd-toc-t"><a href="#sd-conv">Convenções</a></td></tr>
        ${d.groups.map((g, i) => `<tr><td class="sd-toc-n">${n0 + i}</td><td class="sd-toc-t"><a href="#sd-b${i}">${blocoTitle(g)}</a>
          <div class="sd-toc-sub">${g.items.map((x, j) => `${n0 + i}.${j + 1}&nbsp;${esc(x.r.code)}&nbsp;${esc(x.r.name)}`).join(' · ')}</div></td></tr>`).join('')}
        ${d.backlog.length ? `<tr><td class="sd-toc-n">${n0 + d.groups.length}</td><td class="sd-toc-t"><a href="#sd-backlog">Backlog — fica para um segundo momento</a></td></tr>` : ''}
        ${opts.pend && d.pend.length ? '<tr><td class="sd-toc-n">A</td><td class="sd-toc-t"><a href="#sd-anexo-a">Anexo A — Pendências do escopo</a></td></tr>' : ''}
        ${opts.matrix ? `<tr><td class="sd-toc-n">${opts.pend && d.pend.length ? 'B' : 'A'}</td><td class="sd-toc-t"><a href="#sd-anexo-b">Anexo ${opts.pend && d.pend.length ? 'B' : 'A'} — Matriz de rastreabilidade</a></td></tr>` : ''}
      </table>`;
    }

    // 1. Visão geral
    out += pb + `<h2 class="sd-h2" id="sd-visao">1. Visão geral e escopo</h2>
      <p>Este documento descreve os <b>${UI.plural(d.reqs.length, 'requisito funcional', 'requisitos funcionais')}</b> do projeto <b>${esc(p.name)}</b>, organizados por bloco funcional. Para cada requisito constam as jornadas do ciclo do seguro em que ele deve ser implementado, o ramo a que se aplica e a descrição detalhada.</p>
      <table class="sd-meta" cellspacing="0" cellpadding="0">
        ${row('Ramo do projeto', p.ramos.length ? `${esc(ramoNames(p.ramos))} — inclui também os requisitos gerais` : 'Todos os ramos')}
        ${row('Jornadas envolvidas', secList(d.sections.map(s => s.id)))}
        ${row('Cobertura do escopo', `${d.cov.allocated} de ${d.cov.total} requisitos do escopo alocados (${UI.pct(d.cov.pct)}) · ${d.cov.pairsDone} de ${d.cov.pairsTotal} itens por jornada (${UI.pct(d.cov.pairsPct)})`)}
        ${(() => { const dv = Store.devSummary(p); return dv.total ? row('Desenvolvimento', `<b>${dv.dev} a desenvolver</b> (não existem no sistema core) · ${dv.core} já existem no core${dv.ni ? ` · <span class="sd-warn">${dv.ni} não avaliados</span>` : ''}`) : ''; })()}
        ${(() => { const ss = Store.statusSummary(p); return ss.total ? row('Status dos requisitos', Store.REQ_STATUS.map(x => `${esc(x.name)}: <b>${ss.by[x.id].length}</b>`).join(' · ')) : ''; })()}
        ${d.backlog.length ? row('Backlog', `<span class="sd-bl">${UI.plural(d.backlog.length, 'requisito no backlog', 'requisitos no backlog')}</span> — continua${d.backlog.length === 1 ? '' : 'm'} no projeto, mas <b>não ${d.backlog.length === 1 ? 'será feito' : 'serão feitos'} agora</b> (ver capítulo ${n0 + d.groups.length})`) : ''}
        ${d.pend.length ? row('Pendências', `${UI.plural(d.pend.length, 'requisito do escopo ainda não está', 'requisitos do escopo ainda não estão')} completo${d.pend.length === 1 ? '' : 's'} neste projeto${opts.pend ? ' — ver Anexo A' : ''}`) : ''}
      </table>
      ${d.produtos.length ? `<h3 class="sd-h3">Produtos do projeto</h3>
      <p class="sd-muted">Produtos afetados por este projeto e os blocos em que cada um é impactado.</p>
      <table class="sd-list" width="100%" cellspacing="0" cellpadding="5">
        <tr><th class="sd-lh" style="width:13%">Código</th><th class="sd-lh" style="width:32%">Produto</th><th class="sd-lh">Blocos afetados</th></tr>
        ${d.produtos.map(x => `<tr><td class="sd-lc sd-code">${esc(x.code)}</td><td class="sd-lc">${esc(x.name)}</td><td class="sd-lc">${x.blocos.length === d.groups.length && d.groups.length > 1 ? 'Todos os blocos do projeto' : x.blocos.map(b => { const i = d.groups.findIndex(g => (g.bloco ? g.bloco.id : null) === b); return `${n0 + i}.&nbsp;${blocoTitle(d.groups[i])}`; }).join(' · ')}</td></tr>`).join('')}
      </table>` : ''}
      <h3 class="sd-h3">Mapa de blocos por jornada</h3>
      <p class="sd-muted">Quantidade de requisitos de cada bloco em cada jornada deste projeto.</p>
      <table class="sd-grid" width="100%" cellspacing="0" cellpadding="5">
        <tr><th class="sd-gh sd-left" style="width:30%">Bloco</th>${d.sections.map(s => `<th class="sd-gh">${secTag(s.id)}</th>`).join('')}<th class="sd-gh">Requisitos</th></tr>
        ${d.groups.map((g, i) => `<tr><td class="sd-gc sd-left"><b>${n0 + i}. ${blocoTitle(g)}</b></td>${d.sections.map(s => { const n = g.items.filter(x => x.secs.includes(s.id)).length; return `<td class="sd-gc">${n || '<span class="sd-muted">—</span>'}</td>`; }).join('')}<td class="sd-gc"><b>${g.items.length}</b></td></tr>`).join('')}
      </table>`;

    // 2. Convenções
    out += `<h2 class="sd-h2" id="sd-conv">2. Convenções</h2>
      <table class="sd-meta" cellspacing="0" cellpadding="0">
        ${row('Bloco', 'Agrupamento funcional que se repete entre as telas (ex.: Dados do segurado). Cada requisito pertence a um bloco.')}
        ${row('Jornada', 'Etapa do ciclo do seguro em que o requisito é implementado: ' + Store.SECTIONS.map(s => esc(s.name)).join(', ') + '. O mesmo requisito pode valer para várias jornadas.')}
        ${row('Ramo', 'Linha de produto a que o requisito se aplica. Requisito sem ramo é <b>geral</b> e vale para todos os ramos.')}
        ${d.produtos.length ? row('Produto afetado', 'Produto comercial (código – nome) impactado pelas regras do bloco neste projeto. É informação do projeto: não faz parte do cadastro do bloco nem do requisito.') : ''}
        ${row('Existe no sistema core', '<b>Sim</b>: o requisito já é atendido pelo sistema core. <b>Não</b>: precisa ser desenvolvido. <b>Não informado</b>: ainda não foi avaliado.')}
        ${row('Existe no cotador', '<b>Sim</b>: o requisito já é atendido pelo cotador. <b>Não</b>: não existe no cotador. <b>Não informado</b>: ainda não foi avaliado.')}
        ${row('Status do requisito', Store.REQ_STATUS.map(x => esc(x.name)).join(' → ') + '. É dado em cada projeto: mostra se o requisito já foi validado para este projeto ou ainda tem pendências.')}
        ${d.backlog.length ? row('Backlog', 'Requisito que continua no projeto, mas fica para um segundo momento: <b>não faz parte da entrega atual</b>. Está listado à parte, no capítulo Backlog.') : ''}
        ${row('Código', 'Identificador único do requisito na biblioteca (REQ-…). Use-o nas histórias, testes e dúvidas.')}
      </table>`;

    // 3+. Blocos
    d.groups.forEach((g, i) => {
      const n = n0 + i;
      out += pb + `<h2 class="sd-h2" id="sd-b${i}">${g.bloco ? `<span style="color:${g.bloco.color}">■</span> ` : ''}${n}. ${blocoTitle(g)}</h2>
        <table class="sd-meta" cellspacing="0" cellpadding="0">
          ${row('Jornadas em que o bloco aparece', secList(g.sections))}
          ${row('Ramo', blocoRamos(g))}
          ${g.produtos.length ? row('Produtos afetados', g.produtos.map(prodText).join('<br>')) : d.produtos.length ? row('Produtos afetados', '<span class="sd-muted">Nenhum produto informado para este bloco</span>') : ''}
          ${row('Requisitos', (() => { const n = v => g.items.filter(x => x.r.core === v).length, ni = g.items.length - n(true) - n(false);
            return `${g.items.length} · <b>${n(false)} a desenvolver</b> · ${n(true)} no core${ni ? ` · ${ni} não avaliados` : ''}`; })())}
        </table>
        <table class="sd-list" width="100%" cellspacing="0" cellpadding="5">
          <tr><th class="sd-lh" style="width:13%">Código</th><th class="sd-lh">Requisito</th><th class="sd-lh" style="width:36%">Jornadas neste projeto</th><th class="sd-lh" style="width:18%">Ramo</th></tr>
          ${g.items.map(x => `<tr><td class="sd-lc sd-code">${esc(x.r.code)}</td><td class="sd-lc"><a href="#sd-r-${x.r.id}">${esc(x.r.name)}</a></td><td class="sd-lc">${secList(x.secs)}</td><td class="sd-lc">${ramoShort(x.r.ramos, p)}</td></tr>`).join('')}
        </table>`;
      g.items.forEach((x, j) => {
        out += `<div class="sd-req">
          <h3 class="sd-h3" id="sd-r-${x.r.id}">${n}.${j + 1} <span class="sd-code">${esc(x.r.code)}</span> · ${esc(x.r.name)}</h3>
          <table class="sd-attr" width="100%" cellspacing="0" cellpadding="0">
            ${row('Jornadas neste projeto', secList(x.secs))}
            ${row('Ramo', ramoText(x.r.ramos))}
            ${row('Bloco', blocoTitle(g))}
            ${row('Existe no sistema core', x.r.core === true ? '<b>Sim</b> — já existe, não precisa ser desenvolvido' : x.r.core === false ? '<b>Não — precisa ser desenvolvido</b>' : '<span class="sd-muted">Não avaliado</span>')}
            ${(() => { const off = Store.produtosRetirados(p, x.r); return off.length ? row('Produtos afetados', Store.produtosOfReq(p, x.r).map(prodText).join('<br>') + `<br><span class="sd-muted">Retirado${off.length > 1 ? 's' : ''} deste requisito: ${off.map(y => esc(y.code || y.name)).join(', ')}</span>`) : ''; })()}
            ${row('Existe no cotador', cotText(x.r))}
            ${row('Status neste projeto', statusText(p, x.r))}
            ${(() => { const pr = Store.prioridadeOf(p, x.r.id); return pr ? row('Prioridade', `<b style="color:${pr.color}">●</b>&nbsp;${esc(pr.name)}`) : ''; })()}
            ${(() => { const lnk = id => { const y = Store.getReq(id); return y ? `<a href="#sd-r-${y.id}">${esc(y.code)}</a> · ${esc(y.name)}` : ''; }, d = Store.depsOf(p, x.r.id), b = Store.dependentsOf(p, x.r.id);
              return (d.length ? row('Depende de', d.map(lnk).join('<br>') + '<br><span class="sd-muted">Precisa(m) ser desenvolvido(s) antes deste requisito.</span>') : '') + (b.length ? row('Necessário para', b.map(lnk).join('<br>')) : ''); })()}
            ${x.outside.length ? row('Fora deste projeto', `${secList(x.outside)} <span class="sd-muted">— o requisito existe nessas jornadas na biblioteca, mas não faz parte deste projeto</span>`) : ''}
            ${x.outOfScope ? row('Atenção', '<span class="sd-warn">Requisito de outro ramo, alocado neste projeto.</span>') : ''}
          </table>
          <p class="sd-label">Descrição</p>
          <div class="sd-desc">${richForDoc(x.r.description)}</div>
        </div>`;
      });
    });

    // Backlog: separado da entrega atual
    if (d.backlog.length) {
      out += pb + `<h2 class="sd-h2" id="sd-backlog">${n0 + d.groups.length}. Backlog — fica para um segundo momento</h2>
        <p class="sd-blbox"><b>Atenção: estes requisitos NÃO fazem parte da entrega atual.</b> Continuam no projeto (não são gap), mas foram movidos para o backlog e ficam para uma segunda fase.</p>
        <table class="sd-list" width="100%" cellspacing="0" cellpadding="5">
          <tr><th class="sd-lh" style="width:13%">Código</th><th class="sd-lh">Requisito</th><th class="sd-lh" style="width:20%">Bloco</th><th class="sd-lh" style="width:28%">Jornadas</th><th class="sd-lh" style="width:16%">Status</th></tr>
          ${d.backlog.map(x => `<tr><td class="sd-lc sd-code">${esc(x.r.code)}</td><td class="sd-lc">${esc(x.r.name)} <span class="sd-bl">BACKLOG</span></td><td class="sd-lc">${esc(Store.getBloco(x.r.bloco)?.name || 'Sem bloco')}</td><td class="sd-lc">${secList(x.secs)}</td><td class="sd-lc">${statusText(p, x.r)}</td></tr>`).join('')}
        </table>`;
    }

    // Anexos
    let letter = 'A';
    if (opts.pend && d.pend.length) {
      out += pb + `<h2 class="sd-h2" id="sd-anexo-a">Anexo ${letter} — Pendências do escopo</h2>
        <p>Requisitos da biblioteca que valem para o ramo do projeto e ainda não estão completos nele. Servem de referência para decidir o que entra numa próxima versão.</p>
        <table class="sd-list" width="100%" cellspacing="0" cellpadding="5">
          <tr><th class="sd-lh" style="width:13%">Código</th><th class="sd-lh">Requisito</th><th class="sd-lh" style="width:22%">Bloco</th><th class="sd-lh" style="width:30%">Jornadas pendentes</th></tr>
          ${d.pend.map(x => `<tr><td class="sd-lc sd-code">${esc(x.r.code)}</td><td class="sd-lc">${esc(x.r.name)}${x.allocated ? ' <span class="sd-muted">(parcial)</span>' : ''}</td><td class="sd-lc">${esc(Store.getBloco(x.r.bloco)?.name || 'Sem bloco')}</td><td class="sd-lc">${secList(x.missing)}</td></tr>`).join('')}
        </table>`;
      letter = 'B';
    }
    if (opts.matrix) {
      out += pb + `<h2 class="sd-h2" id="sd-anexo-b">Anexo ${letter} — Matriz de rastreabilidade</h2>
        <p>Requisito × jornada: ✓ indica que o requisito deve ser implementado naquela jornada neste projeto.</p>
        <table class="sd-grid" width="100%" cellspacing="0" cellpadding="4">
          <tr><th class="sd-gh sd-left">Código</th><th class="sd-gh sd-left">Requisito</th>${d.sections.map(s => `<th class="sd-gh">${esc(s.name)}</th>`).join('')}</tr>
          ${d.groups.map((g, i) => `<tr><td class="sd-gb sd-left" colspan="${2 + d.sections.length}">${n0 + i}. ${blocoTitle(g)}</td></tr>` +
            g.items.map(x => `<tr><td class="sd-gc sd-left sd-code">${esc(x.r.code)}</td><td class="sd-gc sd-left">${esc(x.r.name)}</td>${d.sections.map(s => `<td class="sd-gc">${x.secs.includes(s.id) ? `<b style="color:${C.ok}">✓</b>` : ''}</td>`).join('')}</tr>`).join('')).join('')}
        </table>`;
    }
    return { html: `<div class="spec-doc">${out}</div>`, count: d.reqs.length };
  }

  /* ----- Estilo do documento (tela, impressão e Word) ----- */
  const CSS = `
.spec-doc { font-family: "Instrument Sans", Calibri, "Segoe UI", Arial, sans-serif; font-size: 10.5pt; line-height: 1.5; color: ${C.text}; }
.spec-doc p { margin: 0 0 8px; }
.spec-doc a { color: ${C.accent}; text-decoration: none; }
.sd-cover { padding-top: 8px; }
.sd-eyebrow { margin: 28px 0 6px !important; font-size: 10pt; font-weight: bold; color: ${C.accent}; letter-spacing: .04em; }
.sd-h1 { font-family: "Bricolage Grotesque", Calibri, Arial, sans-serif; font-size: 28pt; line-height: 1.1; color: ${C.title}; margin: 0 0 10px; }
.sd-lead { font-size: 12pt; color: ${C.muted}; margin: 0 0 18px !important; max-width: 60em; }
.sd-note { font-size: 9pt; color: ${C.muted}; margin-top: 14px !important; }
.sd-h2 { font-family: "Bricolage Grotesque", Calibri, Arial, sans-serif; font-size: 17pt; line-height: 1.2; color: ${C.title}; margin: 26px 0 10px; padding-bottom: 6px; border-bottom: 2px solid ${C.accent}; page-break-after: avoid; break-after: avoid; }
.sd-h3 { font-family: "Bricolage Grotesque", Calibri, Arial, sans-serif; font-size: 12.5pt; line-height: 1.3; color: ${C.title}; margin: 20px 0 8px; page-break-after: avoid; break-after: avoid; }
.sd-muted { color: ${C.muted}; }
.sd-warn { color: ${C.warn}; font-weight: bold; }
.sd-bl { color: #4B3F86; font-weight: bold; }
.sd-blbox { padding: 8px 12px; border: 1px dashed #8E80C6; background: #F1EEFA; color: #2E2660; }
.sd-code { font-family: Consolas, "Courier New", monospace; font-size: 9.5pt; color: ${C.muted}; white-space: nowrap; }
.sd-sec { white-space: nowrap; }
.sd-label { font-size: 9pt; font-weight: bold; color: ${C.muted}; margin: 10px 0 4px !important; page-break-after: avoid; break-after: avoid; }
.sd-meta, .sd-attr { border-collapse: collapse; margin: 6px 0 14px; width: 100%; }
.sd-k { width: 28%; text-align: left; vertical-align: top; font-weight: bold; color: ${C.muted}; font-size: 9.5pt; padding: 6px 12px 6px 0; border-bottom: 1px solid ${C.border}; }
.sd-v { vertical-align: top; padding: 6px 0; border-bottom: 1px solid ${C.border}; }
.sd-attr { background: ${C.soft}; }
.sd-attr .sd-k { padding-left: 10px; }
.sd-toc { border-collapse: collapse; }
.sd-toc-n { width: 34px; vertical-align: top; font-weight: bold; color: ${C.accent}; padding: 7px 0; border-bottom: 1px solid ${C.border}; }
.sd-toc-t { vertical-align: top; padding: 7px 0; border-bottom: 1px solid ${C.border}; font-weight: bold; }
.sd-toc-sub { font-weight: normal; font-size: 9pt; color: ${C.muted}; margin-top: 2px; }
.sd-grid, .sd-list { border-collapse: collapse; margin: 6px 0 16px; font-size: 9.5pt; }
.sd-gh, .sd-lh { background: ${C.soft}; color: ${C.title}; font-weight: bold; border: 1px solid ${C.border}; text-align: center; padding: 6px; }
.sd-gh { font-size: 8.5pt; }
.sd-lh { text-align: left; }
.sd-gc, .sd-lc { border: 1px solid ${C.border}; text-align: center; vertical-align: top; padding: 5px 6px; }
.sd-lc { text-align: left; }
.sd-gb { background: #ECF0FD; color: ${C.title}; font-weight: bold; border: 1px solid ${C.border}; padding: 5px 6px; }
.sd-left { text-align: left; }
.sd-req { margin-top: 8px; }
.sd-desc { padding: 2px 0 6px; }
.spec-doc .sd-desc ul, .spec-doc .sd-desc ol { margin: 0 0 8px; padding-left: 22px; }
.spec-doc .sd-desc h2 { font-size: 12pt; color: ${C.title}; margin: 12px 0 6px; }
.spec-doc .sd-desc h3 { font-size: 11pt; color: ${C.title}; margin: 10px 0 5px; }
.spec-doc .sd-desc blockquote { margin: 6px 0; padding: 6px 12px; border-left: 3px solid ${C.accent}; background: ${C.soft}; }
.spec-doc .sd-desc pre { background: ${C.soft}; padding: 8px 10px; font-family: Consolas, monospace; font-size: 9pt; white-space: pre-wrap; }
.sd-rt { border-collapse: collapse; width: 100%; margin: 6px 0 10px; font-size: 9.5pt; }
.spec-doc .sd-rt th, .spec-doc .sd-rt td { border: 1px solid ${C.border}; padding: 5px 8px; text-align: left; vertical-align: top; }
.spec-doc .sd-rt th { background: ${C.soft}; }
.sd-pb { break-before: page; page-break-before: always; height: 0; }
`;

  /** Documento completo para o Word: HTML com marcações do Office (abre e edita no Word). */
  // O Word (e o LibreOffice) aplicam mal estilos por classe: copia as regras ".sd-x { … }" para o atributo style
  function inlineForWord(html) {
    const rules = {};
    CSS.replace(/"Instrument Sans", |"Bricolage Grotesque", /g, '').replace(/([^{}]+)\{([^}]*)\}/g, (m, sel, decl) => {
      sel.split(',').map(x => x.trim()).forEach(x => { const k = x.match(/^\.(sd-[\w-]+)$/); if (k) rules[k[1]] = (rules[k[1]] || '') + decl.trim().replace(/\s*!important/g, '') + ';'; });
      return '';
    });
    return html.replace(/<(\w+)([^>]*?) class="([^"]+)"([^>]*)>/g, (m, tag, pre, cls, post) => {
      const st = cls.split(/\s+/).map(c => rules[c] || '').join('');
      if (!st) return m;
      const all = pre + post, ex = all.match(/ style="([^"]*)"/);
      const rest = all.replace(/ style="[^"]*"/, '');
      return `<${tag}${rest} class="${cls}" style="${(st + (ex ? ex[1] : '')).replace(/"/g, "'")}">`;
    });
  }

  function wordDoc(p, opts) {
    const html = inlineForWord(body(p, opts, 'word').html);
    return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>Especificação funcional — ${esc(p.name)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]-->
<style>
@page Section1 { size: 21cm 29.7cm; margin: 2cm 1.8cm 2cm 1.8cm; mso-header-margin: 1cm; mso-footer-margin: 1cm; }
div.Section1 { page: Section1; }
body { font-family: Calibri, Arial, sans-serif; font-size: 10.5pt; color: ${C.text}; }
p { margin: 0 0 6pt; }
${CSS.replace(/"Instrument Sans", |"Bricolage Grotesque", /g, '')}
</style></head>
<body><div class="Section1">${html}</div></body></html>`;
  }

  /** Página HTML avulsa (abre em qualquer navegador e imprime). */
  function htmlDoc(p, opts) {
    const { html } = body(p, opts, 'screen');
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Especificação funcional — ${esc(p.name)}</title>
<style>body { margin: 0; background: #EEF1F8; } .sd-page { max-width: 210mm; margin: 24px auto; background: #fff; padding: 18mm 16mm; box-shadow: 0 10px 40px -20px rgba(28,36,83,.5); }
@page { size: A4; margin: 18mm 16mm; } @media print { body { background: #fff; } .sd-page { margin: 0; padding: 0; box-shadow: none; max-width: none; } }
${CSS}</style></head><body><div class="sd-page">${html}</div></body></html>`;
  }

  window.Spec = { body, CSS, wordDoc, htmlDoc, fileName: (p, ext) => `especificacao-${fileSafe(p.name)}.${ext}` };
})();
