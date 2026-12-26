// npm run build – az offline működéshez összegyűjti a fájlokat, és tartalom alapján új verziót képez.
import fs from 'node:fs'; import crypto from 'node:crypto';
const files = fs.readdirSync('public', { recursive: true }).filter((f) => fs.statSync('public/' + f).isFile() && f !== 'sw.js' && !f.endsWith('.txt')).sort(), h = crypto.createHash('sha1');
for (const f of files) h.update(f).update(fs.readFileSync('public/' + f)); const v = h.digest('hex').slice(0, 10);
fs.writeFileSync('public/sw.js', `// Generált fájl: npm run build
const V = 'fenyliget-${v}', FILES = ${JSON.stringify(['./', ...files])};
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('fenyliget-') && x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.open(V).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request))); });
`); console.log('sw.js', v, files.length, 'fájl');
