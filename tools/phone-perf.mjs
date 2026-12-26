// Sebességmérés a telefonon: adb forward tcp:9333 localabstract:webview_devtools_remote_<pid>, majd node tools/phone-perf.mjs
const t = (await (await fetch('http://localhost:9333/json')).json()).find((x) => x.type === 'page' && x.url.includes(':5180'));
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r)); let id = 0; const w = {};
const errs = []; ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description); if (d.id) w[d.id]?.(d.result); };
const send = (method, params = {}) => new Promise((r) => { w[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expression) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
await send('Page.reload', { ignoreCache: true }); await new Promise((r) => setTimeout(r, 4000)); await send('Runtime.enable');
console.log(await ev('JSON.stringify({w:innerWidth,h:innerHeight,dpr:devicePixelRatio,ua:navigator.userAgent.match(/Chrome.[0-9]+/)[0]})'));
await ev(`(()=>{localStorage.getItem('fenyliget-1');__game.start(28);document.querySelector('.go').click()})()`); await new Promise((r) => setTimeout(r, 1200));
const measure = (name, sec, js) => ev(`new Promise(ok=>{const v=__game.view,b=v.board,f=[];b.goals.forEach(g=>g.n=9999);b.moves=99;let last=0,t0=performance.now(),cost=[];const od=v.draw.bind(v);v.draw=(d)=>{const a=performance.now();od(d);cost.push(performance.now()-a)};
 const step=(n)=>{if(last)f.push(n-last);last=n;if(n-t0<${sec * 1000}){${js};requestAnimationFrame(step)}else{delete v.draw;f.sort((x,y)=>x-y);cost.sort((x,y)=>x-y);const q=(a,p)=>+a[Math.floor(p*(a.length-1))].toFixed(1);ok('${name}: '+(1000/(f.reduce((x,y)=>x+y,0)/f.length)).toFixed(0)+' fps, med '+q(f,.5)+' p95 '+q(f,.95)+' p99 '+q(f,.99)+' max '+q(f,1)+' ms; rajz JS med '+q(cost,.5)+' p95 '+q(cost,.95))}};requestAnimationFrame(step)})`);
console.log(await measure('nyugalom', 3, ''));
console.log(await measure('játék', 8, `if(!b.busy()){const m=b.findMoves().filter(z=>!z.tap).sort((x,y)=>y.s-x.s)[0];m&&b.swap(m.c,m.r,m.dc,m.dr)}`));
console.log(await measure('robbanások', 8, `if(!b.busy()){const q=b.cells.filter(z=>z.p&&z.p.k==='n');for(const k of ['ln','bh','bv','ff']){const p=q[Math.random()*q.length|0].p;p.k=k;p.born=-1}const s=b.cells.find(z=>z.p&&z.p.k!=='n');b.fire(s)}`));
console.log(await measure('prizmapár', 8, `if(!b.busy()){const q=b.cells.filter(z=>z.p&&z.p.k==='n'&&b.at(z.c+1,z.r)?.p?.k==='n')[9];for(const p of [q.p,b.at(q.c+1,q.r).p]){p.k='pr';p.col=-1;p.born=-1}b.swap(q.c,q.r,1,0)}`));
console.log('hibák', errs); await ev('__game.home()'); process.exit();
