// Fényliget – valós idejű hármas párosító motor (megjelenítés nélkül, determinisztikus).
// A nézet az `ev` eseménylistából és a figurák x/y koordinátáiból dolgozik.

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const G = 46, VMAX = 17, SWAP_T = 0.17, CLEAR_T = 0.17, MERGE_T = 0.15, BEAM_STEP = 0.032;
const SPECIAL = new Set(['bh', 'bv', 'ln', 'ff', 'pr']);
export const isSpecial = (p) => !!p && SPECIAL.has(p.k);
const isBeam = (p) => p.k === 'bh' || p.k === 'bv';

/* Pályatérkép jelei:
   .  üres mező   #  lyuk        1 2 3  kéregláda (ennyi ütés)
   s  kő (csak erősítő töri, 2 ütés)    w  pókháló egy figurán
   h  kaptár      o  makk (le kell juttatni)
   A `moss` térképen 1/2 = moharétegek száma. */
export class Board {
  constructor(level, seed = (Math.random() * 2 ** 32) >>> 0) {
    this.level = level;
    this.rand = rng(seed);
    this.h = level.map.length;
    this.w = level.map[0].length;
    this.colors = level.colors;
    this.moves = level.moves;
    this.now = 0;
    this.ev = [];
    this.queue = [];
    this.nextId = 1;
    this.state = 'play';
    this.scanAt = Infinity;
    this.cells = [];
    this.swaps = [];
    this.flying = 0;
    this.combo = 0;
    this.usedMoves = 0;
    for (let r = 0; r < this.h; r++) for (let c = 0; c < this.w; c++) {
      const ch = level.map[r][c];
      const cell = { c, r, open: ch !== '#', p: null, block: null, web: 0, moss: 0, hold: 0 };
      if ('123'.includes(ch)) cell.block = { type: 'bark', hp: +ch };
      if (ch === 's') cell.block = { type: 'stone', hp: 1 };
      if (ch === 'h') cell.block = { type: 'hive', hp: 99 };
      if (ch === 'w') cell.web = 1;
      if (level.moss && cell.open) cell.moss = +level.moss[r][c] || 0;
      cell.seed = ch === 'o';
      this.cells.push(cell);
    }
    this.topOf = []; this.bottomOf = [];
    for (let c = 0; c < this.w; c++) {
      let t = -1, b = -1;
      for (let r = 0; r < this.h; r++) if (this.at(c, r).open) { if (t < 0) t = r; b = r; }
      this.topOf.push(t); this.bottomOf.push(b);
    }
    const count = (f) => this.cells.reduce((n, x) => n + f(x), 0);
    this.goals = level.goals.map(([type, n]) => ({
      type,
      n: n || count((x) => type === 'moss' ? x.moss : type === 'web' ? x.web : type === 'seed' ? +x.seed
        : x.block && x.block.type === type ? 1 : 0),
    }));
    this.fill();
  }

  at(c, r) { return c < 0 || r < 0 || c >= this.w || r >= this.h ? null : this.cells[r * this.w + c]; }
  emit(t, d) { this.ev.push({ t, ...d }); }
  after(dt, fn) { this.queue.push({ at: this.now + dt, fn }); }
  goal(type) { return this.goals.find((g) => g.type === type && g.n > 0); }

  make(c, r, k = 'n', col = -1) {
    return { id: this.nextId++, k, col, c, r, x: c, y: r, fx: c, st: 'idle', vy: 0, wait: 0, landT: 0, born: this.now };
  }
  randColor() { return (this.rand() * this.colors) | 0; }

  fill() {
    for (let attempt = 0; attempt < 300; attempt++) {
      for (const x of this.cells) {
        x.p = null;
        if (!x.open || x.block) continue;
        if (x.seed) { x.p = this.make(x.c, x.r, 'sd'); continue; }
        let col, tries = 0;
        x.p = this.make(x.c, x.r);
        do { col = this.randColor(); x.p.col = col; } while (++tries < 40 && this.makesMatch(x.c, x.r));
      }
      if (!this.findGroups().length && this.findMoves(true).length) return;
    }
  }

