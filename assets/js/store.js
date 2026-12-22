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

  /* Jornadas (Cotação, Proposta, Apólice…): lista da ferramenta, editável em Configurações.
     SECTIONS e SECTION_MAP são objetos vivos — o mesmo array fica em state.sections e é
     atualizado no lugar sempre que os dados são trocados (importação, arquivo da equipe). */
  const DEFAULT_SECTIONS = [
    { id: 'cotacao',   name: 'Cotação',   color: '#4F74A8' },
    { id: 'proposta',  name: 'Proposta',  color: '#7D68A8' },
    { id: 'apolice',   name: 'Apólice',   color: '#4E8566' },
    { id: 'endosso',   name: 'Endosso',   color: '#B5893A' },
    { id: 'renovacao', name: 'Renovação', color: '#4F8A96' },
    { id: 'impressao', name: 'Impressão', color: '#A86478' },
    { id: 'outros',    name: 'Outros',    color: '#7C808B' },
  ];
  const SECTION_COLORS = ['#4F74A8', '#7D68A8', '#4E8566', '#B5893A', '#4F8A96', '#A86478', '#7C808B', '#2F6F8F', '#8F5A2F', '#5E7D2F', '#8A3F6B', '#3F5F8A'];
  const SECTIONS = DEFAULT_SECTIONS.map(x => Object.assign({}, x));
  const SECTION_MAP = Object.fromEntries(SECTIONS.map(s => [s.id, s]));
  const sectionOrder = ids => SECTIONS.map(s => s.id).filter(id => ids.includes(id));
  function syncSections() {
    const list = state.sections && state.sections.length ? state.sections.slice() : DEFAULT_SECTIONS.map(x => Object.assign({}, x));
    SECTIONS.splice(0, SECTIONS.length, ...list);
    state.sections = SECTIONS;
    Object.keys(SECTION_MAP).forEach(k => delete SECTION_MAP[k]);
    SECTIONS.forEach(x => { SECTION_MAP[x.id] = x; });
  }

  /* Status do requisito na biblioteca: mostra se ele já está pronto para uso */
  const REQ_STATUS = [
    { id: 'definicao', name: 'Em definição', color: '#7C808B' },
    { id: 'aprovacao', name: 'Em aprovação', color: '#B5893A' },
    { id: 'revisao', name: 'Revisão apontada por TI', color: '#B4533B' },
    { id: 'completo', name: 'Completo', color: '#3E7D5A' },
  ];
  const STATUS_MAP = Object.fromEntries(REQ_STATUS.map(x => [x.id, x]));
  const statusValue = v => (STATUS_MAP[v] ? v : 'definicao');

  const now = () => new Date().toISOString();
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36));

  /* Ramos: lista da ferramenta (vale para todos os projetos), editada em Configurações.
     (Declarados antes do load(): o normalize usa essas constantes.) */
  const RAMO_COLORS = ['#0B6FB0', '#B5179E', '#2F9E44', '#E8590C', '#5F3DC4', '#0C8599', '#C92A2A', '#5C940D', '#862E9C', '#495057'];
  const orderBy = (list, ids) => list.map(x => x.id).filter(id => (ids || []).includes(id));
  /* Blocos: agrupamentos funcionais que se repetem entre as telas (Dados do segurado, Coberturas…).
     Também é uma lista da ferramenta; a ordem dela é a ordem de exibição. Cada requisito tem no máximo um bloco. */
  /* Prioridades do projeto (Prioridade 1, 2, 3… ou o nome que quiser): a ordem da lista é a ordem de importância */
  const PRIO_COLORS = ['#C92A2A', '#E8590C', '#D9A400', '#2F9E44', '#1864AB', '#5F3DC4', '#0C8599', '#A61E4D', '#495057'];
  const BLOCO_COLORS = ['#1864AB', '#2B8A3E', '#E67700', '#862E9C', '#0B7285', '#C2255C', '#5F3DC4', '#A61E4D', '#364FC7', '#087F5B', '#D9480F', '#495057'];

  /* Dados que a pessoa informa para a apresentação de contratação (textos como foram digitados) */
  const CONTRATACAO_CAMPOS = { objeto: 160, alvo: 10, investimento: 24, mensal: 24, prazo: 8, horas: 12, custoHora: 24, ganho: 24, impactos: 1200, pedido: 200 };
  function cleanContratacao(v) {
    if (!isObj(v)) return null;
    const out = {};
    Object.keys(CONTRATACAO_CAMPOS).forEach(k => { const s = typeof v[k] === 'string' || typeof v[k] === 'number' ? String(v[k]).trim().slice(0, CONTRATACAO_CAMPOS[k]) : ''; if (s) out[k] = s; });
    return Object.keys(out).length ? out : null;
  }

  const nameKey = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

  /* ----- Formato dos dados (backup, localStorage e arquivo da equipe) -----
     "formato" é o número da estrutura dos dados. Até a v1.4 os arquivos não traziam esse número:
     ele é descoberto pelos campos que o arquivo usa (detectarFormato). Ao ler dados de um formato
     antigo, as migrações abaixo rodam em ordem (1→2→…→atual) e depois o normalize valida tudo.
     Mudou a estrutura? Some 1 em FORMATO_ATUAL, descreva em FORMATOS e, se precisar, crie a migração.
     Testes: node tests/importar-backups.test.js (usa as amostras de tests/amostras-backup). */
  const FORMATO_ATUAL = 11;
  const FORMATOS = {
    1: 'v1.0', 2: 'v1.1 (ramos)', 3: 'v1.1 (blocos)', 4: 'v1.2 (produtos por bloco)', 5: 'v1.2 (sistema core)',
    6: 'v1.3 (jornadas, cotador, comentários e backlog)', 7: 'v1.3 (status por projeto)', 8: 'v1.3 (produto retirado do requisito)',
    9: 'v1.4 (prioridades e dependências)',
    10: 'v1.7 (requisitos importados de outra máquina)',
    11: 'v1.8 (apresentação de contratação)',
  };
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const listOf = v => (Array.isArray(v) ? v : []);
  const allocsOf = d => listOf(d.projects).filter(isObj).flatMap(p => listOf(p.allocations).filter(isObj));

  function detectarFormato(d) {
    if (Number.isInteger(d.formato) && d.formato > 0) return d.formato;
    const reqs = listOf(d.requirements).filter(isObj), projs = listOf(d.projects).filter(isObj), allocs = allocsOf(d);
    const tem = (list, k) => list.some(x => x[k] !== undefined);
    if (tem(projs, 'contratacao')) return 11;
    if (tem(reqs, 'importacao')) return 10;
    if (tem(projs, 'prioridades') || tem(allocs, 'prioridade') || tem(allocs, 'deps')) return 9;
    if (tem(allocs, 'semProd')) return 8;
    if (tem(allocs, 'status') && !tem(reqs, 'status')) return 7;
    if (Array.isArray(d.sections) || tem(reqs, 'status') || tem(reqs, 'cotador') || tem(reqs, 'comments') || tem(allocs, 'backlog') || tem(projs, 'pauta')) return 6;
    if (tem(reqs, 'core')) return 5;
    if (tem(projs, 'produtos')) return 4;
    if (Array.isArray(d.blocos) || tem(reqs, 'bloco')) return 3;
    if (Array.isArray(d.ramos) || tem(reqs, 'ramos') || tem(projs, 'ramos')) return 2;
    return 1;
  }

  /* Migração "para": roda quando os dados vêm de um formato anterior a "para". Cada uma é idempotente. */
  const MIGRACOES = [
    { para: 2, o_que: 'ramos', aplicar(d) {
      d.ramos = listOf(d.ramos);
      listOf(d.requirements).filter(isObj).forEach(r => { r.ramos = listOf(r.ramos); });
      listOf(d.projects).filter(isObj).forEach(p => { p.ramos = listOf(p.ramos); });
    } },
    { para: 3, o_que: 'blocos', aplicar(d) {
      d.blocos = listOf(d.blocos);
      listOf(d.requirements).filter(isObj).forEach(r => { if (r.bloco === undefined) r.bloco = null; });
    } },
    { para: 4, o_que: 'produtos por bloco', aplicar() { /* campo opcional no projeto: sem ele, nenhum produto */ } },
    { para: 5, o_que: 'sistema core', aplicar(d) {
      listOf(d.requirements).filter(isObj).forEach(r => { if (r.core === undefined) r.core = null; });
    } },
    { para: 6, o_que: 'jornadas configuráveis, cotador, comentários e backlog', aplicar(d) {
      // Antes da v1.3 as jornadas eram fixas: são exatamente as padrão
      if (!Array.isArray(d.sections) || !d.sections.length) d.sections = DEFAULT_SECTIONS.map(x => Object.assign({}, x));
      listOf(d.requirements).filter(isObj).forEach(r => { if (r.cotador === undefined) r.cotador = null; r.comments = listOf(r.comments); });
      listOf(d.projects).filter(isObj).forEach(p => { p.pauta = listOf(p.pauta); });
      allocsOf(d).forEach(a => { a.backlog = a.backlog === true; });
    } },
    { para: 7, o_que: 'status por projeto', aplicar(d, avisos) {
      // O status ficava no requisito; passa para cada alocação (cada projeto herda o status que o requisito tinha).
      const allocated = new Set(allocsOf(d).map(a => a.reqId));
      const legacy = new Map(), semProjeto = [];
      listOf(d.requirements).filter(isObj).forEach(r => {
        if (r.status === undefined) return;
        if (STATUS_MAP[r.status]) legacy.set(r.id, r.status);
        // Requisito sem projeto não tem onde guardar o status: ele fica registrado no histórico
        if (STATUS_MAP[r.status] && r.status !== 'definicao' && !allocated.has(r.id)) {
          r.history = [{ id: uid(), at: now(), type: 'edit', summary: `Status anterior à v1.3 (antes de ser por projeto): ${STATUS_MAP[r.status].name}`, changes: [] }].concat(listOf(r.history));
          semProjeto.push(r.code || r.name);
        }
        delete r.status;
      });
      allocsOf(d).forEach(a => { if (a.status === undefined && legacy.has(a.reqId)) a.status = legacy.get(a.reqId); });
      if (semProjeto.length) avisos.push(`${semProjeto.length === 1 ? 'o requisito ' + semProjeto[0] + ' não está' : semProjeto.length + ' requisitos (' + semProjeto.slice(0, 5).join(', ') + (semProjeto.length > 5 ? '…' : '') + ') não estão'} em nenhum projeto: o status que tinha${semProjeto.length === 1 ? '' : 'm'} foi guardado no histórico`);
    } },
    { para: 8, o_que: 'produto retirado do requisito', aplicar(d) { allocsOf(d).forEach(a => { a.semProd = listOf(a.semProd); }); } },
    { para: 9, o_que: 'prioridades e dependências', aplicar(d) {
      listOf(d.projects).filter(isObj).forEach(p => { p.prioridades = listOf(p.prioridades); });
      allocsOf(d).forEach(a => { if (a.prioridade === undefined) a.prioridade = null; a.deps = listOf(a.deps); });
    } },
    { para: 10, o_que: 'requisitos importados', aplicar() { /* campo opcional no requisito (importacao): sem ele, nada a fazer */ } },
    { para: 11, o_que: 'apresentação de contratação', aplicar() { /* campo opcional no projeto (contratacao): sem ele, nada a fazer */ } },
  ];

  /** Informações da última leitura de dados: de qual formato vieram e o que foi ajustado. */
  let ultimaLeitura = { formatoOrigem: FORMATO_ATUAL, formatoAtual: FORMATO_ATUAL, migracoes: [], avisos: [] };

  /** Jornadas que este navegador conhece: as da tela, as dos dados pessoais e as do arquivo da equipe. */
  function jornadasConhecidas() {
    const out = SECTIONS.slice();
    [PERSONAL_KEY, TEAM_CACHE_KEY].forEach(k => {
      try { const d = JSON.parse(lsGet(k) || '{}'); listOf(d.sections).forEach(x => { if (isObj(x) && typeof x.name === 'string') out.push(x); }); } catch (e) { /* ignora */ }
    });
    return out.concat(DEFAULT_SECTIONS);
  }

  function migrar(data) {
    const d = isObj(data) ? data : {};
    const de = detectarFormato(d), avisos = [], feitas = [];
    MIGRACOES.forEach(m => { if (de < m.para) { m.aplicar(d, avisos); feitas.push(m.o_que); } });
    // Dados de formato mais novo (backup feito numa versão mais nova da ferramenta): nada é descartado,
    // campos que esta versão não conhece continuam no arquivo.
    if (de > FORMATO_ATUAL) avisos.push(`o arquivo é de uma versão mais nova da ferramenta (formato ${de}); atualize a ferramenta para ver tudo`);
    ultimaLeitura = { formatoOrigem: de, formatoAtual: FORMATO_ATUAL, migracoes: feitas, avisos };
    return d;
  }

  let state = load();
  syncSections();
  const listeners = new Set();

  function empty() { return { version: 1, formato: FORMATO_ATUAL, seq: 0, sections: DEFAULT_SECTIONS.map(x => Object.assign({}, x)), ramos: [], blocos: [], requirements: [], projects: [] }; }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return empty();
      const data = JSON.parse(raw);
      return normalize(data);
    } catch (e) {
      // Nunca perder dados: guarda uma cópia do que não deu para ler antes de começar vazio
      console.error('Falha ao carregar dados', e);
      try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) localStorage.setItem(STORAGE_KEY + ':copia-de-seguranca-' + Date.now(), raw); } catch (e2) { /* ignora */ }
      return empty();
    }
  }

  /** { [blocoId|'__sem']: [{ code, name }] } — chaves de blocos inexistentes saem; código repetido no mesmo bloco fica só uma vez. */
  function cleanProdutos(v, blocoIds) {
    const out = {};
    if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
    Object.keys(v).forEach(k => {
      if (k !== '__sem' && !blocoIds.has(k)) return;
      const list = cleanProdList(v[k]);
      if (list.length) out[k] = list;
    });
    return out;
  }
  function cleanProdList(list) {
    const seen = new Set();
    return (Array.isArray(list) ? list : []).filter(x => x && typeof x === 'object')
      .map(x => ({ code: String(x.code == null ? '' : x.code).trim().slice(0, 20), name: String(x.name == null ? '' : x.name).trim().slice(0, 120) }))
      .filter(x => (x.code || x.name) && !seen.has(nameKey(x.code || x.name)) && seen.add(nameKey(x.code || x.name)));
  }

  function normalize(data) {
    data = migrar(data);
    const s = Object.assign(empty(), data || {});
    // Dados podem vir de backup ou do arquivo da equipe (de outra pessoa): ids e cores vão para atributos HTML,
    // então só valores seguros passam — o resto é descartado (ids) ou trocado pela paleta (cores).
    const okId = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v);
    const okColor = v => typeof v === 'string' && /^#[0-9a-f]{3,8}$/i.test(v);
    const arr = v => (Array.isArray(v) ? v : []);
    const okItem = x => x && okId(x.id) && typeof x.name === 'string';
    // Ids repetidos (arquivo editado à mão): fica só a primeira ocorrência, senão um dos itens não teria como ser editado
    const uniq = list => { const seen = new Set(); return list.filter(x => !seen.has(x.id) && seen.add(x.id)); };
    const okDate = v => (typeof v === 'string' && !isNaN(new Date(v).getTime()) ? v : '');
    s.sections = uniq(arr(s.sections).filter(okItem)).map(x => ({ id: x.id, name: String(x.name).slice(0, 40), color: x.color }));
    if (!s.sections.length) s.sections = DEFAULT_SECTIONS.map(x => Object.assign({}, x));
    // Jornada usada por requisito ou alocação mas ausente da lista (ex.: arquivo da equipe gravado sem as jornadas):
    // volta para a lista, com o nome que este navegador conhece — senão o requisito perderia a jornada.
    {
      const known = new Set(s.sections.map(x => x.id)), faltam = [];
      arr(s.requirements).filter(isObj).forEach(r => arr(r.sections).forEach(id => { if (okId(id) && !known.has(id)) { known.add(id); faltam.push(id); } }));
      allocsOf(s).forEach(a => arr(a.sections).forEach(id => { if (okId(id) && !known.has(id)) { known.add(id); faltam.push(id); } }));
      faltam.forEach((id, i) => {
        const conhecida = jornadasConhecidas().find(x => x.id === id);
        const name = conhecida ? conhecida.name : 'Jornada recuperada' + (i ? ' ' + (i + 1) : '');
        s.sections.push({ id, name, color: conhecida ? conhecida.color : '' });
        ultimaLeitura.avisos.push(`a jornada “${name}” não estava na lista de jornadas e foi recuperada`);
      });
    }
    s.sections.forEach((x, i) => { if (!okColor(x.color)) x.color = SECTION_COLORS[i % SECTION_COLORS.length]; });
    const secIds = s.sections.map(x => x.id);
    const sectionOrder = ids => secIds.filter(id => ids.includes(id)); // (ordem da lista que está chegando)
    s.requirements = uniq(arr(s.requirements).filter(r => okItem(r)));
    s.projects = uniq(arr(s.projects).filter(p => okItem(p)));
    s.ramos = uniq(arr(s.ramos).filter(okItem));
    s.ramos.forEach((x, i) => { if (!okColor(x.color)) x.color = RAMO_COLORS[i % RAMO_COLORS.length]; });
    s.blocos = uniq(arr(s.blocos).filter(okItem));
    s.blocos.forEach((x, i) => { if (!okColor(x.color)) x.color = BLOCO_COLORS[i % BLOCO_COLORS.length]; });
    const blocoIds = new Set(s.blocos.map(x => x.id));
    s.requirements.forEach(r => {
      r.sections = sectionOrder(arr(r.sections)); r.ramos = orderBy(s.ramos, arr(r.ramos));
      r.bloco = blocoIds.has(r.bloco) ? r.bloco : null;
      r.core = coreValue(r.core);
      r.cotador = coreValue(r.cotador);
      delete r.status; // (formato 6) já foi levado para as alocações em migrar()
      r.comments = arr(r.comments).filter(c => c && typeof c === 'object' && typeof c.text === 'string' && c.text.trim()).map(c => ({
        id: okId(c.id) ? c.id : uid(), at: okDate(c.at) || now(), by: typeof c.by === 'string' ? c.by.slice(0, 60) : '', text: c.text.slice(0, 4000),
        project: typeof c.project === 'string' ? c.project.slice(0, 200) : '', projectId: okId(c.projectId) ? c.projectId : '', meeting: !!c.meeting }));
      r.history = arr(r.history).filter(h => h && typeof h === 'object').map(h => {
        if (h.type === 'edit') h.changes = arr(h.changes).filter(c => c && typeof c === 'object').map(c => (c.field === 'sections' || c.field === 'ramos') ? Object.assign(c, { from: arr(c.from), to: arr(c.to) }) : c);
        if (h.sections !== undefined) h.sections = sectionOrder(arr(h.sections));
        return h;
      });
      r.createdAt = okDate(r.createdAt); r.updatedAt = okDate(r.updatedAt) || r.createdAt;
      r.code = String(r.code || ''); r.description = typeof r.description === 'string' ? r.description : '';
      // Marca de requisito importado de outra máquina (lote, origem e nomes que ainda não existem aqui)
      if (r.importacao !== undefined) {
        const im = r.importacao, str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : ''), strs = (v, n) => arr(v).filter(x => typeof x === 'string' && x).map(x => x.slice(0, n));
        if (!im || typeof im !== 'object' || !okId(im.lote)) delete r.importacao;
        else {
          const p = im.pendente && typeof im.pendente === 'object' ? { sections: strs(im.pendente.sections, 40), bloco: str(im.pendente.bloco, 80), ramos: strs(im.pendente.ramos, 60) } : null;
          r.importacao = { lote: im.lote, em: okDate(im.em), arquivo: str(im.arquivo, 120), origem: str(im.origem, 60), codigoOrigem: str(im.codigoOrigem, 20),
            pendente: p && (p.sections.length || p.bloco || p.ramos.length) ? p : null };
        }
      }
    });
    const reqIds = new Set(s.requirements.map(r => r.id));
    s.projects.forEach(p => {
      p.allocations = arr(p.allocations).filter(a => a && reqIds.has(a.reqId)).map(a => Object.assign(a, { sections: sectionOrder(arr(a.sections)), backlog: a.backlog === true, status: statusValue(a.status),
        semProd: [...new Set(arr(a.semProd).filter(k => typeof k === 'string' && k).map(k => k.slice(0, 120)))] }));
      { const alloc = new Set(p.allocations.map(a => a.reqId)); p.pauta = [...new Set(arr(p.pauta).filter(id => alloc.has(id)))]; }
      p.ramos = orderBy(s.ramos, arr(p.ramos)); p.description = typeof p.description === 'string' ? p.description : '';
      p.createdAt = okDate(p.createdAt); p.updatedAt = okDate(p.updatedAt) || p.createdAt;
      // Produtos afetados por bloco (só dentro do projeto). Só mexe se o campo existir, para não reescrever dados válidos.
      if (p.produtos !== undefined) p.produtos = cleanProdutos(p.produtos, blocoIds);
      if (p.contratacao !== undefined) { p.contratacao = cleanContratacao(p.contratacao); if (!p.contratacao) delete p.contratacao; }
      // Prioridades e dependências: só deste projeto (não vão para a biblioteca)
      p.prioridades = uniq(arr(p.prioridades).filter(okItem)).map((x, i) => ({ id: x.id, name: String(x.name).slice(0, 40), color: okColor(x.color) ? x.color : PRIO_COLORS[i % PRIO_COLORS.length] }));
      const prioIds = new Set(p.prioridades.map(x => x.id)), allocIds = new Set(p.allocations.map(a => a.reqId));
      p.allocations.forEach(a => {
        a.prioridade = prioIds.has(a.prioridade) ? a.prioridade : null;
        a.deps = [...new Set(arr(a.deps).filter(id => id !== a.reqId && allocIds.has(id)))];
      });
    });
    s.seq = Math.max(+s.seq || 0, ...s.requirements.map(r => parseInt(String(r.code || '').replace(/\D/g, ''), 10) || 0));
    if (!(s.formato > FORMATO_ATUAL)) s.formato = FORMATO_ATUAL;
    // Dados do arquivo (de onde veio, quando foi salvo) não fazem parte dos dados da ferramenta
    ['app', 'exportadoEm', 'versao', 'salvoEm', 'salvoPor'].forEach(k => delete s[k]);
    return s;
  }

  /** source: 'local' (alteração feita aqui), 'remote' (veio do arquivo da equipe) ou 'switch' (troca de modo). */
  function persist(source = 'local') {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { console.error(e); window.UI && UI.toast('Não foi possível salvar no navegador (armazenamento cheio?)', 'error'); }
    listeners.forEach(fn => fn(source));
  }

  /** Substitui os dados (usado pela sincronização da equipe). Não dispara nova gravação no arquivo. */
  function replaceData(data, source = 'remote') { state = normalize(data); syncSections(); persist(source); }

  /** Troca entre dados pessoais e dados da equipe. */
  function useTeamStorage(on, data) {
    STORAGE_KEY = on ? TEAM_CACHE_KEY : PERSONAL_KEY;
    state = data ? normalize(data) : load();
    syncSections();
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

  /* ----- Ramos: o que vale para quem -----
     Requisito sem ramo = geral (vale para todos). Projeto sem ramo = considera todos. */
  const getRamo = id => state.ramos.find(x => x.id === id);
  const ramoOrder = ids => orderBy(state.ramos, ids);
  const appliesTo = (req, ramoIds) => !ramoIds || !ramoIds.length || !req.ramos || !req.ramos.length || req.ramos.some(x => ramoIds.includes(x));
  /** Requisitos da biblioteca que valem para o projeto (pelo ramo dele). */
  const scopeOf = project => state.requirements.filter(r => appliesTo(r, project.ramos));
  /** Alocados no projeto, mas de outro ramo (o ramo do projeto ou do requisito mudou depois). */
  const outOfScope = project => state.requirements.filter(r => allocOf(project, r.id) && !appliesTo(r, project.ramos));

  /* ----- Blocos ----- */
  const getBloco = id => (id ? state.blocos.find(x => x.id === id) : null) || null;
  /** Posição do bloco para ordenar (requisitos sem bloco vão para o fim). */
  const blocoIndex = id => { const i = id ? state.blocos.findIndex(x => x.id === id) : -1; return i < 0 ? 1e6 : i; };
  /** Ordena requisitos por bloco (na ordem da configuração) e depois por código. */
  const byBloco = (a, b) => (blocoIndex(a.bloco) - blocoIndex(b.bloco)) || String(a.code).localeCompare(String(b.code));

  /** Mapa bloco × jornada do projeto (só requisitos no escopo do ramo).
      Cada célula: total = requisitos do bloco que têm a jornada; done = alocados nessa jornada. */
  function blockMatrix(project) {
    const reqs = scopeOf(project);
    const rows = state.blocos.map(b => ({ bloco: b, reqs: reqs.filter(r => r.bloco === b.id) }))
      .concat([{ bloco: null, reqs: reqs.filter(r => !r.bloco) }])
      .filter(x => x.reqs.length);
    rows.forEach(row => {
      row.cells = {}; row.total = 0; row.done = 0;
      SECTIONS.forEach(sec => {
        const lib = row.reqs.filter(r => r.sections.includes(sec.id));
        if (!lib.length) return;
        const done = lib.filter(r => { const a = allocOf(project, r.id); return a && a.sections.includes(sec.id); }).length;
        row.cells[sec.id] = { total: lib.length, done };
        row.total += lib.length; row.done += done;
      });
      row.allocated = row.reqs.filter(r => allocOf(project, r.id)).length;
      row.complete = row.total > 0 && row.done === row.total;
    });
    const sections = SECTIONS.filter(sec => rows.some(r => r.cells[sec.id]));
    return { rows, sections, complete: rows.filter(r => r.bloco && r.complete).length, blocks: rows.filter(r => r.bloco).length };
  }

  /** Cobertura do projeto: por requisito e por par (requisito × jornada). */
  function coverage(project) {
    const reqs = scopeOf(project);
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
      bySection, outOfScope: outOfScope(project).length,
    };
  }

  /** Desenvolvimento do projeto: dos requisitos alocados, quantos já existem no sistema core,
      quantos precisam ser desenvolvidos e quantos ainda não foram avaliados. */
  function devSummary(project) {
    const ids = new Set(project.allocations.filter(a => !a.backlog).map(a => a.reqId));
    const reqs = state.requirements.filter(r => ids.has(r.id));
    const core = reqs.filter(r => r.core === true), dev = reqs.filter(r => r.core === false), ni = reqs.filter(r => r.core !== true && r.core !== false);
    return { total: reqs.length, core: core.length, dev: dev.length, ni: ni.length, reqs: { core, dev, ni }, backlog: project.allocations.filter(a => a.backlog).length };
  }

  /** Requisitos do projeto por status (fora do backlog) — onde focar na escrita. */
  function statusSummary(project) {
    const ids = new Set(project.allocations.filter(a => !a.backlog).map(a => a.reqId));
    const reqs = state.requirements.filter(r => ids.has(r.id));
    const by = Object.fromEntries(REQ_STATUS.map(x => [x.id, reqs.filter(r => statusOf(project, r.id) === x.id)]));
    return { total: reqs.length, by, pending: reqs.length - by.completo.length, backlog: project.allocations.filter(a => a.backlog).length };
  }
  const backlogOf = project => project.allocations.filter(a => a.backlog).map(a => getReq(a.reqId)).filter(Boolean);
  const isBacklog = (project, reqId) => !!(allocOf(project, reqId) || {}).backlog;

  /** Muda só a marcação “Existe no sistema core” (fica no histórico). */
  function setCore(id, value) {
    const r = getReq(id); if (!r) return null;
    const next = coreValue(value), prev = coreValue(r.core);
    if (next === prev) return r;
    r.core = next; r.updatedAt = now();
    pushHistory(r, { type: 'edit', summary: 'Requisito alterado', changes: [{ field: 'core', label: 'Existe no sistema core', from: coreLabel(prev), to: coreLabel(next) }] });
    persist();
    return r;
  }

  /** “Existe no cotador”: mesma regra do sistema core (Sim / Não / não informado). */
  function setCotador(id, value) {
    const r = getReq(id); if (!r) return null;
    const next = coreValue(value), prev = coreValue(r.cotador);
    if (next === prev) return r;
    r.cotador = next; r.updatedAt = now();
    pushHistory(r, { type: 'edit', summary: 'Requisito alterado', changes: [{ field: 'cotador', label: 'Existe no cotador', from: coreLabel(prev), to: coreLabel(next) }] });
    persist();
    return r;
  }
  /** Status do requisito NO PROJETO: cada projeto valida o requisito de novo. Fora do projeto = null. */
  function statusOf(project, reqId) { const a = project && allocOf(project, reqId); return a ? statusValue(a.status) : null; }
  function setStatus(projectId, reqId, value) {
    const p = getProject(projectId), r = getReq(reqId), a = p && allocOf(p, reqId);
    if (!a || !r || !STATUS_MAP[value]) return null;
    const prev = statusValue(a.status); if (prev === value) return r;
    a.status = value; p.updatedAt = now();
    pushHistory(r, { type: 'edit', summary: `Status no projeto “${p.name}”`, project: p.name, changes: [{ field: 'status', label: `Status no projeto ${p.name}`, from: STATUS_MAP[prev].name, to: STATUS_MAP[value].name }] });
    persist();
    return r;
  }

  /* ----- Comentários (ex.: anotações das reuniões com negócio e TI) ----- */
  function addComment(reqId, text, { projectId = '', meeting = false } = {}) {
    const r = getReq(reqId); text = String(text || '').trim();
    if (!r || !text) return null;
    const p = projectId ? getProject(projectId) : null;
    const c = { id: uid(), at: now(), by: author || '', text: text.slice(0, 4000), project: p ? p.name : '', projectId: p ? p.id : '', meeting: !!meeting };
    r.comments.unshift(c);
    persist();
    return c;
  }
  function deleteComment(reqId, commentId) {
    const r = getReq(reqId); if (!r) return;
    r.comments = r.comments.filter(c => c.id !== commentId);
    persist();
  }

  /* ----- Backlog e pauta de reunião (por projeto) ----- */
  /** Backlog: continua no projeto (não é gap), mas fica para uma segunda fase. */
  function setBacklog(projectId, reqId, on) {
    const p = getProject(projectId), r = getReq(reqId), a = p && allocOf(p, reqId);
    if (!a || !!a.backlog === !!on) return;
    a.backlog = !!on; p.updatedAt = now();
    if (on) p.pauta = (p.pauta || []).filter(x => x !== reqId);
    pushHistory(r, { type: 'alloc', summary: on ? `Movido para o backlog do projeto “${p.name}” — fica para um segundo momento` : `Voltou do backlog para o escopo atual do projeto “${p.name}”`, project: p.name, sections: a.sections.slice() });
    persist();
  }
  function togglePauta(projectId, reqId, on) {
    const p = getProject(projectId); if (!p) return;
    const set = new Set(p.pauta || []);
    (on === undefined ? !set.has(reqId) : on) ? set.add(reqId) : set.delete(reqId);
    p.pauta = [...set].filter(id => allocOf(p, id)); persist();
  }
  function clearPauta(projectId) { const p = getProject(projectId); if (!p) return; p.pauta = []; persist(); }

  /* ----- Jornadas (configuração da ferramenta) ----- */
  function sectionNameTaken(name, excludeId) { return SECTIONS.some(x => x.id !== excludeId && nameKey(x.name) === nameKey(name)); }
  function createSection(name) {
    name = String(name || '').trim().slice(0, 40);
    if (!name) throw new Error('Informe o nome da jornada.');
    if (sectionNameTaken(name)) throw new Error('Já existe uma jornada com esse nome.');
    const used = new Set(SECTIONS.map(x => x.color));
    const x = { id: uid(), name, color: SECTION_COLORS.find(c => !used.has(c)) || SECTION_COLORS[SECTIONS.length % SECTION_COLORS.length] };
    SECTIONS.push(x); SECTION_MAP[x.id] = x;
    persist();
    return x;
  }
  function updateSection(id, { name, color }) {
    const x = SECTION_MAP[id]; if (!x) return;
    if (name !== undefined) {
      name = String(name).trim().slice(0, 40);
      if (!name) throw new Error('Informe o nome da jornada.');
      if (sectionNameTaken(name, id)) throw new Error('Já existe uma jornada com esse nome.');
      x.name = name;
    }
    if (color) x.color = color;
    persist();
  }
  function moveSection(id, dir) {
    const i = SECTIONS.findIndex(x => x.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= SECTIONS.length) return;
    [SECTIONS[i], SECTIONS[j]] = [SECTIONS[j], SECTIONS[i]];
    state.requirements.forEach(r => { r.sections = sectionOrder(r.sections); });
    state.projects.forEach(p => p.allocations.forEach(a => { a.sections = sectionOrder(a.sections); }));
    persist();
  }
  const sectionUsage = id => ({
    reqs: state.requirements.filter(r => r.sections.includes(id)).length,
    projects: state.projects.filter(p => p.allocations.some(a => a.sections.includes(id))).length,
  });
  /** Só exclui jornada sem requisitos: um requisito precisa de ao menos uma jornada. */
  function deleteSection(id) {
    const u = sectionUsage(id);
    if (u.reqs) throw new Error('Esta jornada ainda tem requisitos. Tire-a dos requisitos antes de excluir.');
    if (SECTIONS.length <= 1) throw new Error('É preciso ter ao menos uma jornada.');
    const i = SECTIONS.findIndex(x => x.id === id); if (i < 0) return;
    SECTIONS.splice(i, 1); delete SECTION_MAP[id];
    persist();
  }

  /** Compara dois projetos. `sectionId` opcional restringe a análise a uma jornada. */
  /** Filtros aceitam várias opções separadas por vírgula ('' = todas). */
  function compare(projA, projB, sectionId, ramoId, blocoId) {
    const L = v => (v ? String(v).split(',').filter(Boolean) : []);
    const secs = L(sectionId), ramos = L(ramoId), blocos = L(blocoId);
    const inProj = (p, r) => {
      const a = allocOf(p, r.id);
      if (!a) return null;
      if (secs.length) return a.sections.some(x => secs.includes(x)) ? a : null;
      return a;
    };
    const lib = state.requirements.filter(r => (!secs.length || r.sections.some(x => secs.includes(x)))
      && (!ramos.length || ramos.some(x => x === '__geral' ? !r.ramos.length : r.ramos.includes(x)))
      && (!blocos.length || blocos.some(x => x === '__sem' ? !r.bloco : r.bloco === x)));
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
     Dois requisitos não podem ter o mesmo nome se compartilham alguma jornada (tipo) e estão no mesmo bloco
     ("Nome" em Dados do segurado e "Nome" em Dados do corretor são requisitos diferentes).
     A comparação ignora maiúsculas/minúsculas, acentos e espaços extras: precisa
     haver ao menos uma letra (ou número/símbolo) de diferença. */
  function findNameConflict(name, sections, excludeId, bloco = null) {
    const key = nameKey(name);
    if (!key) return null;
    for (const r of state.requirements) {
      if (r.id === excludeId || nameKey(r.name) !== key) continue;
      if ((r.bloco || null) !== (bloco || null)) continue;
      const shared = r.sections.filter(s => sections.includes(s));
      if (shared.length) return { req: r, shared };
    }
    return null;
  }
  const sameNameOtherTypes = (name, excludeId) => state.requirements.filter(r => r.id !== excludeId && nameKey(r.name) === nameKey(name));

  /* ----- Requisitos ----- */
  /** “Existe no sistema core”: true = Sim, false = Não, null = não informado. */
  function coreValue(v) { return v === true || v === 'sim' ? true : v === false || v === 'nao' ? false : null; }
  const coreLabel = v => v === true ? 'Sim' : v === false ? 'Não' : 'Não informado';

  function createRequirement({ name, sections, description, ramos, bloco, core, cotador }) {
    bloco = getBloco(bloco) ? bloco : null;
    if (findNameConflict(name, sections, null, bloco)) throw new Error('Já existe um requisito com esse nome na mesma jornada.');
    state.seq += 1;
    const r = {
      id: uid(),
      code: 'REQ-' + String(state.seq).padStart(3, '0'),
      name: name.trim(),
      sections: sectionOrder(sections),
      ramos: ramoOrder(ramos || []),
      bloco,
      core: coreValue(core),
      cotador: coreValue(cotador),
      description: description || '',
      createdAt: now(),
      updatedAt: now(),
      history: [],
      comments: [],
    };
    pushHistory(r, { type: 'create', summary: 'Requisito criado', changes: [] });
    state.requirements.push(r);
    persist();
    return r;
  }

  function updateRequirement(id, { name, sections, description, ramos, bloco, core, cotador }) {
    const r = getReq(id);
    if (!r) return null;
    const changes = [];
    const nextSections = sectionOrder(sections);
    const nextBloco = bloco === undefined ? r.bloco : (getBloco(bloco) ? bloco : null);
    if (findNameConflict(name, nextSections, id, nextBloco)) throw new Error('Já existe um requisito com esse nome na mesma jornada.');
    if (name.trim() !== r.name) changes.push({ field: 'name', label: 'Nome', from: r.name, to: name.trim() });
    if (nextSections.join() !== r.sections.join()) changes.push({ field: 'sections', label: 'Jornada', from: r.sections.slice(), to: nextSections });
    const nextRamos = ramos === undefined ? r.ramos : ramoOrder(ramos);
    if (nextRamos.join() !== r.ramos.join()) changes.push({ field: 'ramos', label: 'Ramo', from: r.ramos.slice(), to: nextRamos });
    if ((nextBloco || null) !== (r.bloco || null)) changes.push({ field: 'bloco', label: 'Bloco', from: r.bloco || null, to: nextBloco || null, names: { [r.bloco]: getBloco(r.bloco)?.name, [nextBloco]: getBloco(nextBloco)?.name } });
    const nextCore = core === undefined ? coreValue(r.core) : coreValue(core);
    if (nextCore !== coreValue(r.core)) changes.push({ field: 'core', label: 'Existe no sistema core', from: coreLabel(coreValue(r.core)), to: coreLabel(nextCore) });
    const nextCot = cotador === undefined ? coreValue(r.cotador) : coreValue(cotador);
    if (nextCot !== coreValue(r.cotador)) changes.push({ field: 'cotador', label: 'Existe no cotador', from: coreLabel(coreValue(r.cotador)), to: coreLabel(nextCot) });
    if ((description || '') !== (r.description || '')) changes.push({ field: 'description', label: 'Descrição', from: r.description || '', to: description || '' });
    if (!changes.length) return { req: r, changed: false };
    r.ramos = nextRamos;
    r.bloco = nextBloco || null;
    r.core = nextCore;
    r.cotador = nextCot;

    r.name = name.trim();
    r.description = description || '';
    const removed = r.sections.filter(s => !nextSections.includes(s));
    r.sections = nextSections;
    r.updatedAt = now();
    pushHistory(r, { type: 'edit', summary: 'Requisito alterado', changes });

    // Remove das alocações jornadas que o requisito deixou de ter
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
          if (!a.sections.length) {
            p.allocations = p.allocations.filter(x => x !== a);
            pushHistory(r, { type: 'alloc', summary: `Removido do projeto “${p.name}” — as jornadas em que estava foram retiradas do requisito`, project: p.name, sections: [] });
          }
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
    return createRequirement({ name: r.name + ' (cópia)', sections: r.sections, description: r.description, ramos: r.ramos, bloco: r.bloco, core: r.core, cotador: r.cotador });
  }

  /* ----- Projetos ----- */
  function createProject({ name, description, ramos }) {
    const p = { id: uid(), name: name.trim(), description: (description || '').trim(), ramos: ramoOrder(ramos || []), createdAt: now(), updatedAt: now(), allocations: [], prioridades: [] };
    state.projects.push(p);
    persist();
    return p;
  }

  function updateProject(id, { name, description, ramos }) {
    const p = getProject(id);
    if (!p) return null;
    const oldName = p.name;
    p.name = name.trim();
    p.description = (description || '').trim();
    if (ramos !== undefined) p.ramos = ramoOrder(ramos);
    p.updatedAt = now();
    persist();
    return { project: p, renamed: oldName !== p.name };
  }

  /** Guarda o que foi informado para a apresentação de contratação deste projeto. */
  function setContratacao(projectId, dados) {
    const p = getProject(projectId); if (!p) return;
    const next = cleanContratacao(dados);
    if (JSON.stringify(next) === JSON.stringify(p.contratacao || null)) return;
    if (next) p.contratacao = next; else delete p.contratacao;
    p.updatedAt = now(); persist();
  }

  function duplicateProject(id) {
    const src = getProject(id);
    if (!src) return null;
    const p = createProject({ name: src.name + ' (cópia)', description: src.description, ramos: src.ramos });
    p.allocations = src.allocations.map(a => ({ reqId: a.reqId, sections: a.sections.slice(), at: now(), backlog: !!a.backlog, status: 'definicao', semProd: (a.semProd || []).slice(), prioridade: a.prioridade || null, deps: (a.deps || []).slice() }));
    p.prioridades = (src.prioridades || []).map(x => Object.assign({}, x));
    if (src.produtos && Object.keys(src.produtos).length) p.produtos = JSON.parse(JSON.stringify(src.produtos));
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

  /** Define as jornadas de um requisito no projeto. Lista vazia = desalocar. */
  function setAllocation(projectId, reqId, sections, { silent = false } = {}) {
    const p = getProject(projectId), r = getReq(reqId);
    if (!p || !r) return;
    const next = sectionOrder(sections.filter(s => r.sections.includes(s)));
    const cur = allocOf(p, reqId);
    const prev = cur ? cur.sections.slice() : [];
    if (prev.join() === next.join()) return;
    if (!next.length) {
      p.allocations = p.allocations.filter(a => a.reqId !== reqId);
      if (p.pauta) p.pauta = p.pauta.filter(x => x !== reqId);
      // Saiu do projeto: as dependências com ele deixam de existir
      p.allocations.forEach(a => { if (a.deps && a.deps.includes(reqId)) a.deps = a.deps.filter(x => x !== reqId); });
      pushHistory(r, { type: 'alloc', summary: `Removido do projeto “${p.name}”`, project: p.name, sections: [] });
    } else if (cur) {
      cur.sections = next;
      pushHistory(r, { type: 'alloc', summary: `Jornadas alteradas no projeto “${p.name}”`, project: p.name, from: prev, sections: next });
    } else {
      p.allocations.push({ reqId, sections: next, at: now(), status: 'definicao', prioridade: null, deps: [] });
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
      const add = mode === 'all' ? r.sections : r.sections.filter(s => String(mode).split(',').includes(s));
      setAllocation(projectId, id, Array.from(new Set([...curSecs, ...add])), { silent: true });
    });
    persist();
  }

  /** Aplica várias alocações de uma vez: { reqId: [jornadas] } (lista vazia = sai do projeto). */
  function applyAllocations(projectId, map) {
    Object.entries(map).forEach(([rid, secs]) => setAllocation(projectId, rid, secs, { silent: true }));
    persist();
  }

  function bulkUnallocate(projectId, reqIds) {
    reqIds.forEach(id => setAllocation(projectId, id, [], { silent: true }));
    persist();
  }

  /* ----- Ramos (configuração da ferramenta) ----- */
  const ramoKey = s => nameKey(s);
  function ramoNameTaken(name, excludeId) { return state.ramos.some(x => x.id !== excludeId && ramoKey(x.name) === ramoKey(name)); }
  function createRamo(name) {
    name = String(name || '').trim().slice(0, 60);
    if (!name) throw new Error('Informe o nome do ramo.');
    if (ramoNameTaken(name)) throw new Error('Já existe um ramo com esse nome.');
    const used = new Set(state.ramos.map(x => x.color));
    const x = { id: uid(), name, color: RAMO_COLORS.find(c => !used.has(c)) || RAMO_COLORS[state.ramos.length % RAMO_COLORS.length] };
    state.ramos.push(x);
    persist();
    return x;
  }
  function updateRamo(id, { name, color }) {
    const x = getRamo(id); if (!x) return;
    if (name !== undefined) {
      name = String(name).trim().slice(0, 60);
      if (!name) throw new Error('Informe o nome do ramo.');
      if (ramoNameTaken(name, id)) throw new Error('Já existe um ramo com esse nome.');
      x.name = name;
    }
    if (color) x.color = color;
    persist();
  }
  function moveRamo(id, dir) {
    const i = state.ramos.findIndex(x => x.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= state.ramos.length) return;
    [state.ramos[i], state.ramos[j]] = [state.ramos[j], state.ramos[i]];
    state.requirements.forEach(r => { r.ramos = ramoOrder(r.ramos); });
    state.projects.forEach(p => { p.ramos = ramoOrder(p.ramos); });
    persist();
  }
  const ramoUsage = id => ({
    reqs: state.requirements.filter(r => r.ramos.includes(id)).length,
    projects: state.projects.filter(p => p.ramos.includes(id)).length,
  });
  function deleteRamo(id) {
    const x = getRamo(id); if (!x) return;
    state.requirements.forEach(r => {
      if (!r.ramos.includes(id)) return;
      const from = r.ramos.slice();
      r.ramos = r.ramos.filter(y => y !== id);
      r.updatedAt = now();
      pushHistory(r, { type: 'edit', summary: `Ramo “${x.name}” excluído da configuração`, changes: [{ field: 'ramos', label: 'Ramo', from, to: r.ramos.slice(), names: { [id]: x.name } }] });
    });
    state.projects.forEach(p => { if (p.ramos.includes(id)) { p.ramos = p.ramos.filter(y => y !== id); p.updatedAt = now(); } });
    state.ramos = state.ramos.filter(y => y.id !== id);
    persist();
  }

  /* ----- Blocos (configuração da ferramenta) ----- */
  function blocoNameTaken(name, excludeId) { return state.blocos.some(x => x.id !== excludeId && nameKey(x.name) === nameKey(name)); }
  function createBloco(name) {
    name = String(name || '').trim().slice(0, 80);
    if (!name) throw new Error('Informe o nome do bloco.');
    if (blocoNameTaken(name)) throw new Error('Já existe um bloco com esse nome.');
    const used = new Set(state.blocos.map(x => x.color));
    const x = { id: uid(), name, color: BLOCO_COLORS.find(c => !used.has(c)) || BLOCO_COLORS[state.blocos.length % BLOCO_COLORS.length] };
    state.blocos.push(x);
    persist();
    return x;
  }
  function updateBloco(id, { name, color }) {
    const x = getBloco(id); if (!x) return;
    if (name !== undefined) {
      name = String(name).trim().slice(0, 80);
      if (!name) throw new Error('Informe o nome do bloco.');
      if (blocoNameTaken(name, id)) throw new Error('Já existe um bloco com esse nome.');
      x.name = name;
    }
    if (color) x.color = color;
    persist();
  }
  function moveBloco(id, dir) {
    const i = state.blocos.findIndex(x => x.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= state.blocos.length) return;
    [state.blocos[i], state.blocos[j]] = [state.blocos[j], state.blocos[i]];
    persist();
  }
  const blocoUsage = id => ({ reqs: state.requirements.filter(r => r.bloco === id).length, projects: state.projects.filter(p => p.allocations.some(a => getReq(a.reqId)?.bloco === id)).length });
  function deleteBloco(id) {
    const x = getBloco(id); if (!x) return;
    state.requirements.forEach(r => {
      if (r.bloco !== id) return;
      r.bloco = null; r.updatedAt = now();
      pushHistory(r, { type: 'edit', summary: `Bloco “${x.name}” excluído da configuração`, changes: [{ field: 'bloco', label: 'Bloco', from: id, to: null, names: { [id]: x.name } }] });
    });
    state.blocos = state.blocos.filter(y => y.id !== id);
    state.projects.forEach(p => {
      if (!p.produtos || !p.produtos[id]) return;
      // Os produtos do bloco excluído passam para "Sem bloco", junto com os requisitos dele
      p.produtos.__sem = cleanProdList((p.produtos.__sem || []).concat(p.produtos[id]));
      delete p.produtos[id]; p.updatedAt = now();
    });
    persist();
  }

  /* ----- Produtos afetados (por bloco, dentro do projeto) ----- */
  const produtosOf = (p, blocoKey) => (p && p.produtos && p.produtos[blocoKey || '__sem']) || [];
  function setBlocoProdutos(projectId, blocoKey, list) {
    const p = getProject(projectId); if (!p) return;
    const key = blocoKey || '__sem';
    if (key !== '__sem' && !getBloco(key)) return;
    const clean = cleanProdList(list);
    p.produtos = Object.assign({}, p.produtos || {});
    if (clean.length) p.produtos[key] = clean; else delete p.produtos[key];
    p.updatedAt = now();
    persist();
  }
  /* Produto retirado de UM requisito, só neste projeto (o bloco continua com o produto para os outros requisitos) */
  const prodKey = x => nameKey(x.code || x.name);
  const offList = a => (a && Array.isArray(a.semProd) ? a.semProd : []);
  /** Produtos que valem para o requisito no projeto: os do bloco, menos os retirados deste requisito. */
  function produtosOfReq(p, r) {
    const a = p && r && allocOf(p, r.id), off = new Set(a ? offList(a) : []);
    return produtosOf(p, r && r.bloco || '__sem').filter(x => !off.has(prodKey(x)));
  }
  /** Produtos do bloco que foram retirados deste requisito no projeto. */
  function produtosRetirados(p, r) {
    const a = p && r && allocOf(p, r.id), off = new Set(a ? offList(a) : []);
    return off.size ? produtosOf(p, r.bloco || '__sem').filter(x => off.has(prodKey(x))) : [];
  }
  function setReqProduto(projectId, reqId, key, on) {
    const p = getProject(projectId), r = getReq(reqId), a = p && allocOf(p, reqId);
    if (!a || !r) return;
    const x = produtosOf(p, r.bloco || '__sem').find(y => prodKey(y) === key); if (!x) return;
    const off = new Set(offList(a));
    if (on ? !off.has(key) : off.has(key)) return;
    on ? off.delete(key) : off.add(key);
    a.semProd = [...off]; p.updatedAt = now();
    const label = [x.code, x.name].filter(Boolean).join(' – ');
    pushHistory(r, { type: 'alloc', summary: on ? `Produto ${label} voltou para o requisito no projeto “${p.name}”` : `Produto ${label} retirado do requisito no projeto “${p.name}”`, project: p.name, sections: [] });
    persist();
  }
  /** Produtos usados no projeto (sem repetir), na ordem dos blocos, com os blocos em que aparecem. */
  function projectProdutos(p) {
    const map = new Map();
    if (!p || !p.produtos) return [];
    const keys = state.blocos.map(b => b.id).concat('__sem').filter(k => p.produtos[k]);
    keys.forEach(k => p.produtos[k].forEach(x => {
      const key = nameKey(x.code || x.name);
      if (!map.has(key)) map.set(key, { code: x.code, name: x.name, blocos: [] });
      const m = map.get(key); if (!m.name && x.name) m.name = x.name;
      m.blocos.push(k === '__sem' ? null : k);
    }));
    return [...map.values()].sort((a, b) => String(a.code).localeCompare(String(b.code), 'pt-BR', { numeric: true }));
  }

  /* ----- Prioridades (só dentro do projeto) ----- */
  const prioridadesOf = p => (p && p.prioridades) || [];
  const getPrioridade = (p, id) => prioridadesOf(p).find(x => x.id === id) || null;
  /** Prioridade do requisito neste projeto (objeto) ou null. */
  function prioridadeOf(p, reqId) { const a = p && allocOf(p, reqId); return a && a.prioridade ? getPrioridade(p, a.prioridade) : null; }
  /** Posição da prioridade na lista (0 = mais importante); sem prioridade vai para o fim. */
  const prioRank = (p, reqId) => { const x = prioridadeOf(p, reqId); return x ? prioridadesOf(p).indexOf(x) : 1e6; };
  function prioridadeNameTaken(p, name, excludeId) { return prioridadesOf(p).some(x => x.id !== excludeId && nameKey(x.name) === nameKey(name)); }
  function createPrioridade(projectId, name) {
    const p = getProject(projectId); if (!p) return null;
    name = String(name || '').trim().slice(0, 40);
    if (!name) throw new Error('Informe o nome da prioridade.');
    if (prioridadeNameTaken(p, name)) throw new Error(`Já existe a prioridade “${name}” neste projeto.`);
    p.prioridades = prioridadesOf(p).slice();
    const used = new Set(p.prioridades.map(x => x.color));
    const x = { id: uid(), name, color: PRIO_COLORS.find(c => !used.has(c)) || PRIO_COLORS[p.prioridades.length % PRIO_COLORS.length] };
    p.prioridades.push(x); p.updatedAt = now(); persist();
    return x;
  }
  function updatePrioridade(projectId, id, { name, color }) {
    const p = getProject(projectId), x = getPrioridade(p, id); if (!x) return null;
    if (name !== undefined) {
      name = String(name || '').trim().slice(0, 40);
      if (!name) throw new Error('Informe o nome da prioridade.');
      if (prioridadeNameTaken(p, name, id)) throw new Error(`Já existe a prioridade “${name}” neste projeto.`);
      x.name = name;
    }
    if (color) x.color = color;
    p.updatedAt = now(); persist();
    return x;
  }
  function movePrioridade(projectId, id, dir) {
    const p = getProject(projectId); if (!p) return;
    const list = prioridadesOf(p), i = list.findIndex(x => x.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]]; p.updatedAt = now(); persist();
  }
  function prioridadeUsage(p, id) { return p ? p.allocations.filter(a => a.prioridade === id).length : 0; }
  function deletePrioridade(projectId, id) {
    const p = getProject(projectId), x = getPrioridade(p, id); if (!x) return;
    p.allocations.forEach(a => { if (a.prioridade === id) { a.prioridade = null; const r = getReq(a.reqId); r && pushHistory(r, { type: 'alloc', summary: `Prioridade “${x.name}” excluída do projeto “${p.name}” — requisito ficou sem prioridade`, project: p.name, sections: [] }); } });
    p.prioridades = prioridadesOf(p).filter(y => y.id !== id); p.updatedAt = now(); persist();
  }
  /** Define a prioridade de um ou mais requisitos no projeto (null = sem prioridade). */
  function setPrioridade(projectId, reqIds, prioId) {
    const p = getProject(projectId); if (!p) return 0;
    const x = prioId ? getPrioridade(p, prioId) : null; if (prioId && !x) return 0;
    let n = 0;
    [].concat(reqIds).forEach(rid => {
      const a = allocOf(p, rid), r = getReq(rid); if (!a || !r || (a.prioridade || null) === (prioId || null)) return;
      const prev = a.prioridade ? getPrioridade(p, a.prioridade) : null;
      a.prioridade = prioId || null; n++;
      pushHistory(r, { type: 'edit', summary: `Prioridade no projeto “${p.name}”`, project: p.name, changes: [{ field: 'prioridade', label: `Prioridade no projeto ${p.name}`, from: prev ? prev.name : 'Sem prioridade', to: x ? x.name : 'Sem prioridade' }] });
    });
    if (n) { p.updatedAt = now(); persist(); }
    return n;
  }

  /* ----- Dependências entre requisitos (só dentro do projeto) -----
     a.deps = requisitos de que ESTE depende (precisam ser desenvolvidos antes). */
  const depsOf = (p, reqId) => { const a = p && allocOf(p, reqId); return a && a.deps ? a.deps.filter(id => allocOf(p, id)) : []; };
  const dependentsOf = (p, reqId) => p ? p.allocations.filter(a => (a.deps || []).includes(reqId)).map(a => a.reqId) : [];
  /** Lista de todas as dependências do projeto: { from (depende), to (pré-requisito) }. */
  const dependencyList = p => p ? p.allocations.flatMap(a => depsOf(p, a.reqId).map(to => ({ from: a.reqId, to }))) : [];
  /** Caminho de 'start' até 'goal' seguindo "depende de" (para mostrar o ciclo), ou null. */
  function depPath(p, start, goal) {
    const prev = new Map([[start, null]]), queue = [start];
    while (queue.length) {
      const cur = queue.shift();
      if (cur === goal) { const path = []; for (let x = cur; x !== null; x = prev.get(x)) path.unshift(x); return path; }
      depsOf(p, cur).forEach(n => { if (!prev.has(n)) { prev.set(n, cur); queue.push(n); } });
    }
    return null;
  }
  /** Faz 'from' depender de 'to'. Erro se for o mesmo, se já existir ou se criar um ciclo. */
  function addDependency(projectId, from, to) {
    const p = getProject(projectId), a = p && allocOf(p, from), rf = getReq(from), rt = getReq(to);
    if (!a || !rf || !rt || !allocOf(p, to)) throw new Error('Os dois requisitos precisam estar alocados no projeto.');
    if (from === to) throw new Error('Um requisito não pode depender dele mesmo.');
    if ((a.deps || []).includes(to)) throw new Error(`${rf.code} já depende de ${rt.code}.`);
    const cyc = depPath(p, to, from);
    if (cyc) { const e = new Error(`Isso criaria um ciclo: ${rf.code} → ${cyc.map(id => getReq(id).code).join(' → ')} (cada seta é “depende de”). Um requisito não pode, mesmo indiretamente, depender de quem depende dele.`); e.cycle = cyc; throw e; }
    a.deps = (a.deps || []).concat(to); p.updatedAt = now();
    pushHistory(rf, { type: 'alloc', summary: `No projeto “${p.name}”: passou a depender de ${rt.code} ${rt.name}`, project: p.name, sections: [] });
    pushHistory(rt, { type: 'alloc', summary: `No projeto “${p.name}”: ${rf.code} ${rf.name} passou a depender deste requisito`, project: p.name, sections: [] });
    persist();
  }
  function removeDependency(projectId, from, to) {
    const p = getProject(projectId), a = p && allocOf(p, from); if (!a || !(a.deps || []).includes(to)) return;
    a.deps = a.deps.filter(x => x !== to); p.updatedAt = now();
    const rf = getReq(from), rt = getReq(to);
    rf && rt && pushHistory(rf, { type: 'alloc', summary: `No projeto “${p.name}”: deixou de depender de ${rt.code} ${rt.name}`, project: p.name, sections: [] });
    rf && rt && pushHistory(rt, { type: 'alloc', summary: `No projeto “${p.name}”: ${rf.code} ${rf.name} deixou de depender deste requisito`, project: p.name, sections: [] });
    persist();
  }
  /** Ordem de desenvolvimento dos requisitos que têm dependências: etapas (cada etapa só depende das anteriores).
      Dentro da etapa, pela prioridade. Devolve { steps: [[reqId]], cycle: [reqId] } — cycle só se os dados vierem com ciclo. */
  function devOrder(p) {
    const ids = new Set(); dependencyList(p).forEach(d => { ids.add(d.from); ids.add(d.to); });
    const level = new Map(), steps = [];
    let left = [...ids];
    while (left.length) {
      const ready = left.filter(id => depsOf(p, id).every(d => level.has(d)));
      if (!ready.length) break;
      ready.sort((x, y) => prioRank(p, x) - prioRank(p, y) || String(getReq(x).code).localeCompare(String(getReq(y).code), 'pt-BR', { numeric: true }));
      ready.forEach(id => level.set(id, steps.length));
      steps.push(ready); left = left.filter(id => !level.has(id));
    }
    return { steps, cycle: left };
  }
  /** Avisos: o pré-requisito tem prioridade menor que quem depende dele, ou está no backlog enquanto o outro não está. */
  function dependencyIssues(p) {
    const out = [];
    dependencyList(p).forEach(({ from, to }) => {
      const pf = prioRank(p, from), pt = prioRank(p, to);
      if (pf < pt) out.push({ type: 'prio', from, to });
      if (isBacklog(p, to) && !isBacklog(p, from)) out.push({ type: 'backlog', from, to });
    });
    return out;
  }

  /* ----- Transferir requisitos entre máquinas -----
     O arquivo leva só o requisito "puro": nome, descrição, jornadas, bloco, ramos, sistema core e cotador.
     Fica de fora tudo o que é de projeto (alocação, status, prioridade, backlog) e da máquina de origem
     (histórico, comentários, ids). Jornadas, blocos e ramos vão pelo NOME: em outra máquina os ids são outros.
     Na importação, cada requisito entra no fim da biblioteca com o próximo código (REQ-###). Nomes de
     jornada, bloco ou ramo que não existem aqui ficam pendentes e são resolvidos na tela de importação. */
  const ARQ_REQ = 'requisitos';
  const txt = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
  const nomes = (v, n) => [...new Map((Array.isArray(v) ? v : []).map(x => txt(x, n)).filter(Boolean).map(x => [nameKey(x), x])).values()];

  /** Gera o arquivo com os requisitos (todos ou só os ids informados), na ordem do código. */
  function exportRequirements(ids) {
    const want = ids ? new Set(ids) : null;
    const reqs = state.requirements.filter(r => !want || want.has(r.id))
      .slice().sort((a, b) => (parseInt(String(a.code).replace(/\D/g, ''), 10) || 0) - (parseInt(String(b.code).replace(/\D/g, ''), 10) || 0));
    return JSON.stringify({
      app: 'gap-analysis', tipo: ARQ_REQ, formato: 1, exportadoEm: now(), exportadoPor: author || '',
      requisitos: reqs.map(r => ({
        codigo: r.code, nome: r.name, descricao: r.description || '',
        jornadas: r.sections.map(id => SECTION_MAP[id]?.name).filter(Boolean),
        bloco: getBloco(r.bloco)?.name || '',
        ramos: r.ramos.map(id => getRamo(id)?.name).filter(Boolean),
        core: coreValue(r.core), cotador: coreValue(r.cotador),
      })),
    }, null, 2);
  }

  /** Lê um arquivo de requisitos (ou um backup completo, de qualquer versão) e devolve os requisitos puros. */
  function readRequirementsFile(json) {
    const d = JSON.parse(json);
    if (!d || typeof d !== 'object') throw new Error('Arquivo inválido');
    if (d.app && d.app !== 'gap-analysis') throw new Error('esse arquivo é de outro programa');
    let itens;
    if (d.tipo === ARQ_REQ && Array.isArray(d.requisitos)) {
      itens = d.requisitos.filter(x => x && typeof x === 'object');
    } else if (Array.isArray(d.requirements)) {
      // Backup completo (ou arquivo da equipe): troca os ids das listas pelos nomes
      const lista = (v, base) => new Map((Array.isArray(v) && v.length ? v : base || []).filter(x => x && typeof x === 'object').map(x => [x.id, x.name]));
      const secs = lista(d.sections, DEFAULT_SECTIONS), blocos = lista(d.blocos), ramos = lista(d.ramos);
      itens = d.requirements.filter(r => r && typeof r === 'object').map(r => ({
        codigo: r.code, nome: r.name, descricao: r.description,
        jornadas: (Array.isArray(r.sections) ? r.sections : []).map(id => secs.get(id)).filter(Boolean),
        bloco: blocos.get(r.bloco) || '', ramos: (Array.isArray(r.ramos) ? r.ramos : []).map(id => ramos.get(id)).filter(Boolean),
        core: r.core, cotador: r.cotador,
      }));
    } else throw new Error('o arquivo não tem requisitos do Gap Analysis');
    const out = itens.map(x => ({
      codigo: txt(x.codigo, 20), nome: txt(x.nome, 300), descricao: typeof x.descricao === 'string' ? x.descricao : '',
      jornadas: nomes(x.jornadas, 40), bloco: txt(x.bloco, 80), ramos: nomes(x.ramos, 60),
      core: coreValue(x.core), cotador: coreValue(x.cotador),
    })).filter(x => x.nome);
    if (!out.length) throw new Error('nenhum requisito no arquivo');
    return { itens: out, origem: txt(d.exportadoPor || d.salvoPor, 60), em: okDateStr(d.exportadoEm || d.salvoEm) };
  }
  const okDateStr = v => (typeof v === 'string' && !isNaN(new Date(v).getTime()) ? v : '');

  /** Onde cada nome do arquivo cai aqui: id existente (comparando sem acento/maiúscula) ou pendente. */
  function matchNames(itens) {
    const by = list => new Map(list.map(x => [nameKey(x.name), x.id]));
    const S = by(SECTIONS), B = by(state.blocos), R = by(state.ramos);
    const falta = { sections: new Map(), blocos: new Map(), ramos: new Map() };
    const conta = (m, n) => m.set(nameKey(n), { name: (m.get(nameKey(n)) || {}).name || n, n: ((m.get(nameKey(n)) || {}).n || 0) + 1 });
    itens.forEach(x => {
      x.jornadas.forEach(n => { if (!S.has(nameKey(n))) conta(falta.sections, n); });
      if (x.bloco && !B.has(nameKey(x.bloco))) conta(falta.blocos, x.bloco);
      x.ramos.forEach(n => { if (!R.has(nameKey(n))) conta(falta.ramos, n); });
    });
    const repetido = x => {
      const secs = x.jornadas.map(n => S.get(nameKey(n))).filter(Boolean), bl = x.bloco ? B.get(nameKey(x.bloco)) || '?' + nameKey(x.bloco) : null;
      return state.requirements.find(r => nameKey(r.name) === nameKey(x.nome) && (r.bloco || null) === bl && (r.sections.some(s => secs.includes(s)) || (!secs.length && !r.sections.length)));
    };
    return { S, B, R, falta: { sections: [...falta.sections.values()], blocos: [...falta.blocos.values()], ramos: [...falta.ramos.values()] }, repetido };
  }

  /** Prévia: quantos entram, quantos já existem aqui e o que não existe aqui. */
  function previewRequirementsImport(json) {
    const arq = readRequirementsFile(json), m = matchNames(arq.itens);
    const repetidos = arq.itens.filter(x => m.repetido(x)).map(x => x.nome);
    return { total: arq.itens.length, repetidos, falta: m.falta, origem: arq.origem, em: arq.em };
  }

  /** Importa: cada requisito no fim da biblioteca, com o próximo código. repetidos: 'ignorar' | 'copiar'. */
  function importRequirements(json, { repetidos = 'ignorar', arquivo = '' } = {}) {
    const arq = readRequirementsFile(json), m = matchNames(arq.itens);
    const lote = uid(), em = now(), criados = [], ignorados = [];
    arq.itens.forEach(x => {
      let name = x.nome;
      if (m.repetido(x)) {
        if (repetidos !== 'copiar') { ignorados.push(x.nome); return; }
        let i = 1; const base = x.nome + ' (importado)';
        name = base;
        while (m.repetido(Object.assign({}, x, { nome: name }))) name = `${base} ${++i}`;
      }
      const pend = { sections: x.jornadas.filter(n => !m.S.has(nameKey(n))), bloco: x.bloco && !m.B.has(nameKey(x.bloco)) ? x.bloco : '', ramos: x.ramos.filter(n => !m.R.has(nameKey(n))) };
      state.seq += 1;
      const r = {
        id: uid(), code: 'REQ-' + String(state.seq).padStart(3, '0'), name,
        sections: sectionOrder(x.jornadas.map(n => m.S.get(nameKey(n))).filter(Boolean)),
        ramos: ramoOrder(x.ramos.map(n => m.R.get(nameKey(n))).filter(Boolean)),
        bloco: x.bloco ? m.B.get(nameKey(x.bloco)) || null : null,
        core: x.core, cotador: x.cotador, description: x.descricao,
        createdAt: em, updatedAt: em, history: [], comments: [],
        importacao: { lote, em, arquivo: txt(arquivo, 120), origem: arq.origem, codigoOrigem: x.codigo,
          pendente: pend.sections.length || pend.bloco || pend.ramos.length ? pend : null },
      };
      pushHistory(r, { type: 'create', summary: `Requisito importado${x.codigo ? ` (era ${x.codigo}${arq.origem ? ' de ' + arq.origem : ''})` : ''}`, changes: [] });
      state.requirements.push(r);
      criados.push(r);
    });
    persist();
    return { lote, criados: criados.length, ignorados, pendentes: criados.filter(r => r.importacao.pendente).length };
  }

  const reqsDoLote = lote => state.requirements.filter(r => r.importacao && r.importacao.lote === lote);
  /** Lotes de importação ainda abertos (mais recente primeiro). */
  function importLotes() {
    const by = new Map();
    state.requirements.forEach(r => { const im = r.importacao; if (!im) return; const l = by.get(im.lote) || { lote: im.lote, em: im.em, arquivo: im.arquivo, origem: im.origem, total: 0, pendentes: 0 }; l.total++; if (im.pendente) l.pendentes++; by.set(im.lote, l); });
    return [...by.values()].sort((a, b) => String(b.em).localeCompare(String(a.em)));
  }
  /** Nomes pendentes do lote (que não existem aqui), com quantos requisitos usam cada um. */
  function importPendencias(lote) {
    const out = { sections: new Map(), blocos: new Map(), ramos: new Map() };
    const add = (m, n) => { const k = nameKey(n); m.set(k, { name: (m.get(k) || {}).name || n, n: ((m.get(k) || {}).n || 0) + 1 }); };
    reqsDoLote(lote).forEach(r => { const p = r.importacao.pendente; if (!p) return; p.sections.forEach(n => add(out.sections, n)); if (p.bloco) add(out.blocos, p.bloco); p.ramos.forEach(n => add(out.ramos, n)); });
    return { sections: [...out.sections.values()], blocos: [...out.blocos.values()], ramos: [...out.ramos.values()] };
  }

  /** Resolve os nomes pendentes do lote. decisoes: { sections|blocos|ramos: { [nome]: 'criar' | 'ignorar' | <id existente> } }. */
  function resolveImportacao(lote, decisoes) {
    const alvo = {};
    const criar = { sections: n => createSection(n), blocos: n => createBloco(n), ramos: n => createRamo(n) };
    const existe = { sections: id => SECTION_MAP[id], blocos: id => getBloco(id), ramos: id => getRamo(id) };
    const taken = { sections: n => SECTIONS.find(x => nameKey(x.name) === nameKey(n)), blocos: n => state.blocos.find(x => nameKey(x.name) === nameKey(n)), ramos: n => state.ramos.find(x => nameKey(x.name) === nameKey(n)) };
    ['sections', 'blocos', 'ramos'].forEach(k => {
      alvo[k] = new Map();
      Object.entries((decisoes && decisoes[k]) || {}).forEach(([nome, d]) => {
        let id = null;
        if (d === 'criar') { const t = taken[k](nome); id = t ? t.id : criar[k](nome).id; }
        else if (d && d !== 'ignorar' && existe[k](d)) id = d;
        alvo[k].set(nameKey(nome), id);
      });
    });
    let n = 0;
    reqsDoLote(lote).forEach(r => {
      const p = r.importacao.pendente; if (!p) return;
      const has = (k, nome) => alvo[k].has(nameKey(nome));
      const secs = p.sections.filter(x => has('sections', x)).map(x => alvo.sections.get(nameKey(x))).filter(Boolean);
      const ramos = p.ramos.filter(x => has('ramos', x)).map(x => alvo.ramos.get(nameKey(x))).filter(Boolean);
      const bloco = p.bloco && has('blocos', p.bloco) ? alvo.blocos.get(nameKey(p.bloco)) : undefined;
      const changes = [];
      if (secs.length) { const to = sectionOrder([...new Set(r.sections.concat(secs))]); changes.push({ field: 'sections', label: 'Jornada', from: r.sections.slice(), to }); r.sections = to; }
      if (ramos.length) { const to = ramoOrder([...new Set(r.ramos.concat(ramos))]); changes.push({ field: 'ramos', label: 'Ramo', from: r.ramos.slice(), to }); r.ramos = to; }
      if (bloco) { changes.push({ field: 'bloco', label: 'Bloco', from: r.bloco || null, to: bloco, names: { [bloco]: getBloco(bloco)?.name } }); r.bloco = bloco; }
      const resto = { sections: p.sections.filter(x => !has('sections', x)), bloco: p.bloco && !has('blocos', p.bloco) ? p.bloco : '', ramos: p.ramos.filter(x => !has('ramos', x)) };
      r.importacao.pendente = resto.sections.length || resto.bloco || resto.ramos.length ? resto : null;
      if (changes.length) { r.updatedAt = now(); pushHistory(r, { type: 'edit', summary: 'Ajuste da importação', changes }); n++; }
    });
    persist();
    return n;
  }

  /** Edição em lote dos requisitos importados (ou quaisquer). acao: { bloco, addSec, delSec, addRamo, delRamo, core, cotador } */
  function bulkEditRequirements(ids, acao) {
    let ok = 0; const erros = [];
    ids.forEach(id => {
      const r = getReq(id); if (!r) return;
      let secs = r.sections.slice(), ramos = r.ramos.slice();
      if (acao.addSec) secs = secs.concat(acao.addSec);
      if (acao.delSec) secs = secs.filter(s => s !== acao.delSec);
      if (acao.addRamo) ramos = ramos.concat(acao.addRamo);
      if (acao.delRamo) ramos = ramos.filter(s => s !== acao.delRamo);
      try {
        const res = updateRequirement(id, { name: r.name, description: r.description, sections: [...new Set(secs)], ramos: [...new Set(ramos)],
          bloco: acao.bloco !== undefined ? (acao.bloco || null) : undefined, core: acao.core, cotador: acao.cotador });
        if (res && res.changed) ok++;
      } catch (e) { erros.push(`${r.code} ${r.name}: ${e.message}`); }
    });
    return { ok, erros };
  }

  /** Fecha o lote: tira a marca de importado (o histórico continua). Pendências que sobraram são descartadas. */
  function concluirImportacao(lote) { reqsDoLote(lote).forEach(r => { delete r.importacao; }); persist(); }

  /* ----- Backup ----- */
  /* O backup leva o formato dos dados e a data; "app" identifica o arquivo. */
  function exportData() {
    return JSON.stringify(Object.assign({ app: 'gap-analysis', formato: state.formato, exportadoEm: now() }, state), null, 2);
  }
  /** Importa um backup de qualquer versão da ferramenta. Devolve de qual formato ele veio e o que foi ajustado. */
  function importData(json) {
    const data = JSON.parse(json);
    if (!data || !Array.isArray(data.requirements) || !Array.isArray(data.projects)) throw new Error('Arquivo inválido');
    if (data.app && data.app !== 'gap-analysis') throw new Error('esse arquivo é de outro programa');
    state = normalize(data);
    const info = Object.assign({}, ultimaLeitura, { versaoOrigem: FORMATOS[ultimaLeitura.formatoOrigem] || '' });
    syncSections();
    persist();
    return info;
  }
  function resetAll() { state = empty(); syncSections(); persist(); }

  /* ----- Dados de exemplo ----- */
  function seed() {
    const [AU, RE, VI] = ['Auto', 'Residencial', 'Vida'].map(n => (state.ramos.find(x => ramoKey(x.name) === ramoKey(n)) || createRamo(n)).id);
    const RAMOS_DE = { 3: [AU, RE], 4: [AU, RE, VI], 9: [AU, RE], 10: [AU, RE], 11: [AU] };
    const BL = {};
    ['Dados do segurado', 'Dados do corretor', 'Dados do risco', 'Dados do item', 'Coberturas', 'Prêmio e pagamento', 'Vigência e emissão', 'Documentos e comunicação', 'Controles e auditoria']
      .forEach(n => { BL[n] = (state.blocos.find(x => nameKey(x.name) === nameKey(n)) || createBloco(n)).id; });
    const BLOCO_DE = ['Dados do segurado', 'Dados do segurado', 'Vigência e emissão', 'Prêmio e pagamento', 'Coberturas', 'Prêmio e pagamento', 'Documentos e comunicação',
      'Vigência e emissão', 'Dados do segurado', 'Vigência e emissão', 'Documentos e comunicação', 'Prêmio e pagamento', 'Documentos e comunicação', 'Documentos e comunicação', 'Controles e auditoria'];
    let seedIdx = 0;
    // Se já houver um requisito igual (mesmo nome, tipo e bloco), reaproveita em vez de parar no meio com erro
    const mk = args => { const c = findNameConflict(args.name, args.sections, null, getBloco(args.bloco) ? args.bloco : null); return c ? c.req : createRequirement(args); };
    const R = (name, sections, description) => { const i = seedIdx++; return mk({ name, sections, description, ramos: RAMOS_DE[i] || [], bloco: BL[BLOCO_DE[i]] }); };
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
    mk({ name: 'Vistoria prévia do veículo', sections: ['proposta'], ramos: [AU], bloco: BL['Dados do item'], description: 'Agendar vistoria do veículo antes da emissão quando o veículo não tiver seguro anterior ou estiver há mais de 30 dias sem cobertura.' });
    mk({ name: 'Declaração pessoal de saúde', sections: ['proposta'], ramos: [VI], bloco: BL['Dados do risco'], description: 'Questionário de saúde obrigatório para capitais acima do limite de aceitação automática.' });
    const a = createProject({ name: 'Seguro Auto 2026', description: 'Especificação do novo fluxo de emissão do produto Auto.', ramos: [AU] });
    const b = createProject({ name: 'Residencial Digital', description: 'Jornada 100% digital para o produto Residencial.', ramos: [RE] });
    [[0, 'all'], [1, 'all'], [2, 'all'], [3, 'all'], [4, ['cotacao', 'proposta']], [5, 'all'], [7, 'all'], [9, 'all'], [11, 'all'], [12, 'all']]
      .forEach(([i, s]) => setAllocation(a.id, reqs[i].id, s === 'all' ? reqs[i].sections : s, { silent: true }));
    [[0, ['cotacao', 'proposta', 'apolice']], [1, 'all'], [2, 'all'], [3, ['cotacao']], [4, 'all'], [6, 'all'], [7, 'all'], [8, 'all'], [10, 'all'], [13, 'all']]
      .forEach(([i, s]) => setAllocation(b.id, reqs[i].id, s === 'all' ? reqs[i].sections : s, { silent: true }));
    // Blocos de corretor, item e risco (alguns ainda em gap nos projetos)
    const X = (name, sections, ramos, bloco, description) => mk({ name, sections, ramos, bloco: BL[bloco], description });
    const cor1 = X('Nome do corretor', ['cotacao', 'proposta', 'apolice', 'impressao'], [], 'Dados do corretor', 'Preenchido a partir do cadastro do corretor logado. Exibir na impressão da apólice.');
    const cor2 = X('Código SUSEP do corretor', ['cotacao', 'proposta', 'apolice'], [], 'Dados do corretor', 'Validar o código SUSEP ativo na base de corretores antes de emitir.');
    X('Percentual de comissão', ['cotacao', 'proposta'], [], 'Dados do corretor', 'Permitir ajuste da comissão dentro da faixa do produto, com reflexo no prêmio.');
    const it1 = X('Placa e chassi do veículo', ['cotacao', 'proposta', 'apolice', 'impressao'], [AU], 'Dados do item', 'Placa no padrão Mercosul ou antigo; chassi com 17 caracteres. Consultar a base de veículos.');
    const ri1 = X('CEP de pernoite', ['cotacao', 'proposta'], [AU], 'Dados do risco', 'CEP onde o veículo pernoita: entra no cálculo do fator de risco regional.');
    const ri2 = X('Endereço do imóvel segurado', ['cotacao', 'proposta', 'apolice', 'impressao'], [RE], 'Dados do risco', 'Endereço completo com CEP, número e complemento. Validar pelo serviço de CEP.');
    setAllocation(a.id, cor1.id, cor1.sections, { silent: true });
    setAllocation(a.id, it1.id, it1.sections, { silent: true });
    setAllocation(a.id, ri1.id, ['cotacao'], { silent: true });
    setAllocation(b.id, cor1.id, ['cotacao', 'proposta'], { silent: true });
    setAllocation(b.id, cor2.id, cor2.sections, { silent: true });
    setAllocation(b.id, ri2.id, ri2.sections, { silent: true });
    persist();
  }

  window.Store = {
    SECTIONS, SECTION_MAP, sectionOrder, coreValue, coreLabel, devSummary, setCore,
    SECTION_COLORS, createSection, updateSection, moveSection, deleteSection, sectionUsage, sectionNameTaken,
    REQ_STATUS, STATUS_MAP, statusSummary, statusOf, setStatus, setCotador, addComment, deleteComment,
    setBacklog, isBacklog, backlogOf, togglePauta, clearPauta,
    PRIO_COLORS, prioridadesOf, getPrioridade, prioridadeOf, prioRank, prioridadeNameTaken, createPrioridade, updatePrioridade, movePrioridade, prioridadeUsage, deletePrioridade, setPrioridade,
    depsOf, dependentsOf, dependencyList, depPath, addDependency, removeDependency, devOrder, dependencyIssues,
    get state() { return state; },
    subscribe: fn => (listeners.add(fn), () => listeners.delete(fn)),
    getReq, getProject, projectsOfReq, allocOf, coverage, compare,
    createRequirement, updateRequirement, deleteRequirement, duplicateRequirement, findNameConflict, sameNameOtherTypes,
    createProject, updateProject, duplicateProject, deleteProject, setContratacao,
    setAllocation, bulkAllocate, bulkUnallocate, applyAllocations,
    produtosOf, setBlocoProdutos, projectProdutos, prodKey, produtosOfReq, produtosRetirados, setReqProduto,
    exportData, importData, resetAll, seed,
    exportRequirements, readRequirementsFile, previewRequirementsImport, importRequirements, importLotes, importPendencias, resolveImportacao, bulkEditRequirements, concluirImportacao,
    FORMATO_ATUAL, FORMATOS, detectarFormato, get ultimaLeitura() { return ultimaLeitura; },
    replaceData, useTeamStorage, setAuthor,
    getRamo, ramoOrder, appliesTo, scopeOf, outOfScope, createRamo, updateRamo, moveRamo, deleteRamo, ramoUsage, ramoNameTaken, RAMO_COLORS,
    getBloco, blocoIndex, byBloco, blockMatrix, createBloco, updateBloco, moveBloco, deleteBloco, blocoUsage, blocoNameTaken, BLOCO_COLORS,
    get author() { return author; },
    get isTeamStorage() { return STORAGE_KEY === TEAM_CACHE_KEY; },
    TEAM_NAME_KEY,
  };
})();
