/* Testes: exportar e importar requisitos entre máquinas.
   Uso: node tests/transferir-requisitos.test.js   (só Node 18+, sem dependências) */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

function maquina(nome) {
  const m = new Map(); let n = 0;
  const ctx = {
    console, localStorage: { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) },
    crypto: { randomUUID: () => `${nome}-${++n}` }, UI: { toast() {} },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read('assets/js/store.js'), ctx, { filename: 'store.js' });
  ctx.Store.setAuthor(nome);
  return ctx.Store;
}
const clone = x => JSON.parse(JSON.stringify(x));
const num = c => parseInt(String(c).replace(/\D/g, ''), 10);

let falhas = 0, total = 0;
function teste(nome, fn) {
  total++;
  try { fn(); console.log('  ok   ' + nome); }
  catch (e) { falhas++; console.log('  FALHOU ' + nome + '\n         ' + String(e.stack || e.message).split('\n').slice(0, 5).join('\n         ')); }
}

/* Máquina de origem com personalizações: jornada, bloco e ramo que o destino não tem */
function origem() {
  const A = maquina('ana');
  A.seed();
  const j = A.createSection('Sinistro'), b = A.createBloco('Dados do sinistro'), ra = A.createRamo('Transporte');
  const r1 = A.createRequirement({ name: 'Data do sinistro', sections: [j.id, 'cotacao'], bloco: b.id, ramos: [ra.id], description: '<p>Data em que o <b>sinistro</b> ocorreu.</p>', core: true, cotador: false });
  const r2 = A.createRequirement({ name: 'Causa do sinistro', sections: [j.id], bloco: b.id, description: 'Lista de causas.' });
  A.setStatus(A.state.projects[0].id, A.state.requirements[0].id, 'completo');
  A.addComment(r1.id, 'Comentário que não deve ir');
  return { A, j, b, ra, r1, r2 };
}

console.log('\nExportar');

teste('o arquivo leva só o requisito puro: sem projetos, histórico, comentários nem ids', () => {
  const { A } = origem();
  const d = JSON.parse(A.exportRequirements());
  assert.strictEqual(d.tipo, 'requisitos');
  assert.strictEqual(d.requisitos.length, A.state.requirements.length);
  const campos = new Set(d.requisitos.flatMap(Object.keys));
  assert.deepStrictEqual([...campos].sort(), ['bloco', 'codigo', 'core', 'cotador', 'descricao', 'jornadas', 'nome', 'ramos']);
  const s = JSON.stringify(d);
  ['projects', 'allocations', 'history', 'comments', 'status', 'ana-'].forEach(t => assert.ok(!s.includes(`"${t}`) && !s.includes(t + '1"'), 'vazou ' + t));
  const x = d.requisitos.find(r => r.nome === 'Data do sinistro');
  assert.deepStrictEqual(clone(x.jornadas), ['Cotação', 'Sinistro']);
  assert.strictEqual(x.bloco, 'Dados do sinistro');
  assert.deepStrictEqual(clone(x.ramos), ['Transporte']);
  assert.strictEqual(x.core, true); assert.strictEqual(x.cotador, false);
});

teste('dá para exportar só alguns requisitos', () => {
  const { A, r1, r2 } = origem();
  const d = JSON.parse(A.exportRequirements([r2.id, r1.id]));
  assert.deepStrictEqual(d.requisitos.map(x => x.nome), ['Data do sinistro', 'Causa do sinistro']);
});

console.log('\nImportar');

teste('entram no fim da biblioteca, com a numeração seguindo o último criado aqui', () => {
  const { A } = origem();
  const B = maquina('bruno'); B.seed();
  B.deleteRequirement(B.state.requirements[B.state.requirements.length - 1].id); // o último código não é reaproveitado
  const antes = B.state.requirements.map(r => r.id), seq = B.state.seq;
  const res = B.importRequirements(A.exportRequirements(), { repetidos: 'copiar' });
  assert.strictEqual(res.criados, A.state.requirements.length);
  const novos = B.state.requirements.slice(antes.length);
  assert.deepStrictEqual(clone(B.state.requirements.slice(0, antes.length).map(r => r.id)), clone(antes), 'os de antes continuam no lugar');
  novos.forEach((r, i) => assert.strictEqual(r.code, 'REQ-' + String(seq + 1 + i).padStart(3, '0')));
  // mesma ordem da origem
  assert.deepStrictEqual(clone(novos.map(r => r.importacao.codigoOrigem)), clone(A.state.requirements.map(r => r.code)));
  assert.ok(novos.every(r => r.history.length === 1 && /importado/.test(r.history[0].summary) && r.comments.length === 0));
});

teste('nomes iguais (sem diferença de acento ou maiúscula) usam o que já existe aqui', () => {
  const { A, r1 } = origem();
  const B = maquina('bruno');
  const j = B.createSection('SINISTRO'), b = B.createBloco('dados do sinistro'), ra = B.createRamo('transporte');
  const res = B.importRequirements(A.exportRequirements([r1.id]));
  assert.strictEqual(res.pendentes, 0);
  const r = B.state.requirements[0];
  assert.deepStrictEqual(clone(r.sections), ['cotacao', j.id]);
  assert.strictEqual(r.bloco, b.id); assert.deepStrictEqual(clone(r.ramos), [ra.id]);
  assert.strictEqual(r.importacao.pendente, null);
});

