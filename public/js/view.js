// A játéktábla kirajzolása és kezelése egyetlen, teljes képernyős vásznon.
import { Board, isSpecial, BEAM_STEP } from './core.js';
import { KINDS } from './levels.js';
import { play } from './audio.js';
import { glow, tex } from './glow.js';

export const IMG = {};
const NAMES = ['berry', 'dew', 'clover', 'moon', 'mushroom', 'pumpkin', 'beam', 'lantern', 'firefly', 'prism', 'acorn', 'bark1', 'bark2', 'bark3', 'stone1', 'stone2', 'hive', 'honey', 'web', 'moss1', 'moss2', 'star'];
export const loadImages = () => Promise.all(NAMES.map((n) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(); i.onerror = no; i.src = `assets/${n}.webp`; IMG[n] = i; })));
const HUE = { berry: '#ff5c8a', dew: '#5cc8ff', clover: '#6bf07a', moon: '#ffd84a', mushroom: '#c07aff', pumpkin: '#ffa040' };
const SPR = { bh: 'beam', bv: 'beam', ln: 'lantern', ff: 'firefly', pr: 'prism', sd: 'acorn' };
export const goalIcon = (type, kinds) => type[0] === 'c' ? KINDS[kinds[+type[1]]] : { bark: 'bark1', moss: 'moss1', web: 'web', honey: 'honey', stone: 'stone2', seed: 'acorn' }[type];
const E = { out: (t) => 1 - (1 - t) ** 3, inOut: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2), back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2 };
const clamp = (t) => Math.max(0, Math.min(1, t));

const RAINBOW = ['#ff5c8a', '#ffa040', '#ffd84a', '#6bf07a', '#5cc8ff', '#c07aff'];
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Androidon beljebb húzzuk a táblát, hogy a szélső figurák a rendszer „vissza” sávján kívül essenek; iOS-en marad a teljes szélesség.
const SIDE = /Android/.test(navigator.userAgent) ? 48 : 18;
export class View {
  constructor(canvas, stage, hooks) {
    this.cv = canvas; this.x = canvas.getContext('2d'); this.stage = stage; this.hooks = hooks;
    this.board = null; this.parts = []; this.fx = []; this.dying = []; this.fly = []; this.words = [];
    this.later = []; this.dims = []; this.q = 1; this.slow = 0; this.shake = 0; this.t = 0; this.tool = null; this.speed = 1;
    this.input(); addEventListener('resize', () => this.layout());
    new ResizeObserver(() => this.layout()).observe(stage);
    this.frame = this.frame.bind(this);
  }
  start(level) {
    this.level = level; this.board = new Board(level); this.kinds = level.kinds;
    this.parts = []; this.fx = []; this.dying = []; this.fly = []; this.words = []; this.later = []; this.dims = []; this.shake = 0; this.sel = null; this.drag = null; this.tool = null; this.hint = null; this.idle = 0; this.speed = 1; this.ended = false;
    for (const c of [...Object.values(HUE), '#ffb040', '#6fe0ff', '#d4ff5a', '#ffe27a']) for (const k of ['soft', 'ring', 'star', 'wave']) tex(k, c); for (const c of ['#ffb040', '#ffe27a', '#ff8af0']) tex('rays', c); tex('bar', '#2f9dff'); // előre, hogy játék közben ne akadjon
    this.intro = this.t; this.layout();
    if (!this.running) { this.running = true; this.last = performance.now(); requestAnimationFrame(this.frame); }
  }
  stop() { this.running = false; this.board = null; this.x.setTransform(1, 0, 0, 1, 0, 0); this.x.clearRect(0, 0, this.cv.width, this.cv.height); }

