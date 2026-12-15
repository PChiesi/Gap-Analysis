/* Testes: backups de todas as versões antigas entram na versão atual sem perder dados.
   Uso: node tests/importar-backups.test.js   (só Node 18+, sem dependências)

   As amostras de tests/amostras-backup/ foram geradas rodando o código de cada versão antiga
   (tools/backups/gerar-amostras.js). Para cada uma, o teste importa com o código atual e confere,
   campo a campo, que tudo o que estava no arquivo continua nos dados — as únicas mudanças aceitas
   são as migrações documentadas (ex.: status do requisito que passou para o projeto). */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const AMOSTRAS = path.join(__dirname, 'amostras-backup');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

/* Ambiente mínimo de navegador para o store.js (e o team.js) */
function app({ storage = {}, team = false } = {}) {
  const m = new Map(Object.entries(storage));
  let n = 0;
  const ctx = {
    console, setTimeout, clearTimeout, setInterval: () => 0,
    localStorage: { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) },
    crypto: { randomUUID: () => 'teste-' + (++n) },
    UI: { toast() {} },
    addEventListener() {}, document: { hidden: false },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('assets/js/store.js'), ctx, { filename: 'store.js' });
  if (team) vm.runInContext(read('assets/js/team.js'), ctx, { filename: 'team.js' });
  return { Store: ctx.Store, Team: ctx.Team, storage: m };
}
const clone = x => JSON.parse(JSON.stringify(x));

/* Tudo o que está em "antes" precisa estar em "depois" (listas de itens são comparadas pelo id). */
function perdas(antes, depois, p = '', out = []) {
  if (Array.isArray(antes)) {
    if (!Array.isArray(depois)) { out.push(`${p}: era lista, virou ${JSON.stringify(depois)}`); return out; }
    const chave = antes.every(x => x && typeof x === 'object' && x.id) ? 'id' : antes.every(x => x && typeof x === 'object' && x.reqId) ? 'reqId' : null;
    if (chave) antes.forEach(x => { const y = depois.find(z => z && z[chave] === x[chave]); if (!y) out.push(`${p}[${x[chave]}] sumiu`); else perdas(x, y, `${p}[${x.code || x.name || x[chave]}]`, out); });
    else antes.forEach((x, i) => perdas(x, depois[i], `${p}[${i}]`, out));
  } else if (antes && typeof antes === 'object') {
    if (!depois || typeof depois !== 'object') { out.push(`${p}: sumiu`); return out; }
    Object.keys(antes).forEach(k => perdas(antes[k], depois[k], `${p}.${k}`, out));
  } else if (antes !== depois) out.push(`${p}: ${JSON.stringify(antes)} → ${JSON.stringify(depois)}`);
  return out;
}

let falhas = 0, total = 0;
function teste(nome, fn) {
  total++;
  try { fn(); console.log('  ok   ' + nome); }
  catch (e) { falhas++; console.log('  FALHOU ' + nome + '\n         ' + String(e.message).split('\n').join('\n         ')); }
}

const amostras = fs.readdirSync(AMOSTRAS).filter(f => /^formato-\d+-.*\.json$/.test(f))
  .sort((a, b) => parseInt(a.split('-')[1], 10) - parseInt(b.split('-')[1], 10));

console.log(`\nBackups de cada versão antiga (${amostras.length} formatos)`);
assert.ok(amostras.length >= 9, 'faltam amostras em tests/amostras-backup');

