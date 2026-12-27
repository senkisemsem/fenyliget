// Pályák: az első 40 kézzel tervezett, a többi szabályokból, rögzített véletlennel készül.
import { rng } from './core.js';
import { MOVES } from './moves.js';

export const KINDS = ['berry', 'dew', 'clover', 'moon', 'mushroom', 'pumpkin'];
// A sorok bal fele szerepel, a jobb fele tükrözve készül. 9 széles: 5 jel, 8 széles: 4 jel (`even`).
const mir = (rows, even) => rows.map((r) => r + [...r].reverse().join('').slice(even ? 0 : 1));
const L = (rows, goals, o = {}) => ({ map: mir(rows, o.even), moss: o.moss && mir(o.moss, o.even), goals, colors: o.colors || 5, tip: o.tip, hard: o.hard });
const R = (n, s) => Array(n).fill(s);

const HAND = [
  L(R(7, '....'), [['c0', 24]], { colors: 4, tip: 'Húzz össze legalább három egyforma figurát!' }),
  L(R(8, '....'), [['c1', 28], ['c3', 28]], { colors: 4, tip: 'Négy egy sorban fénysugarat ad. Koppints rá, vagy húzd el!' }),
  L(['#...', ...R(6, '....'), '#...'], [['c0', 32], ['c2', 32]], { colors: 4, tip: 'Négyzetbe rakott figurákból szentjánosbogár lesz, ami magától célba repül.' }),
  L([...R(5, '....'), '1111', '1111'], [['bark']], { colors: 4, even: 1, tip: 'A ládák a mellettük lévő párosítástól törnek szét.' }),
  L(['##...', '#....', ...R(4, '.....'), '#....', '##...'], [['c1', 20], ['c3', 20]], { tip: 'L vagy T alakban lámpás születik, ami nagy területet kisöpör.' }),
  L(['.....', '.....', '..11.', '..1..', '..11.', '.....', '.....', '.....'], [['bark'], ['c0', 15]], { tip: 'Öt egy sorban prizmát ad: húzd bármelyik figurára!' }),
  L(R(8, '....'), [['moss']], { even: 1, moss: ['0000', '0000', '0011', '0111', '0111', '0011', '0000', '0000'], tip: 'A mohát úgy szeded fel, ha rajta párosítasz.' }),
  L(['.....', '.1...', '.....', '...1.', '.1...', '.....', '...1.', '.....'], [['bark'], ['c2', 25]]),
  L(['#....', '.....', '..#..', '.....', '.....', '..#..', '.....', '#....'], [['moss']], { moss: ['00000', '00000', '00001', '01111', '01111', '00001', '00000', '00000'] }),
  L(['.....', '.....', '22222', '.....', '.....', '.....', '.....'], [['bark'], ['c3', 20]], { tip: 'Az indás ládának két ütés kell.', hard: 1 }),
  L(['..o..', ...R(7, '.....')], [['seed']], { tip: 'Juttasd le a makkokat a tábla aljára!' }),
  L([...R(3, '.....'), '.w.w.', '.....', '.w.w.', '.....', '.....'], [['web']], { tip: 'A pókhálós figura nem mozdul. Párosítsd a helyén!' }),
  L(['##...', '#....', '.....', '..w..', '..w..', '.....', '#....', '##...'], [['web'], ['c0', 25]]),
  L(['.o...', '.....', '.....', '#...#', '.....', '.....', '1...1', '1...1'], [['seed'], ['bark']]),
  L(R(8, '....'), [['moss'], ['c1', 20]], { even: 1, moss: ['1000', '1100', '0110', '0011', '0011', '0110', '1100', '1000'] }),
  L([...R(3, '.....'), '....h', '.....', '.....', '.....', '.....'], [['honey', 14]], { tip: 'A kaptár minden mellette lévő párosításra mézet ad.' }),
  L(['.....', '.....', '..h..', '.....', '.....', '1...1', '11.11', '.....'], [['honey', 16], ['bark']]),
  L(['.....', '...s.', '.....', '.s...', '.....', '...s.', '.....', '.....'], [['stone'], ['c3', 20]], { tip: 'A rúnakövet csak erősítő töri meg, de egy találat elég.' }),
  L(['#....', '.....', '.....', '..ww.', '..ww.', '.....', '.....', '#....'], [['web'], ['moss']], { moss: ['00000', '00000', '00000', '00111', '00111', '00000', '00000', '00000'] }),
  L(['.....', '.....', '#.3.#', '.....', '.....', '#.3.#', '.....', '.....'], [['bark'], ['c4', 30]], { hard: 1, tip: 'A lakatos láda három ütést bír.' }),
  L(['o....', '.....', '.....', '11.11', '.....', '.....', '.....', '.....'], [['seed'], ['c2', 25]]),
  L([...R(5, '....'), 's...', '....', '....'], [['stone'], ['c0', 25], ['c1', 25]], { even: 1 }),
  L(['##...', '#....', '.....', '.....', '.....', '#....', '##...', '###..'], [['moss']], { moss: ['00000', '00000', '01111', '01222', '01111', '00000', '00000', '00000'] }),
  L(['.....', '.h...', '.....', '.....', '..w..', '..w..', '.....', '.....'], [['honey', 22], ['web']]),
  L(['.....', '.....', '1#...', '1#...', '1#...', '1#...', '.....', '.....'], [['bark'], ['c3', 30]]),
  L(['...o.', '.....', '.w...', '.....', '...w.', '.....', '.w...', '.....'], [['seed'], ['web']]),
  L(['.....', '.....', '.222.', '.2...', '.2..h', '.2...', '.222.', '.....'], [['honey', 12], ['bark']], { hard: 1 }),
  L(R(9, '.....'), [['moss'], ['c4', 25]], { moss: ['10000', '01000', '00100', '00010', '00001', '00010', '00100', '01000', '10000'] }),
  L(['#...#', '.....', '.....', 's...s', '.....', '.....', '#...#', '.....'], [['stone'], ['c1', 30]]),
  L(['.....', '.....', '33.33', '.....', '.....', '.....', '22.22', '.....'], [['bark']], { hard: 1 }),
  L(['.o.o.', '.....', '.....', '#.#.#', '.....', '.....', '.....', '.....'], [['seed']]),
  L(['....', '....', 'ww..', '....', '....', '..ww', '....', '....'], [['web'], ['c0', 30]], { even: 1 }),
  L(['##...', '##...', '.....', '.....', '..h..', '.....', '.....', '##...', '##...'], [['honey', 24], ['moss']], { moss: ['00000', '00000', '11000', '11000', '11000', '11000', '11000', '00000', '00000'] }),
  L(['.....', '.1.1.', '1.1.1', '.....', '.....', '1.1.1', '.1.1.', '.....'], [['bark'], ['c2', 30]]),
  L(['.....', '.....', '.s.s.', '.....', '.....', '.....', '.....', '.....'], [['stone'], ['moss']], { hard: 1, moss: ['00000', '00000', '00000', '00000', '01110', '01110', '00000', '00000'] }),
  L(['..o..', '.....', '1...1', '1...1', '#...#', '.....', '.....', '.....'], [['seed'], ['bark']]),
  L(['.....', '.....', '..#..', '.w#w.', '.w#w.', '..#..', '.....', '.....'], [['web'], ['c4', 30]]),
  L(['....', '....', '.h..', '....', '....', '.h..', '....', '....'], [['honey', 40]], { even: 1 }),
  L(['#....', '.....', '.....', '.222.', '.2.2.', '.222.', '.....', '#....'], [['bark'], ['moss']], { hard: 1, moss: ['00000', '00000', '00000', '00000', '00100', '00000', '00000', '00000'] }),
  L(['.o...', '.....', '..s..', '.....', '.w.w.', '.....', '1...1', '.....'], [['seed'], ['stone'], ['web']], { hard: 1 }),
];

