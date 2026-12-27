import test from 'node:test';
import assert from 'node:assert/strict';
import { Board } from '../public/js/core.js';

const open = (w, h) => Array(h).fill('.'.repeat(w));
const level = (o = {}) => ({ map: open(8, 8), colors: 5, moves: 20, goals: [['c0', 999]], ...o });
const run = (b, max = 60) => { let t = 0; do { b.tick(1 / 60); t += 1 / 60; } while (b.busy() && t < max); assert.ok(t < max, 'nem nyugodott meg'); };
const paint = (b, rows) => rows.forEach((row, r) => [...row].forEach((ch, c) => { const x = b.at(c, r); if (x.p) { x.p.k = 'n'; x.p.col = +ch; } }));
const full = (b) => b.cells.every((x) => !x.open || x.block || x.p);
const base = ['01230123', '23012301', '01230123', '23012301', '01230123', '23012301', '01230123', '23012301'];
const put = (b, c, r, k) => { const x = b.at(c, r); x.p.k = k; x.p.col = -1; x.p.born = -1; };

test('kezdéskor nincs kész párosítás, de van lépés', () => {
  for (let s = 0; s < 50; s++) { const b = new Board(level(), s); assert.equal(b.findGroups().length, 0); assert.ok(b.findMoves().length); }
});
test('rossz csere visszafordul és nem fogyaszt lépést', () => {
  const b = new Board(level(), 1); paint(b, base);
  for (const [c, r] of [[0, 4], [1, 4], [2, 5]]) b.at(c, r).p.col = 4;
  const id = b.at(0, 0).p.id;
  b.swap(0, 0, 1, 0); run(b);
  assert.equal(b.moves, 20); assert.equal(b.at(0, 0).p.id, id);
});
for (const [name, cells, sw, kind] of [
  ['négyes sor sugarat ad', [[0, 4], [1, 4], [3, 4], [2, 5]], [2, 5, 0, -1], 'bv'],
  ['ötös sor prizmát ad', [[0, 4], [1, 4], [3, 4], [4, 4], [2, 5]], [2, 5, 0, -1], 'pr'],
  ['négyzet szentjánosbogarat ad', [[0, 4], [0, 5], [1, 4], [2, 5]], [2, 5, -1, 0], 'ff'],
  ['L alak lámpást ad', [[0, 4], [1, 4], [2, 2], [2, 3], [3, 4]], [3, 4, -1, 0], 'ln'],
]) test(name, () => {
  const b = new Board(level(), 1); paint(b, base);
  for (const [c, r] of cells) b.at(c, r).p.col = 4;
  assert.ok(b.swap(...sw));
  const made = []; for (let i = 0; i < 16; i++) { b.tick(1 / 60); made.push(...b.ev.splice(0).filter((e) => e.t === 'make').map((e) => e.k)); }
  assert.equal(made[0], kind); assert.equal(b.moves, 19);
});
test('minden erősítőpár lefut és megtelik a tábla', () => {
  const ks = ['bh', 'bv', 'ln', 'ff', 'pr'];
  for (const a of ks) for (const c of ks) {
    const b = new Board(level(), 7); put(b, 3, 3, a); put(b, 4, 3, c);
    assert.ok(b.swap(3, 3, 1, 0)); run(b); assert.ok(full(b), a + c); assert.equal(b.moves, 19);
  }
});
test('láda, kő, pókháló és moha sérül', () => {
  const b = new Board(level({ map: [...open(8, 7), '1s.w....'], moss: [...open(8, 7), '..2.....'], goals: [['bark'], ['web'], ['moss']] }), 3);
  assert.deepEqual(b.goals.map((g) => g.n), [1, 1, 2]);
  b.beam(4, 7, true); run(b);
  assert.equal(b.at(0, 7).block, null); assert.equal(b.at(1, 7).block, null); assert.equal(b.at(3, 7).web, 0);
  assert.ok(b.at(2, 7).moss < 2);
});
test('akadály alatti üreg átlósan feltöltődik', () => {
  const b = new Board(level({ map: ['........', '........', '..ss.ss.', '........', '........', '........'] }), 5);
  b.blast(3, 4, 0); b.blast(6, 4, 0); run(b); assert.ok(full(b));
});
test('a makk leér és számít', () => {
  const b = new Board(level({ map: ['...o....', ...open(8, 5)], goals: [['seed']] }), 5);
  b.beam(3, 3, false); run(b); run(b);
  assert.equal(b.state, 'done');
});
test('véletlen játék: soha nem akad el, nincs lyuk vagy duplikált figura', () => {
  for (let s = 0; s < 40; s++) {
    const b = new Board(level({ map: ['..#..#..', '.w....h.', '..2..2..', '#..ss..#', '........', '.1.oo.1.', '........', '..#..#..'], goals: [['c0', 500]], moves: 25 }), s);
    while (b.state === 'play') {
      const m = b.findMoves(); const q = m[(b.rand() * m.length) | 0];
      if (q) q.tap ? b.tap(q.c, q.r) : b.swap(q.c, q.r, q.dc, q.dr);
      run(b);
      assert.ok(full(b), 'lyuk maradt, seed ' + s);
      assert.equal(new Set(b.cells.filter((x) => x.p).map((x) => x.p.id)).size, b.cells.filter((x) => x.p).length);
      for (const x of b.cells) if (x.p) assert.ok(x.p.c === x.c && x.p.r === x.r && x.p.x === x.c && x.p.y === x.r);
    }
    assert.equal(b.state, 'lost');
  }
});
test('játék közbeni gyors bevitel sem rontja el a táblát', () => {
  for (let s = 0; s < 30; s++) {
    const b = new Board(level({ moves: 60 }), s);
    for (let i = 0; i < 1500; i++) {
      if (i % 7 === 0) { const c = (b.rand() * 7) | 0, r = (b.rand() * 7) | 0; b.tap(c, r) || b.swap(c, r, i % 2, 1 - (i % 2)); }
      b.tick(1 / 60);
    }
    run(b); assert.ok(full(b));
  }
});

test('a rúnakövet a sima párosítás nem, egyetlen erősítő viszont összetöri', () => {
  const b = new Board({ map: ['.....', '.....', '..s..', '.....', '.....'], kinds: [0, 1, 2, 3], goals: [['stone']], moves: 9 }, 3), x = b.at(2, 2);
  b.hurtBlock(x, false); assert.equal(x.block?.type, 'stone');
  assert.ok(b.tool('hammer', 2, 2)); for (let i = 0; i < 80; i++) b.tick(1 / 40); assert.equal(x.block, null);
});
