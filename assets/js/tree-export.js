/* =========================================================================
   Gap Analysis — exportação da árvore do projeto em HTML (organograma)
   Um arquivo .html autônomo, sem limite de tamanho: projeto → jornadas →
   blocos → requisitos, tudo aberto e ligado por linhas. Abre em qualquer
   navegador, sem internet; tem zoom, “ajustar à tela” e impressão.
   ========================================================================= */
(function () {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pct = x => Math.round((x || 0) * 100) + '%';
  const DEV = {
    true: ['dev-core', 'No core', 'Já existe no sistema core'],
    false: ['dev-dev', 'A desenvolver', 'Não existe no sistema core: precisa ser desenvolvido'],
    null: ['dev-ni', 'Não avaliado', 'Ainda não foi informado se existe no sistema core'],
  };
  const devOf = r => DEV[r.core === true ? 'true' : r.core === false ? 'false' : 'null'];

  /**
   * @param p projeto
   * @param opts.showGap inclui os requisitos do escopo que ainda não estão na jornada (tracejados)
   */
  function build(p, { showGap = true } = {}) {
    const st = Store.state;
    const hasBlocos = st.blocos.length > 0;
    const scope = new Set(Store.scopeOf(p).map(r => r.id));
    const relevant = st.requirements.filter(r => scope.has(r.id) || Store.allocOf(p, r.id));
    const allocIn = (r, sid) => { const a = Store.allocOf(p, r.id); return !!a && a.sections.includes(sid); };
    const cov = Store.coverage(p), dv = Store.devSummary(p);
    const blocoName = id => Store.getBloco(id)?.name || 'Sem bloco';
    const blocoColor = id => Store.getBloco(id)?.color || '#A19D98';
    const ramoNames = ids => (ids || []).map(id => Store.getRamo(id)?.name).filter(Boolean).join(', ');
    let nReq = 0, nBloco = 0;

    const reqCard = (r, sid, on) => {
      nReq++;
      const a = Store.allocOf(p, r.id);
      const others = (a ? a.sections : []).filter(x => x !== sid);
      const d = devOf(r);
      return `<div class="req ${on ? 'on' : 'gap'}" title="${esc(r.name)}">
        <div class="req-top"><span class="code">${esc(r.code)}</span>${on ? '' : '<span class="tag-gap">gap</span>'}<span class="dev ${d[0]}" title="${d[2]}">${d[1]}</span></div>
        <div class="req-name">${esc(r.name)}</div>
        ${others.length ? `<div class="also">${others.map(o => `<i style="--c:${Store.SECTION_MAP[o].color}" title="${esc(Store.SECTION_MAP[o].name)}"></i>`).join('')}<span>também em ${esc(others.map(o => Store.SECTION_MAP[o].name).join(', '))}</span></div>` : ''}
      </div>`;
    };
    const reqList = (items, sid) => items.length ? `<div class="reqs">${items.map(([r, on]) => reqCard(r, sid, on)).join('')}</div>` : '';

    const sections = Store.SECTIONS.map(s => {
      const lib = relevant.filter(r => r.sections.includes(s.id));
      const items = lib.map(r => [r, allocIn(r, s.id)]).filter(([r, on]) => on || (showGap && scope.has(r.id)));
      if (!items.length) return '';
      const libScope = lib.filter(r => scope.has(r.id));
      const done = libScope.filter(r => allocIn(r, s.id)).length;
      let kids = '';
      if (hasBlocos) {
        const ids = [...new Set(items.map(([r]) => r.bloco || null))].sort((a, b) => Store.blocoIndex(a) - Store.blocoIndex(b));
        kids = `<ul>${ids.map(bid => {
          nBloco++;
          const its = items.filter(([r]) => (r.bloco || null) === bid);
          const all = libScope.filter(r => (r.bloco || null) === bid);
          const bd = all.filter(r => allocIn(r, s.id)).length;
          return `<li><div class="node bloco ${bd === all.length ? 'complete' : ''}" style="--b:${blocoColor(bid)}">
              <div class="b-name"><svg viewBox="0 0 24 24"><path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/></svg>${esc(blocoName(bid))}</div>
              <div class="b-meta"><b>${bd}</b>/${all.length} alocados${bd === all.length ? ' · completo' : ` · faltam ${all.length - bd}`}</div>
              <div class="bar"><span style="width:${all.length ? bd / all.length * 100 : 0}%"></span></div>
            </div>${reqList(its, s.id)}</li>`;
        }).join('')}</ul>`;
      } else kids = reqList(items, s.id);
      return `<li><div class="node sec" style="--c:${s.color}">
          <div class="s-name"><i></i>${esc(s.name)}</div>
          <div class="s-meta"><b>${done}</b> de ${libScope.length} alocados${libScope.length - done ? ` · ${libScope.length - done} em gap` : ''}</div>
          <div class="bar"><span style="width:${libScope.length ? done / libScope.length * 100 : 0}%"></span></div>
        </div>${kids}</li>`;
    }).filter(Boolean);

    const now = new Date();
    const when = now.toLocaleDateString('pt-BR') + ' ' + now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const title = `Árvore do projeto — ${p.name}`;
    return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
  :root { --ink: #232836; --ink2: #3A404E; --mut: #6B6F7B; --line: #A19D98; --bd: #DDD6CA; --bg: #F4F1EB; --card: #fff; --sand: #E2D8C7;
    --ok: #2F6B4E; --ok-bg: #E6F0E9; --gap: #85590C; --gap-bg: #F6EEDD; --dev: #9A4A32; --dev-bg: #F6E8E2; --gapL: 28px; }
  * { box-sizing: border-box; }
  html, body { margin: 0; background: var(--bg); color: var(--ink); font: 13px/1.35 "Segoe UI", system-ui, -apple-system, Roboto, Arial, sans-serif; }
  .top { position: fixed; top: 0; left: 0; right: 0; z-index: 5; background: rgba(244,241,235,.95); backdrop-filter: blur(6px); border-bottom: 1px solid var(--bd); padding-bottom: 10px; }
  header { padding: 14px 24px 10px; display: flex; gap: 24px; align-items: center; flex-wrap: wrap; }
  header h1 { margin: 0; font-size: 19px; letter-spacing: -.01em; }
  header .sub { color: var(--mut); font-size: 12.5px; margin-top: 2px; }
  .kpis { display: flex; gap: 8px; flex-wrap: wrap; }
  .kpi { border: 1px solid var(--bd); background: var(--card); border-radius: 10px; padding: 6px 10px; font-size: 12px; color: var(--mut); }
  .kpi b { color: var(--ink); font-size: 14px; margin-right: 3px; }
  .kpi.dev-dev b { color: var(--dev); } .kpi.dev-core b { color: var(--ok); }
  .tools { margin-left: auto; display: flex; gap: 6px; align-items: center; }
  .tools button { height: 30px; min-width: 30px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--bd); background: var(--card); color: var(--ink2); font: 600 12.5px inherit; font-family: inherit; cursor: pointer; }
  .tools button:hover { border-color: var(--line); }
  .tools .z { min-width: 46px; text-align: center; color: var(--mut); font-variant-numeric: tabular-nums; }
  .legend { display: flex; gap: 14px; flex-wrap: wrap; padding: 0 24px; color: var(--mut); font-size: 12px; align-items: center; }
  .legend span { display: inline-flex; align-items: center; gap: 6px; }
  .lg { width: 22px; height: 14px; border-radius: 4px; border: 1.5px solid var(--line); background: var(--card); display: inline-block; }
  .lg.gap { border-style: dashed; border-color: #C08A2E; background: #FBF7EF; }
  .stage { padding: 28px 24px 60px; cursor: grab; }
  .org { display: inline-block; min-width: 100%; text-align: center; }

  /* Organograma: linhas com bordas (sem JS), escala sem limite */
  .org ul { display: flex; justify-content: center; margin: 0; padding: var(--gapL) 0 0; position: relative; }
  .org li { list-style: none; position: relative; padding: var(--gapL) 8px 0; display: flex; flex-direction: column; align-items: center; }
  .org li::before, .org li::after { content: ""; position: absolute; top: 0; right: 50%; width: 50%; height: var(--gapL); border-top: 2px solid var(--line); }
  .org li::after { right: auto; left: 50%; border-left: 2px solid var(--line); }
  .org li:only-child::before, .org li:only-child::after { display: none; }
  .org li:only-child { padding-top: 0; }
  .org li:first-child::before, .org li:last-child::after { border: 0 none; }
  .org li:last-child::before { border-right: 2px solid var(--line); border-radius: 0 10px 0 0; }
  .org li:first-child::after { border-radius: 10px 0 0 0; }
  .org ul ul::before, .org .root + ul::before { content: ""; position: absolute; top: 0; left: 50%; height: var(--gapL); border-left: 2px solid var(--line); }
  .org > .root + ul::before { display: block; }

  .node { position: relative; z-index: 1; border-radius: 14px; background: var(--card); border: 1px solid var(--bd); box-shadow: 0 6px 16px -12px rgba(35,40,54,.5); text-align: left; }
  .bar { height: 5px; border-radius: 9px; background: #ECE8E0; overflow: hidden; margin-top: 8px; }
  .bar span { display: block; height: 100%; background: var(--ok); border-radius: 9px; }
  .root { display: inline-flex; gap: 14px; align-items: center; padding: 16px 22px; background: linear-gradient(150deg, #3A404E, #232836); color: #fff; border: 0; border-radius: 18px; min-width: 300px; }
  .root .ring { width: 58px; height: 58px; border-radius: 50%; display: grid; place-items: center; font-weight: 700; flex: none;
    background: radial-gradient(closest-side, #2E3341 78%, transparent 80% 100%), conic-gradient(var(--sand) var(--p), rgba(255,255,255,.18) 0); }
  .root h2 { margin: 0; font-size: 17px; }
  .root .m { opacity: .85; font-size: 12.5px; margin-top: 3px; }
  .sec { width: auto; min-width: 200px; padding: 12px 14px; border-top: 4px solid var(--c); }
  .s-name { font-weight: 700; font-size: 14.5px; display: flex; align-items: center; gap: 7px; }
  .s-name i { width: 9px; height: 9px; border-radius: 3px; background: var(--c); }
  .s-meta, .b-meta { color: var(--mut); font-size: 12px; margin-top: 3px; } .s-meta b, .b-meta b { color: var(--ink); }
  .bloco { width: 210px; padding: 10px 12px; border-left: 4px solid var(--b); }
  .bloco.complete .bar span { background: var(--ok); }
  .b-name { font-weight: 650; display: flex; gap: 6px; align-items: flex-start; }
  .b-name svg { width: 14px; height: 14px; flex: none; margin-top: 1px; fill: none; stroke: var(--mut); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

  /* Requisitos: coluna ligada ao bloco por uma linha vertical */
  .reqs { position: relative; display: flex; flex-direction: column; gap: 8px; padding-top: 18px; width: 210px; }
  .reqs::before { content: ""; position: absolute; left: 50%; top: 0; bottom: 24px; border-left: 2px solid var(--line); }
  .sec + .reqs { width: 230px; }
  .req { position: relative; z-index: 1; background: var(--card); border: 1.5px solid #CDC5B7; border-radius: 10px; padding: 7px 9px; text-align: left; }
  .req.gap { border-style: dashed; border-color: #C08A2E; background: #FBF7EF; }
  .req-top { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--mut); }
  .code { font-family: ui-monospace, Consolas, monospace; }
  .tag-gap { font-size: 9.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: var(--gap); background: var(--gap-bg); border-radius: 99px; padding: 0 6px; }
  .dev { margin-left: auto; font-size: 10px; font-weight: 700; border-radius: 99px; padding: 1px 7px; white-space: nowrap; }
  .dev-dev { color: var(--dev); background: var(--dev-bg); } .dev-core { color: var(--ok); background: var(--ok-bg); } .dev-ni { color: var(--mut); border: 1px dashed #CDC5B7; }
  .req-name { font-weight: 600; margin-top: 3px; color: var(--ink); }
  .also { display: flex; align-items: center; gap: 3px; margin-top: 5px; font-size: 10.5px; color: var(--mut); flex-wrap: wrap; }
  .also i { width: 7px; height: 7px; border-radius: 2px; background: var(--c); }
  .also span { margin-left: 3px; }
  footer { color: var(--mut); font-size: 11.5px; padding: 0 24px 30px; }
  @media print {
    .top { position: static; backdrop-filter: none; } body { padding-top: 0 !important; } .tools { display: none; }
    body { background: #fff; } .node, .req { box-shadow: none; } .stage { padding: 12px; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style></head>
<body>
<div class="top" id="top"><header>
  <div><h1>${esc(p.name)}</h1>
    <div class="sub">Árvore do projeto · projeto → jornadas${hasBlocos ? ' → blocos' : ''} → requisitos · exportado em ${esc(when)}${Store.author ? ' por ' + esc(Store.author) : ''}${p.ramos.length ? ' · ramo: ' + esc(ramoNames(p.ramos)) : ''}</div></div>
  <div class="kpis">
    <span class="kpi"><b>${pct(cov.pct)}</b>cobertura</span>
    <span class="kpi"><b>${cov.allocated}</b>de ${cov.total} alocados</span>
    ${cov.missing ? `<span class="kpi"><b>${cov.missing}</b>em gap</span>` : ''}
    ${dv.total ? `<span class="kpi dev-dev"><b>${dv.dev}</b>a desenvolver</span><span class="kpi dev-core"><b>${dv.core}</b>no core</span>${dv.ni ? `<span class="kpi"><b>${dv.ni}</b>não avaliados</span>` : ''}` : ''}
  </div>
  <div class="tools" aria-label="Zoom">
    <button type="button" data-z="-" title="Diminuir">−</button><span class="z" id="zv">100%</span><button type="button" data-z="+" title="Aumentar">+</button>
    <button type="button" data-z="1">100%</button><button type="button" data-z="fit" title="Caber na largura da janela">Ajustar à tela</button>
    <button type="button" onclick="window.print()">Imprimir</button>
  </div>
</header>
<div class="legend">
  <span><i class="lg"></i>Alocado na jornada</span>
  ${showGap ? '<span><i class="lg gap"></i>Gap: no escopo, ainda fora da jornada</span>' : ''}
  <span><span class="dev dev-dev">A desenvolver</span><span class="dev dev-core">No core</span><span class="dev dev-ni">Não avaliado</span>sistema core</span>
  <span>Os quadradinhos coloridos indicam em que outras jornadas o requisito também está alocado · arraste para navegar · “Ajustar à tela” mostra o desenho inteiro.</span>
</div></div>
<div class="stage"><div class="org" id="org">
  <div class="node root"><div class="ring" style="--p:${Math.round(cov.pct * 100)}%">${pct(cov.pct)}</div>
    <div><h2>${esc(p.name)}</h2><div class="m">${cov.allocated} de ${cov.total} requisitos alocados${cov.missing ? ` · ${cov.missing} em gap` : ''}</div></div></div>
  ${sections.length ? `<ul>${sections.join('')}</ul>` : '<p style="color:var(--mut)">Nenhum requisito alocado neste projeto.</p>'}
</div></div>
<footer>${sections.length} jornadas · ${hasBlocos ? nBloco + ' blocos · ' : ''}${nReq} caixas de requisito (um requisito aparece em cada jornada em que está). Gerado pelo Gap Analysis.</footer>
<script>
(function () {
  var org = document.getElementById('org'), zv = document.getElementById('zv'), z = 1;
  function set(v) { z = Math.max(.1, Math.min(2.5, Math.round(v * 100) / 100)); org.style.zoom = z; zv.textContent = Math.round(z * 100) + '%'; }
  function fit() { org.style.zoom = 1; var w = org.scrollWidth, avail = document.documentElement.clientWidth - 48; set(w > avail ? avail / w : 1); }
  document.querySelector('.tools').addEventListener('click', function (e) {
    var b = e.target.closest('[data-z]'); if (!b) return; var k = b.getAttribute('data-z');
    if (k === '+') set(z + .1); else if (k === '-') set(z - .1); else if (k === '1') set(1); else fit();
  });
  document.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && (e.key === '0')) { e.preventDefault(); fit(); } });
  function pad() { document.body.style.paddingTop = document.getElementById('top').offsetHeight + 'px'; }
  pad(); window.addEventListener('resize', pad);
  // Ao abrir: centraliza no projeto (o topo da árvore fica no meio de um desenho bem largo)
  function center() { var r = document.querySelector('.root').getBoundingClientRect(); window.scrollTo(Math.max(0, window.scrollX + r.left + r.width / 2 - window.innerWidth / 2), 0); }
  window.addEventListener('load', center); center();
  // Arrastar com o mouse para navegar
  var drag = null;
  document.querySelector('.stage').addEventListener('mousedown', function (e) { if (e.button !== 0) return; drag = { x: e.clientX, y: e.clientY, sx: window.scrollX, sy: window.scrollY }; document.body.style.cursor = 'grabbing'; e.preventDefault(); });
  window.addEventListener('mousemove', function (e) { if (drag) window.scrollTo(drag.sx - (e.clientX - drag.x), drag.sy - (e.clientY - drag.y)); });
  window.addEventListener('mouseup', function () { drag = null; document.body.style.cursor = ''; });
})();
</script>
</body></html>`;
  }

  function download(p, opts) {
    const slug = UI.normalizeText(p.name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'projeto';
    UI.download(`arvore-${slug}.html`, build(p, opts), 'text/html;charset=utf-8');
  }

  window.TreeExport = { build, download };
})();
