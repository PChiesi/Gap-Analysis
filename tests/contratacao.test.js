/* Testes: apresentação de contratação (contas, o que não foi informado, dados salvos).
   Uso: node tests/contratacao.test.js   (só Node 18+, sem dependências) */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const read = f => fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8');
function app(m = new Map()) {
  let n = 0;
  const ctx = { console, setTimeout, clearTimeout, TextEncoder, UI: { toast() {}, normalizeText: s => s.toLowerCase() }, crypto: { randomUUID: () => 'id-' + m.size + '-' + (++n) },
    localStorage: { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) } };
  ctx.window = ctx; vm.createContext(ctx);
  ['store', 'status', 'contratacao'].forEach(f => vm.runInContext(read(`assets/js/${f}.js`), ctx, { filename: f + '.js' }));
  return ctx;
}
let falhas = 0, total = 0;
const teste = (nome, fn) => { total++; try { fn(); console.log('  ok   ' + nome); } catch (e) { falhas++; console.log('  FALHOU ' + nome + '\n         ' + e.message); } };
/** 4 requisitos: core não / core sim, cotador não / os dois sim / sem marcação; mais um no backlog. */
function projeto(ctx) {
  const S = ctx.Store, sec = S.SECTIONS[0].id, p = S.createProject({ name: 'Piloto' });
  [[false, null], [true, false], [true, true], [null, null], [false, false]].forEach(([core, cotador], i) => {
    const r = S.createRequirement({ name: 'R' + i, sections: [sec], description: '', core, cotador });
    S.setAllocation(p.id, r.id, [sec]); if (i === 4) S.setBacklog(p.id, r.id, true);
  });
  return p;
}
const textos = slides => slides.flat().filter(s => s.t === 'text').flatMap(s => s.paras.flat().map(r => r.s)).join('\n');

teste('conta o que falta por sistema, sem o backlog', () => {
  const ctx = app(), p = projeto(ctx), c = a => { const m = ctx.Contratacao.model(p, { alvo: a }); return [m.falta.length, m.atende, m.ni, m.total].join(); };
  assert.deepStrictEqual([c('core'), c('cotador'), c('ambos')], ['1,2,1,4', '1,1,2,4', '2,1,1,4']);
});
teste('ganho líquido e retorno', () => {
  const ctx = app(), p = projeto(ctx), m = ctx.Contratacao.model(p, { investimento: '100 mil', mensal: '2.000', horas: '100', custoHora: '80', ganho: '4.000' });
  assert.deepStrictEqual([m.ganho, m.liquido, m.payback], [12000, 10000, 10]);
  assert.strictEqual(ctx.Contratacao.model(p, { investimento: '100', mensal: '90', ganho: '50' }).payback, null);
});
teste('sem valores informados, nenhum valor em reais nos slides', () => {
  const ctx = app(), p = projeto(ctx);
  assert.ok(!/R\$|NaN|undefined|null/.test(textos(ctx.Contratacao.slides(p))));
  assert.ok(!/NaN|undefined/.test(textos(ctx.Contratacao.slides(p, { investimento: 'abc', prazo: '-1' }))));
});
teste('projeto sem nada faltando não quebra', () => {
  const ctx = app(), p = ctx.Store.createProject({ name: 'Vazio' });
  assert.ok(!/NaN|undefined/.test(textos(ctx.Contratacao.slides(p))));
});
teste('o que foi informado continua salvo ao reabrir a ferramenta e no backup', () => {
  const m = new Map(), ctx = app(m), p = projeto(ctx);
  ctx.Store.setContratacao(p.id, { investimento: '250 mil', pedido: ' Aprovar ', outro: 'x' });
  const espera = { investimento: '250 mil', pedido: 'Aprovar' }, ver = s => JSON.parse(JSON.stringify(s.state.projects[0].contratacao));
  const de = app(m).Store; assert.strictEqual(de.state.requirements.length, 5); assert.deepStrictEqual(ver(de), espera);
  const outro = app().Store; outro.importData(ctx.Store.exportData()); assert.deepStrictEqual(ver(outro), espera);
});
console.log(`\n${total - falhas} de ${total} testes passaram.`);
process.exit(falhas ? 1 : 0);
