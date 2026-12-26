// Áttekintő lap a kész képekről (csak ellenőrzéshez)
import fs from 'node:fs'; import puppeteer from 'puppeteer-core';
const [,, re, size = 150, out = 'shots/sheet.png'] = process.argv; fs.mkdirSync('shots', { recursive: true });
const f = fs.readdirSync('public/assets').filter((x) => new RegExp(re).test(x));
const html = `<body style="margin:0;background:#2b2a66;width:1000px">${f.map((x) => `<img width=${size} src="data:image/webp;base64,${fs.readFileSync('public/assets/' + x, 'base64')}">`).join('')}`;
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] }); const p = await b.newPage(); await p.setViewport({ width: 1000, height: 400 }); await p.setContent(html); await p.screenshot({ path: out, fullPage: true }); await b.close();