teste('o que não existe aqui fica pendente e é resolvido em lote: criar, usar outro ou não usar', () => {
  const { A } = origem();
  const B = maquina('bruno'); B.seed();
  const outro = B.createBloco('Ocorrência');
  const res = B.importRequirements(A.exportRequirements(), { repetidos: 'copiar' });
  assert.strictEqual(res.pendentes, 2);
  const pend = B.importPendencias(res.lote);
  assert.deepStrictEqual(clone(pend.sections), [{ name: 'Sinistro', n: 2 }]);
  assert.deepStrictEqual(clone(pend.blocos), [{ name: 'Dados do sinistro', n: 2 }]);
  assert.deepStrictEqual(clone(pend.ramos), [{ name: 'Transporte', n: 1 }]);
  const alterados = B.resolveImportacao(res.lote, { sections: { Sinistro: 'criar' }, blocos: { 'Dados do sinistro': outro.id }, ramos: { Transporte: 'ignorar' } });
  assert.strictEqual(alterados, 2);
  const nova = B.state.sections.find(x => x.name === 'Sinistro');
  assert.ok(nova, 'jornada criada');
  const ds = B.state.requirements.find(r => r.name === 'Data do sinistro');
  assert.deepStrictEqual(clone(ds.sections), ['cotacao', nova.id]);
  assert.strictEqual(ds.bloco, outro.id);
  assert.deepStrictEqual(clone(ds.ramos), []);
  assert.strictEqual(ds.importacao.pendente, null);
  assert.deepStrictEqual(clone(B.importPendencias(res.lote)), { sections: [], blocos: [], ramos: [] });
  assert.ok(ds.history.some(h => h.summary === 'Ajuste da importação'));
});

teste('requisitos que já existem aqui: ignorados por padrão ou importados como cópia', () => {
  const { A } = origem();
  const B = maquina('bruno'); B.seed();
  const n = B.state.requirements.length;
  const pv = B.previewRequirementsImport(A.exportRequirements());
  assert.strictEqual(pv.repetidos.length, n, 'os do exemplo são os mesmos nas duas máquinas');
  const r1 = B.importRequirements(A.exportRequirements());
  assert.strictEqual(r1.ignorados.length, n); assert.strictEqual(r1.criados, 2);
  const C = maquina('carla'); C.seed();
  C.importRequirements(A.exportRequirements(), { repetidos: 'copiar' });
  assert.strictEqual(C.state.requirements.filter(r => / \(importado\)$/.test(r.name)).length, n);
  const nomes = C.state.requirements.map(r => r.name + '|' + r.bloco + '|' + r.sections.join());
  assert.strictEqual(new Set(nomes).size, nomes.length);
});

teste('aceita também um backup completo (de qualquer versão) como origem dos requisitos', () => {
  const backup = read('tests/amostras-backup/formato-1-v1.0-8975149.json');
  const B = maquina('bruno');
  const res = B.importRequirements(backup);
  assert.strictEqual(res.criados, JSON.parse(backup).requirements.length);
  assert.ok(B.state.requirements.every(r => r.sections.length), 'jornadas padrão reconhecidas');
  assert.strictEqual(B.state.projects.length, 0, 'projetos não vêm junto');
});

teste('ajuste em lote: bloco, jornada, ramo, core e cotador nos selecionados', () => {
  const { A } = origem();
  const B = maquina('bruno'); B.seed();
  const res = B.importRequirements(A.exportRequirements(), { repetidos: 'ignorar' });
  B.resolveImportacao(res.lote, { sections: { Sinistro: 'criar' }, blocos: { 'Dados do sinistro': 'criar' }, ramos: { Transporte: 'criar' } });
  const ids = B.state.requirements.filter(r => r.importacao && r.importacao.lote === res.lote).map(r => r.id);
  const bl = B.state.blocos[0].id, ramo = B.state.ramos[0].id;
  const out = B.bulkEditRequirements(ids, { bloco: bl, addSec: 'proposta', addRamo: ramo, core: false, cotador: true });
  assert.strictEqual(out.ok, 2); assert.deepStrictEqual(clone(out.erros), []);
  ids.forEach(id => { const r = B.getReq(id); assert.strictEqual(r.bloco, bl); assert.ok(r.sections.includes('proposta')); assert.ok(r.ramos.includes(ramo)); assert.strictEqual(r.core, false); assert.strictEqual(r.cotador, true); });
  B.bulkEditRequirements(ids, { delSec: 'proposta' });
  ids.forEach(id => assert.ok(!B.getReq(id).sections.includes('proposta')));
  B.concluirImportacao(res.lote);
  assert.ok(ids.every(id => !B.getReq(id).importacao));
  assert.strictEqual(B.importLotes().length, 0);
});

teste('a marca de importado vai no backup (formato 10) e volta igual', () => {
  const { A } = origem();
  const B = maquina('bruno');
  B.importRequirements(A.exportRequirements());
  const exp = JSON.parse(B.exportData());
  assert.strictEqual(exp.formato, 10);
  const C = maquina('carla'); const info = C.importData(JSON.stringify(exp));
  assert.strictEqual(info.formatoOrigem, 10);
  assert.deepStrictEqual(clone(C.state.requirements.map(r => r.importacao)), clone(B.state.requirements.map(r => r.importacao)));
  assert.strictEqual(C.importLotes().length, 1);
});

teste('arquivo de outro programa ou sem requisitos é recusado', () => {
  const B = maquina('bruno');
  assert.throws(() => B.importRequirements(JSON.stringify({ app: 'roadmap', requisitos: [] })), /outro programa/);
  assert.throws(() => B.importRequirements(JSON.stringify({ tipo: 'requisitos', requisitos: [] })), /nenhum requisito/);
  assert.throws(() => B.importRequirements('{"x":1}'), /não tem requisitos/);
  assert.strictEqual(B.state.requirements.length, 0);
});

console.log(`\n${total - falhas} de ${total} testes passaram.`);
process.exit(falhas ? 1 : 0);
