// node tools/live-check.mjs – a közzétett oldal próbája: betöltés, telepíthetőség, offline indulás
import puppeteer from 'puppeteer-core';
const U = 'https://senkisemsem.github.io/fenyliget/', b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] }), p = await b.newPage(), errs = [];
p.on('pageerror', (e) => errs.push(e.message)); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true }); await p.goto(U); await p.waitForSelector('#load.off', { timeout: 20000 });
await p.evaluate(() => navigator.serviceWorker.ready); const c = await p.createCDPSession(); console.log('telepítési akadályok:', JSON.stringify((await c.send('Page.getInstallabilityErrors')).installabilityErrors));
await p.setOfflineMode(true); await p.reload(); await p.waitForSelector('#load.off', { timeout: 15000 }); await p.tap('#play'); await p.waitForSelector('.go'); console.log('offline indul: ok; hibák:', errs); await b.close();