amostras.forEach(arquivo => {
  const formato = parseInt(arquivo.split('-')[1], 10);
  const texto = fs.readFileSync(path.join(AMOSTRAS, arquivo), 'utf8');
  const original = JSON.parse(texto);

  teste(`${arquivo}: importa, reconhece o formato ${formato} e não perde nada`, () => {
    const { Store } = app();
    const info = Store.importData(texto);
    assert.strictEqual(info.formatoOrigem, formato, `formato detectado ${info.formatoOrigem}`);
    assert.strictEqual(info.formatoAtual, Store.FORMATO_ATUAL);
    const depois = JSON.parse(Store.exportData());
    assert.strictEqual(depois.formato, Store.FORMATO_ATUAL);
    assert.strictEqual(depois.requirements.length, original.requirements.length, 'quantidade de requisitos');
    assert.strictEqual(depois.projects.length, original.projects.length, 'quantidade de projetos');
    // Migração aceita: até o formato 6 o status ficava no requisito; agora fica em cada projeto
    const esperado = clone(original);
    if (formato === 6) esperado.requirements.forEach(r => { delete r.status; });
    const lista = perdas(esperado, depois);
    assert.strictEqual(lista.length, 0, `${lista.length} campos perdidos ou alterados:\n${lista.slice(0, 10).join('\n')}`);
  });

  teste(`${arquivo}: importar o que foi exportado dá o mesmo resultado`, () => {
    const a = app().Store; a.importData(texto);
    const exp1 = JSON.parse(a.exportData());
    const b = app().Store; const info = b.importData(JSON.stringify(exp1));
    const exp2 = JSON.parse(b.exportData());
    delete exp1.exportadoEm; delete exp2.exportadoEm;
    assert.deepStrictEqual(exp2, exp1);
    assert.strictEqual(info.formatoOrigem, a.FORMATO_ATUAL);
    assert.deepStrictEqual(clone(info.migracoes), []);
  });

  teste(`${arquivo}: dados antigos guardados no navegador também são migrados ao abrir`, () => {
    const { Store } = app({ storage: { 'gap-analysis:v1': texto } });
    assert.strictEqual(Store.state.requirements.length, original.requirements.length);
    assert.strictEqual(Store.state.formato, Store.FORMATO_ATUAL);
    const esperado = clone(original);
    if (formato === 6) esperado.requirements.forEach(r => { delete r.status; });
    assert.strictEqual(perdas(esperado, JSON.parse(Store.exportData())).join('\n'), '');
  });
});

console.log('\nMigrações específicas');

teste('formato 6 → status do requisito passa para cada projeto em que ele está', () => {
  const arquivo = amostras.find(f => f.startsWith('formato-6-'));
  const original = JSON.parse(fs.readFileSync(path.join(AMOSTRAS, arquivo), 'utf8'));
  const { Store } = app(); Store.importData(JSON.stringify(original));
  let conferidos = 0;
  original.projects.forEach(p => p.allocations.forEach(a => {
    const r = original.requirements.find(x => x.id === a.reqId);
    const novo = Store.getProject(p.id).allocations.find(x => x.reqId === a.reqId);
    assert.strictEqual(novo.status, r.status || 'definicao', `${r.code} em ${p.name}`);
    conferidos++;
  }));
  assert.ok(conferidos > 100, 'poucas alocações conferidas');
  assert.ok(original.requirements.some(r => r.status && r.status !== 'definicao'), 'a amostra precisa ter status diferentes do padrão');
});

teste('formato 6 → requisito sem projeto guarda o status antigo no histórico', () => {
  const arquivo = amostras.find(f => f.startsWith('formato-6-'));
  const d = JSON.parse(fs.readFileSync(path.join(AMOSTRAS, arquivo), 'utf8'));
  const r = d.requirements.find(x => x.status === 'aprovacao') || d.requirements[0];
  r.status = 'aprovacao';
  d.projects.forEach(p => { p.allocations = p.allocations.filter(a => a.reqId !== r.id); p.pauta = (p.pauta || []).filter(x => x !== r.id); });
  const { Store } = app(); const info = Store.importData(JSON.stringify(d));
  const h = Store.getReq(r.id).history[0];
  assert.ok(/Status anterior.*Em aprovação/.test(h.summary), h.summary);
  assert.ok(info.avisos.some(a => a.includes('histórico')), 'aviso para a pessoa');
  // Abrir de novo não repete a anotação
  const exp = Store.exportData(); const b = app().Store; b.importData(exp);
  assert.strictEqual(b.getReq(r.id).history.filter(x => /Status anterior/.test(x.summary)).length, 1);
});

