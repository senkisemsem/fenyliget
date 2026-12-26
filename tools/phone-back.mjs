// Valódi szélről induló húzások adb-vel a telefonon (gesztusvezérlés mellett). Előtte: adb forward tcp:9333 localabstract:webview_devtools_remote_<pid>
import { execSync } from 'node:child_process';
const sh = (c) => execSync('adb shell ' + c).toString(), t = (await (await fetch('http://localhost:9333/json')).json()).find((x) => x.type === 'page' && x.url.includes(':5180'));
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0; const w = {}; ws.onmessage = (m) => { const d = JSON.parse(m.data); w[d.id]?.(d.result.result?.value); };
const ev = (expression) => new Promise((r) => { w[++id] = r; ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, returnByValue: true, userGesture: false } })); }), wait = (q) => new Promise((r) => setTimeout(r, q));
await ev('location.reload()'); await wait(3500); await ev(`(()=>{window.log=[];for(const t of ['pointerdown','pointerup','pointercancel','popstate'])addEventListener(t,e=>log.push(t+(e.clientX!==undefined?'@'+Math.round(e.clientX)+','+Math.round(e.clientY)+' s'+Math.round(e.screenY-e.clientY):'')),true);const v=__game.view,a=v.act.bind(v);v.act=x=>{log.push('act '+JSON.stringify(x));a(x)}})()`);
const st = async (n) => { console.log(n, await ev(`JSON.stringify({home:!document.querySelector('#home').hidden,card:document.querySelector('#modal').hidden?'':document.querySelector('.card h2').textContent,d:history.state?.d||0,fs:!!document.fullscreenElement,h:innerHeight,log:log.splice(0)})`)); };
const k = await ev('devicePixelRatio'); let top = +process.argv[2] || 276;
const tap = async (q) => { const r = await ev(`(()=>{const r=document.querySelector('${q}').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); sh(`input tap ${Math.round(r[0] * k)} ${Math.round(r[1] * k + top)}`); };
const row = async () => Math.round((await ev('__game.view.py(4)')) * k + top);
if (process.argv.includes('nofs')) await ev('document.documentElement.requestFullscreen=null'); await st('kert'); await tap('#play'); await wait(900); await st('indító'); if (await ev('!!document.fullscreenElement')) top = 2400 - Math.round((await ev('innerHeight')) * k); await tap('.go'); await wait(1300); await st('pálya'); execSync('adb exec-out screencap -p > shots/phone_back1.png');
if (await ev('!!document.fullscreenElement')) top = 2400 - Math.round((await ev('innerHeight')) * k); let y = await row(); const cx = Math.round((await ev('__game.view.px(0)')) * k);
sh(`input swipe ${cx} ${y} ${cx + 180} ${y} 120`); await wait(900); await st('szélső figura közepéről');
sh(`input swipe 30 ${y} 400 ${y} 150`); await wait(900); await st('figura bal széléről');
sh(`input swipe 3 ${y} 400 ${y} 150`); await wait(900); await st('képernyő legszéléről 1');
sh(`input swipe 3 ${y} 400 ${y} 150`); await wait(900); await st('képernyő legszéléről 2');
sh(`input swipe 1076 ${y} 700 ${y} 150`); await wait(900); await st('jobb szélről'); execSync('adb exec-out screencap -p > shots/phone_back2.png');
for (let i = 0; i < 3; i++) { sh('input keyevent 4'); await wait(700); await st('vissza művelet ' + (i + 1)); }
console.log(sh('dumpsys window | grep mCurrentFocus')); process.exit();