  layout() {
    if (!this.board) return;
    const b = this.board, r = this.stage.getBoundingClientRect(); if (!r.width) return;
    this.dpr = Math.min(devicePixelRatio || 1, 2.6);
    const W = innerWidth, H = innerHeight; this.cv.width = Math.round(W * this.dpr); this.cv.height = Math.round(H * this.dpr); this.W = W; this.H = H;
    this.s = Math.floor(Math.min((r.width - SIDE) / b.w, (r.height - 18) / b.h, 74) * this.dpr) / this.dpr;
    this.ox = r.left + (r.width - this.s * b.w) / 2; this.oy = r.top + (r.height - this.s * b.h) / 2;
    this.spr = {}; this.drawBack();
  }
  sprite(n) { // pontosan a kirajzolt méretre kicsinyített kép: élesebb és gyorsabb
    let c = this.spr[n]; if (c) return c;
    const k = Math.ceil(this.s * this.dpr * 1.06); c = document.createElement('canvas'); c.width = c.height = k;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(IMG[n], 0, 0, k, k); return (this.spr[n] = c);
  }
  drawBack() {
    const { board: b, s, dpr } = this, p = 14, c = document.createElement('canvas'); c.width = Math.ceil((b.w * s + p * 2) * dpr); c.height = Math.ceil((b.h * s + p * 2) * dpr);
    const x = c.getContext('2d'); x.scale(dpr, dpr); x.translate(p, p);
    const cells = b.cells.filter((q) => q.open), all = (g, rad, style) => { x.fillStyle = style; x.beginPath(); const op = (q, a, d) => b.at(q.c + a, q.r + d)?.open;
      for (const q of cells) { const X = q.c * s, Y = q.r * s, z = s + g * 2, R = op(q, 1, 0), D = op(q, 0, 1); x.roundRect(X - g, Y - g, z, z, rad); if (R) x.rect(X + s / 2, Y - g, s, z); if (D) x.rect(X - g, Y + s / 2, z, s); if (R && D && op(q, 1, 1)) x.rect(X + s / 2, Y + s / 2, s, s); } x.fill(); };
    x.shadowColor = 'rgba(5,3,30,.7)'; x.shadowBlur = 16 * dpr; x.shadowOffsetY = 5 * dpr; all(6, 13, '#c98a3c'); x.shadowColor = 'transparent';
    const g = x.createLinearGradient(0, 0, 0, b.h * s); g.addColorStop(0, '#ffe7a6'); g.addColorStop(0.5, '#e5a94e'); g.addColorStop(1, '#a8692c'); all(5, 12, g); all(2.4, 10, '#4a2a5e'); all(1, 9, '#221a55');
    for (const q of cells) { x.fillStyle = (q.c + q.r) % 2 ? '#2f2a78' : '#37328a'; x.beginPath(); x.roundRect(q.c * s + 0.7, q.r * s + 0.7, s - 1.4, s - 1.4, s * 0.15); x.fill(); x.fillStyle = 'rgba(170,170,255,.09)'; x.beginPath(); x.roundRect(q.c * s + 2, q.r * s + 1.6, s - 4, s * 0.34, s * 0.12); x.fill(); }
    if (b.goals.some((q) => q.type === 'seed')) for (let i = 0; i < b.w; i++) if (b.bottomOf[i] >= 0) { const X = (i + 0.5) * s, Y = (b.bottomOf[i] + 1) * s + 2; x.fillStyle = '#fff3c0'; x.beginPath(); x.moveTo(X - 6, Y); x.lineTo(X + 6, Y); x.lineTo(X, Y + 7); x.fill(); }
    this.back = c; this.backPad = p;
  }
  px(c) { return this.ox + (c + 0.5) * this.s; }
  py(r) { return this.oy + (r + 0.5) * this.s; }

  // ---- Bevitel ----
  input() {
    const el = this.stage, cell = (e) => { const c = Math.floor((e.clientX - this.ox) / this.s), r = Math.floor((e.clientY - this.oy) / this.s); return this.board && this.board.at(c, r) ? { c, r } : null; };
    el.addEventListener('pointerdown', (e) => {
      if (!this.board || this.drag) return; e.preventDefault();
      if (this.board.state === 'won') { this.speed = 3; return; }
      let q = cell(e), out = false; if (!q && SIDE > 18 && !this.tool) { const x = Math.max(this.ox + 1, Math.min(this.ox + this.s * this.board.w - 1, e.clientX)); if (Math.abs(x - e.clientX) < 40) { q = cell({ clientX: x, clientY: e.clientY }); out = !!q; } } // a tábla melletti sávból is a szélső figurát fogjuk meg
      if (!q) { this.sel = null; return; }
      this.idle = 0; this.hint = null;
      if (this.tool) { const t = this.tool; if (this.board.tool(t, q.c, q.r)) { this.tool = null; this.hooks.toolUsed(t); } return; }
      this.drag = { ...q, out, x: e.clientX, y: e.clientY, id: e.pointerId };
      if (this.sel && Math.abs(this.sel.c - q.c) + Math.abs(this.sel.r - q.r) === 1) { this.act({ c: this.sel.c, r: this.sel.r, dc: q.c - this.sel.c, dr: q.r - this.sel.r }); this.sel = null; this.drag = null; } else this.sel = q;
    });
    el.addEventListener('pointermove', (e) => {
      const d = this.drag; if (!d || d.id !== e.pointerId || !this.board) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y; d.dx = dx; d.dy = dy; if (Math.max(Math.abs(dx), Math.abs(dy)) < this.s * 0.32) return;
      const h = Math.abs(dx) > Math.abs(dy); this.act({ c: d.c, r: d.r, dc: h ? Math.sign(dx) : 0, dr: h ? 0 : Math.sign(dy) }); this.drag = null; this.sel = null;
    });
    const up = (e) => { const d = this.drag; if (!d || d.id !== e.pointerId) return; this.drag = null; if (e.type === 'pointerup' && this.board && !d.out) { const p = this.board.at(d.c, d.r).p; if (isSpecial(p)) { this.act({ c: d.c, r: d.r, tap: true }); this.sel = null; } } if (e.type === 'pointercancel') this.cancelled(d); };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  // Android a képernyő széléről induló húzást „vissza” gesztusnak veszi, és elveszi tőlünk az érintést: a cserét ilyenkor is végrehajtjuk.
  cancelled(d) {
    if (!this.board) return; if (d.out) { this.sel = null; return; } let { dx = 0, dy = 0 } = d; const edge = d.x < 48 ? 1 : d.x > this.W - 48 ? -1 : 0;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 5) { dx = edge; dy = 0; } if (!dx && !dy) return;
    const h = Math.abs(dx) > Math.abs(dy); this.edgeAt = performance.now(); this.sel = null;
    this.act({ c: d.c, r: d.r, dc: h ? Math.sign(dx) : 0, dr: h ? 0 : Math.sign(dy) });
  }
  // A mozgó figurára adott parancsot rövid ideig megjegyezzük, így gyors játéknál sem vész el érintés.
  act(a) { a.until = this.t + 0.28; this.want = a; this.tryAct(); }
  tryAct() {
    const a = this.want, b = this.board; if (!a) return;
    const ready = b.canGrab(b.at(a.c, a.r)) && (a.tap || !b.at(a.c + a.dc, a.r + a.dr) || b.canGrab(b.at(a.c + a.dc, a.r + a.dr)));
    if (!ready && this.t < a.until) return;
    this.want = null; if (a.tap ? b.tap(a.c, a.r) : b.swap(a.c, a.r, a.dc, a.dr)) { this.idle = 0; this.hint = null; }
  }

