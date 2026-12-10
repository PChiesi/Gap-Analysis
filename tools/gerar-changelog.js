#!/usr/bin/env node
/* Gera CHANGELOG.md a partir de assets/js/manual.js (mesma fonte da tela Histórico de alterações).
   Uso:  node tools/gerar-changelog.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.resolve(__dirname, '..');
const ctx = { window: {}, localStorage: { getItem: () => null, setItem() {} } };
vm.runInNewContext(fs.readFileSync(path.join(root, 'assets/js/manual.js'), 'utf8'), ctx);
const M = ctx.window.Manual;
const TIPO = { novo: 'Novo', melhoria: 'Melhoria', correcao: 'Correção' };
const titulo = id => (M.SECOES.find(s => s.id === id) || {}).titulo;
const br = iso => iso.split('-').reverse().join('/');
let out = '# Histórico de alterações\n\nTudo o que mudou no Gap Analysis, versão por versão (do mais recente para o mais antigo).\n'
  + 'O mesmo conteúdo aparece na ferramenta em **Manual › Histórico de alterações** (`#/manual/historico`).\n'
  + 'Gerado por `node tools/gerar-changelog.js` a partir de `assets/js/manual.js` — edite lá, não aqui.\n';
M.HISTORICO.forEach(v => {
  out += `\n## v${v.versao} — ${br(v.data)} · ${v.titulo}\n\n`;
  v.itens.forEach(x => { out += `- **${TIPO[x.tipo]}:** ${x.texto}${x.secao ? ` _(Manual: ${titulo(x.secao)})_` : ''}\n`; });
});
fs.writeFileSync(path.join(root, 'CHANGELOG.md'), out);
console.log('CHANGELOG.md:', M.HISTORICO.length, 'versões');