teste('formato 1 (v1.0) → recebe jornadas padrão, ramos, blocos e campos novos vazios', () => {
  const arquivo = amostras.find(f => f.startsWith('formato-1-'));
  const { Store } = app(); const info = Store.importData(fs.readFileSync(path.join(AMOSTRAS, arquivo), 'utf8'));
  assert.deepStrictEqual(clone(Store.state.sections.map(x => x.id)), ['cotacao', 'proposta', 'apolice', 'endosso', 'renovacao', 'impressao', 'outros']);
  assert.strictEqual(info.migracoes.length, Store.FORMATO_ATUAL - 1, info.migracoes.join(', '));
  Store.state.requirements.forEach(r => { assert.deepStrictEqual(clone(r.ramos), []); assert.strictEqual(r.bloco, null); assert.strictEqual(r.core, null); assert.strictEqual(r.cotador, null); });
  Store.state.projects.forEach(p => p.allocations.forEach(a => { assert.strictEqual(a.status, 'definicao'); assert.deepStrictEqual(clone(a.deps), []); assert.strictEqual(a.prioridade, null); }));
});

console.log('\nArquivos sem a lista de jornadas e de versões mais novas');

teste('arquivo sem a lista de jornadas (arquivo da equipe até a v1.4) não tira a jornada dos requisitos', () => {
  const arquivo = amostras.find(f => f.startsWith('formato-9-'));
  const d = JSON.parse(fs.readFileSync(path.join(AMOSTRAS, arquivo), 'utf8'));
  const custom = d.sections.find(x => x.name === 'Jornada da amostra');
  assert.ok(custom, 'a amostra precisa ter uma jornada criada');
  const r = d.requirements[3]; r.sections.push(custom.id);
  const p = d.projects.find(x => x.allocations.some(a => a.reqId === r.id)); p.allocations.find(a => a.reqId === r.id).sections.push(custom.id);
  // Este navegador conhece a jornada: ela volta com o nome certo
  const um = app().Store; um.importData(JSON.stringify(d));
  const semLista = clone(d); delete semLista.sections;
  const info = um.importData(JSON.stringify(semLista));
  assert.ok(um.getReq(r.id).sections.includes(custom.id), 'o requisito perdeu a jornada');
  assert.ok(um.getProject(p.id).allocations.find(a => a.reqId === r.id).sections.includes(custom.id), 'a alocação perdeu a jornada');
  assert.strictEqual(um.state.sections.find(x => x.id === custom.id).name, 'Jornada da amostra');
  assert.ok(info.avisos.length >= 1);
  // Navegador que nunca viu a jornada: ela volta como "Jornada recuperada"
  const dois = app().Store; dois.importData(JSON.stringify(semLista));
  assert.ok(dois.getReq(r.id).sections.includes(custom.id));
  assert.strictEqual(dois.state.sections.find(x => x.id === custom.id).name, 'Jornada recuperada');
});

teste('backup de uma versão mais nova da ferramenta entra sem descartar campos desconhecidos', () => {
  const arquivo = amostras.find(f => f.startsWith('formato-9-'));
  const d = JSON.parse(fs.readFileSync(path.join(AMOSTRAS, arquivo), 'utf8'));
  d.formato = 99; d.campoFuturo = { x: 1 }; d.requirements[0].campoFuturo = 'mantém'; d.projects[0].allocations[0].campoFuturo = 7;
  const { Store } = app(); const info = Store.importData(JSON.stringify(d));
  assert.strictEqual(info.formatoOrigem, 99);
  assert.ok(info.avisos.some(a => a.includes('mais nova')));
  const exp = JSON.parse(Store.exportData());
  assert.strictEqual(exp.formato, 99, 'não rebaixa o formato');
  assert.deepStrictEqual(exp.campoFuturo, { x: 1 });
  assert.strictEqual(exp.requirements[0].campoFuturo, 'mantém');
  assert.strictEqual(exp.projects[0].allocations[0].campoFuturo, 7);
});

