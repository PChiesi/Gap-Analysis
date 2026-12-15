/* ==========================================================================
   Pasta da equipe — trabalho em conjunto pelo SharePoint/OneDrive
   --------------------------------------------------------------------------
   A equipe escolhe uma pasta do SharePoint, sincronizada no computador de cada
   um pelo OneDrive. Cada computador grava SÓ o seu próprio arquivo dentro dela
   (gap-analysis-equipe--<nome>-<id>.json) e lê os arquivos de todos.

   Por quê: quando duas pessoas gravam o MESMO arquivo com segundos de diferença,
   o OneDrive não sabe juntar e cria uma cópia com o nome do computador — e o que
   foi para a cópia ficava de fora. Com um arquivo por computador, cada arquivo
   tem um único dono e o OneDrive nunca entra em conflito.

   Mescla item a item (cada requisito, projeto, ramo, bloco e jornada):
     - cada arquivo diz, para cada item, quando ele foi alterado (rev);
     - vale a versão mais recente; se duas pessoas mexeram no mesmo requisito
       desde a última sincronização, fica a mais recente e o histórico das duas;
     - apagar deixa uma marca (apagados) que vale para todos; um arquivo que
       sumiu, ainda não baixou ou veio vazio nunca apaga nada;
     - arquivos do formato antigo (um arquivo único para todos) e as cópias em
       conflito que o OneDrive criou também são lidos, para nada se perder.
   Sincroniza: ~1 s depois de cada alteração, a cada 15 s e ao voltar para a aba.
   ========================================================================== */
