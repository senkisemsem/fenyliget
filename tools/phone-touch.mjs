// Valódi érintésekkel (adb) játszik az 1. pályán a csatlakoztatott telefonon.
import { execSync } from 'node:child_process';
const sh = (c) => execSync('adb shell ' + c), t = (await (await fetch('http://localhost:9333/json')).json()).find((x) => x.type === 'page' && x.url.includes(':5180'));
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0; const w = {}; ws.onmessage = (m) => { const d = JSON.parse(m.data); w[d.id]?.(d.result.result?.value); };
const ev = (expression) => new Promise((r) => { w[++id] = r; ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, returnByValue: true } })); }), wait = (q) => new Promise((r) => setTimeout(r, q));
const top = +process.argv[2] || 276, k = await ev('devicePixelRatio'), P = (x, y) => `${Math.round(x * k)} ${Math.round(y * k + top)}`;
const tap = async (q) => { const r = await ev(`(()=>{const r=document.querySelector('${q}').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); sh('input tap ' + P(...r)); };
await tap('#play'); await wait(600); await tap('.go'); await wait(1200); let n = 0;
for (let i = 0; i < 40; i++) { if (await ev(`!document.querySelector('#modal').hidden`)) break; const m = await ev(`(()=>{const v=__game.view,b=v.board;if(b.busy()||b.state!=='play')return null;const q=b.findMoves().sort((x,y)=>y.s-x.s)[0];return [v.px(q.c),v.py(q.r),v.px(q.c+(q.dc||0)),v.py(q.r+(q.dr||0)),!!q.tap]})()`); if (m) { sh(m[4] ? 'input tap ' + P(m[0], m[1]) : `input swipe ${P(m[0], m[1])} ${P(m[2], m[3])} 90`); n++; if (n === 2) execSync('sleep .15; adb exec-out screencap -p > shots/phone2.png'); } await wait(400); }
await wait(500); console.log('érintések:', n, 'eredmény:', await ev(`document.querySelector('.card h2').textContent`)); execSync('adb exec-out screencap -p > shots/phone3.png'); process.exit();