teste('backup exportado traz app e formato; arquivo de outro programa é recusado', () => {
  const { Store } = app(); Store.seed();
  const exp = JSON.parse(Store.exportData());
  assert.strictEqual(exp.app, 'gap-analysis');
  assert.strictEqual(exp.formato, Store.FORMATO_ATUAL);
  assert.ok(exp.exportadoEm);
  assert.throws(() => Store.importData(JSON.stringify({ app: 'roadmap', requirements: [], projects: [] })), /outro programa/);
  assert.throws(() => Store.importData('{"x":1}'), /inválido/);
});

console.log('\nArquivo da equipe');

function arquivoFalso(conteudo) {
  const f = { texto: conteudo, t: 1 };
  return {
    f, name: 'equipe.json',
    getFile: async () => ({ lastModified: f.t, text: async () => f.texto }),
    createWritable: async () => ({ write: async x => { f.texto = x; f.t++; }, close: async () => {} }),
    queryPermission: async () => 'granted', requestPermission: async () => 'granted',
  };
}

async function testesEquipe() {
  const arquivo = amostras.find(f => f.startsWith('formato-9-'));
  const d = JSON.parse(fs.readFileSync(path.join(AMOSTRAS, arquivo), 'utf8'));
  const custom = d.sections.find(x => x.name === 'Jornada da amostra');
  d.requirements[3].sections.push(custom.id);

  await testeAsync('arquivo da equipe agora leva as jornadas (configuráveis desde a v1.3)', async () => {
    const { Store, Team } = app({ team: true });
    Store.importData(JSON.stringify(d));
    const h = arquivoFalso('');
    await Team.useHandle(h, { novo: true, copy: true, picked: true });
    const gravado = JSON.parse(h.f.texto);
    assert.strictEqual(gravado.formato, Store.FORMATO_ATUAL);
    assert.ok(Array.isArray(gravado.sections) && gravado.sections.some(x => x.id === custom.id), 'jornadas fora do arquivo da equipe');
    // Outra pessoa abre o arquivo e recebe a jornada criada
    const outra = app({ team: true });
    await outra.Team.useHandle(arquivoFalso(h.f.texto), { picked: true });
    assert.ok(outra.Store.state.sections.some(x => x.id === custom.id && x.name === 'Jornada da amostra'));
    assert.ok(outra.Store.getReq(d.requirements[3].id).sections.includes(custom.id));
  });

  await testeAsync('arquivo da equipe antigo (sem jornadas) não apaga as jornadas de quem já tem', async () => {
    const { Store, Team } = app({ team: true });
    Store.importData(JSON.stringify(d));
    const antigo = clone(d); delete antigo.sections; antigo.app = 'gap-analysis'; antigo.versao = 1;
    const h = arquivoFalso(JSON.stringify(antigo));
    await Team.useHandle(h, { novo: false, copy: false, picked: true });
    // Ao entrar na equipe a pessoa começa com os dados do arquivo; a jornada usada volta pelo histórico deste navegador
    assert.ok(Store.getReq(d.requirements[3].id).sections.includes(custom.id), 'o requisito perdeu a jornada');
    assert.ok(Store.state.sections.some(x => x.id === custom.id && x.name === 'Jornada da amostra'));
    const gravado = JSON.parse(h.f.texto);
    assert.ok(Array.isArray(gravado.sections) && gravado.sections.some(x => x.id === custom.id), 'o arquivo passa a ter as jornadas');
    // Nova sincronização com o arquivo antigo de outro computador: continua tudo
    h.f.texto = JSON.stringify(antigo); h.f.t++;
    await Team.sync();
    assert.ok(Store.state.sections.some(x => x.id === custom.id));
    assert.ok(Store.getReq(d.requirements[3].id).sections.includes(custom.id));
  });
}

async function testeAsync(nome, fn) {
  total++;
  try { await fn(); console.log('  ok   ' + nome); }
  catch (e) { falhas++; console.log('  FALHOU ' + nome + '\n         ' + String(e.stack || e.message).split('\n').slice(0, 6).join('\n         ')); }
}

testesEquipe().then(() => {
  console.log(`\n${total - falhas} de ${total} testes passaram.`);
  process.exit(falhas ? 1 : 0);
});
