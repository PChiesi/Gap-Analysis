/* ==========================================================================
   RichText — editor de texto formatado para a descrição do requisito
   --------------------------------------------------------------------------
   - Edição visual (contenteditable) com barra de formatação.
   - O conteúdo é guardado como HTML *limpo*: só um conjunto pequeno de tags é
     aceito (sanitize). Tudo que entra — o que está salvo, o que vem do arquivo
     da equipe e o que é colado do Word/Google Docs/web — passa pelo sanitize.
   - Textos antigos (texto simples) são convertidos na hora (fromPlain).
   - toText() gera a versão em texto para busca, resumos e diff do histórico.
   ========================================================================== */
(function () {
  'use strict';

  /* ----- Paleta (mesmos tons nos temas claro e escuro) ----- */
  const COLORS = [
    { id: 'red', name: 'Vermelho', hex: '#E5484D' },
    { id: 'amber', name: 'Âmbar', hex: '#D99100' },
    { id: 'green', name: 'Verde', hex: '#2F9E44' },
    { id: 'blue', name: 'Azul', hex: '#1C7ED6' },
    { id: 'purple', name: 'Roxo', hex: '#7950F2' },
    { id: 'gray', name: 'Cinza', hex: '#7A8793' },
  ];
  const HILITE = '#FFE066';
  const byHex = Object.fromEntries(COLORS.map(c => [c.hex.toLowerCase(), c.id]));
  const byId = Object.fromEntries(COLORS.map(c => [c.id, c.hex]));

  const toHex = v => {
    if (!v) return '';
    v = String(v).trim().toLowerCase();
    if (v.startsWith('#')) return v.length === 4 ? '#' + [...v.slice(1)].map(c => c + c).join('') : v;
    const m = v.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    return m ? '#' + m.slice(1, 4).map(n => (+n).toString(16).padStart(2, '0')).join('') : v;
  };
  // Cor qualquer → a mais próxima da paleta (Word/Docs trazem tons variados)
  function nearestColor(v) {
    const h = toHex(v);
    if (byHex[h]) return byHex[h];
    const m = h.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/);
    if (!m) return null;
    const [r, g, b] = m.slice(1).map(x => parseInt(x, 16));
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    if (max - min < 40) return max < 60 || max > 200 ? null : 'gray'; // preto/branco = sem cor
    let best = null, d = Infinity;
    COLORS.forEach(c => {
      const [cr, cg, cb] = [1, 3, 5].map(i => parseInt(c.hex.slice(i, i + 2), 16));
      const dist = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
      if (dist < d) { d = dist; best = c.id; }
    });
    return best;
  }
  const isYellowish = v => { const h = toHex(v); const m = h.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/); if (!m) return false; const [r, g, b] = m.slice(1).map(x => parseInt(x, 16)); return r > 200 && g > 180 && b < 170; };

  /* ----- Sanitize: lista de permissões ----- */
  const MAP = {
    P: 'p', BR: 'br', STRONG: 'strong', B: 'strong', EM: 'em', I: 'em', U: 'u', S: 's', STRIKE: 's', DEL: 's',
    H1: 'h2', H2: 'h2', H3: 'h3', H4: 'h3', H5: 'h3', H6: 'h3', UL: 'ul', OL: 'ol', LI: 'li',
    BLOCKQUOTE: 'blockquote', PRE: 'pre', CODE: 'code', A: 'a', MARK: 'mark', SUB: 'sub', SUP: 'sup',
    TABLE: 'table', THEAD: 'thead', TBODY: 'tbody', TR: 'tr', TH: 'th', TD: 'td', HR: 'hr',
  };
  const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'TITLE', 'META', 'LINK', 'TEMPLATE', 'NOSCRIPT', 'HEAD', 'SVG', 'MATH', 'CANVAS', 'VIDEO', 'AUDIO', 'IMG', 'INPUT', 'BUTTON', 'SELECT', 'TEXTAREA', 'FORM']);
  const BLOCKS = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'TABLE', 'HR', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER']);

  function sanitize(html) {
    const src = new DOMParser().parseFromString('<body>' + String(html || '') + '</body>', 'text/html').body;
    const doc = document.implementation.createHTMLDocument('');
    const out = doc.createElement('div');
    const walk = (node, parent) => {
      node.childNodes.forEach(n => {
        if (n.nodeType === 3) { parent.appendChild(doc.createTextNode(n.nodeValue)); return; }
        if (n.nodeType !== 1) return;
        const tag = n.tagName.toUpperCase();
        if (DROP.has(tag) || tag.includes(':')) { if (tag === 'O:P') return; if (tag.includes(':')) { walk(n, parent); } return; }
        const style = (n.getAttribute('style') || '').toLowerCase();
        // Google Docs embrulha tudo num <b style="font-weight:normal">
        if ((tag === 'B' || tag === 'STRONG') && /font-weight\s*:\s*(normal|[1-4]00)/.test(style)) { walk(n, parent); return; }

        let el;
        if (tag === 'DIV' || tag === 'SECTION' || tag === 'ARTICLE') {
          const hasBlock = Array.from(n.children).some(c => BLOCKS.has(c.tagName.toUpperCase()));
          if (hasBlock) { walk(n, parent); return; }
          el = doc.createElement('p');
        } else if (tag === 'SPAN' || tag === 'FONT') {
          // estilos inline viram tags/classes da paleta; o resto é descartado
          let target = parent;
          const wrap = t => { const w = doc.createElement(t); target.appendChild(w); target = w; };
          if (/font-weight\s*:\s*(bold|[6-9]00)/.test(style)) wrap('strong');
          if (/font-style\s*:\s*italic/.test(style)) wrap('em');
          if (/text-decoration[^;]*underline/.test(style)) wrap('u');
          if (/text-decoration[^;]*line-through/.test(style)) wrap('s');
          const bg = (style.match(/background(?:-color)?\s*:\s*([^;]+)/) || [])[1];
          if (bg && isYellowish(bg)) wrap('mark');
          const varColor = (style.match(/color\s*:\s*var\(--tx-(\w+)\)/) || [])[1];
          const col = varColor && byId[varColor] ? varColor : nearestColor((style.match(/(?:^|;)\s*color\s*:\s*([^;]+)/) || [])[1] || n.getAttribute('color'));
          const cls = (n.getAttribute('class') || '').match(/\btx-(\w+)\b/);
          const colorId = col || (cls && byId[cls[1]] ? cls[1] : null);
          if (colorId) { const s = doc.createElement('span'); s.className = 'tx-' + colorId; target.appendChild(s); target = s; }
          walk(n, target);
          return;
        } else if (MAP[tag]) {
          el = doc.createElement(MAP[tag]);
          if (tag === 'A') {
            const href = (n.getAttribute('href') || '').trim();
            if (!/^(https?:|mailto:)/i.test(href)) { walk(n, parent); return; }
            el.setAttribute('href', href); el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer');
          }
          if (tag === 'TD' || tag === 'TH') ['colspan', 'rowspan'].forEach(a => { const v = parseInt(n.getAttribute(a), 10); if (v > 1 && v < 50) el.setAttribute(a, v); });
          if (tag === 'P' || tag === 'LI' || tag === 'TD' || tag === 'TH') {
            // negrito/itálico definidos por estilo no próprio bloco (Word)
            if (/font-weight\s*:\s*(bold|[6-9]00)/.test(style)) { const s = doc.createElement('strong'); el.appendChild(s); walk(n, s); parent.appendChild(el); return; }
          }
        } else { walk(n, parent); return; } // tag desconhecida: mantém só o conteúdo
        parent.appendChild(el);
        if (tag !== 'BR' && tag !== 'HR') walk(n, el);
      });
    };
    walk(src, out);
    // Limpezas: spans vazios, formatação vazia, <p> só com espaços no fim
    out.querySelectorAll('strong,em,u,s,mark,span,code,a,sub,sup').forEach(e => { if (!e.textContent && !e.querySelector('br')) e.remove(); });
    out.querySelectorAll('blockquote,h2,h3,pre').forEach(e => { if (!e.textContent.replace(/​/g, '').trim()) e.remove(); });
    out.querySelectorAll('ul,ol').forEach(l => { l.querySelectorAll(':scope > li').forEach(li => { if (!li.textContent.trim() && !li.querySelector('ul,ol')) li.remove(); }); if (!l.children.length) l.remove(); });
    while (out.lastChild && out.lastChild.nodeType === 1 && /^(P|BR)$/.test(out.lastChild.tagName) && !out.lastChild.textContent.trim()) out.lastChild.remove();
    while (out.lastChild && out.lastChild.nodeType === 3 && !out.lastChild.nodeValue.trim()) out.lastChild.remove();
    const html2 = out.innerHTML.replace(/\u00a0/g, '&nbsp;').replace(/\u200b/g, '');
    return out.textContent.trim() || out.querySelector('hr,table') ? html2 : '';
  }

  const isHtml = s => /^\s*<(p|h2|h3|ul|ol|blockquote|pre|table|hr|div|strong|em)[\s>]/i.test(String(s || ''));
  const escText = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /** Texto simples antigo → HTML: listas com "- " / "1. ", parágrafos separados por linha em branco. */
  function fromPlain(text) {
    const lines = String(text || '').replace(/\r/g, '').split('\n');
    let html = '', para = [], list = null;
    const flushP = () => { if (para.length) { html += '<p>' + para.map(escText).join('<br>') + '</p>'; para = []; } };
    const flushL = () => { if (list) { html += `<${list.t}>${list.items.map(i => '<li>' + escText(i) + '</li>').join('')}</${list.t}>`; list = null; } };
    lines.forEach(l => {
      const ul = l.match(/^\s*[-*•]\s+(.*)$/), ol = l.match(/^\s*\d+[.)]\s+(.*)$/);
      if (ul || ol) {
        flushP();
        const t = ul ? 'ul' : 'ol';
        if (!list || list.t !== t) { flushL(); list = { t, items: [] }; }
        list.items.push((ul || ol)[1]);
      } else if (!l.trim()) { flushP(); flushL(); }
      else { flushL(); para.push(l); }
    });
    flushP(); flushL();
    return html;
  }

  /** O que está salvo (HTML ou texto antigo) → HTML limpo para exibir/editar. */
  const toHtml = stored => isHtml(stored) ? sanitize(stored) : fromPlain(stored);

  /** HTML → texto (busca, resumo, diff do histórico). Com cache: é chamado muito na busca. */
  const textCache = new Map();
  function toText(stored) {
    const s = String(stored || '');
    if (!isHtml(s)) return s;
    if (textCache.has(s)) return textCache.get(s);
    const body = new DOMParser().parseFromString('<body>' + s + '</body>', 'text/html').body;
    const lines = [];
    let cur = '';
    const push = () => { lines.push(cur.replace(/[ \t]+/g, ' ').trimEnd()); cur = ''; };
    const walk = (n, ctx) => {
      n.childNodes.forEach(c => {
        if (c.nodeType === 3) { cur += c.nodeValue.replace(/\s+/g, ' '); return; }
        if (c.nodeType !== 1) return;
        const t = c.tagName;
        if (t === 'BR') { push(); return; }
        if (t === 'HR') { if (cur) push(); lines.push('———'); return; }
        if (t === 'LI') {
          if (cur) push();
          const parent = c.parentElement;
          const idx = Array.from(parent.children).indexOf(c) + 1;
          cur = '  '.repeat(ctx.depth) + (parent.tagName === 'OL' ? idx + '. ' : '- ');
          walk(c, { depth: ctx.depth + 1 }); push(); return;
        }
        if (t === 'UL' || t === 'OL') { if (cur) push(); walk(c, ctx); return; }
        if (t === 'TR') { if (cur) push(); cur = Array.from(c.children).map(td => td.textContent.trim()).join(' | '); push(); return; }
        if (t === 'TD' || t === 'TH') return;
        if (/^(P|H2|H3|BLOCKQUOTE|PRE|TABLE|THEAD|TBODY|DIV)$/.test(t)) {
          if (cur) push();
          if (t === 'BLOCKQUOTE') cur = '> ';
          walk(c, ctx); if (cur) push(); return;
        }
        walk(c, ctx);
      });
    };
    walk(body, { depth: 0 });
    if (cur) push();
    const text = lines.join('\n').replace(/\u200b/g, '').replace(/\n{3,}/g, '\n\n').trim();
    if (textCache.size > 2000) textCache.clear();
    textCache.set(s, text);
    return text;
  }

  /* ======================================================================
     Editor
     ====================================================================== */
  const I = (p) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const ICONS = {
    undo: I('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),
    redo: I('<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>'),
    bold: I('<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z"/>'),
    italic: I('<path d="M19 4h-9M14 20H5M15 4 9 20"/>'),
    underline: I('<path d="M6 4v6a6 6 0 0 0 12 0V4M4 20h16"/>'),
    strike: I('<path d="M16 6.5C15 5 13.6 4.5 12 4.5c-2.5 0-4.5 1.3-4.5 3.5 0 1.5 1 2.5 3 3M4 12h16M8 17.5c1 1.5 2.4 2 4 2 2.5 0 4.5-1.3 4.5-3.5 0-.6-.1-1.1-.4-1.5"/>'),
    code: I('<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>'),
    color: I('<path d="m5 18 7-14 7 14M8 12h8"/>'),
    hilite: I('<path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>'),
    ul: I('<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>'),
    ol: I('<path d="M10 6h10M10 12h10M10 18h10M4 6h1v4M4 10h2M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>'),
    quote: I('<path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V20c0 1 0 1 1 1z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3c0 1 0 1 1 1z"/>'),
    outdent: I('<path d="M21 6H11M21 12H11M21 18H11M7 8l-4 4 4 4"/>'),
    indent: I('<path d="M21 6H11M21 12H11M21 18H11M3 8l4 4-4 4"/>'),
    link: I('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'),
    table: I('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>'),
    hr: I('<path d="M3 12h18"/><path d="M8 7h8M8 17h8" opacity=".4"/>'),
    clear: I('<path d="M4 7V4h16v3M9 20h6M12 4v16"/><path d="m15 15 6 6M21 15l-6 6"/>'),
    expand: I('<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>'),
    collapse: I('<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>'),
    rowAdd: I('<rect x="3" y="4" width="18" height="10" rx="2"/><path d="M12 17v4M10 19h4"/>'),
    colAdd: I('<rect x="3" y="3" width="10" height="18" rx="2"/><path d="M17 12h4M19 10v4"/>'),
    rowDel: I('<rect x="3" y="4" width="18" height="10" rx="2"/><path d="M10 19h4"/>'),
    colDel: I('<rect x="3" y="3" width="10" height="18" rx="2"/><path d="M17 12h4"/>'),
    tableDel: I('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m9 9 6 6M15 9l-6 6"/>'),
  };
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || '');
  const K = isMac ? '⌘' : 'Ctrl';

  /* Ouvintes no document: um só por tipo, compartilhado por todos os editores. Cada editor se registra e é
     descartado sozinho quando sai da página (sem acumular ouvintes a cada requisito aberto). */
  const docHandlers = { selectionchange: new Set(), mousedown: new Set() };
  Object.keys(docHandlers).forEach(type => document.addEventListener(type, e => {
    docHandlers[type].forEach(h => { if (!h.host.isConnected) docHandlers[type].delete(h); else h.fn(e); });
  }));
  const onDocument = (type, host, fn) => {
    docHandlers[type].forEach(h => { if (!h.host.isConnected) docHandlers[type].delete(h); });
    docHandlers[type].add({ host, fn });
  };

  function mount(host, { value = '', placeholder = '', onChange } = {}) {
    host.classList.add('rte');
    host.innerHTML = `
      <div class="rte-bar" role="toolbar" aria-label="Formatação do texto">
        <div class="rte-g">
          <button type="button" data-cmd="undo" data-tip="Desfazer (${K}+Z)">${ICONS.undo}</button>
          <button type="button" data-cmd="redo" data-tip="Refazer (${K}+Shift+Z)">${ICONS.redo}</button>
        </div>
        <div class="rte-g">
          <select class="rte-block" data-cmd="block" aria-label="Estilo do parágrafo" title="Estilo do parágrafo">
            <option value="p">Texto normal</option><option value="h2">Título</option><option value="h3">Subtítulo</option><option value="pre">Bloco de código</option>
          </select>
        </div>
        <div class="rte-g">
          <button type="button" data-cmd="bold" data-tip="Negrito (${K}+B)">${ICONS.bold}</button>
          <button type="button" data-cmd="italic" data-tip="Itálico (${K}+I)">${ICONS.italic}</button>
          <button type="button" data-cmd="underline" data-tip="Sublinhado (${K}+U)">${ICONS.underline}</button>
          <button type="button" data-cmd="strikeThrough" data-tip="Tachado (${K}+Shift+X)">${ICONS.strike}</button>
          <button type="button" data-cmd="code" data-tip="Código (${K}+E)">${ICONS.code}</button>
        </div>
        <div class="rte-g">
          <span class="rte-pop-wrap"><button type="button" data-cmd="colorMenu" data-tip="Cor do texto" class="rte-color-btn">${ICONS.color}<span class="rte-swatch" id="rte-sw"></span></button>
            <div class="rte-pop hidden" data-pop="color">${COLORS.map(c => `<button type="button" data-color="${c.id}" title="${c.name}" style="--sw:${c.hex}"></button>`).join('')}<button type="button" data-color="" class="rte-nocolor" title="Sem cor">${ICONS.clear}</button></div></span>
          <button type="button" data-cmd="hilite" data-tip="Marca-texto (${K}+Shift+H)">${ICONS.hilite}</button>
        </div>
        <div class="rte-g">
          <button type="button" data-cmd="insertUnorderedList" data-tip="Lista com marcadores (${K}+Shift+8)">${ICONS.ul}</button>
          <button type="button" data-cmd="insertOrderedList" data-tip="Lista numerada (${K}+Shift+7)">${ICONS.ol}</button>
          <button type="button" data-cmd="outdent" data-tip="Diminuir recuo (Shift+Tab)">${ICONS.outdent}</button>
          <button type="button" data-cmd="indent" data-tip="Aumentar recuo (Tab na lista)">${ICONS.indent}</button>
          <button type="button" data-cmd="quote" data-tip="Citação">${ICONS.quote}</button>
        </div>
        <div class="rte-g">
          <button type="button" data-cmd="link" data-tip="Link (${K}+K)">${ICONS.link}</button>
          <button type="button" data-cmd="table" data-tip="Inserir tabela">${ICONS.table}</button>
          <button type="button" data-cmd="hr" data-tip="Linha divisória">${ICONS.hr}</button>
        </div>
        <div class="rte-g rte-table-tools hidden">
          <button type="button" data-cmd="rowAdd" data-tip="Adicionar linha abaixo">${ICONS.rowAdd}</button>
          <button type="button" data-cmd="colAdd" data-tip="Adicionar coluna à direita">${ICONS.colAdd}</button>
          <button type="button" data-cmd="rowDel" data-tip="Remover linha">${ICONS.rowDel}</button>
          <button type="button" data-cmd="colDel" data-tip="Remover coluna">${ICONS.colDel}</button>
          <button type="button" data-cmd="tableDel" data-tip="Excluir tabela">${ICONS.tableDel}</button>
        </div>
        <div class="rte-g">
          <button type="button" data-cmd="removeFormat" data-tip="Limpar formatação">${ICONS.clear}</button>
        </div>
        <span class="rte-spacer"></span>
        <div class="rte-g">
          <button type="button" data-cmd="full" data-tip="Tela cheia (Esc para sair)">${ICONS.expand}</button>
        </div>
      </div>
      <div class="rte-body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Descrição do requisito" spellcheck="true" data-placeholder="${escText(placeholder)}"></div>
      <div class="rte-foot"><span class="rte-hint">Dica: comece a linha com <kbd>-</kbd> para lista, <kbd>1.</kbd> para numerada, <kbd>#</kbd> para título e <kbd>&gt;</kbd> para citação. Colar do Word e do Google Docs mantém a formatação.</span></div>`;

    const bar = host.querySelector('.rte-bar'), ed = host.querySelector('.rte-body');
    const blockSel = host.querySelector('.rte-block'), tableTools = host.querySelector('.rte-table-tools');
    const colorPop = host.querySelector('[data-pop=color]');

    // Ao abrir: classes da paleta viram estilo inline (é o que o navegador sabe editar); ao salvar, voltam a ser classes
    const forEdit = html => html.replace(/<span class="tx-(\w+)">/g, (m, id) => byId[id] ? `<span style="color: ${byId[id]};">` : m);
    ed.innerHTML = forEdit(toHtml(value));
    try { document.execCommand('defaultParagraphSeparator', false, 'p'); document.execCommand('styleWithCSS', false, false); } catch (e) { /* navegador antigo */ }
    // Cores precisam de estilo inline; o resto (negrito, itálico…) fica em tags semânticas
    const withCSS = fn => { try { document.execCommand('styleWithCSS', false, true); fn(); } finally { try { document.execCommand('styleWithCSS', false, false); } catch (e) { /* ignora */ } } };

    const empty = () => !ed.textContent.trim() && !ed.querySelector('table,hr,li');
    const changed = () => { ed.classList.toggle('is-empty', empty()); onChange && onChange(); };
    ed.classList.toggle('is-empty', empty());

    /* ----- Seleção ----- */
    let saved = null;
    const inEditor = n => n && (n === ed || ed.contains(n));
    const saveSel = () => { const s = getSelection(); if (s.rangeCount && inEditor(s.anchorNode)) saved = s.getRangeAt(0).cloneRange(); };
    const restoreSel = () => { ed.focus(); if (saved) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); } };
    const closest = sel => { const s = getSelection(); if (!s.rangeCount) return null; let n = s.anchorNode; if (n && n.nodeType === 3) n = n.parentNode; const el = n && n.closest ? n.closest(sel) : null; return el && inEditor(el) ? el : null; };
    const exec = (cmd, val = null) => { restoreSel(); document.execCommand(cmd, false, val); changed(); refresh(); };

    /* ----- Estado dos botões ----- */
    function refresh() {
      const s = getSelection();
      const inside = s.rangeCount && inEditor(s.anchorNode);
      const st = c => { try { return inside && document.queryCommandState(c); } catch (e) { return false; } };
      ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList'].forEach(c => {
        const b = bar.querySelector(`[data-cmd="${c}"]`); b.classList.toggle('on', !!st(c)); b.setAttribute('aria-pressed', !!st(c));
      });
      bar.querySelector('[data-cmd=code]').classList.toggle('on', !!closest('code'));
      bar.querySelector('[data-cmd=link]').classList.toggle('on', !!closest('a'));
      bar.querySelector('[data-cmd=quote]').classList.toggle('on', !!closest('blockquote'));
      bar.querySelector('[data-cmd=hilite]').classList.toggle('on', !!closest('mark') || /background/.test((closest('span[style]') || {}).getAttribute?.('style') || ''));
      const blk = closest('h2,h3,pre');
      blockSel.value = blk ? blk.tagName.toLowerCase() : 'p';
      tableTools.classList.toggle('hidden', !closest('table'));
      const colSpan = closest('span[style*="color"]');
      host.querySelector('#rte-sw').style.background = colSpan ? colSpan.style.color : '';
      bar.querySelector('[data-cmd=undo]').disabled = false;
    }
    onDocument('selectionchange', host, () => { const s = getSelection(); if (s.rangeCount && inEditor(s.anchorNode)) { saveSel(); refresh(); } });

    /* ----- Comandos ----- */
    // Coloca o cursor logo depois de um elemento em linha, fora dele (para o texto seguinte não herdar a formatação)
    function caretAfter(el) {
      // Um caractere invisível depois do trecho: o cursor fica depois dele, claramente fora (o Chrome
      // puxaria um cursor colado na borda para dentro do elemento). O sanitize/texto o ignoram.
      let t = el.nextSibling;
      if (t && t.nodeType === 3 && t.nodeValue.startsWith('​')) { /* já existe */ }
      else { t = document.createTextNode('​'); el.after(t); }
      const r = document.createRange(); r.setStart(t, 1); r.collapse(true);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r); saveSel();
    }
    function toggleInline(tag) {
      restoreSel();
      const s = getSelection(); if (!s.rangeCount) return;
      const el = closest(tag);
      if (el) {
        const r0 = s.getRangeAt(0);
        // Cursor no fim do trecho: só sai dele. Caso contrário, remove a formatação do trecho todo.
        const atEnd = r0.collapsed && (() => { const t = document.createRange(); t.selectNodeContents(el); t.setStart(r0.endContainer, r0.endOffset); return !t.toString().replace(/​/g, '').length; })();
        if (atEnd) { caretAfter(el); refresh(); return; }
        const p = el.parentNode; while (el.firstChild) p.insertBefore(el.firstChild, el); p.removeChild(el); p.normalize();
      } else {
        const r = s.getRangeAt(0);
        const w = document.createElement(tag);
        if (r.collapsed) { w.appendChild(document.createTextNode('​')); r.insertNode(w); r.setStart(w.firstChild, 1); r.collapse(true); s.removeAllRanges(); s.addRange(r); }
        else { w.appendChild(r.extractContents()); r.insertNode(w); caretAfter(w); }
      }
      changed(); refresh();
    }

    // Insere um bloco (tabela, linha) depois do parágrafo atual — nunca dentro de texto formatado
    function insertBlockAfterCurrent(node) {
      restoreSel();
      let blk = closest('p,h2,h3,blockquote,pre,li,table');
      if (blk && blk.tagName === 'LI') { let l = blk.closest('ul,ol'); while (l.parentElement && l.parentElement !== ed && l.parentElement.closest('ul,ol')) l = l.parentElement.closest('ul,ol'); blk = l; }
      while (blk && blk.parentElement && blk.parentElement !== ed) blk = blk.parentElement;
      if (blk && blk.tagName === 'P' && !blk.textContent.replace(/​/g, '').trim()) blk.replaceWith(node);
      else if (blk) blk.after(node); else ed.appendChild(node);
      if (!node.nextElementSibling) { const p = document.createElement('p'); p.innerHTML = '<br>'; node.after(p); }
      changed();
    }

    function setBlock(tag) {
      restoreSel();
      const cur = closest('h2,h3,pre,blockquote');
      document.execCommand('formatBlock', false, cur && cur.tagName.toLowerCase() === tag ? 'p' : tag);
      changed(); refresh();
    }

    function linkDialog() {
      saveSel();
      const a = closest('a');
      const s = getSelection();
      const selText = a ? a.textContent : (s.rangeCount ? s.toString() : '');
      UI.modal({
        title: a ? 'Editar link' : 'Inserir link',
        body: `<div class="field"><label class="label" for="rte-url">Endereço</label><input class="input" id="rte-url" placeholder="https://…" value="${escText(a ? a.getAttribute('href') : '')}"></div>
          <div class="field"><label class="label" for="rte-txt">Texto exibido</label><input class="input" id="rte-txt" value="${escText(selText)}" placeholder="Igual ao endereço"></div>
          <div class="field-error hidden" id="rte-err">Use um endereço que comece com http://, https:// ou mailto:</div>`,
        foot: `${a ? '<button class="btn btn-ghost" data-unlink style="margin-right:auto;color:var(--danger-500)">Remover link</button>' : ''}<button class="btn" data-close>Cancelar</button><button class="btn btn-primary" data-ok>${a ? 'Salvar' : 'Inserir'}</button>`,
        onMount(m) {
          const url = m.el.querySelector('#rte-url'), txt = m.el.querySelector('#rte-txt');
          setTimeout(() => url.focus(), 30);
          const ok = () => {
            let u = url.value.trim();
            if (u && !/^[a-z]+:/i.test(u)) u = (/@/.test(u) && !/\//.test(u) ? 'mailto:' : 'https://') + u;
            if (!/^(https?:|mailto:)/i.test(u)) { m.el.querySelector('#rte-err').classList.remove('hidden'); url.classList.add('is-invalid'); return; }
            const label = txt.value.trim() || u.replace(/^mailto:/, '');
            m.close();
            restoreSel();
            if (a) { a.setAttribute('href', u); a.textContent = label; }
            else document.execCommand('insertHTML', false, `<a href="${escText(u)}" target="_blank" rel="noopener noreferrer">${escText(label)}</a>&nbsp;`);
            changed(); refresh();
          };
          m.el.querySelector('[data-ok]').onclick = ok;
          [url, txt].forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ok(); } }));
          const un = m.el.querySelector('[data-unlink]');
          if (un) un.onclick = () => { m.close(); restoreSel(); const p = a.parentNode; while (a.firstChild) p.insertBefore(a.firstChild, a); p.removeChild(a); changed(); refresh(); };
        },
      });
    }

    function insertTable() {
      const cell = t => `<${t}><br></${t}>`;
      const row = t => `<tr>${cell(t)}${cell(t)}${cell(t)}</tr>`;
      const tpl = document.createElement('div');
      tpl.innerHTML = `<table><thead>${row('th')}</thead><tbody>${row('td')}${row('td')}</tbody></table>`;
      const table = tpl.firstChild;
      insertBlockAfterCurrent(table);
      placeCaret(table.querySelector('th'));
      refresh();
    }
    // Mantém o editor sempre em blocos: texto solto na raiz (ex.: ao sair de uma lista) é movido para um <p>.
    // Os nós são movidos, não recriados, então o cursor volta exatamente para onde estava.
    function ensureParagraph() {
      const s = getSelection();
      const an = s.rangeCount ? s.anchorNode : null, ao = s.anchorOffset;
      let run = null, moved = false;
      Array.from(ed.childNodes).forEach(n => {
        if (n.nodeType === 3 && !n.nodeValue.length) { n.remove(); return; }
        if (n.nodeType === 1 && /^(P|H2|H3|UL|OL|BLOCKQUOTE|PRE|TABLE|HR)$/.test(n.tagName)) { run = null; return; }
        if (n.nodeType === 1 && n.tagName === 'DIV') { const p = document.createElement('p'); while (n.firstChild) p.appendChild(n.firstChild); n.replaceWith(p); run = null; moved = true; return; }
        if (!run) { run = document.createElement('p'); ed.insertBefore(run, n); }
        run.appendChild(n); moved = true;
      });
      if (!ed.firstChild) { ed.innerHTML = '<p><br></p>'; placeCaret(ed.firstChild); return; }
      if (moved && an && ed.contains(an)) {
        try { const r = document.createRange(); r.setStart(an, Math.min(ao, an.nodeType === 3 ? an.nodeValue.length : an.childNodes.length)); r.collapse(true); s.removeAllRanges(); s.addRange(r); saveSel(); } catch (e) { /* ignora */ }
      }
    }
    function placeCaret(el, end = false) { const r = document.createRange(); r.selectNodeContents(el); r.collapse(!end); const s = getSelection(); s.removeAllRanges(); s.addRange(r); saveSel(); }

    function tableOp(op) {
      restoreSel();
      const cell = closest('td,th'), table = closest('table');
      if (!table) return;
      const row = cell && cell.parentElement;
      const idx = cell ? Array.from(row.children).indexOf(cell) : 0;
      const rows = Array.from(table.querySelectorAll('tr'));
      if (op === 'rowAdd' && row) {
        const nr = document.createElement('tr');
        Array.from(row.children).forEach(() => { const td = document.createElement('td'); td.innerHTML = '<br>'; nr.appendChild(td); });
        if (row.parentElement.tagName === 'THEAD') { let tb = table.querySelector('tbody'); if (!tb) { tb = document.createElement('tbody'); table.appendChild(tb); } tb.insertBefore(nr, tb.firstChild); }
        else row.after(nr);
        placeCaret(nr.firstChild);
      } else if (op === 'colAdd') {
        rows.forEach(r => { const ref = r.children[idx]; const c = document.createElement(r.parentElement.tagName === 'THEAD' ? 'th' : 'td'); c.innerHTML = '<br>'; ref ? ref.after(c) : r.appendChild(c); });
      } else if (op === 'rowDel' && row) {
        if (rows.length <= 1) return tableOp('tableDel');
        const next = row.nextElementSibling || row.previousElementSibling; row.remove(); if (next && next.firstChild) placeCaret(next.firstChild);
      } else if (op === 'colDel') {
        if (rows[0] && rows[0].children.length <= 1) return tableOp('tableDel');
        rows.forEach(r => { if (r.children[idx]) r.children[idx].remove(); });
      } else if (op === 'tableDel') {
        const p = document.createElement('p'); p.innerHTML = '<br>'; table.replaceWith(p); placeCaret(p);
      }
      changed(); refresh();
    }

    function setColor(id) {
      colorPop.classList.add('hidden');
      restoreSel();
      if (!id) {
        // remove só a cor: desembrulha spans com color dentro/ao redor da seleção
        const s = getSelection(); if (!s.rangeCount) return;
        const r = s.getRangeAt(0);
        const spans = Array.from(ed.querySelectorAll('span[style*="color"]')).filter(sp => r.intersectsNode(sp) && !/background/.test(sp.getAttribute('style')));
        spans.forEach(sp => { const p = sp.parentNode; while (sp.firstChild) p.insertBefore(sp.firstChild, sp); p.removeChild(sp); });
      } else withCSS(() => document.execCommand('foreColor', false, byId[id]));
      changed(); refresh();
    }

    function toggleHilite() {
      restoreSel();
      const m = closest('mark');
      const sp = closest('span[style*="background"]');
      const el = m || sp;
      if (el) { const p = el.parentNode; while (el.firstChild) p.insertBefore(el.firstChild, el); p.removeChild(el); }
      else withCSS(() => document.execCommand('hiliteColor', false, HILITE));
      changed(); refresh();
    }

    // Tela cheia: o editor vai para o <body> (dentro do cartão, o backdrop-filter prenderia o position:fixed)
    let homeMarker = null, scrim = null;
    function toggleFull() {
      const on = !host.classList.contains('rte-full');
      saveSel();
      if (on) {
        homeMarker = document.createComment('rte');
        host.before(homeMarker);
        scrim = document.createElement('div'); scrim.className = 'rte-scrim';
        scrim.addEventListener('mousedown', () => toggleFull());
        document.body.append(scrim, host);
      } else {
        if (homeMarker && homeMarker.isConnected) homeMarker.replaceWith(host);
        if (scrim) scrim.remove();
        homeMarker = scrim = null;
      }
      host.classList.toggle('rte-full', on);
      document.body.classList.toggle('rte-lock', on);
      restoreSel();
      bar.querySelector('[data-cmd=full]').innerHTML = on ? ICONS.collapse : ICONS.expand;
      bar.querySelector('[data-cmd=full]').setAttribute('data-tip', on ? 'Sair da tela cheia (Esc)' : 'Tela cheia (Esc para sair)');
      ed.focus();
    }

    bar.addEventListener('mousedown', e => { saveSel(); if (e.target.closest('button')) e.preventDefault(); }); // não tira o foco do texto
    bar.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.color !== undefined) return setColor(b.dataset.color);
      const c = b.dataset.cmd;
      if (c === 'colorMenu') { colorPop.classList.toggle('hidden'); return; }
      colorPop.classList.add('hidden');
      if (['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList', 'indent', 'outdent', 'undo', 'redo'].includes(c)) exec(c);
      else if (c === 'removeFormat') { exec('removeFormat'); exec('unlink'); }
      else if (c === 'code') toggleInline('code');
      else if (c === 'quote') setBlock('blockquote');
      else if (c === 'link') linkDialog();
      else if (c === 'table') insertTable();
      else if (c === 'hr') { const hr = document.createElement('hr'); insertBlockAfterCurrent(hr); placeCaret(hr.nextElementSibling); refresh(); }
      else if (c === 'hilite') toggleHilite();
      else if (c === 'full') toggleFull();
      else if (['rowAdd', 'colAdd', 'rowDel', 'colDel', 'tableDel'].includes(c)) tableOp(c);
    });
    blockSel.addEventListener('mousedown', saveSel);
    blockSel.addEventListener('change', () => setBlock(blockSel.value));
    onDocument('mousedown', host, e => { if (!colorPop.contains(e.target) && !e.target.closest('[data-cmd=colorMenu]')) colorPop.classList.add('hidden'); });

    /* ----- Teclado ----- */
    ed.addEventListener('keydown', e => {
      saveSel(); // a seleção no momento da tecla (o selectionchange pode chegar atrasado)
      const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
      if (e.key === 'Escape' && host.classList.contains('rte-full')) { e.preventDefault(); e.stopPropagation(); toggleFull(); return; }
      if (mod && !e.shiftKey && k === 'k') { e.preventDefault(); linkDialog(); return; }
      if (mod && !e.shiftKey && k === 'e') { e.preventDefault(); toggleInline('code'); return; }
      if (mod && !e.shiftKey && k === 'u') { e.preventDefault(); exec('underline'); return; }
      if (mod && e.shiftKey && k === 'x') { e.preventDefault(); exec('strikeThrough'); return; }
      if (mod && e.shiftKey && k === 'h') { e.preventDefault(); toggleHilite(); return; }
      if (mod && e.shiftKey && (e.code === 'Digit8' || k === '*')) { e.preventDefault(); exec('insertUnorderedList'); return; }
      if (mod && e.shiftKey && (e.code === 'Digit7' || k === '&')) { e.preventDefault(); exec('insertOrderedList'); return; }
      if (e.key === 'Tab') {
        const cell = closest('td,th');
        if (cell) {
          e.preventDefault();
          const cells = Array.from(closest('table').querySelectorAll('th,td'));
          let i = cells.indexOf(cell) + (e.shiftKey ? -1 : 1);
          if (i >= cells.length) { tableOp('rowAdd'); return; }
          if (i >= 0) placeCaret(cells[i], true);
          return;
        }
        if (closest('li')) { e.preventDefault(); exec(e.shiftKey ? 'outdent' : 'indent'); return; }
        if (!e.shiftKey) { e.preventDefault(); exec('insertText', '    '); }
        return;
      }
      // Enter em bloco de código: nova linha dentro do bloco; Enter numa linha vazia de citação/título sai dele
      if (e.key === 'Enter' && !e.shiftKey && closest('pre')) { e.preventDefault(); exec('insertText', '\n'); return; }
      if (e.key === 'Enter' && !e.shiftKey) {
        // Enter num item de lista vazio sai da lista (ou sobe um nível); numa linha vazia de citação, sai da citação
        const li = closest('li');
        if (li && !li.textContent.replace(/​/g, '').trim() && !li.querySelector('ul,ol')) {
          e.preventDefault();
          const list = li.parentElement;
          if (list.parentElement && list.parentElement.closest('li')) exec('outdent');
          else { exec(list.tagName === 'OL' ? 'insertOrderedList' : 'insertUnorderedList'); ensureParagraph(); }
          return;
        }
        // Linha vazia numa citação (ou título): vira parágrafo normal
        const bq = closest('blockquote,h2,h3');
        if (bq && !bq.textContent.replace(/​/g, '').trim()) {
          e.preventDefault();
          const p = document.createElement('p'); p.innerHTML = '<br>'; bq.replaceWith(p); placeCaret(p); changed(); refresh();
          return;
        }
      }
      // Atalhos de digitação no começo da linha
      if (e.key === ' ' && !mod) {
        const s = getSelection(); if (!s.rangeCount || !s.isCollapsed) return;
        ensureParagraph();
        const node = s.anchorNode; if (!node || node.nodeType !== 3) return;
        const block = (node.parentNode.closest && node.parentNode.closest('p,div,h2,h3,li,blockquote')) || null;
        if (!block || !inEditor(block) || block.tagName === 'LI') return;
        const before = node.nodeValue.slice(0, s.anchorOffset);
        if (block.firstChild !== node && !(block.firstChild && block.firstChild.nodeType === 1 && !block.firstChild.textContent)) return;
        const rules = { '-': 'ul', '*': 'ul', '1.': 'ol', '#': 'h2', '##': 'h3', '>': 'blockquote', '```': 'pre' };
        const act = rules[before.trim()] && before.trim() === before ? rules[before] : null;
        if (!act) return;
        e.preventDefault();
        node.nodeValue = node.nodeValue.slice(s.anchorOffset);
        // Monta o novo bloco direto no DOM (o execCommand às vezes aninha a lista dentro do parágrafo)
        const target = document.createElement(act === 'ul' || act === 'ol' ? 'li' : act);
        while (block.firstChild) target.appendChild(block.firstChild);
        if (!target.textContent) target.innerHTML = '<br>';
        let el = target;
        if (act === 'ul' || act === 'ol') { el = document.createElement(act); el.appendChild(target); }
        block.replaceWith(el);
        // Lista logo acima do mesmo tipo: continua nela
        if (el.tagName !== target.tagName && el.previousElementSibling && el.previousElementSibling.tagName === el.tagName) { el.previousElementSibling.appendChild(target); el.remove(); }
        const r = document.createRange();
        // Cursor no começo do texto (um nó de texto vazio não é posição válida de cursor)
        const firstText = node.isConnected && node.nodeValue.length ? node : null;
        if (firstText) r.setStart(firstText, 0); else r.setStart(target, 0);
        r.collapse(true); s.removeAllRanges(); s.addRange(r);
        if (!node.nodeValue.length && node.isConnected) node.remove();
        saveSel(); changed(); refresh();
      }
    });
    ed.addEventListener('input', () => { ensureParagraph(); changed(); });
    ed.addEventListener('focus', () => { if (!ed.firstChild || !ed.textContent && !ed.querySelector('p,li,table,hr,h2,h3')) { ed.innerHTML = '<p><br></p>'; placeCaret(ed.firstChild); } });
    ed.addEventListener('keyup', refresh);
    ed.addEventListener('mouseup', refresh);
    // Links: Ctrl+clique abre (clique normal só posiciona o cursor)
    ed.addEventListener('click', e => { const a = e.target.closest('a'); if (a && (e.ctrlKey || e.metaKey)) window.open(a.href, '_blank', 'noopener'); });

    /* ----- Colar: limpa o que vem do Word / Google Docs / web ----- */
    ed.addEventListener('paste', e => {
      const cd = e.clipboardData; if (!cd) return;
      const html = cd.getData('text/html'), text = cd.getData('text/plain');
      e.preventDefault();
      if (closest('pre')) { document.execCommand('insertText', false, text); changed(); return; }
      const clean = html ? sanitize(html.replace(/<!--[\s\S]*?-->/g, '')) : fromPlain(text);
      document.execCommand('insertHTML', false, forEdit(clean || escText(text)));
      changed();
    });
    ed.addEventListener('drop', e => { if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) e.preventDefault(); });

    refresh();
    return {
      getHTML: () => sanitize(ed.innerHTML),
      getText: () => toText(sanitize(ed.innerHTML)),
      setHTML: v => { ed.innerHTML = forEdit(toHtml(v)); changed(); },
      focus: () => ed.focus(),
      el: ed,
    };
  }

  window.RichText = { sanitize, toHtml, toText, fromPlain, isHtml, mount, COLORS };
})();
