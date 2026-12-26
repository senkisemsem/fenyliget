// Vissza gesztus és táblamargó ellenőrzése androidos és iPhone-os böngészőazonosítóval.
import puppeteer from 'puppeteer-core'; process.argv[2] = '5196'; await import('./serve.mjs');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--use-angle=gl', '--ignore-gpu-blocklist'] }); let bad = 0;
const ok = (n, v) => { console.log(v ? 'jó  ' : 'HIBA', n); if (!v) bad++; }, wait = (t) => new Promise((r) => setTimeout(r, t));
for (const [os, ua] of [['android', 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36'], ['ios', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1']]) {
  const c = await b.createBrowserContext(), p = await c.newPage(); p.on('pageerror', (e) => ok(os + ' ' + e.message, false)); await p.setUserAgent(ua); await p.setViewport({ width: 393, height: 830, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await p.goto('http://localhost:5196/?nosw'); await p.waitForSelector('#load.off'); await wait(300);
  const st = () => p.evaluate(() => ({ home: !document.querySelector('#home').hidden, card: document.querySelector('#modal').hidden ? '' : document.querySelector('.card h2').textContent, d: history.state?.d || 0, len: history.length, fs: !!document.fullscreenElement, ox: __game.view.ox, w: __game.view.board?.w * __game.view.s }));
  const back = async () => { await p.evaluate(() => history.back()); await wait(250); return st(); };
  await p.tap('#play'); await wait(500); await p.tap('.go'); await wait(900); let s = await st(); await p.screenshot({ path: `shots/back_${os}.png` });
  console.log(os, JSON.stringify(s));
  if (os === 'ios') { ok('iOS: nincs előzmény és teljes képernyő', !s.d && !s.fs && s.len === 2); ok('iOS: a tábla széles', s.ox < 14); continue; }
  ok('teljes képernyő', s.fs); ok('van tartalék', s.d === 10); ok('beljebb húzott tábla', s.ox >= 23);
  await p.evaluate(() => document.exitFullscreen()); await wait(400); s = await st(); ok('kilépés a teljes képernyőből: szünet ablak', s.card === 'Szünet'); await p.tap('.ok'); await wait(400); s = await st(); ok('folytatás: újra teljes képernyő', s.fs && !s.card);
  s = await back(); ok('vissza: szünet ablak', !s.home && s.card === 'Szünet'); await p.screenshot({ path: 'shots/back_pause.png' }); s = await back(); ok('még egyszer: folytatás', !s.home && !s.card);
  // elvett érintés a szélső figurán: csere, szünet nélkül
  await p.evaluate(() => { const v = __game.view; window.acts = []; v.act = (a) => acts.push(a); const f = (t, x) => new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 9, clientX: x, clientY: v.py(3) }); const e = document.querySelector('#stage'); e.dispatchEvent(f('pointerdown', v.px(0))); e.dispatchEvent(f('pointermove', v.px(0) + 8)); e.dispatchEvent(f('pointercancel', 0)); });
  s = await back(); const a = await p.evaluate(() => { delete __game.view.act; return acts; }); ok('szélről húzás: csere jobbra', a.length === 1 && a[0].c === 0 && a[0].dc === 1 && a[0].dr === 0); ok('szélről húzás: nincs szünet', !s.home && !s.card);
  s = await p.evaluate(async () => { const v = __game.view, r = []; v.act = (a) => r.push(a); const e = document.querySelector('#stage'), f = (t, x) => e.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 9, clientX: x, clientY: v.py(3) })); f('pointerdown', 6); f('pointermove', 60); f('pointerup', 60); const a = r.length; f('pointerdown', 6); f('pointermove', 12); f('pointercancel', 0); delete v.act; return [a, r.length, r[0].c, r[0].dc]; }); ok('margóról húzás: csere; elvett érintésnél nem', s.join() === '1,1,0,1'); s = await back(); ok('margóról vissza: szünet', s.card === 'Szünet'); await back();
  await p.tap('#moves'); await wait(100); s = await st(); ok('érintés után újra tele a tartalék', s.d === 10);
  await p.evaluate(() => { __game.view.board.moves = 0; }); await p.waitForSelector('.more'); s = await back(); ok('elfogyott lépések: marad a pálya', !s.home && /Elfogytak/.test(s.card));
  await p.tap('.back'); await wait(400); s = await st(); ok('kertben nincs tartalék', s.home && !s.d);
  await p.tap('#openLevels'); await wait(300); s = await back(); ok('kert: vissza bezárja az ablakot', s.home && !s.card && !s.d);
  await p.tap('#play'); await wait(400); s = await back(); ok('indító ablak: vissza a kertbe', s.home && !s.d);
}
await b.close(); process.exit(bad ? 1 : 0);
