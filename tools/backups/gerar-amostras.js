/* Gera amostras de backup de cada formato antigo do Gap Analysis.
   Para cada commit da lista, roda o store.js (e o exemplo de Transporte, se existir)
   daquela versão em Node, cria dados que usam todos os campos da época e salva
   o "Exportar backup" em tests/amostras-backup/.
   Formato novo? Acrescente o último commit dele em FORMATOS (depois de publicar a versão).
   Uso: node tools/backups/gerar-amostras.js [--todos <pasta>]
   (--todos: um arquivo por commit que mexeu no store.js, na pasta indicada; precisa do histórico do git) */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(ROOT, 'tests', 'amostras-backup');
const git = cmd => execSync('git ' + cmd, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });

/* Último commit de cada formato (o formato muda quando um campo novo passa a ser gravado). */
const FORMATOS = [
  { formato: 1, commit: '8975149', versao: 'v1.0', o_que: 'requisitos, projetos e alocações; histórico' },
  { formato: 2, commit: 'bebe7d4', versao: 'v1.1', o_que: '+ ramos (lista e nos requisitos/projetos)' },
  { formato: 3, commit: 'aca774c', versao: 'v1.1', o_que: '+ blocos (lista e bloco do requisito)' },
  { formato: 4, commit: 'ca93169', versao: 'v1.2', o_que: '+ produtos afetados por bloco no projeto' },
  { formato: 5, commit: '8f04772', versao: 'v1.2', o_que: '+ existe no sistema core' },
  { formato: 6, commit: 'ce24bdf', versao: 'v1.3', o_que: '+ jornadas configuráveis, cotador, status no requisito, comentários, backlog, pauta' },
  { formato: 7, commit: 'd466260', versao: 'v1.3', o_que: 'status passa para a alocação (por projeto)' },
  { formato: 8, commit: '2a7c871', versao: 'v1.3', o_que: '+ produto retirado de um requisito no projeto (semProd)' },
  { formato: 9, commit: 'c8caafe', versao: 'v1.4', o_que: '+ prioridades e dependências por projeto' },
];

function fakeEnv() {
  const store = new Map();
  const localStorage = {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
  };
  let n = 0;
  const crypto = { randomUUID: () => 'id-' + (++n).toString(36).padStart(6, '0') + '-amostra' };
  const UI = { toast() {}, normalizeText: s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase() };
  const ctx = { console, localStorage, crypto, UI, Date, Math, JSON, Set, Map, Array, Object, String, Number, Error, parseInt, isNaN };
  ctx.window = ctx;
  return vm.createContext(ctx);
}

/* Data fixa para as amostras serem iguais a cada geração */
function fixDates(ctx) {
  vm.runInContext(`(function(){ const RealDate = Date; let t = RealDate.UTC(2026, 11, 1, 12, 0, 0);
    function D(...a) { if (!(this instanceof D)) return new RealDate(t).toString(); return a.length ? new RealDate(...a) : new RealDate(t += 1000); }
    D.prototype = RealDate.prototype; D.now = () => (t += 1000); D.UTC = RealDate.UTC; D.parse = RealDate.parse; Date = D; })();`, ctx);
}

function run(commit) {
  const ctx = fakeEnv();
  fixDates(ctx);
  const files = git(`ls-tree --name-only ${commit} assets/js/`).split('\n');
  vm.runInContext(git(`show ${commit}:assets/js/store.js`), ctx, { filename: `${commit}/store.js` });
  const S = ctx.Store;
  S.seed();
  if (files.includes('assets/js/seed-transporte.js')) {
    vm.runInContext(git(`show ${commit}:assets/js/seed-transporte.js`), ctx, { filename: `${commit}/seed-transporte.js` });
    ctx.SeedTransporte.run();
  }
  tour(S);
  return S.exportData();
}

