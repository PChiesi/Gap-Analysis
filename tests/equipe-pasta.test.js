/* Testes: pasta da equipe com várias pessoas gravando ao mesmo tempo.
   Uso: node tests/equipe-pasta.test.js   (só Node 18+, sem dependências)

   Cada "computador" roda o store.js e o team.js num ambiente próprio (localStorage separado),
   todos apontando para a mesma pasta falsa, que imita a pasta do SharePoint sincronizada pelo OneDrive. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const AMOSTRA9 = path.join(__dirname, 'amostras-backup', 'formato-9-v1.4-c8caafe.json');

/* Relógio comum a todos os computadores: cada leitura anda 1 s (as horas nunca empatam por acaso) */
let relogio = Date.UTC(2026, 11, 15, 12, 0, 0);
const RealDate = Date;
function FakeDate(...a) { if (!(this instanceof FakeDate)) return new RealDate(relogio).toString(); return a.length ? new RealDate(...a) : new RealDate(relogio += 1000); }
FakeDate.prototype = RealDate.prototype; FakeDate.now = () => (relogio += 1000); FakeDate.UTC = RealDate.UTC; FakeDate.parse = RealDate.parse;

/* Pasta falsa: nome → { text, t } */
function pastaFalsa(nome = 'Equipe Gap') {
  const files = new Map(); let t = 1;
  const fh = n => ({
    kind: 'file', name: n,
    getFile: async () => { const f = files.get(n); return { lastModified: f.t, text: async () => f.text }; },
    createWritable: async () => ({ write: async x => { files.get(n).text = x; files.get(n).t = t++; }, close: async () => {} }),
  });
  return {
    files, name: nome, kind: 'directory',
    async *entries() { for (const n of [...files.keys()]) yield [n, fh(n)]; },
    getFileHandle: async (n, { create = false } = {}) => {
      if (!files.has(n)) { if (!create) throw Object.assign(new Error('não existe'), { name: 'NotFoundError' }); files.set(n, { text: '', t: t++ }); }
      return fh(n);
    },
    queryPermission: async () => 'granted', requestPermission: async () => 'granted',
    escrever(n, obj) { files.set(n, { text: typeof obj === 'string' ? obj : JSON.stringify(obj), t: t++ }); },
  };
}

function computador(nome, { storage = {} } = {}) {
  const m = new Map(Object.entries(storage));
  let n = 0;
  const ctx = {
    console, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, Date: FakeDate,
    localStorage: { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) },
    crypto: { randomUUID: () => `${nome.toLowerCase()}-${++n}` },
    UI: { toast() {} }, addEventListener() {}, document: { hidden: false }, Math, JSON,
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('assets/js/store.js'), ctx, { filename: 'store.js' });
  vm.runInContext(read('assets/js/team.js'), ctx, { filename: 'team.js' });
  const eventos = [];
  ctx.Team.on((type, detail) => eventos.push([type, detail]));
  ctx.Store.setAuthor(nome);
  return { nome, Store: ctx.Store, Team: ctx.Team, storage: m, eventos };
}
const J = x => JSON.stringify(x);
const dados = c => { const d = JSON.parse(c.Store.exportData()); delete d.exportadoEm; return d; };
function difere(a, b, p = '') {
  if (J(a) === J(b)) return null;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = difere(a[k], b[k], p + '.' + k); if (d) return d; }
  }
  return `${p}: ${String(J(a)).slice(0, 120)} ≠ ${String(J(b)).slice(0, 120)}`;
}
const iguais = (x, y) => { const d = difere(dados(x), dados(y)); assert.ok(!d, `${x.nome} × ${y.nome} diferentes em ${d}`); };
const req = (c, nome) => c.Store.state.requirements.find(r => r.name === nome);
async function syncTodos(...cs) { for (let i = 0; i < 2; i++) for (const c of cs) await c.Team.sync(); }

