// Minden hang és a zene is itt, valós időben szintetizálva készül – nincs hangfájl.
let ctx, master, sfx, music, verb, timer, nextT = 0, step = 0, seed = 17;
const on = { sound: true, music: true };
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const PENTA = [0, 2, 4, 7, 9];
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const penta = (i) => 60 + 12 * Math.floor(i / 5) + PENTA[((i % 5) + 5) % 5];

export function unlock() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    master = ctx.createDynamicsCompressor(); master.threshold.value = -14; master.connect(ctx.destination);
    sfx = ctx.createGain(); music = ctx.createGain(); sfx.connect(master); music.connect(master);
    const len = ctx.sampleRate * 1.8, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    verb = ctx.createConvolver(); verb.buffer = buf; const w = ctx.createGain(); w.gain.value = 0.35; verb.connect(w); w.connect(master);
    apply();
  }
  if (ctx.state !== 'running' && !document.hidden) ctx.resume();
  if (!timer) { nextT = ctx.currentTime + 0.2; timer = setInterval(compose, 200); }
}
export function configure(s) { Object.assign(on, s); if (ctx) apply(); }
function apply() { sfx.gain.value = on.sound ? 0.8 : 0; music.gain.setTargetAtTime(on.music ? 0.34 : 0, ctx.currentTime, 0.2); }
document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) { ctx.suspend(); clearInterval(timer); timer = null; } else unlock(); });

