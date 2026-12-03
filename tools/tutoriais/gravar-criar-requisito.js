/* Grava o tutorial "Criar um requisito" (vídeo .webm do Playwright → .mp4 com ffmpeg).
   Uso:  node tools/tutoriais/gravar-criar-requisito.js [URL do app]
   Precisa do app servido (ex.: python3 -m http.server 8765) e de ffmpeg.
   Gera tutoriais/criar-requisito.mp4, tutoriais/criar-requisito.jpg (capa) e
   imprime os capítulos (segundo de início de cada passo) para assets/js/tutoriais.js. */
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');

const URL = process.argv[2] || 'http://localhost:8765/';
const ROOT = path.resolve(__dirname, '../..');
const OUT = path.join(ROOT, 'tutoriais');
const W = 1280, H = 800;

// Cursor, efeito de clique e legenda desenhados por cima do app (só na gravação)
function overlay() {
  const css = `
    #tt-cursor { position: fixed; z-index: 2147483647; width: 26px; height: 26px; pointer-events: none; left: -40px; top: -40px; transition: transform .08s; filter: drop-shadow(0 2px 3px rgba(0,0,0,.35)); }
    #tt-cursor.down { transform: scale(.85); }
    .tt-ripple { position: fixed; z-index: 2147483646; width: 44px; height: 44px; margin: -22px 0 0 -22px; border-radius: 50%; pointer-events: none;
      border: 3px solid rgba(154,74,50,.85); background: rgba(154,74,50,.15); animation: ttR .55s ease-out forwards; }
    @keyframes ttR { from { transform: scale(.3); opacity: 1; } to { transform: scale(1.5); opacity: 0; } }
    #tt-cap { position: fixed; z-index: 2147483645; right: 22px; bottom: 22px; width: 430px; pointer-events: none; display: flex; gap: 14px; align-items: center;
      padding: 14px 20px; border-radius: 16px; background: rgba(35,40,54,.94); color: #fff; font: 500 17px/1.35 "Instrument Sans", system-ui, sans-serif;
      box-shadow: 0 18px 40px -18px rgba(0,0,0,.6); transition: opacity .25s; }
    #tt-cap .n { flex: none; min-width: 44px; height: 30px; padding: 0 10px; border-radius: 99px; background: #E2D8C7; color: #232836; font-weight: 700; font-size: 14px; display: grid; place-items: center; }
    #tt-cap b { color: #F2E6CF; }
    #tt-cap.hide { opacity: 0; }
    .tt-spot { outline: 3px solid rgba(154,74,50,.9) !important; outline-offset: 4px !important; border-radius: 10px; transition: outline-color .2s; }`;
  const add = () => {
    if (document.getElementById('tt-cursor')) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const c = document.createElement('div'); c.id = 'tt-cursor';
    c.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l15 11-6.5 1.2L16 21l-3 1.4-3.4-6.8L4 20z" fill="#fff" stroke="#232836" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.body.appendChild(c);
    const cap = document.createElement('div'); cap.id = 'tt-cap'; cap.className = 'hide'; document.body.appendChild(cap);
    addEventListener('mousemove', e => { c.style.left = e.clientX - 3 + 'px'; c.style.top = e.clientY - 2 + 'px'; }, true);
    addEventListener('mousedown', e => { c.classList.add('down'); const r = document.createElement('div'); r.className = 'tt-ripple'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 600); }, true);
    addEventListener('mouseup', () => c.classList.remove('down'), true);
  };
  window.__ttCap = (n, total, html) => { const el = document.getElementById('tt-cap'); if (!el) return; el.innerHTML = n ? `<span class="n">${n}/${total}</span><span>${html}</span>` : `<span>${html}</span>`; el.classList.toggle('hide', !html); };
  window.__ttSpot = sel => { document.querySelectorAll('.tt-spot').forEach(x => x.classList.remove('tt-spot')); const el = sel && document.querySelector(sel); if (el) el.classList.add('tt-spot'); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tt-'));
  const b = await chromium.launch();
  // Prepara os dados (exemplo de Transporte) fora da gravação
  const prep = await b.newPage();
  await prep.goto(URL); await prep.evaluate(() => { localStorage.clear(); localStorage.setItem('gap-analysis:theme', 'light'); });
  await prep.reload(); await prep.evaluate(() => SeedTransporte.run());
  const storage = await prep.evaluate(() => JSON.stringify(Object.assign({}, localStorage)));
  await prep.close();

  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, recordVideo: { dir: tmp, size: { width: W, height: H } } });
  await ctx.addInitScript(s => { if (!sessionStorage.getItem('tt-ok')) { const o = JSON.parse(s); Object.keys(o).forEach(k => localStorage.setItem(k, o[k])); sessionStorage.setItem('tt-ok', '1'); } }, storage);
  await ctx.addInitScript(overlay);
  const pg = await ctx.newPage();
  const t0 = Date.now();
  await pg.goto(URL); await pg.waitForTimeout(600);
  const tStart = (Date.now() - t0) / 1000; // o vídeo é cortado aqui (tira a tela em branco do carregamento)

  let mx = 640, my = 400;
  const wait = ms => pg.waitForTimeout(ms);
  const moveTo = async (sel, { dx = 0, dy = 0 } = {}) => {
    const el = await pg.waitForSelector(sel, { state: 'visible' });
    const off = await el.evaluate(e => { const r = e.getBoundingClientRect(); return r.top < 90 || r.bottom > innerHeight * 0.72; });
    if (off) { await el.evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'smooth' })); await pg.waitForTimeout(700); }
    const r = await el.boundingBox();
    const x = r.x + r.width / 2 + dx, y = r.y + r.height / 2 + dy;
    const steps = Math.max(12, Math.round(Math.hypot(x - mx, y - my) / 14));
    await pg.mouse.move(x, y, { steps }); mx = x; my = y;
  };
  const click = async (sel, opt) => { await moveTo(sel, opt); await wait(250); await pg.mouse.down(); await wait(90); await pg.mouse.up(); await wait(450); };
  const type = async (text, delay = 55) => { await pg.keyboard.type(text, { delay }); };
  const chapters = [];
  const TOTAL = 8;
  const step = async (n, html, spot) => {
    chapters.push({ n, t: Math.max(0, +((Date.now() - t0) / 1000 - tStart).toFixed(1)) });
    await pg.evaluate(([n, total, h]) => window.__ttCap(n, total, h), [n, TOTAL, html]);
    await pg.evaluate(s => window.__ttSpot(s), spot || null);
    await wait(1500);
  };
  const spotOff = () => pg.evaluate(() => window.__ttSpot(null));

  // 1. Biblioteca
  await step(1, 'Os requisitos ficam na <b>Biblioteca de requisitos</b>. Clique nela, na barra lateral.', '[data-nav=library]');
  await click('[data-nav=library]'); await spotOff(); await wait(900);
  // 2. Novo requisito
  await step(2, 'Clique em <b>Novo requisito</b> para abrir o cadastro.', '.ds-page-head [data-act=new]');
  await click('.ds-page-head [data-act=new]'); await spotOff(); await wait(900);
  // 3. Nome
  await step(3, 'Dê um <b>nome</b> claro ao requisito — é por ele que todos vão encontrá-lo.', '#rq-name');
  await click('#rq-name'); await type('Data de nascimento do segurado'); await spotOff(); await wait(700);
  // 4. Bloco
  const bloco = await pg.evaluate(() => Store.state.blocos.find(b => b.name === 'Dados do segurado').id);
  await step(4, 'Escolha o <b>bloco</b>: a parte da tela em que o requisito fica (aqui, <b>Dados do segurado</b>).', '#rq-bloco-box');
  await click(`[data-bloco-pick="${bloco}"]`); await spotOff(); await wait(700);
  // 5. Seções
  await step(5, 'Marque as <b>seções</b> em que ele vale. Pode ser mais de uma: Cotação, Proposta e Apólice.', '#rq-secs');
  for (const s of ['cotacao', 'proposta', 'apolice']) await click(`#rq-secs [data-chip="${s}"]`);
  await spotOff(); await wait(500);
  // 6. Ramo + core
  await pg.evaluate(() => document.querySelector('#rq-core').scrollIntoView({ block: 'center', behavior: 'smooth' })); await wait(700);
  await step(6, 'Sem <b>ramo</b> marcado, o requisito vale para todos os ramos. Diga se ele já <b>existe no sistema core</b>.', '#rq-core');
  await click('#rq-core [data-core="nao"]'); await spotOff(); await wait(700);
  // 7. Descrição
  await step(7, 'Descreva as <b>regras</b>: validações, exceções, exemplos. A barra permite negrito, listas e tabelas.', '#rq-desc');
  await click('#rq-desc .rte-body');
  await type('Obrigatório para pessoa física. ', 35);
  await pg.keyboard.down('Control'); await pg.keyboard.press('b'); await pg.keyboard.up('Control');
  await type('Idade mínima de 18 anos', 35);
  await pg.keyboard.down('Control'); await pg.keyboard.press('b'); await pg.keyboard.up('Control');
  await type(' na data da cotação; não aceitar data futura.', 35);
  await spotOff(); await wait(900);
  // 8. Salvar
  await step(8, 'Clique em <b>Salvar requisito</b>. Ele ganha um código (REQ-…) e entra na biblioteca, pronto para os projetos.', '#rq-save');
  await click('#rq-save'); await spotOff(); await wait(1800);
  await pg.evaluate(() => window.__ttCap(0, 0, '✓ Pronto! O requisito tem código, histórico e já pode ser <b>alocado em projetos</b>.'));
  if (!/#\/requisito\/(?!novo)/.test(pg.url())) throw new Error('O requisito não foi salvo: ' + pg.url());
  await moveTo('.ds-page-head [data-act=alloc]'); await wait(2600);
  const tEnd = (Date.now() - t0) / 1000 - tStart;
  await ctx.close(); await b.close();

  const webm = fs.readdirSync(tmp).filter(f => f.endsWith('.webm')).map(f => path.join(tmp, f))[0];
  const mp4 = path.join(OUT, 'criar-requisito.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(tStart), '-i', webm, '-t', String(tEnd.toFixed(1)),
    '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-movflags', '+faststart', '-an', mp4]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '3', '-i', mp4, '-frames:v', '1', '-q:v', '4', path.join(OUT, 'criar-requisito.jpg')]);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(JSON.stringify({ arquivo: path.relative(ROOT, mp4), kb: Math.round(fs.statSync(mp4).size / 1024), duracao: +tEnd.toFixed(1), chapters }));
})();
