/* ==========================================================================
   Arquivo da equipe — mesmo mecanismo do Roadmap de projetos
   --------------------------------------------------------------------------
   Todos usam o mesmo .json, guardado numa pasta do SharePoint e sincronizada
   no computador de cada um pelo OneDrive. O navegador (Edge/Chrome) lê e grava
   nesse arquivo pela File System Access API; o OneDrive leva para os colegas.

   Sincroniza: ~1 s depois de cada alteração, a cada 15 s e ao voltar para a aba.
   Mescla item a item (cada requisito e cada projeto) usando a "base" — como o
   arquivo estava na última sincronização:
     - quem mudou desde a base prevalece;
     - se os dois mudaram o mesmo item, fica a minha versão (aviso na tela) e o
       histórico das duas versões é preservado;
     - itens apagados por um e não mexidos pelo outro somem para todos.
   Nunca grava por cima de um arquivo que não conseguiu ler.
   ========================================================================== */
(function () {
  'use strict';

  const APP_ID = 'gap-analysis';
  const BASE_KEY = 'gap-analysis:team-base';
  const TYPES = [{ description: 'Arquivo da equipe (Gap Analysis)', accept: { 'application/json': ['.json'] } }];

  const TEAM = {
    h: null, ok: false, seen: -1, base: new Map(), busy: false, again: false,
    err: '', at: '', t: 0, name: null, applying: false,
  };
  try { TEAM.name = localStorage.getItem(Store.TEAM_NAME_KEY); } catch (e) { TEAM.name = null; }

  const supported = () => typeof window.showOpenFilePicker === 'function';
  const listeners = new Set();
  const emit = (type, detail) => listeners.forEach(fn => fn(type, detail));

  /* ----- IndexedDB: guarda o "atalho" para o arquivo entre sessões ----- */
  const idb = (mode, fn) => new Promise((res, rej) => {
    const r = indexedDB.open(APP_ID, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onerror = () => rej(r.error);
    r.onsuccess = () => {
      try { const tx = r.result.transaction('kv', mode), q = fn(tx.objectStore('kv')); tx.oncomplete = () => res(q.result); tx.onerror = () => rej(tx.error); }
      catch (e) { rej(e); }
    };
  });

  /* ----- Leitura segura do arquivo ----- */
  // Vazio só vale para arquivo novo; depois da 1ª sincronização é o OneDrive no meio do download.
  function parse(txt, synced) {
    if (!txt.trim() && synced) throw Error('o arquivo veio vazio (o OneDrive pode estar baixando); nada foi alterado');
    const d = txt.trim() ? JSON.parse(txt) : {};
    if (txt.trim() && d.app && d.app !== APP_ID) throw Error('esse arquivo é de outro programa');
    const okReq = r => r && typeof r.id === 'string' && typeof r.name === 'string' && Array.isArray(r.sections);
    const okProj = p => p && typeof p.id === 'string' && typeof p.name === 'string';
    const okRamo = x => x && typeof x.id === 'string' && typeof x.name === 'string';
    return {
      seq: +d.seq || 0,
      ramos: (Array.isArray(d.ramos) ? d.ramos : []).filter(okRamo),
      blocos: (Array.isArray(d.blocos) ? d.blocos : []).filter(okRamo),
      // Jornadas: arquivos gravados até a v1.4 não traziam a lista (null = o arquivo não diz nada sobre elas)
      sections: Array.isArray(d.sections) ? d.sections.filter(okRamo) : null,
      requirements: (Array.isArray(d.requirements) ? d.requirements : []).filter(okReq),
      projects: (Array.isArray(d.projects) ? d.projects : []).filter(okProj).map(p => Object.assign({ allocations: [] }, p)),
    };
  }

  /* ----- Mescla ----- */
  const J = x => JSON.stringify(x);
  const toMap = list => new Map(list.map(x => [x.id, J(x)]));
  const differs = (list, m) => list.length !== m.size || list.some(x => J(x) !== m.get(x.id));

  // Em conflito num requisito, fica o meu, mas o histórico do colega não se perde
  function unionHistory(mine, theirs) {
    if (!Array.isArray(mine.history) || !Array.isArray(theirs.history)) return mine;
    const seen = new Set(mine.history.map(h => h.id));
    const extra = theirs.history.filter(h => !seen.has(h.id));
    if (!extra.length) return mine;
    return Object.assign({}, mine, { history: mine.history.concat(extra).sort((a, b) => String(b.at).localeCompare(String(a.at))) });
  }

  function mergeList(mine, theirs, base, conflicts) {
    const m = new Map(mine.map(x => [x.id, x])), out = [];
    for (const t of theirs) {
      const x = m.get(t.id), b = base.get(t.id), tj = J(t);
      if (x) {
        const changed = J(x) !== b;
        if (changed && b !== undefined && tj !== b) { conflicts.push(x.code ? `${x.code} ${x.name}` : x.name); out.push(unionHistory(x, t)); }
        else out.push(changed ? x : t);
        m.delete(t.id);
      } else if (b === undefined || tj !== b) out.push(t); // novo de outra pessoa, ou apaguei mas alguém mexeu depois
    }
    for (const x of m.values()) if (J(x) !== base.get(x.id)) out.push(x); // novo meu, ou alguém apagou e eu mexi
    return out;
  }

  // Duas pessoas criaram REQ-016 ao mesmo tempo: o meu (ainda não está no arquivo) ganha o próximo número
  function fixCodes(reqs, theirIds, seq) {
    const used = new Map();
    reqs.filter(r => theirIds.has(r.id)).forEach(r => used.set(r.code, r.id));
    const renamed = [];
    reqs.forEach(r => {
      if (theirIds.has(r.id)) return;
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

  /* ----- Sincronização ----- */
  // Listas ordenadas da configuração (a ordem também é sincronizada): chave da ordem guardada na base
  const ORDERED = [['ramos', '__ordemRamos'], ['blocos', '__ordemBlocos'], ['sections', '__ordemJornadas']];

  async function sync() {
    if (!TEAM.h) return;
    if (TEAM.busy) { TEAM.again = true; return; }
    TEAM.busy = true; emit('status');
    try {
      const f = await TEAM.h.getFile();
      let disk = TEAM.base, pulled = false;
      const S = Store.state;
      let reqs = S.requirements, projs = S.projects, seq = S.seq;
      const lists = { ramos: S.ramos, blocos: S.blocos, sections: S.sections };
      if (f.lastModified !== TEAM.seen) {
        const d = parse(await f.text(), TEAM.base.size > 0), conf = [];
        // Arquivo sem a lista de jornadas (gravado até a v1.4): vale a deste computador, nada é apagado
        if (!d.sections) d.sections = S.sections.map(x => Object.assign({}, x));
        const before = J([S.requirements, S.projects, S.ramos, S.blocos, S.sections]);
        reqs = mergeList(S.requirements, d.requirements, TEAM.base, conf);
        projs = mergeList(S.projects, d.projects, TEAM.base, conf);
        // Ramos, blocos e jornadas: a ordem segue a do arquivo; os novos daqui vão para o fim
        ORDERED.forEach(([k, key]) => {
          const merged = mergeList(S[k], d[k], TEAM.base, conf);
          // Se só eu mudei a ordem desde a última sincronização, vale a minha; senão, a do arquivo
          const baseOrder = TEAM.base.get(key), fileOrder = J(d[k].map(x => x.id)), myOrder = J(S[k].map(x => x.id));
          const keepMine = baseOrder !== undefined && fileOrder === baseOrder && myOrder !== baseOrder;
          const pos = new Map((keepMine ? S[k] : d[k]).map((x, i) => [x.id, i]));
          lists[k] = merged.sort((a, b) => (pos.has(a.id) ? pos.get(a.id) : 1e6) - (pos.has(b.id) ? pos.get(b.id) : 1e6));
        });
        const fx = fixCodes(reqs, new Set(d.requirements.map(r => r.id)), Math.max(seq, d.seq, maxSeq(d.requirements)));
        seq = Math.max(fx.seq, maxSeq(reqs));
        disk = toMap(d.requirements.concat(d.projects, d.ramos, d.blocos, d.sections));
        ORDERED.forEach(([k, key]) => disk.set(key, J(d[k].map(x => x.id))));
        TEAM.seen = f.lastModified;
        pulled = J([reqs, projs, lists.ramos, lists.blocos, lists.sections]) !== before;
        if (pulled || seq !== S.seq) { TEAM.applying = true; Store.replaceData({ version: 1, formato: Store.FORMATO_ATUAL, seq, sections: lists.sections, ramos: lists.ramos, blocos: lists.blocos, requirements: reqs, projects: projs }, 'remote'); TEAM.applying = false; }
        if (conf.length) emit('conflict', conf);
        if (fx.renamed.length) emit('renamed', fx.renamed);
      }
      const N = Store.state;
      const all = N.requirements.concat(N.projects, N.ramos, N.blocos, N.sections);
      // Só grava se houver algo meu que o arquivo ainda não tem — senão os computadores ficariam regravando um depois do outro
      const diskItens = new Map(disk);
      let ordemMudou = false;
      ORDERED.forEach(([k, key]) => {
        const noArquivo = diskItens.get(key); diskItens.delete(key);
        const minha = J(N[k].map(x => x.id));
        if (noArquivo !== undefined ? noArquivo !== minha : N[k].length > 0) ordemMudou = true;
      });
      if ((differs(all, diskItens) || ordemMudou) && TEAM.ok) {
        const w = await TEAM.h.createWritable();
        await w.write(JSON.stringify({
          app: APP_ID, versao: 1, formato: Store.FORMATO_ATUAL, salvoEm: new Date().toISOString(), salvoPor: Store.author || undefined,
          seq: N.seq, sections: N.sections, ramos: N.ramos, blocos: N.blocos, requirements: N.requirements, projects: N.projects,
        }, null, 1));
        await w.close();
        TEAM.seen = (await TEAM.h.getFile()).lastModified;
        disk = toMap(all);
        ORDERED.forEach(([k, key]) => disk.set(key, J(N[k].map(x => x.id))));
      }
      TEAM.base = disk;
      TEAM.err = '';
      TEAM.at = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      try { localStorage.setItem(BASE_KEY, J([...TEAM.base])); } catch (e) { /* o arquivo é a cópia principal */ }
      if (pulled) emit('pulled');
    } catch (e) {
      TEAM.applying = false;
      TEAM.err = e.name === 'NotAllowedError' ? 'sem permissão no arquivo' : e.name === 'NotFoundError' ? 'arquivo não encontrado' : e instanceof SyntaxError ? 'o arquivo não é um JSON válido; nada foi alterado' : e.message;
    }
    TEAM.busy = false;
    emit('status');
    if (TEAM.again) { TEAM.again = false; sync(); }
  }

  async function canWrite(h) {
    try { if (await h.queryPermission({ mode: 'readwrite' }) === 'granted') return true; } catch (e) { /* segue */ }
    try { return await h.requestPermission({ mode: 'readwrite' }) === 'granted'; } catch (e) { return false; }
  }

  /** Liga a um arquivo já escolhido. novo=true: arquivo recém-criado; copy=true: leva os dados deste computador. */
  /** picked=true: o arquivo veio da janela de escolha (pode ser outro, diferente do da última sincronização). */
  async function useHandle(h, { novo = false, copy = false, picked = false } = {}) {
    parse(await (await h.getFile()).text()); // valida antes de qualquer gravação
    const ok = await canWrite(h);
    const first = !TEAM.name;
    if (first) {
      // Os dados pessoais ficam guardados à parte e voltam ao desconectar
      Store.useTeamStorage(true, copy && novo ? JSON.parse(Store.exportData()) : { requirements: [], projects: [], seq: 0 });
      TEAM.base = new Map();
    } else if (picked) {
      // A base era do arquivo anterior: com outro arquivo, ela faria a mescla achar que meus itens foram apagados.
      // Sem base, nada local é descartado (no pior caso, algo apagado por um colega volta).
      TEAM.base = new Map();
      try { localStorage.removeItem(BASE_KEY); } catch (e) { /* ignora */ }
    }
    Object.assign(TEAM, { h, ok, seen: -1, err: '' });
    TEAM.name = h.name || 'arquivo-da-equipe.json';
    try { localStorage.setItem(Store.TEAM_NAME_KEY, TEAM.name); } catch (e) { /* ignora */ }
    try { await idb('readwrite', s => s.put(h, 'team')); } catch (e) { /* sem isso, pede o arquivo de novo na próxima vez */ }
    await sync();
    emit('pulled');
    return ok;
  }

  async function connect(novo, copy) {
    if (!supported()) throw Error('Este navegador não permite usar o arquivo da equipe. Abra no Edge ou no Chrome.');
    let h;
    try {
      h = novo ? await showSaveFilePicker({ suggestedName: 'gap-analysis-equipe.json', types: TYPES })
        : (await showOpenFilePicker({ types: TYPES }))[0];
    } catch (e) { return null; } // fechou a janela sem escolher
    return useHandle(h, { novo, copy, picked: true });
  }

  async function reconnect() {
    if (!TEAM.h) return 'pick';
    if (!TEAM.ok) TEAM.ok = await canWrite(TEAM.h);
    if (!TEAM.ok) { emit('status'); return 'denied'; }
    TEAM.seen = -1;
    await sync();
    return 'ok';
  }

  async function disconnect() {
    clearTimeout(TEAM.t);
    if (TEAM.ok && TEAM.h) await sync();
    try { [Store.TEAM_NAME_KEY, BASE_KEY, 'gap-analysis:team-cache'].forEach(k => localStorage.removeItem(k)); } catch (e) { /* nada a limpar */ }
    try { await idb('readwrite', s => s.delete('team')); } catch (e) { /* nada a limpar */ }
    Object.assign(TEAM, { h: null, ok: false, seen: -1, base: new Map(), err: '', at: '', name: null });
    Store.useTeamStorage(false);
    emit('status'); emit('pulled');
  }

  async function init() {
    emit('status');
    if (!TEAM.name) return;
    try { TEAM.base = new Map(JSON.parse(localStorage.getItem(BASE_KEY) || '[]')); } catch (e) { TEAM.base = new Map(); }
    try { TEAM.h = await idb('readonly', s => s.get('team')); } catch (e) { TEAM.h = null; }
    if (TEAM.h) { try { TEAM.ok = await TEAM.h.queryPermission({ mode: 'readwrite' }) === 'granted'; } catch (e) { TEAM.ok = false; } }
    emit('status');
    if (TEAM.ok) sync();
  }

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
    get status() { return { name: TEAM.name, ok: TEAM.ok, busy: TEAM.busy, err: TEAM.err, at: TEAM.at, hasHandle: !!TEAM.h }; },
    supported, connect, useHandle, reconnect, disconnect, sync, init,
    on: fn => (listeners.add(fn), () => listeners.delete(fn)),
  };
})();