function note(f, t, dur, vol, { type = 'sine', out = sfx, to, wet = 0, attack = 0.004 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); if (wet && on.sound) { const s = ctx.createGain(); s.gain.value = wet; g.connect(s); s.connect(verb); }
  o.start(t); o.stop(t + dur + 0.05);
}
let nb;
function noise(t, dur, vol, f0, f1, q = 1, type = 'bandpass') {
  if (!nb) { nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = nb; s.loop = true; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(sfx); s.start(t, Math.random()); s.stop(t + dur + 0.02);
}
const last = {};
const SFX = {
  swap: (t) => { noise(t, 0.1, 0.12, 900, 2200, 1.5); note(520, t, 0.08, 0.06, { to: 700 }); },
  bad: (t) => { note(260, t, 0.12, 0.14, { type: 'triangle', to: 200 }); note(200, t + 0.09, 0.14, 0.12, { type: 'triangle', to: 150 }); },
  match: (t, n = 1) => { const m = penta(4 + Math.min(n, 12)); note(hz(m), t, 0.45, 0.2, { wet: 0.4 }); note(hz(m + 12), t, 0.22, 0.09, { type: 'triangle', wet: 0.3 }); note(hz(m + 7), t + 0.05, 0.35, 0.08, { wet: 0.4 }); noise(t, 0.07, 0.1, 3000, 5200, 2); },
  land: (t) => { note(190, t, 0.06, 0.07, { to: 120 }); },
  make: (t) => [0, 1, 2, 4].forEach((i, k) => note(hz(penta(9 + i)), t + k * 0.045, 0.4, 0.1, { type: 'triangle', wet: 0.5 })),
  beam: (t) => { noise(t, 0.38, 0.32, 700, 6500, 1.2); note(420, t, 0.32, 0.12, { type: 'sawtooth', to: 1900 }); },
  blast: (t) => { note(150, t, 0.5, 0.6, { to: 36 }); noise(t, 0.42, 0.45, 2200, 160, 0.6, 'lowpass'); },
  fly: (t) => { for (let i = 0; i < 6; i++) note(900 + (i % 2) * 220 + i * 40, t + i * 0.07, 0.1, 0.05, { type: 'triangle' }); },
  ray: (t, n = 0) => note(hz(penta(8 + (n % 14))), t, 0.25, 0.09, { type: 'triangle', wet: 0.5 }),
  prismpop: (t) => { SFX.blast(t); [0, 2, 4, 5, 7].forEach((i) => note(hz(penta(5 + i)), t, 0.9, 0.09, { wet: 0.7 })); },
  wood: (t) => { note(220, t, 0.1, 0.3, { type: 'triangle', to: 110 }); noise(t, 0.12, 0.3, 1400, 500, 1); },
  stone: (t) => { note(110, t, 0.16, 0.4, { type: 'triangle', to: 60 }); noise(t, 0.2, 0.3, 800, 240, 0.8); },
  honey: (t) => note(320, t, 0.18, 0.22, { to: 620, wet: 0.2 }),
  moss: (t) => noise(t, 0.16, 0.14, 2600, 5000, 0.8),
  web: (t) => { noise(t, 0.12, 0.16, 5000, 2200, 3); note(1300, t, 0.1, 0.05, { to: 700 }); },
  collect: (t, n = 0) => note(hz(penta(12 + (n % 6))), t, 0.18, 0.07, { wet: 0.3 }),
  tap: (t) => note(660, t, 0.07, 0.12, { to: 880 }),
  win: (t) => [0, 2, 3, 5, 7, 10].forEach((i, k) => { note(hz(penta(5 + i)), t + k * 0.11, 0.9, 0.17, { type: 'triangle', wet: 0.6 }); note(hz(penta(i)), t + k * 0.11, 0.7, 0.1, { wet: 0.4 }); }),
  lose: (t) => [4, 3, 1, 0].forEach((i, k) => note(hz(penta(i)), t + k * 0.2, 0.6, 0.14, { type: 'triangle', wet: 0.5 })),
  light: (t) => { noise(t, 0.9, 0.12, 400, 6000, 1); [0, 2, 4, 5, 7, 9, 10].forEach((i, k) => note(hz(penta(7 + i)), t + 0.25 + k * 0.07, 1.2, 0.1, { wet: 0.8 })); },
};
export function play(name, arg) {
  if (!ctx || !on.sound || ctx.state !== 'running') return;
  const t = ctx.currentTime; if (last[name] && t - last[name] < (name === 'land' ? 0.05 : 0.028)) return;
  last[name] = t; SFX[name](t, arg);
}
// Csendes éji zene: lassú akkordok fölött véletlenül bolyongó kalimbadallam.
const CH = [[45, 57, 64, 67, 72], [48, 55, 64, 71, 74], [41, 57, 60, 67, 69], [43, 55, 62, 69, 71], [50, 57, 65, 69, 76], [45, 60, 64, 71, 72], [41, 53, 60, 64, 72], [43, 55, 59, 62, 74]];
let walk = 7;
function compose() {
  if (!on.music || ctx.state !== 'running') { nextT = Math.max(nextT, ctx.currentTime + 0.1); return; }
  if (nextT < ctx.currentTime) nextT = ctx.currentTime + 0.1;
  const beat = 0.36;
  while (nextT < ctx.currentTime + 0.7) {
    const s = step % 16, ch = CH[Math.floor(step / 16) % CH.length];
    if (s === 0) ch.forEach((m, i) => note(hz(m), nextT, beat * 17, i ? 0.05 : 0.11, { out: music, type: i ? 'sine' : 'triangle', attack: 1.1 }));
    const phrase = Math.floor(step / 8) % 4 !== 3;
    if (phrase && rnd() < [0.85, 0.2, 0.5, 0.3][s % 4]) {
      walk = Math.max(3, Math.min(14, walk + Math.round((rnd() - 0.5) * 5)));
      let m = penta(walk); if (s % 4 === 0) { const c = ch[1 + ((rnd() * 4) | 0)]; m = c + 12 * Math.round((m - c) / 12); }
      note(hz(m), nextT + rnd() * 0.012, 1.3, 0.16, { out: music }); note(hz(m) * 3.01, nextT, 0.16, 0.03, { out: music });
      if (rnd() < 0.25) note(hz(m), nextT + beat * 1.5, 0.9, 0.05, { out: music });
    }
    step++; nextT += beat;
  }
}
