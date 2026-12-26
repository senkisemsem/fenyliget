import fs from 'node:fs'; import puppeteer from 'puppeteer-core'; const [,, out, ...f] = process.argv;
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] }), p = await b.newPage(); await p.setViewport({ width: 1560, height: 400 });
await p.setContent(`<body style="margin:0;display:flex;flex-wrap:wrap">${f.map((n) => `<img width=390 src="data:image/png;base64,${fs.readFileSync(`shots/${n}.png`, 'base64')}">`).join('')}`); await p.screenshot({ path: `shots/${out}.png`, fullPage: true }); await b.close();