let falhas = 0, total = 0;
async function teste(nome, fn) {
  total++;
  try { await fn(); console.log('  ok   ' + nome); }
  catch (e) { falhas++; console.log('  FALHOU ' + nome + '\n         ' + String(e.stack || e.message).split('\n').slice(0, 6).join('\n         ')); }
}

async function main() {
  console.log('\nPasta da equipe: um arquivo por computador');

  await teste('quem cria leva os dados; quem entra recebe tudo; cada um grava só o seu arquivo', async () => {
    const pasta = pastaFalsa(), ana = computador('Ana'), bruno = computador('Bruno');
    ana.Store.seed();
    await ana.Team.useFolder(pasta, { copy: true });
    await bruno.Team.useFolder(pasta, { copy: true }); // pasta já tem dados: Bruno não leva os dele (não tinha nada)
    assert.strictEqual(bruno.Store.state.requirements.length, ana.Store.state.requirements.length);
    assert.strictEqual(J(dados(bruno).requirements), J(dados(ana).requirements));
    const nomes = [...pasta.files.keys()].sort();
    assert.strictEqual(nomes.length, 2, nomes.join(', '));
    assert.ok(nomes.every(n => /^gap-analysis-equipe--(ana|bruno)-[a-z0-9]{6}\.json$/.test(n)), nomes.join(', '));
  });

  await teste('duas pessoas mexendo ao mesmo tempo em requisitos diferentes: as duas alterações ficam', async () => {
    const pasta = pastaFalsa(), ana = computador('Ana'), bruno = computador('Bruno');
    ana.Store.seed(); await ana.Team.useFolder(pasta, { copy: true }); await bruno.Team.useFolder(pasta);
    const [r1, r2] = ana.Store.state.requirements;
    ana.Store.updateRequirement(r1.id, { name: r1.name + ' (Ana)', sections: r1.sections, description: r1.description });
    bruno.Store.updateRequirement(r2.id, { name: r2.name + ' (Bruno)', sections: r2.sections, description: r2.description });
    await ana.Team.sync(); await bruno.Team.sync(); // os dois gravam antes de ler o do outro
    await syncTodos(ana, bruno);
    for (const c of [ana, bruno]) {
      assert.ok(c.Store.getReq(r1.id).name.endsWith('(Ana)'), c.nome + ' perdeu a alteração da Ana');
      assert.ok(c.Store.getReq(r2.id).name.endsWith('(Bruno)'), c.nome + ' perdeu a alteração do Bruno');
    }
    iguais(ana, bruno);
    assert.strictEqual(pasta.files.size, 2, 'nenhuma cópia em conflito');
  });

  await teste('o mesmo requisito alterado pelos dois: fica o mais recente, com o histórico dos dois e aviso', async () => {
    const pasta = pastaFalsa(), ana = computador('Ana'), bruno = computador('Bruno');
    ana.Store.seed(); await ana.Team.useFolder(pasta, { copy: true }); await bruno.Team.useFolder(pasta);
    const r = ana.Store.state.requirements[0];
    ana.Store.updateRequirement(r.id, { name: 'Versão da Ana', sections: r.sections, description: r.description });
    await ana.Team.sync();
    bruno.Store.updateRequirement(r.id, { name: 'Versão do Bruno', sections: r.sections, description: r.description });
    await bruno.Team.sync(); await syncTodos(ana, bruno);
    for (const c of [ana, bruno]) {
      const x = c.Store.getReq(r.id);
      assert.strictEqual(x.name, 'Versão do Bruno', c.nome);
      const resumos = x.history.map(h => h.summary + ' ' + (h.by || '')).join(' | ');
      assert.ok(x.history.some(h => h.by === 'Ana') && x.history.some(h => h.by === 'Bruno'), 'históricos: ' + resumos);
    }
    assert.ok(bruno.eventos.some(([t]) => t === 'conflict'), 'Bruno é avisado do conflito');
    iguais(ana, bruno);
  });

  await teste('apagar vale para todos, mesmo com o arquivo do colega ainda trazendo o item', async () => {
    const pasta = pastaFalsa(), ana = computador('Ana'), bruno = computador('Bruno');
    ana.Store.seed(); await ana.Team.useFolder(pasta, { copy: true }); await bruno.Team.useFolder(pasta);
    const r = ana.Store.state.requirements[2];
    ana.Store.deleteRequirement(r.id);
    await syncTodos(ana, bruno);
    assert.ok(!bruno.Store.getReq(r.id), 'Bruno ainda tem o requisito apagado');
    assert.ok(!ana.Store.getReq(r.id), 'voltou para a Ana');
    assert.ok(!JSON.parse([...pasta.files.values()].map(f => f.text).find(t => t.includes('"dono": "Bruno"'))).requirements.some(x => x.id === r.id));
  });

  await teste('arquivo do colega vazio, ilegível ou sumido (OneDrive baixando) não apaga nada', async () => {
    const pasta = pastaFalsa(), ana = computador('Ana'), bruno = computador('Bruno');
    ana.Store.seed(); await ana.Team.useFolder(pasta, { copy: true }); await bruno.Team.useFolder(pasta);
    const antes = J(dados(bruno));
    const arqAna = [...pasta.files.keys()].find(n => n.includes('--ana-'));
    pasta.escrever(arqAna, ''); await bruno.Team.sync();
    pasta.escrever(arqAna, '{"app":"gap-analysis","requirements":[{"id":'); await bruno.Team.sync();
    pasta.files.delete(arqAna); await bruno.Team.sync();
    assert.strictEqual(J(dados(bruno)), antes);
  });

  await teste('dois requisitos novos com o mesmo código ao mesmo tempo: os dois ficam, um ganha o próximo código', async () => {
    const pasta = pastaFalsa(), ana = computador('Ana'), bruno = computador('Bruno');
    ana.Store.seed(); await ana.Team.useFolder(pasta, { copy: true }); await bruno.Team.useFolder(pasta);
    const a = ana.Store.createRequirement({ name: 'Novo da Ana', sections: ['cotacao'] });
    const b = bruno.Store.createRequirement({ name: 'Novo do Bruno', sections: ['cotacao'] });
    assert.strictEqual(a.code, b.code);
    await ana.Team.sync(); await bruno.Team.sync(); await syncTodos(ana, bruno);
    for (const c of [ana, bruno]) {
      const x = req(c, 'Novo da Ana'), y = req(c, 'Novo do Bruno');
      assert.ok(x && y, c.nome);
      assert.notStrictEqual(x.code, y.code);
    }
    iguais(ana, bruno);
  });

  await teste('jornada criada e ordem dos blocos mudada por um aparecem para o outro', async () => {
    const pasta = pastaFalsa(), ana = computador('Ana'), bruno = computador('Bruno');
    ana.Store.seed(); ana.Store.createBloco('Bloco X'); ana.Store.createBloco('Bloco Y');
    await ana.Team.useFolder(pasta, { copy: true }); await bruno.Team.useFolder(pasta);
    const j = ana.Store.createSection('Jornada nova');
    const y = ana.Store.state.blocos.find(x => x.name === 'Bloco Y'); ana.Store.moveBloco(y.id, -1);
    await syncTodos(ana, bruno);
    assert.ok(bruno.Store.state.sections.some(x => x.id === j.id && x.name === 'Jornada nova'));
    assert.strictEqual(J(bruno.Store.state.blocos.map(x => x.name)), J(ana.Store.state.blocos.map(x => x.name)));
  });

  await teste('depois de sincronizar, ninguém regrava o arquivo à toa', async () => {
    const pasta = pastaFalsa(), ana = computador('Ana'), bruno = computador('Bruno');
    ana.Store.seed(); await ana.Team.useFolder(pasta, { copy: true }); await bruno.Team.useFolder(pasta);
    await syncTodos(ana, bruno);
    const t = J([...pasta.files.values()].map(f => f.t));
    await syncTodos(ana, bruno, ana, bruno);
    assert.strictEqual(J([...pasta.files.values()].map(f => f.t)), t);
  });

  await teste('três pessoas, 60 alterações aleatórias e sincronizações fora de ordem: todos terminam iguais', async () => {
    let semente = 7; const rnd = n => { semente = (semente * 16807) % 2147483647; return semente % n; };
    const pasta = pastaFalsa(), cs = ['Ana', 'Bruno', 'Carla'].map(n => computador(n));
    cs[0].Store.seed(); await cs[0].Team.useFolder(pasta, { copy: true });
    for (const c of cs.slice(1)) await c.Team.useFolder(pasta);
    const criados = new Set(), apagados = new Set();
    for (let i = 0; i < 60; i++) {
      const c = cs[rnd(3)], S = c.Store, reqs = S.state.requirements, p = S.state.projects[rnd(S.state.projects.length)];
      const r = reqs[rnd(reqs.length)], op = rnd(6);
      if (op === 0) { const x = S.createRequirement({ name: `Req ${c.nome} ${i}`, sections: ['cotacao', 'proposta'] }); criados.add(x.id); }
      else if (op === 1 && r) S.updateRequirement(r.id, { name: r.name + '*', sections: r.sections, description: r.description + ' ' + i });
      else if (op === 2 && r && reqs.length > 5) { S.deleteRequirement(r.id); apagados.add(r.id); }
      else if (op === 3 && r && p) S.setAllocation(p.id, r.id, r.sections);
      else if (op === 4 && r && p && S.allocOf(p, r.id)) S.setStatus(p.id, r.id, ['aprovacao', 'revisao', 'completo'][rnd(3)]);
      else if (op === 5 && r) S.addComment(r.id, 'Comentário ' + i);
      if (rnd(3) === 0) await cs[rnd(3)].Team.sync();
    }
    await syncTodos(...cs); await syncTodos(...cs);
    iguais(cs[0], cs[1]); iguais(cs[1], cs[2]);
    const ids = new Set(cs[0].Store.state.requirements.map(r => r.id));
    criados.forEach(id => { if (!apagados.has(id)) assert.ok(ids.has(id), 'sumiu um requisito criado: ' + id); });
    apagados.forEach(id => assert.ok(!ids.has(id) || [...cs].some(c => c.Store.getReq(id)), 'apagado'));
    assert.strictEqual(pasta.files.size, 3);
    const codigos = cs[0].Store.state.requirements.map(r => r.code);
    assert.strictEqual(new Set(codigos).size, codigos.length, 'códigos REQ repetidos');
  });

  console.log('\nVindo da forma antiga (um arquivo para todos)');

  const amostra = JSON.parse(fs.readFileSync(AMOSTRA9, 'utf8'));

  await teste('o arquivo único antigo e as cópias em conflito do OneDrive são lidos: nada se perde', async () => {
    const pasta = pastaFalsa();
    const antigo = JSON.parse(J(amostra)); antigo.app = 'gap-analysis'; antigo.versao = 1; delete antigo.sections; // a v1.4 gravava sem as jornadas
    const copia = JSON.parse(J(antigo));
    const r = copia.requirements[5]; r.name = 'Alterado só na cópia em conflito'; r.updatedAt = '2026-12-14T10:00:00.000Z';
    copia.requirements.push(Object.assign({}, copia.requirements[6], { id: 'so-na-copia', code: 'REQ-900', name: 'Criado só na cópia', updatedAt: '2026-12-14T10:00:00.000Z', history: [] }));
    pasta.escrever('gap-analysis-equipe.json', antigo);
    pasta.escrever('gap-analysis-equipe-NOTEBOOK-ANA.json', copia);
    const carla = computador('Carla');
    await carla.Team.useFolder(pasta);
    assert.strictEqual(carla.Store.getReq(r.id).name, 'Alterado só na cópia em conflito');
    assert.ok(carla.Store.getReq('so-na-copia'), 'o requisito criado na cópia em conflito');
    assert.strictEqual(carla.Store.state.requirements.length, amostra.requirements.length + 1);
    assert.strictEqual(carla.Store.state.projects.length, amostra.projects.length);
  });

  await teste('mesmo código no arquivo antigo e na cópia em conflito: o criado depois ganha o próximo número, igual em todos', async () => {
    const pasta = pastaFalsa(), a = JSON.parse(J(amostra)); a.app = 'gap-analysis';
    const b = JSON.parse(J(a));
    a.requirements.push(Object.assign({}, a.requirements[0], { id: 'da-ana', code: 'REQ-500', name: 'Da Ana', createdAt: '2026-12-14T10:00:00.000Z', updatedAt: '2026-12-14T10:00:00.000Z', history: [] }));
    b.requirements.push(Object.assign({}, b.requirements[0], { id: 'do-bruno', code: 'REQ-500', name: 'Do Bruno', createdAt: '2026-12-14T10:00:05.000Z', updatedAt: '2026-12-14T10:00:05.000Z', history: [] }));
    pasta.escrever('gap-analysis-equipe.json', a); pasta.escrever('gap-analysis-equipe-PC-BRUNO.json', b);
    const carla = computador('Carla'), dani = computador('Dani');
    await carla.Team.useFolder(pasta); await dani.Team.useFolder(pasta); await syncTodos(carla, dani);
    for (const c of [carla, dani]) {
      assert.strictEqual(c.Store.getReq('da-ana').code, 'REQ-500', c.nome);
      assert.strictEqual(c.Store.getReq('do-bruno').code, 'REQ-501', c.nome);
      assert.ok(c.Store.getReq('do-bruno').history.some(h => /REQ-500 para REQ-501/.test(h.summary)));
    }
    iguais(carla, dani);
  });

  await teste('quem já estava conectado pela forma antiga escolhe a pasta e não perde o que tinha', async () => {
    const pasta = pastaFalsa();
    const antigo = JSON.parse(J(amostra)); antigo.app = 'gap-analysis';
    pasta.escrever('gap-analysis-equipe.json', antigo);
    // Dados da equipe guardados neste computador, com uma alteração que não chegou ao arquivo
    const cache = JSON.parse(J(amostra));
    const r = cache.requirements[7]; r.name = 'Alteração que ficou só aqui'; r.updatedAt = '2026-12-15T09:00:00.000Z';
    const dani = computador('Dani', { storage: { 'gap-analysis:team-name': 'gap-analysis-equipe.json', 'gap-analysis:team-cache': J(cache) } });
    await dani.Team.init();
    assert.ok(dani.Team.status.antigo || !dani.Team.status.hasHandle);
    await dani.Team.useFolder(pasta);
    assert.strictEqual(dani.Store.getReq(r.id).name, 'Alteração que ficou só aqui');
    // E a alteração chega para quem entra depois
    const eva = computador('Eva'); await eva.Team.useFolder(pasta);
    assert.strictEqual(eva.Store.getReq(r.id).name, 'Alteração que ficou só aqui');
  });

  await teste('item apagado na pasta nova não volta por causa do arquivo antigo', async () => {
    const pasta = pastaFalsa();
    pasta.escrever('gap-analysis-equipe.json', Object.assign({ app: 'gap-analysis' }, amostra));
    const ana = computador('Ana'); await ana.Team.useFolder(pasta);
    const bruno = computador('Bruno'); await bruno.Team.useFolder(pasta);
    const r = ana.Store.state.requirements[10];
    ana.Store.deleteRequirement(r.id);
    await syncTodos(ana, bruno);
    const carla = computador('Carla'); await carla.Team.useFolder(pasta);
    for (const c of [ana, bruno, carla]) assert.ok(!c.Store.getReq(r.id), c.nome);
  });

  console.log(`\n${total - falhas} de ${total} testes passaram.`);
  process.exit(falhas ? 1 : 0);
}
main();
