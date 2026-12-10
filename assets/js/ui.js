/* ==========================================================================
   UI — utilitários de interface reutilizáveis (ícones, toasts, modais, etc.)
   ========================================================================== */
(function () {
  'use strict';

  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* Ícones (traço 2px, 24x24) */
  const P = {
    code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M18.5 14.8c1.6.8 2.7 2.5 3 5.2"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.4l6.1-.8z"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/>',
    present: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M12 16v4M8 20h8"/>',
    expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
    chart: '<path d="M3 3v18h18"/><path d="M8 17v-5M13 17V8M18 17v-9"/>',
    database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
    compare: '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M10 11v6M14 11v6"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    more: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>',
    arrowLeft: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    arrowRight: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
    tree: '<rect x="2" y="9" width="6" height="6" rx="1.5"/><rect x="16" y="3" width="6" height="5" rx="1.5"/><rect x="16" y="16" width="6" height="5" rx="1.5"/><path d="M8 12h4M12 5.5v13M12 5.5h4M12 18.5h4"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    unlink: '<path d="M18.8 13.2 21 11a5 5 0 0 0-7-7l-2.2 2.2M5.2 10.8 3 13a5 5 0 0 0 7 7l2.2-2.2M8 2v3M2 8h3M16 22v-3M22 16h-3"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
    filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>',
    gap: '<path d="M3 3h7v7H3zM14 14h7v7h-7z"/><path d="M14 3h7v7h-7z" stroke-dasharray="3 3"/><path d="M3 14h7v7H3z" stroke-dasharray="3 3"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
    keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
    arrowUp: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    arrowDown: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>',
    flag: '<path d="M4 22V4"/><path d="M4 4h13l-2.5 4.5L17 13H4"/>',
    dep: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.5 6H14a4 4 0 0 1 4 4v5.5"/><path d="m15 12.5 3 3 3-3"/>',
    refresh: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5M3 21v-5h5"/>',
  };
  const icon = (name, cls = '') => `<svg class="${cls}" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;

  /* Datas */
  const dtf = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const df = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  // Datas vindas de backup ou do arquivo da equipe podem estar inválidas: mostra "—" em vez de quebrar a tela
  const validDate = iso => { if (!iso) return null; const d = new Date(iso); return isNaN(d.getTime()) ? null : d; };
  const fmtDateTime = iso => { const d = validDate(iso); return d ? dtf.format(d) : '—'; };
  const fmtDate = iso => { const d = validDate(iso); return d ? df.format(d) : '—'; };
  function relative(iso) {
    const dt = validDate(iso);
    if (!dt) return '—';
    const diff = (Date.now() - dt.getTime()) / 1000;
    if (diff < 45) return 'agora mesmo';
    if (diff < 3600) return `há ${Math.round(diff / 60)} min`;
    if (diff < 86400) return `há ${Math.round(diff / 3600)} h`;
    if (diff < 86400 * 7) { const d = Math.round(diff / 86400); return d === 1 ? 'ontem' : `há ${d} dias`; }
    return fmtDate(iso);
  }
  const pct = v => Math.round(v * 100) + '%';
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  /* Seções */
  const sectionBadge = id => {
    const s = Store.SECTION_MAP[id];
    return s ? `<span class="badge badge-tone" style="--c:${s.color}"><span class="dot"></span>${esc(s.name)}</span>` : '';
  };
  const sectionBadges = ids => `<span class="row row-wrap gap-1">${ids.map(sectionBadge).join('')}</span>`;

  /* Ramos: selo com contorno (diferente das seções, que são preenchidas) */
  const TAG = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.2"/></svg>';
  const ramoBadge = id => {
    const x = Store.getRamo(id);
    return x ? `<span class="badge badge-ramo" style="--c:${x.color}">${TAG}${esc(x.name)}</span>` : '';
  };
  /** general: texto quando não há ramo (requisito geral / projeto sem ramo) */
  const ramoBadges = (ids, general = 'Todos os ramos', { max = 0 } = {}) => {
    ids = ids || [];
    if (!ids.length) return `<span class="row row-wrap gap-1">${general ? `<span class="badge badge-ramo general">${TAG}${esc(general)}</span>` : ''}</span>`;
    // Com muitos ramos, mostra os primeiros e "+N" (os nomes completos ficam na dica)
    const shown = max && ids.length > max ? ids.slice(0, max - 1) : ids;
    const rest = ids.slice(shown.length).map(id => Store.getRamo(id)?.name).filter(Boolean);
    return `<span class="row row-wrap gap-1">${shown.map(ramoBadge).join('')}${rest.length ? `<span class="badge badge-ramo more" title="${esc(rest.join(', '))}" aria-label="Mais ${rest.length}: ${esc(rest.join(', '))}">+${rest.length}</span>` : ''}</span>`;
  };

  /* Anel de progresso */
  function ring(value, { size = 64, stroke = 7, color } = {}) {
    const r = (size - stroke) / 2, c = 2 * Math.PI * r;
    const v = Math.max(0, Math.min(1, value));
    const col = color || (v >= .8 ? 'var(--green-l)' : v >= .5 ? 'var(--green)' : v > 0 ? 'var(--warning-500)' : 'var(--ink-300)');
    return `<div class="ring" style="--size:${size}px;--stroke:${stroke}px;--c:${col}">
      <svg viewBox="0 0 ${size} ${size}"><circle class="track" cx="${size / 2}" cy="${size / 2}" r="${r}"/>
      <circle class="bar" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v)}"/></svg>
      <div class="val" style="font-size:${Math.max(11, size / 4.4)}px">${pct(v)}</div></div>`;
  }

  /* Toasts */
  function toast(msg, type = 'success', { action, onAction, timeout = 3800 } = {}) {
    let stack = document.querySelector('.toast-stack');
    if (!stack) { stack = document.createElement('div'); stack.className = 'toast-stack'; stack.setAttribute('role', 'status'); document.body.appendChild(stack); }
    const t = document.createElement('div');
    t.className = 'toast ' + type;
    t.innerHTML = `${icon(type === 'error' ? 'alert' : type === 'info' ? 'info' : 'check')}<span>${esc(msg)}</span>${action ? `<button>${esc(action)}</button>` : ''}`;
    stack.appendChild(t);
    const close = () => { t.classList.add('leaving'); setTimeout(() => t.remove(), 220); };
    if (action) t.querySelector('button').onclick = () => { onAction && onAction(); close(); };
    setTimeout(close, timeout);
  }

  /* Modais */
  let modalStack = [];
  function modal({ title, subtitle, body, foot, size = '', iconHtml = '', onMount, onClose, dismissible = true }) {
    const back = document.createElement('div');
    back.className = 'modal-backdrop';
    back.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-head">${iconHtml}<div class="grow"><h2>${esc(title)}</h2>${subtitle ? `<p>${subtitle}</p>` : ''}</div>
        <button class="btn btn-ghost btn-icon btn-sm" data-close aria-label="Fechar">${icon('x')}</button></div>
      <div class="modal-body">${body || ''}</div>
      ${foot ? `<div class="modal-foot">${foot}</div>` : ''}</div>`;
    const prevFocus = document.activeElement;
    document.body.appendChild(back);
    const api = {
      el: back.querySelector('.modal'),
      close(result) {
        back.remove();
        modalStack = modalStack.filter(m => m !== api);
        onClose && onClose(result);
        prevFocus && prevFocus.focus && prevFocus.focus();
      },
      dismissible,
    };
    modalStack.push(api);
    back.addEventListener('mousedown', e => { if (e.target === back && api.dismissible) api.close(); });
    back.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => api.close()));
    onMount && onMount(api);
    const first = api.el.querySelector('[autofocus], input, textarea, select, .modal-foot .btn-primary, .modal-foot .btn-danger');
    first && setTimeout(() => first.focus(), 30);
    return api;
  }
  document.addEventListener('keydown', e => {
    // Tab circula só dentro do modal aberto (aria-modal): o foco não vai para a página atrás
    if (e.key === 'Tab' && modalStack.length) {
      const el = modalStack[modalStack.length - 1].el;
      const f = Array.from(el.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [contenteditable=true], [tabindex]:not([tabindex="-1"])')).filter(x => x.offsetParent !== null || x === document.activeElement);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (!el.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      return;
    }
    if (e.key === 'Escape' && modalStack.length) {
      const top = modalStack[modalStack.length - 1];
      if (top.dismissible) { e.preventDefault(); top.close(); }
    }
  });
  const hasModal = () => modalStack.length > 0;

  function confirm({ title, message, confirmText = 'Confirmar', danger = false }) {
    return new Promise(resolve => {
      let done = false;
      modal({
        title, subtitle: message,
        iconHtml: danger ? `<div class="modal-icon danger">${icon('alert')}</div>` : '',
        foot: `<button class="btn" data-close>Cancelar</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${esc(confirmText)}</button>`,
        onMount(m) { m.el.querySelector('[data-ok]').onclick = () => { done = true; m.close(); resolve(true); }; },
        onClose() { if (!done) resolve(false); },
      });
    });
  }

  /* Menu suspenso (ações "...") */
  function openMenu(anchor, items) {
    closeMenus();
    const wrap = document.createElement('div');
    wrap.className = 'menu-list';
    wrap.innerHTML = items.map((it, i) => it === '-' ? '<hr>' :
      `<button data-i="${i}" class="${it.danger ? 'danger' : ''}">${icon(it.icon)}${esc(it.label)}</button>`).join('');
    const rect = anchor.getBoundingClientRect();
    wrap.style.position = 'fixed';
    wrap.style.top = (rect.bottom + 6) + 'px';
    wrap.style.right = (window.innerWidth - rect.right) + 'px';
    wrap.style.left = 'auto';
    document.body.appendChild(wrap);
    // Reposiciona se sair da tela
    const mr = wrap.getBoundingClientRect();
    if (mr.bottom > window.innerHeight - 8) wrap.style.top = (rect.top - mr.height - 6) + 'px';
    wrap.addEventListener('click', e => {
      const b = e.target.closest('button[data-i]');
      if (!b) return;
      closeMenus();
      items[+b.dataset.i].onClick();
    });
    setTimeout(() => document.addEventListener('mousedown', outside), 0);
    function outside(e) { if (!wrap.contains(e.target)) closeMenus(); }
    wrap._off = () => document.removeEventListener('mousedown', outside);
  }
  function closeMenus() { document.querySelectorAll('.menu-list').forEach(m => { m._off && m._off(); m.remove(); }); }
  window.addEventListener('scroll', closeMenus, true);
  window.addEventListener('resize', closeMenus);

  /* Diff por linha (LCS) — usado no histórico da descrição */
  function lineDiff(a, b) {
    const A = String(a).split('\n'), B = String(b).split('\n');
    const n = A.length, m = B.length;
    if (n * m > 400000) return [...A.map(t => ({ t, k: 'del' })), ...B.map(t => ({ t, k: 'add' }))];
    const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
      dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const out = []; let i = 0, j = 0;
    while (i < n && j < m) {
      if (A[i] === B[j]) { out.push({ t: A[i], k: 'eq' }); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ t: A[i++], k: 'del' });
      else out.push({ t: B[j++], k: 'add' });
    }
    while (i < n) out.push({ t: A[i++], k: 'del' });
    while (j < m) out.push({ t: B[j++], k: 'add' });
    return out;
  }

  function debounce(fn, ms = 150) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

  function download(filename, content, type = 'application/json') {
    const blob = new Blob([content], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const normalizeText = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  /* Blocos: etiqueta com barra de cor à esquerda e ícone de caixa (diferente de seção e ramo) */
  const BOX = '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/></svg>';
  const blocoBadge = (id, empty = 'Sem bloco') => {
    const x = Store.getBloco(id);
    if (!x) return empty ? `<span class="badge badge-bloco sem">${BOX}${esc(empty)}</span>` : '';
    return `<span class="badge badge-bloco" style="--c:${x.color}">${BOX}${esc(x.name)}</span>`;
  };

  /* ----- Dicas (data-tip) -----
     Uma única caixa presa ao <body>, em position: fixed: não fica atrás de barras fixas, cabeçalhos ou áreas com
     rolagem, não sai da tela (vira para baixo quando não cabe em cima e encosta nas bordas) e quebra textos longos. */
  (function tips() {
    let box = null, cur = null, timer = 0, raf = 0;
    const make = () => { box = document.createElement('div'); box.className = 'tipbox'; box.setAttribute('role', 'tooltip'); box.id = 'tipbox'; document.body.appendChild(box); };
    function place() {
      if (!cur || !box) return;
      if (!cur.isConnected || !cur.getAttribute('data-tip')) { hide(); return; }
      const r = cur.getBoundingClientRect(), vw = document.documentElement.clientWidth, vh = window.innerHeight, gap = 8, pad = 8;
      if (r.bottom < 0 || r.top > vh) { hide(); return; }
      const w = box.offsetWidth, h = box.offsetHeight;
      let top = r.top - h - gap, below = false;
      if (top < pad) { top = r.bottom + gap; below = true; }
      if (below && top + h > vh - pad) { top = Math.max(pad, r.top - h - gap); below = false; }
      const cx = r.left + r.width / 2;
      const left = Math.min(Math.max(pad, cx - w / 2), vw - w - pad);
      box.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
      box.style.setProperty('--ax', Math.round(Math.min(Math.max(12, cx - left), w - 12)) + 'px');
      box.classList.toggle('below', below);
      raf = requestAnimationFrame(place); // acompanha rolagem e telas que se redesenham
    }
    function show(t) {
      const text = t.getAttribute('data-tip'); if (!text) return;
      if (!box) make();
      cur = t; box.textContent = text; box.classList.add('on');
      t.setAttribute('aria-describedby', 'tipbox');
      cancelAnimationFrame(raf); place();
    }
    function hide() {
      clearTimeout(timer); cancelAnimationFrame(raf);
      if (cur) cur.removeAttribute('aria-describedby');
      cur = null; if (box) box.classList.remove('on');
    }
    const target = e => (e.target && e.target.closest ? e.target.closest('[data-tip]') : null);
    document.addEventListener('pointerover', e => {
      if (e.pointerType === 'touch') return;
      const t = target(e); if (t === cur) return;
      clearTimeout(timer);
      if (!t) { hide(); return; }
      if (cur) show(t); else timer = setTimeout(() => show(t), 180);
    });
    document.addEventListener('pointerout', e => { const t = target(e); if (t && !t.contains(e.relatedTarget)) { clearTimeout(timer); if (t === cur) hide(); } });
    document.addEventListener('focusin', e => { const t = target(e); if (t && t.matches(':focus-visible')) show(t); });
    document.addEventListener('focusout', e => { const t = target(e); if (t && t === cur) hide(); });
    document.addEventListener('pointerdown', hide, true);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
    window.addEventListener('blur', hide);
  })();

  window.UI = { esc, icon, fmtDateTime, fmtDate, relative, pct, plural, sectionBadge, sectionBadges, ramoBadge, ramoBadges, TAG, blocoBadge, BOX, ring, toast, modal, confirm, hasModal, openMenu, closeMenus, lineDiff, debounce, download, normalizeText };
})();