const MASKS = [R(8, '.....'), R(9, '.....'), ['#....', ...R(6, '.....'), '#....'], ['##...', '#....', ...R(4, '.....'), '#....', '##...'], ['.....', '.....', '..#..', '.....', '.....', '..#..', '.....', '.....'],
  ['#...#', ...R(6, '.....'), '#...#'], ['.....', '.....', '.....', '....#', '....#', '.....', '.....', '.....'], ['....#', ...R(7, '.....')], [...R(3, '.....'), '#....', '#....', ...R(3, '.....')], ['##...', ...R(6, '.....'), '##...']];

function generated(n) {
  const q = rng(n * 7919 + 13), pick = (a) => a[(q() * a.length) | 0];
  const types = ['bark', 'moss', 'web', 'honey', 'stone', 'seed', 'color'], a = pick(types); let b = pick(types);
  // makk mellé nem kerül kaptár, és nem lehet lyuk az oszlopok közepén, különben elakadna
  const clash = () => b === a || (a === 'seed' && b === 'honey') || (a === 'honey' && b === 'seed'); while (clash()) b = pick(types);
  const solid = (m) => [0, 1, 2, 3, 4].every((c) => !/\.#+\./.test(m.map((r) => r[c]).join('')));
  const mask = pick(a === 'seed' || b === 'seed' ? MASKS.filter(solid) : MASKS).map((s) => [...s]), H = mask.length;
  const goals = [], moss = Array.from({ length: H }, () => Array(5).fill('0')); let useMoss = false;
  const spots = (k, r0, r1) => { const s = new Set(); let g = 0; while (s.size < k && g++ < 200) { const r = r0 + ((q() * (r1 - r0)) | 0), c = (q() * 5) | 0; if (mask[r][c] === '.') s.add(r * 5 + c); } return [...s].map((i) => [(i / 5) | 0, i % 5]); };
  for (const t of [a, b]) {
    if (t === 'bark') { const hp = 1 + ((q() * 3) | 0), r0 = 2 + ((q() * 2) | 0), sh = (q() * 3) | 0; for (let r = r0; r < Math.min(H - 1, r0 + 3); r++) for (let c = 0; c < 5; c++) if (mask[r][c] === '.' && (sh === 0 ? (r + c) % 2 === 0 : sh === 1 ? c < 4 && r !== r0 + 1 : c > 1 && c < 4)) mask[r][c] = String(Math.max(1, hp - (r - r0))); goals.push(['bark']); }
    else if (t === 'moss') { useMoss = true; const sh = (q() * 3) | 0; for (let r = 2; r < H - 1; r++) for (let c = 0; c < 5; c++) if (mask[r][c] !== '#' && (sh === 0 ? c >= 3 : sh === 1 ? (r + c) % 3 === 0 : r > 2 && r < 6 && c > 0)) moss[r][c] = q() < 0.25 ? '2' : '1'; goals.push(['moss']); }
    else if (t === 'web') { for (const [r, c] of spots(3 + ((q() * 3) | 0), 2, H - 1)) mask[r][c] = 'w'; goals.push(['web']); }
    else if (t === 'honey') { const k = q() < 0.5 ? 1 : 2; for (const [r, c] of spots(k, 2, H - 2)) mask[r][c] = 'h'; goals.push(['honey', 14 + k * 8]); }
    else if (t === 'stone') { for (const [r, c] of spots(1 + ((q() * 2) | 0), 1, H - 2)) mask[r][c] = 's'; goals.push(['stone']); }
    else if (t === 'seed') { for (const [r, c] of spots(1 + ((q() * 2) | 0), 0, 1)) mask[r][c] = 'o'; goals.push(['seed']); }
    else goals.push(['c0', 25 + ((q() * 10) | 0)], ['c1', 25 + ((q() * 10) | 0)]);
  }
  if (goals.length === 1) goals.push(['c0', 30]);
  // egy később elhelyezett elem felülírhat egy korábbit: üres célt nem hagyunk
  const flat = mask.flat().join(''), has = { bark: /[123]/, web: /w/, stone: /s/, seed: /o/, honey: /h/ };
  const ok = goals.filter(([t]) => !has[t] || has[t].test(flat));
  if (!ok.length) ok.push(['c0', 30]);
  return { map: mir(mask.map((r) => r.join(''))), moss: useMoss ? mir(moss.map((r) => r.join(''))) : undefined, goals: ok, colors: 5, hard: n % 10 === 0 };
}

export function getLevel(n) {
  const base = n <= HAND.length ? HAND[n - 1] : n <= MOVES.length || !MOVES.length ? generated(n) : null;
  if (!base) return { ...getLevel(41 + ((n - 41) % (MOVES.length - 40))), n };
  const q = rng(n * 31 + 5), kinds = KINDS.map((_, i) => i);
  for (let i = 5; i > 0; i--) { const j = (q() * (i + 1)) | 0; [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  return { ...base, n, kinds: kinds.slice(0, base.colors), moves: MOVES[n - 1] || 30 };
}
