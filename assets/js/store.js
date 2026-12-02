/* ==========================================================================
   Store — persistência local (localStorage) e regras de domínio
   ========================================================================== */
(function () {
  'use strict';

  // Dados pessoais e dados da equipe ficam em chaves separadas: ao desconectar do
  // arquivo da equipe, a pessoa volta exatamente para o que tinha neste computador.
  const PERSONAL_KEY = 'gap-analysis:v1';
  const TEAM_CACHE_KEY = 'gap-analysis:team-cache';
  const TEAM_NAME_KEY = 'gap-analysis:team-name';
  const AUTHOR_KEY = 'gap-analysis:author';
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  let STORAGE_KEY = lsGet(TEAM_NAME_KEY) ? TEAM_CACHE_KEY : PERSONAL_KEY;
  let author = lsGet(AUTHOR_KEY) || '';

  const SECTIONS = [
    { id: 'cotacao',   name: 'Cotação',   color: '#0B6FB0' },
    { id: 'proposta',  name: 'Proposta',  color: '#6D4BC4' },
    { id: 'apolice',   name: 'Apólice',   color: '#006729' },
    { id: 'endosso',   name: 'Endosso',   color: '#D99100' },
    { id: 'renovacao', name: 'Renovação', color: '#0083A9' },
    { id: 'impressao', name: 'Impressão', color: '#D6336C' },
    { id: 'outros',    name: 'Outros',    color: '#5B6E7A' },
  ];
  const SECTION_MAP = Object.fromEntries(SECTIONS.map(s => [s.id, s]));
  const sectionOrder = ids => SECTIONS.map(s => s.id).filter(id => ids.includes(id));

  const now = () => new Date().toISOString();
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36));

  let state = load();
  const listeners = new Set();

  function empty() { return { version: 1, seq: 0, requirements: [], projects: [] }; }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return empty();
      const data = JSON.parse(raw);
      return normalize(data);
    } catch (e) {
      console.error('Falha ao carregar dados', e);
      return empty();
    }
  }

  function normalize(data) {
    const s = Object.assign(empty(), data || {});
    s.requirements = Array.isArray(s.requirements) ? s.requirements : [];
    s.projects = Array.isArray(s.projects) ? s.projects : [];
    s.requirements.forEach(r => { r.sections = sectionOrder(r.sections || []); r.history = r.history || []; });
    s.projects.forEach(p => { p.allocations = p.allocations || []; });
    s.seq = Math.max(s.seq || 0, ...s.requirements.map(r => parseInt(String(r.code || '').replace(/\D/g, ''), 10) || 0));
    return s;
  }

  /** source: 'local' (alteração feita aqui), 'remote' (veio do arquivo da equipe) ou 'switch' (troca de modo). */
  function persist(source = 'local') {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { console.error(e); window.UI && UI.toast('Não foi possível salvar no navegador (armazenamento cheio?)', 'error'); }
    listeners.forEach(fn => fn(source));
  }

  /** Substitui os dados (usado pela sincronização da equipe). Não dispara nova gravação no arquivo. */
  function replaceData(data, source = 'remote') { state = normalize(data); persist(source); }

  /** Troca entre dados pessoais e dados da equipe. */
  function useTeamStorage(on, data) {
    STORAGE_KEY = on ? TEAM_CACHE_KEY : PERSONAL_KEY;
    state = data ? normalize(data) : load();
    persist('switch');
  }

  function setAuthor(name) {
    author = String(name || '').trim().slice(0, 60);
    try { author ? localStorage.setItem(AUTHOR_KEY, author) : localStorage.removeItem(AUTHOR_KEY); } catch (e) { /* ignora */ }
  }

  /* ----- Consultas ----- */
  const getReq = id => state.requirements.find(r => r.id === id);
  const getProject = id => state.projects.find(p => p.id === id);

  function projectsOfReq(reqId) {
    return state.projects
      .map(p => ({ project: p, alloc: p.allocations.find(a => a.reqId === reqId) }))
      .filter(x => x.alloc);
  }

  function allocOf(project, reqId) { return project.allocations.find(a => a.reqId === reqId); }

  /** Cobertura do projeto: por requisito e por par (requisito × seção). */
  function coverage(project) {
    const reqs = state.requirements;
    const bySection = SECTIONS.map(sec => {
      const lib = reqs.filter(r => r.sections.includes(sec.id));
      const done = lib.filter(r => { const a = allocOf(project, r.id); return a && a.sections.includes(sec.id); });
      return { section: sec, total: lib.length, done: done.length, pct: lib.length ? done.length / lib.length : 0 };
    });
    const allocatedIds = new Set(project.allocations.map(a => a.reqId));
    const allocated = reqs.filter(r => allocatedIds.has(r.id)).length;
    const pairsTotal = bySection.reduce((n, s) => n + s.total, 0);
    const pairsDone = bySection.reduce((n, s) => n + s.done, 0);
    return {
      total: reqs.length, allocated, missing: reqs.length - allocated,
      pct: reqs.length ? allocated / reqs.length : 0,
      pairsTotal, pairsDone, pairsPct: pairsTotal ? pairsDone / pairsTotal : 0,
      bySection,
    };
  }

  /** Compara dois projetos. `sectionId` opcional restringe a análise a uma seção. */
  function compare(projA, projB, sectionId) {
    const inProj = (p, r) => {
      const a = allocOf(p, r.id);
      if (!a) return null;
      if (sectionId) return a.sections.includes(sectionId) ? a : null;
      return a;
    };
    const lib = state.requirements.filter(r => !sectionId || r.sections.includes(sectionId));
    const res = { both: [], onlyA: [], onlyB: [], none: [], lib: lib.length };
    lib.forEach(r => {
      const a = inProj(projA, r), b = inProj(projB, r);
      const item = { req: r, a, b };
      if (a && b) {
        item.divergent = !sectionId && (a.sections.join() !== b.sections.join());
        res.both.push(item);
      } else if (a) res.onlyA.push(item);
      else if (b) res.onlyB.push(item);
      else res.none.push(item);
    });
    return res;
  }

  /* ----- Histórico ----- */
  function pushHistory(req, entry) {
    req.history.unshift(Object.assign({ id: uid(), at: now() }, author ? { by: author } : {}, entry));
  }

  /* ----- Regra de nome único por tipo -----
     Dois requisitos não podem ter o mesmo nome se compartilham alguma seção (tipo).
     A comparação ignora maiúsculas/minúsculas, acentos e espaços extras: precisa
     haver ao menos uma letra (ou número/símbolo) de diferença. */
  const nameKey = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  function findNameConflict(name, sections, excludeId) {
    const key = nameKey(name);
    if (!key) return null;
    for (const r of state.requirements) {
      if (r.id === excludeId || nameKey(r.name) !== key) continue;
      const shared = r.sections.filter(s => sections.includes(s));
      if (shared.length) return { req: r, shared };
    }
    return null;
  }
  const sameNameOtherTypes = (name, excludeId) => state.requirements.filter(r => r.id !== excludeId && nameKey(r.name) === nameKey(name));

  /* ----- Requisitos ----- */
  function createRequirement({ name, sections, description }) {
    if (findNameConflict(name, sections)) throw new Error('Já existe um requisito com esse nome no mesmo tipo.');
    state.seq += 1;
    const r = {
      id: uid(),
      code: 'REQ-' + String(state.seq).padStart(3, '0'),
      name: name.trim(),
      sections: sectionOrder(sections),
      description: description || '',
      createdAt: now(),
      updatedAt: now(),
      history: [],
    };
    pushHistory(r, { type: 'create', summary: 'Requisito criado', changes: [] });
    state.requirements.push(r);
    persist();
    return r;
  }

  function updateRequirement(id, { name, sections, description }) {
    const r = getReq(id);
    if (!r) return null;
    const changes = [];
    const nextSections = sectionOrder(sections);
    if (findNameConflict(name, nextSections, id)) throw new Error('Já existe um requisito com esse nome no mesmo tipo.');
    if (name.trim() !== r.name) changes.push({ field: 'name', label: 'Nome', from: r.name, to: name.trim() });
    if (nextSections.join() !== r.sections.join()) changes.push({ field: 'sections', label: 'Tipo / Seções', from: r.sections.slice(), to: nextSections });
    if ((description || '') !== (r.description || '')) changes.push({ field: 'description', label: 'Descrição', from: r.description || '', to: description || '' });
    if (!changes.length) return { req: r, changed: false };

    r.name = name.trim();
    r.description = description || '';
    const removed = r.sections.filter(s => !nextSections.includes(s));
    r.sections = nextSections;
    r.updatedAt = now();
    pushHistory(r, { type: 'edit', summary: 'Requisito alterado', changes });

    // Remove das alocações seções que o requisito deixou de ter
    let affected = [];
    if (removed.length) {
      state.projects.forEach(p => {
        const a = allocOf(p, r.id);
        if (!a) return;
        const before = a.sections.length;
        a.sections = a.sections.filter(s => !removed.includes(s));
        if (a.sections.length !== before) {
          affected.push(p.name);
          p.updatedAt = now();
          if (!a.sections.length) p.allocations = p.allocations.filter(x => x !== a);
        }
      });
    }
    persist();
    return { req: r, changed: true, affected };
  }

  function deleteRequirement(id) {
    state.requirements = state.requirements.filter(r => r.id !== id);
    state.projects.forEach(p => { p.allocations = p.allocations.filter(a => a.reqId !== id); });
    persist();
  }

  function duplicateRequirement(id) {
    const r = getReq(id);
    if (!r) return null;
    return createRequirement({ name: r.name + ' (cópia)', sections: r.sections, description: r.description });
  }

  /* ----- Projetos ----- */
  function createProject({ name, description }) {
    const p = { id: uid(), name: name.trim(), description: (description || '').trim(), createdAt: now(), updatedAt: now(), allocations: [] };
    state.projects.push(p);
    persist();
    return p;
  }

  function updateProject(id, { name, description }) {
    const p = getProject(id);
    if (!p) return null;
    const oldName = p.name;
    p.name = name.trim();
    p.description = (description || '').trim();
    p.updatedAt = now();
    persist();
    return { project: p, renamed: oldName !== p.name };
  }

  function duplicateProject(id) {
    const src = getProject(id);
    if (!src) return null;
    const p = createProject({ name: src.name + ' (cópia)', description: src.description });
    p.allocations = src.allocations.map(a => ({ reqId: a.reqId, sections: a.sections.slice(), at: now() }));
    p.allocations.forEach(a => { const r = getReq(a.reqId); r && pushHistory(r, { type: 'alloc', summary: `Alocado no projeto “${p.name}”`, project: p.name, sections: a.sections }); });
    persist();
    return p;
  }

  function deleteProject(id) {
    const p = getProject(id);
    if (!p) return;
    p.allocations.forEach(a => { const r = getReq(a.reqId); r && pushHistory(r, { type: 'alloc', summary: `Projeto “${p.name}” excluído — alocação removida`, project: p.name, sections: [] }); });
    state.projects = state.projects.filter(x => x.id !== id);
    persist();
  }

  /** Define as seções de um requisito no projeto. Lista vazia = desalocar. */
  function setAllocation(projectId, reqId, sections, { silent = false } = {}) {
    const p = getProject(projectId), r = getReq(reqId);
    if (!p || !r) return;
    const next = sectionOrder(sections.filter(s => r.sections.includes(s)));
    const cur = allocOf(p, reqId);
    const prev = cur ? cur.sections.slice() : [];
    if (prev.join() === next.join()) return;
    if (!next.length) {
      p.allocations = p.allocations.filter(a => a.reqId !== reqId);
      pushHistory(r, { type: 'alloc', summary: `Removido do projeto “${p.name}”`, project: p.name, sections: [] });
    } else if (cur) {
      cur.sections = next;
      pushHistory(r, { type: 'alloc', summary: `Seções alteradas no projeto “${p.name}”`, project: p.name, from: prev, sections: next });
    } else {
      p.allocations.push({ reqId, sections: next, at: now() });
      pushHistory(r, { type: 'alloc', summary: `Alocado no projeto “${p.name}”`, project: p.name, sections: next });
    }
    p.updatedAt = now();
    if (!silent) persist();
  }

  function bulkAllocate(projectId, reqIds, mode /* 'all' | sectionId */) {
    reqIds.forEach(id => {
      const r = getReq(id);
      if (!r) return;
      const p = getProject(projectId);
      const cur = allocOf(p, id);
      const curSecs = cur ? cur.sections : [];
      const add = mode === 'all' ? r.sections : r.sections.filter(s => s === mode);
      setAllocation(projectId, id, Array.from(new Set([...curSecs, ...add])), { silent: true });
    });
    persist();
  }

  /** Aplica várias alocações de uma vez: { reqId: [seções] } (lista vazia = sai do projeto). */
  function applyAllocations(projectId, map) {
    Object.entries(map).forEach(([rid, secs]) => setAllocation(projectId, rid, secs, { silent: true }));
    persist();
  }

  function bulkUnallocate(projectId, reqIds) {
    reqIds.forEach(id => setAllocation(projectId, id, [], { silent: true }));
    persist();
  }

  /* ----- Backup ----- */
  function exportData() { return JSON.stringify(state, null, 2); }
  function importData(json) {
    const data = JSON.parse(json);
    if (!data || !Array.isArray(data.requirements) || !Array.isArray(data.projects)) throw new Error('Arquivo inválido');
    state = normalize(data);
    persist();
  }
  function resetAll() { state = empty(); persist(); }

  /* ----- Dados de exemplo ----- */
  function seed() {
    const R = (name, sections, description) => createRequirement({ name, sections, description });
    const reqs = [
      R('Campo Nome do segurado', ['cotacao', 'proposta', 'apolice', 'impressao'],
        'Campo texto obrigatório para o nome completo do segurado.\n\nRegras:\n- Mínimo de 2 palavras\n- Máximo de 120 caracteres\n- Não aceitar caracteres especiais além de acentuação, apóstrofo e hífen\n- Deve ser exibido em caixa alta na impressão'),
      R('CPF / CNPJ do segurado', ['cotacao', 'proposta', 'apolice', 'impressao'],
        'Campo com máscara dinâmica para CPF (11 dígitos) ou CNPJ (14 dígitos).\n\nValidar dígitos verificadores. Bloquear documentos com todos os dígitos iguais.'),
      R('Data de início de vigência', ['cotacao', 'proposta', 'apolice', 'renovacao'],
        'Data de início da cobertura. Não pode ser retroativa a mais de 30 dias da data de emissão.\nPadrão: data atual.'),
      R('Cálculo de prêmio', ['cotacao', 'renovacao', 'endosso'],
        'O sistema deve calcular o prêmio líquido, IOF e prêmio total com base nas coberturas selecionadas e no fator de risco.'),
      R('Seleção de coberturas', ['cotacao', 'proposta', 'endosso'],
        'Listar coberturas básicas (obrigatórias) e adicionais (opcionais), com respectivos limites máximos de indenização (LMI).'),
      R('Forma de pagamento', ['proposta', 'endosso', 'renovacao'],
        'Opções: boleto, cartão de crédito e débito em conta. Parcelamento em até 10x sem juros.'),
      R('Assinatura eletrônica da proposta', ['proposta'],
        'Envio da proposta para assinatura eletrônica com validade jurídica. Registrar IP, data/hora e hash do documento.'),
      R('Número da apólice', ['apolice', 'endosso', 'renovacao', 'impressao'],
        'Identificador único gerado na emissão. Formato: RAMO + SUCURSAL + SEQUENCIAL (ex.: 0118.0001.0000123).'),
      R('Endosso de alteração cadastral', ['endosso'],
        'Permitir alteração de dados cadastrais sem impacto em prêmio. Gerar documento de endosso sem cobrança.'),
      R('Endosso de cancelamento', ['endosso'],
        'Cancelamento a pedido do segurado com cálculo de restituição pro-rata ou tabela de prazo curto.'),
      R('Aviso de renovação automática', ['renovacao', 'outros'],
        'Disparar e-mail e SMS 30 dias antes do fim da vigência informando as condições da renovação.'),
      R('Bônus de renovação', ['renovacao'],
        'Aplicar classe de bônus conforme histórico de sinistros da vigência anterior.'),
      R('Layout do PDF da apólice', ['impressao'],
        'PDF com logotipo, dados do segurado, coberturas, prêmio, condições gerais anexas e QR Code de autenticação.'),
      R('Envio de documentos por e-mail', ['impressao', 'outros'],
        'Após emissão, enviar automaticamente apólice e boletos para o e-mail do segurado e do corretor.'),
      R('Log de auditoria', ['outros'],
        'Registrar todas as operações de usuário (quem, quando, o quê) por no mínimo 5 anos.'),
    ];
    const a = createProject({ name: 'Seguro Auto 2026', description: 'Especificação do novo fluxo de emissão do produto Auto.' });
    const b = createProject({ name: 'Residencial Digital', description: 'Jornada 100% digital para o produto Residencial.' });
    [[0, 'all'], [1, 'all'], [2, 'all'], [3, 'all'], [4, ['cotacao', 'proposta']], [5, 'all'], [7, 'all'], [9, 'all'], [11, 'all'], [12, 'all']]
      .forEach(([i, s]) => setAllocation(a.id, reqs[i].id, s === 'all' ? reqs[i].sections : s, { silent: true }));
    [[0, ['cotacao', 'proposta', 'apolice']], [1, 'all'], [2, 'all'], [3, ['cotacao']], [4, 'all'], [6, 'all'], [7, 'all'], [8, 'all'], [10, 'all'], [13, 'all']]
      .forEach(([i, s]) => setAllocation(b.id, reqs[i].id, s === 'all' ? reqs[i].sections : s, { silent: true }));
    persist();
  }

  window.Store = {
    SECTIONS, SECTION_MAP, sectionOrder,
    get state() { return state; },
    subscribe: fn => (listeners.add(fn), () => listeners.delete(fn)),
    getReq, getProject, projectsOfReq, allocOf, coverage, compare,
    createRequirement, updateRequirement, deleteRequirement, duplicateRequirement, findNameConflict, sameNameOtherTypes,
    createProject, updateProject, duplicateProject, deleteProject,
    setAllocation, bulkAllocate, bulkUnallocate, applyAllocations,
    exportData, importData, resetAll, seed,
    replaceData, useTeamStorage, setAuthor,
    get author() { return author; },
    get isTeamStorage() { return STORAGE_KEY === TEAM_CACHE_KEY; },
    TEAM_NAME_KEY,
  };
})();