  // ---- Hatások ----
  burst(x, y, color, n, sp = 1, size = 1) { if (this.parts.length > 420) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (40 + Math.random() * 170) * sp; this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50 * sp, l: 0, m: 0.35 + Math.random() * 0.4, s: (5 + Math.random() * 9) * size, color, g: 260 }); } }
  // Hosszúkás, a mozgás irányába nyúló szikrák
  sparks(x, y, color, n, sp = 1, len = 1) { if (this.parts.length > 380) n = n / 3; n = Math.ceil(n * this.q); const a0 = Math.random() * 6.283; for (let i = 0; i < n; i++) { const a = a0 + (i + Math.random() * 0.8) / n * 6.283, v = (130 + Math.random() * 230) * sp; this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 0, m: 0.28 + Math.random() * 0.3, s: 4 + Math.random() * 3, color, g: 190, st: len }); } }
  // Lassan szálló, pislákoló csillámok
  twinkle(x, y, color, n, rad = 1) { if (this.parts.length > 380) return; n = Math.ceil(n * this.q); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, d = Math.random() * rad * this.s; this.parts.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: Math.cos(a) * 26, vy: Math.sin(a) * 26 - 16, l: -Math.random() * 0.15, m: 0.5 + Math.random() * 0.5, s: this.s * (0.3 + Math.random() * 0.4), color, g: 24, tw: Math.random() * 6 }); } }
  // Egy növekvő, elhalványuló fénykép: r0→r1 sugár, a = erősség, vr = forgás, wait = késleltetés
  lit(k, color, x, y, r0, r1, d, a = 1, vr = 0, wait = 0) { this.fx.push({ k: 'lit', tex: tex(k, color), x, y, r0, r1, d, a, vr, rot: vr ? Math.random() * 6 : 0, t0: this.t + wait }); }
  dim(a, d) { this.dims.push({ a, d, t0: this.t }); }
  pop(x, y, color, k = 1) { const s = this.s; this.lit('soft', color, x, y, s * 0.6 * k, s * 1.35 * k, 0.34, 0.95); this.lit('ring', color, x, y, s * 0.25 * k, s * 0.95 * k, 0.36, 0.75); this.lit('star', color, x, y, s * 1.15 * k, s * 0.35 * k, 0.3, 0.9, 1.5); }
  boom(x, y, R, color, hot) {
    const s = this.s; this.lit('soft', '#ffffff', x, y, s * 0.9, s * 1.6, 0.16, 0.9); this.lit('soft', color, x, y, R * 0.6, R * 1.75, 0.6, 0.95); this.lit('soft', hot, x, y, s, s * 2.2, 0.42, 0.9);
    this.lit('rays', color, x, y, R * 0.7, R * 1.9, 0.6, 0.85, 0.9); this.lit('wave', color, x, y, s * 0.4, R * 1.35, 0.5, 1); this.lit('wave', hot, x, y, s * 0.2, R * 0.95, 0.5, 0.7, 0, 0.07);
    this.sparks(x, y, hot, 20, R / s * 0.75, 1.5); this.sparks(x, y, color, 14, R / s * 0.5, 1); this.twinkle(x, y, hot, 9, R / s);
  }
  chips(x, y, cols, n) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 70 + Math.random() * 190; this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 130, l: 0, m: 0.5 + Math.random() * 0.35, s: 4 + Math.random() * 7, color: cols[i % cols.length], g: 900, chip: 1, a, va: (Math.random() - 0.5) * 18 }); } }
  word(text, big) { this.words.push({ text, t0: this.t, big }); }
  buzz(ms) { if (this.hooks.vibrate() && navigator.vibrate) navigator.vibrate(ms); }
  toGoal(type, c, r) {
    const el = document.querySelector(`[data-goal="${type}"] img`); if (!el) return this.hooks.goal(type);
    const q = el.getBoundingClientRect();
    this.fly.push({ n: goalIcon(type, this.kinds), x0: this.px(c), y0: this.py(r), x1: q.left + q.width / 2, y1: q.top + q.height / 2, k: q.width / this.s, t0: this.t + Math.random() * 0.06, d: 0.55 + Math.random() * 0.12, bend: (Math.random() - 0.5) * 120, type });
  }
  handle(e) {
    const X = e.c !== undefined ? this.px(e.c) : 0, Y = e.r !== undefined ? this.py(e.r) : 0;
    switch (e.t) {
      case 'swap': play('swap'); break;
      case 'badswap': play('bad'); break;
      case 'nudge': e.p._n = { t: this.t, dc: e.dc, dr: e.dr }; play('bad'); break;
      case 'match': {
        play('match', e.combo); this.buzz(8);
        if (!e.make) for (const i of e.cells) this.pop(this.px(i % this.board.w), this.py((i / this.board.w) | 0), HUE[KINDS[this.kinds[e.col]]], 1 + Math.min(e.combo || 0, 8) * 0.05);
        if ([4, 6, 8, 11].includes(e.combo)) this.word({ 4: 'Szép!', 6: 'Ragyogó!', 8: 'Káprázatos!', 11: 'Tündöklő!' }[e.combo], e.combo > 6); break;
      }
      case 'die': {
        e.p._d = this.t; this.dying.push(e); const x = this.px(e.p.x), y = this.py(e.p.y);
        if (e.p.k === 'n') { const col = HUE[KINDS[this.kinds[e.p.col]]]; if (e.how === 'pop') { this.burst(x, y, col, 4); this.sparks(x, y, col, 5); this.twinkle(x, y, col, 1, 0.4); } else if (e.how === 'fire') { this.lit('soft', col, x, y, this.s * 0.7, this.s * 1.1, 0.4, 0.8); this.lit('star', col, x, y, this.s * 0.8, this.s * 0.3, 0.32, 0.6, 1.5); this.sparks(x, y, col, 5, 1.1); } }
        break;
      }
      case 'make': e.p._m = this.t; play('make'); { const x = this.px(e.p.c), y = this.py(e.p.r); this.pop(x, y, '#ffe27a', 1.7); this.lit('rays', '#ffe27a', x, y, this.s * 0.8, this.s * 1.9, 0.7, 0.9, 1.4); this.sparks(x, y, '#ffe27a', 10); this.twinkle(x, y, '#ffe27a', 5, 0.8); } break;
      case 'land': e.p._l = this.t; e.p._v = Math.min(1, e.v / 13); play('land'); break;
      case 'goal': this.toGoal(e.type, e.c, e.r); break;
      case 'moss': play('moss'); this.burst(X, Y, e.left ? '#50f0c0' : '#9cf07a', 9, 0.8); break;
      case 'web': play('web'); this.burst(X, Y, '#e8f0ff', 10, 0.8, 0.7); break;
      case 'hive': play('honey'); this.board.at(e.c, e.r)._h = this.t; this.burst(X, Y, '#ffc040', 6); break;
      case 'break': play(e.type === 'stone' ? 'stone' : 'wood'); this.board.at(e.c, e.r)._h = this.t; this.chips(X, Y, e.type === 'stone' ? ['#9aa6cc', '#6d789e', '#7ce8ff'] : e.type === 'hive' ? ['#ffc94a', '#e88a10'] : ['#c4824a', '#8a5228', '#e0a468'], 10); this.buzz(10); break;
      case 'beam': play('beam'); this.buzz(18); this.shake = Math.max(this.shake, 5); this.lit('star', '#6fe0ff', X, Y, this.s * 1.2, this.s * 2.2, 0.35, 0.8, 0.6); this.lit('wave', '#6fe0ff', X, Y, this.s * 0.3, this.s * 1.5, 0.4, 0.9); this.fx.push({ k: 'beam', c: e.c, r: e.r, h: e.horiz, t0: this.t, d: 0.62 }); break;
      case 'blast': play('blast'); this.buzz(35); this.shake = Math.max(this.shake, 6 + e.rad * 2); this.dim(0.3, 0.55); this.boom(X, Y, (e.rad + 0.8) * this.s, '#ff7a20', '#ffd060'); break;
      case 'fly': play('fly'); this.fx.push({ k: 'fly', x0: X, y0: Y, x1: this.px(e.tc), y1: this.py(e.tr), t0: this.t, d: e.dur, carry: e.carry, side: Math.random() < 0.5 ? -1 : 1 }); this.burst(X, Y, '#d4ff5a', 10); break;
      case 'flyhit': this.shake = Math.max(this.shake, 3); this.pop(X, Y, '#d4ff5a', 1.6); this.sparks(X, Y, '#d4ff5a', 14, 1.2); this.twinkle(X, Y, '#d4ff5a', 5, 0.9); break;
      case 'prism': this.rayN = 0; this.dim(0.45, e.total + 0.5); this.fx.push({ k: 'prism', x: X, y: Y, t0: this.t, d: e.total + 0.1 }); break;
      case 'ray': play('ray', this.rayN++); this.fx.push({ k: 'ray', x0: X, y0: Y, x1: this.px(e.tc), y1: this.py(e.tr), t0: this.t, d: 0.3, color: HUE[KINDS[this.kinds[e.col]]] }); { const p = this.board.at(e.tc, e.tr).p, col = HUE[KINDS[this.kinds[e.col]]], x = this.px(e.tc), y = this.py(e.tr); if (p) p._r = this.t; this.lit('star', col, x, y, this.s * 1.5, this.s * 0.6, 0.35, 1, 2); this.lit('soft', col, x, y, this.s * 0.8, this.s, 0.5, 0.8); this.sparks(x, y, col, 3, 0.8); } break;
      case 'prismpop': play('prismpop'); this.buzz(40); this.shake = Math.max(this.shake, 9); RAINBOW.forEach((c, i) => this.lit('wave', c, X || this.W / 2, Y || this.H / 2, this.s * 0.5, this.s * (3 + i * 0.7), 0.6, 0.6, 0, i * 0.03)); break;
      case 'nova': play('prismpop'); this.buzz(80); this.shake = 15; this.dim(0.55, 1.5); this.flash = 1; this.boom(X, Y, this.s * 4, '#c07aff', '#ffd0ff'); RAINBOW.forEach((c, i) => { this.lit('wave', c, X, Y, this.s * 0.5, this.s * 11, 1.1, 1, 0, i * 0.06); this.sparks(X, Y, c, 9, 2.6, 2); }); this.lit('rays', '#ff8af0', X, Y, this.s * 2, this.s * 10, 1.2, 0.9, 0.7); break;
      case 'hammer': this.fx.push({ k: 'hammer', x: X, y: Y, t0: this.t, d: 0.42 }); break;
      case 'shuffle': play('fly'); this.word('Keverés!'); for (const p of e.ps) p._s = { t: this.t, x: p.sx, y: p.sy }; break;
      case 'won': this.word('Kész a liget!', true); play('win'); for (let i = 0; i < 7; i++) this.later.push({ at: this.t + 0.1 + i * 0.17, f: () => { const c = RAINBOW[i % 6], x = this.W * (0.15 + Math.random() * 0.7), y = this.H * (0.18 + Math.random() * 0.45); this.pop(x, y, c, 2.2); this.sparks(x, y, c, 22, 1.3, 1.4); this.twinkle(x, y, '#ffe27a', 6, 1.6); } }); break;
      case 'move': this.hooks.moves(e.left); break;
      case 'done': case 'lost': this.ended = { how: e.t, t: this.t }; break;
    }
  }

  frame(now) {
    if (!this.running) return;
    requestAnimationFrame(this.frame);
    let dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; if (this.paused || !this.board) return;
    // Ha a telefon nem bírja, kevesebb részecskét szórunk.
    this.slow += (Math.min(dt, 0.05) - this.slow) * 0.05; this.q = this.slow > 0.024 ? Math.max(0.35, this.q - dt) : Math.min(1, this.q + dt * 0.2);
    this.t += dt; const b = this.board, n = Math.max(1, Math.ceil(dt * this.speed / 0.0125));
    if (this.t - this.intro > 0.55) for (let i = 0; i < n; i++) { this.tryAct(); b.tick(dt * this.speed / n); if (b.ev.length) for (const e of b.ev.splice(0)) this.handle(e); }
    this.idle += dt; if (b.busy() || b.state !== 'play') { this.idle = 0; this.hint = null; } else if (this.idle > 5 && !this.hint) { const m = b.findMoves().sort((p, q) => q.s - p.s)[0]; if (m) this.hint = { ...m, t: this.t }; }
    this.draw(dt);
    if (this.ended && !this.fly.length && this.t - this.ended.t > 0.5) { const h = this.ended.how; this.ended = null; this.hooks.end(h); }
  }

  drawPiece(x, p, X, Y, k = 1, alpha = 1) {
    const n = p.k === 'n' ? KINDS[this.kinds[p.col]] : SPR[p.k], sp = this.sprite(n), s = this.s, t = this.t; let sx = k, sy = k, rot = 0, ax = 0;
    if (p._l) { const q = (t - p._l) / 0.26; if (q < 1) { const a = Math.sin(q * Math.PI * 1.5) * (1 - q) * 0.2 * p._v; sy *= 1 - a; sx *= 1 + a * 0.8; Y += a * s * 0.46; } else p._l = 0; }
    if (p._m) { const q = (t - p._m) / 0.34; if (q < 1) { const a = 0.35 + 0.65 * E.back(clamp(q)); sx *= a; sy *= a; } }
    if (p._r && t - p._r < 1.2) { X += Math.sin(t * 70 + p.id) * s * 0.035; sx *= 1.07; sy *= 1.07; }
    if (p._n) { const q = (t - p._n.t) / 0.2; if (q < 1) { const a = Math.sin(q * Math.PI) * s * 0.12; X += a * p._n.dc; Y += a * p._n.dr; } else p._n = null; }
    if (p.k === 'bv') rot = Math.PI / 2; else if (p.k === 'pr') rot = Math.sin(t * 1.6 + p.id) * 0.3;
    if (p.k === 'ff') { Y += Math.sin(t * 5 + p.id) * s * 0.035; rot = Math.sin(t * 3 + p.id) * 0.08; }
    if (p.k !== 'n' && p.k !== 'sd') { const a = 1 + Math.sin(t * 4 + p.id) * 0.025; sx *= a; sy *= a; const g = glow({ bh: '#3fc8ff', bv: '#3fc8ff', ln: '#ff9a30', ff: '#c0ff40', pr: '#ff80f0' }[p.k]), R = s * (1.7 + Math.sin(t * 4 + p.id) * 0.14); x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.5 * alpha; x.drawImage(g, X - R / 2, Y - R / 2, R, R); x.globalCompositeOperation = 'source-over'; }
    x.globalAlpha = alpha; const w = s * 1.0;
    if (rot || ax) { x.save(); x.translate(X, Y); x.rotate(rot); x.drawImage(sp, -w * sx / 2, -w * sy / 2, w * sx, w * sy); x.restore(); } else x.drawImage(sp, X - w * sx / 2, Y - w * sy / 2, w * sx, w * sy);
    x.globalAlpha = 1;
  }

  draw(dt) {
    const { x, board: b, s, t, dpr } = this; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, this.W, this.H);
    x.save(); if (this.shake > 0.2) { x.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake); this.shake *= Math.exp(-9 * dt); }
    const inn = clamp((t - this.intro) / 0.5), P = this.backPad; x.save(); if (inn < 1) { x.globalAlpha = inn; x.translate(0, (1 - E.back(inn)) * 40); }
    x.drawImage(this.back, this.ox - P, this.oy - P, b.w * s + P * 2, b.h * s + P * 2); x.globalAlpha = 1;
    for (const q of b.cells) if (q.moss) x.drawImage(this.sprite('moss' + q.moss), this.ox + q.c * s, this.oy + q.r * s, s, s);
    // figurák; a felül beeső új figurák fokozatosan tűnnek elő
    let top = null; const sel = this.sel, hint = this.hint;
    for (const q of b.cells) {
      const p = q.p; if (!p) continue; if (p.st === 'swap' && p.top) { top = p; continue; }
      let X = this.px(p.x), Y = this.py(p.y), k = 1, a = 1, clip = false;
      if (p.spawnTop !== undefined) { const o = p.spawnTop - p.y; if (o >= 0.95) continue; if (o > 0) { clip = true; x.save(); x.beginPath(); x.rect(this.ox + q.c * s - 2, this.oy + p.spawnTop * s, s + 4, s * 3); x.clip(); } else p.spawnTop = undefined; }
      if (p._s) { const u = (t - p._s.t) / 0.5; if (u < 1) { const e = E.inOut(u); X = this.px(p._s.x + (p.x - p._s.x) * e); Y = this.py(p._s.y + (p.y - p._s.y) * e); } else p._s = null; }
      if (inn < 1) k = E.back(clamp(inn * 1.8 - (q.c + q.r) * 0.045)) || 0.01;
      if (sel && sel.c === q.c && sel.r === q.r && p.st === 'idle') { k = 1.1; x.fillStyle = 'rgba(255,240,170,.3)'; x.strokeStyle = '#fff0a8'; x.lineWidth = 2; x.beginPath(); x.roundRect(this.ox + q.c * s + 1.5, this.oy + q.r * s + 1.5, s - 3, s - 3, s * 0.16); x.fill(); x.stroke(); }
      if (hint) { const u = Math.max(0, Math.sin((t - hint.t) * 4.2)) * 0.12, me = hint.c === q.c && hint.r === q.r, ot = !hint.tap && hint.c + hint.dc === q.c && hint.r + hint.dr === q.r; if (me || ot) { const d = me ? 1 : -1; if (!hint.tap) { X += hint.dc * d * u * s; Y += hint.dr * d * u * s; } k = 1 + u * 0.6; } }
      if (k > 0) this.drawPiece(x, p, X, Y, k, a); if (clip) x.restore(); if (q.web) x.drawImage(this.sprite('web'), this.ox + q.c * s, this.oy + q.r * s, s, s);
    }
    for (const q of b.cells) if (q.block) { const n = q.block.type === 'bark' ? 'bark' + q.block.hp : q.block.type === 'stone' ? 'stone' + q.block.hp : 'hive'; let k = 1, r = 0; if (q._h) { const u = (t - q._h) / 0.3; if (u < 1) { k = 1 + Math.sin(u * Math.PI) * 0.13; r = Math.sin(u * 18) * 0.09 * (1 - u); } } x.save(); x.translate(this.px(q.c), this.py(q.r)); x.rotate(r); x.drawImage(this.sprite(n), -s * k / 2, -s * k / 2, s * k, s * k); x.restore(); }
    if (top) this.drawPiece(x, top, this.px(top.x), this.py(top.y), 1 + Math.sin(clamp((t - (top._sw ??= t)) / 0.17) * Math.PI) * 0.12); for (const q of b.cells) if (q.p && q.p.st !== 'swap') q.p._sw = undefined;
    this.dying = this.dying.filter((e) => {
      const u = (t - e.p._d) / (e.how === 'merge' ? 0.15 : 0.2); if (u >= 1 || e.how === 'fire' || e.how === 'seed') return false;
      if (e.how === 'merge') { const q = E.inOut(u); this.drawPiece(x, e.p, this.px(e.p.x + (e.tx - e.p.x) * q), this.py(e.p.y + (e.ty - e.p.y) * q), 1 - 0.3 * q, 1 - 0.35 * q); }
      else this.drawPiece(x, e.p, this.px(e.p.x), this.py(e.p.y), u < 0.35 ? 1 + u * 0.55 : 1.19 * (1 - (u - 0.35) / 0.65) + 0.01, u < 0.5 ? 1 : 2 - 2 * u); return true;
    });
    x.restore(); this.drawFx(x, dt); x.restore(); this.drawTop(x);
  }

  drawFx(x, dt) {
    const { s, t } = this;
    this.later = this.later.filter((q) => q.at > t || q.f());
    // Nagy robbanásnál a tábla kissé elsötétül, így jobban világít a fény.
    let dark = 0; this.dims = this.dims.filter((q) => { const u = (t - q.t0) / q.d; if (u < 1) dark = Math.max(dark, q.a * Math.min(1, u * 8, (1 - u) * 2.5)); return u < 1; }); if (dark) { x.globalAlpha = dark; x.fillStyle = '#0a0428'; x.fillRect(-30, -30, this.W + 60, this.H + 60); }
    x.globalCompositeOperation = 'lighter'; if (this.flash > 0.02) { if (!CALM) { x.globalAlpha = this.flash * 0.4; x.fillStyle = '#ffd8ff'; x.fillRect(-30, -30, this.W + 60, this.H + 60); } this.flash *= Math.exp(-7 * dt); }
    // Sok egyszerre égő fény összeadva fehérbe égne ki: ilyenkor egyenként halványabbak.
    let lits = 0; for (const f of this.fx) if (f.k === 'lit' && f.t0 <= t) lits += f.a * (1 - (t - f.t0) / f.d); const ease = 1 / (1 + Math.max(0, lits - 7) * 0.075);
    this.fx = this.fx.filter((f) => {
      const u = (t - f.t0) / f.d; if (u >= 1) return false; if (u < 0) return true;
      if (f.k === 'lit') { const R = f.r0 + (f.r1 - f.r0) * E.out(u); x.globalAlpha = f.a * ease * (1 - u) ** 1.3; if (f.vr) { x.save(); x.translate(f.x, f.y); x.rotate(f.rot + f.vr * (t - f.t0)); x.drawImage(f.tex, -R, -R, R * 2, R * 2); x.restore(); } else x.drawImage(f.tex, f.x - R, f.y - R, R * 2, R * 2); }
      else if (f.k === 'beam') {
        const X = this.px(f.c), Y = this.py(f.r), lim = (f.h ? this.W : this.H), h = Math.min(lim, (t - f.t0) / BEAM_STEP * s), a = 1 - u; x.save(); x.translate(X, Y); if (!f.h) x.rotate(Math.PI / 2);
        const bar = tex('bar', '#2f9dff'), fl = 0.9 + Math.sin(t * 90) * 0.1; const m = Math.max(0.45, ease); for (const [w, al] of [[2.4, 0.4 * m], [1, 0.9 * m], [0.4, 1]]) { const q = s * w * (0.25 + a * 0.75) * fl; x.globalAlpha = al * a; x.drawImage(bar, -h, -q / 2, h * 2, q); }
        x.globalAlpha = Math.min(1, a * 1.5) * m; for (const d of [-1, 1]) { const R = s * 1.15; x.drawImage(glow('#6fe0ff'), d * h - R, -R, R * 2, R * 2); x.drawImage(tex('star', '#6fe0ff'), d * h - R * 1.2, -R * 1.2, R * 2.4, R * 2.4); } x.restore(); if (h < lim && Math.random() < 0.7 * this.q) for (const d of [-1, 1]) this.sparks(X + (f.h ? d * h : 0), Y + (f.h ? 0 : d * h), '#6fe0ff', 1, 0.8);
      } else if (f.k === 'ray') { // cikázó villám
        const dx = f.x1 - f.x0, dy = f.y1 - f.y0, L = Math.hypot(dx, dy) || 1, N = Math.max(3, Math.round(L / (s * 0.55))), z = Math.floor(t * 28); x.lineJoin = x.lineCap = 'round'; x.beginPath(); x.moveTo(f.x0, f.y0); for (let i = 1; i <= N; i++) { const q = i / N, o = i === N ? 0 : Math.sin(i * 12.9 + z * 7.7 + f.x1) * s * 0.17 + Math.sin(q * Math.PI) * s * 0.35; x.lineTo(f.x0 + dx * q - dy / L * o, f.y0 + dy * q + dx / L * o); }
        for (const [w, c, a] of [[0.34, f.color, 0.28], [0.15, f.color, 0.75], [0.055, '#fff', 1]]) { x.globalAlpha = (1 - u) * a; x.strokeStyle = c; x.lineWidth = s * w; x.stroke(); }
      }
      else if (f.k === 'prism') { const R = s * (1.5 + Math.sin(t * 22) * 0.15 + u * 0.9); x.globalAlpha = 0.9; x.drawImage(glow('#ff8af0'), f.x - R, f.y - R, R * 2, R * 2); for (const d of [1, -1]) { const Q = R * (d > 0 ? 1.7 : 1.25); x.save(); x.translate(f.x, f.y); x.rotate(t * 1.7 * d); x.globalAlpha = Math.min(1, u * 5) * 0.8; x.drawImage(tex('rays', d > 0 ? '#ff8af0' : '#ffe27a'), -Q, -Q, Q * 2, Q * 2); x.restore(); } x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.save(); x.translate(f.x, f.y); x.rotate(t * 9); const k = s * (1 + u * 0.3); x.drawImage(this.sprite('prism'), -k / 2, -k / 2, k, k); x.restore(); x.globalCompositeOperation = 'lighter'; }
      else if (f.k === 'fly') {
        const e = E.inOut(u), dx = f.x1 - f.x0, dy = f.y1 - f.y0, L = Math.hypot(dx, dy) || 1, arc = Math.sin(e * Math.PI) * (40 + L * 0.28) * f.side, X = f.x0 + dx * e - (dy / L) * arc, Y = f.y0 + dy * e + (dx / L) * arc - Math.sin(e * Math.PI) * 24, k = s * (1 + Math.sin(e * Math.PI) * 0.45), R = k * 2.6;
        x.globalAlpha = 0.8; x.drawImage(glow('#c8ff50'), X - R / 2, Y - R / 2, R, R); this.parts.push({ x: X, y: Y, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30, l: 0, m: 0.5, s: 13, color: '#d4ff5a', g: 0 }); if (Math.random() < 0.35 * this.q) this.twinkle(X, Y, '#d4ff5a', 1, 0.25);
        x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; if (f.carry) { x.save(); x.translate(X, Y + k * 0.5); if (f.carry === 'bv') x.rotate(1.571); x.drawImage(this.sprite(SPR[f.carry]), -k * 0.35, -k * 0.35, k * 0.7, k * 0.7); x.restore(); } x.save(); x.translate(X, Y); x.rotate(Math.sin(t * 30) * 0.1 + dx / L * 0.4); x.scale(1, 1 + Math.sin(t * 60) * 0.05); x.drawImage(this.sprite('firefly'), -k / 2, -k / 2, k, k); x.restore(); x.globalCompositeOperation = 'lighter';
      } else if (f.k === 'hammer') { const a = u < 0.7 ? -1.1 * E.out(u / 0.7) + 0.2 : -0.9 + 1.5 * ((u - 0.7) / 0.3); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.save(); x.translate(f.x + s * 0.8, f.y + s * 0.8); x.rotate(a + 0.3); x.drawImage(document.querySelector('[data-tool=hammer] img'), -s * 1.5, -s * 1.7, s * 2, s * 2); x.restore(); x.globalCompositeOperation = 'lighter'; }
      return true;
    });
    let chips = false; for (const p of this.parts) { p.l += dt; p.vy += p.g * dt; p.vx *= 1 - 1.8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.chip) { chips = true; continue; } const q = 1 - p.l / p.m; if (q > 0 && p.l >= 0 && p.st) { const v = Math.hypot(p.vx, p.vy) || 1, L = Math.min(s * 1.1, v * 0.085) * p.st + p.s, w = p.s * (0.5 + q * 0.7), a = p.vx / v, b = p.vy / v; x.save(); x.transform(a, b, -b, a, p.x, p.y); x.globalAlpha = Math.min(1, q * 1.6); x.drawImage(glow(p.color), -L / 2, -w, L, w * 2); x.restore(); } else if (q > 0 && p.l >= 0 && p.tw !== undefined) { const z = p.s * (0.35 + 0.65 * Math.abs(Math.sin(t * 9 + p.tw))) * Math.min(1, q * 2); x.globalAlpha = Math.min(1, q * 2); x.drawImage(tex('star', p.color), p.x - z, p.y - z, z * 2, z * 2); } else if (q > 0 && p.l >= 0) { x.globalAlpha = q; const z = p.s * (0.4 + q) * 1.6; x.drawImage(glow(p.color), p.x - z / 2, p.y - z / 2, z, z); } }
    x.globalCompositeOperation = 'source-over'; if (chips) for (const p of this.parts) if (p.chip) { const q = 1 - p.l / p.m; if (q <= 0) continue; p.a += p.va * dt; x.globalAlpha = Math.min(1, q * 2); x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.color; x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * 0.66); x.restore(); }
    x.globalAlpha = 1; this.parts = this.parts.filter((p) => p.l < p.m);
  }
  drawTop(x) {
    const { t, s } = this;
    this.fly = this.fly.filter((f) => { const u = (t - f.t0) / f.d; if (u >= 1) { this.hooks.goal(f.type); play('collect', (this.cn = (this.cn || 0) + 1)); this.lit('star', '#ffe27a', f.x1, f.y1, s * 0.4, s * 0.95, 0.3, 0.9, 1.5); this.burst(f.x1, f.y1, '#ffe27a', 4, 0.6); return false; } if (u < 0) return true; const e = u * u * (3 - 2 * u), X = f.x0 + (f.x1 - f.x0) * e + Math.sin(e * Math.PI) * f.bend, Y = f.y0 + (f.y1 - f.y0) * e + Math.sin(e * Math.PI) * 26, k = s * ((1 + Math.sin(Math.min(1, u * 2) * Math.PI) * 0.3) * (1 - e) + f.k * e); if (Math.random() < 0.4 * this.q && this.parts.length < 300) this.parts.push({ x: X, y: Y, vx: 0, vy: 12, l: 0, m: 0.35, s: 9, color: '#ffe27a', g: 0 }); x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.55; x.drawImage(glow('#ffe27a'), X - k * 0.85, Y - k * 0.85, k * 1.7, k * 1.7); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.drawImage(this.sprite(f.n), X - k / 2, Y - k / 2, k, k); return true; });
    this.words = this.words.filter((w) => { const u = (t - w.t0) / (w.big ? 1.3 : 1); if (u >= 1) return false; const k = u < 0.25 ? E.back(u / 0.25) : 1, z = Math.min(this.W * 0.13, w.big ? 54 : 44); x.save(); x.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1; x.translate(this.W / 2, this.oy + this.board.h * s * 0.42 - u * 30); x.scale(k, k); x.rotate(-0.04); x.font = `700 ${z}px Quicksand, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = z * 0.24; x.strokeStyle = '#5a1a7a'; x.strokeText(w.text, 0, 3); const g = x.createLinearGradient(0, -z / 2, 0, z / 2); g.addColorStop(0, '#fffbe0'); g.addColorStop(1, '#ffb52e'); x.fillStyle = g; x.fillText(w.text, 0, 0); x.restore(); return true; });
  }
}
