import { View, loadImages, goalIcon } from './view.js';
import { getLevel } from './levels.js';
import { GARDEN } from './garden-data.js';
import * as audio from './audio.js';

const $ = (q) => document.querySelector(q);
const PLACES = [['lamps', 'Lámpasor', 2], ['bridge', 'Kis híd', 2], ['shroom', 'Gombaház', 3], ['fountain', 'Szökőkút', 3], ['swing', 'Hinta', 4], ['hives', 'Méhes', 4], ['greenhouse', 'Üvegház', 4], ['tree', 'Lombház', 5], ['mill', 'Szélmalom', 5], ['boat', 'Csónak', 5], ['tower', 'Világítótorony', 6], ['balloon', 'Hőlégballon', 7]];
const KEY = 'fenyliget-1';
const save = Object.assign({ level: 1, stars: 0, lit: [], set: {} }, JSON.parse(localStorage.getItem(KEY) || '{}'));
save.set = Object.assign({ sound: true, music: true, vibrate: true }, save.set);
const store = () => localStorage.setItem(KEY, JSON.stringify(save));
// Induláskor nézzük meg, mert játék közben a böngészőlap is teljes képernyős.
const alone = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone;
let n = 0, tools = {}, left = {}, extra = 0, install = null;

const view = new View($('#cv'), $('#stage'), {
  vibrate: () => save.set.vibrate,
  moves: (m) => { $('#moves').textContent = m; $('.moves').classList.toggle('low', m <= 5 && view.board?.state === 'play'); $('#tip').hidden = true; },
  goal: (t) => { left[t] = Math.max(0, left[t] - 1); const e = $(`[data-goal="${t}"]`); if (!e) return; e.classList.toggle('ok', !left[t]); e.querySelector('b').textContent = left[t] || '✓'; e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); },
  toolUsed: (t) => { tools[t]--; drawTools(); $('#tip').hidden = true; },
  end: (how) => (how === 'done' ? win() : lose()),
});
const act = (f) => (e) => { audio.unlock(); audio.play('tap'); f(e); };
// Felengedésre azonnal reagálunk; az ezt követő böngészős kattintást lenyeljük, nehogy az új képernyőn is hasson.
let firedAt = -1e9, downOn = null;
addEventListener('pointerdown', (e) => { downOn = e.target.closest?.('button'); }, true);
addEventListener('click', (e) => { if (e.isTrusted && performance.now() - firedAt < 450) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
const onTap = (el, f) => {
  el.addEventListener('pointerup', (e) => { const r = el.getBoundingClientRect(); if (downOn !== el || el.disabled || e.button || e.clientX < r.left - 12 || e.clientX > r.right + 12 || e.clientY < r.top - 12 || e.clientY > r.bottom + 12) return; downOn = null; firedAt = performance.now(); f(e); });
  el.addEventListener('click', f);
};
const on = (q, f) => onTap($(q), act(f));

function modal(html, binds = {}, dismiss) {
  const m = $('#modal'), c = m.firstElementChild; c.innerHTML = html; m.hidden = false; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; c.scrollTop = 0; view.paused = true;
  for (const [q, f] of Object.entries(binds)) c.querySelectorAll(q).forEach((b) => onTap(b, act(() => f(b))));
  m.onclick = (e) => { if (e.target === m && dismiss) dismiss(); };
}
const close = () => { $('#modal').hidden = true; view.paused = false; };

// ---- Kert ----
function home(just) {
  close(); view.stop(); unguard(); $('#game').hidden = true; $('#home').hidden = false; $('#stars').textContent = save.stars; $('#play').textContent = `Játék · ${save.level}. pálya`;
  const g = $('#garden'), next = PLACES.find((p) => !save.lit.includes(p[0])); g.innerHTML = '<div class="iso"><img class="isl" src="assets/island.webp" alt=""></div>'; const iso = g.firstElementChild;
  const fit = () => { const w = Math.min(g.clientWidth * 1.02, g.clientHeight * GARDEN.ratio * 1.32); iso.style.width = w + 'px'; iso.style.height = w / GARDEN.ratio + 'px'; }; fit(); onresize = fit;
  for (const id of GARDEN.order) { const [x, y, w, h] = GARDEN.items[id], d = document.createElement('div'); d.className = `it ${save.lit.includes(id) ? 'lit' : ''} ${just === id ? 'new' : ''} ${id === 'balloon' ? 'fl' : ''}`; d.style.cssText = `left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%`; d.innerHTML = `<img src="assets/g_${id}.webp" alt="">`; iso.append(d); }
  if (next) { const [x, y, w, h] = GARDEN.items[next[0]], b = document.createElement('button'); b.className = 'tag'; b.style.left = (x + w / 2) * 100 + '%'; b.style.top = (y + h / 2) * 100 + '%'; b.innerHTML = `<img src="assets/star.webp" alt="csillag">${next[2]}`; b.setAttribute('aria-label', `${next[1]} kivilágítása, ${next[2]} csillag`); onTap(b, () => { audio.unlock(); light(next); }); iso.append(b); }
  say(just ? `${PLACES.find((p) => p[0] === just)[1]}: újra ragyog!${next ? '' : ' Az egész liget fényben úszik!'}` : !next ? 'Az egész liget ragyog. Köszönöm! Játsszunk még!' : save.stars >= next[2] ? `Van elég csillagunk! Koppints a csillagra: ${next[1].toLowerCase()} következik.` : save.level === 1 ? 'Szia, Bodza vagyok! Elsötétült a kertem. Segítesz újra kivilágítani?' : `Még ${next[2] - save.stars} csillag kell ehhez: ${next[1].toLowerCase()}.`);
}
const say = (t) => { $('#say p').textContent = t; };
function light(p) { if (save.stars < p[2]) { say(`Ehhez még ${p[2] - save.stars} csillag kell. Nyerj pályákat!`); audio.play('bad'); return; } save.stars -= p[2]; save.lit.push(p[0]); store(); audio.play('light'); home(p[0]); }

// ---- Játék ----
const goalsHtml = (lv, goals) => goals.map((g) => `<span><img src="assets/${goalIcon(g.type, lv.kinds)}.webp" alt="">${g.n}</span>`).join('');
function start(k) {
  n = k; const lv = getLevel(n); extra = 0; tools = { hammer: 2, cross: 1, shuffle: 2 };
  $('#home').hidden = true; $('#game').hidden = false; view.start(lv); left = {}; for (const g of view.board.goals) left[g.type] = g.n;
  $('#goals').innerHTML = view.board.goals.map((g) => `<div class="goal" data-goal="${g.type}"><img src="assets/${goalIcon(g.type, lv.kinds)}.webp" alt=""><b>${g.n}</b></div>`).join('');
  $('#moves').textContent = lv.moves; $('.moves').classList.remove('low'); $('.face').src = 'assets/bodza.webp'; drawTools();
  $('#tip').hidden = true;
  modal(`<h2>${n}. pálya</h2>${lv.hard ? '<p>Nehéz pálya, két csillagot ér!</p>' : ''}<div class="gl">${goalsHtml(lv, view.board.goals)}</div>${lv.tip ? `<p>${lv.tip}</p>` : ''}<div class="col"><button class="btn main go">Kezdjük!</button></div><button class="link back">Vissza a kertbe</button>`, { '.go': () => { close(); view.intro = view.t; if (lv.tip) { $('#tip').textContent = lv.tip; $('#tip').hidden = false; } }, '.back': () => home() });
}
function drawTools() { document.querySelectorAll('#tools button').forEach((b) => { const t = b.dataset.tool; b.querySelector('i').textContent = tools[t]; b.disabled = !tools[t]; b.classList.toggle('on', view.tool === t); }); }
document.querySelectorAll('#tools button').forEach((b) => onTap(b, act(() => {
  const t = b.dataset.tool; if (!view.board || view.board.state !== 'play') return;
  if (t === 'shuffle') { if (view.board.tool('shuffle')) { tools.shuffle--; view.tool = null; } } else { view.tool = view.tool === t ? null : t; $('#tip').textContent = t === 'hammer' ? 'Koppints egy mezőre, és a kalapács lecsap rá.' : 'Koppints egy mezőre: a sora és az oszlopa is kitisztul.'; $('#tip').hidden = !view.tool; }
  drawTools();
})));
function win() {
  const first = n === save.level, gain = first ? (getLevel(n).hard ? 2 : 1) : 0; if (first) save.level++; save.stars += gain; store();
  modal(`<img class="hero" src="assets/bodza_happy.webp" alt="Bodza örül"><h2>Sikerült!</h2><p>${gain ? `+${gain} csillag a kertnek` : 'Ezt a pályát már korábban teljesítetted.'}</p>${gain ? `<div class="gl">${'<img src="assets/star.webp" alt="">'.repeat(gain)}</div>` : ''}<div class="col"><button class="btn main nx">${n + 1}. pálya</button><button class="btn alt hm">Vissza a kertbe</button></div>`, { '.nx': () => start(n + 1), '.hm': () => home() });
}
function lose() {
  audio.play('lose'); $('.face').src = 'assets/bodza_sad.webp';
  modal(`<img class="hero" src="assets/bodza_sad.webp" alt="Bodza szomorú"><h2>Elfogytak a lépések</h2><div class="gl">${goalsHtml(view.level, view.board.goals.filter((g) => g.n > 0))}</div><p>Folytasd öt új lépéssel. Ingyen van, ahányszor csak kell.</p><div class="col"><button class="btn main more">+5 lépés</button><button class="btn alt re">Újrakezdem</button></div><button class="link back">Vissza a kertbe</button>`, { '.more': () => { extra++; view.board.addMoves(5); view.hooks.moves(view.board.moves); $('.face').src = 'assets/bodza.webp'; close(); }, '.re': () => start(n), '.back': () => home() });
}
const toggle = (k, t) => `<button class="row" role="switch" data-k="${k}" aria-checked="${save.set[k]}">${t}<span class="sw"></span></button>`;
function settings(inGame) {
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  modal(`<h2>${inGame ? 'Szünet' : 'Beállítások'}</h2>${toggle('sound', 'Hangok')}${toggle('music', 'Zene')}${toggle('vibrate', 'Rezgés')}${!alone && install ? '<div class="col"><button class="btn alt inst">Telepítés a telefonra</button></div>' : !alone && ios ? '<p>Telepítés: Safariban koppints a Megosztás gombra, majd a „Főképernyőhöz adás” sorra.</p>' : ''}<div class="col"><button class="btn main ok">${inGame ? 'Folytatás' : 'Rendben'}</button>${inGame ? '<button class="btn alt re">Újrakezdem</button>' : ''}</div>${inGame ? '<button class="link back">Vissza a kertbe</button>' : ''}`,
    { '.row': (b) => { const k = b.dataset.k; save.set[k] = !save.set[k]; b.setAttribute('aria-checked', save.set[k]); store(); audio.configure(save.set); }, '.ok': close, '.re': () => start(n), '.back': () => home(), '.inst': () => { install.prompt(); install = null; close(); } }, close);
}
function levels() {
  const max = Math.max(40, Math.ceil((save.level + 5) / 5) * 5);
  modal(`<h2>Pályák</h2><p>Bármelyik teljesített pályát újra játszhatod.</p><div class="grid">${Array.from({ length: max }, (_, i) => `<button data-n="${i + 1}" ${i + 1 > save.level ? 'disabled' : ''} class="${getLevel(i + 1).hard ? 'hard' : ''} ${i + 1 === save.level ? 'cur' : ''}">${i + 1}</button>`).join('')}</div><div class="col"><button class="btn alt ok">Bezárás</button></div>`, { '.grid button': (b) => start(+b.dataset.n), '.ok': close }, close);
  $('.grid .cur')?.scrollIntoView({ block: 'center' });
}
// ---- Vissza gesztus (Android) ----
// Pályán teljes képernyőre váltunk (ott a rendszer a szélről induló húzást a játéknak hagyja), és pár előzménybejegyzéssel fogjuk fel a „vissza” műveletet.
// A Chrome csak érintés után fogad el új bejegyzést, ezért csak valódi érintésnél töltjük fel a tartalékot (különben a régieket is átugraná). iOS-en nem kell: ott épp az előzmény hozná be a visszahúzást.
const ANDROID = /Android/.test(navigator.userAgent), SPARE = 10, depth = () => history.state?.d || 0;
let unwinding = false;
function guard(e) {
  if (!ANDROID || !e.isTrusted || unwinding || ($('#game').hidden && $('#modal').hidden)) return;
  for (let d = depth(); d < SPARE; d++) history.pushState({ d: d + 1 }, '');
  if (!$('#game').hidden && !matchMedia('(display-mode: fullscreen)').matches) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
}
function unguard() { if (depth() && !unwinding) { unwinding = true; history.go(-depth()); } }
function back() {
  const open = !$('#modal').hidden, playing = !$('#game').hidden;
  if (!playing) { if (open) { close(); unguard(); } return; }
  if (performance.now() - (view.edgeAt ?? -1e9) < 2500) { view.edgeAt = null; return; } // ez egy szélről indított csere volt
  if (!open) { if (view.board.state === 'play') settings(true); return; }
  const b = $('#modal .ok') || (view.board.state === 'play' && !$('#modal .more') && $('#modal .back')); if (b) b.click();
}
addEventListener('popstate', () => { if (unwinding) { if (!depth()) unwinding = false; return; } back(); });
// Teljes képernyőn az első „vissza” csak abból lép ki, előzménylépés nélkül: ilyenkor is a szünet ablak jöjjön.
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && !$('#game').hidden && $('#modal').hidden) back(); });
addEventListener('pointerup', guard); addEventListener('click', guard);

on('#play', () => start(save.level)); on('#openLevels', levels); on('#openSet', () => settings(false)); on('#pause', () => settings(true));

addEventListener('pointerdown', () => audio.unlock(), { capture: true }); addEventListener('pointerup', () => audio.unlock(), { capture: true });
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install = e; });
addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden && view.board && $('#modal').hidden && view.board.state === 'play') settings(true); });
audio.configure(save.set); navigator.storage?.persist?.();
if ('serviceWorker' in navigator && !location.search.includes('nosw')) navigator.serviceWorker.register('sw.js');
window.__game = { view, save, start, home };
Promise.all([loadImages(), document.fonts.load('700 20px Quicksand', 'őű')]).then(() => { home(); $('#load').classList.add('off'); });
