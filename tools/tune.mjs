// npm run tune – egy tesztjátékos végigjátssza a pályákat, és ebből számoljuk a lépésszámot.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import fs from 'node:fs';
import { Board } from '../public/js/core.js'; import { getLevel } from '../public/js/levels.js';
const N = 200, RUNS = 16, CAP = 90;
function play(n, seed) {
  const b = new Board({ ...getLevel(n), moves: CAP }, seed * 1009 + n); let t = 0;
  for (const x of b.cells) if (x.block?.type === 'stone') x.block.hp = 2; // szándékos: két találattal számolunk, hogy a rúnaköves pályák bőven kijöjjenek
 
  while (b.state === 'play' && t < 20000) {
    if (!b.busy() && b.moves > 0) { const m = b.findMoves(); let best = null; for (const q of m) { q.s += b.rand() * 2.5; if (!best || q.s > best.s) best = q; } if (best) best.tap ? b.tap(best.c, best.r) : b.swap(best.c, best.r, best.dc, best.dr); }
    b.tick(1 / 40); b.ev.length = 0; t++;
  }
  return b.state === 'play' || b.state === 'lost' ? CAP : b.usedMoves;
}
if (!isMainThread) { for (let n = workerData.i + 1; n <= N; n += 4) { const u = Array.from({ length: RUNS }, (_, s) => play(n, s + 1)).sort((a, b) => a - b); parentPort.postMessage({ n, u }); } }
else {
  const res = []; await Promise.all([0, 1, 2, 3].map((i) => new Promise((ok) => new Worker(new URL(import.meta.url), { workerData: { i } }).on('message', (m) => { res[m.n - 1] = m.u; }).on('exit', ok))));
  const moves = res.map((u, i) => { const lv = getLevel(i + 1), q = i < 10 ? 0.97 : lv.hard ? 0.6 : 0.8; return Math.max(i < 10 ? 16 : 14, Math.min(60, u[Math.floor(q * (RUNS - 1))] + (i < 10 ? 5 : 2))); });
  fs.writeFileSync('public/js/moves.js', '// Generált fájl: npm run tune\nexport const MOVES = ' + JSON.stringify(moves) + ';\n');
  res.forEach((u, i) => { if (i < 40 || u[RUNS >> 1] >= 45) console.log(i + 1, 'med', u[RUNS >> 1], 'max', u[RUNS - 1], '->', moves[i], JSON.stringify(getLevel(i + 1).goals)); });
}