/* Usa cada função que existia na versão, para que o backup tenha todos os campos da época. */
function tour(S) {
  const st = S.state, has = f => typeof S[f] === 'function';
  const reqs = st.requirements, [pa, pb] = st.projects;
  const r0 = reqs[0], r1 = reqs[1], r2 = reqs[2];
  if (has('setAuthor')) S.setAuthor('Pessoa da amostra');
  let ramo = null, bloco = null;
  if (has('createRamo')) ramo = S.createRamo('Ramo da amostra');
  if (has('createBloco')) bloco = S.createBloco('Bloco da amostra');
  if (has('createSection')) S.createSection('Jornada da amostra');
  // Edição com histórico (nome, descrição, jornadas e, quando existirem, ramo e bloco)
  const upd = { name: r0.name + ' (editado)', sections: r0.sections, description: '<p>Descrição <strong>editada</strong> na amostra.</p>' };
  if (ramo) upd.ramos = [ramo.id];
  if (bloco) upd.bloco = bloco.id;
  S.updateRequirement(r0.id, upd);
  const novo = S.createRequirement(Object.assign({ name: 'Requisito criado na amostra', sections: [st.sections ? st.sections[0].id : 'cotacao'], description: 'Texto simples antigo, sem HTML.' },
    ramo ? { ramos: [ramo.id] } : {}, bloco ? { bloco: bloco.id } : {}));
  S.setAllocation(pa.id, novo.id, novo.sections);
  if (has('duplicateProject')) S.duplicateProject(pb.id);
  if (has('setCore')) { S.setCore(r1.id, true); S.setCore(r2.id, false); }
  if (has('setCotador')) { S.setCotador(r1.id, false); S.setCotador(r2.id, true); }
  if (has('setStatus')) {
    if (S.setStatus.length === 2) { S.setStatus(r1.id, 'aprovacao'); S.setStatus(novo.id, 'completo'); }
    else { S.setStatus(pa.id, r1.id, 'revisao'); S.setStatus(pa.id, novo.id, 'completo'); S.setStatus(pb.id, r1.id, 'aprovacao'); }
  }
  if (has('addComment')) { S.addComment(r1.id, 'Comentário da amostra'); S.addComment(r1.id, 'Comentário na reunião', { projectId: pa.id, meeting: true }); }
  const alocA = pa.allocations.map(a => a.reqId);
  if (has('setBacklog')) S.setBacklog(pa.id, alocA[1], true);
  if (has('togglePauta')) S.togglePauta(pa.id, alocA[0], true);
  if (has('setBlocoProdutos') && bloco) {
    S.setBlocoProdutos(pa.id, bloco.id, [{ code: '0101', name: 'Produto amostra A' }, { code: '0102', name: 'Produto amostra B' }]);
    if (has('setReqProduto')) S.setReqProduto(pa.id, r0.id, '0102', false);
  }
  if (has('createPrioridade')) {
    const p1 = S.createPrioridade(pa.id, 'Prioridade 1'); S.createPrioridade(pa.id, 'MVP');
    S.setPrioridade(pa.id, [alocA[0], alocA[2]], p1.id);
    S.addDependency(pa.id, alocA[0], alocA[2]);
  }
}

const todos = process.argv.includes('--todos');
const destino = todos ? path.resolve(process.argv[process.argv.indexOf('--todos') + 1] || path.join(ROOT, 'tmp-amostras')) : OUT;
const lista = todos
  ? git('log --reverse --format=%h -- assets/js/store.js').trim().split('\n').map(c => ({ commit: c }))
  : FORMATOS;
fs.mkdirSync(destino, { recursive: true });
lista.forEach(f => {
  const json = run(f.commit);
  const nome = f.formato ? `formato-${f.formato}-${f.versao}-${f.commit}.json` : `commit-${f.commit}.json`;
  fs.writeFileSync(path.join(destino, nome), json + '\n');
  const d = JSON.parse(json);
  console.log(nome.padEnd(36), `${d.requirements.length} requisitos, ${d.projects.length} projetos`, f.o_que ? '· ' + f.o_que : '');
});
