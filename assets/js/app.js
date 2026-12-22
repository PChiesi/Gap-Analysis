/* ==========================================================================
   App — roteamento e telas
   Telas: Projetos (#/) · Projeto (#/projeto/:id) · Biblioteca (#/requisitos)
          Requisito (#/requisito/:id | novo) · Comparar (#/comparar)
   ========================================================================== */
(function () {
  'use strict';

  const { esc, icon } = UI;
  const S = Store.SECTIONS;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const go = hash => { location.hash = hash; };

  /* Estado de interface (filtros, abas) mantido entre navegações */
  const vs = {
    projects: { q: '', sort: 'recent' },
    lib: { section: '', q: '', usage: 'all', core: '', cot: '', status: '', ramo: '', bloco: '', group: true, sortKey: 'code', sortDir: 1 },
    proj: {},   // por id de projeto: { tab, section, q, sel:Set }
    meet: {},   // modo reunião, por id de projeto: { mode, status, q, done:Set }
    cmp: { a: '', b: '', section: '', ramo: '', bloco: '', group: 'both', q: '' },
    hist: 'all',
    imp: {},    // por lote de importação: { sel:Set, dec }
  };

  const content = $('#view');
  const crumbsEl = $('#crumbs');
  let current = null;
  let lastHash = location.hash;

  /* ------------------------------------------------------------------ */
  /* Roteador                                                            */
  /* ------------------------------------------------------------------ */
  const routes = [
    [/^\/?$/, () => ProjectsView(), 'projects'],
    [/^\/projeto\/([^/]+)$/, m => ProjectView(m[1]), 'projects'],
    [/^\/projeto\/([^/]+)\/especificacao$/, m => SpecView(m[1]), 'projects'],
    [/^\/projeto\/([^/]+)\/status$/, m => StatusView(m[1]), 'projects'],
    [/^\/projeto\/([^/]+)\/contratacao$/, m => ContratacaoView(m[1]), 'projects'],
    [/^\/projeto\/([^/]+)\/reuniao$/, m => MeetingView(m[1]), 'projects'],
    [/^\/projeto\/([^/]+)\/prioridades$/, m => PrioridadesView(m[1]), 'projects'],
    [/^\/projeto\/([^/]+)\/dependencias$/, (m, q) => DependenciasView(m[1], q), 'projects'],
    [/^\/requisitos$/, (m, q) => LibraryView(q), 'library'],
    [/^\/requisito\/novo$/, (m, q) => ReqView(null, q), 'library'],
    [/^\/requisito\/([^/]+)$/, (m, q) => ReqView(m[1], q), 'library'],
    [/^\/importacao\/([^/]+)$/, m => ImportView(m[1]), 'library'],
    [/^\/comparar$/, (m, q) => CompareView(q), 'compare'],
    [/^\/configuracoes$/, () => SettingsView(), 'settings'],
    [/^\/aprender(?:\/([^/]+))?$/, m => LearnView(m[1]), 'learn'],
    [/^\/manual(?:\/(historico))?$/, (m, q) => ManualView(m[1], q), 'manual'],
  ];

  function parseHash() {
    const raw = location.hash.replace(/^#/, '') || '/';
    const [path, qs] = raw.split('?');
    return { path, query: new URLSearchParams(qs || '') };
  }

  function render({ keepScroll = false } = {}) {
    const { path, query } = parseHash();
    let view = null, nav = '';
    for (const [re, fn, n] of routes) {
      const m = path.match(re);
      if (m) { view = fn(m, query); nav = n; break; }
    }
    if (!view) view = NotFound();
    UI.closeMenus();
    const y = window.scrollY;
    current = view;
    content.innerHTML = `<div class="rise">${view.html}</div>`;
    paintBack(view);
    crumbsEl.innerHTML = (view.crumbs || []).map((c, i, a) =>
      i === a.length - 1 ? `<span class="current">${esc(c.label)}</span>` : `<a href="${c.href}">${esc(c.label)}</a>${icon('chevronRight')}`).join('');
    document.title = (view.title ? view.title + ' · ' : '') + 'Gap Analysis';
    $$('.ds-nav a').forEach(a => a.classList.toggle('active', a.dataset.nav === nav));
    view.mount && view.mount(content.firstElementChild);
    stagger(content);
    window.scrollTo(0, keepScroll ? y : 0);
    lastHash = location.hash;
    $('.ds-shell').classList.remove('nav-open');
  }
  const rerender = () => render({ keepScroll: true });

  /* ----- Voltar: volta para a tela de onde veio; se abriu direto pelo endereço, sobe um nível no caminho -----
     Cada entrada do histórico do navegador ganha um número (gaIdx): > 0 = há uma tela do app para onde voltar. */
  const backBtn = $('#back-btn');
  let backTarget = null, navIdx = 0;
  const nativeReplace = history.replaceState.bind(history);
  // As telas que reescrevem o endereço (filtros) mantêm o número da entrada
  history.replaceState = (state, title, url) => nativeReplace(state || { gaIdx: navIdx }, title, url);
  try { const st0 = history.state; if (st0 && typeof st0.gaIdx === 'number') navIdx = st0.gaIdx; else nativeReplace({ gaIdx: 0 }, ''); } catch (e) { /* sem histórico */ }
  let upNav = false;
  function trackNav() {
    if (upNav) { upNav = false; nativeReplace({ gaIdx: navIdx }, ''); return; } // subiu um nível: substitui a entrada
    const st = history.state;
    if (st && typeof st.gaIdx === 'number') navIdx = st.gaIdx; // voltou/avançou para uma entrada conhecida
    else { navIdx += 1; nativeReplace({ gaIdx: navIdx }, ''); }
  }
  function paintBack(view) {
    const parent = (view.crumbs || []).filter(c => c.href).pop();
    const canBack = navIdx > 0;
    backTarget = canBack ? 'history' : parent ? parent.href : null;
    backBtn.classList.toggle('hidden', !backTarget);
    const label = canBack ? 'Voltar à tela anterior' : `Voltar para ${parent ? parent.label : ''}`;
    backBtn.title = label + ' (Alt + ←)';
    backBtn.setAttribute('aria-label', label);
  }
  function goBack() {
    if (backTarget === 'history') history.back();
    else if (backTarget) { upNav = true; location.replace(location.href.split('#')[0] + backTarget); }
  }
  backBtn.addEventListener('click', goBack);
  // Entrada em cascata dos cartões (como o resumo do Roadmap)
  const stagger = root => $$('.stagger', root).forEach(g => Array.from(g.children).forEach((el, i) => el.style.setProperty('--k', Math.min(i, 12))));

  window.addEventListener('hashchange', async () => {
    if (current && current.isDirty && current.isDirty()) {
      const target = location.hash;
      history.replaceState(null, '', lastHash || '#/');
      const ok = await UI.confirm({ title: 'Descartar alterações?', message: 'Você tem alterações não salvas neste requisito. Se sair agora, elas serão perdidas.', confirmText: 'Descartar e sair', danger: true });
      if (!ok) return;
      current.isDirty = null;
      location.hash = target;
      return;
    }
    trackNav();
    render();
  });
  window.addEventListener('beforeunload', e => { if (current && current.isDirty && current.isDirty()) { e.preventDefault(); e.returnValue = ''; } });

  /* ------------------------------------------------------------------ */
  /* Componentes compartilhados                                         */
  /* ------------------------------------------------------------------ */
  const emptyState = ({ iconName = 'sparkles', title, text, actions = '' }) =>
    `<div class="empty"><div class="empty-icon">${icon(iconName)}</div><h3>${esc(title)}</h3><p>${text}</p><div class="row gap-2" style="justify-content:center">${actions}</div></div>`;

  const searchBox = (id, value, placeholder) =>
    `<div class="input-group search-box">${icon('search')}<input class="input" id="${id}" type="search" placeholder="${esc(placeholder)}" value="${esc(value)}" autocomplete="off"><kbd>/</kbd></div>`;

  // A descrição pode ter formatação (HTML): resumos e busca usam só o texto
  const snippet = (text, n = 140) => { const t = RichText.toText(text).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t; };

  function matches(req, q) {
    if (!q) return true;
    const n = UI.normalizeText(q);
    return UI.normalizeText(req.code + ' ' + req.name + ' ' + RichText.toText(req.description)).includes(n);
  }

  function sectionChips(selected, { name = 'sections', allowed = null, counts = null } = {}) {
    return `<div class="row row-wrap gap-2" role="group">` + S.map(s => {
      const disabled = allowed && !allowed.includes(s.id);
      if (allowed && disabled) return '';
      const on = selected.includes(s.id);
      return `<button type="button" class="chip ${on ? 'on' : ''}" style="--c:${s.color}" data-chip="${s.id}" aria-pressed="${on}" data-group="${name}">
        <span class="dot"></span>${esc(s.name)}${counts ? `<span class="count">${counts[s.id] || 0}</span>` : ''}${icon('check', 'check')}</button>`;
    }).join('') + `</div>`;
  }
  function bindChips(root, group, onChange) {
    $$(`[data-group="${group}"]`, root).forEach(b => b.addEventListener('click', () => {
      b.classList.toggle('on');
      b.setAttribute('aria-pressed', b.classList.contains('on'));
      onChange && onChange(readChips(root, group));
    }));
  }
  const readChips = (root, group) => $$(`[data-group="${group}"].on`, root).map(b => b.dataset.chip);

  /* ----- Ramos: chips de seleção (lista vem das Configurações) ----- */
  function ramoChips(selected, { name = 'ramos' } = {}) {
    const ramos = Store.state.ramos;
    if (!ramos.length) return `<div class="ramo-empty">${icon('tag')}<span>Nenhum ramo cadastrado ainda.</span> <a href="#/configuracoes">Cadastrar ramos nas Configurações</a></div>`;
    return `<div class="row row-wrap gap-2" role="group">` + ramos.map(x => {
      const on = selected.includes(x.id);
      return `<button type="button" class="chip chip-ramo ${on ? 'on' : ''}" style="--c:${x.color}" data-chip="${x.id}" aria-pressed="${on}" data-group="${name}">
        ${icon('tag', 'ramo-ic')}${esc(x.name)}${icon('check', 'check')}</button>`;
    }).join('') + `</div>`;
  }
  const ramoField = (selected, { name, label = 'Ramo', hint }) => `
    <div class="field">
      <div class="row" style="justify-content:space-between"><label class="label">${label} <span class="subtle xs" style="font-weight:500">— selecione um ou mais</span></label>
        <a class="xs ramo-cfg" href="#/configuracoes" data-ramo-config>${icon('settings')} Gerenciar ramos</a></div>
      <div id="${name}-box">${ramoChips(selected, { name })}</div>
      <div class="hint">${hint}</div>
    </div>`;
  const ramoNames = ids => (ids || []).map(id => Store.getRamo(id)?.name).filter(Boolean).join(', ');
  /* Filtros com várias opções: o valor é a lista das opções marcadas, separadas por vírgula ('' = todas). */
  const fv = v => (v ? String(v).split(',').filter(Boolean) : []);
  const fhas = (v, x) => fv(v).includes(x);
  const fok = (v, x) => !v || fhas(v, x);                       // o valor do requisito está entre os marcados
  const fany = (v, list) => !v || fv(v).some(x => list.includes(x)); // alguma das jornadas marcadas
  const ftoggle = (v, x) => { const set = new Set(fv(v)); set.has(x) ? set.delete(x) : set.add(x); return [...set].join(','); };
  const fsingle = v => (fv(v).length === 1 ? fv(v)[0] : '');
  const secNamesOf = v => fv(v).map(id => Store.SECTION_MAP[id]?.name).filter(Boolean);
  const joinE = list => list.length > 1 ? list.slice(0, -1).join(', ') + ' e ' + list[list.length - 1] : (list[0] || '');
  // Filtro de ramo: só aquele ramo; '__geral' = requisitos sem ramo
  const ramoFilterOk = (r, f) => !f || fv(f).some(x => x === '__geral' ? !r.ramos.length : r.ramos.includes(x));

  /* ----- Barra de filtro: rótulo + chips (várias opções; clicar de novo desmarca; "Todos" limpa) -----
     options: [{ id, name, count, color, cls }]. count = quantos ficam se escolher a opção. */
  function filterBar({ key, label, iconName = 'filter', all = 'Todas', total, options, value, hint }) {
    const chip = (v, name, count, color, cls = '') => {
      const on = v ? fhas(value, v) : !value;
      return `<button type="button" class="fchip ${cls} ${on ? 'on' : ''} ${count === 0 && !on ? 'zero' : ''}" ${color ? `style="--c:${color}"` : ''}
          data-f="${key}" data-v="${v}" role="${v ? 'checkbox' : 'radio'}" aria-checked="${on}" title="${on && v ? 'Clique para tirar esta opção do filtro' : v ? (value ? 'Somar ao filtro: ' : 'Filtrar por ') + esc(name) : 'Mostrar todos'}">
        ${cls.includes('is-dev') ? icon(cls.includes('dev-dev') ? 'code' : cls.includes('dev-core') ? 'database' : 'help', 'fic') : cls.includes('is-ramo') ? icon('tag', 'fic') : cls.includes('is-bloco') ? icon('box', 'fic') : color ? '<span class="fdot"></span>' : ''}<span>${esc(name)}</span>${count !== undefined ? `<span class="fcount">${count}</span>` : ''}${on && v ? `<span class="fx">${icon('x')}</span>` : ''}</button>`;
    };
    return `<div class="fbar ${value ? 'active' : ''}" role="group" aria-label="Filtrar por ${esc(label)} (pode marcar mais de uma opção)">
      <span class="fbar-label">${icon(iconName)}${esc(label)}${hint ? `<span class="fbar-hint">${hint}</span>` : ''}</span>
      <div class="fbar-chips">${chip('', all, total)}${options.map(o => chip(o.id, o.name, o.count, o.color, o.cls)).join('')}</div>
    </div>`;
  }
  /* ----- Painel de filtros recolhível -----
     Começa recolhido. Recolhido, mostra só os filtros ativos (com × para tirar cada um).
     O resumo é montado a partir das barras dentro do painel, então vale para qualquer tela. */
  const fpOpen = {};
  function fpanel(key, inner) {
    const open = !!fpOpen[key];
    return `<div class="fpanel ${open ? 'open' : ''}" data-fpanel="${key}">
      <div class="fp-head">
        <button type="button" class="fp-toggle" data-fp-toggle aria-expanded="${open}">${icon('filter')}<span>Filtros</span><span class="fp-count"></span>${icon('chevronDown', 'fp-chev')}</button>
        <div class="fp-active"></div>
      </div>
      <div class="fp-body">${inner}</div></div>`;
  }
  function fpSync(scope = document) {
    $$('.fpanel', scope).forEach(fp => {
      const body = fp.querySelector('.fp-body'); if (!body) return;
      const act = [];
      $$('.fbar', body).forEach(bar => {
        const ons = $$('.fchip.on:not([data-v=""])', bar); if (!ons.length) return;
        const lbl = bar.querySelector('.fbar-label')?.childNodes; let name = '';
        if (lbl) lbl.forEach(n => { if (n.nodeType === 3) name += n.textContent; });
        const txt = on => on.querySelector('span:not(.fcount):not(.fx):not(.fdot)')?.textContent || on.textContent.trim();
        // × tira o filtro inteiro (clica em "Todos")
        act.push({ label: name.trim(), value: ons.map(txt).join(' ou '), el: bar.querySelector('.fchip[data-v=""]') || ons[0] });
      });
      $$('.segmented[data-fp-seg]', body).forEach(seg => {
        const ons = $$('button.active:not([data-fdef])', seg); if (!ons.length) return;
        act.push({ label: seg.dataset.fpSeg, value: ons.map(b => b.textContent.trim()).join(' ou '), el: seg.querySelector('[data-fdef]') });
      });
      fp._act = act.map(a => a.el);
      const html = act.map((a, i) => `<button type="button" class="fp-chip" data-fp-clear="${i}" title="Remover este filtro"><span class="fp-k">${esc(a.label)}</span>${esc(a.value)}${icon('x')}</button>`).join('')
        + (act.length > 1 ? '<button type="button" class="fp-clear-all" data-fp-clear="all">Limpar todos</button>' : '');
      const box = fp.querySelector('.fp-active'), cnt = fp.querySelector('.fp-count');
      if (box._html !== html || !box.firstChild === !!html) { box.innerHTML = html; box._html = html; }
      const c = act.length ? String(act.length) : '';
      if (cnt.textContent !== c) cnt.textContent = c;
      fp.classList.toggle('has-active', !!act.length);
    });
  }
  let fpQueued = false;
  const fpSchedule = () => { if (fpQueued) return; fpQueued = true; requestAnimationFrame(() => { fpQueued = false; fpSync(); }); };
  new MutationObserver(muts => { if (muts.some(m => !m.target.closest || !m.target.closest('.fp-head'))) fpSchedule(); })
    .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  document.addEventListener('click', e => {
    const tg = e.target.closest('[data-fp-toggle]');
    if (tg) { const fp = tg.closest('.fpanel'); const open = !fp.classList.contains('open'); fpOpen[fp.dataset.fpanel] = open; fp.classList.toggle('open', open); tg.setAttribute('aria-expanded', open); return; }
    const cl = e.target.closest('[data-fp-clear]');
    if (cl) {
      const fp = cl.closest('.fpanel'), key = fp.dataset.fpanel;
      if (cl.dataset.fpClear !== 'all') { const el = (fp._act || [])[+cl.dataset.fpClear]; el && el.click(); return; }
      // “Limpar todos”: cada clique pode redesenhar a tela, então tira um filtro por vez pelo estado atual
      let guard = 12;
      const step = () => { const now = $(`.fpanel[data-fpanel="${key}"]`); if (!now || !guard--) return; fpSync(now.parentNode); const el = (now._act || [])[0]; if (el) { el.click(); setTimeout(step, 0); } };
      step();
    }
  });

  // Blocos: filtro ('__sem' = requisitos sem bloco), opções de chip e seletor único do cadastro
  const cotFilterOk = (r, f) => !f || fv(f).some(x => x === 'sim' ? r.cotador === true : x === 'nao' ? r.cotador === false : r.cotador !== true && r.cotador !== false);
  const coreFilterOk = (r, f) => !f || fv(f).some(x => x === 'sim' ? r.core === true : x === 'nao' ? r.core === false : r.core !== true && r.core !== false);
  const blocoFilterOk = (r, f) => !f || fv(f).some(x => x === '__sem' ? !r.bloco : r.bloco === x);
  const cleanBlocos = v => fv(v).filter(b => b === '__sem' || Store.getBloco(b)).join(',');
  const cleanSecs = v => fv(v).filter(x => Store.SECTION_MAP[x]).join(',');
  const cleanRamos = v => fv(v).filter(x => x === '__geral' || Store.getRamo(x)).join(',');
  const blocoOptions = countFn => Store.state.blocos.map(x => ({ id: x.id, name: x.name, color: x.color, cls: 'is-bloco', count: countFn ? countFn(x.id) : undefined }))
    .concat([{ id: '__sem', name: 'Sem bloco', cls: 'is-bloco is-sem', count: countFn ? countFn('__sem') : undefined }]);
  const blocoName = id => Store.getBloco(id)?.name || 'Sem bloco';
  const blocoColor = id => Store.getBloco(id)?.color || 'var(--ink-400)';
  /** Linha de cabeçalho de grupo (por bloco) para tabelas. extra = HTML à direita. */
  const blocoHeaderRow = (blocoId, colspan, label, extra = '', lead = '') => `<tr class="grp-row" style="--c:${blocoColor(blocoId)}"><td colspan="${colspan}">
      <div class="grp-in">${lead}<span class="grp-ic">${icon('box')}</span><span class="grp-title"><span class="grp-eyebrow">Bloco</span><span class="grp-name">${esc(blocoName(blocoId))}</span></span><span class="grp-count">${label}</span><span class="grow"></span>${extra}</div></td></tr>`;
  /* Bloco do requisito: lista suspensa (um bloco por requisito) com busca + botão para criar um novo */
  function blocoPicker(selected) {
    const blocos = Store.state.blocos, cur = selected ? Store.getBloco(selected) : null;
    const n = id => Store.state.requirements.filter(r => (r.bloco || '') === id).length;
    const opt = (id, name, color, cls = '') => `<button type="button" role="option" class="bsel-opt ${cls} ${(selected || '') === id ? 'on' : ''}" style="--c:${color || 'var(--ink-400)'}"
        data-bloco-pick="${id}" data-q="${esc(UI.normalizeText(name))}" aria-selected="${(selected || '') === id}"><span class="bsel-dot"></span><span class="bsel-name">${esc(name)}</span><span class="bsel-n" title="Requisitos neste bloco">${n(id)}</span>${icon('check', 'bsel-ck')}</button>`;
    return `<div class="bsel-row">
      <div class="bsel" data-bsel>
        <button type="button" class="bsel-btn ${cur ? '' : 'is-sem'}" id="rq-bloco" aria-haspopup="listbox" aria-expanded="false" style="--c:${cur ? cur.color : 'var(--ink-400)'}">
          <span class="bsel-dot"></span><span class="bsel-val">${cur ? esc(cur.name) : 'Sem bloco'}</span>${icon('chevronDown', 'bsel-chev')}</button>
        <div class="bsel-pop hidden" role="listbox" aria-label="Bloco do requisito">
          ${blocos.length > 6 ? `<div class="bsel-search">${icon('search')}<input class="input" placeholder="Buscar bloco…" data-bsel-q autocomplete="off"></div>` : ''}
          <div class="bsel-list">${opt('', 'Sem bloco', '', 'is-sem')}${blocos.map(b => opt(b.id, b.name, b.color)).join('')}</div>
          <div class="bsel-empty hidden">Nenhum bloco com esse nome.</div>
        </div>
      </div>
      <button type="button" class="btn" data-bloco-new>${icon('plus')}Novo bloco</button>
    </div>
    <div class="bloco-new hidden" data-bloco-form>
      <input class="input" maxlength="80" placeholder="Nome do novo bloco — ex.: Dados do corretor" data-bloco-name>
      <button class="btn btn-sm btn-primary" type="button" data-bloco-create>${icon('plus')}Criar e usar</button>
      <button class="btn btn-sm btn-ghost" type="button" data-bloco-cancel>Cancelar</button>
      <span class="field-error hidden" data-bloco-err></span>
    </div>`; // (não é <form>: fica dentro do formulário do requisito, e forms não podem ser aninhados)
  }
  const sectionOptions = countFn => S.map(x => ({ id: x.id, name: x.name, color: x.color, count: countFn ? countFn(x.id) : undefined }));
  const ramoOptions = countFn => Store.state.ramos.map(x => ({ id: x.id, name: x.name, color: x.color, cls: 'is-ramo', count: countFn ? countFn(x.id) : undefined }))
    .concat([{ id: '__geral', name: 'Só gerais (sem ramo)', cls: 'is-ramo is-geral', count: countFn ? countFn('__geral') : undefined }]);
  /** Lê o clique num chip de filtro: devolve o novo valor (clicar no ativo limpa) ou null se não foi chip. */
  const fchipValue = (t, current) => (t.dataset.v ? ftoggle(current, t.dataset.v) : '');

  function csv(rows) {
    // Texto que começa com = + - @ vira fórmula no Excel: um apóstrofo na frente mantém como texto
    const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    return '﻿' + rows.map(r => r.map(cell).join(';')).join('\n');
  }
  /** Marcação “Existe no sistema core” (true / false / null). */
  /** No projeto, a marcação vira “o que é preciso fazer”: já existe no core / a desenvolver / não avaliado. */
  const DEV = {
    sim: { label: 'Existe no core', short: 'No core', icon: 'database', cls: 'dev-core', tip: 'Já existe no sistema core: não precisa ser desenvolvido' },
    nao: { label: 'A desenvolver (core)', short: 'Desenvolver', html: '<span class="cot-lbl">A desenvolver<small>(core)</small></span>', icon: 'code', cls: 'dev-dev', tip: 'Não existe no sistema core: precisa ser desenvolvido' },
    ni: { label: 'Não avaliado', short: 'Avaliar', icon: 'help', cls: 'dev-ni', tip: 'Ainda não foi informado se existe no sistema core' },
  };
  const devKey = v => v === true ? 'sim' : v === false ? 'nao' : 'ni';
  const devBadge = (v, { button = false, id = '', short = false } = {}) => { const d = DEV[devKey(v)];
    return button ? `<button type="button" class="dev-badge ${d.cls}" data-core-set="${id}" data-tip="${d.tip} — clique para alterar" aria-label="${d.label}. Alterar">${icon(d.icon)}${short ? (d.html || d.short) : d.label}${icon('chevronDown', 'dev-caret')}</button>`
      : `<span class="dev-badge ${d.cls}" data-tip="${d.tip}">${icon(d.icon)}${d.label}</span>`; };
  /** Menu para mudar a marcação no próprio projeto. */
  function coreMenu(anchor, rid, after) {
    const r = Store.getReq(rid); if (!r) return;
    const set = v => { const prev = r.core; Store.setCore(rid, v); after();
      UI.toast(`${r.code}: ${DEV[devKey(v)].label.toLowerCase()}`, 'success', { action: 'Desfazer', onAction: () => { Store.setCore(rid, prev); after(); } }); };
    UI.openMenu(anchor, [
      { icon: 'code', label: 'A desenvolver (core)', onClick: () => set(false) },
      { icon: 'database', label: 'No core (já existe)', onClick: () => set(true) },
      { icon: 'help', label: 'Não avaliado', onClick: () => set(null) },
    ]);
  }
  const coreBadge = v => v === true ? `<span class="badge badge-outline core-yes" data-tip="Existe no sistema core">${icon('check')}Sim</span>`
    : v === false ? '<span class="badge badge-outline core-no" data-tip="Não existe no sistema core">Não</span>'
    : '<span class="subtle xs" data-tip="Não informado se existe no sistema core">—</span>';
  const ynPicker = (id, attr, v, label) => `<div class="segmented" id="${id}" role="radiogroup" aria-label="${label}">
      ${[['sim', 'Sim', true], ['nao', 'Não', false]].map(([k, l, val]) => `<button type="button" data-${attr}="${k}" role="radio" aria-checked="${v === val}" class="${v === val ? 'active' : ''}">${l}</button>`).join('')}</div>`;
  /* Status do requisito NO PROJETO (cada projeto valida de novo): Em definição → Em aprovação → Revisão apontada por TI → Completo */
  const STATUS_IC = { definicao: 'edit', aprovacao: 'clock', revisao: 'alert', completo: 'check' };
  const STATUS_SHORT = { revisao: 'Revisão TI' };
  const statusBadge = (v, { button, id, pid, short } = {}) => { const x = Store.STATUS_MAP[v] || Store.STATUS_MAP.definicao;
    return `<${button ? `button type="button" data-status-set="${id}" data-pid="${pid || ''}" title="${esc(x.name)} — clique para mudar o status"` : 'span'} class="st-badge st-${x.id}" style="--c:${x.color}">${icon(STATUS_IC[x.id], 'st-ic')}${esc(short && STATUS_SHORT[x.id] || x.name)}${button ? icon('chevronDown', 'st-chev') : ''}</${button ? 'button' : 'span'}>`; };
  const statusPicker = v => `<div class="st-pick" id="rq-status" role="radiogroup" aria-label="Status do requisito no projeto">
      ${Store.REQ_STATUS.map(x => `<button type="button" class="st-opt st-${x.id} ${v === x.id ? 'active' : ''}" style="--c:${x.color}" data-status="${x.id}" role="radio" aria-checked="${v === x.id}">${icon(STATUS_IC[x.id], 'st-ic')}${esc(x.name)}</button>`).join('')}</div>`;
  function statusMenu(anchor, pid, rid, after) {
    const r = Store.getReq(rid), p = Store.getProject(pid); if (!r || !p) return;
    const cur = Store.statusOf(p, rid); if (!cur) return;
    UI.openMenu(anchor, Store.REQ_STATUS.map(x => ({ icon: STATUS_IC[x.id], label: (cur === x.id ? '✓ ' : '') + x.name, onClick: () => {
      if (cur === x.id) return; Store.setStatus(pid, rid, x.id); after();
      UI.toast(`${r.code} em ${p.name}: ${x.name}`, 'success', { action: 'Desfazer', onAction: () => { Store.setStatus(pid, rid, cur); after(); } }); } })));
  }
  /* Prioridade do requisito NO PROJETO (lista criada em cada projeto: Prioridade 1, 2, 3… ou o nome que quiser) */
  const prioBadge = (p, rid, { button = false } = {}) => {
    const x = Store.prioridadeOf(p, rid);
    const inner = x ? `${icon('flag', 'pr-ic')}${esc(x.name)}` : `${icon('flag', 'pr-ic')}${button ? 'Definir' : 'Sem prioridade'}`;
    return button ? `<button type="button" class="pr-badge ${x ? '' : 'is-none'}" style="--c:${x ? x.color : 'var(--ink-400)'}" data-prio-set="${rid}" data-pid="${p.id}" data-tip="${x ? esc(x.name) + ' — clique para mudar a prioridade neste projeto' : 'Sem prioridade — clique para definir'}">${inner}${icon('chevronDown', 'pr-chev')}</button>`
      : `<span class="pr-badge ${x ? '' : 'is-none'}" style="--c:${x ? x.color : 'var(--ink-400)'}">${inner}</span>`;
  };
  /** Menu para escolher a prioridade de um ou mais requisitos (rids) no projeto. */
  function prioMenu(anchor, pid, rids, after) {
    const p = Store.getProject(pid); if (!p) return;
    rids = [].concat(rids).filter(rid => Store.allocOf(p, rid));
    if (!rids.length) { UI.toast('Só requisitos alocados no projeto recebem prioridade', 'info'); return; }
    const list = Store.prioridadesOf(p), cur = rids.length === 1 ? (Store.allocOf(p, rids[0]).prioridade || null) : undefined;
    const set = id => {
      const prev = rids.map(rid => [rid, Store.allocOf(p, rid).prioridade || null]);
      const n = Store.setPrioridade(pid, rids, id); after && after();
      if (!n) return;
      const x = id ? Store.getPrioridade(p, id) : null, r = Store.getReq(rids[0]);
      UI.toast(`${rids.length === 1 ? r.code : UI.plural(n, 'requisito', 'requisitos')}: ${x ? x.name : 'sem prioridade'}`, 'success', { action: 'Desfazer', onAction: () => { prev.forEach(([rid, v]) => Store.setPrioridade(pid, rid, v)); after && after(); } });
    };
    UI.openMenu(anchor, [
      ...list.map(x => ({ icon: 'flag', label: (cur === x.id ? '✓ ' : '') + x.name, onClick: () => set(x.id) })),
      ...(list.length ? [{ icon: 'x', label: (cur === null ? '✓ ' : '') + 'Sem prioridade', onClick: () => set(null) }, '-'] : []),
      { icon: list.length ? 'settings' : 'plus', label: list.length ? 'Gerenciar prioridades do projeto…' : 'Criar as prioridades deste projeto…', onClick: () => go('#/projeto/' + pid + '/prioridades') },
    ]);
  }
  /** Indicador de dependências na linha do requisito: "depende de N" e "bloqueia N". */
  const depFlags = (p, rid) => {
    const d = Store.depsOf(p, rid), b = Store.dependentsOf(p, rid), code = id => Store.getReq(id)?.code || '';
    return (d.length ? ` <a class="dep-flag is-dep" href="#/projeto/${p.id}/dependencias?req=${rid}" data-tip="Depende de ${esc(d.map(code).join(', '))} — precisa${d.length > 1 ? 'm' : ''} ser desenvolvido${d.length > 1 ? 's' : ''} antes">${icon('dep')}depende de ${d.length}</a>` : '')
      + (b.length ? ` <a class="dep-flag is-blk" href="#/projeto/${p.id}/dependencias?req=${rid}" data-tip="Necessário para ${esc(b.map(code).join(', '))}">${icon('link')}necessário p/ ${b.length}</a>` : '');
  };

  /* Produtos do bloco para ESTE requisito neste projeto: clique para retirar (ou voltar) só aqui */
  function reqProdutos(p, r) {
    const all = Store.produtosOf(p, r.bloco || '__sem'); if (!all.length) return '';
    const kept = new Set(Store.produtosOfReq(p, r).map(Store.prodKey)), nOff = all.length - kept.size;
    return `<div class="rp-box"><div class="rp-head"><span>${icon('tag')}Produtos afetados</span>${nOff ? `<span class="rp-off-n">${nOff} retirado${nOff > 1 ? 's' : ''}</span>` : ''}</div>
      <div class="row row-wrap gap-1">${all.map(x => { const k = Store.prodKey(x), on = kept.has(k), lbl = [x.code, x.name].filter(Boolean).join(' – ');
        return `<button type="button" class="rp-chip ${on ? '' : 'off'}" data-rprod="${esc(k)}" data-pid="${p.id}" aria-pressed="${on}" data-tip="${esc(lbl)} — ${on ? 'retirar deste requisito (só neste projeto)' : 'retirado deste requisito; clique para voltar'}">${on ? '' : icon('x', 'rp-x')}<span class="mono">${esc(x.code || x.name)}</span></button>`; }).join('')}</div>
      <p class="rp-hint">Vêm do bloco <b>${esc(r.bloco ? (Store.getBloco(r.bloco)?.name || '') : 'Sem bloco')}</b> neste projeto. Clique num produto para retirá-lo só deste requisito.</p></div>`;
  }
  /* ----- Comentários do requisito (ex.: anotações das reuniões) ----- */
  function commentsCard(r, { title = 'Comentários', hint = '' } = {}) {
    const list = r.comments || [];
    return `<div class="card cmt-card" data-cmt-for="${r.id}">
      <div class="card-head"><h3>${icon('chat')} ${title} <span class="count-pill">${list.length}</span></h3></div>
      <div class="card-body">
        <div class="cmt-new">
          ${Store.author ? '' : `<input class="input cmt-author" data-cmt-author maxlength="60" placeholder="Seu nome (aparece nos comentários)">`}
          <textarea class="input cmt-ta" data-cmt-text rows="3" maxlength="4000" placeholder="Escreva um comentário… (Ctrl + Enter registra)"></textarea>
          <div class="row gap-2"><span class="subtle xs grow">${hint || 'A data e a hora ficam registradas automaticamente.'}${Store.author ? ` Comentando como <b>${esc(Store.author)}</b>.` : ''}</span>
            <button type="button" class="btn btn-sm btn-primary" data-cmt-add>${icon('plus')}Comentar</button></div>
        </div>
        ${list.length ? `<ul class="cmt-list">${list.map(c => `<li class="cmt ${c.meeting ? 'is-meeting' : ''}">
            <div class="cmt-head"><b>${esc(c.by || 'Sem nome')}</b><span class="subtle xs" title="${UI.fmtDateTime(c.at)}">${UI.fmtDateTime(c.at)}</span>
              ${c.meeting ? `<span class="cmt-tag">${icon('users')}Reunião${c.project ? ' · ' + esc(c.project) : ''}</span>` : c.project ? `<span class="cmt-tag">${esc(c.project)}</span>` : ''}
              <span class="grow"></span><button type="button" class="btn btn-ghost btn-icon btn-sm cmt-del" data-cmt-del="${c.id}" aria-label="Excluir comentário" data-tip="Excluir">${icon('x')}</button></div>
            <div class="cmt-text">${esc(c.text)}</div></li>`).join('')}</ul>` : '<div class="side-empty" style="padding:0">Nenhum comentário ainda.</div>'}
      </div></div>`;
  }
  /** Trata clique/atalho de comentário dentro de `root`. Devolve true se algo mudou. */
  async function commentsAct(e, { projectId = '', meeting = false } = {}) {
    const card = e.target.closest('.cmt-card'); if (!card) return false;
    const rid = card.dataset.cmtFor;
    if (e.target.closest('[data-cmt-add]') || (e.type === 'keydown' && e.target.matches('[data-cmt-text]'))) {
      const ta = $('[data-cmt-text]', card), au = $('[data-cmt-author]', card);
      if (au && au.value.trim()) Store.setAuthor(au.value);
      const c = Store.addComment(rid, ta.value, { projectId, meeting });
      if (!c) { ta.focus(); UI.toast('Escreva o comentário antes de registrar', 'info'); return false; }
      UI.toast('Comentário registrado'); return true;
    }
    const del = e.target.closest('[data-cmt-del]');
    if (del) {
      const ok = await UI.confirm({ title: 'Excluir este comentário?', message: 'O comentário sai do requisito. Esta ação não pode ser desfeita.', confirmText: 'Excluir', danger: true });
      if (!ok) return false;
      Store.deleteComment(rid, del.dataset.cmtDel); UI.toast('Comentário excluído'); return true;
    }
    return false;
  }

  const cotBadge = v => v === true ? `<span class="badge badge-outline core-yes" data-tip="Existe no cotador">${icon('check')}Sim</span>`
    : v === false ? '<span class="badge badge-outline core-no" data-tip="Não existe no cotador">Não</span>'
    : '<span class="subtle xs" data-tip="Não informado se existe no cotador">—</span>';
  /* Cotador no projeto: etiqueta clicável, igual à do sistema core */
  // Mesma lógica visual do sistema core: verde = já está no cotador, laranja = precisa desenvolver no cotador
  const COT = { sim: { label: 'No cotador', cls: 'cot-yes', icon: 'grid', tip: 'Já existe no cotador: não precisa ser desenvolvido no cotador' },
    nao: { label: 'A desenvolver (cotador)', cls: 'cot-no', icon: 'code', tip: 'Não existe no cotador: precisa ser desenvolvido no cotador', html: '<span class="cot-lbl">A desenvolver<small>(cotador)</small></span>' },
    ni: { label: 'Não avaliado', short: 'Avaliar', cls: 'cot-ni', icon: 'help', tip: 'Ainda não foi informado se existe no cotador' } };
  const cotButton = (v, id) => { const d = COT[devKey(v) === 'sim' ? 'sim' : devKey(v) === 'nao' ? 'nao' : 'ni'];
    return `<button type="button" class="dev-badge ${d.cls}" data-cot-set="${id}" data-tip="${d.tip} — clique para alterar" aria-label="${d.tip}. Alterar">${icon(d.icon)}${d.html || d.short || d.label}${icon('chevronDown', 'dev-caret')}</button>`; };
  function cotMenu(anchor, rid, after) {
    const r = Store.getReq(rid); if (!r) return;
    const set = v => { const prev = Store.coreValue(r.cotador); Store.setCotador(rid, v); after();
      UI.toast(`${r.code}: ${v === true ? 'no cotador' : v === false ? 'a desenvolver no cotador' : 'cotador não avaliado'}`, 'success', { action: 'Desfazer', onAction: () => { Store.setCotador(rid, prev); after(); } }); };
    UI.openMenu(anchor, [
      { icon: 'code', label: 'A desenvolver (cotador)', onClick: () => set(false) },
      { icon: 'grid', label: 'No cotador (já existe)', onClick: () => set(true) },
      { icon: 'help', label: 'Não avaliado', onClick: () => set(null) },
    ]);
  }
  const corePicker = v => `<div class="segmented" id="rq-core" role="radiogroup" aria-label="Existe no sistema core">
      ${[['sim', 'Sim', true], ['nao', 'Não', false]].map(([k, l, val]) => `<button type="button" data-core="${k}" role="radio" aria-checked="${v === val}" class="${v === val ? 'active' : ''}">${l}</button>`).join('')}</div>`;
  const secNames = ids => ids.map(id => Store.SECTION_MAP[id]?.name).filter(Boolean).join(', ');
  const fileSafe = s => UI.normalizeText(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'arquivo';

  /* ----- Modal de projeto (criar / editar) ----- */
  function projectModal(project) {
    const isEdit = !!project;
    UI.modal({
      title: isEdit ? 'Editar projeto' : 'Novo projeto',
      subtitle: isEdit ? 'Altere o nome ou a descrição do projeto.' : 'Dê um nome à especificação. Depois você aloca os requisitos da biblioteca nela.',
      body: `<form id="pf" novalidate>
        <div class="field"><label class="label" for="pf-name">Nome do projeto <span class="req">*</span></label>
          <input class="input" id="pf-name" maxlength="120" placeholder="Ex.: Seguro Auto 2026" value="${esc(project?.name || '')}" autofocus>
          <div class="field-error hidden" id="pf-err"></div></div>
        <div class="field"><label class="label" for="pf-desc">Descrição <span class="subtle xs">(opcional)</span></label>
          <textarea class="textarea" id="pf-desc" rows="3" placeholder="Objetivo, escopo, produto…">${esc(project?.description || '')}</textarea></div>
        ${ramoField(project?.ramos || [], { name: 'pf-ramo', label: 'Ramo do projeto', hint: 'O gap e a cobertura do projeto consideram os requisitos desses ramos e os gerais (sem ramo). Sem ramo marcado, vale a biblioteca toda.' })}
      </form>`,
      foot: `<button class="btn" data-close>Cancelar</button><button class="btn btn-primary" data-save>${icon(isEdit ? 'save' : 'plus')}${isEdit ? 'Salvar alterações' : 'Criar projeto'}</button>`,
      onMount(m) {
        const name = $('#pf-name', m.el), err = $('#pf-err', m.el);
        const submit = () => {
          const v = name.value.trim();
          const dup = Store.state.projects.find(p => p.id !== project?.id && UI.normalizeText(p.name) === UI.normalizeText(v));
          if (!v || dup) {
            err.textContent = !v ? 'Informe o nome do projeto.' : 'Já existe um projeto com esse nome.';
            err.classList.remove('hidden'); name.classList.add('is-invalid'); name.focus(); return;
          }
          const data = { name: v, description: $('#pf-desc', m.el).value, ramos: readChips(m.el, 'pf-ramo') };
          m.close();
          if (isEdit) { Store.updateProject(project.id, data); UI.toast('Projeto atualizado'); rerender(); }
          else { const p = Store.createProject(data); UI.toast('Projeto criado — agora aloque os requisitos'); go('#/projeto/' + p.id); }
        };
        name.addEventListener('input', () => { err.classList.add('hidden'); name.classList.remove('is-invalid'); });
        $('#pf', m.el).addEventListener('submit', e => { e.preventDefault(); submit(); });
        name.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
        $('[data-save]', m.el).addEventListener('click', submit);
        bindChips(m.el, 'pf-ramo');
        const cfg = $('[data-ramo-config]', m.el); if (cfg) cfg.addEventListener('click', () => m.close());
      },
    });
  }

  /* ------------------------------------------------------------------ */
  /* Produtos afetados por bloco (vale só dentro do projeto)             */
  /* ------------------------------------------------------------------ */
  const prodLabel = x => [x.code, x.name].filter(Boolean).join(' – ');
  /** "953 - RCTR-C", "953 – RCTR-C", "953: RCTR-C" ou "953 RCTR-C" → { code, name } */
  function parseProduto(txt) {
    const s = String(txt || '').trim().replace(/\s+/g, ' ');
    if (!s) return null;
    let m = s.match(/^(\S+?)\s*[-–—:|]\s+(.+)$/) || s.match(/^(\S+?)\s+[-–—:|]\s*(.+)$/) || s.match(/^(\d[\w./]*)\s*[-–—:|]\s*(.+)$/);
    if (!m && /\d/.test(s.split(' ')[0]) && s.includes(' ')) m = s.match(/^(\S+)\s+(.+)$/);
    return m ? { code: m[1].trim(), name: m[2].trim() } : { code: '', name: s };
  }
  /** Etiquetas compactas (só o código; o nome vai no title). */
  function prodTags(list, max = 4) {
    if (!list.length) return '';
    const shown = list.slice(0, max).map(x => `<span class="prod-tag" title="${esc(prodLabel(x))}">${esc(x.code || x.name)}</span>`).join('');
    return shown + (list.length > max ? `<span class="prod-tag more" title="${esc(list.slice(max).map(prodLabel).join('\n'))}">+${list.length - max}</span>` : '');
  }
  /** Botão que abre o editor de produtos do bloco (lista, cabeçalho de grupo e mapa de blocos). */
  function prodButton(p, blocoKey, { compact = false } = {}) {
    const list = Store.produtosOf(p, blocoKey);
    const name = blocoName(blocoKey === '__sem' ? null : blocoKey);
    return `<button type="button" class="prod-btn ${list.length ? '' : 'empty'} ${compact ? 'compact' : ''}" data-prod="${blocoKey || '__sem'}"
        title="${list.length ? `Produtos afetados em ${esc(name)}:\n${esc(list.map(prodLabel).join('\n'))}\n\nClique para alterar` : `Informar os produtos afetados em ${esc(name)}`}"
        aria-label="Produtos afetados em ${esc(name)}${list.length ? ': ' + esc(list.map(prodLabel).join(', ')) : ' (nenhum)'}">
      ${icon('tag')}${list.length ? prodTags(list, compact ? 3 : 4) : '<span>Produtos</span>'}</button>`;
  }

  function produtosModal(p, blocoKey, after) {
    const key = blocoKey || '__sem';
    const bName = blocoName(key === '__sem' ? null : key);
    let list = Store.produtosOf(p, key).map(x => Object.assign({}, x));
    const ownKey = x => UI.normalizeText(x.code || x.name);
    UI.modal({
      title: `Produtos afetados — ${bName}`,
      subtitle: `Vale só para o projeto <b>${esc(p.name)}</b>: não altera o bloco nem os requisitos da biblioteca.`,
      iconHtml: `<span class="modal-ic" style="--c:${blocoColor(key === '__sem' ? null : key)}">${icon('tag')}</span>`,
      body: `<div class="prod-edit">
          <div class="prod-list" id="pd-list"></div>
          <div class="field mb-0"><label class="label" for="pd-new">Adicionar produto</label>
            <div class="prod-add">
              <input class="input prod-code" id="pd-code" maxlength="20" placeholder="Código" aria-label="Código do produto" autofocus>
              <input class="input grow" id="pd-name" maxlength="120" placeholder="Nome do produto" aria-label="Nome do produto">
              <button type="button" class="btn" id="pd-add">${icon('plus')}Adicionar</button>
            </div>
            <p class="hint">Dica: digite tudo no código, como <b>953 - RCTR-C</b>, e tecle Enter — o sistema separa o código do nome.</p>
            <div class="field-error hidden" id="pd-err"></div></div>
          <div id="pd-quick"></div>
        </div>`,
      foot: `<button class="btn" data-close>Cancelar</button><button class="btn btn-primary" data-save>${icon('save')}Salvar produtos</button>`,
      onMount(m) {
        const code = $('#pd-code', m.el), name = $('#pd-name', m.el), err = $('#pd-err', m.el);
        const paint = () => {
          $('#pd-list', m.el).innerHTML = list.length ? list.map((x, i) => `<div class="prod-row">
              <input class="input prod-code" data-i="${i}" data-k="code" maxlength="20" value="${esc(x.code)}" aria-label="Código do produto ${i + 1}">
              <input class="input grow" data-i="${i}" data-k="name" maxlength="120" value="${esc(x.name)}" aria-label="Nome do produto ${i + 1}">
              <button type="button" class="btn btn-ghost btn-icon btn-sm" data-rm="${i}" aria-label="Remover ${esc(prodLabel(x))}" title="Remover">${icon('trash')}</button></div>`).join('')
            : `<p class="subtle small prod-none">${icon('info')} Nenhum produto informado para este bloco.</p>`;
          // Atalho: produtos já usados em outros blocos do projeto
          const have = new Set(list.map(ownKey));
          const others = Store.projectProdutos(p).filter(x => !have.has(ownKey(x)));
          $('#pd-quick', m.el).innerHTML = others.length ? `<div class="prod-quick"><span class="label">Usados em outros blocos deste projeto</span>
              <div class="row row-wrap gap-2">${others.map((x, i) => `<button type="button" class="chip" data-pick="${i}">${icon('plus')}${esc(prodLabel(x))}</button>`).join('')}
              ${others.length > 1 ? `<button type="button" class="chip chip-new" data-pick-all>${icon('check')}Usar todos</button>` : ''}</div></div>` : '';
          $$('[data-pick]', m.el).forEach(b => b.addEventListener('click', () => { const x = others[+b.dataset.pick]; list.push({ code: x.code, name: x.name }); paint(); }));
          const pa = $('[data-pick-all]', m.el); if (pa) pa.addEventListener('click', () => { others.forEach(x => list.push({ code: x.code, name: x.name })); paint(); });
        };
        const showErr = msg => { err.textContent = msg; err.classList.remove('hidden'); };
        const add = () => {
          let c = code.value.trim(), n = name.value.trim();
          if (c && !n) { const pr = parseProduto(c); if (pr.code) { c = pr.code; n = pr.name; } }
          if (!c && n) { const pr = parseProduto(n); if (pr.code) { c = pr.code; n = pr.name; } }
          if (!c) { showErr('Informe o código do produto (ex.: 953).'); code.focus(); return; }
          if (!n) { showErr('Informe o nome do produto.'); name.focus(); return; }
          if (list.some(x => ownKey(x) === UI.normalizeText(c))) { showErr(`O produto ${c} já está na lista.`); code.focus(); return; }
          list.push({ code: c.slice(0, 20), name: n.slice(0, 120) });
          code.value = ''; name.value = ''; err.classList.add('hidden'); paint(); code.focus();
        };
        [code, name].forEach(inp => {
          inp.addEventListener('input', () => err.classList.add('hidden'));
          inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
        });
        $('#pd-add', m.el).addEventListener('click', add);
        $('#pd-list', m.el).addEventListener('input', e => { const t = e.target; if (t.dataset.k) list[+t.dataset.i][t.dataset.k] = t.value; });
        $('#pd-list', m.el).addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) { list.splice(+b.dataset.rm, 1); paint(); } });
        $('[data-save]', m.el).addEventListener('click', () => {
          // Algo digitado e não adicionado entra também (com as mesmas validações)
          if (code.value.trim() || name.value.trim()) { const before = list.length; add(); if (list.length === before) return; }
          const bad = list.find(x => !String(x.code).trim() || !String(x.name).trim());
          if (bad) { showErr('Todo produto precisa de código e nome.'); return; }
          Store.setBlocoProdutos(p.id, key, list);
          m.close();
          UI.toast(list.length ? `${UI.plural(list.length, 'produto', 'produtos')} em ${bName}` : `Produtos removidos de ${bName}`);
          after ? after() : rerender();
        });
        paint();
      },
    });
  }

  /** Visão geral: produtos × blocos do projeto, marcando onde cada produto é afetado. */
  function produtosGridModal(p, after) {
    const blocos = Store.blockMatrix(p).rows.map(r => (r.bloco ? r.bloco.id : '__sem'));
    Object.keys(p.produtos || {}).forEach(k => { if (!blocos.includes(k)) blocos.push(k); });
    let prods = Store.projectProdutos(p).map(x => ({ code: x.code, name: x.name, on: new Set(x.blocos.map(b => b || '__sem')) }));
    UI.modal({
      title: 'Produtos afetados por bloco',
      subtitle: `Marque em quais blocos do projeto <b>${esc(p.name)}</b> cada produto é afetado.`,
      iconHtml: `<span class="modal-ic">${icon('tag')}</span>`,
      size: 'modal-lg',
      body: `<div class="table-wrap prod-grid-wrap"><table class="table prod-grid" id="pg-t"></table></div>
        <div class="field mb-0 mt-3"><label class="label" for="pg-code">Novo produto</label>
          <div class="prod-add">
            <input class="input prod-code" id="pg-code" maxlength="20" placeholder="Código" aria-label="Código do produto">
            <input class="input grow" id="pg-name" maxlength="120" placeholder="Nome do produto" aria-label="Nome do produto">
            <button type="button" class="btn" id="pg-add">${icon('plus')}Adicionar em todos os blocos</button>
          </div><div class="field-error hidden" id="pg-err"></div></div>`,
      foot: `<button class="btn" data-close>Cancelar</button><button class="btn btn-primary" data-save>${icon('save')}Salvar</button>`,
      onMount(m) {
        const err = $('#pg-err', m.el), code = $('#pg-code', m.el), name = $('#pg-name', m.el);
        const paint = () => {
          $('#pg-t', m.el).innerHTML = !prods.length ? `<tbody><tr><td class="subtle small">${icon('info')} Nenhum produto ainda. Adicione abaixo — ele entra em todos os blocos, e você desmarca onde não se aplica.</td></tr></tbody>`
            : `<thead><tr><th>Produto</th>${blocos.map(k => `<th class="pg-b" style="--c:${blocoColor(k === '__sem' ? null : k)}"><span>${esc(blocoName(k === '__sem' ? null : k))}</span></th>`).join('')}<th></th></tr></thead>
            <tbody>${prods.map((x, i) => `<tr><th class="pg-p"><b>${esc(x.code)}</b> <span>${esc(x.name)}</span></th>
              ${blocos.map(k => `<td class="pg-c"><input type="checkbox" class="cb" data-pi="${i}" data-pk="${k}" ${x.on.has(k) ? 'checked' : ''} aria-label="${esc(prodLabel(x))} em ${esc(blocoName(k === '__sem' ? null : k))}"></td>`).join('')}
              <td><button type="button" class="btn btn-ghost btn-icon btn-sm" data-prm="${i}" aria-label="Remover ${esc(prodLabel(x))} do projeto" title="Remover do projeto">${icon('trash')}</button></td></tr>`).join('')}</tbody>`;
        };
        $('#pg-t', m.el).addEventListener('change', e => { const t = e.target; if (t.dataset.pk) { const s = prods[+t.dataset.pi].on; t.checked ? s.add(t.dataset.pk) : s.delete(t.dataset.pk); } });
        $('#pg-t', m.el).addEventListener('click', e => { const b = e.target.closest('[data-prm]'); if (b) { prods.splice(+b.dataset.prm, 1); paint(); } });
        const add = () => {
          let c = code.value.trim(), n = name.value.trim();
          if (c && !n) { const pr = parseProduto(c); if (pr.code) { c = pr.code; n = pr.name; } }
          if (!c || !n) { err.textContent = !c ? 'Informe o código do produto (ex.: 953).' : 'Informe o nome do produto.'; err.classList.remove('hidden'); (!c ? code : name).focus(); return; }
          if (prods.some(x => UI.normalizeText(x.code) === UI.normalizeText(c))) { err.textContent = `O produto ${c} já está no projeto.`; err.classList.remove('hidden'); return; }
          prods.push({ code: c, name: n, on: new Set(blocos) }); code.value = name.value = ''; err.classList.add('hidden'); paint(); code.focus();
        };
        [code, name].forEach(inp => { inp.addEventListener('input', () => err.classList.add('hidden')); inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }); });
        $('#pg-add', m.el).addEventListener('click', add);
        $('[data-save]', m.el).addEventListener('click', () => {
          if (code.value.trim()) { const n0 = prods.length; add(); if (prods.length === n0) return; }
          blocos.forEach(k => {
            // Mantém a ordem que o bloco já tinha; novos entram no fim
            const cur = Store.produtosOf(p, k), wanted = prods.filter(x => x.on.has(k));
            const key = x => UI.normalizeText(x.code || x.name);
            const order = cur.map(key);
            const next = wanted.slice().sort((a, b) => { const ia = order.indexOf(key(a)), ib = order.indexOf(key(b)); return (ia < 0 ? 1e6 : ia) - (ib < 0 ? 1e6 : ib); }).map(x => ({ code: x.code, name: x.name }));
            if (JSON.stringify(next) !== JSON.stringify(cur.map(x => ({ code: x.code, name: x.name })))) Store.setBlocoProdutos(p.id, k, next);
          });
          m.close(); UI.toast('Produtos atualizados'); after ? after() : rerender();
        });
        paint();
      },
    });
  }

  async function deleteProjectFlow(p, after) {
    const ok = await UI.confirm({
      title: `Excluir “${p.name}”?`,
      message: `O projeto e suas ${UI.plural(p.allocations.length, 'alocação', 'alocações')} serão removidos. Os requisitos continuam na biblioteca. Essa ação não pode ser desfeita.`,
      confirmText: 'Excluir projeto', danger: true,
    });
    if (!ok) return;
    Store.deleteProject(p.id);
    UI.toast('Projeto excluído');
    after ? after() : rerender();
  }

  function projectMenu(anchor, p, { inside = false } = {}) {
    UI.openMenu(anchor, [
      ...(inside ? [] : [{ icon: 'arrowRight', label: 'Abrir projeto', onClick: () => go('#/projeto/' + p.id) }]),
      { icon: 'edit', label: 'Editar nome, descrição e ramo', onClick: () => projectModal(p) },
      { icon: 'copy', label: 'Duplicar projeto', onClick: () => { const c = Store.duplicateProject(p.id); UI.toast('Projeto duplicado'); go('#/projeto/' + c.id); } },
      { icon: 'users', label: 'Modo reunião (pauta, status e comentários)', onClick: () => go('#/projeto/' + p.id + '/reuniao') },
      { icon: 'compare', label: 'Comparar com outro projeto', onClick: () => go('#/comparar?a=' + p.id) },
      { icon: 'file', label: 'Gerar especificação funcional', onClick: () => go('#/projeto/' + p.id + '/especificacao') },
      { icon: 'grid', label: 'Exportar para Excel (.xlsx)', onClick: () => exportExcel(p) },
      { icon: 'tree', label: 'Exportar árvore como organograma (HTML)', onClick: () => exportTree(p) },
      { icon: 'download', label: 'Exportar gap (CSV)', onClick: () => exportProjectCsv(p) },
      '-',
      { icon: 'trash', label: 'Excluir projeto', danger: true, onClick: () => deleteProjectFlow(p, inside ? () => go('#/') : null) },
    ]);
  }

  /** Árvore inteira (projeto → jornadas → blocos → requisitos) num HTML autônomo. */
  function exportTree(p, showGap = (vs.proj[p.id]?.showGap ?? true)) {
    try { TreeExport.download(p, { showGap }); UI.toast('Árvore exportada em HTML — abra o arquivo no navegador'); }
    catch (e) { console.error(e); UI.toast('Não foi possível gerar a árvore', 'error'); }
  }

  /** Excel do projeto (p) ou de todos os projetos (sem p). */
  async function exportExcel(p) {
    try {
      const file = p ? Excel.project(p) : Excel.all();
      await Excel.download(file);
      UI.toast(p ? 'Planilha do projeto exportada' : 'Planilha de todos os projetos exportada');
    } catch (e) { console.error(e); UI.toast('Não foi possível gerar a planilha', 'error'); }
  }

  function exportProjectCsv(p) {
    const rows = [['Código', 'Requisito', 'Bloco', 'Produtos afetados (bloco)', 'Ramo', 'Existe no sistema core', 'Existe no cotador', 'Status no projeto', 'Jornadas do requisito', 'Jornadas alocadas', 'Jornadas em gap', 'Alocação', 'Última alteração']];
    const inScope = new Set(Store.scopeOf(p).map(r => r.id));
    Store.state.requirements.slice().sort(Store.byBloco).forEach(r => {
      const a = Store.allocOf(p, r.id);
      if (!inScope.has(r.id) && !a) return; // de outro ramo e não alocado: não é gap deste projeto
      const al = a ? a.sections : [];
      const gap = r.sections.filter(s => !al.includes(s));
      rows.push([r.code, r.name, blocoName(r.bloco), Store.produtosOfReq(p, r).map(prodLabel).join('; '), ramoNames(r.ramos) || 'Todos (geral)', Store.coreLabel(r.core), Store.coreLabel(Store.coreValue(r.cotador)), (Store.STATUS_MAP[Store.statusOf(p, r.id)] || { name: '—' }).name, secNames(r.sections), secNames(al), secNames(gap), a && a.backlog ? 'BACKLOG (segundo momento)' : !inScope.has(r.id) ? 'Alocado (outro ramo)' : !a ? 'Não alocado' : gap.length ? 'Parcial' : 'No projeto', UI.fmtDateTime(r.updatedAt)]);
    });
    UI.download(`gap-${fileSafe(p.name)}.csv`, csv(rows), 'text/csv;charset=utf-8');
    UI.toast('CSV exportado');
  }

  /* ----- Modal de alocação (a partir do requisito) ----- */
  function allocModal(req, presetProjectId) {
    const projects = Store.state.projects;
    if (!projects.length) {
      UI.modal({
        title: 'Nenhum projeto criado', subtitle: 'Crie um projeto para poder alocar este requisito.',
        foot: `<button class="btn" data-close>Fechar</button><button class="btn btn-primary" data-new>${icon('plus')}Novo projeto</button>`,
        onMount(m) { $('[data-new]', m.el).onclick = () => { m.close(); projectModal(null); }; },
      });
      return;
    }
    const pick = presetProjectId || (projects.find(p => !Store.allocOf(p, req.id)) || projects[0]).id;
    UI.modal({
      title: 'Alocar em projeto',
      subtitle: `<span class="mono">${esc(req.code)}</span> · ${esc(req.name)}`,
      body: `<div class="field"><label class="label" for="am-p">Projeto</label>
          <select class="select" id="am-p">${projects.map(p => `<option value="${p.id}" ${p.id === pick ? 'selected' : ''}>${esc(p.name)}${Store.allocOf(p, req.id) ? ' — já alocado' : ''}</option>`).join('')}</select></div>
        <div class="field"><label class="label">Jornadas em que o requisito será considerado</label>
          <div id="am-chips"></div><div class="hint">Somente as jornadas cadastradas no requisito estão disponíveis.</div></div>`,
      foot: `<button class="btn btn-ghost hidden" data-remove style="margin-right:auto;color:var(--danger-500)">${icon('unlink')}Remover do projeto</button>
        <button class="btn" data-close>Cancelar</button><button class="btn btn-primary" data-save>${icon('link')}Salvar alocação</button>`,
      onMount(m) {
        const sel = $('#am-p', m.el), chipsBox = $('#am-chips', m.el), rm = $('[data-remove]', m.el), save = $('[data-save]', m.el);
        const paint = () => {
          const a = Store.allocOf(Store.getProject(sel.value), req.id);
          chipsBox.innerHTML = sectionChips(a ? a.sections : req.sections, { name: 'am', allowed: req.sections });
          bindChips(chipsBox, 'am', v => { save.disabled = !v.length; });
          rm.classList.toggle('hidden', !a);
          save.disabled = false;
        };
        sel.addEventListener('change', paint); paint();
        save.onclick = () => {
          const secs = readChips(chipsBox, 'am');
          Store.setAllocation(sel.value, req.id, secs);
          m.close(); UI.toast(`Alocado em “${Store.getProject(sel.value).name}”`); rerender();
        };
        rm.onclick = () => { Store.setAllocation(sel.value, req.id, []); m.close(); UI.toast('Removido do projeto'); rerender(); };
      },
    });
  }

  /* ----- Edição em lote: matriz requisito × jornada ----- */
  function batchModal(p, onDone) {
    const reqs = Store.state.requirements;
    if (!reqs.length) { UI.toast('A biblioteca está vazia — cadastre requisitos primeiro', 'info'); return; }
    const inScope = new Set(Store.scopeOf(p).map(r => r.id));
    const orig = new Map(reqs.map(r => [r.id, (Store.allocOf(p, r.id)?.sections || []).slice()]));
    const draft = new Map(Array.from(orig, ([k, v]) => [k, v.slice()]));
    const f = { q: '', show: 'all', outros: false };
    let lastIdx = null;

    const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
    // A lista filtrada é calculada só quando o filtro muda: marcar/desmarcar não faz a linha "sumir" debaixo do mouse
    let rowSet = [];
    const refilter = () => { rowSet = reqs.slice().sort(Store.state.blocos.length ? Store.byBloco : () => 0).filter(r => (f.outros || inScope.has(r.id) || orig.get(r.id).length || draft.get(r.id).length) && matches(r, f.q) && (f.show === 'all' || (f.show === 'in' ? draft.get(r.id).length : !draft.get(r.id).length))); };
    const visible = () => rowSet;
    refilter();
    const diff = () => {
      let enter = 0, leave = 0, changed = 0;
      reqs.forEach(r => {
        const o = orig.get(r.id), d = draft.get(r.id);
        if (same(o, d)) return;
        if (!o.length) enter++; else if (!d.length) leave++; else changed++;
      });
      return { enter, leave, changed, total: enter + leave + changed };
    };
    const setRow = (r, on) => draft.set(r.id, on ? r.sections.slice() : []);

    const m = UI.modal({
      title: 'Editar requisitos do projeto em lote',
      subtitle: `Marque o que entra e desmarque o que sai de <b>${esc(p.name)}</b>${p.ramos.length ? ` (ramo ${esc(ramoNames(p.ramos))}: mostrando os requisitos desse ramo e os gerais)` : ''}. Nada é salvo até você aplicar.`,
      size: 'modal-xl',
      body: `
        <div class="bm-toolbar">
          ${searchBox('bm-q', '', 'Filtrar por código, nome ou descrição…')}
          <div class="segmented" id="bm-show">
            <button data-show="all" class="active">Todos</button><button data-show="in">No projeto</button><button data-show="out">Fora do projeto</button>
          </div>
          ${p.ramos.length ? `<label class="toggle" title="Mostrar também requisitos que são só de outros ramos"><input type="checkbox" id="bm-outros"><span class="toggle-ui"></span>Outros ramos</label>` : ''}
          <div class="row gap-2">
            <button class="btn btn-sm" data-bm="all">${icon('check')}Marcar visíveis</button>
            <button class="btn btn-sm" data-bm="none">${icon('x')}Desmarcar visíveis</button>
            <button class="btn btn-sm btn-ghost" data-bm="reset" title="Voltar ao que está salvo">${icon('refresh')}Desfazer tudo</button>
          </div>
        </div>
        <div class="bm-tip subtle xs">Dica: clique na linha para marcar ou desmarcar o requisito inteiro, use <kbd>Shift</kbd> + clique para um intervalo e o cabeçalho de cada jornada para a coluna toda.</div>
        <div class="bm-scroll" id="bm-scroll"><table class="table bm-table" id="bm-table"></table></div>`,
      foot: `<div class="bm-summary" id="bm-sum"></div><span class="grow"></span>
        <button class="btn" data-bm="cancel">Cancelar</button>
        <button class="btn btn-primary" data-bm="apply">${icon('check')}Aplicar alterações</button>`,
      onMount(api) {
        const el = api.el, table = $('#bm-table', el), sum = $('#bm-sum', el), applyBtn = $('[data-bm=apply]', el);

        const paint = () => {
          const rows = visible();
          const colState = S.map(s => {
            const rs = rows.filter(r => r.sections.includes(s.id));
            const on = rs.filter(r => draft.get(r.id).includes(s.id)).length;
            return { n: rs.length, on };
          });
          table.innerHTML = `<thead><tr>
              <th class="bm-chk"></th><th>Código</th><th>Requisito</th>
              ${S.map((s, i) => `<th class="bm-col" style="--c:${s.color}"><button class="bm-colbtn" data-col="${s.id}" ${!colState[i].n ? 'disabled' : ''} title="Marcar/desmarcar ${esc(s.name)} em todos os visíveis">
                <span class="bm-box ${colState[i].n && colState[i].on === colState[i].n ? 'on' : colState[i].on ? 'part' : ''}"></span><span>${esc(s.name)}</span></button></th>`).join('')}
            </tr></thead>
            <tbody>${rows.length ? rows.map((r, idx) => {
              // Cabeçalho do bloco: marca/desmarca o bloco inteiro
              let head = '';
              if (Store.state.blocos.length && (idx === 0 || (rows[idx - 1].bloco || null) !== (r.bloco || null))) {
                const inB = rows.filter(x => (x.bloco || null) === (r.bloco || null));
                const full = inB.filter(x => draft.get(x.id).length === x.sections.length).length, any = inB.filter(x => draft.get(x.id).length).length;
                head = blocoHeaderRow(r.bloco, 3 + S.length, `${any} de ${UI.plural(inB.length, 'requisito', 'requisitos')} no projeto`, '',
                  `<button class="bm-box ${full === inB.length ? 'on' : any ? 'part' : ''}" data-bmblock="${r.bloco || '__sem'}" title="Marcar/desmarcar o bloco inteiro" aria-label="Marcar ou desmarcar o bloco ${esc(blocoName(r.bloco))}"></button>`);
              }
              const d = draft.get(r.id), o = orig.get(r.id);
              const st = !same(o, d) ? (!o.length ? 'enter' : !d.length ? 'leave' : 'chg') : '';
              const rowOn = d.length === r.sections.length ? 'on' : d.length ? 'part' : '';
              return head + `<tr class="bm-row ${st}" data-rid="${r.id}" data-idx="${idx}">
                <td class="bm-chk"><span class="bm-box ${rowOn}" role="checkbox" aria-checked="${rowOn === 'on' ? 'true' : rowOn ? 'mixed' : 'false'}"></span></td>
                <td class="mono subtle nowrap">${esc(r.code)}</td>
                <td class="bm-name"><span class="strong">${esc(r.name)}</span>${st ? `<span class="bm-tag ${st}">${st === 'enter' ? 'entra' : st === 'leave' ? 'sai' : 'jornadas'}</span>` : ''}</td>
                ${S.map(s => {
                  if (!r.sections.includes(s.id)) return '<td class="bm-cell na"><span>—</span></td>';
                  const on = d.includes(s.id), was = o.includes(s.id);
                  return `<td class="bm-cell" style="--c:${s.color}"><button class="bm-box ${on ? 'on' : ''} ${on !== was ? (on ? 'add' : 'rem') : ''}" data-cell="${s.id}" aria-pressed="${on}" title="${esc(s.name)}"></button></td>`;
                }).join('')}
              </tr>`;
            }).join('') : `<tr><td colspan="${3 + S.length}">${emptyState({ iconName: 'search', title: 'Nada encontrado', text: 'Ajuste o filtro.' })}</td></tr>`}</tbody>`;
          const d = diff();
          sum.innerHTML = d.total
            ? `<span class="bm-pill enter">+${d.enter} entram</span><span class="bm-pill leave">−${d.leave} saem</span>${d.changed ? `<span class="bm-pill chg">${d.changed} com jornadas alteradas</span>` : ''}`
            : '<span class="subtle small">Nenhuma alteração</span>';
          applyBtn.disabled = !d.total;
          api.dismissible = !d.total;
        };

        const confirmClose = async () => {
          if (!diff().total) return api.close();
          const ok = await UI.confirm({ title: 'Descartar alterações?', message: 'As alterações feitas nesta edição em lote ainda não foram aplicadas.', confirmText: 'Descartar', danger: true });
          if (ok) api.close();
        };
        // Intercepta o "X" do cabeçalho para não perder o rascunho sem querer
        el.addEventListener('click', e => { if (e.target.closest('.modal-head [data-close]')) { e.stopImmediatePropagation(); confirmClose(); } }, true);

        el.addEventListener('click', e => {
          const blk = e.target.closest('[data-bmblock]');
          if (blk) {
            const bid = blk.dataset.bmblock === '__sem' ? null : blk.dataset.bmblock;
            const inB = visible().filter(x => (x.bloco || null) === bid);
            const allFull = inB.every(x => draft.get(x.id).length === x.sections.length);
            inB.forEach(x => setRow(x, !allFull));
            paint(); return;
          }
          const t = e.target.closest('[data-cell],[data-col],[data-bm],[data-show],tr.bm-row');
          if (!t) return;
          if (t.dataset.cell) {
            const rid = t.closest('tr').dataset.rid, sid = t.dataset.cell, d = draft.get(rid);
            draft.set(rid, d.includes(sid) ? d.filter(x => x !== sid) : Store.sectionOrder([...d, sid]));
            lastIdx = +t.closest('tr').dataset.idx;
          } else if (t.dataset.col) {
            const sid = t.dataset.col, rows = visible().filter(r => r.sections.includes(sid));
            const allOn = rows.every(r => draft.get(r.id).includes(sid));
            rows.forEach(r => { const d = draft.get(r.id); draft.set(r.id, allOn ? d.filter(x => x !== sid) : Store.sectionOrder([...new Set([...d, sid])])); });
          } else if (t.dataset.show) {
            f.show = t.dataset.show; $$('[data-show]', el).forEach(b => b.classList.toggle('active', b === t)); lastIdx = null; refilter();
          } else if (t.dataset.bm === 'all' || t.dataset.bm === 'none') {
            visible().forEach(r => setRow(r, t.dataset.bm === 'all'));
          } else if (t.dataset.bm === 'reset') {
            orig.forEach((v, k) => draft.set(k, v.slice()));
          } else if (t.dataset.bm === 'cancel') { confirmClose(); return; }
          else if (t.dataset.bm === 'apply') {
            const changes = {}, undo = {};
            reqs.forEach(r => { if (!same(orig.get(r.id), draft.get(r.id))) { changes[r.id] = draft.get(r.id); undo[r.id] = orig.get(r.id); } });
            const d = diff();
            Store.applyAllocations(p.id, changes);
            api.dismissible = true; api.close();
            const parts = [d.enter && `${d.enter} ${d.enter === 1 ? 'entrou' : 'entraram'}`, d.leave && `${d.leave} ${d.leave === 1 ? 'saiu' : 'saíram'}`, d.changed && `${d.changed} com jornadas alteradas`].filter(Boolean);
            UI.toast(`Projeto atualizado: ${parts.join(', ')}`, 'success', {
              action: 'Desfazer', timeout: 7000, onAction: () => { Store.applyAllocations(p.id, undo); onDone && onDone(); },
            });
            onDone && onDone();
            return;
          } else if (t.matches('tr.bm-row')) {
            // clique na linha (ou na caixa da linha) = requisito inteiro; Shift = intervalo
            const rows = visible(), idx = +t.dataset.idx, r = rows[idx];
            const turnOn = draft.get(r.id).length !== r.sections.length;
            if (e.shiftKey && lastIdx !== null) {
              const [a, b] = [Math.min(lastIdx, idx), Math.max(lastIdx, idx)];
              rows.slice(a, b + 1).forEach(x => setRow(x, turnOn));
            } else setRow(r, turnOn);
            lastIdx = idx;
          }
          paint();
        });
        el.addEventListener('mousedown', e => { if (e.shiftKey && e.target.closest('tr.bm-row')) e.preventDefault(); });
        const outros = $('#bm-outros', el);
        if (outros) outros.addEventListener('change', () => { f.outros = outros.checked; lastIdx = null; refilter(); paint(); });
        const q = $('#bm-q', el);
        q.addEventListener('input', UI.debounce(() => { f.q = q.value; lastIdx = null; refilter(); paint(); }, 100));
        paint();
      },
    });
    return m;
  }

  /* ------------------------------------------------------------------ */
  /* Tela: Projetos                                                      */
  /* ------------------------------------------------------------------ */
  /* ----- Exemplo grande de Transporte (para apresentação) ----- */
  const transporteFaltando = () => !SeedTransporte.PROJECT_NAMES.every(n => Store.state.projects.some(p => UI.normalizeText(p.name) === UI.normalizeText(n)));
  async function loadTransporte({ fresh = false } = {}) {
    if (fresh) {
      const ok = await UI.confirm({
        title: 'Começar do zero com o exemplo de Transporte?',
        message: `Todos os projetos, requisitos, blocos e ramos ${Team.connected ? '<b>da pasta da equipe</b> ' : ''}serão apagados e trocados pelo exemplo. Exporte um backup antes se quiser guardar o que existe hoje.`,
        confirmText: 'Apagar e carregar o exemplo', danger: true,
      });
      if (!ok) return;
      Store.resetAll();
    } else if (Team.connected) {
      const ok = await UI.confirm({
        title: 'Carregar o exemplo na pasta da equipe?',
        message: 'Você está conectado à pasta da equipe: os 4 projetos de exemplo, com seus requisitos, blocos e ramos, vão aparecer para todos. Nada do que já existe é apagado.',
        confirmText: 'Carregar para a equipe',
      });
      if (!ok) return;
    }
    const res = SeedTransporte.run();
    if (!res.created.length) { UI.toast('O exemplo de Transporte já está carregado'); go('#/'); rerender(); return; }
    UI.toast(`${UI.plural(res.created.length, 'projeto', 'projetos')} de Transporte criado${res.created.length === 1 ? '' : 's'} · ${UI.plural(res.newReqs, 'requisito novo', 'requisitos novos')}`);
    if (location.hash === '#/' || location.hash === '') rerender(); else go('#/');
  }

  function ProjectsView() {
    const st = vs.projects;
    const { projects, requirements } = Store.state;
    const covs = projects.map(p => Store.coverage(p));
    const avg = covs.length ? covs.reduce((n, c) => n + c.pct, 0) / covs.length : 0;
    const allocatedAnywhere = new Set(projects.flatMap(p => p.allocations.map(a => a.reqId)));
    const orphans = requirements.filter(r => !allocatedAnywhere.has(r.id)).length;

    const stat = (ic, value, label, href, tone = '') => `
      <a class="card card-hover stat stat-link" href="${href}">
        <div class="stat-icon ${tone}">${icon(ic)}</div>
        <div><div class="stat-value">${value}</div><div class="stat-label">${label}</div></div></a>`;

    const html = `
      <div class="ds-page-head">
        <div><h1>Projetos</h1><p>Suas especificações e quanto cada uma cobre da biblioteca de requisitos.</p></div>
        <div class="row gap-2">
          ${projects.length ? `<button class="btn" data-act="xlsx-all" title="Planilha com todos os projetos, a alocação de cada um, a biblioteca e os produtos">${icon('grid')}Exportar Excel</button>` : ''}
          ${transporteFaltando() ? `<button class="btn" data-act="seed-tr" title="Cria 4 projetos completos de seguro de transporte (RC do transportador, avulsa, anual e internacional) para demonstração">${icon('sparkles')}Exemplo de Transporte</button>` : ''}
          <button class="btn btn-primary" data-act="new">${icon('plus')}Novo projeto</button>
        </div>
      </div>
      <div class="stats-grid stagger">
        ${stat('folder', projects.length, UI.plural(projects.length, 'projeto', 'projetos').replace(/^\d+ /, ''), '#/')}
        ${stat('list', requirements.length, 'requisitos na biblioteca', '#/requisitos')}
        ${stat('target', UI.pct(avg), 'cobertura média', '#/comparar', 'tone-success')}
        ${stat('gap', orphans, 'requisitos sem projeto', '#/requisitos?uso=sem', 'tone-warning')}
      </div>
      ${projects.length ? `
      <div class="toolbar">
        ${searchBox('p-q', st.q, 'Buscar projeto…')}
        <div class="segmented" role="tablist" aria-label="Ordenar">
          ${[['recent', 'Recentes'], ['name', 'Nome'], ['cov', 'Cobertura']].map(([k, l]) => `<button data-sort="${k}" class="${st.sort === k ? 'active' : ''}">${l}</button>`).join('')}
        </div>
      </div>` : ''}
      <div id="p-grid"></div>`;

    function grid(root) {
      const box = $('#p-grid', root);
      if (!projects.length) {
        box.innerHTML = `<div class="card">${emptyState({
          iconName: 'folder', title: 'Crie seu primeiro projeto',
          text: 'Um projeto representa uma especificação. Você aloca nele os requisitos da biblioteca e acompanha o que está faltando.',
          actions: `<button class="btn btn-primary" data-act="new">${icon('plus')}Novo projeto</button>` +
            (!requirements.length ? `<button class="btn" data-act="seed">${icon('sparkles')}Carregar dados de exemplo</button>` : '') + `<button class="btn" data-act="seed-tr">${icon('sparkles')}Exemplo de Transporte</button>`,
        })}</div>`;
        return;
      }
      let list = projects.map((p, i) => ({ p, c: covs[i] }));
      if (st.q) list = list.filter(x => UI.normalizeText(x.p.name + ' ' + x.p.description).includes(UI.normalizeText(st.q)));
      list.sort(st.sort === 'name' ? (a, b) => a.p.name.localeCompare(b.p.name, 'pt-BR')
        : st.sort === 'cov' ? (a, b) => b.c.pct - a.c.pct
          : (a, b) => b.p.updatedAt.localeCompare(a.p.updatedAt));
      if (!list.length) { box.innerHTML = `<div class="card">${emptyState({ iconName: 'search', title: 'Nenhum projeto encontrado', text: `Nada corresponde a “${esc(st.q)}”.` })}</div>`; return; }
      box.innerHTML = `<div class="project-grid stagger">${list.map(({ p, c }) => `
        <article class="card card-hover project-card" data-open="${p.id}" tabindex="0" aria-label="Abrir projeto ${esc(p.name)}">
          <div class="pc-top">
            <div class="grow"><h3 class="ellipsis" title="${esc(p.name)}">${esc(p.name)}</h3>
              <p class="pc-desc">${p.description ? esc(p.description) : '<span class="subtle">Sem descrição</span>'}</p>
              ${Store.state.ramos.length ? `<div class="mt-2">${UI.ramoBadges(p.ramos, 'Todos os ramos')}</div>` : ''}</div>
            <button class="btn btn-ghost btn-icon btn-sm" data-menu="${p.id}" aria-label="Ações do projeto">${icon('more')}</button>
          </div>
          <div class="pc-mid">
            ${UI.ring(c.pct, { size: 62, stroke: 6 })}
            <div><div class="strong">${c.allocated} <span class="subtle">de ${c.total}</span></div>
              <div class="small muted">requisitos alocados</div>
              ${c.missing ? `<span class="badge badge-warning mt-2">${c.missing} em gap</span>` : c.total ? `<span class="badge badge-success mt-2">${icon('check')} Completo</span>` : ''}</div>
          </div>
          ${(() => { const d = Store.devSummary(p); return d.total ? `<div class="pc-dev" aria-label="Desenvolvimento">
            <span class="dev-badge dev-dev" data-tip="Requisitos alocados que não existem no sistema core">${icon('code')}${d.dev} a desenvolver</span>
            <span class="dev-badge dev-core" data-tip="Requisitos alocados que já existem no sistema core">${icon('database')}${d.core} no core</span>
            ${d.ni ? `<span class="dev-badge dev-ni" data-tip="Requisitos alocados sem essa informação">${icon('help')}${d.ni} a avaliar</span>` : ''}</div>` : ''; })()}
          <div class="pc-sections" aria-label="Cobertura por jornada">
            ${c.bySection.map(s => `<div class="pc-sec" data-tip="${esc(s.section.name)}: ${s.done}/${s.total}">
              <div class="pc-bar"><span style="--c:${s.section.color};height:${s.total ? Math.max(4, s.pct * 100) : 0}%"></span></div>
              <span class="pc-lbl">${esc(s.section.name.slice(0, 3))}</span></div>`).join('')}
          </div>
          <div class="pc-foot">${icon('clock')}Atualizado ${UI.relative(p.updatedAt)}</div>
        </article>`).join('')}
        <button class="card new-card" data-act="new">${icon('plus')}<span>Novo projeto</span></button>
      </div>`;
    }

    return {
      title: 'Projetos', crumbs: [{ label: 'Projetos' }],
      html,
      mount(root) {
        grid(root);
        root.addEventListener('click', e => {
          const t = e.target.closest('[data-act],[data-menu],[data-open],[data-sort]');
          if (!t) return;
          if (t.dataset.menu) { e.stopPropagation(); projectMenu(t, Store.getProject(t.dataset.menu)); return; }
          if (t.dataset.sort) { st.sort = t.dataset.sort; $$('[data-sort]', root).forEach(b => b.classList.toggle('active', b === t)); grid(root); return; }
          if (t.dataset.open) { go('#/projeto/' + t.dataset.open); return; }
          if (t.dataset.act === 'new') projectModal(null);
          if (t.dataset.act === 'seed') { Store.seed(); UI.toast('Dados de exemplo carregados'); rerender(); }
          else if (t.dataset.act === 'seed-tr') loadTransporte();
          else if (t.dataset.act === 'xlsx-all') exportExcel();
        });
        root.addEventListener('keydown', e => { const c = e.target.closest('[data-open]'); if (c && e.key === 'Enter') go('#/projeto/' + c.dataset.open); });
        const q = $('#p-q', root);
        q && q.addEventListener('input', UI.debounce(() => { st.q = q.value; grid(root); }, 120));
      },
      onNew: () => projectModal(null),
    };
  }

  /* ------------------------------------------------------------------ */
  /* Tela: Projeto (alocação + gap)                                     */
  /* ------------------------------------------------------------------ */
  function ProjectView(id) {
    const p = Store.getProject(id);
    if (!p) return NotFound('Projeto não encontrado', 'Ele pode ter sido excluído.');
    const st = vs.proj[id] = vs.proj[id] || { tab: 'gap', section: '', bloco: '', core: '', q: '', sel: new Set(), view: 'list', showGap: true, collapsed: new Set(), openBlocks: new Set(), group: true };
    const hasBlocos = () => Store.state.blocos.length > 0;
    st.bloco = cleanBlocos(st.bloco); st.section = cleanSecs(st.section);
    if (!Store.state.requirements.length) st.tab = 'all';
    if (st.core === undefined) st.core = '';
    if (st.rstatus === undefined) st.rstatus = '';
    if (st.cot === undefined) st.cot = '';
    if (st.prio === undefined) st.prio = '';
    st.prio = fv(st.prio).filter(k => k === '__none' || Store.getPrioridade(p, k)).join(',');

    const html = `
      <div class="ds-page-head">
        <div class="grow" style="min-width:min(380px, 100%)">
          <div class="eyebrow">${icon('folder')}Projeto</div>
          <h1 class="ellipsis">${esc(p.name)}</h1>
          <p>${p.description ? esc(p.description) : '<span class="subtle">Sem descrição</span>'}</p>
          <div class="proj-ramo mt-2">${UI.ramoBadges(p.ramos, 'Todos os ramos')}
            <span class="subtle xs">${p.ramos.length ? `Gap e cobertura consideram requisitos de ${esc(ramoNames(p.ramos))} e os gerais.` : 'Sem ramo definido: considera a biblioteca toda.'}</span>
            <button class="btn btn-ghost btn-sm" data-act="edit">${icon('tag')}${p.ramos.length ? 'Alterar ramo' : 'Definir ramo'}</button></div>
          <div id="pj-prods"></div>
        </div>
        <div class="row gap-2 row-wrap pj-actions">
          <a class="btn btn-primary" href="#/projeto/${p.id}/reuniao" title="Lista para conduzir a reunião com negócio e TI: pauta, status e comentários">${icon('users')}Reunião</a>
          <a class="btn" href="#/projeto/${p.id}/prioridades" title="Crie as prioridades do projeto (Prioridade 1, 2, 3… ou o nome que quiser) e distribua os requisitos">${icon('flag')}Prioridades</a>
          <a class="btn" href="#/projeto/${p.id}/dependencias" title="Diga quais requisitos dependem de outros para serem desenvolvidos">${icon('dep')}Dependências</a>
          <button class="btn" data-act="batch">${icon('layers')}Editar em lote</button>
          <a class="btn" href="#/projeto/${p.id}/especificacao" title="Documento para enviar à TI, organizado por bloco">${icon('file')}Especificação</a>
          <a class="btn" href="#/projeto/${p.id}/status" title="Status executivo em 3 slides: painel na tela, PowerPoint e PDF">${icon('chart')}Status executivo</a>
          <a class="btn" href="#/projeto/${p.id}/contratacao" title="Apresentação em 3 slides para pedir à liderança a contratação do que falta: números, impactos e decisão">${icon('flag')}Contratação</a>
          <button class="btn" data-act="xlsx" title="Planilha com resumo, requisitos, alocação por jornada, mapa de blocos, pendências, produtos e descrições — com cores e filtros">${icon('grid')}Excel</button>
          <button class="btn" data-act="edit">${icon('edit')}Editar</button>
          <button class="btn btn-icon" data-act="menu" aria-label="Mais ações" title="Comparar, duplicar, exportar e mais">${icon('more')}</button>
        </div>
      </div>
      <div id="pj-summary"></div>
      <div id="pj-dev" class="mt-4"></div>
      <div id="pj-status" class="mt-4"></div>
      <div class="view-bar mt-6">
        <div class="segmented" role="tablist" aria-label="Modo de visualização">
          <button data-view="list" class="${st.view === 'list' ? 'active' : ''}" role="tab">${icon('list')}Lista</button>
          <button data-view="tree" class="${st.view === 'tree' ? 'active' : ''}" role="tab">${icon('tree')}Árvore</button>
          <button data-view="blocks" class="${st.view === 'blocks' ? 'active' : ''}" role="tab">${icon('grid')}Blocos</button>
        </div>
        <span class="subtle small" id="pj-view-hint"></span>
      </div>
      <div id="pj-tree" class="mt-4"></div>
      <div id="pj-matrix" class="mt-4"></div>
      <div class="card mt-4" id="pj-listcard">
        <div class="tabs" id="pj-tabs" role="tablist" style="padding:0 var(--sp-4)"></div>
        <div class="filters">
          <div class="filters-top">${searchBox('pj-q', st.q, 'Buscar por código, nome ou descrição…')}<span id="pj-group"></span>
            <button class="btn btn-sm btn-primary" data-act="new-req" title="Cadastra um requisito novo na biblioteca e já aloca neste projeto">${icon('plus')}Novo requisito</button></div>
          ${fpanel('proj-list', '<div id="pj-fstatus"></div><div id="pj-fprio"></div><div id="pj-fsec"></div><div id="pj-fbloco"></div><div id="pj-fcore"></div><div id="pj-fcot"></div>')}
        </div>
        <div id="pj-bulk"></div>
        <div id="pj-list"></div>
      </div>`;

    // Escopo: requisitos do ramo do projeto (e gerais) + os já alocados que são de outro ramo
    const scopeIds = () => new Set(Store.scopeOf(p).map(r => r.id));
    const relevant = () => { const sc = scopeIds(); return Store.state.requirements.filter(r => sc.has(r.id) || Store.allocOf(p, r.id)); };

    const prioKey = r => Store.prioridadeOf(p, r.id)?.id || '__none';
    function rowsFor(tab) {
      const sc = scopeIds();
      const reqs = relevant().filter(r => fany(st.section, r.sections) && blocoFilterOk(r, st.bloco) && fok(st.core, devKey(r.core)) && fok(st.rstatus, Store.statusOf(p, r.id)) && cotFilterOk(r, st.cot) && fok(st.prio, prioKey(r)) && matches(r, st.q));
      const isIn = r => { const a = Store.allocOf(p, r.id); return a && fany(st.section, a.sections); };
      // Backlog: continua alocado (não é gap), mas sai da lista de alocados — fica para uma segunda fase
      if (tab === 'alloc') return reqs.filter(r => isIn(r) && !Store.isBacklog(p, r.id));
      if (tab === 'backlog') return reqs.filter(r => isIn(r) && Store.isBacklog(p, r.id));
      if (tab === 'gap') return reqs.filter(r => !isIn(r) && sc.has(r.id));
      return reqs;
    }

    function paintSummary(root) {
      const c = Store.coverage(p);
      $('#pj-summary', root).innerHTML = `
        <div class="card proj-summary">
          <div class="ps-main">
            ${UI.ring(c.pct, { size: 104, stroke: 10 })}
            <div>
              <div class="ps-big">${c.allocated}<span> / ${c.total}</span></div>
              <div class="muted">${p.ramos.length ? `requisitos de ${esc(ramoNames(p.ramos))} e gerais alocados` : 'requisitos da biblioteca alocados'}</div>
              <div class="row gap-2 mt-4 row-wrap">
                <span class="badge badge-success">${icon('check')}${c.allocated} alocados</span>
                <span class="badge badge-warning">${icon('gap')}${c.missing} em gap</span>
                <span class="badge" data-tip="Pares requisito × jornada cobertos">${c.pairsDone}/${c.pairsTotal} itens por jornada</span>
                ${hasBlocos() ? (() => { const bm = Store.blockMatrix(p); return `<button class="badge badge-bloco-sum" data-view="blocks" data-tip="Ver o mapa de blocos">${icon('box')}${bm.complete}/${bm.blocks} blocos completos</button>`; })() : ''}
                ${c.outOfScope ? `<span class="badge badge-info" data-tip="Alocados, mas de outro ramo: não entram na cobertura">${icon('tag')}${c.outOfScope} de outro ramo</span>` : ''}
              </div>
            </div>
          </div>
          <div class="ps-sections">
            <div class="ps-hint">${icon('filter')}${st.section ? `Filtrando por <b>${esc(joinE(secNamesOf(st.section)))}</b> — clique de novo para tirar` : 'Clique numa ou mais jornadas para filtrar a lista'}</div>
            ${c.bySection.map(s => `
              <button class="ps-sec ${fhas(st.section, s.section.id) ? 'active' : ''}" data-sec="${s.section.id}" style="--c:${s.section.color}" ${!s.total ? 'disabled' : ''}
                title="${fhas(st.section, s.section.id) ? 'Remover filtro' : 'Filtrar a lista por ' + esc(s.section.name)}" aria-pressed="${fhas(st.section, s.section.id)}">
                <div class="row" style="justify-content:space-between"><span class="ps-name"><span class="dot"></span>${esc(s.section.name)}</span>
                <span class="ps-count">${s.done}<span>/${s.total}</span>${icon(fhas(st.section, s.section.id) ? 'x' : 'filter', 'ps-fic')}</span></div>
                <div class="progress"><span style="width:${s.pct * 100}%"></span></div>
              </button>`).join('')}
          </div>
        </div>`;
    }

    /* Painel “Desenvolvimento”: dos requisitos alocados, o que já existe no core e no cotador e o que precisa ser feito */
    function paintDev(root) {
      const box = $('#pj-dev', root); if (!box) return;
      const d = Store.devSummary(p);
      if (!d.total) { box.innerHTML = ''; return; }
      const todos = d.reqs.core.concat(d.reqs.dev, d.reqs.ni);
      const cot = { sim: todos.filter(r => r.cotador === true).length, nao: todos.filter(r => r.cotador === false).length };
      cot.ni = d.total - cot.sim - cot.nao;
      const pc = n => Math.round(n / d.total * 100);
      const tile = k => { const n = k === 'sim' ? d.core : k === 'nao' ? d.dev : d.ni, x = DEV[k], on = fhas(st.core, k);
        return `<button class="dev-tile ${x.cls} ${on ? 'active' : ''}" data-pcore="${k}" aria-pressed="${on}" title="${on ? 'Remover filtro' : 'Ver na lista: ' + x.label}">
          <span class="dev-ic">${icon(x.icon)}</span>
          <span class="dev-num">${n}<small>${pc(n)}%</small></span>
          <span class="dev-lbl">${x.label}</span>
          <span class="dev-sub">${k === 'nao' ? 'não existe no sistema core' : k === 'sim' ? 'já atendido, sem desenvolvimento' : 'falta dizer se existe no core'}</span></button>`; };
      const tileCot = k => { const n = cot[k], on = fhas(st.cot, k), lbl = k === 'nao' ? 'A desenvolver (cotador)' : 'Existe no cotador';
        return `<button class="dev-tile ${k === 'nao' ? 'dev-dev' : 'dev-core'} ${on ? 'active' : ''}" data-pcot="${k}" aria-pressed="${on}" title="${on ? 'Remover filtro' : 'Ver na lista: ' + lbl}">
          <span class="dev-ic">${icon(k === 'nao' ? 'code' : 'grid')}</span>
          <span class="dev-num">${n}<small>${pc(n)}%</small></span>
          <span class="dev-lbl">${lbl}</span>
          <span class="dev-sub">${k === 'nao' ? 'não existe no cotador' : 'já atendido no cotador'}</span></button>`; };
      const bar = (rot, dev, ok, ni) => `<div class="dev-barrow"><span class="dev-barlbl">${rot}</span><div class="dev-bar" role="img" aria-label="${rot}: ${dev} a desenvolver, ${ok} já existem, ${ni} não avaliados">
          ${dev ? `<span class="dev-dev" style="flex:${dev}"></span>` : ''}${ok ? `<span class="dev-core" style="flex:${ok}"></span>` : ''}${ni ? `<span class="dev-ni" style="flex:${ni}"></span>` : ''}</div></div>`;
      const filtro = st.core || st.cot;
      box.innerHTML = `<div class="card dev-card">
        <div class="dev-head"><div><h3>${icon('code')}Desenvolvimento</h3>
          <p class="subtle small">Dos <b>${UI.plural(d.total, 'requisito alocado', 'requisitos alocados')}</b> neste projeto, o que precisa ser desenvolvido e o que já existe no sistema core e no cotador.</p></div>
          ${filtro ? `<button class="btn btn-sm btn-ghost" data-pcore="__clear">${icon('x')}Limpar filtro</button>` : '<span class="subtle xs">Clique num indicador para filtrar a lista</span>'}</div>
        <div class="dev-bars">${bar('Core', d.dev, d.core, d.ni)}${bar('Cotador', cot.nao, cot.sim, cot.ni)}</div>
        <div class="dev-tiles dev-tiles-5">${tile('nao')}${tile('sim')}${tile('ni')}<span class="dev-sep" aria-hidden="true"></span>${tileCot('nao')}${tileCot('sim')}</div>
        ${d.ni ? `<div class="dev-alert">${icon('alert')}<span><b>${UI.plural(d.ni, 'requisito ainda não avaliado', 'requisitos ainda não avaliados')}.</b> Marque se existem no sistema core para fechar o que vai ser desenvolvido — dá para mudar direto na lista, na coluna <i>Sistema core</i>.</span>
          <button class="btn btn-sm" data-pcore="ni" data-pcore-only>${icon('filter')}Ver não avaliados</button></div>` : ''}
      </div>`;
    }

    /* Painel “Requisitos por status”: dos alocados (fora o backlog), onde focar a escrita */
    function paintStatus(root) {
      const box = $('#pj-status', root); if (!box) return;
      const ss = Store.statusSummary(p);
      if (!ss.total && !ss.backlog) { box.innerHTML = ''; return; }
      const pc = n => ss.total ? Math.round(n / ss.total * 100) : 0;
      const sub = { definicao: 'ainda sendo escrito', aprovacao: 'aguardando aprovação', revisao: 'TI pediu ajustes', completo: 'pronto para uso' };
      box.innerHTML = `<div class="card dev-card st-card">
        <div class="dev-head"><div><h3>${icon('check')}Requisitos por status</h3>
          <p class="subtle small">${ss.total ? `Dos <b>${UI.plural(ss.total, 'requisito alocado', 'requisitos alocados')}</b>, <b>${ss.pending}</b> ainda ${ss.pending === 1 ? 'tem' : 'têm'} pendência — é onde focar a escrita.` : 'Nenhum requisito alocado fora do backlog.'}</p></div>
          <div class="row gap-2">${st.rstatus ? `<button class="btn btn-sm btn-ghost" data-pstatus="__clear">${icon('x')}Limpar filtro</button>` : '<span class="subtle xs">Clique num status para filtrar a lista</span>'}
            <a class="btn btn-sm" href="#/projeto/${p.id}/reuniao">${icon('users')}Abrir modo reunião</a></div></div>
        ${ss.total ? `<div class="dev-bar" role="img" aria-label="${Store.REQ_STATUS.map(x => ss.by[x.id].length + ' ' + x.name).join(', ')}">
          ${Store.REQ_STATUS.map(x => ss.by[x.id].length ? `<span style="flex:${ss.by[x.id].length};background:${x.color}"></span>` : '').join('')}</div>` : ''}
        <div class="dev-tiles st-tiles">${Store.REQ_STATUS.map(x => { const n = ss.by[x.id].length, on = fhas(st.rstatus, x.id);
          return `<button class="dev-tile st-tile ${on ? 'active' : ''}" style="--c:${x.color}" data-pstatus="${x.id}" aria-pressed="${on}" title="${on ? 'Remover filtro' : 'Ver na lista: ' + esc(x.name)}" ${!n ? 'disabled' : ''}>
            <span class="dev-ic">${icon(STATUS_IC[x.id])}</span><span class="dev-num">${n}<small>${pc(n)}%</small></span>
            <span class="dev-lbl">${esc(x.name)}</span><span class="dev-sub">${sub[x.id]}</span></button>`; }).join('')}
          <button class="dev-tile st-tile is-backlog ${st.tab === 'backlog' ? 'active' : ''}" data-tab="backlog" title="Ver o backlog do projeto" ${!ss.backlog ? 'disabled' : ''}>
            <span class="dev-ic">${icon('archive')}</span><span class="dev-num">${ss.backlog}</span>
            <span class="dev-lbl">Backlog</span><span class="dev-sub">fica para um segundo momento</span></button></div>
      </div>`;
    }

    // Barra de jornada da lista: contagem por jornada dentro da aba atual
    function paintSecBar(root) {
      const box = $('#pj-fsec', root); if (!box) return;
      const keep = st.section;
      const count = sid => { st.section = sid; const n = rowsFor(st.tab).length; st.section = keep; return n; };
      box.innerHTML = filterBar({ key: 'psec', label: 'Jornada', total: count(''), options: sectionOptions(count), value: st.section, hint: 'ou clique numa jornada no resumo acima' });
      const bb = $('#pj-fbloco', root), gb = $('#pj-group', root);
      if (hasBlocos()) {
        const keepB = st.bloco;
        const countB = bid => { st.bloco = bid; const n = rowsFor(st.tab).length; st.bloco = keepB; return n; };
        bb.innerHTML = filterBar({ key: 'pbloco', label: 'Bloco', iconName: 'box', all: 'Todos', total: countB(''), options: blocoOptions(countB), value: st.bloco });
        gb.innerHTML = `<label class="toggle"><input type="checkbox" data-pgroup ${st.group ? 'checked' : ''}><span class="toggle-ui"></span>Agrupar por bloco</label>`;
      } else { bb.innerHTML = ''; gb.innerHTML = ''; }
      const sb = $('#pj-fstatus', root);
      if (sb) { const keepS = st.rstatus; const countS = k => { st.rstatus = k; const n = rowsFor(st.tab).length; st.rstatus = keepS; return n; };
        sb.innerHTML = filterBar({ key: 'pstatus', label: 'Status', iconName: 'check', all: 'Todos', total: countS(''), value: st.rstatus,
          options: Store.REQ_STATUS.map(x => ({ id: x.id, name: x.name, color: x.color, count: countS(x.id) })) }); }
      const pb = $('#pj-fprio', root), prios = Store.prioridadesOf(p);
      if (pb) { const keepP = st.prio; const countP = k => { st.prio = k; const n = rowsFor(st.tab).length; st.prio = keepP; return n; };
        pb.innerHTML = prios.length ? filterBar({ key: 'pprio', label: 'Prioridade', iconName: 'flag', all: 'Todas', total: countP(''), value: st.prio,
          options: prios.map(x => ({ id: x.id, name: x.name, color: x.color, count: countP(x.id) })).concat([{ id: '__none', name: 'Sem prioridade', count: countP('__none') }]) }) : ''; }
      const cb = $('#pj-fcore', root);
      if (cb) { const keepC = st.core; const countC = k => { st.core = k; const n = rowsFor(st.tab).length; st.core = keepC; return n; };
        cb.innerHTML = filterBar({ key: 'pcore', label: 'Core', iconName: 'code', all: 'Todos', total: countC(''), value: st.core,
          options: ['nao', 'sim', 'ni'].map(k => ({ id: k, name: DEV[k].label, count: countC(k), cls: 'is-dev ' + DEV[k].cls })) }); }
      const tb = $('#pj-fcot', root);
      if (tb) { const keepT = st.cot; const countT = k => { st.cot = k; const n = rowsFor(st.tab).length; st.cot = keepT; return n; };
        tb.innerHTML = filterBar({ key: 'pcot', label: 'Cotador', iconName: 'grid', all: 'Todos', total: countT(''), value: st.cot,
          options: [['nao', 'A desenvolver (cotador)', 'dev-dev'], ['sim', 'No cotador', 'dev-core'], ['ni', 'Não avaliado', 'dev-ni']].map(([k, n, c]) => ({ id: k, name: n, count: countT(k), cls: 'is-dev ' + c })) }); }
    }

    function paintTabs(root) {
      paintSecBar(root);
      const n = t => rowsFor(t).length;
      $('#pj-tabs', root).innerHTML = [['gap', 'Gap · não alocados', 'gap'], ['alloc', 'Alocados', 'check'], ['backlog', 'Backlog', 'archive'], ['all', 'Todos', 'list']]
        .map(([k, l, ic]) => `<button class="tab ${st.tab === k ? 'active' : ''}" data-tab="${k}" role="tab">${icon(ic)}${l}<span class="count">${n(k)}</span></button>`).join('');
      $$('.tab svg', root).forEach(s => { s.style.width = '15px'; s.style.height = '15px'; });
    }

    function paintList(root) {
      const rows = rowsFor(st.tab);
      st.sel.forEach(rid => { if (!rows.find(r => r.id === rid)) st.sel.delete(rid); });
      const box = $('#pj-list', root);
      if (!Store.state.requirements.length) {
        box.innerHTML = emptyState({ iconName: 'list', title: 'A biblioteca está vazia', text: 'Cadastre requisitos na biblioteca para alocá-los neste projeto.', actions: `<a class="btn btn-primary" href="#/requisito/novo">${icon('plus')}Novo requisito</a>` });
        paintBulk(root); return;
      }
      if (!rows.length) {
        const msg = st.q ? ['search', 'Nada encontrado', `Nenhum requisito corresponde a “${esc(st.q)}”.`]
          : st.tab === 'gap' ? ['check', 'Nenhum gap aqui 🎉', st.section ? `Todos os requisitos de ${esc(joinE(secNamesOf(st.section)))} estão alocados neste projeto.` : 'Todos os requisitos da biblioteca estão alocados neste projeto.']
          : st.tab === 'backlog' ? ['archive', 'Backlog vazio', 'Requisitos movidos para o backlog continuam no projeto (não viram gap), mas ficam para um segundo momento. Use o botão “Backlog” na linha do requisito alocado.']
            : ['layers', 'Nenhum requisito alocado', 'Vá até a aba “Gap” e aloque os requisitos que fazem parte desta especificação.'];
        box.innerHTML = emptyState({ iconName: msg[0], title: msg[1], text: msg[2] });
        paintBulk(root); return;
      }
      const grouped = hasBlocos() && st.group;
      if (grouped) rows.sort(Store.byBloco);
      const allSel = rows.every(r => st.sel.has(r.id));
      // Cabeçalho do bloco: seleciona o bloco inteiro (para alocar/remover em lote) e mostra o progresso
      const groupHead = (r, i) => {
        if (!grouped || (i > 0 && (rows[i - 1].bloco || null) === (r.bloco || null))) return '';
        const inB = rows.filter(x => (x.bloco || null) === (r.bloco || null));
        const al = inB.filter(x => Store.allocOf(p, x.id)).length, selAll = inB.every(x => st.sel.has(x.id));
        return blocoHeaderRow(r.bloco, 10, `${al} de ${inB.length} ${inB.length === 1 ? 'alocado' : 'alocados'}`,
          prodButton(p, r.bloco || '__sem', { compact: true }) + `<div class="progress grp-bar"><span style="width:${inB.length ? al / inB.length * 100 : 0}%"></span></div>`,
          `<input type="checkbox" class="cb" data-selblock="${r.bloco || '__sem'}" ${selAll ? 'checked' : ''} aria-label="Selecionar o bloco ${esc(blocoName(r.bloco))}" title="Selecionar o bloco inteiro">`);
      };
      box.innerHTML = `<div class="table-wrap"><table class="table alloc-table">
        <thead><tr>
          <th class="w-check"><input type="checkbox" class="cb" data-all ${allSel ? 'checked' : ''} aria-label="Selecionar todos"></th>
          <th>Código</th><th>Requisito</th><th>Jornadas neste projeto <span class="th-hint" data-tip="Clique para ligar/desligar a jornada">${icon('info')}</span></th><th>Alocação</th><th>Status <span class="th-hint" data-tip="Status do requisito neste projeto (cada projeto valida o requisito). Clique para alterar">${icon('info')}</span></th><th>Prioridade <span class="th-hint" data-tip="Prioridade do requisito neste projeto. Clique para alterar — a lista de prioridades é criada no próprio projeto">${icon('info')}</span></th><th>Sistema core <span class="th-hint" data-tip="Existe no sistema core? Clique para alterar">${icon('info')}</span></th><th>Cotador <span class="th-hint" data-tip="Existe no cotador? Clique para alterar">${icon('info')}</span></th><th></th>
        </tr></thead>
        <tbody>${rows.map((r, ri) => {
          const a = Store.allocOf(p, r.id);
          const al = a ? a.sections : [];
          const fora = !Store.appliesTo(r, p.ramos);
          const status = fora ? `<span class="badge badge-info" data-tip="O requisito é de ${esc(ramoNames(r.ramos))}; o projeto é de ${esc(ramoNames(p.ramos))}">${icon('tag')}Outro ramo</span>`
            : !a ? '<span class="badge">Não alocado</span>' : a.backlog ? `<span class="badge badge-backlog" data-tip="Continua no projeto, mas fica para um segundo momento">${icon('archive')}Backlog</span>` : al.length === r.sections.length ? '<span class="badge badge-success" data-tip="Alocado em todas as jornadas do requisito">No projeto</span>' : `<span class="badge badge-info" data-tip="${al.length} de ${r.sections.length} jornadas">Parcial</span>`;
          return groupHead(r, ri) + `<tr data-id="${r.id}" class="${st.sel.has(r.id) ? 'selected' : ''} ${a && a.backlog ? 'is-backlog' : ''}">
            <td class="w-check"><input type="checkbox" class="cb" data-sel="${r.id}" ${st.sel.has(r.id) ? 'checked' : ''} aria-label="Selecionar ${esc(r.code)}"></td>
            <td class="mono subtle nowrap">${esc(r.code)}</td>
            <td class="req-cell"><a href="#/requisito/${r.id}" class="strong req-link">${esc(r.name)}</a>${(() => { const off = a ? Store.produtosRetirados(p, r) : []; return off.length ? ` <span class="rp-flag" data-tip="Produto retirado só deste requisito: ${esc(off.map(x => [x.code, x.name].filter(Boolean).join(' – ')).join(', '))}">${icon('tag')}−${off.length}</span>` : ''; })()}${a ? depFlags(p, r.id) : ''}${hasBlocos() && !grouped ? ` <span class="req-ramos">${UI.blocoBadge(r.bloco)}</span>` : ''}${r.description ? `<div class="desc-snip">${esc(snippet(r.description, 110))}</div>` : ''}</td>
            <td class="sec-cell"><div class="row row-wrap gap-1">${r.sections.map(sid => { const s = Store.SECTION_MAP[sid]; const on = al.includes(sid);
              return `<button class="chip chip-sm ${on ? 'on' : ''}" style="--c:${s.color}" data-toggle="${sid}" aria-pressed="${on}" title="${on ? 'Remover' : 'Alocar'} em ${esc(s.name)}"><span class="dot"></span>${esc(s.name)}${icon('check', 'check')}</button>`; }).join('')}</div></td>
            <td>${status}</td>
            <td class="nowrap">${a ? statusBadge(Store.statusOf(p, r.id), { button: true, id: r.id, pid: p.id, short: true }) : '<span class="subtle xs" data-tip="O status é dado quando o requisito é alocado no projeto">—</span>'}</td>
            <td class="nowrap">${a ? prioBadge(p, r.id, { button: true }) : '<span class="subtle xs" data-tip="A prioridade é dada quando o requisito é alocado no projeto">—</span>'}</td>
            <td class="nowrap">${devBadge(r.core, { button: true, id: r.id, short: true })}</td>
            <td class="cot-cell">${cotButton(r.cotador, r.id)}</td>
            <td class="nowrap" style="text-align:right">${a
              ? `<button class="btn btn-sm btn-ghost btn-icon" data-backlog="${a.backlog ? 'off' : 'on'}" data-tip="${a.backlog ? 'Tirar do backlog (voltar para o escopo atual)' : 'Mover para o backlog (segundo momento)'}" aria-label="${a.backlog ? 'Tirar do backlog' : 'Mover para o backlog'}">${icon(a.backlog ? 'arrowLeft' : 'archive')}</button>
                <button class="btn btn-sm btn-ghost btn-icon" data-unalloc data-tip="Remover do projeto" aria-label="Remover do projeto">${icon('unlink')}</button>`
              : `<button class="btn btn-sm btn-soft" data-alloc title="Alocar em todas as jornadas">${icon('plus')}Alocar</button>`}</td>
          </tr>`; }).join('')}</tbody></table></div>`;
      paintBulk(root);
    }

    function paintBulk(root) {
      const n = st.sel.size, box = $('#pj-bulk', root);
      box.innerHTML = n ? `<div class="bulk-bar">
        <span class="strong">${UI.plural(n, 'selecionado', 'selecionados')}</span>
        <button class="btn btn-sm btn-primary" data-bulk="alloc">${icon('link')}Alocar ${st.section ? 'em ' + esc(joinE(secNamesOf(st.section))) : 'em todas as jornadas'}</button>
        <button class="btn btn-sm" data-bulk="prio" title="Só os já alocados recebem prioridade">${icon('flag')}Definir prioridade</button>
        ${st.tab === 'backlog' ? `<button class="btn btn-sm" data-bulk="unbacklog">${icon('arrowLeft')}Tirar do backlog</button>` : `<button class="btn btn-sm" data-bulk="backlog" title="Só os já alocados vão para o backlog">${icon('archive')}Mover para backlog</button>`}
        <button class="btn btn-sm" data-bulk="unalloc">${icon('unlink')}Remover do projeto</button>
        <button class="btn btn-sm btn-ghost" data-bulk="clear">Limpar seleção</button></div>` : '';
    }

    /* ----- Visão em ramos: projeto → jornadas → requisitos ----- */
    function paintTree(root) {
      const box = $('#pj-tree', root);
      const reqs = relevant();
      const scTree = scopeIds();
      if (!reqs.length) {
        box.innerHTML = `<div class="card">${emptyState({ iconName: 'tree', title: 'A biblioteca está vazia', text: 'Cadastre requisitos para vê-los distribuídos pelas jornadas deste projeto.', actions: `<a class="btn btn-primary" href="#/requisito/novo">${icon('plus')}Novo requisito</a>` })}</div>`;
        return;
      }
      const c = Store.coverage(p);
      const secs = S.filter(s => fok(st.section, s.id));
      const q = st.q;
      const allocIn = (r, sid) => { const a = Store.allocOf(p, r.id); return !!a && a.sections.includes(sid); };

      // Blocos dentro de cada jornada: fechados por padrão (visão macro); a busca abre os que têm resultado
      const blockKey = (sid, bid) => sid + '|' + (bid || '__sem');
      const blockCard = (sid, bid, all, shown) => {
        const done = all.filter(r => allocIn(r, sid)).length, total = all.length, missing = total - done;
        const hasMatch = q && shown.some(([r]) => matches(r, q));
        const open = st.openBlocks.has(blockKey(sid, bid)) || hasMatch;
        return `<div class="tn-bloco ${open ? 'open' : ''} ${!missing ? 'complete' : ''} ${q && !hasMatch ? 'dim' : ''}" style="--b:${blocoColor(bid)}">
          <button class="tnb-head" data-tblock="${blockKey(sid, bid)}" aria-expanded="${open}" title="${open ? 'Fechar' : 'Abrir'} o bloco ${esc(blocoName(bid))}">
            <span class="tnb-top"><span class="tnb-name">${icon('box')}<span>${esc(blocoName(bid))}</span></span>${icon('chevronDown', 'tnb-chev')}</span>
            <span class="tnb-meta"><span class="tnb-num"><b>${done}</b>/${total}</span>${missing ? `<span class="tnb-gap">faltam ${missing}</span>` : `<span class="tnb-ok">${icon('check')}completo</span>`}</span>
            <span class="progress tnb-bar"><span style="width:${total ? done / total * 100 : 0}%"></span></span>
          </button>
          ${open ? `<div class="tnb-body">${shown.length ? shown.map(([r, on]) => reqBox(r, sid, on)).join('') : `<div class="tg-empty">${missing ? `${UI.plural(missing, 'requisito', 'requisitos')} em gap — ative “Mostrar gap”` : 'Nada a mostrar'}</div>`}</div>` : ''}
        </div>`;
      };
      const groupByBloco = (sid, lib, items) => {
        const ids = [...new Set(lib.map(r => r.bloco || null))].sort((a, b) => Store.blocoIndex(a) - Store.blocoIndex(b));
        return ids.map(bid => blockCard(sid, bid, lib.filter(r => (r.bloco || null) === bid), items.filter(([r]) => (r.bloco || null) === bid))).join('');
      };

      const reqBox = (r, sid, on) => {
        const a = Store.allocOf(p, r.id);
        const others = (a ? a.sections : []).filter(x => x !== sid);
        return `<div class="tn-req ${on ? 'on' : 'gap'} ${q && !matches(r, q) ? 'dim' : ''} ${q && matches(r, q) ? 'match' : ''}" data-trid="${r.id}" data-tsid="${sid}" tabindex="0" title="${esc(r.name)}">
          <div class="tr-top"><span class="mono">${esc(r.code)}</span>
            ${on ? (a && a.backlog ? '<span class="tr-gap tr-bl">backlog</span>' : '') : '<span class="tr-gap">gap</span>'}<span class="tr-dev ${DEV[devKey(r.core)].cls}" data-tip="${DEV[devKey(r.core)].tip}">${icon(DEV[devKey(r.core)].icon)}</span>
            <button class="tr-act" data-tact="${on ? 'rm' : 'add'}" aria-label="${on ? 'Remover desta jornada' : 'Alocar nesta jornada'}" data-tip="${on ? 'Remover desta jornada' : 'Alocar nesta jornada'}">${icon(on ? 'x' : 'plus')}</button></div>
          <div class="tr-name">${esc(r.name)}</div>
          ${others.length ? `<div class="tr-also">${others.map(o => `<span class="tr-dot" style="--c:${Store.SECTION_MAP[o].color}" title="${esc(Store.SECTION_MAP[o].name)}"></span>`).join('')}<span>+${UI.plural(others.length, 'jornada', 'jornadas')}</span></div>` : ''}
        </div>`;
      };

      box.innerHTML = `
        <div class="card tree-card">
          <div class="tree-toolbar">
            ${searchBox('pj-tq', st.q, 'Destacar requisito…')}
            <div class="row gap-2 row-wrap">
              <label class="toggle"><input type="checkbox" id="pj-showgap" ${st.showGap ? 'checked' : ''}><span class="toggle-ui"></span>Mostrar gap</label>
              <button class="btn btn-sm btn-ghost" data-tcollapse="all">${icon('box')}${hasBlocos() ? 'Fechar blocos' : 'Recolher tudo'}</button>
              <button class="btn btn-sm btn-ghost" data-tcollapse="none">${hasBlocos() ? 'Abrir tudo' : 'Expandir tudo'}</button>
              <button class="btn btn-sm" data-act="tree-html" title="Arquivo HTML com a árvore inteira aberta até os requisitos, como um organograma (sem limite de tamanho)">${icon('download')}Exportar árvore (HTML)</button>
            </div>
          </div>
          <div class="tree-filter">${fpanel('proj-tree', filterBar({ key: 'tsec', label: 'Jornada', total: undefined, options: sectionOptions(), value: st.section, all: 'Todas as jornadas', hint: 'mostra só o ramo da árvore escolhido' }))}</div>
          <div class="tree-legend">
            ${hasBlocos() ? `<span><i class="lg-bloco"></i>Bloco (clique para abrir)</span>` : ''}
            <span><i class="lg-box on"></i>Alocado</span>
            ${st.showGap ? '<span><i class="lg-box gap"></i>Gap (na biblioteca, fora do projeto)</span>' : ''}
            <span class="subtle">Passe o mouse sobre um requisito para ver onde mais ele aparece</span>
          </div>
          <div class="tree-scroll">
            <div class="tree ${secs.length === 1 ? 'single' : ''}" id="pj-treeview" style="--n:${secs.length}">
              <svg class="tree-lines" aria-hidden="true"></svg>
              <div class="tn-root">
                ${UI.ring(c.pct, { size: 64, stroke: 6 })}
                <div style="min-width:0"><div class="tn-root-name">${esc(p.name)}</div>
                  <div class="small muted">${c.allocated} de ${c.total} requisitos</div>
                  ${c.missing ? `<span class="badge badge-warning mt-2">${c.missing} em gap</span>` : '<span class="badge badge-success mt-2">Sem gap</span>'}</div>
              </div>
              <div class="tree-branches">
                ${secs.map(s => {
                  const lib = reqs.filter(r => r.sections.includes(s.id) && (scTree.has(r.id) || allocIn(r, s.id)));
                  const inS = lib.filter(r => allocIn(r, s.id)), gap = lib.filter(r => !allocIn(r, s.id));
                  const items = [...inS.map(r => [r, true]), ...(st.showGap ? gap.map(r => [r, false]) : [])];
                  const col = st.collapsed.has(s.id);
                  const pctS = lib.length ? inS.length / lib.length : 0;
                  return `<div class="tb ${!lib.length ? 'empty' : ''}" style="--c:${s.color}" data-tb="${s.id}">
                    <button class="tn-sec ${col ? 'collapsed' : ''}" data-tsec="${s.id}" aria-expanded="${!col}" ${!lib.length ? 'disabled' : ''}>
                      <div class="row" style="justify-content:space-between;gap:8px"><span class="tn-sec-name"><span class="dot"></span>${esc(s.name)}</span>${lib.length ? icon('chevronDown', 'tn-chev') : ''}</div>
                      <div class="tn-sec-count"><b>${inS.length}</b> de ${lib.length} alocados${gap.length ? ` · <span class="gap-txt">${gap.length} gap</span>` : ''}</div>
                      <div class="progress"><span style="width:${pctS * 100}%"></span></div>
                    </button>
                    <div class="tn-group ${col ? 'collapsed' : ''}">
                      ${!lib.length ? '<div class="tg-empty">Nenhum requisito desta jornada na biblioteca</div>'
                        : col ? `<button class="tg-more" data-tsec="${s.id}">${UI.plural(items.length, 'requisito oculto', 'requisitos ocultos')} — expandir</button>`
                          : hasBlocos() ? groupByBloco(s.id, lib, items)
                          : items.length ? items.map(([r, on]) => reqBox(r, s.id, on)).join('')
                            : `<div class="tg-empty">Nenhum requisito alocado nesta jornada${gap.length ? ` — ative “Mostrar gap” para ver os ${gap.length} disponíveis` : ''}</div>`}
                    </div>
                  </div>`;
                }).join('')}
              </div>
            </div>
          </div>
        </div>`;

      const tq = $('#pj-tq', box);
      tq.addEventListener('input', UI.debounce(() => {
        st.q = tq.value;
        if (hasBlocos()) { const pos = tq.selectionStart; paintTree(root); const nq = $('#pj-tq', root); nq.focus(); nq.setSelectionRange(pos, pos); const lq0 = $('#pj-q', root); if (lq0) lq0.value = st.q; return; }
        $$('.tn-req', box).forEach(el => { const r = Store.getReq(el.dataset.trid); const m = matches(r, st.q); el.classList.toggle('dim', !!st.q && !m); el.classList.toggle('match', !!st.q && m); });
        const lq = $('#pj-q', root); if (lq) lq.value = st.q;
      }, 100));
      $('#pj-showgap', box).addEventListener('change', e => { st.showGap = e.target.checked; paintTree(root); });

      const tree = $('#pj-treeview', box);
      requestAnimationFrame(() => drawTree(tree));
      if (window.ResizeObserver) new ResizeObserver(() => drawTree(tree)).observe(tree);
    }
    // Ramos: da base da raiz (no topo) até o topo de cada jornada; da jornada desce até o grupo de caixas
    function drawTree(tree) {
      if (!tree || !tree.isConnected) return;
      const svg = $('.tree-lines', tree);
      if (getComputedStyle(svg).display === 'none') return;
      const T = tree.getBoundingClientRect();
      const rel = el => { const r = el.getBoundingClientRect(); return { l: r.left - T.left, r: r.right - T.left, t: r.top - T.top, b: r.bottom - T.top, cy: (r.top + r.bottom) / 2 - T.top }; };
      const root = rel($('.tn-root', tree));
      const x0 = (root.l + root.r) / 2, y0 = root.b;
      svg.setAttribute('width', tree.scrollWidth); svg.setAttribute('height', tree.scrollHeight);
      svg.setAttribute('viewBox', `0 0 ${tree.scrollWidth} ${tree.scrollHeight}`);
      let out = '';
      $$('.tb', tree).forEach(b => {
        const col = b.style.getPropertyValue('--c');
        const s = rel($('.tn-sec', b)), g = rel($('.tn-group', b));
        const sx = (s.l + s.r) / 2, dy = (s.t - y0) / 2;
        const faded = b.classList.contains('empty') ? ' faded' : '';
        out += `<path class="tl-a${faded}" d="M${x0},${y0} C${x0},${y0 + dy} ${sx},${s.t - dy} ${sx},${s.t}" style="stroke:${col}"/>`;
        out += `<path class="tl-b${faded}" d="M${sx},${s.b} L${sx},${g.t}" style="stroke:${col}"/>`;
        out += `<circle class="${faded.trim()}" cx="${sx}" cy="${g.t}" r="4" style="fill:${col}"/>`;
      });
      out += `<circle cx="${x0}" cy="${y0}" r="5" class="tl-root-dot"/>`;
      svg.innerHTML = out;
    }

    /* ----- Mapa de blocos: bloco × jornada, o que falta em cada um ----- */
    function paintMatrix(root) {
      const box = $('#pj-matrix', root);
      if (!hasBlocos()) {
        box.innerHTML = `<div class="card">${emptyState({ iconName: 'box', title: 'Nenhum bloco cadastrado', text: 'Blocos agrupam os requisitos por assunto — Dados do segurado, Dados do corretor, Coberturas… Cadastre a lista em Configurações e amarre cada requisito ao seu bloco.', actions: `<a class="btn btn-primary" href="#/configuracoes">${icon('settings')}Cadastrar blocos</a>` })}</div>`;
        return;
      }
      const m = Store.blockMatrix(p);
      if (!m.rows.length) { box.innerHTML = `<div class="card">${emptyState({ iconName: 'box', title: 'Nada no escopo deste projeto', text: 'Não há requisitos da biblioteca para o ramo deste projeto.' })}</div>`; return; }
      const tone = (d, t) => !t ? '' : d === t ? 'full' : d === 0 ? 'none' : 'part';
      const cell = (row, sec) => {
        const c = row.cells[sec.id];
        if (!c) return `<td class="mx-cell na"><span>·</span></td>`;
        return `<td class="mx-cell"><button class="mx-btn ${tone(c.done, c.total)}" style="--p:${c.done / c.total}" data-mcell="${row.bloco ? row.bloco.id : '__sem'}|${sec.id}"
            title="${esc(blocoName(row.bloco && row.bloco.id))} · ${esc(sec.name)}: ${c.done} de ${c.total} alocados — clique para ver na lista">
          <span class="mx-num">${c.done}<span>/${c.total}</span></span>${c.done < c.total ? `<span class="mx-miss">faltam ${c.total - c.done}</span>` : `<span class="mx-ok">${icon('check')}</span>`}</button></td>`;
      };
      const tot = sec => m.rows.reduce((a, r) => { const c = r.cells[sec.id]; if (c) { a.d += c.done; a.t += c.total; } return a; }, { d: 0, t: 0 });
      const all = m.rows.reduce((a, r) => ({ d: a.d + r.done, t: a.t + r.total }), { d: 0, t: 0 });
      box.innerHTML = `<div class="card mx-card">
        <div class="mx-head">
          <div><h3>${icon('box')} Mapa de blocos</h3><p class="subtle small">Cada célula mostra quantos requisitos do bloco estão alocados naquela jornada. Clique numa célula ou num bloco para ver os requisitos na lista.</p></div>
          <div class="mx-legend"><span><i class="mx-sw full"></i>Completo</span><span><i class="mx-sw part"></i>Parcial</span><span><i class="mx-sw none"></i>Nada alocado</span><span><i class="mx-sw na"></i>Não se aplica</span></div>
        </div>
        <div class="table-wrap"><table class="mx-table">
          <thead><tr><th class="mx-bl">Bloco <span class="subtle">· ${m.complete} de ${m.blocks} completos</span></th>
            ${m.sections.map(sec => `<th style="--c:${sec.color}"><span class="mx-sec"><span class="dot"></span>${esc(sec.name)}</span></th>`).join('')}<th class="mx-tot">Total</th></tr></thead>
          <tbody>${m.rows.map(row => `<tr class="${row.complete ? 'complete' : ''}">
            <th class="mx-bl"><button class="mx-row" data-mrow="${row.bloco ? row.bloco.id : '__sem'}" style="--c:${blocoColor(row.bloco && row.bloco.id)}" title="Ver os requisitos do bloco na lista">
              <span class="mx-row-name">${icon('box')}${esc(blocoName(row.bloco && row.bloco.id))}</span>
              <span class="mx-row-sub">${UI.plural(row.reqs.length, 'requisito', 'requisitos')}${row.total - row.done ? ` · <b class="gap-txt">faltam ${row.total - row.done}</b>` : ' · <b class="ok-txt">completo</b>'}</span></button>
              ${prodButton(p, row.bloco ? row.bloco.id : '__sem', { compact: true })}</th>
            ${m.sections.map(sec => cell(row, sec)).join('')}
            <td class="mx-tot"><span class="mx-num">${row.done}<span>/${row.total}</span></span><div class="progress"><span style="width:${row.total ? row.done / row.total * 100 : 0}%;--c:${blocoColor(row.bloco && row.bloco.id)}"></span></div></td>
          </tr>`).join('')}</tbody>
          <tfoot><tr><th class="mx-bl">Total por jornada</th>${m.sections.map(sec => { const x = tot(sec); return `<td class="mx-tot"><span class="mx-num">${x.d}<span>/${x.t}</span></span></td>`; }).join('')}
            <td class="mx-tot"><span class="mx-num">${all.d}<span>/${all.t}</span></span></td></tr></tfoot>
        </table></div></div>`;
    }

    function paintViewMode(root) {
      const v = st.view;
      $('#pj-listcard', root).classList.toggle('hidden', v !== 'list');
      $('#pj-tree', root).classList.toggle('hidden', v !== 'tree');
      $('#pj-matrix', root).classList.toggle('hidden', v !== 'blocks');
      $$('.view-bar [data-view]', root).forEach(b => b.classList.toggle('active', b.dataset.view === v));
      $('#pj-view-hint', root).textContent = v === 'tree' ? (hasBlocos() ? 'Projeto → jornadas → blocos → requisitos. Clique num bloco para abrir.' : 'Projeto → jornadas → requisitos. Clique numa caixa para abrir o requisito.')
        : v === 'blocks' ? 'O que falta em cada bloco, por jornada.' : '';
      if (v === 'tree') paintTree(root);
      if (v === 'blocks') paintMatrix(root);
    }

    function paintProds(root) {
      const box = $('#pj-prods', root); if (!box) return;
      const all = Store.projectProdutos(p);
      box.innerHTML = `<div class="proj-prods">${icon('tag')}<span class="subtle xs">Produtos</span>
        ${all.length ? all.map(x => `<span class="prod-chip" title="${esc(prodLabel(x))} · ${esc(x.blocos.map(b => blocoName(b)).join(', '))}"><b>${esc(x.code)}</b> ${esc(x.name)}</span>`).join('')
          : '<span class="subtle xs">nenhum informado — diga quais produtos cada bloco afeta</span>'}
        <button class="btn btn-ghost btn-sm" data-prods-all>${icon(all.length ? 'grid' : 'plus')}${all.length ? 'Produtos por bloco' : 'Informar produtos'}</button></div>`;
    }

    const refresh = root => { paintSummary(root); paintDev(root); paintStatus(root); paintProds(root); paintTabs(root); paintList(root); paintViewMode(root); };

    let mountedRoot = null;
    return {
      title: p.name,
      crumbs: [{ label: 'Projetos', href: '#/' }, { label: p.name }],
      html,
      onBatch: () => batchModal(p, () => mountedRoot && refresh(mountedRoot)),
      mount(root) {
        mountedRoot = root;
        refresh(root);
        // Produtos afetados por bloco: tratado antes dos outros cliques (o botão fica dentro de linhas clicáveis)
        root.addEventListener('click', e => {
          const t = e.target.closest('[data-prod],[data-prods-all]');
          if (!t) return;
          e.preventDefault(); e.stopImmediatePropagation();
          if (t.dataset.prod) produtosModal(p, t.dataset.prod, () => refresh(root));
          else produtosGridModal(p, () => refresh(root));
        }, true);
        const q = $('#pj-q', root);
        const sec = { set value(v) { /* a barra de jornada é redesenhada pelo refresh */ } };
        q.addEventListener('input', UI.debounce(() => { st.q = q.value; paintTabs(root); paintList(root); }, 120));

        // Visão em ramos: alternância, recolher/expandir, alocar pela caixa, destaque do mesmo requisito
        root.addEventListener('click', e => {
          const fc = e.target.closest('[data-f="psec"],[data-f="tsec"],[data-f="pbloco"],[data-f="pcore"],[data-f="pstatus"]');
          const fc2 = e.target.closest('[data-f="pcot"]');
          if (fc2) { st.cot = fchipValue(fc2, st.cot); refresh(root); return; }
          const fc3 = e.target.closest('[data-f="pprio"]');
          if (fc3) { st.prio = fchipValue(fc3, st.prio); refresh(root); return; }
          if (fc) { if (fc.dataset.f === 'pstatus') st.rstatus = fchipValue(fc, st.rstatus); else if (fc.dataset.f === 'pcore') st.core = fchipValue(fc, st.core); else if (fc.dataset.f === 'pbloco') st.bloco = fchipValue(fc, st.bloco); else st.section = fchipValue(fc, st.section); refresh(root); return; }
          const t = e.target.closest('[data-view],[data-tsec],[data-tcollapse],[data-tblock],[data-tact],[data-tall-sec],[data-mcell],[data-mrow],.tn-req');
          if (!t) return;
          if (t.dataset.view) { st.view = t.dataset.view; if (st.view === 'list') { paintTabs(root); paintList(root); $('#pj-q', root).value = st.q; } paintViewMode(root); return; }
          if ('tallSec' in t.dataset) { st.section = ''; sec.value = ''; refresh(root); return; }
          if (t.dataset.tsec) { const sid = t.dataset.tsec; st.collapsed.has(sid) ? st.collapsed.delete(sid) : st.collapsed.add(sid); paintTree(root); return; }
          if (t.dataset.tcollapse) {
            const fechar = t.dataset.tcollapse === 'all';
            if (hasBlocos()) {
              st.openBlocks = new Set();
              if (!fechar) { st.collapsed = new Set(); Store.scopeOf(p).concat(Store.outOfScope(p)).forEach(r => r.sections.forEach(sid => st.openBlocks.add(sid + '|' + (r.bloco || '__sem')))); }
            } else st.collapsed = new Set(fechar ? S.map(s => s.id) : []);
            paintTree(root); return;
          }
          if (t.dataset.mcell || t.dataset.mrow) {
            const [bid, sid] = (t.dataset.mcell || t.dataset.mrow + '|').split('|');
            st.bloco = bid; st.section = sid || ''; st.view = 'list'; st.sel.clear();
            const rowsGap = rowsFor('gap').length; st.tab = rowsGap ? 'gap' : 'alloc';
            refresh(root); $('#pj-q', root).value = st.q;
            $('#pj-listcard', root).scrollIntoView({ behavior: 'smooth', block: 'start' });
            UI.toast(`Mostrando ${blocoName(bid === '__sem' ? null : bid)}${sid ? ' em ' + Store.SECTION_MAP[sid].name : ''}`, 'info');
            return;
          }
          if (t.dataset.tblock) { const k = t.dataset.tblock; st.openBlocks.has(k) ? st.openBlocks.delete(k) : st.openBlocks.add(k); paintTree(root); return; }
          if (t.dataset.tact) {
            e.stopPropagation();
            const el = t.closest('.tn-req'), rid = el.dataset.trid, sid = el.dataset.tsid, r = Store.getReq(rid);
            const cur = (Store.allocOf(p, rid)?.sections || []).slice();
            const next = t.dataset.tact === 'add' ? [...cur, sid] : cur.filter(x => x !== sid);
            Store.setAllocation(p.id, rid, next);
            UI.toast(`${r.code} ${t.dataset.tact === 'add' ? 'alocado em' : 'removido de'} ${Store.SECTION_MAP[sid].name}`, 'success', { action: 'Desfazer', onAction: () => { Store.setAllocation(p.id, rid, cur); refresh(root); } });
            refresh(root);
            return;
          }
          if (t.classList.contains('tn-req')) go('#/requisito/' + t.dataset.trid);
        });
        root.addEventListener('keydown', e => { const t = e.target.closest && e.target.closest('.tn-req'); if (t && e.key === 'Enter' && e.target === t) go('#/requisito/' + t.dataset.trid); });
        root.addEventListener('mouseover', e => {
          const t = e.target.closest('.tn-req'); const tree = $('#pj-treeview', root);
          if (!tree) return;
          $$('.tn-req.hl', tree).forEach(x => x.classList.remove('hl'));
          tree.classList.toggle('hovering', !!t);
          if (t) $$(`.tn-req[data-trid="${t.dataset.trid}"]`, tree).forEach(x => x.classList.add('hl'));
        });
        root.addEventListener('mouseleave', () => { const tree = $('#pj-treeview', root); if (tree) { tree.classList.remove('hovering'); $$('.tn-req.hl', tree).forEach(x => x.classList.remove('hl')); } });

        root.addEventListener('change', e => {
          if (e.target.matches('[data-pgroup]')) { st.group = e.target.checked; paintList(root); return; }
          if (e.target.matches('[data-selblock]')) {
            const bid = e.target.dataset.selblock === '__sem' ? null : e.target.dataset.selblock;
            rowsFor(st.tab).filter(r => (r.bloco || null) === bid).forEach(r => e.target.checked ? st.sel.add(r.id) : st.sel.delete(r.id));
            paintList(root); return;
          }
          if (e.target.matches('[data-all]')) {
            rowsFor(st.tab).forEach(r => e.target.checked ? st.sel.add(r.id) : st.sel.delete(r.id));
            paintList(root);
          } else if (e.target.matches('[data-sel]')) {
            const rid = e.target.dataset.sel;
            e.target.checked ? st.sel.add(rid) : st.sel.delete(rid);
            e.target.closest('tr').classList.toggle('selected', e.target.checked);
            const all = $('[data-all]', root); const rows = rowsFor(st.tab);
            all.checked = rows.every(r => st.sel.has(r.id));
            paintBulk(root);
          }
        });

        root.addEventListener('click', e => {
          const t = e.target.closest('[data-act],[data-tab],[data-sec],[data-toggle],[data-alloc],[data-unalloc],[data-bulk],[data-pcore],[data-pcot],[data-core-set],[data-cot-set],[data-status-set],[data-pstatus],[data-backlog],[data-prio-set]');
          if (!t) return;
          const rid = t.closest('tr')?.dataset.id;
          if (t.dataset.prioSet) { e.stopPropagation(); prioMenu(t, p.id, t.dataset.prioSet, () => refresh(root)); return; }
          if (t.dataset.cotSet) { e.stopPropagation(); cotMenu(t, t.dataset.cotSet, () => refresh(root)); return; }
          if (t.dataset.act === 'new-req') {
            const qs = new URLSearchParams({ projeto: p.id });
            if (st.section) qs.set('secao', st.section);
            if (p.ramos.length) qs.set('ramo', p.ramos.join(','));
            if (fsingle(st.bloco) && fsingle(st.bloco) !== '__sem') qs.set('bloco', fsingle(st.bloco));
            go('#/requisito/novo?' + qs.toString()); return;
          }
          if (t.dataset.statusSet) { e.stopPropagation(); statusMenu(t, p.id, t.dataset.statusSet, () => refresh(root)); return; }
          if (t.dataset.pstatus) {
            st.rstatus = t.dataset.pstatus === '__clear' ? '' : ftoggle(st.rstatus, t.dataset.pstatus);
            if (st.rstatus) { st.tab = 'alloc'; st.view = 'list'; }
            st.sel.clear(); refresh(root);
            if (st.rstatus) setTimeout(() => $('#pj-listcard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
            return;
          }
          if (t.dataset.backlog) {
            const r = Store.getReq(rid), on = t.dataset.backlog === 'on';
            Store.setBacklog(p.id, rid, on);
            UI.toast(on ? `${r.code} movido para o backlog` : `${r.code} voltou para o escopo atual`, 'success', { action: 'Desfazer', onAction: () => { Store.setBacklog(p.id, rid, !on); refresh(root); } });
            refresh(root); return;
          }
          if (t.dataset.tab && t.classList.contains('st-tile')) { st.tab = 'backlog'; st.view = 'list'; st.rstatus = ''; st.sel.clear(); refresh(root); setTimeout(() => $('#pj-listcard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); return; }
          if (t.dataset.act === 'batch') batchModal(p, () => refresh(root));
          else if (t.dataset.act === 'edit') projectModal(p);
          else if (t.dataset.act === 'menu') projectMenu(t, p, { inside: true });
          else if (t.dataset.act === 'xlsx') exportExcel(p);
          else if (t.dataset.act === 'tree-html') exportTree(p, st.showGap);
          else if (t.dataset.coreSet) { e.stopPropagation(); coreMenu(t, t.dataset.coreSet, () => refresh(root)); }
          else if (t.dataset.pcore) {
            const k = t.dataset.pcore;
            st.core = k === '__clear' ? '' : 'pcoreOnly' in t.dataset ? k : ftoggle(st.core, k);
            if (k === '__clear') st.cot = '';
            // os indicadores contam os alocados: ao filtrar por eles, mostra a aba Alocados na lista
            if (st.core) { st.tab = 'alloc'; if (st.view !== 'list') { st.view = 'list'; } }
            st.sel.clear(); refresh(root);
            if (st.core) setTimeout(() => $('#pj-listcard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
          }
          else if (t.dataset.pcot) {
            st.cot = ftoggle(st.cot, t.dataset.pcot);
            if (st.cot) { st.tab = 'alloc'; if (st.view !== 'list') { st.view = 'list'; } }
            st.sel.clear(); refresh(root);
            if (st.cot) setTimeout(() => $('#pj-listcard')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
          }
          else if (t.dataset.tab) { st.tab = t.dataset.tab; st.sel.clear(); paintTabs(root); paintList(root); }
          else if (t.dataset.sec) { st.section = ftoggle(st.section, t.dataset.sec); sec.value = st.section; refresh(root); }
          else if (t.dataset.toggle) {
            const r = Store.getReq(rid), a = Store.allocOf(p, rid);
            const cur = a ? a.sections.slice() : [];
            const sid = t.dataset.toggle;
            const next = cur.includes(sid) ? cur.filter(x => x !== sid) : [...cur, sid];
            Store.setAllocation(p.id, rid, next);
            if (!next.length) UI.toast(`${r.code} removido do projeto`, 'info', { action: 'Desfazer', onAction: () => { Store.setAllocation(p.id, rid, cur); refresh(root); } });
            refresh(root);
          }
          else if ('alloc' in t.dataset) {
            const r = Store.getReq(rid);
            const secs = st.section ? r.sections.filter(x => fhas(st.section, x)) : r.sections;
            Store.setAllocation(p.id, rid, secs);
            UI.toast(`${r.code} alocado`, 'success', { action: 'Desfazer', onAction: () => { Store.setAllocation(p.id, rid, []); refresh(root); } });
            refresh(root);
          }
          else if ('unalloc' in t.dataset) {
            const r = Store.getReq(rid), prev = Store.allocOf(p, rid).sections.slice();
            Store.setAllocation(p.id, rid, []);
            UI.toast(`${r.code} removido do projeto`, 'info', { action: 'Desfazer', onAction: () => { Store.setAllocation(p.id, rid, prev); refresh(root); } });
            refresh(root);
          }
          else if (t.dataset.bulk) {
            const ids = Array.from(st.sel);
            if (t.dataset.bulk === 'clear') { st.sel.clear(); paintList(root); return; }
            if (t.dataset.bulk === 'prio') { prioMenu(t, p.id, ids, () => { st.sel.clear(); refresh(root); }); return; }
            if (t.dataset.bulk === 'backlog' || t.dataset.bulk === 'unbacklog') {
              const on = t.dataset.bulk === 'backlog';
              const moved = ids.filter(i => Store.allocOf(p, i) && Store.isBacklog(p, i) !== on);
              if (!moved.length) { UI.toast(on ? 'Só requisitos alocados podem ir para o backlog' : 'Nenhum selecionado está no backlog', 'info'); return; }
              moved.forEach(i => Store.setBacklog(p.id, i, on)); st.sel.clear();
              UI.toast(`${UI.plural(moved.length, 'requisito', 'requisitos')} ${on ? 'no backlog' : 'de volta ao escopo atual'}`, 'success', { action: 'Desfazer', onAction: () => { moved.forEach(i => Store.setBacklog(p.id, i, !on)); refresh(root); } });
              refresh(root); return;
            }
            const snapshot = ids.map(i => [i, (Store.allocOf(p, i)?.sections || []).slice()]);
            if (t.dataset.bulk === 'alloc') Store.bulkAllocate(p.id, ids, st.section || 'all');
            else Store.bulkUnallocate(p.id, ids);
            st.sel.clear();
            UI.toast(`${UI.plural(ids.length, 'requisito', 'requisitos')} ${t.dataset.bulk === 'alloc' ? 'alocados' : 'removidos'}`, 'success', {
              action: 'Desfazer', onAction: () => { snapshot.forEach(([i, s]) => Store.setAllocation(p.id, i, s)); refresh(root); },
            });
            refresh(root);
          }
        });
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* Tela: Biblioteca de requisitos                                     */
  /* ------------------------------------------------------------------ */
  function LibraryView(query) {
    const st = vs.lib;
    if (query.has('secao')) st.section = query.get('secao');
    if (query.has('uso')) st.usage = query.get('uso');
    if (query.has('ramo')) st.ramo = query.get('ramo');
    if (query.has('bloco')) st.bloco = query.get('bloco');
    st.section = cleanSecs(st.section); st.bloco = cleanBlocos(st.bloco); st.ramo = cleanRamos(st.ramo);
    const reqs = Store.state.requirements;

    const html = `
      <div class="ds-page-head">
        <div><h1>Biblioteca de requisitos</h1><p>Todos os requisitos cadastrados, organizados por jornada, prontos para reaproveitar entre projetos.</p></div>
        <div class="row gap-2">
          <button class="btn" data-act="rexport" data-tip="Baixar um arquivo com os requisitos (sem projetos) para levar a outra máquina">${icon('download')}Exportar requisitos</button>
          <button class="btn" data-act="rimport" data-tip="Trazer requisitos de um arquivo exportado em outra máquina">${icon('upload')}Importar requisitos</button>
          <button class="btn btn-primary" data-act="new">${icon('plus')}Novo requisito</button>
        </div>
      </div>
      ${Store.importLotes().map(l => `<a class="imp-banner" href="#/importacao/${l.lote}">${icon('upload')}<span><b>${UI.plural(l.total, 'requisito importado', 'requisitos importados')}${l.arquivo ? ` de ${esc(l.arquivo)}` : ''}</b>${l.pendentes ? ` · ${UI.plural(l.pendentes, 'tem', 'têm')} particularidades para ajustar` : ' · revise e conclua a importação'}</span><span class="btn btn-sm btn-primary">Ajustar em lote</span></a>`).join('')}
      <div class="card">
        <div class="filters">
          <div class="filters-top">
            ${searchBox('l-q', st.q, 'Buscar por código, nome ou descrição…')}
            ${Store.state.blocos.length ? `<label class="toggle"><input type="checkbox" data-lgroup ${st.group ? 'checked' : ''}><span class="toggle-ui"></span>Agrupar por bloco</label>` : ''}
          </div>
          ${fpanel('lib', `<div id="l-fsec"></div><div id="l-fbloco"></div><div id="l-framo"></div>
            <div class="fbar fbar-seg"><span class="fbar-label">${icon('folder')}Uso</span>
              <div class="segmented" data-fp-seg="Uso" aria-label="Filtrar por uso">
                ${[['all', 'Todos'], ['used', 'Em projetos'], ['sem', 'Sem projeto']].map(([k, l]) => `<button data-usage="${k}" ${k === 'all' ? 'data-fdef' : ''} class="${st.usage === k ? 'active' : ''}">${l}</button>`).join('')}
              </div></div>
            <div class="fbar fbar-seg"><span class="fbar-label">${icon('layers')}Sistema core</span>
              <div class="segmented" data-fp-seg="Sistema core" aria-label="Filtrar por existir no sistema core">
                ${[['', 'Todos'], ['sim', 'Sim'], ['nao', 'Não'], ['ni', 'Não informado']].map(([k, l]) => `<button data-core-f="${k}" ${k === '' ? 'data-fdef' : ''} class="${(k ? fhas(st.core, k) : !st.core) ? 'active' : ''}">${l}</button>`).join('')}
              </div></div>
            <div class="fbar fbar-seg"><span class="fbar-label">${icon('grid')}Cotador</span>
              <div class="segmented" data-fp-seg="Cotador" aria-label="Filtrar por existir no cotador">
                ${[['', 'Todos'], ['sim', 'Sim'], ['nao', 'Não'], ['ni', 'Não informado']].map(([k, l]) => `<button data-cot-f="${k}" ${k === '' ? 'data-fdef' : ''} class="${(k ? fhas(st.cot, k) : !st.cot) ? 'active' : ''}">${l}</button>`).join('')}
              </div></div>`)}
          <div class="filters-foot" id="l-ffoot"></div>
        </div>
        <div id="l-list"></div>
      </div>`;

    function list(root) {
      const box = $('#l-list', root);
      if (!reqs.length) {
        box.innerHTML = emptyState({
          iconName: 'list', title: 'Sua biblioteca está vazia',
          text: 'Cadastre requisitos uma vez e reaproveite em quantos projetos quiser. Cada requisito pode pertencer a várias jornadas.',
          actions: `<a class="btn btn-primary" href="#/requisito/novo">${icon('plus')}Novo requisito</a>` + (!Store.state.projects.length ? `<button class="btn" data-act="seed">${icon('sparkles')}Carregar dados de exemplo</button>` : ''),
        });
        return;
      }
      // Filtros com contagem "facetada": cada chip mostra quantos ficariam se ele fosse escolhido
      const used = new Set(Store.state.projects.flatMap(p => p.allocations.map(a => a.reqId)));
      const pass = (r, skip) => (skip === 'sec' || fany(st.section, r.sections))
        && (skip === 'ramo' || ramoFilterOk(r, st.ramo))
        && (skip === 'bloco' || blocoFilterOk(r, st.bloco))
        && (st.usage === 'all' || (st.usage === 'used' ? used.has(r.id) : !used.has(r.id)))
        && coreFilterOk(r, st.core)
        && cotFilterOk(r, st.cot)
        && matches(r, st.q);
      const base = reqs.filter(r => pass(r, 'sec'));
      $('#l-fsec', root).innerHTML = filterBar({ key: 'sec', label: 'Jornada', total: base.length, options: sectionOptions(id => base.filter(r => r.sections.includes(id)).length), value: st.section });
      const baseR = reqs.filter(r => pass(r, 'ramo'));
      $('#l-framo', root).innerHTML = Store.state.ramos.length ? filterBar({ key: 'ramo', label: 'Ramo', iconName: 'tag', all: 'Todos', total: baseR.length, options: ramoOptions(id => baseR.filter(r => ramoFilterOk(r, id)).length), value: st.ramo }) : '';
      const baseB = reqs.filter(r => pass(r, 'bloco'));
      $('#l-fbloco', root).innerHTML = Store.state.blocos.length ? filterBar({ key: 'bloco', label: 'Bloco', iconName: 'box', all: 'Todos', total: baseB.length, options: blocoOptions(id => baseB.filter(r => blocoFilterOk(r, id)).length), value: st.bloco }) : '';
      let rows = reqs.filter(r => pass(r)).map(r => ({ r, projs: Store.projectsOfReq(r.id) }));
      st.lastIds = rows.map(x => x.r.id);
      const active = [st.section && secNamesOf(st.section).join(' ou '), st.bloco && fv(st.bloco).map(b => b === '__sem' ? 'Sem bloco' : Store.getBloco(b)?.name).join(' ou '), st.ramo && fv(st.ramo).map(x => x === '__geral' ? 'Só gerais' : Store.getRamo(x)?.name).join(' ou '), st.usage !== 'all' && (st.usage === 'used' ? 'Em projetos' : 'Sem projeto'), st.core && fv(st.core).map(k => ({ sim: 'Existe no core', nao: 'Não existe no core', ni: 'Core não informado' })[k]).join(' ou '), st.cot && fv(st.cot).map(k => ({ sim: 'Existe no cotador', nao: 'Não existe no cotador', ni: 'Cotador não informado' })[k]).join(' ou '), st.q && `“${st.q}”`].filter(Boolean);
      $('#l-ffoot', root).innerHTML = `<span class="subtle small"><b>${UI.plural(rows.length, 'requisito', 'requisitos')}</b>${rows.length !== reqs.length ? ` de ${reqs.length}` : ''}${active.length ? ` · filtrando por ${active.map(esc).join(', ')}` : ''}</span>
        ${active.length ? `<button class="btn btn-sm btn-ghost" data-act="clear">${icon('x')}Limpar filtros</button>` : ''}`;
      const key = st.sortKey, dir = st.sortDir;
      const val = x => key === 'name' ? x.r.name.toLowerCase() : key === 'projects' ? x.projs.length : key === 'updated' ? x.r.updatedAt : x.r.code;
      const grouped = Store.state.blocos.length > 0 && st.group;
      rows.sort((a, b) => (grouped ? Store.blocoIndex(a.r.bloco) - Store.blocoIndex(b.r.bloco) : 0) || (() => { const va = val(a), vb = val(b); return (va < vb ? -1 : va > vb ? 1 : 0) * dir; })());
      if (!rows.length) {
        box.innerHTML = emptyState({ iconName: 'search', title: 'Nenhum requisito encontrado', text: 'Ajuste a busca ou os filtros.', actions: `<button class="btn" data-act="clear">Limpar filtros</button>` });
        return;
      }
      const th = (k, l) => `<th class="sortable" data-sort="${k}" aria-sort="${key === k ? (dir > 0 ? 'ascending' : 'descending') : 'none'}">${l}${key === k ? `<span class="sort-ind">${dir > 0 ? '↑' : '↓'}</span>` : ''}</th>`;
      box.innerHTML = `<div class="table-wrap"><table class="table">
        <thead><tr>${th('code', 'Código')}${th('name', 'Requisito')}${Store.state.blocos.length && !grouped ? '<th>Bloco</th>' : ''}<th>Jornadas</th>${Store.state.ramos.length ? '<th>Ramo</th>' : ''}<th>Core</th><th>Cotador</th>${th('projects', 'Projetos')}${th('updated', 'Última alteração')}<th></th></tr></thead>
        <tbody>${rows.map(({ r, projs }, i) => `${grouped && (i === 0 || (rows[i - 1].r.bloco || null) !== (r.bloco || null))
          ? blocoHeaderRow(r.bloco, 8 + (Store.state.ramos.length ? 1 : 0), UI.plural(rows.filter(x => (x.r.bloco || null) === (r.bloco || null)).length, 'requisito', 'requisitos'),
            `<a class="btn btn-ghost btn-sm" href="#/requisito/novo?bloco=${r.bloco || ''}" data-stop>${icon('plus')}Novo neste bloco</a>`) : ''}
          <tr class="clickable" data-id="${r.id}">
            <td class="mono subtle nowrap">${esc(r.code)}${r.importacao ? `<div><span class="badge badge-outline imp-badge" data-tip="Importado de outra máquina${r.importacao.codigoOrigem ? ' (era ' + esc(r.importacao.codigoOrigem) + ')' : ''}">Importado</span></div>` : ''}</td>
            <td class="req-cell"><span class="strong">${esc(r.name)}</span>${r.description ? `<div class="desc-snip">${esc(snippet(r.description))}</div>` : ''}</td>
            ${Store.state.blocos.length && !grouped ? `<td>${UI.blocoBadge(r.bloco)}</td>` : ''}
            <td class="lib-secs">${UI.sectionBadges(r.sections)}</td>
            ${Store.state.ramos.length ? `<td>${UI.ramoBadges(r.ramos, 'Todos', { max: 2 })}</td>` : ''}
            <td>${coreBadge(r.core)}</td>
            <td>${cotBadge(r.cotador)}</td>
            <td>${projs.length ? `<span class="badge badge-outline" data-tip="${esc(projs.map(x => x.project.name + ': ' + Store.STATUS_MAP[Store.statusOf(x.project, r.id)].name).join(' · '))}">${icon('folder')}${projs.length}</span>` : '<span class="badge badge-warning">Sem projeto</span>'}</td>
            <td class="nowrap"><span data-tip="${UI.fmtDateTime(r.updatedAt)}">${UI.relative(r.updatedAt)}</span></td>
            <td style="text-align:right"><button class="btn btn-ghost btn-icon btn-sm" data-menu="${r.id}" aria-label="Ações">${icon('more')}</button></td>
          </tr>`).join('')}</tbody></table></div>`;
    }

    return {
      title: 'Biblioteca', crumbs: [{ label: 'Biblioteca de requisitos' }],
      html,
      mount(root) {
        list(root);
        const q = $('#l-q', root);
        q.addEventListener('input', UI.debounce(() => { st.q = q.value; list(root); }, 120));
        root.addEventListener('change', e => { if (e.target.matches('[data-lgroup]')) { st.group = e.target.checked; list(root); } });
        root.addEventListener('click', e => {
          if (e.target.closest('[data-stop]')) return; // link no cabeçalho do bloco
          const t = e.target.closest('[data-f],[data-usage],[data-core-f],[data-cot-f],[data-sort],[data-menu],[data-act],tr[data-id]');
          if (!t) return;
          if (t.dataset.cotF !== undefined) { st.cot = t.dataset.cotF ? ftoggle(st.cot, t.dataset.cotF) : ''; $$('[data-cot-f]', root).forEach(b => b.classList.toggle('active', b.dataset.cotF ? fhas(st.cot, b.dataset.cotF) : !st.cot)); list(root); return; }
          if (t.dataset.f === 'sec') {
            st.section = fchipValue(t, st.section); list(root);
            history.replaceState(null, '', '#/requisitos' + (st.section ? '?secao=' + st.section : '')); lastHash = location.hash;
          }
          else if (t.dataset.f === 'ramo') { st.ramo = fchipValue(t, st.ramo); list(root); }
          else if (t.dataset.f === 'bloco') { st.bloco = fchipValue(t, st.bloco); list(root); }
          else if (t.dataset.coreF !== undefined) { st.core = t.dataset.coreF ? ftoggle(st.core, t.dataset.coreF) : ''; $$('[data-core-f]', root).forEach(b => b.classList.toggle('active', b.dataset.coreF ? fhas(st.core, b.dataset.coreF) : !st.core)); list(root); }
          else if (t.dataset.usage) { st.usage = t.dataset.usage; $$('[data-usage]', root).forEach(b => b.classList.toggle('active', b === t)); list(root); }
          else if (t.dataset.sort) { st.sortDir = st.sortKey === t.dataset.sort ? -st.sortDir : (t.dataset.sort === 'updated' ? -1 : 1); st.sortKey = t.dataset.sort; list(root); }
          else if (t.dataset.menu) {
            e.stopPropagation();
            const r = Store.getReq(t.dataset.menu);
            UI.openMenu(t, [
              { icon: 'edit', label: 'Abrir / editar', onClick: () => go('#/requisito/' + r.id) },
              { icon: 'link', label: 'Alocar em projeto', onClick: () => allocModal(r) },
              { icon: 'copy', label: 'Duplicar', onClick: () => go('#/requisito/novo?copia=' + r.id) },
              '-',
              { icon: 'trash', label: 'Excluir', danger: true, onClick: () => deleteReqFlow(r, rerender) },
            ]);
          }
          else if (t.dataset.act === 'new') go('#/requisito/novo?' + [st.section && 'secao=' + st.section, fsingle(st.bloco) && fsingle(st.bloco) !== '__sem' && 'bloco=' + fsingle(st.bloco)].filter(Boolean).join('&'));
          else if (t.dataset.act === 'rexport') exportReqsFlow(reqs.length ? st.lastIds : null);
          else if (t.dataset.act === 'rimport') importReqsFlow();
          else if (t.dataset.act === 'seed') { Store.seed(); UI.toast('Dados de exemplo carregados'); rerender(); }
          else if (t.dataset.act === 'clear') { st.q = ''; st.usage = 'all'; st.core = ''; st.cot = ''; st.section = ''; st.ramo = ''; st.bloco = ''; history.replaceState(null, '', '#/requisitos'); lastHash = location.hash; rerender(); }
          else if (t.dataset.id) go('#/requisito/' + t.dataset.id);
        });
      },
      onNew: () => go('#/requisito/novo' + (st.section ? '?secao=' + st.section : '')),
    };
  }

  /* ------------------------------------------------------------------ */
  /* Transferir requisitos entre máquinas (exportar / importar)         */
  /* ------------------------------------------------------------------ */
  function exportReqsFlow(filtrados) {
    const total = Store.state.requirements.length;
    if (!total) { UI.toast('Não há requisitos para exportar', 'info'); return; }
    const baixar = ids => {
      const n = ids ? ids.length : total;
      UI.download(`gap-analysis-requisitos-${new Date().toISOString().slice(0, 10)}.json`, Store.exportRequirements(ids));
      UI.toast(`${UI.plural(n, 'requisito exportado', 'requisitos exportados')}. Na outra máquina, use “Importar requisitos” na biblioteca.`, 'success', { timeout: 6000 });
    };
    const temFiltro = filtrados && filtrados.length && filtrados.length < total;
    UI.modal({
      title: 'Exportar requisitos',
      iconHtml: `<div class="modal-icon">${icon('download')}</div>`,
      subtitle: 'Gera um arquivo para levar requisitos a outra máquina.',
      body: `<p class="imp-p">O arquivo leva só o requisito: <b>código, nome, descrição, jornadas, bloco, ramos, sistema core e cotador</b>.
        Projetos, alocações, status, histórico e comentários ficam de fora.</p>
        ${temFiltro ? `<div class="imp-choice">
          <label><input type="radio" name="rx-q" value="f" checked><span><b>Só os ${filtrados.length} da lista filtrada</b><small>Os que aparecem agora na biblioteca, com os filtros e a busca atuais.</small></span></label>
          <label><input type="radio" name="rx-q" value="t"><span><b>Todos os ${total} requisitos</b><small>A biblioteca inteira.</small></span></label></div>` : ''}`,
      foot: `<button class="btn" data-close>Cancelar</button><button class="btn btn-primary" data-ok>${icon('download')}Baixar arquivo</button>`,
      onMount(m) {
        m.el.querySelector('[data-ok]').onclick = () => {
          const f = m.el.querySelector('input[name="rx-q"]:checked');
          m.close(); baixar(f && f.value === 'f' ? filtrados : null);
        };
      },
    });
  }

  const reqFileIn = document.createElement('input');
  reqFileIn.type = 'file'; reqFileIn.accept = '.json,application/json'; reqFileIn.hidden = true;
  document.body.appendChild(reqFileIn);
  function importReqsFlow() { reqFileIn.click(); }
  reqFileIn.addEventListener('change', async () => {
    const f = reqFileIn.files[0]; reqFileIn.value = '';
    if (!f) return;
    const text = await f.text();
    let pv;
    try { pv = Store.previewRequirementsImport(text); }
    catch (e) { UI.toast('Não foi possível ler o arquivo: ' + e.message, 'error', { timeout: 7000 }); return; }
    const falta = pv.falta, nFalta = falta.sections.length + falta.blocos.length + falta.ramos.length;
    const seq = Store.state.seq;
    const lista = (rot, arr) => arr.length ? `<li><b>${rot}:</b> ${arr.map(x => esc(x.name)).join(', ')}</li>` : '';
    UI.modal({
      title: 'Importar requisitos', size: 'modal-lg',
      iconHtml: `<div class="modal-icon">${icon('upload')}</div>`,
      subtitle: `${esc(f.name)}${pv.origem ? ` · exportado por ${esc(pv.origem)}` : ''}${pv.em ? ` em ${UI.fmtDateTime(pv.em)}` : ''}`,
      body: `<div class="imp-stats">
          <div><span class="imp-n">${pv.total}</span><span>${pv.total === 1 ? 'requisito no arquivo' : 'requisitos no arquivo'}</span></div>
          <div><span class="imp-n">${pv.repetidos.length}</span><span>${pv.repetidos.length === 1 ? 'já existe aqui' : 'já existem aqui'}</span></div>
          <div><span class="imp-n">${nFalta}</span><span>${nFalta === 1 ? 'particularidade nova' : 'particularidades novas'}</span></div>
        </div>
        <p class="imp-p">Eles entram <b>no fim da biblioteca</b>, numerados a partir do <b class="mono">REQ-${String(seq + 1).padStart(3, '0')}</b>, sem projeto. O código antigo fica registrado no histórico de cada um.</p>
        ${pv.repetidos.length ? `<div class="imp-choice"><div class="imp-choice-t">${icon('copy')}${UI.plural(pv.repetidos.length, 'requisito tem', 'requisitos têm')} o mesmo nome, bloco e jornada de um que já existe aqui</div>
          <label><input type="radio" name="ri-rep" value="ignorar" checked><span><b>Não importar os repetidos</b><small>${esc(pv.repetidos.slice(0, 4).join(' · '))}${pv.repetidos.length > 4 ? ` e mais ${pv.repetidos.length - 4}` : ''}</small></span></label>
          <label><input type="radio" name="ri-rep" value="copiar"><span><b>Importar mesmo assim, como cópia</b><small>Entram com “(importado)” no fim do nome.</small></span></label></div>` : ''}
        ${nFalta ? `<div class="imp-warn">${icon('alert')}<div><b>O arquivo usa nomes que não existem nesta máquina.</b> Depois da importação, abre a tela de ajuste para você decidir, em lote, se cria cada um aqui, troca por um que já existe ou não usa.
          <ul>${lista('Jornadas', falta.sections)}${lista('Blocos', falta.blocos)}${lista('Ramos', falta.ramos)}</ul></div></div>` : ''}`,
      foot: `<button class="btn" data-close>Cancelar</button><button class="btn btn-primary" data-ok>${icon('upload')}Importar</button>`,
      onMount(m) {
        m.el.querySelector('[data-ok]').onclick = () => {
          const rep = m.el.querySelector('input[name="ri-rep"]:checked');
          let res;
          try { res = Store.importRequirements(text, { repetidos: rep ? rep.value : 'ignorar', arquivo: f.name }); }
          catch (e) { UI.toast('Não foi possível importar: ' + e.message, 'error'); return; }
          m.close();
          if (!res.criados) { UI.toast('Nenhum requisito importado: todos já existiam aqui', 'info', { timeout: 6000 }); return; }
          UI.toast(`${UI.plural(res.criados, 'requisito importado', 'requisitos importados')}${res.ignorados.length ? ` (${res.ignorados.length} repetidos ficaram de fora)` : ''}`, 'success', { timeout: 6000 });
          go('#/importacao/' + res.lote);
        };
      },
    });
  });

  /* ------------------------------------------------------------------ */
  /* Tela: Ajustar importação (#/importacao/:lote)                       */
  /* ------------------------------------------------------------------ */
  function ImportView(lote) {
    const reqsLote = () => Store.state.requirements.filter(r => r.importacao && r.importacao.lote === lote);
    const info = Store.importLotes().find(l => l.lote === lote);
    if (!info) return NotFound('Importação já concluída', 'Os requisitos dessa importação já estão na biblioteca como os demais.');
    const st = vs.imp[lote] || (vs.imp[lote] = { sel: new Set(), dec: {} });
    const codes = reqsLote().map(r => r.code);

    const html = `
      <div class="ds-page-head">
        <div class="grow" style="min-width:0">
          <div class="eyebrow">${icon('upload')}Importação de requisitos</div>
          <h1>Ajustar requisitos importados</h1>
          <p>${esc(info.arquivo || 'Arquivo de requisitos')}${info.origem ? ` · de ${esc(info.origem)}` : ''} · importado ${UI.relative(info.em)} · <span class="mono">${esc(codes[0])}</span>${codes.length > 1 ? ` a <span class="mono">${esc(codes[codes.length - 1])}</span>` : ''}</p>
        </div>
        <div class="row gap-2"><a class="btn" href="#/requisitos">${icon('list')}Biblioteca</a>
          <button class="btn btn-primary" data-act="done">${icon('check')}Concluir importação</button></div>
      </div>
      <div id="im-pend"></div>
      <div class="card">
        <div class="card-head"><div><h3>Requisitos importados</h3>
          <p class="subtle small">Selecione e ajuste em lote: bloco, jornadas, ramos, sistema core e cotador.</p></div></div>
        <div id="im-bulk"></div>
        <div id="im-list"></div>
      </div>`;

    const opcoes = (k, nome) => {
      const lista = k === 'sections' ? Store.SECTIONS : k === 'blocos' ? Store.state.blocos : Store.state.ramos;
      const tipo = { sections: 'jornada', blocos: 'bloco', ramos: 'ramo' }[k];
      const cur = st.dec[k + '|' + nome] || 'criar';
      return `<select class="select select-sm" data-dec="${k}" data-nome="${esc(nome)}" aria-label="O que fazer com ${esc(nome)}">
        <option value="criar" ${cur === 'criar' ? 'selected' : ''}>Criar ${tipo} “${esc(nome)}” aqui</option>
        ${lista.length ? `<optgroup label="Usar ${tipo === 'jornada' ? 'a jornada' : 'o ' + tipo} que já existe">${lista.map(x => `<option value="${x.id}" ${cur === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</optgroup>` : ''}
        <option value="ignorar" ${cur === 'ignorar' ? 'selected' : ''}>Não usar</option></select>`;
    };

    function paintPend(root) {
      const p = Store.importPendencias(lote), box = $('#im-pend', root);
      const linhas = [['sections', 'Jornada', 'layers'], ['blocos', 'Bloco', 'box'], ['ramos', 'Ramo', 'tag']]
        .flatMap(([k, rot, ic]) => p[k].map(x => ({ k, rot, ic, ...x })));
      if (!linhas.length) { box.innerHTML = ''; return; }
      box.innerHTML = `<div class="card imp-pend">
        <div class="card-head"><div><h3>${icon('alert')}Particularidades do arquivo</h3>
          <p class="subtle small">Estes nomes vêm da outra máquina e não existem aqui. Decida uma vez e vale para todos os requisitos que usam cada um.</p></div></div>
        <div class="table-wrap"><table class="table"><thead><tr><th>Tipo</th><th>Nome no arquivo</th><th>Requisitos</th><th>O que fazer aqui</th></tr></thead>
        <tbody>${linhas.map(x => `<tr><td class="nowrap">${icon(x.ic)} ${x.rot}</td><td class="strong">${esc(x.name)}</td><td>${x.n}</td><td>${opcoes(x.k, x.name)}</td></tr>`).join('')}</tbody></table></div>
        <div class="table-foot row gap-2" style="justify-content:flex-end"><button class="btn btn-primary" data-act="apply">${icon('check')}Aplicar nos ${UI.plural(new Set(reqsLote().filter(r => r.importacao.pendente).map(r => r.id)).size, 'requisito', 'requisitos')}</button></div>
      </div>`;
    }

    function paintList(root) {
      const rs = reqsLote(), box = $('#im-list', root);
      [...st.sel].forEach(id => { if (!rs.some(r => r.id === id)) st.sel.delete(id); });
      const all = rs.length && rs.every(r => st.sel.has(r.id));
      const pendTxt = p => p ? [...p.sections.map(n => 'jornada ' + n), ...(p.bloco ? ['bloco ' + p.bloco] : []), ...p.ramos.map(n => 'ramo ' + n)] : [];
      box.innerHTML = `<div class="table-wrap"><table class="table"><thead><tr>
        <th class="w-check"><input type="checkbox" class="cb" data-all ${all ? 'checked' : ''} aria-label="Selecionar todos"></th>
        <th>Código</th><th>Requisito</th><th>Bloco</th><th>Jornadas</th><th>Ramo</th><th>Core</th><th>Cotador</th></tr></thead>
        <tbody>${rs.map(r => { const pend = pendTxt(r.importacao.pendente); return `<tr class="${st.sel.has(r.id) ? 'selected' : ''}">
          <td class="w-check"><input type="checkbox" class="cb" data-sel="${r.id}" ${st.sel.has(r.id) ? 'checked' : ''} aria-label="Selecionar ${esc(r.code)}"></td>
          <td class="mono subtle nowrap"><a href="#/requisito/${r.id}">${esc(r.code)}</a>${r.importacao.codigoOrigem ? `<div class="desc-snip">era ${esc(r.importacao.codigoOrigem)}</div>` : ''}</td>
          <td class="req-cell"><span class="strong">${esc(r.name)}</span>${pend.length ? `<div class="imp-pend-tag">${icon('alert')}Falta decidir: ${esc(pend.join(', '))}</div>` : ''}</td>
          <td>${UI.blocoBadge(r.bloco)}</td>
          <td class="lib-secs">${r.sections.length ? UI.sectionBadges(r.sections) : '<span class="badge badge-warning">Sem jornada</span>'}</td>
          <td>${UI.ramoBadges(r.ramos, 'Todos', { max: 2 })}</td>
          <td>${coreBadge(r.core)}</td><td>${cotBadge(r.cotador)}</td></tr>`; }).join('')}</tbody></table></div>`;
      paintBulk(root);
    }

    function paintBulk(root) {
      const n = st.sel.size;
      $('#im-bulk', root).innerHTML = n ? `<div class="bulk-bar"><span class="strong">${UI.plural(n, 'selecionado', 'selecionados')}</span>
        <button class="btn btn-sm" data-bulk="bloco">${icon('box')}Bloco</button>
        <button class="btn btn-sm" data-bulk="addSec">${icon('plus')}Incluir jornada</button>
        <button class="btn btn-sm" data-bulk="delSec">${icon('x')}Tirar jornada</button>
        ${Store.state.ramos.length ? `<button class="btn btn-sm" data-bulk="addRamo">${icon('plus')}Incluir ramo</button><button class="btn btn-sm" data-bulk="delRamo">${icon('x')}Tirar ramo</button>` : ''}
        <button class="btn btn-sm" data-bulk="core">${icon('layers')}Sistema core</button>
        <button class="btn btn-sm" data-bulk="cotador">${icon('grid')}Cotador</button>
        <button class="btn btn-sm btn-ghost" data-bulk="clear">Limpar seleção</button></div>` : '';
    }

    function aplicarLote(root, acao, rotulo) {
      const res = Store.bulkEditRequirements([...st.sel], acao);
      if (res.erros.length) UI.toast(`${UI.plural(res.erros.length, 'requisito não mudou', 'requisitos não mudaram')}: ${res.erros.slice(0, 2).join(' · ')}${res.erros.length > 2 ? '…' : ''}`, 'error', { timeout: 9000 });
      if (res.ok) UI.toast(`${rotulo}: ${UI.plural(res.ok, 'requisito alterado', 'requisitos alterados')}`);
      else if (!res.erros.length) UI.toast('Nada mudou: os selecionados já estavam assim', 'info');
      paintList(root);
    }

    function bulkMenu(root, t) {
      const k = t.dataset.bulk;
      const sim = [{ v: true, l: 'Sim' }, { v: false, l: 'Não' }, { v: null, l: 'Não informado' }];
      const itens = {
        bloco: () => [...Store.state.blocos.map(b => ({ icon: 'box', label: b.name, onClick: () => aplicarLote(root, { bloco: b.id }, 'Bloco ' + b.name) })), '-', { icon: 'x', label: 'Sem bloco', onClick: () => aplicarLote(root, { bloco: '' }, 'Sem bloco') }],
        addSec: () => Store.SECTIONS.map(s => ({ icon: 'plus', label: 'Incluir ' + s.name, onClick: () => aplicarLote(root, { addSec: s.id }, 'Jornada ' + s.name + ' incluída') })),
        delSec: () => Store.SECTIONS.map(s => ({ icon: 'x', label: 'Tirar ' + s.name, onClick: () => aplicarLote(root, { delSec: s.id }, 'Jornada ' + s.name + ' retirada') })),
        addRamo: () => Store.state.ramos.map(x => ({ icon: 'plus', label: 'Incluir ' + x.name, onClick: () => aplicarLote(root, { addRamo: x.id }, 'Ramo ' + x.name + ' incluído') })),
        delRamo: () => Store.state.ramos.map(x => ({ icon: 'x', label: 'Tirar ' + x.name, onClick: () => aplicarLote(root, { delRamo: x.id }, 'Ramo ' + x.name + ' retirado') })),
        core: () => sim.map(o => ({ icon: o.v === true ? 'check' : o.v === false ? 'x' : 'info', label: 'Existe no core: ' + o.l, onClick: () => aplicarLote(root, { core: o.v }, 'Sistema core') })),
        cotador: () => sim.map(o => ({ icon: o.v === true ? 'check' : o.v === false ? 'x' : 'info', label: 'Existe no cotador: ' + o.l, onClick: () => aplicarLote(root, { cotador: o.v }, 'Cotador') })),
      }[k];
      const lista = itens ? itens() : [];
      if (!lista.filter(x => x !== '-').length) { UI.toast(k === 'bloco' ? 'Não há blocos cadastrados. Crie em Configurações.' : 'Nada para escolher', 'info'); return; }
      UI.openMenu(t, lista);
    }

    async function concluir() {
      const pend = reqsLote().filter(r => r.importacao.pendente).length;
      const ok = await UI.confirm(pend
        ? { title: 'Concluir com nomes sem decisão?', message: `${UI.plural(pend, 'requisito ainda tem', 'requisitos ainda têm')} jornada, bloco ou ramo do arquivo sem decisão. Se concluir agora, esses nomes são descartados (o requisito fica sem eles).`, confirmText: 'Concluir mesmo assim' }
        : { title: 'Concluir a importação?', message: 'Os requisitos ficam na biblioteca como os demais. O histórico de cada um continua registrando de onde ele veio.', confirmText: 'Concluir' });
      if (!ok) return;
      Store.concluirImportacao(lote);
      delete vs.imp[lote];
      UI.toast('Importação concluída');
      go('#/requisitos');
    }

    return {
      title: 'Ajustar importação', crumbs: [{ label: 'Biblioteca de requisitos', href: '#/requisitos' }, { label: 'Ajustar importação' }],
      html,
      mount(root) {
        paintPend(root); paintList(root);
        root.addEventListener('change', e => {
          const s = e.target;
          if (s.matches('[data-dec]')) { st.dec[s.dataset.dec + '|' + s.dataset.nome] = s.value; return; }
          if (s.matches('[data-all]')) { reqsLote().forEach(r => s.checked ? st.sel.add(r.id) : st.sel.delete(r.id)); paintList(root); return; }
          if (s.matches('[data-sel]')) { s.checked ? st.sel.add(s.dataset.sel) : st.sel.delete(s.dataset.sel); s.closest('tr').classList.toggle('selected', s.checked); const all = $('[data-all]', root); const rs = reqsLote(); all.checked = rs.every(r => st.sel.has(r.id)); paintBulk(root); }
        });
        root.addEventListener('click', e => {
          const t = e.target.closest('[data-act],[data-bulk]');
          if (!t) return;
          if (t.dataset.act === 'apply') {
            const dec = { sections: {}, blocos: {}, ramos: {} };
            $$('[data-dec]', root).forEach(s => { dec[s.dataset.dec][s.dataset.nome] = s.value; });
            const n = Store.resolveImportacao(lote, dec);
            st.dec = {};
            UI.toast(n ? `Particularidades aplicadas em ${UI.plural(n, 'requisito', 'requisitos')}` : 'Particularidades resolvidas');
            paintPend(root); paintList(root);
          }
          else if (t.dataset.act === 'done') concluir();
          else if (t.dataset.bulk === 'clear') { st.sel.clear(); paintList(root); }
          else if (t.dataset.bulk) { e.stopPropagation(); bulkMenu(root, t); }
        });
      },
    };
  }

  async function deleteReqFlow(r, after) {
    const projs = Store.projectsOfReq(r.id);
    const ok = await UI.confirm({
      title: `Excluir ${r.code}?`,
      message: `“${esc(r.name)}” será removido da biblioteca${projs.length ? ` e de ${UI.plural(projs.length, 'projeto', 'projetos')} (${esc(projs.map(x => x.project.name).join(', '))})` : ''}. Essa ação não pode ser desfeita.`,
      confirmText: 'Excluir requisito', danger: true,
    });
    if (!ok) return;
    Store.deleteRequirement(r.id);
    UI.toast(`${r.code} excluído`);
    after && after();
  }

  /* ------------------------------------------------------------------ */
  /* Tela: Requisito (cadastro / edição / histórico)                    */
  /* ------------------------------------------------------------------ */
  function ReqView(id, query) {
    const isNew = !id;
    const r = id ? Store.getReq(id) : null;
    if (id && !r) return NotFound('Requisito não encontrado', 'Ele pode ter sido excluído.');
    // Cópia: #/requisito/novo?copia=<id> abre o formulário preenchido, ainda não salvo
    const src = isNew && query.get('copia') ? Store.getReq(query.get('copia')) : null;
    // Aberto pelo projeto (#/requisito/novo?projeto=<id>): ao salvar, já aloca no projeto
    const forProj = isNew && query.get('projeto') ? Store.getProject(query.get('projeto')) : null;
    const initSections = r ? r.sections : src ? src.sections : (query.get('secao') || '').split(',').filter(x => Store.SECTION_MAP[x]);
    const initRamos = r ? r.ramos : src ? src.ramos : (query.get('ramo') || '').split(',').filter(x => Store.getRamo(x));
    const initBloco = r ? r.bloco : src ? src.bloco : (Store.getBloco(query.get('bloco')) ? query.get('bloco') : null);
    const initial = { name: r?.name || '', sections: initSections.slice(), ramos: initRamos.slice(), bloco: initBloco || null, core: r ? Store.coreValue(r.core) : src ? Store.coreValue(src.core) : null,
      cotador: r ? Store.coreValue(r.cotador) : src ? Store.coreValue(src.cotador) : null, description: r?.description || '' };
    let blocoSel = initial.bloco, coreSel = initial.core, cotSel = initial.cotador;
    const prefill = src ? { name: src.name, description: src.description } : initial;
    let dirty = !!src;

    const html = `
      <div class="ds-page-head">
        <div class="grow" style="min-width:0">
          <div class="eyebrow">${icon(src ? 'copy' : 'file')}${r ? `<span class="mono">${esc(r.code)}</span>` : src ? `Cópia de <span class="mono">${esc(src.code)}</span>` : 'Novo requisito'}</div>
          <h1 class="ellipsis" id="rq-title">${r ? esc(r.name) : src ? 'Duplicar requisito' : 'Cadastrar requisito'}</h1>
          ${forProj ? `<p class="rq-forproj">${icon('link')}<span>Ao salvar, o requisito entra na biblioteca e é <b>alocado no projeto ${esc(forProj.name)}</b> em todas as jornadas marcadas.</span></p>` : ''}
          ${r ? `<p>Última alteração ${UI.relative(r.updatedAt)} · ${UI.fmtDateTime(r.updatedAt)}</p>` : src ? '<p>Os dados foram copiados. Ajuste o nome ou a jornada e salve para criar o novo requisito.</p>' : '<p>Descreva o requisito uma vez e reaproveite em todos os projetos.</p>'}
        </div>
        ${r ? `<div class="row gap-2">
          <button class="btn" data-act="duplicate">${icon('copy')}Duplicar</button>
          <button class="btn" data-act="alloc">${icon('link')}Alocar em projeto</button>
          <button class="btn btn-icon" data-act="menu" aria-label="Mais ações">${icon('more')}</button></div>` : ''}
      </div>
      <div class="req-layout">
        <form class="card req-form" id="rq-form" novalidate>
          <div class="card-body">
            <div class="field">
              <label class="label" for="rq-name">Nome do requisito <span class="req">*</span></label>
              <input class="input input-lg" id="rq-name" maxlength="160" placeholder="Ex.: Campo Nome do segurado" value="${esc(prefill.name)}" ${isNew ? 'autofocus' : ''}>
              <div class="field-error hidden" id="rq-name-err">Informe o nome do requisito.</div>
              <div class="dup-error hidden" id="rq-dup-err"></div>
              <div class="hint hidden" id="rq-dup"></div>
            </div>
            <div class="field">
              <div class="row" style="justify-content:space-between"><label class="label">Bloco <span class="subtle xs" style="font-weight:500">— onde o requisito fica amarrado (ex.: Nome do corretor → Dados do corretor)</span></label>
                <a class="xs ramo-cfg" href="#/configuracoes">${icon('settings')} Gerenciar blocos</a></div>
              <div id="rq-bloco-box">${blocoPicker(initial.bloco)}</div>
            </div>
            <div class="field">
              <label class="label">Jornada <span class="req">*</span> <span class="subtle xs" style="font-weight:500">— selecione uma ou mais jornadas</span></label>
              <div id="rq-secs">${sectionChips(initial.sections, { name: 'rq' })}</div>
              <div class="field-error hidden" id="rq-sec-err">Selecione ao menos uma jornada.</div>
            </div>
            ${ramoField(initial.ramos, { name: 'rq-ramo', hint: 'Deixe sem marcar para o requisito valer para <b>todos os ramos</b> (requisito geral).' })}
            <div class="field">
              <label class="label">Existe no sistema core? <span class="subtle xs" style="font-weight:500">— o requisito já está atendido pelo sistema core</span></label>
              <div class="row gap-2 row-wrap">${corePicker(initial.core)}<span class="subtle xs" id="rq-core-hint">${initial.core === null ? 'Não informado' : 'Clique de novo na opção marcada para deixar sem informar'}</span></div>
            </div>
            <div class="field">
              <label class="label">Existe no cotador? <span class="subtle xs" style="font-weight:500">— o requisito já está atendido pelo cotador</span></label>
              <div class="row gap-2 row-wrap">${ynPicker('rq-cot', 'cot', initial.cotador, 'Existe no cotador')}<span class="subtle xs" id="rq-cot-hint">${initial.cotador === null ? 'Não informado' : 'Clique de novo na opção marcada para deixar sem informar'}</span></div>
            </div>
            <div class="field">
              <div class="row" style="justify-content:space-between"><label class="label" id="rq-desc-label">Descrição do requisito</label><span class="subtle xs" id="rq-count"></span></div>
              <div id="rq-desc" aria-labelledby="rq-desc-label"></div>
            </div>
          </div>
          <div class="form-foot">
            <span class="dirty-flag hidden" id="rq-dirty"><span class="dot"></span>Alterações não salvas</span>
            <span class="subtle xs hide-sm"><kbd>Ctrl</kbd> + <kbd>S</kbd> para salvar</span>
            <span class="grow"></span>
            <a class="btn btn-ghost" href="${r ? '#/requisitos' : '#/requisitos'}" data-act="cancel">${r ? 'Voltar' : 'Cancelar'}</a>
            ${isNew ? `<button type="button" class="btn" data-act="save-new">Salvar e criar outro</button>` : ''}
            <button type="submit" class="btn btn-primary" id="rq-save">${icon('save')}${isNew ? 'Salvar requisito' : 'Salvar alterações'}</button>
          </div>
        </form>
        <aside class="req-side" id="rq-side"></aside>
      </div>`;

    function side(root) {
      const box = $('#rq-side', root);
      if (!r) {
        box.innerHTML = `<div class="card card-pad tip-card">
          <div class="row gap-2 strong">${icon('info')}Como funciona</div>
          <ul>
            <li>Um requisito pode pertencer a <b>várias jornadas</b> — ex.: “Campo nome” em Cotação, Proposta e Impressão.</li>
            <li>Depois de salvo, aloque-o em <b>quantos projetos</b> quiser, escolhendo as jornadas que se aplicam em cada um.</li>
            <li>Toda alteração fica registrada no <b>histórico</b>, com o que mudou.</li>
          </ul>
          <a class="btn btn-sm mt-2" href="#/aprender/criar-requisito">${icon('sparkles')}Ver o vídeo: criar um requisito</a></div>`;
        return;
      }
      const projs = Store.projectsOfReq(r.id);
      const hist = r.history.filter(h => vs.hist === 'all' || (vs.hist === 'content' ? h.type !== 'alloc' : h.type === 'alloc'));
      box.innerHTML = `
        <div class="card">
          <div class="card-head"><h3>Informações</h3></div>
          <dl class="meta">
            <dt>Código</dt><dd class="mono">${esc(r.code)}</dd>
            <dt>Criado em</dt><dd>${UI.fmtDateTime(r.createdAt)}</dd>
            <dt>Última alteração</dt><dd>${UI.fmtDateTime(r.updatedAt)}</dd>
            <dt>Jornadas</dt><dd>${UI.sectionBadges(r.sections)}</dd>
            <dt>Bloco</dt><dd>${UI.blocoBadge(r.bloco)}</dd>
            <dt>Ramo</dt><dd>${UI.ramoBadges(r.ramos, 'Todos os ramos')}</dd>
            <dt>Sistema core</dt><dd>${r.core === null || r.core === undefined ? '<span class="subtle">Não informado</span>' : coreBadge(r.core)}</dd>
            <dt>Cotador</dt><dd>${r.cotador === null || r.cotador === undefined ? '<span class="subtle">Não informado</span>' : cotBadge(r.cotador)}</dd>
          </dl>
        </div>
        ${commentsCard(r)}
        <div class="card">
          <div class="card-head"><h3>Projetos e status <span class="count-pill">${projs.length}</span></h3>
            <button class="btn btn-sm btn-ghost" data-act="alloc">${icon('plus')}Alocar</button></div>
          ${projs.length ? `<ul class="proj-list">${projs.map(({ project, alloc }) => `
            <li><div class="grow" style="min-width:0"><a class="strong ellipsis" href="#/projeto/${project.id}">${esc(project.name)}</a>
              <div class="mt-2">${UI.sectionBadges(alloc.sections)}</div>
              <div class="mt-2 row gap-2 row-wrap">${statusBadge(Store.statusOf(project, r.id), { button: true, id: r.id, pid: project.id })}${alloc.backlog ? `<span class="badge badge-backlog">${icon('archive')}Backlog</span>` : ''}</div>
              ${reqProdutos(project, r)}</div>
              <button class="btn btn-ghost btn-icon btn-sm" data-edit-alloc="${project.id}" aria-label="Editar alocação" data-tip="Editar jornadas">${icon('edit')}</button></li>`).join('')}</ul>`
            : `<div class="side-empty">Ainda não está em nenhum projeto. O status do requisito é dado em cada projeto em que ele for alocado.</div>`}
        </div>
        <div class="card">
          <div class="card-head"><h3>${icon('history')} Histórico</h3>
            <div class="segmented seg-sm">${[['all', 'Tudo'], ['content', 'Conteúdo'], ['alloc', 'Alocações']].map(([k, l]) => `<button data-hist="${k}" class="${vs.hist === k ? 'active' : ''}">${l}</button>`).join('')}</div></div>
          <div class="card-body">${hist.length ? `<div class="timeline">${hist.map(historyItem).join('')}</div>` : '<div class="side-empty" style="padding:0">Nenhum registro neste filtro.</div>'}</div>
        </div>`;
    }

    function historyItem(h) {
      const ic = h.type === 'create' ? 'plus' : h.type === 'alloc' ? 'link' : 'edit';
      let body = '';
      if (h.type === 'edit') body = (Array.isArray(h.changes) ? h.changes : []).map(c => {
        if (c.field === 'name' || c.field === 'core' || c.field === 'cotador' || c.field === 'status' || c.field === 'prioridade') return `<div class="chg"><div class="chg-label">${esc(c.label)}</div><div><del>${esc(c.from)}</del> ${icon('arrowRight', 'chg-arrow')} <ins>${esc(c.to)}</ins></div></div>`;
        if (c.field === 'sections') {
          const add = c.to.filter(x => !c.from.includes(x)), rem = c.from.filter(x => !c.to.includes(x));
          return `<div class="chg"><div class="chg-label">${esc(c.label)}</div><div class="row row-wrap gap-1">
            ${add.map(s => `<span class="badge badge-success">+ ${esc(Store.SECTION_MAP[s]?.name)}</span>`).join('')}
            ${rem.map(s => `<span class="badge badge-danger"><s>${esc(Store.SECTION_MAP[s]?.name)}</s></span>`).join('')}</div></div>`;
        }
        if (c.field === 'bloco') {
          const nm = id => id ? (Store.getBloco(id)?.name || (c.names && c.names[id]) || 'bloco excluído') : 'Sem bloco';
          return `<div class="chg"><div class="chg-label">${esc(c.label)}</div><div><del>${esc(nm(c.from))}</del> ${icon('arrowRight', 'chg-arrow')} <ins>${esc(nm(c.to))}</ins></div></div>`;
        }
        if (c.field === 'ramos') {
          const nm = id => Store.getRamo(id)?.name || (c.names && c.names[id]) || 'ramo excluído';
          const add = c.to.filter(x => !c.from.includes(x)), rem = c.from.filter(x => !c.to.includes(x));
          return `<div class="chg"><div class="chg-label">${esc(c.label)}</div><div class="row row-wrap gap-1">
            ${add.map(x => `<span class="badge badge-success">+ ${esc(nm(x))}</span>`).join('')}
            ${rem.map(x => `<span class="badge badge-danger"><s>${esc(nm(x))}</s></span>`).join('')}
            ${!c.to.length ? '<span class="subtle xs">agora vale para todos os ramos</span>' : ''}</div></div>`;
        }
        if (c.field === 'description') {
          const tFrom = RichText.toText(c.from), tTo = RichText.toText(c.to);
          if (tFrom === tTo) return `<div class="chg"><div class="chg-label">${esc(c.label)}</div><div class="subtle">Somente a formatação foi alterada (negrito, listas, cores…).</div></div>`;
          const d = UI.lineDiff(tFrom, tTo);
          const a = d.filter(x => x.k === 'add').length, rm = d.filter(x => x.k === 'del').length;
          return `<details class="chg"><summary><span class="chg-label" style="display:inline">${esc(c.label)}</span> <span class="diff-stat"><span class="plus">+${a}</span> <span class="minus">−${rm}</span> linhas</span> · ver diferenças</summary>
            <pre class="diff">${d.map(x => `<span class="dl ${x.k}">${x.k === 'add' ? '+' : x.k === 'del' ? '−' : ' '} ${esc(x.t) || ' '}</span>`).join('')}</pre></details>`;
        }
        return '';
      }).join('');
      if (h.type === 'alloc' && h.sections && h.sections.length) body = `<div class="mt-2">${UI.sectionBadges(h.sections)}</div>`;
      return `<div class="tl-item"><div class="tl-dot ${h.type}">${icon(ic)}</div>
        <div style="min-width:0"><div class="tl-head">${esc(h.summary)}</div><div class="tl-time" title="${UI.fmtDateTime(h.at)}">${UI.fmtDateTime(h.at)} · ${UI.relative(h.at)}${h.by ? ` · <span class="tl-by">${esc(h.by)}</span>` : ''}</div>${body}</div></div>`;
    }

    const view = {
      title: r ? r.code : 'Novo requisito',
      crumbs: forProj ? [{ label: 'Projetos', href: '#/' }, { label: forProj.name, href: '#/projeto/' + forProj.id }, { label: 'Novo requisito' }]
        : [{ label: 'Biblioteca', href: '#/requisitos' }, { label: r ? `${r.code} · ${r.name}` : 'Novo requisito' }],
      html,
      isDirty: () => dirty,
      mount(root) {
        side(root);
        const name = $('#rq-name', root), form = $('#rq-form', root);
        // Editor com formatação. A base de comparação é a descrição salva já normalizada,
        // para que abrir um texto antigo (sem formatação) não conte como alteração.
        const initialDesc = RichText.sanitize(RichText.toHtml(initial.description));
        const editor = RichText.mount($('#rq-desc', root), {
          value: prefill.description,
          placeholder: 'Descreva o requisito em detalhes: regras de negócio, validações, comportamento esperado, exceções, exemplos…',
          onChange: () => { counter(); check(); },
        });
        const desc = { get value() { return editor.getHTML(); } };
        const flag = $('#rq-dirty', root), count = $('#rq-count', root), dupHint = $('#rq-dup', root);

        function counter() { const t = editor.getText(); const words = t.trim() ? t.trim().split(/\s+/).length : 0; count.textContent = `${UI.plural(words, 'palavra', 'palavras')} · ${t.length} caracteres`; }
        // Se a descrição não mudou, mantém exatamente o que estava salvo (não converte texto antigo à toa)
        const descValue = () => { const h = desc.value; return h === initialDesc ? initial.description : h; };
        const values = () => ({ name: name.value, sections: Store.sectionOrder(readChips(root, 'rq')), ramos: Store.ramoOrder(readChips(root, 'rq-ramo')), bloco: blocoSel || null, core: coreSel, cotador: cotSel, description: descValue() });
        function check() {
          const v = values();
          dirty = !!src || v.name.trim() !== initial.name || v.sections.join() !== initial.sections.join() || v.ramos.join() !== Store.ramoOrder(initial.ramos).join() || (v.bloco || null) !== (initial.bloco || null) || v.core !== initial.core || v.cotador !== initial.cotador || desc.value !== initialDesc;
          flag.classList.toggle('hidden', !dirty);
        };
        // Mesmo nome + mesma jornada = bloqueado. Mesmo nome em outra jornada = só um aviso.
        const dupErr = $('#rq-dup-err', root);
        const dupCheck = () => {
          const v = values();
          const conflict = Store.findNameConflict(v.name, v.sections, r?.id, v.bloco);
          dupErr.classList.toggle('hidden', !conflict);
          name.classList.toggle('is-invalid', !!conflict);
          if (conflict) dupErr.innerHTML = `${icon('alert')}<span>Já existe <a href="#/requisito/${conflict.req.id}">${esc(conflict.req.code)}</a> com esse nome em <b>${esc(secNames(conflict.shared))}</b>${v.bloco || conflict.req.bloco ? `, no bloco <b>${esc(blocoName(v.bloco))}</b>` : ''}. Mude pelo menos uma letra do nome, tire ${conflict.shared.length > 1 ? 'essas jornadas' : 'essa jornada'} do tipo ou escolha outro bloco.</span>`;
          const others = !conflict && v.name.trim() ? Store.sameNameOtherTypes(v.name, r?.id) : [];
          dupHint.classList.toggle('hidden', !others.length);
          if (others.length) dupHint.innerHTML = `${icon('info')} Há um requisito com esse nome em outra jornada ou bloco: ${others.map(o => `<a href="#/requisito/${o.id}">${esc(o.code)}</a> (${esc(secNames(o.sections))}${Store.state.blocos.length ? ' · ' + esc(blocoName(o.bloco)) : ''})`).join(', ')}. Pode salvar.`;
          return conflict;
        };
        counter();
        if (src) { flag.classList.remove('hidden'); dupCheck(); setTimeout(() => { name.focus(); name.select(); }, 40); }

        name.addEventListener('input', () => { $('#rq-name-err', root).classList.add('hidden'); name.classList.remove('is-invalid'); check(); dupCheck(); });
        bindChips(root, 'rq', v => { if (v.length) $('#rq-sec-err', root).classList.add('hidden'); check(); dupCheck(); });
        bindChips(root, 'rq-ramo', () => check());
        $('#rq-core', root).addEventListener('click', e => {
          const b = e.target.closest('[data-core]'); if (!b) return;
          const val = b.dataset.core === 'sim';
          coreSel = coreSel === val ? null : val;
          $$('[data-core]', root).forEach(x => { const on = (x.dataset.core === 'sim') === coreSel && coreSel !== null; x.classList.toggle('active', on); x.setAttribute('aria-checked', on); });
          $('#rq-core-hint', root).textContent = coreSel === null ? 'Não informado' : 'Clique de novo na opção marcada para deixar sem informar';
          check();
        });
        $('#rq-cot', root).addEventListener('click', e => {
          const b = e.target.closest('[data-cot]'); if (!b) return;
          const val = b.dataset.cot === 'sim';
          cotSel = cotSel === val ? null : val;
          $$('[data-cot]', root).forEach(x => { const on = (x.dataset.cot === 'sim') === cotSel && cotSel !== null; x.classList.toggle('active', on); x.setAttribute('aria-checked', on); });
          $('#rq-cot-hint', root).textContent = cotSel === null ? 'Não informado' : 'Clique de novo na opção marcada para deixar sem informar';
          check();
        });
        // Bloco: escolha única + criar um bloco novo sem sair do cadastro
        const blocoBox = $('#rq-bloco-box', root);
        const paintBloco = () => { blocoBox.innerHTML = blocoPicker(blocoSel); };
        const bselOpen = open => {
          const pop = $('.bsel-pop', blocoBox), btn = $('#rq-bloco', blocoBox); if (!pop) return;
          pop.classList.toggle('hidden', !open); btn.setAttribute('aria-expanded', open);
          if (open) { const q = $('[data-bsel-q]', pop); if (q) { q.value = ''; filterB(''); q.focus(); } const on = $('.bsel-opt.on', pop); if (on) on.scrollIntoView({ block: 'nearest' }); }
        };
        const filterB = q => { const t = UI.normalizeText(q.trim()); let any = false;
          $$('.bsel-opt', blocoBox).forEach(o => { const ok = !t || o.dataset.q.includes(t); o.classList.toggle('hidden', !ok); any = any || ok; });
          $('.bsel-empty', blocoBox).classList.toggle('hidden', any); };
        blocoBox.addEventListener('input', e => { if (e.target.matches('[data-bsel-q]')) filterB(e.target.value); });
        const outside = e => { if (!blocoBox.isConnected) { document.removeEventListener('click', outside); return; } if (!e.target.closest('[data-bsel]')) bselOpen(false); };
        document.addEventListener('click', outside);
        blocoBox.addEventListener('click', e => {
          if (e.target.closest('#rq-bloco')) { bselOpen($('.bsel-pop', blocoBox).classList.contains('hidden')); return; }
          const pick = e.target.closest('[data-bloco-pick]');
          if (pick) { blocoSel = pick.dataset.blocoPick || null; paintBloco(); check(); dupCheck(); $('#rq-bloco', blocoBox).focus(); return; }
          if (e.target.closest('[data-bloco-new]')) { bselOpen(false); const f = $('[data-bloco-form]', blocoBox); f.classList.remove('hidden'); $('[data-bloco-name]', f).focus(); return; }
          if (e.target.closest('[data-bloco-cancel]')) { $('[data-bloco-form]', blocoBox).classList.add('hidden'); return; }
          if (e.target.closest('[data-bloco-create]')) createBlocoInline();
        });
        const createBlocoInline = () => {
          const f = $('[data-bloco-form]', blocoBox), err = $('[data-bloco-err]', f);
          try { const b = Store.createBloco($('[data-bloco-name]', f).value); blocoSel = b.id; paintBloco(); check(); dupCheck(); UI.toast(`Bloco “${b.name}” criado`); }
          catch (er) { err.textContent = er.message; err.classList.remove('hidden'); }
        };
        // Enter no nome do bloco cria o bloco (e não salva o requisito)
        blocoBox.addEventListener('keydown', e => {
          if (e.key === 'Enter' && e.target.matches('[data-bloco-name]')) { e.preventDefault(); createBlocoInline(); return; }
          // Lista suspensa pelo teclado: setas navegam, Enter escolhe, Esc fecha
          const pop = $('.bsel-pop', blocoBox); if (!pop || !e.target.closest('[data-bsel]')) return;
          const open = !pop.classList.contains('hidden');
          if (!open && e.target.matches('#rq-bloco') && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); bselOpen(true); return; }
          if (!open) return;
          if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); bselOpen(false); $('#rq-bloco', blocoBox).focus(); return; }
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault(); const vis = $$('.bsel-opt:not(.hidden)', pop); if (!vis.length) return;
            const k = vis.indexOf(document.activeElement); const nx = e.key === 'ArrowDown' ? Math.min(vis.length - 1, k + 1) : Math.max(0, k - 1);
            vis[k < 0 ? 0 : nx].focus(); return; }
          if (e.key === 'Enter' && e.target.matches('[data-bsel-q]')) { e.preventDefault(); const f = $('.bsel-opt:not(.hidden)', pop); if (f) f.click(); }
        });

        const save = (andNew = false) => {
          const v = values();
          let ok = true;
          if (!v.name.trim()) { $('#rq-name-err', root).classList.remove('hidden'); name.classList.add('is-invalid'); name.focus(); ok = false; }
          if (!v.sections.length) { $('#rq-sec-err', root).classList.remove('hidden'); if (ok) $('#rq-secs', root).scrollIntoView({ block: 'center', behavior: 'smooth' }); ok = false; }
          if (!ok) { UI.toast('Revise os campos destacados', 'error'); return; }
          if (dupCheck()) { name.focus(); UI.toast('Já existe um requisito com esse nome na mesma jornada', 'error'); return; }
          dirty = false;
          if (isNew) {
            const nr = Store.createRequirement(v);
            if (forProj && Store.getProject(forProj.id)) {
              Store.setAllocation(forProj.id, nr.id, v.sections);
              UI.toast(`${nr.code} cadastrado e alocado em ${forProj.name}`);
              if (andNew) { history.replaceState(null, '', '#/requisito/novo?projeto=' + forProj.id + '&secao=' + v.sections.join(',') + (v.ramos.length ? '&ramo=' + v.ramos.join(',') : '') + (v.bloco ? '&bloco=' + v.bloco : '')); render(); }
              else go('#/projeto/' + forProj.id);
              return;
            }
            if (src) UI.toast(`${nr.code} criado como cópia de ${src.code}`);
            UI.toast(`${nr.code} cadastrado na biblioteca`, 'success', { action: 'Alocar', onAction: () => { go('#/requisito/' + nr.id); setTimeout(() => allocModal(Store.getReq(nr.id)), 60); } });
            if (andNew) { history.replaceState(null, '', '#/requisito/novo?secao=' + v.sections.join(',') + (v.ramos.length ? '&ramo=' + v.ramos.join(',') : '') + (v.bloco ? '&bloco=' + v.bloco : '')); render(); }
            else go('#/requisito/' + nr.id);
          } else {
            const res = Store.updateRequirement(r.id, v);
            if (!res.changed) { UI.toast('Nenhuma alteração para salvar', 'info'); return; }
            UI.toast('Alterações salvas e registradas no histórico');
            if (res.affected && res.affected.length) UI.toast(`Jornadas removidas também foram retiradas de: ${res.affected.join(', ')}`, 'info', { timeout: 6000 });
            rerender();
          }
        };
        view.save = () => save(false);
        form.addEventListener('submit', e => { e.preventDefault(); save(false); });

        const onCmt = async e => { if (await commentsAct(e)) { const keep = $('#rq-side', root).scrollTop; side(root); $('#rq-side', root).scrollTop = keep; } };
        $('#rq-side', root).addEventListener('click', onCmt);
        $('#rq-side', root).addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.matches('[data-cmt-text]')) { e.preventDefault(); onCmt(e); } });
        root.addEventListener('click', e => {
          const t = e.target.closest('[data-act],[data-hist],[data-edit-alloc],[data-status-set],[data-rprod]');
          if (!t) return;
          if (t.dataset.rprod) {
            const pj = Store.getProject(t.dataset.pid), key = t.dataset.rprod, on = t.getAttribute('aria-pressed') !== 'true';
            const x = Store.produtosOf(pj, r.bloco || '__sem').find(y => Store.prodKey(y) === key), lbl = x ? (x.code || x.name) : '';
            Store.setReqProduto(pj.id, r.id, key, on); side(root);
            UI.toast(on ? `${lbl} voltou para ${r.code} em ${pj.name}` : `${lbl} retirado de ${r.code} em ${pj.name}`, 'success', { action: 'Desfazer', onAction: () => { Store.setReqProduto(pj.id, r.id, key, !on); side(root); } });
            return;
          }
          if (t.dataset.statusSet) { e.stopPropagation(); statusMenu(t, t.dataset.pid, t.dataset.statusSet, () => side(root)); return; }
          if (t.dataset.act === 'save-new') save(true);
          else if (t.dataset.act === 'duplicate') go('#/requisito/novo?copia=' + r.id);
          else if (t.dataset.act === 'alloc') { if (dirty) UI.toast('Salve as alterações do requisito antes de alocar', 'info'); else allocModal(r); }
          else if (t.dataset.editAlloc) allocModal(r, t.dataset.editAlloc);
          else if (t.dataset.hist) { vs.hist = t.dataset.hist; side(root); }
          else if (t.dataset.act === 'menu') UI.openMenu(t, [
            { icon: 'copy', label: 'Duplicar requisito', onClick: () => go('#/requisito/novo?copia=' + r.id) },
            '-',
            { icon: 'trash', label: 'Excluir requisito', danger: true, onClick: () => deleteReqFlow(r, () => { dirty = false; go('#/requisitos'); }) },
          ]);
        });
      },
    };
    return view;
  }

  /* ------------------------------------------------------------------ */
  /* Tela: Comparar projetos                                            */
  /* ------------------------------------------------------------------ */
  function CompareView(query) {
    const st = vs.cmp;
    const projects = Store.state.projects;
    if (query.get('a')) st.a = query.get('a');
    if (query.get('b')) st.b = query.get('b');
    if (!Store.getProject(st.a)) st.a = projects[0]?.id || '';
    if (!Store.getProject(st.b) || st.b === st.a) st.b = (projects.find(p => p.id !== st.a) || {}).id || '';
    st.bloco = cleanBlocos(st.bloco); st.ramo = cleanRamos(st.ramo);

    const head = `<div class="ds-page-head"><div><h1>Comparar projetos</h1><p>Veja o que dois projetos têm em comum, o que é exclusivo de cada um e o que da biblioteca ficou de fora.</p></div></div>`;
    if (projects.length < 2) {
      return {
        title: 'Comparar', crumbs: [{ label: 'Comparar projetos' }],
        html: head + `<div class="card">${emptyState({ iconName: 'compare', title: 'São necessários ao menos 2 projetos', text: `Você tem ${UI.plural(projects.length, 'projeto', 'projetos')}. Crie outro para começar a comparar.`, actions: `<button class="btn btn-primary" data-new>${icon('plus')}Novo projeto</button>` })}</div>`,
        mount(root) { $('[data-new]', root).onclick = () => projectModal(null); },
      };
    }

    const opts = sel => projects.map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
    const html = head + `
      <div class="card card-pad cmp-picker">
        <div class="field"><label class="label" for="c-a"><span class="pill-a">A</span>Projeto A</label><select class="select" id="c-a">${opts(st.a)}</select></div>
        <button class="btn btn-icon cmp-swap" data-act="swap" aria-label="Inverter projetos" data-tip="Inverter A e B">${icon('refresh')}</button>
        <div class="field"><label class="label" for="c-b"><span class="pill-b">B</span>Projeto B</label><select class="select" id="c-b">${opts(st.b)}</select></div>
      </div>
      <div class="card filters mt-4" id="c-filters"></div>
      <div id="c-out"></div>`;

    function paintFilters(root) {
      const A = Store.getProject(st.a), B = Store.getProject(st.b);
      const libOf = (sec, ramo, bloco = st.bloco) => (A && B ? Store.compare(A, B, sec, ramo, bloco).lib : 0);
      $('#c-filters', root).innerHTML = `
        ${fpanel('compare', `${filterBar({ key: 'csec', label: 'Jornada', total: libOf('', st.ramo), options: sectionOptions(id => libOf(id, st.ramo)), value: st.section })}
        ${Store.state.blocos.length ? filterBar({ key: 'cbloco', label: 'Bloco', iconName: 'box', all: 'Todos', total: libOf(st.section, st.ramo, ''), options: blocoOptions(id => libOf(st.section, st.ramo, id)), value: st.bloco }) : ''}
        ${Store.state.ramos.length ? filterBar({ key: 'cramo', label: 'Ramo', iconName: 'tag', all: 'Todos', total: libOf(st.section, '', st.bloco), options: ramoOptions(id => libOf(st.section, id, st.bloco)), value: st.ramo }) : ''}`)}`;
    }

    function out(root) {
      paintFilters(root);
      const A = Store.getProject(st.a), B = Store.getProject(st.b);
      const box = $('#c-out', root);
      if (st.a === st.b) { box.innerHTML = `<div class="card mt-6">${emptyState({ iconName: 'alert', title: 'Selecione projetos diferentes', text: 'Escolha dois projetos distintos para comparar.' })}</div>`; return; }
      const res = Store.compare(A, B, st.section, st.ramo, st.bloco);
      const union = res.both.length + res.onlyA.length + res.onlyB.length;
      const jac = union ? res.both.length / union : 0;
      const divergent = res.both.filter(x => x.divergent).length;
      const groups = [
        ['both', 'Em ambos', res.both, 'g-both', 'Requisitos presentes em A e em B'],
        ['onlyA', 'Somente em A', res.onlyA, 'g-a', A.name],
        ['onlyB', 'Somente em B', res.onlyB, 'g-b', B.name],
        ['none', 'Em nenhum dos dois', res.none, 'g-none', 'Na biblioteca, fora de A e B'],
      ];
      const items = (groups.find(g => g[0] === st.group) || groups[0])[2].filter(x => matches(x.req, st.q));

      box.innerHTML = `
        <div class="cmp-summary mt-6">
          <div class="card card-pad venn-card">
            ${venn(res, A, B)}
            <div class="venn-meta">
              <div><div class="stat-value">${UI.pct(jac)}</div><div class="stat-label">de similaridade <span class="th-hint" data-tip="Em ambos ÷ (união de A e B)">${icon('info')}</span></div></div>
              <div><div class="stat-value">${res.lib}</div><div class="stat-label">requisitos ${st.section ? (fv(st.section).length > 1 ? 'nas jornadas' : 'na jornada') : 'na biblioteca'}</div></div>
              ${!st.section ? `<div><div class="stat-value">${divergent}</div><div class="stat-label">em ambos com jornadas diferentes</div></div>` : ''}
            </div>
          </div>
          <div class="group-cards">
            ${groups.map(([k, l, arr, cls, sub]) => `
              <button class="card group-card ${cls} ${st.group === k ? 'active' : ''}" data-group-k="${k}">
                <div class="gc-top"><span class="gc-dot"></span>${l}</div>
                <div class="gc-num">${arr.length}</div>
                <div class="gc-sub ellipsis">${esc(sub)}</div>
              </button>`).join('')}
          </div>
        </div>
        <div class="card mt-6">
          <div class="card-head">
            <h3>${esc((groups.find(g => g[0] === st.group) || groups[0])[1])} <span class="count-pill">${items.length}</span></h3>
            <div class="row gap-2">${searchBox('c-q', st.q, 'Filtrar…')}<button class="btn btn-sm" data-act="csv">${icon('download')}Exportar CSV</button></div>
          </div>
          ${items.length ? `<div class="table-wrap"><table class="table">
            <thead><tr><th>Código</th><th>Requisito</th>
              ${st.group === 'both' ? `<th><span class="pill-a">A</span> Jornadas</th><th><span class="pill-b">B</span> Jornadas</th>` :
                st.group === 'onlyA' ? `<th><span class="pill-a">A</span> Jornadas alocadas</th>` :
                  st.group === 'onlyB' ? `<th><span class="pill-b">B</span> Jornadas alocadas</th>` : `<th>Jornadas do requisito</th><th style="text-align:right">Alocar em</th>`}
            </tr></thead>
            <tbody>${items.map(({ req, a, b, divergent: dv }) => `<tr data-id="${req.id}">
              <td class="mono subtle nowrap">${esc(req.code)}</td>
              <td class="req-cell"><a class="strong req-link" href="#/requisito/${req.id}">${esc(req.name)}</a>
                ${Store.state.blocos.length || dv ? `<div class="row row-wrap gap-1 mt-1">${Store.state.blocos.length ? UI.blocoBadge(req.bloco) : ''}${dv ? '<span class="badge badge-info" data-tip="As jornadas alocadas diferem entre A e B">Jornadas divergentes</span>' : ''}</div>` : ''}</td>
              ${st.group === 'both' ? `<td>${UI.sectionBadges(a.sections)}</td><td>${UI.sectionBadges(b.sections)}</td>` :
                st.group === 'onlyA' ? `<td>${UI.sectionBadges(a.sections)}</td>` :
                  st.group === 'onlyB' ? `<td>${UI.sectionBadges(b.sections)}</td>` :
                    `<td>${UI.sectionBadges(req.sections)}</td><td class="nowrap" style="text-align:right">
                      <button class="btn btn-sm btn-soft" data-to="a">${icon('plus')}A</button>
                      <button class="btn btn-sm btn-soft" data-to="b">${icon('plus')}B</button></td>`}
            </tr>`).join('')}</tbody></table></div>`
            : emptyState({ iconName: st.q ? 'search' : 'check', title: st.q ? 'Nada encontrado' : 'Nenhum requisito neste grupo', text: st.q ? 'Ajuste o filtro.' : '' })}
        </div>`;
      $$('.card-head .search-box', box).forEach(s => s.classList.add('search-sm'));
      const q = $('#c-q', box);
      q.addEventListener('input', UI.debounce(() => { st.q = q.value; const pos = q.selectionStart; out(root); const nq = $('#c-q', root); nq.focus(); nq.setSelectionRange(pos, pos); }, 160));
    }

    function venn(res, A, B) {
      return `<svg class="venn" viewBox="0 0 340 190" role="img" aria-label="Diagrama: ${res.onlyA.length} só em A, ${res.both.length} em ambos, ${res.onlyB.length} só em B">
        <circle cx="125" cy="95" r="82" class="va"/><circle cx="215" cy="95" r="82" class="vb"/>
        <text x="88" y="102" class="vn">${res.onlyA.length}</text>
        <text x="170" y="102" class="vn vn-both">${res.both.length}</text>
        <text x="252" y="102" class="vn">${res.onlyB.length}</text>
        <text x="88" y="124" class="vl">só A</text><text x="170" y="124" class="vl">ambos</text><text x="252" y="124" class="vl">só B</text>
      </svg>
      <div class="venn-legend"><span><span class="pill-a">A</span>${esc(A.name)}</span><span><span class="pill-b">B</span>${esc(B.name)}</span></div>`;
    }

    function exportCsv() {
      const A = Store.getProject(st.a), B = Store.getProject(st.b);
      const res = Store.compare(A, B, st.section, st.ramo, st.bloco);
      const rows = [['Grupo', 'Código', 'Requisito', 'Bloco', 'Jornadas do requisito', `Jornadas em A (${A.name})`, `Jornadas em B (${B.name})`]];
      [['Em ambos', res.both], ['Somente em A', res.onlyA], ['Somente em B', res.onlyB], ['Em nenhum', res.none]].forEach(([g, arr]) =>
        arr.forEach(x => rows.push([g, x.req.code, x.req.name, blocoName(x.req.bloco), secNames(x.req.sections), x.a ? secNames(x.a.sections) : '', x.b ? secNames(x.b.sections) : ''])));
      UI.download(`comparacao-${fileSafe(A.name)}-x-${fileSafe(B.name)}.csv`, csv(rows), 'text/csv;charset=utf-8');
      UI.toast('CSV exportado');
    }

    const syncUrl = () => { history.replaceState(null, '', `#/comparar?a=${st.a}&b=${st.b}${st.section ? '&secao=' + st.section : ''}`); lastHash = location.hash; };

    return {
      title: 'Comparar', crumbs: [{ label: 'Comparar projetos' }],
      html,
      mount(root) {
        if (query.get('secao') !== null) st.section = query.get('secao') || '';
        out(root); syncUrl();
        const a = $('#c-a', root), b = $('#c-b', root);
        a.addEventListener('change', () => { st.a = a.value; syncUrl(); out(root); });
        b.addEventListener('change', () => { st.b = b.value; syncUrl(); out(root); });
        root.addEventListener('click', e => {
          const fc = e.target.closest('[data-f="csec"],[data-f="cramo"],[data-f="cbloco"]');
          if (fc) { if (fc.dataset.f === 'csec') st.section = fchipValue(fc, st.section); else if (fc.dataset.f === 'cbloco') st.bloco = fchipValue(fc, st.bloco); else st.ramo = fchipValue(fc, st.ramo); syncUrl(); out(root); return; }
          const t = e.target.closest('[data-act],[data-group-k],[data-to]');
          if (!t) return;
          if (t.dataset.act === 'swap') { [st.a, st.b] = [st.b, st.a]; a.value = st.a; b.value = st.b; if (st.group === 'onlyA') st.group = 'onlyB'; else if (st.group === 'onlyB') st.group = 'onlyA'; syncUrl(); out(root); }
          else if (t.dataset.act === 'csv') exportCsv();
          else if (t.dataset.groupK) { st.group = t.dataset.groupK; out(root); }
          else if (t.dataset.to) {
            const rid = t.closest('tr').dataset.id, r = Store.getReq(rid);
            const pid = t.dataset.to === 'a' ? st.a : st.b;
            const secs = st.section ? r.sections.filter(x => fhas(st.section, x)) : r.sections;
            Store.setAllocation(pid, rid, Array.from(new Set([...(Store.allocOf(Store.getProject(pid), rid)?.sections || []), ...secs])));
            UI.toast(`${r.code} alocado em “${Store.getProject(pid).name}”`);
            out(root);
          }
        });
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* Tela: Configurações da ferramenta (lista de ramos)                 */
  /* ------------------------------------------------------------------ */
  /* ------------------------------------------------------------------ */
  /* Tela: Aprender (trilha de tutoriais em vídeo)                       */
  /* ------------------------------------------------------------------ */
  /* ------------------------------------------------------------------ */
  /* Tela: Manual e Histórico de alterações (conteúdo em manual.js)      */
  /* ------------------------------------------------------------------ */
  const TIPO = { novo: ['Novo', 'sparkles'], melhoria: ['Melhoria', 'arrowUp'], correcao: ['Correção', 'check'] };
  const fmtVer = iso => { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; };
  const manVS = { q: '', tipo: '' };
  function paintManualBadges() {
    const show = !Manual.viu();
    const nb = $('#nav-manual-new'); if (nb) nb.classList.toggle('hidden', !show);
    const tb = $('#top-manual');
    if (tb) { tb.classList.toggle('has-new', show); tb.setAttribute('data-tip', show ? `Novidades da versão ${Manual.ATUAL.versao} — veja no Manual` : 'Manual: como usar cada função e o histórico de alterações'); }
  }
  function ManualView(tab, query) {
    const M = Manual, hist = tab === 'historico';
    const focus = query && query.get('secao');
    const secTitle = id => M.SECOES.find(s => s.id === id)?.titulo || '';
    const isNew = id => M.NOVAS.includes(id);

    const manualHtml = () => `
      <div class="man-layout">
        <aside class="card man-toc" aria-label="Índice do manual">
          ${M.GRUPOS.map(g => `<div class="man-toc-g">${esc(g.nome)}</div>${M.SECOES.filter(s => s.grupo === g.id).map(s => `<a href="#/manual?secao=${s.id}" data-man-go="${s.id}" class="${isNew(s.id) ? 'is-new' : ''}">${esc(s.titulo)}${isNew(s.id) ? '<span class="man-dot" title="Novo nesta versão"></span>' : ''}</a>`).join('')}`).join('')}
        </aside>
        <div class="man-main">
          <div class="man-nov">${icon('sparkles')}<div><b>Novidades da versão ${esc(M.ATUAL.versao)} (${fmtVer(M.ATUAL.data)}):</b> ${M.NOVAS.map(id => `<button type="button" class="linklike" data-man-go="${id}">${esc(secTitle(id))}</button>`).join(', ')}.
            <a href="#/manual/historico">Ver o histórico de alterações</a></div></div>
          <div class="man-bar">${searchBox('man-q', manVS.q, 'Buscar no manual… (ex.: backlog, prioridade, Excel)')}
            <button class="btn btn-sm btn-ghost" data-man-all="open">${icon('expand')}Abrir tudo</button>
            <button class="btn btn-sm btn-ghost" data-man-all="close">${icon('x')}Fechar tudo</button></div>
          <div id="man-empty" class="hidden">${emptyState({ iconName: 'search', title: 'Nada encontrado', text: 'Tente outra palavra.' })}</div>
          ${M.GRUPOS.map(g => `<section class="man-grp" data-man-grp="${g.id}"><h2 class="man-grp-h">${esc(g.nome)}</h2>
            ${M.SECOES.filter(s => s.grupo === g.id).map(s => `<details class="man-sec ${isNew(s.id) ? 'is-new' : ''}" id="man-${s.id}" data-man-sec="${s.id}" ${focus === s.id ? 'open' : ''}>
              <summary><span class="man-sum-t">${esc(s.titulo)}</span>${isNew(s.id) ? '<span class="man-new">Novo nesta versão</span>' : ''}</summary>
              <div class="man-body">${s.html}</div></details>`).join('')}</section>`).join('')}
        </div>
      </div>`;

    const histHtml = () => {
      const n = t => M.HISTORICO.reduce((a, v) => a + v.itens.filter(x => !t || x.tipo === t).length, 0);
      return `
      <div class="card man-hbar">
        <div class="segmented" role="tablist" aria-label="Tipo de alteração">
          ${[['', 'Tudo'], ['novo', 'Novidades'], ['melhoria', 'Melhorias'], ['correcao', 'Correções']].map(([k, l]) => `<button data-man-tipo="${k}" class="${manVS.tipo === k ? 'active' : ''}">${l}<span class="mt-n">${n(k)}</span></button>`).join('')}
        </div>
        <span class="subtle small">${UI.plural(M.HISTORICO.length, 'versão', 'versões')} · do mais recente para o mais antigo</span>
      </div>
      <ol class="man-hist">${M.HISTORICO.map((v, i) => { const its = v.itens.filter(x => !manVS.tipo || x.tipo === manVS.tipo); if (!its.length) return '';
        return `<li class="man-ver ${i === 0 ? 'is-cur' : ''}">
          <div class="man-ver-h"><span class="man-ver-n">v${esc(v.versao)}</span><span class="man-ver-d">${fmtVer(v.data)}</span><h3>${esc(v.titulo)}</h3>${i === 0 ? '<span class="man-new">Versão atual</span>' : ''}</div>
          <ul>${its.map(x => `<li><span class="man-tag t-${x.tipo}">${icon(TIPO[x.tipo][1])}${TIPO[x.tipo][0]}</span><span class="man-it">${esc(x.texto)}${x.secao ? ` <a class="man-link" href="#/manual?secao=${x.secao}">${icon('arrowRight')}${esc(secTitle(x.secao))}</a>` : ''}</span></li>`).join('')}</ul>
        </li>`; }).join('')}</ol>`;
    };

    const html = `
      <div class="ds-page-head">
        <div class="grow"><div class="eyebrow">${icon('book')}Ajuda</div>
          <h1>${hist ? 'Histórico de alterações' : 'Manual'}</h1>
          <p>${hist ? 'Tudo o que mudou na ferramenta, versão por versão — com o link para o trecho do manual que explica cada função.' : 'Como usar cada função do Gap Analysis. Clique num assunto para abrir; use a busca para achar rápido.'}</p></div>
        <div class="row gap-2 row-wrap">
          <div class="segmented" role="tablist" aria-label="Manual ou histórico">
            <a href="#/manual" class="${hist ? '' : 'active'}" role="tab">${icon('book')}Manual</a>
            <a href="#/manual/historico" class="${hist ? 'active' : ''}" role="tab">${icon('history')}Histórico de alterações</a>
          </div>
          <a class="btn" href="#/aprender">${icon('sparkles')}Vídeos</a>
        </div>
      </div>
      <div id="man-view">${hist ? histHtml() : manualHtml()}</div>`;

    return {
      title: hist ? 'Histórico de alterações' : 'Manual',
      crumbs: [{ label: 'Manual', href: '#/manual' }].concat(hist ? [{ label: 'Histórico de alterações' }] : []),
      html,
      mount(root) {
        M.marcarVisto(); paintManualBadges();
        const goTo = id => { const d = $(`#man-${id}`, root); if (!d) return; d.open = true; d.classList.remove('flash'); void d.offsetWidth; d.classList.add('flash'); d.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
        if (focus) setTimeout(() => goTo(focus), 80);
        const filter = () => {
          const t = UI.normalizeText(manVS.q.trim()); let any = 0;
          $$('[data-man-sec]', root).forEach(d => { const ok = !t || UI.normalizeText(d.textContent).includes(t); d.classList.toggle('hidden', !ok); if (t && ok) d.open = true; any += ok; });
          $$('[data-man-grp]', root).forEach(g => g.classList.toggle('hidden', !$$('[data-man-sec]:not(.hidden)', g).length));
          $('#man-empty', root)?.classList.toggle('hidden', !!any);
        };
        const q = $('#man-q', root);
        if (q) { q.addEventListener('input', UI.debounce(() => { manVS.q = q.value; filter(); }, 120)); if (manVS.q) filter(); }
        root.addEventListener('click', e => {
          const g = e.target.closest('[data-man-go]');
          if (g) { e.preventDefault(); if (manVS.q) { manVS.q = ''; q.value = ''; filter(); } goTo(g.dataset.manGo); history.replaceState(null, '', '#/manual?secao=' + g.dataset.manGo); return; }
          const a = e.target.closest('[data-man-all]');
          if (a) { $$('[data-man-sec]', root).forEach(d => { d.open = a.dataset.manAll === 'open'; }); return; }
          const tp = e.target.closest('[data-man-tipo]');
          if (tp) { manVS.tipo = tp.dataset.manTipo; $('#man-view', root).innerHTML = histHtml(); }
        });
      },
    };
  }

  function LearnView(id) {
    const T = Tutoriais.LIST;
    const cur = Tutoriais.get(id) || T.find(t => t.ready);
    const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    const levels = [...new Set(T.map(t => t.level))];
    const done = new Set(JSON.parse(localStorage.getItem('gap-analysis:tutoriais') || '[]'));
    const ready = T.filter(t => t.ready).length;

    const item = (t, i) => `<a class="lv-item ${t.id === cur.id ? 'active' : ''} ${t.ready ? '' : 'soon'}" ${t.ready ? `href="#/aprender/${t.id}"` : 'aria-disabled="true"'}>
        <span class="lv-num">${done.has(t.id) ? icon('check') : i + 1}</span>
        <span class="lv-txt"><span class="lv-title">${esc(t.title)}</span><span class="lv-sum">${esc(t.summary)}</span></span>
        <span class="lv-meta">${t.ready ? `${icon('clock')}${t.duration}` : 'em breve'}</span></a>`;
    let n = 0;
    const html = `
      <div class="ds-page-head">
        <div><div class="eyebrow">${icon('sparkles')}Aprender</div>
          <h1>Aprenda a usar o Gap Analysis</h1>
          <p>Vídeos curtos, do começo ao fim de cada tarefa. Clique num passo para pular direto para ele no vídeo.</p></div>
      </div>
      <div class="learn">
        <aside class="card lv-path">
          <div class="lv-head"><b>Trilha</b><span class="subtle xs">${ready} de ${T.length} disponíveis</span></div>
          ${levels.map(l => `<div class="lv-level">${esc(l)}</div>${T.filter(t => t.level === l).map(t => item(t, n++)).join('')}`).join('')}
        </aside>
        <section class="lv-main">
          <div class="card lv-player">
            <div class="lv-video">
              <video id="lv-video" controls autoplay muted playsinline preload="metadata" poster="${Tutoriais.sources(cur.poster)[0]}">
                ${Tutoriais.sources(cur.video).map(u => `<source src="${esc(u)}" type="video/mp4">`).join('')}
              </video>
              <div class="lv-fail hidden" id="lv-fail">${icon('alert')}<div><b>O vídeo não abriu nesta cópia.</b>
                <p>No arquivo único (.html), os vídeos ficam no site. Abra esta página online:
                <a href="${Tutoriais.ONLINE}#/aprender/${cur.id}" target="_blank" rel="noopener">${esc(Tutoriais.ONLINE.replace(/^https:\/\//, ''))}</a></p></div></div>
            </div>
            <div class="lv-bar">
              <div><div class="eyebrow">${esc(cur.level)} · ${cur.duration}</div><h2>${esc(cur.title)}</h2><p class="muted">${esc(cur.summary)}</p></div>
              <div class="row gap-2">
                <button class="btn btn-sm" data-act="speed" title="Velocidade do vídeo">${icon('clock')}<span id="lv-speed">1×</span></button>
                <button class="btn btn-sm ${done.has(cur.id) ? 'btn-soft' : ''}" data-act="done">${icon('check')}${done.has(cur.id) ? 'Concluído' : 'Marcar como visto'}</button>
              </div>
            </div>
          </div>
          <div class="card lv-steps">
            <div class="card-head"><h3>${icon('list')}Passo a passo</h3><span class="subtle xs">clique para ver no vídeo</span></div>
            <ol>${cur.steps.map((st, i) => `<li><button type="button" class="lv-step" data-t="${st.t}" data-i="${i}">
                <span class="lv-sn">${i + 1}</span><span class="lv-st"><span class="lv-stt">${esc(st.title)} <span class="lv-time">${fmt(st.t)}</span></span><span class="lv-sd">${st.text}</span></span></button></li>`).join('')}</ol>
            <div class="lv-next">${(() => { const nx = T[T.indexOf(cur) + 1];
              return `${cur.try ? `<a class="btn btn-primary" href="${cur.try.href}">${icon('plus')}${esc(cur.try.label)}</a>` : ''}
                ${nx ? `<span class="subtle small">Próximo: <b>${esc(nx.title)}</b>${nx.ready ? '' : ' (em breve)'}</span>` : ''}`; })()}</div>
          </div>
        </section>
      </div>`;
    return {
      title: 'Aprender', crumbs: [{ label: 'Aprender' }, { label: cur.title }],
      html,
      mount(root) {
        const v = $('#lv-video', root), steps = $$('.lv-step', root);
        const srcs = $$('source', v);
        srcs[srcs.length - 1].addEventListener('error', () => { $('#lv-fail', root).classList.remove('hidden'); v.classList.add('hidden'); });
        v.addEventListener('timeupdate', () => {
          let k = 0; cur.steps.forEach((st, i) => { if (v.currentTime + .15 >= st.t) k = i; });
          steps.forEach((b, i) => b.classList.toggle('on', i === k));
        });
        v.addEventListener('ended', () => { done.add(cur.id); localStorage.setItem('gap-analysis:tutoriais', JSON.stringify([...done])); });
        root.addEventListener('click', e => {
          const st = e.target.closest('.lv-step');
          if (st) { v.currentTime = +st.dataset.t; v.play().catch(() => {}); v.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
          const t = e.target.closest('[data-act]'); if (!t) return;
          if (t.dataset.act === 'speed') { const sp = [1, 1.5, 2, .75]; const nx = sp[(sp.indexOf(v.playbackRate) + 1) % sp.length]; v.playbackRate = nx; $('#lv-speed', root).textContent = String(nx).replace('.', ',') + '×'; }
          if (t.dataset.act === 'done') { done.has(cur.id) ? done.delete(cur.id) : done.add(cur.id); localStorage.setItem('gap-analysis:tutoriais', JSON.stringify([...done])); rerender(); }
        });
      },
    };
  }

  function SettingsView() {
    // As duas listas da ferramenta usam a mesma tela: blocos e ramos
    const KINDS = {
      jornada: {
        title: 'Jornadas', iconName: 'layers', one: 'jornada', many: 'jornadas', Label: 'Jornada', fem: true, list: () => Store.SECTIONS,
        get: id => Store.SECTION_MAP[id], create: Store.createSection, update: Store.updateSection, move: Store.moveSection, del: Store.deleteSection,
        usage: Store.sectionUsage, taken: Store.sectionNameTaken, colors: Store.SECTION_COLORS, max: 40, libParam: 'secao',
        placeholder: 'Nome da jornada — ex.: Sinistro, Cancelamento…',
        intro: 'A <b>jornada</b> é a etapa do seguro em que o requisito vale (Cotação, Proposta, Apólice…). Cada requisito tem uma ou mais jornadas; no projeto, a cobertura é medida por jornada. A ordem da lista é a ordem de exibição.',
        sugg: ['Sinistro', 'Cancelamento', 'Cobrança', 'Portal do corretor', 'Pós-venda'],
        usageText: u => `${UI.plural(u.reqs, 'requisito', 'requisitos')} · em ${UI.plural(u.projects, 'projeto', 'projetos')}`,
        blocked: u => u.reqs ? `Esta jornada ainda está em ${UI.plural(u.reqs, 'requisito', 'requisitos')}. Tire-a desses requisitos antes de excluir (o ícone de lista mostra quais são) — todo requisito precisa de ao menos uma jornada.` : (Store.SECTIONS.length <= 1 ? 'É preciso ter ao menos uma jornada.' : ''),
        delMsg: () => 'Nenhum requisito usa esta jornada.',
      },
      bloco: {
        title: 'Blocos', iconName: 'box', one: 'bloco', many: 'blocos', Label: 'Bloco', list: () => Store.state.blocos,
        get: Store.getBloco, create: Store.createBloco, update: Store.updateBloco, move: Store.moveBloco, del: Store.deleteBloco,
        usage: Store.blocoUsage, taken: Store.blocoNameTaken, colors: Store.BLOCO_COLORS, max: 80, libParam: 'bloco',
        placeholder: 'Nome do bloco — ex.: Dados do segurado, Coberturas…',
        intro: 'Blocos agrupam os requisitos por assunto e se repetem entre as telas: “Nome do corretor” fica no bloco <b>Dados do corretor</b>, que aparece em Cotação, Proposta, Apólice… A ordem da lista é a ordem de exibição.',
        sugg: ['Dados do segurado', 'Dados do corretor', 'Dados do risco', 'Dados do item', 'Coberturas', 'Prêmio e pagamento', 'Vigência e emissão', 'Beneficiários', 'Questionário de risco', 'Documentos e comunicação', 'Controles e auditoria'],
        usageText: u => `${UI.plural(u.reqs, 'requisito', 'requisitos')} · em ${UI.plural(u.projects, 'projeto', 'projetos')}`,
        delMsg: (x, u) => u.reqs ? `Os ${UI.plural(u.reqs, 'requisito', 'requisitos')} deste bloco ficam “Sem bloco” — nada é apagado, e o histórico registra a mudança.` : 'Nenhum requisito usa este bloco.',
      },
      ramo: {
        title: 'Ramos', iconName: 'tag', one: 'ramo', many: 'ramos', Label: 'Ramo', list: () => Store.state.ramos,
        get: Store.getRamo, create: Store.createRamo, update: Store.updateRamo, move: Store.moveRamo, del: Store.deleteRamo,
        usage: Store.ramoUsage, taken: Store.ramoNameTaken, colors: Store.RAMO_COLORS, max: 60, libParam: 'ramo',
        placeholder: 'Nome do ramo — ex.: Auto, Residencial, Vida…',
        intro: 'Os ramos aparecem para escolha no cadastro de cada requisito e em cada projeto. Um requisito sem ramo vale para todos; um projeto considera os requisitos do seu ramo e os gerais.',
        sugg: ['Auto', 'Residencial', 'Vida', 'Empresarial', 'Responsabilidade Civil', 'Transportes', 'Rural', 'Condomínio'],
        usageText: u => `${UI.plural(u.reqs, 'requisito', 'requisitos')} · ${UI.plural(u.projects, 'projeto', 'projetos')}`,
        delMsg: (x, u) => u.reqs || u.projects ? `Ele será retirado de ${UI.plural(u.reqs, 'requisito', 'requisitos')} e ${UI.plural(u.projects, 'projeto', 'projetos')}. Requisitos que ficarem sem ramo passam a valer para todos os ramos. O histórico dos requisitos registra a mudança.` : 'Nenhum requisito ou projeto usa este ramo.',
      },
    };
    const card = k => { const K = KINDS[k]; return `
        <div class="card">
          <div class="card-head"><h3>${icon(K.iconName)} ${K.title}</h3><span class="subtle xs" id="${k}-count"></span></div>
          <div class="card-body">
            <p class="muted small mb-4">${K.intro}</p>
            <form class="ramo-add" id="${k}-add" data-kind="${k}" novalidate>
              <input class="input" id="${k}-name" maxlength="${K.max}" placeholder="${esc(K.placeholder)}" autocomplete="off">
              <button class="btn btn-primary" type="submit">${icon('plus')}Adicionar</button>
            </form>
            <div class="field-error hidden mt-2" id="${k}-err"></div>
            <div class="row row-wrap gap-1 mt-2 ramo-sugg" id="${k}-sugg"></div>
            <ul class="ramo-list" id="${k}-list"></ul>
          </div>
        </div>`; };
    const html = `
      <div class="ds-page-head">
        <div><div class="eyebrow">${icon('settings')}Configurações</div><h1>Configurações da ferramenta</h1>
          <p>Valem para todos os projetos${Team.connected ? ' e para toda a equipe conectada à pasta' : ''}.</p></div>
      </div>
      <div class="settings-grid">
        <div class="col gap-6">${card('jornada')}${card('bloco')}${card('ramo')}</div>
        <div class="col gap-6 side-col">
        <div class="card card-pad tip-card">
          <div class="row gap-2 strong">${icon('info')}Como funciona</div>
          <ul>
            <li><b>Jornada</b> é a etapa do seguro (Cotação, Proposta…). Dá para criar novas, renomear, mudar a cor e a ordem.</li>
            <li><b>Bloco</b> é o assunto dentro da tela (Dados do segurado, Coberturas…). Cada requisito fica em um bloco; o bloco aparece em todas as jornadas dos seus requisitos.</li>
            <li>No projeto, a <b>Árvore</b> mostra jornadas → blocos → requisitos, e a visão <b>Blocos</b> mostra o que falta em cada bloco.</li>
            <li><b>Ramo</b> (Auto, Vida…): requisito sem ramo vale para todos; o projeto considera os requisitos do seu ramo e os gerais.</li>
            <li>Renomear atualiza tudo. Excluir tira o bloco/ramo dos requisitos (o histórico registra) — nada é apagado. Jornada só sai quando nenhum requisito a usa.</li>
          </ul>
        </div>
        <div class="card card-pad tip-card demo-card">
          <div class="row gap-2 strong">${icon('sparkles')}Dados de exemplo</div>
          <p class="small muted">Para apresentações: 4 projetos completos de <b>seguro de transporte</b> — RC do transportador (RCTR-C, RC-DC, RC-V…), cotador de apólice avulsa, transporte nacional anual com averbação e internacional — com mais de 100 requisitos em 16 blocos, produtos afetados e alguns gaps de propósito para comparar.</p>
          <div class="col gap-2">
            <button class="btn" data-demo="add">${icon('plus')}Carregar exemplo de Transporte</button>
            <button class="btn btn-ghost" data-demo="fresh">${icon('refresh')}Começar do zero com o exemplo</button>
          </div>
          <p class="subtle xs">“Carregar” só acrescenta (o que já existe continua). “Começar do zero” apaga tudo antes.</p>
        </div>
        </div>
      </div>`;

    function paint(root, k) {
      const K = KINDS[k], list = $(`#${k}-list`, root), items = K.list();
      $(`#${k}-count`, root).textContent = UI.plural(items.length, K.one, K.many);
      const art = K.fem ? 'da' : 'do';
      const sugestoes = K.sugg.filter(n => !K.taken(n));
      $(`#${k}-sugg`, root).innerHTML = sugestoes.length ? `<span class="subtle xs">Sugestões:</span>${sugestoes.map(n => `<button class="btn btn-sm btn-ghost" data-suggest="${esc(n)}" data-kind="${k}">${icon('plus')}${esc(n)}</button>`).join('')}` : '';
      if (!items.length) {
        list.innerHTML = `<li class="ramo-none">${icon(K.iconName)}<div><b>Nenhum ${K.one} cadastrado</b><br><span class="subtle small">Digite acima ou use uma das sugestões.</span></div></li>`;
        return;
      }
      list.innerHTML = items.map((x, i) => `<li class="cfg-item ${k}-item" data-kind="${k}" data-rid="${x.id}" style="--c:${x.color}">
          <span class="pop-wrap"><button class="ramo-color" data-color-of="${x.id}" title="Cor ${art} ${K.one}" aria-label="Cor ${art} ${K.one} ${esc(x.name)}"></button></span>
          <input class="input ramo-input" value="${esc(x.name)}" data-rename="${x.id}" maxlength="${K.max}" aria-label="Nome ${art} ${K.one}">
          <span class="ramo-usage subtle xs">${K.usageText(K.usage(x.id))}</span>
          <a class="btn btn-ghost btn-icon btn-sm" href="#/requisitos?${K.libParam}=${x.id}" data-tip="Ver requisitos ${art} ${K.one}">${icon('list')}</a>
          <button class="btn btn-ghost btn-icon btn-sm" data-move="-1" ${i === 0 ? 'disabled' : ''} data-tip="Subir">${icon('arrowUp')}</button>
          <button class="btn btn-ghost btn-icon btn-sm" data-move="1" ${i === items.length - 1 ? 'disabled' : ''} data-tip="Descer">${icon('arrowDown')}</button>
          <button class="btn btn-ghost btn-icon btn-sm ramo-del" data-del="${x.id}" data-tip="Excluir">${icon('trash')}</button>
        </li>`).join('');
    }
    const paintAll = root => Object.keys(KINDS).forEach(k => paint(root, k));

    return {
      title: 'Configurações', crumbs: [{ label: 'Configurações' }],
      html,
      mount(root) {
        root.addEventListener('click', e => { const b = e.target.closest('[data-demo]'); if (b) loadTransporte({ fresh: b.dataset.demo === 'fresh' }); });
        paintAll(root);
        const errOf = k => { const name = $(`#${k}-name`, root), err = $(`#${k}-err`, root); return msg => { err.textContent = msg; err.classList.toggle('hidden', !msg); name.classList.toggle('is-invalid', !!msg); }; };
        const add = (k, n) => {
          const K = KINDS[k], showErr = errOf(k);
          try { const x = K.create(n); showErr(''); $(`#${k}-name`, root).value = ''; paint(root, k); UI.toast(`${K.Label} “${x.name}” ${K.fem ? 'adicionada' : 'adicionado'}`); }
          catch (e) { showErr(e.message); }
        };
        Object.keys(KINDS).forEach(k => {
          $(`#${k}-add`, root).addEventListener('submit', e => { e.preventDefault(); add(k, $(`#${k}-name`, root).value); $(`#${k}-name`, root).focus(); });
          $(`#${k}-name`, root).addEventListener('input', () => errOf(k)(''));
        });
        const kindOf = el => el.closest('[data-kind]').dataset.kind;

        root.addEventListener('change', e => {
          const inp = e.target.closest('[data-rename]'); if (!inp) return;
          const K = KINDS[kindOf(inp)], x = K.get(inp.dataset.rename);
          if (!x || inp.value.trim() === x.name) { inp.value = x ? x.name : inp.value; return; }
          try { K.update(x.id, { name: inp.value }); UI.toast(`${K.Label} ${K.fem ? 'renomeada' : 'renomeado'} em todos os requisitos${K.one !== 'bloco' ? ' e projetos' : ''}`); paint(root, kindOf(inp)); }
          catch (er) { UI.toast(er.message, 'error'); inp.value = x.name; }
        });
        root.addEventListener('keydown', e => {
          const inp = e.target.closest('[data-rename]'); if (!inp) return;
          if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
          if (e.key === 'Escape') { inp.value = KINDS[kindOf(inp)].get(inp.dataset.rename).name; inp.blur(); }
        });

        root.addEventListener('click', async e => {
          const t = e.target.closest('[data-suggest],[data-move],[data-del],[data-color-of],[data-pick]');
          if (!t) return;
          const k = kindOf(t), K = KINDS[k];
          if (t.dataset.suggest) { add(k, t.dataset.suggest); return; }
          if (t.dataset.pick) { K.update(t.dataset.item, { color: t.dataset.pick }); paint(root, k); return; }
          const rid = t.closest('[data-rid]').dataset.rid;
          if (t.dataset.move) { K.move(rid, +t.dataset.move); paint(root, k); return; }
          if (t.dataset.colorOf) {
            const wrap = t.parentElement; const open = wrap.querySelector('.color-pop');
            $$('.color-pop', root).forEach(x => x.remove());
            if (open) return;
            wrap.insertAdjacentHTML('beforeend', `<div class="color-pop" data-kind="${k}">${K.colors.map(c => `<button style="--sw:${c}" data-pick="${c}" data-item="${rid}" aria-label="Cor ${c}"></button>`).join('')}</div>`);
            return;
          }
          if (t.dataset.del) {
            const x = K.get(rid), u = K.usage(rid);
            const why = K.blocked && K.blocked(u);
            if (why) { UI.toast(why, 'error'); return; }
            const ok = await UI.confirm({ title: `Excluir ${K.fem ? 'a' : 'o'} ${K.one} “${x.name}”?`, message: K.delMsg(x, u), confirmText: `Excluir ${K.one}`, danger: true });
            if (!ok) return;
            try { K.del(rid); } catch (er) { UI.toast(er.message, 'error'); return; }
            paint(root, k); UI.toast(`${K.Label} “${x.name}” ${K.fem ? 'excluída' : 'excluído'}`);
          }
        });
        document.addEventListener('mousedown', function close(ev) {
          if (!root.isConnected) { document.removeEventListener('mousedown', close); return; }
          if (!ev.target.closest('.pop-wrap')) $$('.color-pop', root).forEach(x => x.remove());
        });
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* Tela: Especificação funcional do projeto (documento para a TI)      */
  /* ------------------------------------------------------------------ */
  /* ------------------------------------------------------------------ */
  /* Tela: Status executivo do projeto (3 slides)                        */
  /* ------------------------------------------------------------------ */
  /* ------------------------------------------------------------------ */
  /* Tela: Modo reunião — lista ágil dos requisitos com pendência         */
  /* Feita para compartilhar a tela (Teams): letra grande, pauta marcada, */
  /* status com um clique e comentários com data e hora automáticas.     */
  /* ------------------------------------------------------------------ */
  function MeetingView(id) {
    const p = Store.getProject(id);
    if (!p) return NotFound('Projeto não encontrado', 'Ele pode ter sido excluído.');
    const st = vs.meet[id] = vs.meet[id] || { mode: (p.pauta || []).length ? 'pauta' : 'todos', status: '', q: '', done: new Set() };
    Object.entries({ bloco: '', section: '', core: '', cot: '', prio: '', group: true }).forEach(([k, v]) => { if (st[k] === undefined) st[k] = v; });
    if (!st.closed) st.closed = new Set();
    st.bloco = cleanBlocos(st.bloco); st.section = cleanSecs(st.section);
    st.prio = fv(st.prio).filter(k => k === '__none' || Store.getPrioridade(p, k)).join(',');
    const prioKey = r => Store.prioridadeOf(p, r.id)?.id || '__none';
    const today = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });

    const S = r => Store.statusOf(p, r.id) || 'definicao'; // status NESTE projeto
    const active = () => p.allocations.filter(a => !a.backlog).map(a => Store.getReq(a.reqId)).filter(Boolean);
    const pautaIds = () => (p.pauta || []).filter(rid => { const a = Store.allocOf(p, rid); return a && !a.backlog; });
    const pending = () => active().filter(r => S(r) !== 'completo' || st.done.has(r.id));
    const order = r => Store.REQ_STATUS.findIndex(x => x.id === S(r));
    const byCode = (a, b) => a.code.localeCompare(b.code, 'pt-BR', { numeric: true });
    const secsOf = r => { const a = Store.allocOf(p, r.id); return a ? a.sections : r.sections; };
    /** Lista do modo atual (pauta, pendentes ou backlog), antes dos filtros. */
    function base() {
      if (st.mode === 'pauta') return pautaIds().map(Store.getReq).filter(Boolean);
      if (st.mode === 'backlog') return Store.backlogOf(p).sort(byCode);
      return pending().sort((a, b) => order(a) - order(b) || byCode(a, b));
    }
    /** Filtros; `skip` deixa um deles de fora (para contar as opções daquele filtro). */
    const pass = (r, skip) => (skip === 'status' || fok(st.status, S(r)))
      && (skip === 'bloco' || blocoFilterOk(r, st.bloco))
      && (skip === 'section' || fany(st.section, secsOf(r)))
      && (skip === 'core' || fok(st.core, devKey(r.core)))
      && (skip === 'cot' || cotFilterOk(r, st.cot))
      && (skip === 'prio' || fok(st.prio, prioKey(r)))
      && matches(r, st.q);
    const anyFilter = () => !!(st.status || st.bloco || st.section || st.core || st.cot || st.prio || st.q);
    function rows() {
      const list = base().filter(r => pass(r));
      // agrupado: na ordem dos blocos; dentro do bloco mantém a ordem do modo (pauta, status, código)
      if (st.group) { const pos = new Map(list.map((r, i) => [r.id, i])); list.sort((a, b) => Store.blocoIndex(a.bloco || null) - Store.blocoIndex(b.bloco || null) || pos.get(a.id) - pos.get(b.id)); }
      return list;
    }

    const html = `
      <div class="ds-page-head mt-head">
        <div class="grow" style="min-width:min(520px, 100%)">
          <div class="eyebrow">${icon('users')}Reunião · ${esc(today)}</div>
          <h1 class="ellipsis">${esc(p.name)}</h1>
          <p id="mt-sub"></p>
        </div>
        <div class="row gap-2">
          <a class="btn" href="#/projeto/${p.id}">${icon('arrowLeft')}Voltar ao projeto</a>
          <button class="btn" data-mact="focus" title="Esconde o menu lateral para compartilhar a tela">${icon('expand')}<span>Tela de apresentação</span></button>
          <button class="btn btn-ghost" data-mact="clear" title="Tira todos os requisitos da pauta">${icon('x')}Limpar pauta</button>
        </div>
      </div>
      <div class="card mt-card">
        <div class="mt-bar">
          <div class="segmented mt-modes" role="tablist" aria-label="O que mostrar" id="mt-modes"></div>
          ${searchBox('mt-q', st.q, 'Buscar requisito…')}
          <label class="toggle"><input type="checkbox" data-mgroup ${st.group ? 'checked' : ''}><span class="toggle-ui"></span>Separar por bloco</label>
        </div>
        <div class="mt-fstatus">${fpanel('meet', '<div id="mt-fstatus"></div><div id="mt-fprio"></div><div id="mt-fbloco"></div><div id="mt-fsec"></div><div id="mt-fcore"></div><div id="mt-fcot"></div>')}</div>
        <div class="mt-hintrow"><div id="mt-hint" class="mt-hint"></div><span id="mt-blocks"></span></div>
        <ol class="mt-list" id="mt-list"></ol>
      </div>`;

    function paint(root) {
      const pa = pautaIds(), pe = pending(), bl = Store.backlogOf(p);
      $('#mt-sub', root).innerHTML = `<b>${UI.plural(pe.filter(r => S(r) !== 'completo').length, 'requisito com pendência', 'requisitos com pendência')}</b> · ${UI.plural(pa.length, 'na pauta de hoje', 'na pauta de hoje')}${bl.length ? ` · ${UI.plural(bl.length, 'no backlog', 'no backlog')}` : ''}`;
      $('#mt-modes', root).innerHTML = [['pauta', 'Pauta da reunião', 'star', pa.length], ['todos', 'Todos pendentes', 'list', pe.length], ['backlog', 'Backlog', 'archive', bl.length]]
        .map(([k, l, ic, n]) => `<button data-mode="${k}" class="${st.mode === k ? 'active' : ''}" role="tab" aria-selected="${st.mode === k}">${icon(ic)}${l}<span class="mt-n">${n}</span></button>`).join('');
      const all = base();
      const cnt = (skip, fn) => all.filter(r => pass(r, skip) && fn(r)).length;
      const opts = Store.REQ_STATUS.filter(x => st.mode !== 'todos' || x.id !== 'completo' || all.some(r => S(r) === 'completo'));
      $('#mt-fstatus', root).innerHTML = filterBar({ key: 'mstatus', label: 'Status', iconName: 'check', all: 'Todos', total: cnt('status', () => true), value: st.status,
        options: opts.map(x => ({ id: x.id, name: x.name, color: x.color, count: cnt('status', r => S(r) === x.id) })) });
      $('#mt-fprio', root).innerHTML = Store.prioridadesOf(p).length ? filterBar({ key: 'mprio', label: 'Prioridade', iconName: 'flag', all: 'Todas', total: cnt('prio', () => true), value: st.prio,
        options: Store.prioridadesOf(p).map(x => ({ id: x.id, name: x.name, color: x.color, count: cnt('prio', r => prioKey(r) === x.id) })).concat([{ id: '__none', name: 'Sem prioridade', count: cnt('prio', r => prioKey(r) === '__none') }]) }) : '';
      $('#mt-fbloco', root).innerHTML = Store.state.blocos.length ? filterBar({ key: 'mbloco', label: 'Bloco', iconName: 'box', all: 'Todos', total: cnt('bloco', () => true), value: st.bloco,
        options: blocoOptions(b => cnt('bloco', r => blocoFilterOk(r, b))).filter(o => o.count || fhas(st.bloco, o.id)) }) : '';
      $('#mt-fsec', root).innerHTML = filterBar({ key: 'msec', label: 'Jornada', total: cnt('section', () => true), value: st.section,
        options: sectionOptions(sid => cnt('section', r => secsOf(r).includes(sid))) });
      $('#mt-fcore', root).innerHTML = filterBar({ key: 'mcore', label: 'Core', iconName: 'code', all: 'Todos', total: cnt('core', () => true), value: st.core,
        options: ['nao', 'sim', 'ni'].map(k => ({ id: k, name: DEV[k].label, count: cnt('core', r => devKey(r.core) === k), cls: 'is-dev ' + DEV[k].cls })) });
      $('#mt-fcot', root).innerHTML = filterBar({ key: 'mcot', label: 'Cotador', iconName: 'grid', all: 'Todos', total: cnt('cot', () => true), value: st.cot,
        options: [['nao', 'A desenvolver (cotador)', 'dev-dev'], ['sim', 'No cotador', 'dev-core'], ['ni', 'Não avaliado', 'dev-ni']].map(([k, n, c]) => ({ id: k, name: n, count: cnt('cot', r => cotFilterOk(r, k)), cls: 'is-dev ' + c })) });
      $('#mt-hint', root).innerHTML = st.mode === 'pauta'
        ? (pa.length ? `${icon('info')}<span>Clique num requisito para abrir o resumo e registrar os comentários da reunião.</span>` : `${icon('star')}<span>A pauta está vazia. Vá em <button class="linklike" data-mode="todos">Todos pendentes</button> e marque com a estrela os requisitos que vão ser discutidos hoje.</span>`)
        : st.mode === 'backlog' ? `${icon('archive')}<span><b>Backlog:</b> continua no projeto, mas fica para um segundo momento — não entra no que vai ser feito agora.</span>`
          : `${icon('star')}<span>Marque com a estrela o que vai entrar na pauta de hoje. Mostra os requisitos alocados que ainda não estão <b>Completos</b>.</span>`;
      const list = rows(), box = $('#mt-list', root), pauta = new Set(pa);
      const keys = [...new Set(list.map(r => r.bloco || '__sem'))], allClosed = keys.length && keys.every(k => st.closed.has(k));
      $('#mt-blocks', root).innerHTML = st.group && keys.length > 1 ? `<button class="btn btn-sm btn-ghost" data-mblocks="${allClosed ? 'open' : 'close'}">${icon(allClosed ? 'expand' : 'box')}${allClosed ? 'Abrir todos os blocos' : 'Recolher todos os blocos'}</button>` : '';
      if (!list.length) {
        box.innerHTML = `<li class="mt-empty">${emptyState({ iconName: st.mode === 'backlog' ? 'archive' : 'check',
          title: anyFilter() ? 'Nada com esse filtro' : st.mode === 'pauta' ? 'Nenhum requisito na pauta' : st.mode === 'backlog' ? 'Backlog vazio' : 'Nenhuma pendência 🎉',
          text: anyFilter() ? 'Limpe a busca ou os filtros.' : st.mode === 'todos' ? 'Todos os requisitos alocados neste projeto estão completos.' : st.mode === 'backlog' ? 'Nada foi movido para o backlog deste projeto.' : 'Marque requisitos com a estrela em “Todos pendentes”.' })}</li>`;
        return;
      }
      // Cabeçalho do bloco: nome, quantos, distribuição por status; clique recolhe/abre o bloco
      const head = (r, i) => {
        if (!st.group || (i > 0 && (list[i - 1].bloco || null) === (r.bloco || null))) return '';
        const key = r.bloco || '__sem', inB = list.filter(x => (x.bloco || null) === (r.bloco || null)), closed = st.closed.has(key);
        const nPauta = st.mode === 'pauta' ? 0 : inB.filter(x => pauta.has(x.id)).length;
        return `<li class="mt-grp ${closed ? 'closed' : ''}" style="--b:${blocoColor(r.bloco)}"><button type="button" class="mt-grp-btn" data-mblock="${key}" aria-expanded="${!closed}" title="${closed ? 'Abrir' : 'Recolher'} o bloco">
          ${icon('chevronDown', 'mt-grp-chev')}<span class="grp-ic">${icon('box')}</span>
          <span class="grp-title"><span class="grp-eyebrow">Bloco</span><span class="mt-grp-name">${esc(blocoName(r.bloco))}</span></span>
          <span class="grp-count">${UI.plural(inB.length, 'requisito', 'requisitos')}</span>
          ${nPauta ? `<span class="mt-grp-pauta">${icon('star')}${nPauta} na pauta</span>` : ''}
          <span class="grow"></span>
          <span class="mt-grp-st">${Store.REQ_STATUS.map(x => { const n = inB.filter(y => S(y) === x.id).length; return n ? `<span class="mt-grp-dot" style="--c:${x.color}" title="${esc(x.name)}"><i></i>${n}</span>` : ''; }).join('')}</span>
        </button></li>`;
      };
      box.innerHTML = list.map((r, i) => {
        if (st.group && st.closed.has(r.bloco || '__sem')) return head(r, i);
        const a = Store.allocOf(p, r.id), on = pauta.has(r.id), last = (r.comments || [])[0];
        const nC = (r.comments || []).length, doneNow = st.done.has(r.id) && S(r) === 'completo';
        return head(r, i) + `<li class="mt-row ${on && st.mode !== 'pauta' ? 'is-pauta' : ''} ${doneNow ? 'is-done' : ''} ${a && a.backlog ? 'is-backlog' : ''}" data-rid="${r.id}" tabindex="0" style="--c:${Store.STATUS_MAP[S(r)].color}">
          ${st.mode === 'backlog' ? `<span class="mt-num">${i + 1}</span>` : `<button class="mt-star ${on ? 'on' : ''}" data-star aria-pressed="${on}" title="${on ? 'Tirar da pauta' : 'Colocar na pauta da reunião'}">${icon('star')}</button>`}
          <div class="mt-main">
            <div class="mt-title"><span class="mono">${esc(r.code)}</span><span class="mt-name">${esc(r.name)}</span>${doneNow ? `<span class="mt-donetag">${icon('check')}concluído agora</span>` : ''}</div>
            <div class="mt-meta">${r.bloco && !st.group ? UI.blocoBadge(r.bloco) : ''}
              ${(a ? a.sections : r.sections).map(sid => { const x = Store.SECTION_MAP[sid]; return x ? `<span class="mt-sec" style="--c:${x.color}"><span class="dot"></span>${esc(x.name)}</span>` : ''; }).join('')}
              ${nC ? `<span class="mt-cmt" title="${UI.plural(nC, 'comentário', 'comentários')}">${icon('chat')}${nC}</span>` : ''}${depFlags(p, r.id)}</div>
            ${last ? `<div class="mt-last">${icon('chat')}<span><b>${esc(last.by || 'Sem nome')}</b> · ${UI.fmtDateTime(last.at)} — ${esc(snippet(last.text, 140))}</span></div>` : ''}
          </div>
          <div class="mt-side">${prioBadge(p, r.id, { button: true })}${statusBadge(S(r), { button: true, id: r.id })}${icon('chevronRight', 'mt-go')}</div>
        </li>`;
      }).join('');
    }

    function openReq(root, rid) {
      const r = Store.getReq(rid); if (!r) return;
      const ids = rows().map(x => x.id), idx = ids.indexOf(rid);
      const a = Store.allocOf(p, rid);
      const inPauta = () => pautaIds().includes(rid);
      const descHtml = RichText.toHtml(r.description || '');
      const hasDesc = RichText.toText(descHtml).trim() || /<(table|hr)/i.test(descHtml);
      const info = () => `<dl class="meta mt-kv">
          <dt>Bloco</dt><dd>${r.bloco ? UI.blocoBadge(r.bloco) : '<span class="subtle">Sem bloco</span>'}</dd>
          <dt>Jornadas</dt><dd><div class="row row-wrap gap-1">${(a ? a.sections : r.sections).map(sid => { const x = Store.SECTION_MAP[sid]; return x ? `<span class="mt-sec" style="--c:${x.color}"><span class="dot"></span>${esc(x.name)}</span>` : ''; }).join('')}</div></dd>
          <dt>Sistema core</dt><dd>${r.core === null || r.core === undefined ? '<span class="subtle">Não informado</span>' : coreBadge(r.core)}</dd>
          <dt>Cotador</dt><dd>${r.cotador === null || r.cotador === undefined ? '<span class="subtle">Não informado</span>' : cotBadge(r.cotador)}</dd>
          <dt>Prioridade</dt><dd>${Store.prioridadeOf(p, rid) ? prioBadge(p, rid) : '<span class="subtle">Sem prioridade</span>'}</dd>
          ${(() => { const d = Store.depsOf(p, rid), b = Store.dependentsOf(p, rid), lst = ids => ids.map(x => { const y = Store.getReq(x); return `<span class="mt-dep"><span class="mono">${esc(y.code)}</span><span>${esc(y.name)}</span>${statusBadge(Store.statusOf(p, x), { short: true })}</span>`; }).join('');
            return (d.length ? `<dt>Depende de</dt><dd>${lst(d)}</dd>` : '') + (b.length ? `<dt>Necessário para</dt><dd>${lst(b)}</dd>` : ''); })()}
          ${a && a.backlog ? `<dt>Projeto</dt><dd><span class="badge badge-backlog">${icon('archive')}Backlog — fica para um segundo momento</span></dd>` : ''}
        </dl>`;
      const foot = () => `${a ? `<button class="btn" data-m="backlog">${icon(a.backlog ? 'arrowLeft' : 'archive')}${a.backlog ? 'Tirar do backlog' : 'Mover para backlog'}</button>` : ''}
        ${a && !a.backlog ? `<button class="btn ${inPauta() ? 'btn-soft' : ''}" data-m="pauta">${icon('star')}${inPauta() ? 'Na pauta' : 'Pôr na pauta'}</button>` : ''}
        <a class="btn btn-ghost" href="#/requisito/${r.id}" data-m="open">${icon('edit')}Abrir requisito</a>
        <span class="grow"></span>
        <button class="btn" data-m="prev" ${idx <= 0 ? 'disabled' : ''} title="Requisito anterior da lista">${icon('arrowLeft')}Anterior</button>
        <button class="btn btn-primary" data-m="next" ${idx < 0 || idx >= ids.length - 1 ? 'disabled' : ''} title="Próximo requisito da lista">Próximo${icon('arrowRight')}</button>`;
      let goTo = null;
      UI.modal({
        title: `${r.code} · ${r.name}`, size: 'modal-lg mt-modal',
        subtitle: idx >= 0 ? `${idx + 1} de ${ids.length} · ${st.mode === 'pauta' ? 'pauta da reunião' : st.mode === 'backlog' ? 'backlog' : 'pendentes'}` : '',
        iconHtml: `<span class="modal-ic" style="--c:${Store.STATUS_MAP[S(r)].color}">${icon('users')}</span>`,
        body: `<div class="mt-mgrid">
            <div class="mt-mleft">
              <div class="field"><label class="label">Status neste projeto</label><div id="mt-st">${statusPicker(S(r))}</div></div>
              ${info()}
              <div class="field"><label class="label">Descrição</label><div class="mt-desc rte-body">${hasDesc ? descHtml : '<p class="subtle"><i>Sem descrição cadastrada.</i></p>'}</div></div>
            </div>
            <div class="mt-mright" id="mt-cmts">${commentsCard(r, { title: 'Comentários', hint: 'Vira comentário da reunião de hoje — data e hora entram sozinhas.' })}</div>
          </div>`,
        foot: foot(),
        onMount(api) {
          const el = api.el;
          const repaintFoot = () => { $('.modal-foot', el).innerHTML = foot(); };
          const onCmt = async e => { if (await commentsAct(e, { projectId: p.id, meeting: true })) { $('#mt-cmts', el).innerHTML = commentsCard(Store.getReq(rid), { title: 'Comentários', hint: 'Vira comentário da reunião de hoje — data e hora entram sozinhas.' }); $('[data-cmt-text]', el)?.focus(); } };
          el.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.matches('[data-cmt-text]')) { e.preventDefault(); onCmt(e); } });
          el.addEventListener('click', e => {
            if (e.target.closest('.cmt-card')) { onCmt(e); return; }
            const sb = e.target.closest('#mt-st [data-status]');
            if (sb) {
              const prev = S(r), v = sb.dataset.status; if (prev === v) return;
              Store.setStatus(p.id, rid, v); if (v === 'completo') st.done.add(rid);
              $('#mt-st', el).innerHTML = statusPicker(v);
              $('.modal-ic', el).style.setProperty('--c', Store.STATUS_MAP[v].color);
              UI.toast(`${r.code}: ${Store.STATUS_MAP[v].name}`); paint(root); return;
            }
            const b = e.target.closest('[data-m]'); if (!b) return;
            const m = b.dataset.m;
            if (m === 'open') { api.close(); return; }
            if (m === 'pauta') { Store.togglePauta(p.id, rid); repaintFoot(); paint(root); UI.toast(inPauta() ? `${r.code} na pauta` : `${r.code} saiu da pauta`); return; }
            if (m === 'backlog') {
              const on = !a.backlog; Store.setBacklog(p.id, rid, on);
              UI.toast(on ? `${r.code} movido para o backlog` : `${r.code} voltou para o escopo atual`, 'success', { action: 'Desfazer', onAction: () => { Store.setBacklog(p.id, rid, !on); paint(root); } });
              api.close(); return;
            }
            if (m === 'prev' || m === 'next') { goTo = ids[idx + (m === 'next' ? 1 : -1)]; api.close(); }
          });
        },
        onClose() { paint(root); if (goTo) openReq(root, goTo); },
      });
    }

    return {
      title: 'Reunião · ' + p.name,
      crumbs: [{ label: 'Projetos', href: '#/' }, { label: p.name, href: '#/projeto/' + p.id }, { label: 'Reunião' }],
      html,
      mount(root) {
        paint(root);
        const q = $('#mt-q', root);
        q.addEventListener('input', UI.debounce(() => { st.q = q.value; paint(root); }, 120));
        root.addEventListener('change', e => { if (e.target.matches('[data-mgroup]')) { st.group = e.target.checked; paint(root); } });
        root.addEventListener('click', e => {
          const fc = e.target.closest('[data-f="mstatus"],[data-f="mbloco"],[data-f="msec"],[data-f="mcore"],[data-f="mcot"],[data-f="mprio"]');
          if (fc) { const k = { mstatus: 'status', mbloco: 'bloco', msec: 'section', mcore: 'core', mcot: 'cot', mprio: 'prio' }[fc.dataset.f]; st[k] = fchipValue(fc, st[k]); paint(root); return; }
          const ab = e.target.closest('[data-mblocks]');
          if (ab) { if (ab.dataset.mblocks === 'open') st.closed.clear(); else rows().forEach(r => st.closed.add(r.bloco || '__sem')); paint(root); return; }
          const gb = e.target.closest('[data-mblock]');
          if (gb) { const k = gb.dataset.mblock; st.closed.has(k) ? st.closed.delete(k) : st.closed.add(k); paint(root); return; }
          const m = e.target.closest('[data-mode]');
          if (m) { st.mode = m.dataset.mode; st.status = ''; paint(root); return; }
          const act = e.target.closest('[data-mact]');
          if (act) {
            if (act.dataset.mact === 'focus') { const on = document.body.classList.toggle('meet-focus'); act.classList.toggle('btn-soft', on); return; }
            if (act.dataset.mact === 'clear') {
              const prev = (p.pauta || []).slice(); if (!prev.length) { UI.toast('A pauta já está vazia', 'info'); return; }
              Store.clearPauta(p.id); paint(root);
              UI.toast('Pauta limpa', 'success', { action: 'Desfazer', onAction: () => { prev.forEach(rid => Store.togglePauta(p.id, rid, true)); paint(root); } });
            }
            return;
          }
          const pb = e.target.closest('[data-prio-set]');
          if (pb) { e.stopPropagation(); prioMenu(pb, p.id, pb.dataset.prioSet, () => paint(root)); return; }
          if (e.target.closest('.dep-flag')) { e.stopPropagation(); return; }
          const sb = e.target.closest('[data-status-set]');
          if (sb) { e.stopPropagation(); statusMenu(sb, p.id, sb.dataset.statusSet, () => { const r = Store.getReq(sb.dataset.statusSet); if (r && S(r) === 'completo') st.done.add(r.id); paint(root); }); return; }
          const row = e.target.closest('.mt-row'); if (!row) return;
          if (e.target.closest('[data-star]')) { Store.togglePauta(p.id, row.dataset.rid); paint(root); return; }
          openReq(root, row.dataset.rid);
        });
        root.addEventListener('keydown', e => { const row = e.target.closest && e.target.closest('.mt-row'); if (row && e.key === 'Enter' && e.target === row) openReq(root, row.dataset.rid); });
        // sai do modo apresentação ao trocar de tela
        const off = () => { if (!location.hash.includes('/reuniao')) { document.body.classList.remove('meet-focus'); window.removeEventListener('hashchange', off); } };
        window.addEventListener('hashchange', off);
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* Tela: Prioridades do projeto                                        */
  /* A lista (Prioridade 1, 2, 3… ou o nome que quiser) é criada em cada  */
  /* projeto e só vale nele — a biblioteca não muda.                     */
  /* ------------------------------------------------------------------ */
  const prioVS = {};
  const PRIO_PRESETS = [
    ['Prioridade 1', 'Prioridade 2', 'Prioridade 3'],
    ['Alta', 'Média', 'Baixa'],
    ['MVP', 'Fase 2', 'Fase 3'],
    ['Must have', 'Should have', 'Could have'],
  ];
  function PrioridadesView(id) {
    const p = Store.getProject(id);
    if (!p) return NotFound('Projeto não encontrado', 'Ele pode ter sido excluído.');
    const st = prioVS[id] = prioVS[id] || { q: '', backlog: false };

    const html = `
      <div class="ds-page-head">
        <div class="grow" style="min-width:min(380px, 100%)">
          <div class="eyebrow">${icon('flag')}Prioridades</div>
          <h1>Prioridades do projeto</h1>
          <p>Crie as prioridades de <b>${esc(p.name)}</b> e distribua os requisitos entre elas — arraste um cartão para outra coluna ou clique na etiqueta. Vale só para este projeto: a biblioteca não muda.</p>
        </div>
        <div class="row gap-2 row-wrap">
          <a class="btn" href="#/projeto/${p.id}">${icon('arrowLeft')}Voltar ao projeto</a>
          <a class="btn" href="#/projeto/${p.id}/dependencias">${icon('dep')}Dependências</a>
          <a class="btn btn-ghost" href="#/manual?secao=prioridades">${icon('book')}Manual</a>
        </div>
      </div>
      <div class="settings-grid pr-grid">
        <div class="col gap-6" style="min-width:0">
          <div class="card">
            <div class="card-head"><h3>${icon('flag')} Lista de prioridades</h3><span class="subtle xs" id="pr-count"></span></div>
            <div class="card-body">
              <p class="muted small mb-4">A ordem da lista é a ordem de importância: a primeira é a mais importante. Use o nome que quiser.</p>
              <form class="ramo-add" id="pr-add" novalidate>
                <input class="input" id="pr-name" maxlength="40" placeholder="Nome — ex.: Prioridade 1, Alta, MVP…" autocomplete="off">
                <button class="btn btn-primary" type="submit">${icon('plus')}Adicionar</button>
              </form>
              <div class="field-error hidden mt-2" id="pr-err"></div>
              <div id="pr-presets" class="mt-2"></div>
              <ul class="ramo-list" id="pr-list"></ul>
            </div>
          </div>
        </div>
        <div class="col gap-6 side-col">
          <div class="card card-pad tip-card">
            <div class="row gap-2 strong">${icon('info')}Como usar</div>
            <ul>
              <li>Na <b>lista do projeto</b> há a coluna <i>Prioridade</i>: clique na etiqueta para mudar. Selecione vários e use <i>Definir prioridade</i> para mudar em lote.</li>
              <li>No modo <b>Reunião</b> a prioridade também aparece e muda com um clique.</li>
              <li>Excluir uma prioridade deixa os requisitos dela <i>sem prioridade</i> — nada é apagado.</li>
              <li>Em <b>Dependências</b>, a ferramenta avisa quando um requisito depende de outro com prioridade menor.</li>
            </ul>
          </div>
        </div>
      </div>
      <div class="mt-6">
          <div class="card">
            <div class="card-head"><h3>${icon('grid')} Requisitos por prioridade</h3><span class="subtle xs" id="pr-sub"></span></div>
            <div class="pr-bar">
              ${searchBox('pr-q', st.q, 'Buscar requisito…')}
              <label class="toggle"><input type="checkbox" data-prbacklog ${st.backlog ? 'checked' : ''}><span class="toggle-ui"></span>Mostrar o backlog</label>
            </div>
            <div id="pr-board"></div>
          </div>
      </div>`;

    const reqsOf = () => Store.state.requirements.filter(r => { const a = Store.allocOf(p, r.id); return a && (st.backlog || !a.backlog) && matches(r, st.q); });

    function paintList(root) {
      const list = Store.prioridadesOf(p), box = $('#pr-list', root);
      $('#pr-count', root).textContent = UI.plural(list.length, 'prioridade', 'prioridades');
      $('#pr-presets', root).innerHTML = list.length ? '' : `<div class="pr-presets"><span class="subtle xs">Começar com:</span>${PRIO_PRESETS.map((set, i) => `<button class="btn btn-sm btn-ghost" data-preset="${i}">${icon('plus')}${esc(set.join(', '))}</button>`).join('')}</div>`;
      if (!list.length) { box.innerHTML = `<li class="ramo-none">${icon('flag')}<div><b>Nenhuma prioridade neste projeto</b><br><span class="subtle small">Digite acima ou comece com uma das listas prontas.</span></div></li>`; return; }
      box.innerHTML = list.map((x, i) => `<li class="cfg-item" data-prid="${x.id}" style="--c:${x.color}">
          <span class="pr-pos" title="Ordem de importância">${i + 1}</span>
          <span class="pop-wrap"><button class="ramo-color" data-pr-color="${x.id}" title="Cor da prioridade" aria-label="Cor da prioridade ${esc(x.name)}"></button></span>
          <input class="input ramo-input" value="${esc(x.name)}" data-pr-rename="${x.id}" maxlength="40" aria-label="Nome da prioridade">
          <span class="ramo-usage subtle xs">${UI.plural(Store.prioridadeUsage(p, x.id), 'requisito', 'requisitos')}</span>
          <button class="btn btn-ghost btn-icon btn-sm" data-pr-move="-1" ${i === 0 ? 'disabled' : ''} data-tip="Mais importante">${icon('arrowUp')}</button>
          <button class="btn btn-ghost btn-icon btn-sm" data-pr-move="1" ${i === list.length - 1 ? 'disabled' : ''} data-tip="Menos importante">${icon('arrowDown')}</button>
          <button class="btn btn-ghost btn-icon btn-sm ramo-del" data-pr-del="${x.id}" data-tip="Excluir">${icon('trash')}</button>
        </li>`).join('');
    }

    function paintBoard(root) {
      const list = Store.prioridadesOf(p), reqs = reqsOf(), box = $('#pr-board', root);
      const total = p.allocations.filter(a => st.backlog || !a.backlog).length;
      $('#pr-sub', root).textContent = `${UI.plural(total, 'requisito alocado', 'requisitos alocados')}${st.backlog ? ' (com o backlog)' : ''}`;
      if (!p.allocations.length) { box.innerHTML = emptyState({ iconName: 'layers', title: 'Nenhum requisito alocado', text: 'Aloque requisitos no projeto para dar prioridade a eles.', actions: `<a class="btn btn-primary" href="#/projeto/${p.id}">${icon('arrowLeft')}Ir para o projeto</a>` }); return; }
      if (!list.length) { box.innerHTML = emptyState({ iconName: 'flag', title: 'Crie as prioridades do projeto', text: 'Adicione as prioridades ao lado (ou comece com uma lista pronta). Depois é só arrastar os requisitos para cada uma.' }); return; }
      const cols = [{ id: '', name: 'Sem prioridade', color: 'var(--ink-400)' }].concat(list);
      const card = r => { const a = Store.allocOf(p, r.id);
        return `<div class="pr-card ${a.backlog ? 'is-backlog' : ''}" draggable="true" data-prcard="${r.id}">
          <div class="pr-card-top"><span class="mono subtle">${esc(r.code)}</span>${r.bloco ? UI.blocoBadge(r.bloco) : ''}${a.backlog ? `<span class="badge badge-backlog">${icon('archive')}Backlog</span>` : ''}</div>
          <a class="pr-card-name" href="#/requisito/${r.id}" draggable="false">${esc(r.name)}</a>
          <div class="pr-card-foot">${statusBadge(Store.statusOf(p, r.id), { short: true })}${depFlags(p, r.id)}<span class="grow"></span>${prioBadge(p, r.id, { button: true })}</div>
        </div>`; };
      box.innerHTML = `<div class="pr-board" style="--n:${cols.length}">${cols.map(c => {
        const items = reqs.filter(r => (Store.allocOf(p, r.id).prioridade || '') === c.id).sort(Store.byBloco);
        return `<section class="pr-col ${c.id ? '' : 'is-none'}" data-prcol="${c.id}" style="--c:${c.color}">
          <header class="pr-col-head"><span class="pr-col-dot"></span><span class="pr-col-name">${esc(c.name)}</span><span class="pr-col-n">${items.length}</span></header>
          <div class="pr-col-body">${items.map(card).join('') || `<div class="pr-col-empty">${c.id ? 'Arraste requisitos para cá' : 'Todos têm prioridade 🎉'}</div>`}</div>
        </section>`; }).join('')}</div>`;
    }
    const paint = root => { paintList(root); paintBoard(root); };

    return {
      title: 'Prioridades · ' + p.name,
      crumbs: [{ label: 'Projetos', href: '#/' }, { label: p.name, href: '#/projeto/' + p.id }, { label: 'Prioridades' }],
      html,
      mount(root) {
        paint(root);
        const name = $('#pr-name', root), err = $('#pr-err', root);
        const showErr = msg => { err.textContent = msg; err.classList.toggle('hidden', !msg); name.classList.toggle('is-invalid', !!msg); };
        const add = n => { try { const x = Store.createPrioridade(p.id, n); showErr(''); name.value = ''; paint(root); UI.toast(`Prioridade “${x.name}” criada`); } catch (e) { showErr(e.message); } };
        $('#pr-add', root).addEventListener('submit', e => { e.preventDefault(); add(name.value); name.focus(); });
        name.addEventListener('input', () => showErr(''));
        const q = $('#pr-q', root);
        q.addEventListener('input', UI.debounce(() => { st.q = q.value; paintBoard(root); }, 120));
        root.addEventListener('change', e => {
          if (e.target.matches('[data-prbacklog]')) { st.backlog = e.target.checked; paintBoard(root); return; }
          const inp = e.target.closest('[data-pr-rename]'); if (!inp) return;
          const x = Store.getPrioridade(p, inp.dataset.prRename); if (!x) return;
          if (inp.value.trim() === x.name) { inp.value = x.name; return; }
          try { Store.updatePrioridade(p.id, x.id, { name: inp.value }); UI.toast('Prioridade renomeada'); paint(root); }
          catch (er) { UI.toast(er.message, 'error'); inp.value = x.name; }
        });
        root.addEventListener('keydown', e => {
          const inp = e.target.closest('[data-pr-rename]'); if (!inp) return;
          if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
          if (e.key === 'Escape') { inp.value = Store.getPrioridade(p, inp.dataset.prRename)?.name || inp.value; inp.blur(); }
        });
        root.addEventListener('click', async e => {
          const t = e.target.closest('[data-preset],[data-pr-move],[data-pr-del],[data-pr-color],[data-pr-pick],[data-prio-set]');
          if (!t) return;
          if (t.dataset.prioSet) { e.stopPropagation(); prioMenu(t, p.id, t.dataset.prioSet, () => paint(root)); return; }
          if (t.dataset.preset) { PRIO_PRESETS[+t.dataset.preset].forEach(n => { if (!Store.prioridadeNameTaken(p, n)) Store.createPrioridade(p.id, n); }); paint(root); UI.toast('Prioridades criadas — agora arraste os requisitos para cada uma'); return; }
          if (t.dataset.prPick) { Store.updatePrioridade(p.id, t.dataset.item, { color: t.dataset.prPick }); paint(root); return; }
          const pid = t.closest('[data-prid]')?.dataset.prid;
          if (t.dataset.prMove) { Store.movePrioridade(p.id, pid, +t.dataset.prMove); paint(root); return; }
          if (t.dataset.prColor) {
            const wrap = t.parentElement, open = wrap.querySelector('.color-pop');
            $$('.color-pop', root).forEach(x => x.remove());
            if (!open) wrap.insertAdjacentHTML('beforeend', `<div class="color-pop">${Store.PRIO_COLORS.map(c => `<button style="--sw:${c}" data-pr-pick="${c}" data-item="${pid}" aria-label="Cor ${c}"></button>`).join('')}</div>`);
            return;
          }
          if (t.dataset.prDel) {
            const x = Store.getPrioridade(p, pid), n = Store.prioridadeUsage(p, pid);
            const ok = await UI.confirm({ title: `Excluir a prioridade “${x.name}”?`, message: n ? `${UI.plural(n, 'requisito fica', 'requisitos ficam')} sem prioridade neste projeto — nada é apagado.` : 'Nenhum requisito usa esta prioridade.', confirmText: 'Excluir prioridade', danger: true });
            if (!ok) return;
            Store.deletePrioridade(p.id, pid); paint(root); UI.toast(`Prioridade “${x.name}” excluída`);
          }
        });
        document.addEventListener('mousedown', function close(ev) {
          if (!root.isConnected) { document.removeEventListener('mousedown', close); return; }
          if (!ev.target.closest('.pop-wrap')) $$('.color-pop', root).forEach(x => x.remove());
        });
        // Arrastar e soltar entre as colunas
        let dragId = null;
        root.addEventListener('dragstart', e => { const c = e.target.closest && e.target.closest('[data-prcard]'); if (!c) return; dragId = c.dataset.prcard; c.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', dragId); } catch (er) { /* ignora */ } });
        root.addEventListener('dragend', () => { dragId = null; $$('.dragging,.drop-on', root).forEach(x => x.classList.remove('dragging', 'drop-on')); });
        root.addEventListener('dragover', e => { const col = dragId && e.target.closest('[data-prcol]'); if (!col) return; e.preventDefault(); $$('.drop-on', root).forEach(x => x !== col && x.classList.remove('drop-on')); col.classList.add('drop-on'); });
        root.addEventListener('drop', e => {
          const col = e.target.closest('[data-prcol]'); if (!col || !dragId) return;
          e.preventDefault();
          const rid = dragId, prev = Store.allocOf(p, rid)?.prioridade || null, next = col.dataset.prcol || null;
          dragId = null;
          if (prev === next) { paintBoard(root); return; }
          Store.setPrioridade(p.id, rid, next); paint(root);
          const r = Store.getReq(rid), x = next ? Store.getPrioridade(p, next) : null;
          UI.toast(`${r.code}: ${x ? x.name : 'sem prioridade'}`, 'success', { action: 'Desfazer', onAction: () => { Store.setPrioridade(p.id, rid, prev); paint(root); } });
        });
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /* Tela: Dependências de requisitos (dentro do projeto)                */
  /* "A depende de B": B precisa ser desenvolvido antes de A.            */
  /* ------------------------------------------------------------------ */
  const depVS = {};
  function DependenciasView(id, query) {
    const p = Store.getProject(id);
    if (!p) return NotFound('Projeto não encontrado', 'Ele pode ter sido excluído.');
    const st = depVS[id] = depVS[id] || { a: '', b: '', q: '', focus: '' };
    if (query && query.get('req')) { st.focus = query.get('req'); st.a = st.focus; st.b = ''; }
    const alive = rid => rid && Store.allocOf(p, rid);
    if (!alive(st.a)) st.a = ''; if (!alive(st.b)) st.b = ''; if (!alive(st.focus)) st.focus = '';
    const code = rid => Store.getReq(rid)?.code || '';
    const reqLabel = rid => { const r = Store.getReq(rid); return r ? `<span class="mono">${esc(r.code)}</span> ${esc(r.name)}` : ''; };

    const html = `
      <div class="ds-page-head">
        <div class="grow" style="min-width:min(380px, 100%)">
          <div class="eyebrow">${icon('dep')}Dependências</div>
          <h1>Dependências de requisitos</h1>
          <p>Diga quais requisitos de <b>${esc(p.name)}</b> dependem de outros para serem desenvolvidos. Vale só para este projeto: a biblioteca não muda.</p>
        </div>
        <div class="row gap-2 row-wrap">
          <a class="btn" href="#/projeto/${p.id}">${icon('arrowLeft')}Voltar ao projeto</a>
          <a class="btn" href="#/projeto/${p.id}/prioridades">${icon('flag')}Prioridades</a>
          <a class="btn btn-ghost" href="#/manual?secao=dependencias">${icon('book')}Manual</a>
        </div>
      </div>
      <div class="card dp-new">
        <div class="card-head"><h3>${icon('plus')} Criar dependência</h3><span class="subtle xs">O pré-requisito precisa ser desenvolvido antes</span></div>
        <div class="card-body">
          <div class="dp-form">
            <div class="dp-slot"><label class="label">Requisito</label><div id="dp-pa"></div></div>
            <div class="dp-arrow">${icon('arrowRight')}<span>depende de</span></div>
            <div class="dp-slot"><label class="label">Pré-requisito <span class="subtle xs">(desenvolvido antes)</span></label><div id="dp-pb"></div></div>
            <button class="btn btn-primary dp-go" id="dp-create" type="button">${icon('dep')}Criar dependência</button>
          </div>
          <div class="field-error hidden mt-2" id="dp-err"></div>
          <p class="subtle xs mt-2" id="dp-hint"></p>
        </div>
      </div>
      <div id="dp-sum" class="mt-4"></div>
      <div id="dp-issues"></div>
      <div class="dp-grid mt-4">
        <div class="card">
          <div class="card-head"><h3>${icon('list')} Dependências</h3><span class="subtle xs" id="dp-count"></span></div>
          <div class="pr-bar">${searchBox('dp-q', st.q, 'Buscar requisito…')}<span id="dp-focus"></span></div>
          <div id="dp-list"></div>
        </div>
        <div class="card">
          <div class="card-head"><h3>${icon('layers')} Ordem de desenvolvimento</h3></div>
          <div class="card-body"><p class="subtle small mb-4">Cada etapa só depende das anteriores. Dentro da etapa, pela prioridade.</p><div id="dp-order"></div></div>
        </div>
      </div>`;

    const allocated = () => Store.state.requirements.filter(r => Store.allocOf(p, r.id)).sort(Store.byBloco);
    /** Por que B não pode ser pré-requisito de A (ou '' se pode). */
    const blockReason = (a, b) => !a ? '' : a === b ? 'é o próprio requisito' : Store.depsOf(p, a).includes(b) ? 'já é pré-requisito' : Store.depPath(p, b, a) ? 'criaria um ciclo' : '';

    function picker(slot, value, placeholder) {
      const cur = value ? Store.getReq(value) : null;
      const opts = allocated().map(r => { const why = slot === 'b' ? blockReason(st.a, r.id) : '';
        return `<button type="button" role="option" class="bsel-opt ${value === r.id ? 'on' : ''} ${why ? 'is-off' : ''}" style="--c:${blocoColor(r.bloco)}" data-dp-opt="${r.id}" data-q="${esc(UI.normalizeText(r.code + ' ' + r.name))}" ${why ? `disabled title="${esc(why)}"` : ''}>
          <span class="bsel-dot"></span><span class="bsel-name"><span class="mono subtle">${esc(r.code)}</span> ${esc(r.name)}</span>${why ? `<span class="bsel-n">${esc(why)}</span>` : ''}${icon('check', 'bsel-ck')}</button>`; }).join('');
      return `<div class="bsel dp-pick" data-dp-slot="${slot}">
        <button type="button" class="bsel-btn ${cur ? '' : 'is-sem'}" data-dp-btn aria-haspopup="listbox" aria-expanded="false" style="--c:${cur ? blocoColor(cur.bloco) : 'var(--ink-400)'}">
          <span class="bsel-dot"></span><span class="bsel-val">${cur ? `${esc(cur.code)} · ${esc(cur.name)}` : placeholder}</span>${icon('chevronDown', 'bsel-chev')}</button>
        <div class="bsel-pop hidden" role="listbox">
          <div class="bsel-search">${icon('search')}<input class="input" placeholder="Buscar por código ou nome…" data-dp-q autocomplete="off"></div>
          <div class="bsel-list">${opts || '<div class="bsel-empty">Nenhum requisito alocado no projeto.</div>'}</div>
          <div class="bsel-empty hidden" data-dp-none>Nenhum requisito com esse nome.</div>
        </div></div>`;
    }

    function paintForm(root) {
      $('#dp-pa', root).innerHTML = picker('a', st.a, 'Escolha o requisito…');
      $('#dp-pb', root).innerHTML = picker('b', st.b, 'Escolha de qual ele depende…');
      $('#dp-create', root).disabled = !(st.a && st.b);
      const d = st.a ? Store.depsOf(p, st.a) : [];
      $('#dp-hint', root).innerHTML = st.a && d.length ? `${esc(code(st.a))} já depende de ${d.map(x => `<b>${esc(code(x))}</b>`).join(', ')}.` : 'Um requisito pode depender de vários. Ciclos (A depende de B e B depende de A, mesmo indiretamente) não são permitidos.';
    }

    function paintSummary(root) {
      const deps = Store.dependencyList(p), ord = Store.devOrder(p), iss = Store.dependencyIssues(p);
      const n = new Set(deps.map(d => d.from)).size;
      $('#dp-sum', root).innerHTML = deps.length ? `<div class="dp-tiles">
        <div class="dp-tile"><b>${deps.length}</b><span>${deps.length === 1 ? 'dependência' : 'dependências'}</span></div>
        <div class="dp-tile"><b>${n}</b><span>${n === 1 ? 'requisito depende de outros' : 'requisitos dependem de outros'}</span></div>
        <div class="dp-tile"><b>${ord.steps.length}</b><span>${ord.steps.length === 1 ? 'etapa de desenvolvimento' : 'etapas de desenvolvimento'}</span></div>
        <div class="dp-tile ${iss.length ? 'is-warn' : 'is-ok'}"><b>${iss.length}</b><span>${iss.length === 1 ? 'ponto de atenção' : 'pontos de atenção'}</span></div></div>` : '';
      $('#dp-issues', root).innerHTML = iss.length ? `<div class="card dp-warn mt-4"><div class="card-head"><h3>${icon('alert')} Pontos de atenção</h3></div><ul>${iss.map(x => {
        const pf = Store.prioridadeOf(p, x.from), pt = Store.prioridadeOf(p, x.to);
        return x.type === 'prio'
          ? `<li>${icon('flag')}<span><b>${esc(code(x.from))}</b> (${esc(pf.name)}) depende de <b>${esc(code(x.to))}</b>, que está ${pt ? `em <b>${esc(pt.name)}</b>` : '<b>sem prioridade</b>'} — o pré-requisito deveria ter prioridade igual ou maior.</span>
              <button class="btn btn-sm" data-fix-prio="${x.to}" data-to="${pf.id}">Passar ${esc(code(x.to))} para ${esc(pf.name)}</button></li>`
          : `<li>${icon('archive')}<span><b>${esc(code(x.to))}</b> está no <b>backlog</b>, mas <b>${esc(code(x.from))}</b> depende dele e está no escopo atual.</span>
              <button class="btn btn-sm" data-fix-backlog="${x.to}">Tirar ${esc(code(x.to))} do backlog</button></li>`; }).join('')}</ul></div>` : '';
    }

    function paintList(root) {
      const deps = Store.dependencyList(p), box = $('#dp-list', root);
      $('#dp-count', root).textContent = UI.plural(deps.length, 'dependência', 'dependências');
      $('#dp-focus', root).innerHTML = st.focus ? `<button class="fchip on" data-dp-unfocus>${icon('filter', 'fic')}<span>Só ${esc(code(st.focus))}</span><span class="fx">${icon('x')}</span></button>` : '';
      if (!deps.length) { box.innerHTML = emptyState({ iconName: 'dep', title: 'Nenhuma dependência ainda', text: p.allocations.length > 1 ? 'Escolha acima um requisito e de qual ele depende.' : 'Aloque pelo menos dois requisitos no projeto para criar dependências.' }); return; }
      const froms = [...new Set(deps.map(d => d.from))].map(Store.getReq).filter(Boolean)
        .filter(r => !st.focus || r.id === st.focus || Store.depsOf(p, r.id).includes(st.focus))
        .filter(r => !st.q || matches(r, st.q) || Store.depsOf(p, r.id).some(x => matches(Store.getReq(x), st.q)))
        .sort((x, y) => Store.prioRank(p, x.id) - Store.prioRank(p, y.id) || Store.byBloco(x, y));
      if (!froms.length) { box.innerHTML = emptyState({ iconName: 'search', title: 'Nada encontrado', text: st.focus && !Store.depsOf(p, st.focus).length && !Store.dependentsOf(p, st.focus).length ? `${esc(code(st.focus))} ainda não tem dependências. Crie acima.` : 'Limpe a busca ou o filtro.' }); return; }
      box.innerHTML = `<ul class="dp-list">${froms.map(r => {
        const blk = Store.dependentsOf(p, r.id);
        return `<li class="dp-item ${st.focus === r.id ? 'is-focus' : ''}">
          <div class="dp-head"><a href="#/requisito/${r.id}" class="strong req-link">${reqLabel(r.id)}</a><span class="grow"></span>${statusBadge(Store.statusOf(p, r.id), { short: true })}${prioBadge(p, r.id, { button: true })}</div>
          <div class="dp-deps"><span class="dp-lbl">${icon('dep')}Depende de</span>${Store.depsOf(p, r.id).map(to => { const t = Store.getReq(to), pt = Store.prioridadeOf(p, to);
            return `<span class="dp-chip" style="--c:${pt ? pt.color : 'var(--ink-400)'}"><button type="button" class="dp-chip-go" data-dp-focus="${to}" data-tip="${esc(t.name)}${pt ? ' · ' + esc(pt.name) : ''} — ver as dependências dele">${esc(t.code)} <span class="dp-chip-name">${esc(t.name)}</span></button><button type="button" class="dp-x" data-dp-del="${r.id}|${to}" aria-label="Remover dependência de ${esc(t.code)}" data-tip="Remover esta dependência">${icon('x')}</button></span>`; }).join('')}
            <button type="button" class="btn btn-sm btn-ghost" data-dp-addto="${r.id}">${icon('plus')}Adicionar</button></div>
          ${blk.length ? `<div class="dp-blk">${icon('link')}Necessário para ${blk.map(x => `<button type="button" class="linklike" data-dp-focus="${x}">${esc(code(x))}</button>`).join(', ')}</div>` : ''}
        </li>`; }).join('')}</ul>`;
    }

    function paintOrder(root) {
      const ord = Store.devOrder(p), box = $('#dp-order', root);
      if (!ord.steps.length) { box.innerHTML = '<p class="subtle small">Aparece quando houver dependências.</p>'; return; }
      box.innerHTML = `<ol class="dp-steps">${ord.steps.map((ids, i) => `<li><div class="dp-step-h"><span class="dp-step-n">${i + 1}</span>Etapa ${i + 1}${i === 0 ? ' <span class="subtle xs">— não depende de nada</span>' : ''}</div>
          <ul>${ids.map(rid => { const r = Store.getReq(rid), pr = Store.prioridadeOf(p, rid);
            return `<li><button type="button" class="dp-step-req ${st.focus === rid ? 'on' : ''}" data-dp-focus="${rid}"><span class="mono subtle">${esc(r.code)}</span> <span class="dp-step-name">${esc(r.name)}</span></button>${pr ? `<span class="pr-dot" style="--c:${pr.color}" data-tip="${esc(pr.name)}"></span>` : ''}</li>`; }).join('')}</ul></li>`).join('')}</ol>
        ${ord.cycle.length ? `<p class="dp-cycle">${icon('alert')}Há um ciclo entre ${ord.cycle.map(code).join(', ')} (veio de dados antigos ou da pasta da equipe). Remova uma das dependências.</p>` : ''}`;
    }

    const paint = root => { paintForm(root); paintSummary(root); paintList(root); paintOrder(root); };

    return {
      title: 'Dependências · ' + p.name,
      crumbs: [{ label: 'Projetos', href: '#/' }, { label: p.name, href: '#/projeto/' + p.id }, { label: 'Dependências' }],
      html,
      mount(root) {
        paint(root);
        const err = $('#dp-err', root);
        const showErr = msg => { err.textContent = msg; err.classList.toggle('hidden', !msg); };
        const closePops = () => $$('.dp-pick .bsel-pop', root).forEach(x => { x.classList.add('hidden'); x.previousElementSibling.setAttribute('aria-expanded', 'false'); });
        const q = $('#dp-q', root);
        q.addEventListener('input', UI.debounce(() => { st.q = q.value; paintList(root); }, 120));
        root.addEventListener('input', e => {
          if (!e.target.matches('[data-dp-q]')) return;
          const pop = e.target.closest('.bsel-pop'), t = UI.normalizeText(e.target.value);
          let n = 0; $$('[data-dp-opt]', pop).forEach(o => { const ok = !t || o.dataset.q.includes(t); o.classList.toggle('hidden', !ok); n += ok; });
          $('[data-dp-none]', pop).classList.toggle('hidden', !!n);
        });
        root.addEventListener('keydown', e => {
          if (e.target.matches('[data-dp-q]') && e.key === 'Enter') { e.preventDefault(); const o = $$('[data-dp-opt]:not(.hidden):not([disabled])', e.target.closest('.bsel-pop'))[0]; o && o.click(); }
          if (e.key === 'Escape' && e.target.closest('.dp-pick')) closePops();
        });
        document.addEventListener('mousedown', function close(ev) {
          if (!root.isConnected) { document.removeEventListener('mousedown', close); return; }
          if (!ev.target.closest('.dp-pick')) closePops();
        });
        root.addEventListener('click', async e => {
          const btn = e.target.closest('[data-dp-btn]');
          if (btn) {
            const pop = btn.nextElementSibling, open = pop.classList.contains('hidden');
            closePops();
            if (open) { pop.classList.remove('hidden'); btn.setAttribute('aria-expanded', 'true'); const inp = $('[data-dp-q]', pop); inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.focus(); }
            return;
          }
          const opt = e.target.closest('[data-dp-opt]');
          if (opt) {
            const slot = opt.closest('[data-dp-slot]').dataset.dpSlot;
            st[slot] = opt.dataset.dpOpt;
            if (slot === 'a' && blockReason(st.a, st.b)) st.b = '';
            showErr(''); paintForm(root);
            if (slot === 'a' && !st.b) setTimeout(() => $('#dp-pb [data-dp-btn]', root)?.click(), 0);
            return;
          }
          if (e.target.closest('#dp-create')) {
            try {
              Store.addDependency(p.id, st.a, st.b);
              const a = st.a, b = st.b;
              UI.toast(`${code(a)} agora depende de ${code(b)}`, 'success', { action: 'Desfazer', onAction: () => { Store.removeDependency(p.id, a, b); paint(root); } });
              st.b = ''; showErr(''); paint(root);
            } catch (er) { showErr(er.message); }
            return;
          }
          const t = e.target.closest('[data-dp-del],[data-dp-focus],[data-dp-unfocus],[data-dp-addto],[data-fix-prio],[data-fix-backlog],[data-prio-set]');
          if (!t) return;
          if (t.dataset.prioSet) { e.stopPropagation(); prioMenu(t, p.id, t.dataset.prioSet, () => paint(root)); return; }
          if (t.dataset.dpDel) {
            const [a, b] = t.dataset.dpDel.split('|');
            Store.removeDependency(p.id, a, b); paint(root);
            UI.toast(`${code(a)} não depende mais de ${code(b)}`, 'info', { action: 'Desfazer', onAction: () => { try { Store.addDependency(p.id, a, b); } catch (er) { UI.toast(er.message, 'error'); } paint(root); } });
            return;
          }
          if (t.dataset.dpFocus) { st.focus = t.dataset.dpFocus; st.a = st.focus; st.b = ''; showErr(''); paint(root); history.replaceState(null, '', `#/projeto/${p.id}/dependencias?req=${st.focus}`); return; }
          if ('dpUnfocus' in t.dataset) { st.focus = ''; paint(root); history.replaceState(null, '', `#/projeto/${p.id}/dependencias`); return; }
          if (t.dataset.dpAddto) { st.a = t.dataset.dpAddto; st.b = ''; showErr(''); paintForm(root); $('.dp-new', root).scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => $('#dp-pb [data-dp-btn]', root)?.click(), 250); return; }
          if (t.dataset.fixPrio) {
            const rid = t.dataset.fixPrio, prev = Store.allocOf(p, rid).prioridade || null;
            Store.setPrioridade(p.id, rid, t.dataset.to); paint(root);
            UI.toast(`${code(rid)}: ${Store.getPrioridade(p, t.dataset.to).name}`, 'success', { action: 'Desfazer', onAction: () => { Store.setPrioridade(p.id, rid, prev); paint(root); } });
            return;
          }
          if (t.dataset.fixBacklog) {
            const rid = t.dataset.fixBacklog; Store.setBacklog(p.id, rid, false); paint(root);
            UI.toast(`${code(rid)} voltou para o escopo atual`, 'success', { action: 'Desfazer', onAction: () => { Store.setBacklog(p.id, rid, true); paint(root); } });
          }
        });
      },
    };
  }

  function StatusView(id) {
    const p = Store.getProject(id);
    if (!p) return NotFound('Projeto não encontrado', 'Ele pode ter sido excluído.');
    return {
      title: 'Status executivo · ' + p.name,
      crumbs: [{ label: 'Projetos', href: '#/' }, { label: p.name, href: '#/projeto/' + p.id }, { label: 'Status executivo' }],
      html: `<div class="sx-view">
        <div class="ds-page-head sx-head">
          <div style="min-width:0"><div class="eyebrow">${icon('chart')}Status executivo</div>
            <h1 class="ellipsis">${esc(p.name)}</h1>
            <p>Três slides montados com os números do projeto: visão geral, onde está o desenvolvimento e o que falta. Sempre atualizados — baixe de novo quando o projeto mudar.</p></div>
          <div class="row gap-2 spec-actions">
            <a class="btn btn-ghost" href="#/projeto/${p.id}">${icon('arrowLeft')}Voltar ao projeto</a>
            <button class="btn btn-primary" data-act="pptx">${icon('download')}Baixar PowerPoint</button>
            <button class="btn" data-act="print">${icon('file')}Imprimir / salvar PDF</button>
          </div>
        </div>
        <div class="sx-deck" id="sx-deck">${Status.html(p)}</div>
      </div>`,
      mount(root) {
        const fit = () => $$('.sx-wrap', root).forEach(w => w.style.setProperty('--k', w.clientWidth / Status.W));
        fit();
        const ro = new ResizeObserver(fit); ro.observe($('#sx-deck', root));
        root.addEventListener('click', async e => {
          const b = e.target.closest('[data-act]'); if (!b) return;
          if (b.dataset.act === 'print') window.print();
          if (b.dataset.act === 'pptx') { b.disabled = true; try { await Status.download(p); UI.toast('Apresentação baixada (3 slides)'); } catch (er) { UI.toast('Não foi possível gerar o PowerPoint', 'error'); } b.disabled = false; }
        });
      },
    };
  }

  function ContratacaoView(id) {
    const p = Store.getProject(id);
    if (!p) return NotFound('Projeto não encontrado', 'Ele pode ter sido excluído.');
    const crumbs = [{ label: 'Projetos', href: '#/' }, { label: p.name, href: '#/projeto/' + p.id }, { label: 'Contratação' }];
    if (!p.allocations.length) {
      return { title: 'Contratação', crumbs, html: `<div class="card">${emptyState({ iconName: 'chart', title: 'Nada para apresentar ainda', text: 'Aloque requisitos neste projeto e marque o que não existe no sistema core ou no cotador.', actions: `<a class="btn btn-primary" href="#/projeto/${p.id}">${icon('arrowLeft')}Voltar ao projeto</a>` })}</div>` };
    }
    const o = Object.assign({}, p.contratacao);
    const NUMS = ['investimento', 'mensal', 'prazo', 'horas', 'custoHora', 'ganho'];
    const m0 = Contratacao.model(p, o);
    const campo = (k, label, ph, hint = '') => `<div class="field"><label class="label" for="ct-${k}">${label}</label>
      <input class="input" id="ct-${k}" data-k="${k}" value="${esc(o[k] || '')}" placeholder="${esc(ph)}" autocomplete="off" ${NUMS.includes(k) ? 'inputmode="decimal" maxlength="24"' : 'maxlength="160"'}>
      ${hint ? `<span class="hint">${hint}</span>` : ''}<span class="field-error hidden" data-err="${k}">Use só números, como 250.000 ou 250 mil</span></div>`;
    return {
      title: 'Contratação · ' + p.name, crumbs,
      html: `<div class="sx-view">
        <div class="ds-page-head sx-head">
          <div style="min-width:0"><div class="eyebrow">${icon('flag')}Apresentação de contratação</div>
            <h1 class="ellipsis">${esc(p.name)}</h1>
            <p>Três slides para a liderança: por que contratar, o impacto de não contratar e a decisão pedida. Os números do escopo vêm do projeto; complete os de custo e ganho abaixo.</p></div>
          <div class="row gap-2 spec-actions">
            <a class="btn btn-ghost" href="#/projeto/${p.id}">${icon('arrowLeft')}Voltar ao projeto</a>
            <button class="btn btn-primary" data-act="pptx">${icon('download')}Baixar PowerPoint</button>
            <button class="btn" data-act="print">${icon('file')}Imprimir / salvar PDF</button>
          </div>
        </div>
        <div class="card ct-form sx-head">
          <div class="ct-grid">
            <div class="ct-obj">${campo('objeto', 'O que contratar', Contratacao.objetoPadrao(p))}</div>
            <div class="field"><label class="label" for="ct-alvo">Contar o que falta em</label>
              <select class="select" id="ct-alvo" data-k="alvo">${Object.entries(Contratacao.ALVOS).map(([k, a]) => `<option value="${k}" ${m0.alvoId === k ? 'selected' : ''}>${a.nome}</option>`).join('')}</select></div>
            ${campo('investimento', 'Investimento (R$)', 'Ex.: 250.000')}
            ${campo('mensal', 'Custo mensal depois (R$)', 'Ex.: 5.000', 'Licença, suporte, manutenção')}
            ${campo('prazo', 'Prazo (meses)', 'Ex.: 6')}
            ${campo('horas', 'Horas manuais por mês', 'Ex.: 320', 'Trabalho que a contratação elimina')}
            ${campo('custoHora', 'Custo da hora (R$)', 'Ex.: 80')}
            ${campo('ganho', 'Outro ganho por mês (R$)', 'Ex.: 30.000', 'Margem ou economia, não o prêmio bruto')}
            <div class="field ct-wide"><label class="label" for="ct-impactos">Impactos de não contratar</label>
              <textarea class="textarea" id="ct-impactos" data-k="impactos" rows="4" maxlength="1200">${esc(o.impactos || '')}</textarea>
              <span class="hint">Um por linha, até 4. Em branco, a ferramenta escreve a partir dos números do projeto. <button class="btn btn-ghost btn-sm" type="button" data-act="sugerir">Usar os sugeridos como base</button></span></div>
            <div class="field ct-wide"><label class="label" for="ct-pedido">Decisão pedida à liderança</label>
              <textarea class="textarea" id="ct-pedido" data-k="pedido" rows="4" maxlength="200" placeholder="${esc(Contratacao.pedidoPadrao(m0))}">${esc(o.pedido || '')}</textarea></div>
          </div>
          <div class="ct-aviso small" id="ct-aviso" role="status"></div>
        </div>
        <div class="sx-deck" id="sx-deck"></div>
      </div>`,
      mount(root) {
        const fit = () => $$('.sx-wrap', root).forEach(w => w.style.setProperty('--k', w.clientWidth / Status.W));
        const paint = () => {
          const m = Contratacao.model(p, o), falta = Contratacao.faltando(m);
          $('#sx-deck', root).innerHTML = Contratacao.html(p, o); fit();
          $('#ct-impactos', root).placeholder = Contratacao.sugestoes(m).join('\n');
          $('#ct-pedido', root).placeholder = Contratacao.pedidoPadrao(m);
          NUMS.forEach(k => { const bad = Number.isNaN(Contratacao.parseNum(o[k])); $(`[data-err="${k}"]`, root).classList.toggle('hidden', !bad); $('#ct-' + k, root).setAttribute('aria-invalid', bad); });
          $('#ct-aviso', root).innerHTML = [
            !m.falta.length && `<b>Nenhum requisito falta em ${esc(m.alvo.nome.toLowerCase())}.</b> Marque no projeto o que não existe, para ter o que apresentar.`,
            m.falta.length && m.ni && `${m.ni === 1 ? '1 requisito ainda não tem' : m.ni + ' requisitos ainda não têm'} a marcação de existe ou não no sistema. O que falta pode ser maior.`,
            m.liquido !== null && m.liquido <= 0 && '<b>O custo mensal é maior que o ganho.</b> Assim o investimento não se paga.',
            falta.length && `Para fortalecer o pedido, informe: ${falta.join(', ')}. O que ficar em branco não aparece nos slides.`,
          ].filter(Boolean).map(x => `<p>${x}</p>`).join('');
        };
        paint();
        const ro = new ResizeObserver(fit); ro.observe($('#sx-deck', root));
        root.addEventListener('input', e => { const k = e.target.dataset.k; if (!k) return; o[k] = e.target.value; paint(); });
        root.addEventListener('change', e => { if (e.target.dataset.k) Store.setContratacao(p.id, o); });
        root.addEventListener('click', async e => {
          const b = e.target.closest('[data-act]'); if (!b) return;
          if (b.dataset.act === 'print') window.print();
          if (b.dataset.act === 'sugerir') { const t = $('#ct-impactos', root); t.value = o.impactos = Contratacao.sugestoes(Contratacao.model(p, o)).join('\n'); Store.setContratacao(p.id, o); paint(); t.focus(); }
          if (b.dataset.act === 'pptx') { b.disabled = true; try { await Contratacao.download(p, o); UI.toast('Apresentação baixada (3 slides)'); } catch (er) { UI.toast('Não foi possível gerar o PowerPoint', 'error'); } b.disabled = false; }
        });
      },
    };
  }

  function SpecView(id) {
    const p = Store.getProject(id);
    if (!p) return NotFound('Projeto não encontrado', 'Ele pode ter sido excluído.');
    vs.spec = vs.spec || {};
    const o = vs.spec[id] = vs.spec[id] || { version: '1.0', author: Store.author, toc: true, pend: true, matrix: true };
    const crumbs = [{ label: 'Projetos', href: '#/' }, { label: p.name, href: '#/projeto/' + p.id }, { label: 'Especificação' }];
    if (!p.allocations.length) {
      return { title: 'Especificação', crumbs, html: `<div class="card">${emptyState({ iconName: 'file', title: 'Nada para especificar ainda', text: 'Aloque requisitos neste projeto e volte aqui para gerar o documento.', actions: `<a class="btn btn-primary" href="#/projeto/${p.id}">${icon('arrowLeft')}Voltar ao projeto</a>` })}</div>` };
    }
    // Texto do rodapé da impressão (nome do projeto) vai numa string de CSS: escapa aspas, barras e quebras
    const cssStr = v => '"' + String(v).replace(/[\\"]/g, '\\$&').replace(/[\r\n]+/g, ' ') + '"';
    const toggle = (k, label, hint) => `<label class="toggle"><input type="checkbox" data-opt="${k}" ${o[k] ? 'checked' : ''}><span class="toggle-ui"></span><span>${label}${hint ? ` <span class="subtle xs">${hint}</span>` : ''}</span></label>`;
    const paint = root => { $('#spec-doc', root).innerHTML = Spec.body(p, o).html; };
    return {
      title: 'Especificação · ' + p.name, crumbs,
      html: `<div class="spec-view">
        <div class="ds-page-head spec-head">
          <div style="min-width:0"><div class="eyebrow">${icon('file')}Especificação funcional</div>
            <h1 class="ellipsis">${esc(p.name)}</h1>
            <p>Documento para enviar à TI: cada bloco com as jornadas em que aparece, o ramo e todos os requisitos com a descrição completa.</p></div>
          <div class="row gap-2 spec-actions">
            <a class="btn btn-ghost" href="#/projeto/${p.id}">${icon('arrowLeft')}Voltar ao projeto</a>
            <button class="btn btn-primary" data-act="print">${icon('download')}Imprimir / salvar PDF</button>
            <button class="btn" data-act="word">${icon('file')}Baixar Word</button>
            <button class="btn" data-act="html">${icon('download')}Baixar HTML</button>
          </div>
        </div>
        <div class="card spec-toolbar">
          <div class="spec-fields">
            <div class="field"><label class="label" for="spec-ver">Versão</label><input class="input" id="spec-ver" value="${esc(o.version)}" maxlength="20" autocomplete="off"></div>
            <div class="field"><label class="label" for="spec-author">Elaborado por</label><input class="input" id="spec-author" value="${esc(o.author)}" maxlength="80" placeholder="Seu nome ou da área" autocomplete="off"></div>
          </div>
          <div class="spec-opts">
            ${toggle('toc', 'Sumário')}
            ${toggle('pend', 'Pendências do escopo', '(anexo)')}
            ${toggle('matrix', 'Matriz de rastreabilidade', '(anexo)')}
          </div>
        </div>
        <style>@page { size: A4; margin: 18mm 16mm 20mm;
          @bottom-left { content: ${cssStr('Especificação funcional · ' + p.name)}; font: 8pt Calibri, Arial, sans-serif; color: #5A6282; }
          @bottom-right { content: "Página " counter(page) " de " counter(pages); font: 8pt Calibri, Arial, sans-serif; color: #5A6282; } }
        ${Spec.CSS}</style>
        <div class="spec-paper"><div id="spec-doc"></div></div>
      </div>`,
      mount(root) {
        paint(root);
        const upd = UI.debounce(() => paint(root), 250);
        $('#spec-ver', root).addEventListener('input', e => { o.version = e.target.value; upd(); });
        $('#spec-author', root).addEventListener('input', e => { o.author = e.target.value; upd(); });
        root.addEventListener('change', e => { const k = e.target.dataset.opt; if (k) { o[k] = e.target.checked; paint(root); } });
        root.addEventListener('click', e => {
          // Links internos do documento (sumário): rolam até o trecho sem passar pelo roteador
          const a = e.target.closest('#spec-doc a[href^="#sd-"]');
          if (a) { e.preventDefault(); const t = document.getElementById(a.getAttribute('href').slice(1)); t && t.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
          const b = e.target.closest('[data-act]');
          if (!b) return;
          if (b.dataset.act === 'print') window.print();
          else if (b.dataset.act === 'word') { UI.download(Spec.fileName(p, 'doc'), '\ufeff' + Spec.wordDoc(p, o), 'application/msword'); UI.toast('Documento do Word baixado'); }
          else if (b.dataset.act === 'html') { UI.download(Spec.fileName(p, 'html'), Spec.htmlDoc(p, o), 'text/html;charset=utf-8'); UI.toast('Página HTML baixada'); }
        });
      },
    };
  }

  function NotFound(title = 'Página não encontrada', text = 'O endereço acessado não existe.') {
    return { title, crumbs: [{ label: title }], html: `<div class="card">${emptyState({ iconName: 'alert', title, text, actions: `<a class="btn btn-primary" href="#/">${icon('arrowLeft')}Voltar aos projetos</a>` })}</div>` };
  }

  /* ------------------------------------------------------------------ */
  /* Shell: navegação, tema, backup, atalhos                            */
  /* ------------------------------------------------------------------ */
  function updateCounts() {
    $('#nav-count-projects').textContent = Store.state.projects.length;
    $('#nav-count-reqs').textContent = Store.state.requirements.length;
  }
  Store.subscribe(updateCounts);

  const THEME_KEY = 'gap-analysis:theme';
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    const dark = t === 'dark';
    $('#theme-btn').innerHTML = `${icon(dark ? 'sun' : 'moon')}${dark ? 'Tema claro' : 'Tema escuro'}`;
  }
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  $('#theme-btn').addEventListener('click', () => {
    const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* ignora */ }
    applyTheme(theme);
  });

  // Brilho que acompanha o mouse nos cartões (mesmo efeito do Roadmap)
  document.addEventListener('pointermove', e => {
    const c = e.target.closest && e.target.closest('.card-hover');
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    c.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }, { passive: true });

  $('#export-btn').addEventListener('click', () => {
    const d = new Date().toISOString().slice(0, 10);
    UI.download(`gap-analysis-backup-${d}.json`, Store.exportData());
    UI.toast('Backup exportado');
  });
  const fileIn = $('#import-file');
  $('#import-btn').addEventListener('click', () => fileIn.click());
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files[0]; fileIn.value = '';
    if (!f) return;
    const text = await f.text();
    const ok = await UI.confirm(Team.connected
      ? { title: 'Importar backup para a equipe?', message: '<b>Você está conectado à pasta da equipe.</b> Os requisitos e projetos de todos serão substituídos pelos do backup, para toda a equipe. Recomendamos exportar um backup antes.', confirmText: 'Substituir para a equipe', danger: true }
      : { title: 'Importar backup?', message: 'Os dados atuais (projetos e requisitos) serão substituídos pelos do arquivo. Recomendamos exportar um backup antes.', confirmText: 'Substituir dados', danger: true });
    if (!ok) return;
    try {
      const info = Store.importData(text);
      // Backup de versão antiga: avisa que foi atualizado (e o que precisou de ajuste), sem perder nada
      const antigo = info.formatoOrigem < info.formatoAtual;
      UI.toast(antigo ? `Backup importado. Ele era da versão ${info.versaoOrigem} e foi atualizado para a versão atual, sem perda de dados.` : 'Backup importado', 'success', { timeout: antigo ? 7000 : 3800 });
      info.avisos.forEach(a => UI.toast('Backup: ' + a, 'info', { timeout: 9000 }));
      go('#/'); render();
    }
    catch (e) { UI.toast('Arquivo inválido: ' + e.message, 'error'); }
  });

  function shortcuts() {
    UI.modal({
      title: 'Atalhos de teclado',
      body: `<table class="table kbd-table"><tbody>
        <tr><td><kbd>N</kbd></td><td>Novo projeto / novo requisito (conforme a tela)</td></tr>
        <tr><td><kbd>E</kbd></td><td>Editar requisitos do projeto em lote (na tela do projeto)</td></tr>
        <tr><td><kbd>/</kbd></td><td>Focar a busca da tela</td></tr>
        <tr><td><kbd>Ctrl</kbd> + <kbd>S</kbd></td><td>Salvar requisito</td></tr>
        <tr><td><kbd>G</kbd> <kbd>P</kbd></td><td>Ir para Projetos</td></tr>
        <tr><td><kbd>G</kbd> <kbd>R</kbd></td><td>Ir para Biblioteca de requisitos</td></tr>
        <tr><td><kbd>G</kbd> <kbd>C</kbd></td><td>Ir para Comparar projetos</td></tr>
        <tr><td><kbd>Esc</kbd></td><td>Fechar janela</td></tr>
        <tr><td><kbd>?</kbd></td><td>Mostrar esta ajuda</td></tr></tbody></table>`,
      foot: `<button class="btn btn-primary" data-close>Entendi</button>`,
    });
  }
  $('#shortcuts-btn').addEventListener('click', shortcuts);
  $('#side-new-project').addEventListener('click', () => { $('.ds-shell').classList.remove('nav-open'); projectModal(null); });
  $('#menu-btn').addEventListener('click', () => $('.ds-shell').classList.toggle('nav-open'));
  $('#nav-scrim').addEventListener('click', () => $('.ds-shell').classList.remove('nav-open'));

  let gPending = 0;
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      if (current && current.save) { e.preventDefault(); current.save(); }
      return;
    }
    if (UI.hasModal() || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (['input', 'textarea', 'select'].includes(tag) || e.target.isContentEditable) {
      if (e.key === 'Escape') e.target.blur();
      return;
    }
    const k = e.key.toLowerCase();
    if (gPending && Date.now() - gPending < 900) {
      gPending = 0;
      if (k === 'p') go('#/'); else if (k === 'r') go('#/requisitos'); else if (k === 'c') go('#/comparar');
      return;
    }
    if (k === 'g') { gPending = Date.now(); return; }
    if (k === '/') { const s = $('#view input[type=search]'); if (s) { e.preventDefault(); s.focus(); s.select(); } }
    else if (k === 'n' && current && current.onNew) { e.preventDefault(); current.onNew(); }
    else if (k === 'e' && current && current.onBatch) { e.preventDefault(); current.onBatch(); }
    else if (e.key === '?') shortcuts();
  });

  /* ----- Arquivo da equipe (SharePoint/OneDrive) ----- */
  const PEOPLE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c.6-3.2 3-5 6-5s5.4 1.8 6 5M16 5.2a3 3 0 0 1 0 5.6M18 14c1.8.6 3 2.3 3.3 5"/></svg>';

  function renderTeam() {
    const box = $('#team-box'), note = $('#team-note');
    const s = Team.status;
    if (!Team.connected) {
      box.innerHTML = `<button type="button" class="team-btn" data-team="connect">${PEOPLE}Conectar pasta da equipe</button>`;
      note.textContent = 'Tudo fica salvo neste computador. Para trabalhar junto, conecte uma pasta do SharePoint.';
      return;
    }
    const cls = !s.ok ? 'off' : s.err ? 'err' : '';
    const msg = s.antigo ? 'Nova forma de sincronizar: clique e escolha a pasta da equipe.' : !s.ok ? (s.hasHandle ? 'Sem permissão. Clique para permitir.' : 'Desconectado. Clique para reconectar.')
      : s.busy ? 'Sincronizando…' : s.err ? `Erro: ${s.err}. Clique para tentar de novo.` : s.at ? `Sincronizado às ${s.at}` : 'Conectando…';
    box.innerHTML = `<button type="button" class="team ${cls} ${s.busy ? 'busy' : ''}" data-team="sync" title="Sincronizar agora">
        <span class="team-dot"></span><span class="team-txt"><b>${esc(s.name)}</b><small>${esc(msg)}</small></span></button>
      <div class="team-actions">
        <button type="button" class="team-mini" data-team="author" title="Nome que aparece no histórico">${Store.author ? esc(Store.author) : 'Definir meu nome'}</button>
        <button type="button" class="team-mini" data-team="off">Desconectar</button>
      </div>`;
    note.textContent = 'Requisitos e projetos ficam na pasta da equipe, sincronizada pelo OneDrive da empresa. Cada computador grava o seu próprio arquivo nela.';
  }

  function authorField(value) {
    return `<div class="field"><label class="label" for="tm-author">Seu nome <span class="subtle xs" style="font-weight:500">— aparece no histórico das alterações</span></label>
      <input class="input" id="tm-author" maxlength="60" placeholder="Ex.: Ana Ribeiro" value="${esc(value || '')}"></div>`;
  }

  function teamDialog() {
    if (!Team.supported()) {
      UI.modal({
        title: 'Navegador sem suporte', subtitle: 'A pasta da equipe usa um recurso do <b>Microsoft Edge</b> e do <b>Google Chrome</b> (no computador) para ler e gravar na pasta do SharePoint. Abra o Gap Analysis num deles.',
        foot: '<button class="btn btn-primary" data-close>Entendi</button>',
      });
      return;
    }
    const hasData = Store.state.requirements.length + Store.state.projects.length > 0;
    UI.modal({
      title: 'Pasta da equipe',
      subtitle: 'A equipe usa uma pasta do SharePoint, sincronizada no computador de cada um pelo OneDrive. Cada computador grava <b>o seu próprio arquivo</b> nessa pasta e lê os arquivos de todos: duas pessoas nunca gravam o mesmo arquivo ao mesmo tempo, e o OneDrive não cria cópias em conflito.',
      body: `<ol class="team-steps">
          <li>No SharePoint, abra a pasta da equipe e clique em <b>Sincronizar</b> (ou <b>Adicionar atalho a Meus arquivos</b>), para ela aparecer no Explorador de Arquivos.</li>
          <li>Clique em <b>Escolher a pasta</b> e selecione essa pasta (a pasta, não um arquivo dentro dela).</li>
          <li>Na primeira vez o navegador pede permissão para editar a pasta: escolha <b>Permitir</b> (ou <b>Editar arquivos</b>).</li>
        </ol>
        ${Team.status.antigo ? '<p class="hint mt-2"><b>Você usava o arquivo único da equipe.</b> Escolha a pasta onde ele está: o arquivo antigo e as cópias em conflito que o OneDrive criou são lidos, e o que estava neste computador continua.</p>' : ''}
        ${authorField(Store.author)}
        ${hasData && !Team.connected ? `<label class="checkbox mt-4" id="tm-copy-wrap"><input type="checkbox" id="tm-copy" checked> Se a pasta ainda estiver vazia, levar os ${Store.state.requirements.length} requisitos e ${Store.state.projects.length} projetos deste computador</label>` : ''}
        <p class="hint mt-4">Seus dados pessoais ficam guardados neste computador e voltam se você desconectar.</p>`,
      foot: `<button class="btn" data-close>Cancelar</button><button class="btn btn-primary" data-tm="pasta">${icon('upload')}Escolher a pasta</button>`,
      onMount(m) {
        $$('[data-tm]', m.el).forEach(b => b.addEventListener('click', async () => {
          Store.setAuthor($('#tm-author', m.el).value);
          const copy = !!($('#tm-copy', m.el) && $('#tm-copy', m.el).checked);
          m.close();
          try {
            const ok = await Team.connect(copy);
            if (ok === null) return; // fechou a janela de pastas
            UI.toast(ok ? 'Conectado à pasta da equipe' : 'Pasta aberta. Clique nela na barra lateral para permitir a gravação.', ok ? 'success' : 'info', { timeout: 5000 });
            go('#/'); render();
          } catch (e) {
            UI.toast('Não consegui usar essa pasta: ' + e.message, 'error', { timeout: 6000 });
          }
        }));
      },
    });
  }

  function authorDialog() {
    UI.modal({
      title: 'Seu nome no histórico', body: authorField(Store.author),
      foot: '<button class="btn" data-close>Cancelar</button><button class="btn btn-primary" data-ok>Salvar</button>',
      onMount(m) {
        const save = () => { Store.setAuthor($('#tm-author', m.el).value); m.close(); renderTeam(); UI.toast('Nome salvo'); };
        $('[data-ok]', m.el).onclick = save;
        $('#tm-author', m.el).addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
      },
    });
  }

  $('#team-box').addEventListener('click', async e => {
    const a = e.target.closest('[data-team]'); if (!a) return;
    const act = a.dataset.team;
    if (act === 'connect') teamDialog();
    else if (act === 'author') authorDialog();
    else if (act === 'sync') {
      const r = await Team.reconnect();
      if (r === 'pick') teamDialog();
      else if (r === 'denied') UI.toast('Sem permissão para gravar na pasta. Clique de novo e escolha Permitir.', 'error');
    } else if (act === 'off') {
      const ok = await UI.confirm({ title: 'Desconectar da pasta da equipe?', message: 'Você volta aos requisitos e projetos salvos só neste computador. Os arquivos continuam na pasta do SharePoint e dá para conectar de novo quando quiser.', confirmText: 'Desconectar' });
      if (!ok) return;
      await Team.disconnect();
      UI.toast('Desconectado. Você está nos seus dados pessoais.', 'info');
      go('#/'); render();
    }
  });

  // Mudanças dos colegas: atualiza a tela, sem atropelar quem está digitando ou com uma janela aberta
  let pendingPull = false;
  const applyPull = () => {
    if ((current && current.isDirty && current.isDirty()) || UI.hasModal()) { pendingPull = true; return; }
    pendingPull = false;
    rerender();
  };
  setInterval(() => { if (pendingPull) applyPull(); }, 2000);
  Team.on((type, detail) => {
    if (type === 'status') renderTeam();
    else if (type === 'pulled') { updateCounts(); applyPull(); }
    else if (type === 'conflict') UI.toast(`Outra pessoa mudou ao mesmo tempo: ${detail.join(', ')}. Ficou a sua versão (o histórico das duas foi mantido).`, 'info', { timeout: 8000 });
    else if (type === 'renamed') UI.toast(`Código ajustado para não repetir o de um colega: ${detail.join(', ')}`, 'info', { timeout: 8000 });
  });

  updateCounts();
  paintManualBadges();
  render();
  Team.init();
})();
