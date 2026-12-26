// npm run art [pieces|char|garden|sky|icon] – a képek újrarenderelése Chrome-ban
import fs from 'node:fs'; import puppeteer from 'puppeteer-core';
process.argv[3] = undefined; const parts = process.argv[2] ? process.argv[2].split(',') : ['pieces', 'char', 'garden', 'sky', 'icon']; process.argv[2] = '5199';
const { server } = await import('./serve.mjs');
const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, protocolTimeout: 900000, args: ['--no-sandbox', '--use-angle=gl', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('console', (m) => console.log(m.text())); p.on('pageerror', (e) => console.log('HIBA', e.message));
await p.goto('http://localhost:5199/__tools/art.html'); await p.waitForFunction('window.ready', { timeout: 60000 });
for (const part of parts) {
  const t = Date.now(), { files, meta } = await p.evaluate((q) => window.make(q), part);
  for (const [n, u] of Object.entries(files)) fs.writeFileSync(`public/${part === 'icon' ? 'icons/' + n + '.png' : 'assets/' + n + '.webp'}`, Buffer.from(u.split(',')[1], 'base64'));
  if (meta) fs.writeFileSync('public/js/garden-data.js', '// Generált fájl: npm run art\nexport const GARDEN = ' + JSON.stringify(meta) + ';\n');
  console.log(part, Object.keys(files).length, 'kép', Date.now() - t, 'ms');
}
await b.close(); server.close();