  colAt(c, r) {
    const x = this.at(c, r);
    return x && x.p && x.p.k === 'n' && x.p.st === 'idle' ? x.p.col : -1;
  }

  // Része-e a (c,r) mező egy párosításnak? Visszaadja az erősségét (0 = nem).
  makesMatch(c, r) {
    const col = this.colAt(c, r);
    if (col < 0) return 0;
    const run = (dc, dr) => { let n = 0; while (this.colAt(c + dc * (n + 1), r + dr * (n + 1)) === col) n++; return n; };
    const L = run(-1, 0), R = run(1, 0), U = run(0, -1), D = run(0, 1);
    const h = L + R + 1, v = U + D + 1;
    if (h >= 5 || v >= 5) return 9;
    if (h >= 3 && v >= 3) return 7;
    if (h === 4 || v === 4) return 5;
    let sq = 0;
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]])
      if (this.colAt(c + a, r) === col && this.colAt(c, r + b) === col && this.colAt(c + a, r + b) === col) sq = 1;
    if (sq) return 4;
    return h >= 3 || v >= 3 ? 3 : 0;
  }

  findGroups() {
    const W = this.w, H = this.h, units = [];
    const line = (c, r, dc, dr) => {
      const col = this.colAt(c, r);
      if (col < 0 || this.colAt(c - dc, r - dr) === col) return;
      let n = 1; while (this.colAt(c + dc * n, r + dr * n) === col) n++;
      if (n >= 3) units.push({ kind: dc ? 'h' : 'v', n, col, cells: Array.from({ length: n }, (_, i) => (r + dr * i) * W + c + dc * i) });
    };
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      line(c, r, 1, 0); line(c, r, 0, 1);
      const col = this.colAt(c, r);
      if (col >= 0 && this.colAt(c + 1, r) === col && this.colAt(c, r + 1) === col && this.colAt(c + 1, r + 1) === col)
        units.push({ kind: 'q', n: 4, col, cells: [r * W + c, r * W + c + 1, (r + 1) * W + c, (r + 1) * W + c + 1] });
    }
    const groups = [];
    for (const u of units) {
      const hit = groups.filter((g) => u.cells.some((i) => g.cells.has(i)));
      const g = { col: u.col, cells: new Set(u.cells), units: [u] };
      for (const o of hit) { o.cells.forEach((i) => g.cells.add(i)); g.units.push(...o.units); groups.splice(groups.indexOf(o), 1); }
      groups.push(g);
    }
    return groups;
  }

  resolveGroup(g, prefer) {
    const lines = g.units.filter((u) => u.kind !== 'q');
    const maxLine = lines.reduce((m, u) => Math.max(m, u.n), 0);
    const hs = lines.filter((u) => u.kind === 'h'), vs = lines.filter((u) => u.kind === 'v');
    let make = null, cross = -1;
    for (const a of hs) for (const b of vs) for (const i of a.cells) if (b.cells.includes(i)) cross = i;
    if (maxLine >= 5) make = 'pr';
    else if (cross >= 0) make = 'ln';
    else if (maxLine === 4) make = lines.find((u) => u.n === 4).kind === 'h' ? 'bv' : 'bh';
    else if (g.units.some((u) => u.kind === 'q')) make = 'ff';
    let into = -1;
    if (make) {
      const ids = [...g.cells];
      into = ids.find((i) => prefer && prefer.includes(i)) ?? (cross >= 0 ? cross : ids[ids.length >> 1]);
      if (this.cells[into].web) into = ids.find((i) => !this.cells[i].web) ?? -1;
    }
    this.combo++;
    this.emit('match', { cells: [...g.cells], col: g.col, make, into, combo: this.combo });
    const hurt = new Set();
    for (const i of g.cells) {
      const x = this.cells[i];
      this.countColor(x.p);
      this.clearMoss(x);
      if (x.web) { x.web = 0; this.emit('web', { c: x.c, r: x.r }); this.reach('web', x); }
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const y = this.at(x.c + a, x.r + b);
        if (y && y.block && !hurt.has(y)) { hurt.add(y); this.hurtBlock(y, false); }
      }
      if (i === into) {
        x.p = this.make(x.c, x.r, make);
        x.hold = Math.max(x.hold, this.now + MERGE_T);
        this.emit('make', { p: x.p, k: make });
      } else {
        this.emit('die', { p: x.p, how: into >= 0 ? 'merge' : 'pop', tx: into >= 0 ? this.cells[into].c : 0, ty: into >= 0 ? this.cells[into].r : 0 });
        x.p = null;
        x.hold = Math.max(x.hold, this.now + (into >= 0 ? MERGE_T : CLEAR_T));
      }
    }
  }

  countColor(p) {
    if (!p || p.k !== 'n') return;
    this.reach('c' + p.col, p);
  }
  reach(type, at) {
    const g = this.goal(type);
    if (!g) return;
    g.n--;
    this.emit('goal', { type, c: at.x ?? at.c, r: at.y ?? at.r, left: g.n });
    if (type === 'honey' && g.n === 0) this.after(0.25, () => {
      for (const x of this.cells) if (x.block && x.block.type === 'hive') { x.block = null; this.emit('break', { c: x.c, r: x.r, type: 'hive' }); }
    });
    if (this.state === 'play' && this.goals.every((q) => q.n <= 0)) { this.state = 'won'; this.emit('won', {}); }
  }
  clearMoss(x) {
    if (!x.moss || x.block) return;
    x.moss--;
    this.emit('moss', { c: x.c, r: x.r, left: x.moss });
    this.reach('moss', x);
  }
  hurtBlock(x, power) {
    const b = x.block;
    if (b.type === 'stone' && !power) return;
    if (b.type === 'hive') { this.emit('hive', { c: x.c, r: x.r }); this.reach('honey', x); return; }
    b.hp--;
    this.emit('break', { c: x.c, r: x.r, type: b.type, hp: b.hp });
    if (b.hp <= 0) { x.block = null; x.hold = Math.max(x.hold, this.now + 0.12); this.reach(b.type, x); }
  }

  // Erősítő vagy szerszám találata egy mezőn.
  hit(c, r, near = false) {
    const x = this.at(c, r);
    if (!x || !x.open) return;
    if (x.block) { this.hurtBlock(x, true); return; }
    if (x.web) { x.web = 0; this.emit('web', { c, r }); this.reach('web', x); this.clearMoss(x); return; }
    this.clearMoss(x);
    const p = x.p;
    if (!p || p.k === 'sd') return;
    if (isSpecial(p)) { if (this.now - p.born > 0.05) this.fire(x); return; }
    x.p = null;
    this.countColor(p);
    this.emit('die', { p, how: 'pop' });
    x.hold = Math.max(x.hold, this.now + 0.1);
    if (near) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const y = this.at(c + a, r + b);
      if (y && y.block) this.hurtBlock(y, false);
    }
  }
  holdCell(c, r, t) { const x = this.at(c, r); if (x) x.hold = Math.max(x.hold, this.now + t); }

  fire(x, col) {
    const p = x.p;
    x.p = null;
    this.emit('die', { p, how: 'fire' });
    this.effect(p.k, x.c, x.r, col);
  }
  effect(k, c, r, col) {
    if (k === 'bh' || k === 'bv') this.beam(c, r, k === 'bh');
    else if (k === 'ln') this.blast(c, r, 2);
    else if (k === 'ff') this.fly(c, r, null);
    else if (k === 'pr') this.prism(c, r, col ?? this.commonColor(), null);
  }
  beam(c, r, horiz) {
    this.emit('beam', { c, r, horiz });
    const n = horiz ? this.w : this.h, o = horiz ? c : r, far = Math.max(o, n - 1 - o);
    for (let i = 0; i < n; i++) horiz ? this.holdCell(i, r, far * BEAM_STEP + 0.1) : this.holdCell(c, i, far * BEAM_STEP + 0.1);
    for (let d = 0; d <= far; d++) this.after(d * BEAM_STEP, () => {
      for (const s of d ? [o - d, o + d] : [o]) if (s >= 0 && s < n) horiz ? this.hit(s, r) : this.hit(c, s);
    });
  }
  blast(c, r, rad) {
    this.emit('blast', { c, r, rad });
    for (let a = -rad; a <= rad; a++) for (let b = -rad; b <= rad; b++) {
      const d = Math.max(Math.abs(a), Math.abs(b));
      this.holdCell(c + a, r + b, 0.12 + rad * 0.045);
      this.after(0.05 + d * 0.04, () => this.hit(c + a, r + b));
    }
  }
  fly(c, r, carry) {
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { this.holdCell(c + a, r + b, 0.14); this.hit(c + a, r + b); }
    const t = this.pickTarget(c, r);
    if (!t) return;
    t.aim = this.now + 1.5;
    const dur = 0.5 + Math.hypot(t.c - c, t.r - r) * 0.045;
    this.flying++;
    this.emit('fly', { c, r, tc: t.c, tr: t.r, dur, carry });
    this.after(dur, () => {
      this.flying--; t.aim = 0;
      this.emit('flyhit', { c: t.c, r: t.r });
      this.hit(t.c, t.r);
      if (carry) this.effect(carry, t.c, t.r);
    });
  }
  pickTarget(c, r) {
    let best = null, bs = -1;
    for (const x of this.cells) {
      if (!x.open || x.aim > this.now || (x.c === c && x.r === r)) continue;
      let s = this.rand();
      if (x.block) s += this.goal(x.block.type === 'hive' ? 'honey' : x.block.type) ? 14 : x.block.type === 'hive' ? -5 : 5;
      else if (!x.p) s -= 5;
      if (x.web) s += this.goal('web') ? 14 : 4;
      if (x.moss && !x.block) s += this.goal('moss') ? 12 : 0;
      if (x.p && x.p.k === 'n' && this.goal('c' + x.p.col)) s += 7;
      if (x.p && x.p.k === 'sd') s -= 20;
      if (this.goal('seed')) for (let q = x.r - 1; q >= 0; q--) { const y = this.at(x.c, q); if (y.p && y.p.k === 'sd') { s += 13; break; } }
      if (isSpecial(x.p)) s -= 3;
      if (s > bs) { bs = s; best = x; }
    }
    return best;
  }
  commonColor() {
    const n = Array(this.colors).fill(0);
    for (const x of this.cells) if (x.p && x.p.k === 'n') n[x.p.col] += this.goal('c' + x.p.col) ? 1.5 : 1;
    return n.indexOf(Math.max(...n));
  }
  prism(c, r, col, turn) {
    const list = this.cells.filter((x) => x.p && x.p.k === 'n' && x.p.col === col && x.p.st !== 'swap');
    list.sort((a, b) => Math.hypot(a.c - c, a.r - r) - Math.hypot(b.c - c, b.r - r));
    const step = Math.min(0.055, 0.9 / Math.max(1, list.length)), total = 0.25 + list.length * step;
    this.emit('prism', { c, r, col, total });
    this.holdCell(c, r, total + 0.1);
    list.forEach((x, i) => {
      x.hold = Math.max(x.hold, this.now + total + 0.12);
      this.after(0.1 + i * step, () => {
        this.emit('ray', { c, r, tc: x.c, tr: x.r, col });
        if (turn && x.p && x.p.k === 'n') {
          this.countColor(x.p);
          x.p = this.make(x.c, x.r, turn === 'beam' ? (this.rand() < 0.5 ? 'bh' : 'bv') : turn);
          this.emit('make', { p: x.p, k: x.p.k });
        }
      });
    });
    this.after(total, () => {
      this.emit('prismpop', { c, r, col });
      if (turn) list.forEach((x, i) => { x.hold = this.now + i * 0.05 + 0.1; this.after(i * 0.05, () => { if (isSpecial(x.p)) this.fire(x); }); });
      else for (const x of list) if (x.p && x.p.col === col) this.hit(x.c, x.r, true);
    });
  }

  comboFire(x, a, b) {
    const { c, r } = x, kinds = [a.k, b.k], has = (k) => kinds.includes(k), beam = isBeam(a) || isBeam(b);
    this.emit('combo', { c, r, a: a.k, b: b.k });
    if (a.k === 'pr' && b.k === 'pr') {
      this.emit('nova', { c, r });
      for (const y of this.cells) {
        const d = Math.hypot(y.c - c, y.r - r);
        y.hold = Math.max(y.hold, this.now + 1);
        this.after(0.2 + d * 0.07, () => {
          if (isSpecial(y.p)) { this.emit('die', { p: y.p, how: 'pop' }); y.p = null; } else this.hit(y.c, y.r);
        });
      }
    } else if (has('pr')) {
      const o = a.k === 'pr' ? b : a;
      this.prism(c, r, this.commonColor(), isBeam(o) ? 'beam' : o.k);
    } else if (has('ff')) {
      if (a.k === b.k) for (let i = 0; i < 3; i++) this.after(i * 0.08, () => this.fly(c, r, null));
      else this.fly(c, r, a.k === 'ff' ? b.k : a.k);
    } else if (has('ln') && beam) {
      for (const d of [-1, 0, 1]) {
        if (this.at(c, r + d)) this.beam(c, r + d, true);
        if (this.at(c + d, r)) this.beam(c + d, r, false);
      }
    } else if (has('ln')) this.blast(c, r, 4);
    else { this.beam(c, r, true); this.beam(c, r, false); }
  }

  // ---- Játékos műveletei ----
  canGrab(x) { return !!x && x.open && !x.block && !x.web && x.p && x.p.st === 'idle' && x.hold <= this.now; }
  swap(c, r, dc, dr) {
    if (this.state !== 'play' || this.moves <= 0) return false;
    const a = this.at(c, r), b = this.at(c + dc, r + dr);
    if (!this.canGrab(a)) return false;
    if (!this.canGrab(b)) { this.emit('nudge', { p: a.p, dc, dr }); return false; }
    this.startSwap(a, b, false);
    this.emit('swap', {});
    return true;
  }
  startSwap(a, b, back) {
    const pa = a.p, pb = b.p;
    a.p = pb; b.p = pa;
    for (const [p, x] of [[pa, b], [pb, a]]) { p.sx = p.x; p.sy = p.y; p.c = x.c; p.r = x.r; p.st = 'swap'; p.t0 = this.now; }
    pa.top = true; pb.top = false;
    this.swaps.push({ a, b, pa, pb, end: this.now + SWAP_T, back });
  }
  finishSwap(s) {
    const { a, b, pa, pb } = s;
    for (const p of [pa, pb]) if (p.st === 'swap') { p.st = 'idle'; p.x = p.c; p.y = p.r; p.landT = this.now; }
    if (s.back) { this.scan(); return; }
    if (b.p !== pa || a.p !== pb) { this.useMove(); this.scan(); return; }
    // pa a húzott figura, most a b mezőn áll
    if ((isSpecial(pa) && isSpecial(pb)) || ((pa.k === 'pr' || pb.k === 'pr') && (pa.k === 'n' || pb.k === 'n'))) {
      this.useMove();
      if (isSpecial(pa) && isSpecial(pb)) {
        a.p = b.p = null;
        this.emit('die', { p: pa, how: 'fire' }); this.emit('die', { p: pb, how: 'fire' });
        this.holdCell(a.c, a.r, 0.2);
        this.comboFire(b, pa, pb);
      } else this.fire(pa.k === 'pr' ? b : a, pa.k === 'pr' ? pb.col : pa.col);
      return;
    }
    const sp = isSpecial(pa) ? b : isSpecial(pb) ? a : null;
    const ia = a.r * this.w + a.c, ib = b.r * this.w + b.c;
    const groups = this.findGroups().filter((g) => g.cells.has(ia) || g.cells.has(ib));
    if (!sp && !groups.length) { this.startSwap(b, a, true); this.emit('badswap', {}); return; }
    this.useMove();
    for (const g of groups) this.resolveGroup(g, [ib, ia]);
    if (sp && sp.p) this.fire(sp);
  }
  useMove() { this.moves--; this.usedMoves++; this.combo = 0; this.emit('move', { left: this.moves }); }
  tap(c, r) {
    const x = this.at(c, r);
    if (this.state !== 'play' || this.moves <= 0 || !this.canGrab(x) || !isSpecial(x.p)) return false;
    this.useMove();
    this.fire(x);
    return true;
  }
  tool(kind, c, r) {
    if (this.state !== 'play') return false;
    if (kind === 'shuffle') { if (this.busy()) return false; this.shuffle(); return true; }
    const x = this.at(c, r);
    if (!x || !x.open) return false;
    this.combo = 0;
    if (kind === 'hammer') { this.emit('hammer', { c, r }); this.holdCell(c, r, 0.4); this.after(0.3, () => this.hit(c, r)); }
    else { this.beam(c, r, true); this.beam(c, r, false); }
    return true;
  }
  addMoves(n) { this.moves += n; if (this.state === 'lost') this.state = 'play'; }

  // ---- Időlépés ----
  scan(d = 0) { this.scanAt = Math.min(this.scanAt, this.now + d); }
  enterable(c, r) { const x = this.at(c, r); return !!x && x.open && !x.block && !x.p && x.hold <= this.now; }
  movable(x) { return !!x && x.p && x.p.st === 'idle' && !x.web && x.hold <= this.now; }
  moveTo(from, c, r, wait) {
    const p = from.p, x = this.at(c, r);
    from.p = null; x.p = p;
    p.fx = p.x; p.fy = p.y; p.c = c; p.r = r; p.st = 'fall';
    if (p.landT !== this.now) { p.vy = 0; p.wait = wait; }
  }

  tick(dt) {
    this.now += dt;
    const now = this.now;
    if (this.queue.length) {
      const due = this.queue.filter((q) => q.at <= now).sort((a, b) => a.at - b.at);
      if (due.length) { this.queue = this.queue.filter((q) => q.at > now); for (const q of due) q.fn(); }
    }
    for (const s of this.swaps) {
      const t = Math.min(1, (now - (s.end - SWAP_T)) / SWAP_T), e = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
      for (const p of [s.pa, s.pb]) if (p.st === 'swap') { p.x = p.sx + (p.c - p.sx) * e; p.y = p.sy + (p.r - p.sy) * e; }
    }
    const done = this.swaps.filter((s) => s.end <= now);
    if (done.length) { this.swaps = this.swaps.filter((s) => s.end > now); done.forEach((s) => this.finishSwap(s)); }

    const { w, h } = this, landed = [];
    // Esés: alulról felfelé, hogy egy oszlop egyszerre mozduljon.
    for (let r = h - 1; r >= 0; r--) for (let c = 0; c < w; c++) {
      const p = this.cells[r * w + c].p;
      if (!p || p.st !== 'fall') continue;
      if (p.wait > 0) { p.wait -= dt; continue; }
      p.vy = Math.min(VMAX, p.vy + G * dt);
      p.y += p.vy * dt;
      const below = this.at(c, r + 1);
      if (below && below.p && below.p.st === 'fall' && below.p.y - 1 < p.y && below.p.fx === c) { p.y = Math.max(p.y - p.vy * dt, below.p.y - 1); p.vy = Math.min(p.vy, below.p.vy); }
      if (p.fx !== c) p.x = c + (p.fx - c) * Math.max(0, Math.min(1, r - p.y));
      while (p.y >= p.r) {
        if (this.enterable(p.c, p.r + 1)) {
          const from = this.at(p.c, p.r), to = this.at(p.c, p.r + 1);
          from.p = null; to.p = p; p.r++; p.fx = p.x = p.c;
        } else { p.y = p.r; p.x = p.fx = p.c; p.st = 'idle'; p.landT = now; landed.push(p); break; }
      }
    }
    // Új mozgások indítása.
    for (let c = 0; c < w; c++) {
      let chain = 0;
      for (let r = h - 2; r >= 0; r--) {
        const x = this.cells[r * w + c];
        if (this.movable(x) && this.enterable(c, r + 1)) { this.moveTo(x, c, r + 1, chain * 0.022); chain++; }
        else if (!x.p || x.p.st !== 'fall') chain = 0;
      }
      const top = this.topOf[c];
      if (top >= 0 && this.enterable(c, top)) {
        const p = this.make(c, top, 'n', this.randColor());
        const b = this.at(c, top + 1), bp = b && b.p && b.p.st === 'fall' ? b.p : null;
        p.y = Math.min(top - 1, bp ? bp.y - 1.04 : top - 1);
        p.vy = bp ? bp.vy : 0; p.wait = bp ? Math.max(0, bp.wait) : 0;
        p.st = 'fall'; p.spawnTop = top;
        this.at(c, top).p = p;
      }
    }
    this.slide();
    let any = false;
    for (const p of landed) if (p.st === 'idle') { any = true; this.emit('land', { p, v: p.vy }); p.vy = 0; }
    if (any) this.scan(0.05);
    if (this.scanAt <= now) {
      this.scanAt = Infinity;
      for (const g of this.findGroups()) this.resolveGroup(g, null);
    }
    this.dropSeeds();
    if (!this.busy()) this.settle();
  }

  // Átlós csúszás olyan mezőkbe, amelyeket felülről akadály zár el.
  slide() {
    const { w, h } = this;
    for (let c = 0; c < w; c++) {
      let fed = false;
      for (let r = 0; r < h; r++) {
        const x = this.cells[r * w + c];
        const up = r ? this.cells[(r - 1) * w + c] : null;
        fed = x.open && !x.block && (r === this.topOf[c] || (fed && !up.web));
        if (fed || r === 0 || !this.enterable(c, r)) continue;
        if (up.p && !up.web) continue;
        const sides = this.rand() < 0.5 ? [-1, 1] : [1, -1];
        for (const s of sides) {
          const y = this.at(c + s, r - 1);
          if (!this.movable(y) || this.enterable(c + s, r)) continue;
          const under = this.at(c + s, r);
          if (under.p && under.p.st === 'fall') continue;
          this.moveTo(y, c, r, 0);
          break;
        }
      }
    }
  }

  dropSeeds() {
    if (!this.goals.some((g) => g.type === 'seed')) return;
    for (let c = 0; c < this.w; c++) {
      const x = this.bottomOf[c] >= 0 && this.at(c, this.bottomOf[c]);
      if (x && x.p && x.p.k === 'sd' && x.p.st === 'idle') {
        const p = x.p; x.p = null; x.hold = this.now + 0.15;
        this.emit('die', { p, how: 'seed' }); this.reach('seed', p);
      }
    }
  }

  busy() {
    if (this.queue.length || this.swaps.length || this.scanAt < Infinity) return true;
    for (const x of this.cells) if (x.hold > this.now || (x.p && x.p.st !== 'idle')) return true;
    return false;
  }
  settle() {
    if (this.state === 'won') { this.bonus(); return; }
    if (this.state !== 'play') return;
    if (this.moves <= 0) { this.state = 'lost'; this.emit('lost', {}); return; }
    if (this.stableId !== this.nextId || this.stableMoves !== this.moves) {
      this.stableId = this.nextId; this.stableMoves = this.moves;
      if (!this.findMoves(true).length) this.shuffle();
      this.emit('stable', {});
    }
  }
  bonus() {
    const specials = this.cells.filter((x) => isSpecial(x.p));
    if (this.moves > 0) {
      const pool = this.cells.filter((x) => x.p && x.p.k === 'n' && !x.web);
      const n = Math.min(this.moves, 12, pool.length);
      this.emit('bonus', { n });
      for (let i = 0; i < n; i++) {
        const x = pool.splice((this.rand() * pool.length) | 0, 1)[0];
        this.after(i * 0.09, () => {
          x.p = this.make(x.c, x.r, this.rand() < 0.3 ? 'ln' : this.rand() < 0.5 ? 'bh' : 'bv');
          this.moves = Math.max(0, i === n - 1 ? 0 : this.moves - 1);
          this.emit('make', { p: x.p, k: x.p.k, bonus: true });
          this.emit('move', { left: this.moves });
        });
      }
      this.after(n * 0.09 + 0.25, () => {});
      if (!n) this.moves = 0;
    } else if (specials.length) {
      specials.forEach((x, i) => this.after(i * 0.1, () => { if (isSpecial(x.p)) this.fire(x); }));
    } else { this.state = 'done'; this.emit('done', {}); }
  }

  shuffle() {
    const xs = this.cells.filter((x) => x.p && x.p.k === 'n' && !x.web);
    const ps = xs.map((x) => x.p);
    for (let n = 0; n < 400; n++) {
      if (n > 200) for (const p of ps) p.col = this.randColor();
      for (let i = ps.length - 1; i > 0; i--) { const j = (this.rand() * (i + 1)) | 0; [ps[i], ps[j]] = [ps[j], ps[i]]; }
      xs.forEach((x, i) => { x.p = ps[i]; });
      if (!this.findGroups().length && this.findMoves(true).length) break;
    }
    xs.forEach((x) => { const p = x.p; p.sx = p.x; p.sy = p.y; p.c = p.fx = x.c; p.r = x.r; p.x = x.c; p.y = x.r; x.hold = this.now + 0.55; });
    this.emit('shuffle', { ps });
  }

  // Lehetséges lépések pontozva (tippekhez és a tesztjátékoshoz).
  findMoves(quick = false) {
    const out = [];
    const ok = (x) => x && x.open && !x.block && !x.web && x.p && x.p.st === 'idle';
    for (const x of this.cells) {
      if (!ok(x)) continue;
      if (isSpecial(x.p)) { out.push({ tap: true, c: x.c, r: x.r, s: this.scoreSpecial(x, x.p.k) }); if (quick) return out; }
      for (const [dc, dr] of [[1, 0], [0, 1]]) {
        const y = this.at(x.c + dc, x.r + dr);
        if (!ok(y)) continue;
        const a = x.p, b = y.p;
        let s = 0;
        if (isSpecial(a) && isSpecial(b)) s = 30 + (a.k === 'pr') * 15 + (b.k === 'pr') * 15;
        else if ((a.k === 'pr' && b.k === 'n') || (b.k === 'pr' && a.k === 'n')) s = this.goal('c' + (a.k === 'n' ? a.col : b.col)) ? 22 : 16;
        else if (isSpecial(a) || isSpecial(b)) s = isSpecial(a) ? this.scoreSpecial(y, a.k) : this.scoreSpecial(x, b.k);
        else {
          if (a.k === 'n' && b.k === 'n' && a.col === b.col) continue;
          x.p = b; y.p = a;
          const m1 = this.makesMatch(x.c, x.r), m2 = this.makesMatch(y.c, y.r);
          if (m1 || m2) s = m1 + m2 + (quick ? 0 : (m1 ? this.localValue(x) : 0) + (m2 ? this.localValue(y) : 0));
          x.p = a; y.p = b;
        }
        if (s > 0) { out.push({ c: x.c, r: x.r, dc, dr, s }); if (quick) return out; }
      }
    }
    return out;
  }
  localValue(x) {
    const col = x.p.col, cells = [x];
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 1; i < 5 && this.colAt(x.c + a * i, x.r + b * i) === col; i++) cells.push(this.at(x.c + a * i, x.r + b * i));
    let s = this.goal('c' + col) ? 3 : 0;
    for (const q of cells) s += this.cellValue(q, true);
    return s + x.r * 0.05;
  }
  cellValue(q, near) {
    let s = 0;
    if (q.moss && this.goal('moss')) s += 2;
    if (q.web && this.goal('web')) s += 3;
    if (this.goal('seed')) for (let r = q.r - 1; r >= 0; r--) { const y = this.at(q.c, r); if (y.p && y.p.k === 'sd') s += 2.5; }
    if (near) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const y = this.at(q.c + a, q.r + b);
      if (y && y.block && y.block.type !== 'stone') s += y.block.type === 'hive' ? (this.goal('honey') ? 3 : 0) : 2;
    } else if (q.block) s += q.block.type === 'hive' ? (this.goal('honey') ? 2 : 0) : 2;
    if (!near && q.p && q.p.k === 'n' && this.goal('c' + q.p.col)) s += 1;
    return s;
  }
  scoreSpecial(x, k) {
    let s = 2;
    const add = (c, r) => { const q = this.at(c, r); if (q && q.open) s += this.cellValue(q, false) * 0.8; };
    if (k === 'bh') for (let c = 0; c < this.w; c++) add(c, x.r);
    else if (k === 'bv') for (let r = 0; r < this.h; r++) add(x.c, r);
    else if (k === 'ln') for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) add(x.c + a, x.r + b);
    else if (k === 'ff') s += 4; else s += 6;
    return s;
  }
}
