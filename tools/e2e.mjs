// npm run e2e [flow|levels|fx|ui] – a részek külön folyamatban, egyszerre futnak; telefonméretű böngészőben végigkattintja a játékot, és képeket ment a shots mappába.
import fs from 'node:fs'; import { spawn } from 'node:child_process'; import puppeteer from 'puppeteer-core'; const PARTS = ['flow', 'levels', 'fx', 'ui'], part = process.argv[2];
if (!part) { const c = await Promise.all(PARTS.map((q) => new Promise((ok) => spawn(process.execPath, [process.argv[1], q], { stdio: 'inherit' }).on('exit', ok)))); process.exit(c.some(Boolean) ? 1 : 0); }
const port = 5190 + PARTS.indexOf(part); process.argv[2] = String(port); const { server } = await import('./serve.mjs'); fs.mkdirSync('shots', { recursive: true });
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--use-angle=gl', '--ignore-gpu-blocklist'] }), p = await b.newPage(), errs = [];
p.on('pageerror', (e) => errs.push(e.stack)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text() + ' ' + m.location().url)); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }); const wait = (t) => new Promise((r) => setTimeout(r, t)), shot = (n) => p.screenshot({ path: `shots/${n}.png` });
await p.goto(`http://localhost:${port}/`); await p.waitForSelector('#load.off'); await wait(500);
const over = () => p.evaluate(() => !document.querySelector('#modal').hidden && document.querySelector('.card h2').textContent);
const move = async () => { const m = await p.evaluate(() => { const v = __game.view, b = v.board; if (!b || b.state !== 'play' || b.busy()) return null; const q = b.findMoves().sort((x, y) => y.s - x.s)[0]; return q && { x: v.px(q.c), y: v.py(q.r), x2: v.px(q.c + (q.dc || 0)), y2: v.py(q.r + (q.dr || 0)), tap: q.tap }; }); if (!m) return; if (m.tap) return p.touchscreen.tap(m.x, m.y); await p.touchscreen.touchStart(m.x, m.y); await p.touchscreen.touchMove(m.x2, m.y2); await p.touchscreen.touchEnd(); };
const open = async (n) => { await p.evaluate((k) => __game.start(k), n); await wait(450); await p.tap('.go'); await wait(900); if (await over()) errs.push(n + '. pálya nem indult el'); };
if (part === 'flow') {
  await shot('home0'); await p.tap('#play'); await wait(500); await shot('intro'); await p.tap('.go'); await wait(1300); await shot('level1');
  for (let i = 0; i < 250 && !(await over()); i++) { await move(); await wait(120); if (i === 6) await shot('play1'); }
  await wait(500); const r = await over(); if (r !== 'Sikerült!') errs.push('1. pálya: ' + r); await shot('win');
  await p.evaluate(() => { Object.assign(__game.save, { level: 41, stars: 30, lit: ['lamps', 'bridge', 'shroom', 'fountain'] }); __game.home(); }); await wait(700); await shot('home4'); await p.tap('.tag'); await wait(1500); await shot('home5');
}
if (part === 'levels') for (const n of [5, 20, 27, 28, 33, 40]) { await open(n); for (let i = 0; i < 4; i++) { await move(); await wait(500); } await shot('lv' + n); }
if (part === 'fx') { await open(3);
  for (const [k, a, c] of [['beamlantern', 'ln', 'bh'], ['prismbeam', 'pr', 'bv'], ['firefly', 'ff', 'ln'], ['nova', 'pr', 'pr']]) { await p.evaluate((a, c) => { const b = __game.view.board; b.moves = 30; b.goals[0].n = 900; for (const [i, k] of [[3, a], [4, c]]) { const q = b.at(i, 4).p; q.k = k; q.col = -1; q.born = -1; } b.swap(3, 4, 1, 0); }, a, c); for (let i = 0; i < 4; i++) { await wait(200); await shot(`fx_${k}${i}`); } await p.waitForFunction(() => !__game.view.board.busy(), { timeout: 9000 }); }
  await p.evaluate(() => __game.view.handle({ t: 'won' })); await wait(650); await shot('fx_won');
}
if (part === 'ui') { await open(3);
  await p.evaluate(() => { const b = __game.view.board; b.moves = 0; }); await p.waitForSelector('.more', { timeout: 5000 }); await wait(450); await shot('lose'); await p.tap('.more'); await wait(300); const m = await p.$eval('#moves', (e) => e.textContent); if (m !== '5') errs.push('+5 lépés: ' + m);
  await p.tap('#pause'); await wait(450); await shot('pause'); await p.tap('.back'); await wait(200); await p.tap('#openLevels'); await wait(450); await shot('levels'); await p.tap('.ok'); await wait(200); await p.tap('#openSet'); await wait(450); await shot('settings');
  await p.evaluate(() => navigator.serviceWorker.ready); await wait(500); server.closeAllConnections(); server.close(); await wait(200); await p.reload(); await p.waitForSelector('#load.off', { timeout: 8000 }); console.log('offline betölt:', await p.$eval('#play', (e) => e.textContent));
}
console.log(part, 'hibák:', errs); await b.close(); process.exit(errs.length ? 1 : 0);