(function () {
  'use strict';

  const APP_ID = 'gap-analysis';
  const META_KEY = 'gap-analysis:team-pasta';
  const OLD_BASE_KEY = 'gap-analysis:team-base';
  const DEVICE_KEY = 'gap-analysis:dispositivo';
  const ARQ = /^gap-analysis.*\.json$/i;

  const TEAM = {
    h: null, ok: false, busy: false, again: false, err: '', at: '', t: 0, name: null, applying: false, antigo: false,
    meta: null, cache: new Map(), // nome do arquivo → { t, d } (última leitura)
  };
  try { TEAM.name = localStorage.getItem(Store.TEAM_NAME_KEY); } catch (e) { TEAM.name = null; }

  const supported = () => typeof window.showDirectoryPicker === 'function';
  const listeners = new Set();
  const emit = (type, detail) => listeners.forEach(fn => fn(type, detail));
  const J = x => JSON.stringify(x);
  const nowMs = () => Date.now();

  /* ----- IndexedDB: guarda o "atalho" para a pasta entre sessões ----- */
  const idb = (mode, fn) => new Promise((res, rej) => {
    const r = indexedDB.open(APP_ID, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      try { const tx = r.result.transaction('kv', mode), q = fn(tx.objectStore('kv')); tx.oncomplete = () => res(q.result); tx.onerror = () => rej(tx.error); }
      catch (e) { rej(e); }
    };
  });

  /* ----- Dados guardados neste computador sobre a sincronização ----- */
  function device() {
    let d = '';
    try { d = localStorage.getItem(DEVICE_KEY) || ''; } catch (e) { /* ignora */ }
    if (!/^[a-z0-9]{6}$/.test(d)) {
      d = Math.random().toString(36).slice(2, 8).padEnd(6, '0');
      try { localStorage.setItem(DEVICE_KEY, d); } catch (e) { /* ignora */ }
    }
    return d;
  }
  const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'pessoa';
  function emptyMeta() { return { arquivo: '', rev: {}, apagados: {}, ordem: {}, ultima: 0, gravado: '' }; }
  function loadMeta() {
    try { const m = JSON.parse(localStorage.getItem(META_KEY) || 'null'); if (m && typeof m === 'object') return Object.assign(emptyMeta(), m); } catch (e) { /* ignora */ }
    return emptyMeta();
  }
  function saveMeta() { try { localStorage.setItem(META_KEY, J(TEAM.meta)); } catch (e) { /* o arquivo é a cópia principal */ } }

  /* ----- Leitura segura de um arquivo da pasta ----- */
  const okItem = x => x && typeof x === 'object' && typeof x.id === 'string' && typeof x.name === 'string';
  function parse(txt) {
    const d = JSON.parse(txt);
    if (!d || typeof d !== 'object' || (d.app && d.app !== APP_ID)) return null;
    if (!Array.isArray(d.requirements) && !Array.isArray(d.projects)) return null;
    const list = k => (Array.isArray(d[k]) ? d[k].filter(okItem) : []);
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    return {
      pessoa: d.tipo === 'pessoa', seq: +d.seq || 0,
      requirements: list('requirements').filter(r => Array.isArray(r.sections)),
      projects: list('projects').map(p => (Array.isArray(p.allocations) ? p : Object.assign({}, p, { allocations: [] }))),
      ramos: list('ramos'), blocos: list('blocos'),
      sections: Array.isArray(d.sections) ? list('sections') : null, // arquivos até a v1.4 não traziam as jornadas
      rev: obj(d.rev), apagados: obj(d.apagados), ordem: obj(d.ordem),
    };
  }

  /* ----- Itens: chave única por tipo ----- */
  const KINDS = [['r', 'requirements'], ['p', 'projects'], ['ramo', 'ramos'], ['bloco', 'blocos'], ['sec', 'sections']];
  const ORDERED = ['ramos', 'blocos', 'sections'];
  // Quando o item foi alterado, para arquivos que não dizem (formato antigo): a data de alteração do requisito/projeto
  const itemTime = x => { const t = Date.parse(x && (x.updatedAt || x.createdAt)); return isNaN(t) ? 0 : t; };

  /** Marca a hora de cada item que mudou aqui desde a última vez. 1ª vez: usa a data do próprio item (nada fica "mais novo" à toa). */
  function stampLocal() {
    const m = TEAM.meta, S = Store.state, t = nowMs(), first = !Object.keys(m.rev).length, seen = new Set();
    KINDS.forEach(([k, list]) => S[list].forEach(x => {
      const key = k + ':' + x.id, h = J(x), cur = m.rev[key];
      seen.add(key);
      if (!cur || cur.h !== h) m.rev[key] = { h, at: first ? itemTime(x) - 1 : t };
    }));
    Object.keys(m.rev).forEach(key => { if (!seen.has(key)) { delete m.rev[key]; m.apagados[key] = t; } });
    ORDERED.forEach(list => {
      const h = J(S[list].map(x => x.id)), cur = m.ordem[list];
      if (!cur || cur.h !== h) m.ordem[list] = { h, at: first ? -1 : t };
    });
  }

  // Em conflito num requisito, fica a versão mais recente, mas o histórico da outra não se perde
  function unionHistory(win, other) {
    if (!Array.isArray(win.history) || !Array.isArray(other.history)) return win;
    const seen = new Set(win.history.map(h => h.id));
    const extra = other.history.filter(h => !seen.has(h.id));
    if (!extra.length) return win;
    return Object.assign({}, win, { history: win.history.concat(extra).sort((a, b) => String(b.at).localeCompare(String(a.at))) });
  }

  // Código REQ repetido (duas pessoas criaram REQ-016 ao mesmo tempo): o primeiro fica com o código e o outro
  // ganha o próximo número. Os que já estão nos arquivos dos colegas vêm antes dos meus (o meu é que muda);
  // entre eles, o criado antes fica. A regra é a mesma em todos os computadores, então todos chegam ao mesmo código.
  function fixCodes(reqs, theirIds, seq) {
    const used = new Map(), renamed = [];
    const ordem = reqs.filter(r => theirIds.has(r.id)).concat(reqs.filter(r => !theirIds.has(r.id)));
    ordem.forEach(r => {
      if (used.has(r.code) && used.get(r.code) !== r.id) {
        const old = r.code;
        seq += 1;
        r.code = 'REQ-' + String(seq).padStart(3, '0');
        r.history = [{ id: 'ren-' + r.id + '-' + seq, at: new Date().toISOString(), type: 'edit', summary: `Código alterado de ${old} para ${r.code} (outra pessoa usou ${old} ao mesmo tempo)`, changes: [] }].concat(r.history || []);
        renamed.push(`${old} → ${r.code}`);
      }
      used.set(r.code, r.id);
    });
    return { seq, renamed };
  }
  const maxSeq = reqs => Math.max(0, ...reqs.map(r => parseInt(String(r.code || '').replace(/\D/g, ''), 10) || 0));

  /* ----- Lê a pasta: só os arquivos que mudaram desde a última leitura ----- */
  async function readFolder() {
    const files = [];
    for await (const [name, h] of TEAM.h.entries()) {
      if (h.kind !== 'file' || !ARQ.test(name) || name === TEAM.meta.arquivo) continue;
      try {
        const f = await h.getFile(), c = TEAM.cache.get(name);
        // (cópia a cada leitura: os itens escolhidos viram os dados da tela e não podem mudar o que foi lido)
        if (c && c.t === f.lastModified) { if (c.d) files.push(Object.assign({ name }, JSON.parse(J(c.d)))); continue; }
        const txt = await f.text();
        // Vazio ou ilegível: o OneDrive pode estar no meio do download. Fica de fora desta vez (não apaga nada).
        let d = null;
        try { d = txt.trim() ? parse(txt) : null; } catch (e) { d = null; }
        if (d || !txt.trim()) TEAM.cache.set(name, { t: f.lastModified, d });
        if (d) files.push(Object.assign({ name }, JSON.parse(J(d))));
      } catch (e) { /* arquivo sendo trocado pelo OneDrive: tenta na próxima */ }
    }
    return files.sort((a, b) => a.name.localeCompare(b.name));
  }

  /* ----- Mescla meus dados com os arquivos dos colegas ----- */
  function merge(files) {
    const m = TEAM.meta, S = Store.state, conf = [], winAt = new Map();
    // Marcas de apagado: vale a mais recente de todas
    files.forEach(f => Object.entries(f.apagados).forEach(([k, at]) => { if (+at > (m.apagados[k] || 0)) m.apagados[k] = +at; }));
    const out = {};
    KINDS.forEach(([k, list]) => {
      const cand = new Map(); // id → [{ x, at, mine }]
      const add = (x, at, mine) => { if (!cand.has(x.id)) cand.set(x.id, []); cand.get(x.id).push({ x, at, mine }); };
      S[list].forEach(x => add(x, (m.rev[k + ':' + x.id] || { at: 0 }).at, true));
      files.forEach(f => (f[list] || []).forEach(x => {
        const r = f.rev[k + ':' + x.id];
        add(x, r !== undefined ? +r : f.pessoa ? 0 : itemTime(x), false);
      }));
      const order = [];
      cand.forEach((cs, id) => {
        // A mais recente ganha; no empate, a minha (é a mesma alteração, ou ninguém sabe dizer qual é mais nova)
        cs.sort((a, b) => b.at - a.at || (b.mine - a.mine));
        const w = cs[0], key = k + ':' + id;
        if ((m.apagados[key] || -Infinity) >= w.at) return; // apagado depois da última alteração
        let x = w.x;
        if (k === 'r') {
          // Outras versões do mesmo requisito: o histórico delas não se perde. Se eu e um colega mudamos desde
          // a última sincronização, avisa (fica a mais recente).
          const wj = J(w.x), outras = cs.filter(c => c !== w && J(c.x) !== wj);
          outras.forEach(c => { x = unionHistory(x, c.x); });
          const minha = cs.find(c => c.mine);
          if (minha && minha.at > m.ultima && outras.length && cs.some(c => !c.mine && c.at > m.ultima && J(c.x) !== J(minha.x))) conf.push(x.code ? `${x.code} ${x.name}` : x.name);
        }
        order.push(x); winAt.set(key, x === w.x ? w.at : nowMs());
      });
      // Requisitos e projetos na ordem em que foram criados: a mesma em todos os computadores
      if (k === 'r' || k === 'p') order.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      out[list] = order;
    });
    // Ordem das listas da configuração: vale a mais recente
    ORDERED.forEach(list => {
      let best = m.ordem[list] ? { at: m.ordem[list].at, ids: S[list].map(x => x.id) } : { at: -Infinity, ids: [] };
      files.forEach(f => { const o = f.ordem[list]; if (o !== undefined && +o > best.at) best = { at: +o, ids: (f[list] || []).map(x => x.id) }; });
      const pos = new Map(best.ids.map((id, i) => [id, i]));
      out[list].sort((a, b) => (pos.has(a.id) ? pos.get(a.id) : 1e6) - (pos.has(b.id) ? pos.get(b.id) : 1e6));
      out[list + '__at'] = best.at;
    });
    // Arquivos antigos sem jornadas: nenhuma jornada some por isso (a lista vem dos outros arquivos ou daqui)
    const theirIds = new Set(files.flatMap(f => f.requirements.map(r => r.id)));
    const fx = fixCodes(out.requirements, theirIds, Math.max(S.seq, ...files.map(f => f.seq), ...files.map(f => maxSeq(f.requirements))));
    return { out, winAt, conf, renamed: fx.renamed, seq: Math.max(fx.seq, maxSeq(out.requirements)) };
  }

  function payload() {
    const S = Store.state, m = TEAM.meta, rev = {}, ordem = {};
    Object.entries(m.rev).forEach(([k, v]) => { rev[k] = v.at; });
    ORDERED.forEach(l => { if (m.ordem[l]) ordem[l] = m.ordem[l].at; });
    return {
      app: APP_ID, tipo: 'pessoa', formato: Store.FORMATO_ATUAL, dono: Store.author || '', dispositivo: device(),
      seq: S.seq, sections: S.sections, ramos: S.ramos, blocos: S.blocos, requirements: S.requirements, projects: S.projects,
      rev, ordem, apagados: m.apagados,
    };
  }

  /* ----- Sincronização ----- */
  async function sync() {
    if (!TEAM.h) return;
    if (TEAM.busy) { TEAM.again = true; return; }
    TEAM.busy = true; emit('status');
    let pulled = false;
    try {
      const m = TEAM.meta;
      if (!m.arquivo) m.arquivo = `gap-analysis-equipe--${slug(Store.author)}-${device()}.json`;
      stampLocal();
      const files = await readFolder();
      const S = Store.state;
      const { out, winAt, conf, renamed, seq } = merge(files);
      const before = J([S.requirements, S.projects, S.ramos, S.blocos, S.sections, S.seq]);
      if (J([out.requirements, out.projects, out.ramos, out.blocos, out.sections, seq]) !== before) {
        TEAM.applying = true;
        Store.replaceData({ version: 1, formato: Store.FORMATO_ATUAL, seq, sections: out.sections, ramos: out.ramos, blocos: out.blocos, requirements: out.requirements, projects: out.projects }, 'remote');
        TEAM.applying = false;
        // A versão que veio de um colega guarda a hora dele (não fica "mais nova" só por ter chegado aqui)
        const N = Store.state;
        KINDS.forEach(([k, list]) => N[list].forEach(x => { const key = k + ':' + x.id; m.rev[key] = { h: J(x), at: winAt.has(key) ? winAt.get(key) : nowMs() }; }));
        Object.keys(m.rev).forEach(key => { const [k, ...rest] = key.split(':'), list = KINDS.find(z => z[0] === k)[1]; if (!N[list].some(x => x.id === rest.join(':'))) delete m.rev[key]; });
        ORDERED.forEach(list => { m.ordem[list] = { h: J(N[list].map(x => x.id)), at: out[list + '__at'] }; });
        stampLocal(); // o que a normalização ajustou entra como alteração daqui
        pulled = true;
      }
      // Grava o meu arquivo só se algo meu mudou
      const p = payload(), txt = J(p);
      if (txt !== m.gravado && TEAM.ok) {
        const fh = await TEAM.h.getFileHandle(m.arquivo, { create: true });
        const w = await fh.createWritable();
        await w.write(JSON.stringify(Object.assign({ salvoEm: new Date().toISOString() }, p), null, 1));
        await w.close();
        m.gravado = txt;
      }
      m.ultima = nowMs();
      saveMeta();
      TEAM.err = '';
      TEAM.at = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      if (conf.length) emit('conflict', conf);
      if (renamed.length) emit('renamed', renamed);
      if (pulled) emit('pulled');
    } catch (e) {
      TEAM.applying = false;
      TEAM.err = e.name === 'NotAllowedError' ? 'sem permissão na pasta' : e.name === 'NotFoundError' ? 'pasta não encontrada' : e.message;
    }
    TEAM.busy = false;
    emit('status');
    if (TEAM.again) { TEAM.again = false; sync(); }
  }

  async function canWrite(h) {
    try { if (await h.queryPermission({ mode: 'readwrite' }) === 'granted') return true; } catch (e) { /* segue */ }
    try { return await h.requestPermission({ mode: 'readwrite' }) === 'granted'; } catch (e) { return false; }
  }

  /** A pasta já tem dados do Gap Analysis? (para saber se faz sentido levar os dados deste computador) */
  async function folderHasData(dir) {
    for await (const [name, h] of dir.entries()) if (h.kind === 'file' && ARQ.test(name)) return true;
    return false;
  }

  /** Liga a uma pasta já escolhida. copy=true: se a pasta ainda não tem dados, leva os dados deste computador. */
  async function useFolder(dir, { copy = false } = {}) {
    const ok = await canWrite(dir);
    const vazia = !(await folderHasData(dir));
    if (!TEAM.name) {
      // Os dados pessoais ficam guardados à parte e voltam ao desconectar
      Store.useTeamStorage(true, copy && vazia ? JSON.parse(Store.exportData()) : { requirements: [], projects: [], seq: 0 });
      TEAM.meta = emptyMeta();
    } else {
      // Já estava na equipe (pela forma antiga, ou outra pasta): os dados daqui entram com a data de cada item
      const arquivo = TEAM.meta && TEAM.meta.arquivo;
      TEAM.meta = emptyMeta();
      if (TEAM.antigo === false && arquivo) TEAM.meta.arquivo = arquivo;
    }
    TEAM.cache = new Map();
    Object.assign(TEAM, { h: dir, ok, err: '', antigo: false });
    TEAM.name = dir.name || 'pasta da equipe';
    try { localStorage.setItem(Store.TEAM_NAME_KEY, TEAM.name); localStorage.removeItem(OLD_BASE_KEY); } catch (e) { /* ignora */ }
    saveMeta();
    try { await idb('readwrite', s => s.put(dir, 'team')); } catch (e) { /* sem isso, pede a pasta de novo na próxima vez */ }
    await sync();
    emit('pulled');
    return ok;
  }

  async function connect(copy) {
    if (!supported()) throw Error('Este navegador não permite usar a pasta da equipe. Abra no Edge ou no Chrome.');
    let dir;
    try { dir = await showDirectoryPicker({ id: 'gap-analysis-equipe', mode: 'readwrite' }); }
    catch (e) { return null; } // fechou a janela sem escolher
    return useFolder(dir, { copy });
  }

  async function reconnect() {
    if (!TEAM.h) return 'pick';
    if (!TEAM.ok) TEAM.ok = await canWrite(TEAM.h);
    if (!TEAM.ok) { emit('status'); return 'denied'; }
    TEAM.cache = new Map();
    await sync();
    return 'ok';
  }

  async function disconnect() {
    clearTimeout(TEAM.t);
    if (TEAM.ok && TEAM.h) await sync();
    try { [Store.TEAM_NAME_KEY, META_KEY, OLD_BASE_KEY, 'gap-analysis:team-cache'].forEach(k => localStorage.removeItem(k)); } catch (e) { /* nada a limpar */ }
    try { await idb('readwrite', s => s.delete('team')); } catch (e) { /* nada a limpar */ }
    Object.assign(TEAM, { h: null, ok: false, err: '', at: '', name: null, antigo: false, meta: emptyMeta(), cache: new Map() });
    Store.useTeamStorage(false);
    emit('status'); emit('pulled');
  }

  async function init() {
    TEAM.meta = loadMeta();
    emit('status');
    if (!TEAM.name) return;
    try { TEAM.h = await idb('readonly', s => s.get('team')); } catch (e) { TEAM.h = null; }
    if (TEAM.h && TEAM.h.kind !== 'directory') {
      // Conectado pela forma antiga (um arquivo para todos): precisa escolher a pasta uma vez. Os dados daqui não se perdem.
      TEAM.h = null; TEAM.antigo = true;
    }
    if (TEAM.h) { try { TEAM.ok = await TEAM.h.queryPermission({ mode: 'readwrite' }) === 'granted'; } catch (e) { TEAM.ok = false; } }
    emit('status');
    if (TEAM.ok) sync();
  }
  TEAM.meta = loadMeta();

  // Cada alteração feita aqui vai para o arquivo logo em seguida
  Store.subscribe(source => {
    if (source !== 'local' || !TEAM.h || TEAM.applying) return;
    clearTimeout(TEAM.t);
    TEAM.t = setTimeout(sync, 800);
  });
  // Busca o que os colegas mudaram ao voltar para a aba e a cada 15 segundos
  window.addEventListener('focus', () => { if (TEAM.ok) sync(); });
  setInterval(() => { if (TEAM.ok && !document.hidden) sync(); }, 15000);

  window.Team = {
    get connected() { return !!TEAM.name; },
    get status() { return { name: TEAM.name, ok: TEAM.ok, busy: TEAM.busy, err: TEAM.err, at: TEAM.at, hasHandle: !!TEAM.h, antigo: TEAM.antigo, arquivo: TEAM.meta && TEAM.meta.arquivo }; },
    supported, connect, useFolder, reconnect, disconnect, sync, init,
    on: fn => (listeners.add(fn), () => listeners.delete(fn)),
  };
})();
